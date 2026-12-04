'use strict';

const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const migration = fs.readFileSync(
  path.join(root, 'security_bind_definer_rpcs_to_session_20261205.sql'),
  'utf8'
);

test('submission existence RPC cannot be used to probe another student', () => {
  assert.match(migration, /create or replace function public\.has_submitted_translation\(\s*p_article_id integer,\s*p_user_id uuid\s*\)/i);
  assert.match(migration, /user_id = p_user_id\s+and user_id = auth\.uid\(\)\s+and submitted = true/i);
  assert.match(migration, /revoke all on function public\.has_submitted_translation\(integer,uuid\) from public, anon/i);
  assert.match(migration, /grant execute on function public\.has_submitted_translation\(integer,uuid\) to authenticated, service_role/i);
});

test('identity-gated public RLS policies are explicitly limited to authenticated users', () => {
  assert.match(migration, /v_count <> 76/i);
  assert.match(migration, /roles = array\['public'\]::name\[\]/i);
  assert.match(migration, /alter policy %I on %I\.%I to authenticated/i);
  assert.match(migration, /coalesce\(qual, ''\) ilike '%auth\.uid%'/i);
  assert.match(migration, /coalesce\(with_check, ''\) ilike '%auth\.jwt%'/i);
});

test('vocabulary race obstacle resolution is restricted to a room participant', () => {
  const start = migration.indexOf('function public.vocab_race_resolve_obstacle(');
  const end = migration.indexOf('$function$;', start);
  const body = migration.slice(start, end);
  assert.match(body, /v_uid uuid := auth\.uid\(\)/i);
  assert.match(body, /if v_uid is null then raise exception 'not_authenticated'/i);
  assert.match(body, /where room_id = p_room and user_id = v_uid/i);
  assert.match(body, /raise exception 'not_in_room'/i);
  assert.match(body, /interval '1\.2 seconds'/i);
});

test('vocabulary race timeout resolution is restricted to a room participant', () => {
  const start = migration.indexOf('function public.vocab_race_resolve_timeout(');
  const end = migration.indexOf('$function$;', start);
  const body = migration.slice(start, end);
  assert.match(body, /v_uid uuid := auth\.uid\(\)/i);
  assert.match(body, /if v_uid is null then raise exception 'not_authenticated'/i);
  assert.match(body, /where room_id = p_room and user_id = v_uid/i);
  assert.match(body, /raise exception 'not_in_room'/i);
  assert.match(body, /interval '30 seconds'/i);
  assert.match(body, /interval '1\.2 seconds'/i);
});
