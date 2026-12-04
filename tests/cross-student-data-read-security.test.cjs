'use strict';

const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const migration = fs.readFileSync(
  path.resolve(__dirname, '..', 'restrict_cross_student_data_reads_20261205.sql'),
  'utf8'
);

test('students cannot read the raw schedule row; filtered schedule RPC remains untouched', () => {
  assert.match(migration, /drop policy if exists "schedule_data_select_all" on public\.schedule_data/i);
  assert.doesNotMatch(migration, /drop function[^;]*get_my_schedule/i);
  assert.doesNotMatch(migration, /delete from public\.schedule_data/i);
  assert.match(migration, /Teachers still read\/write the full row/i);
});

test('race table reads are limited to members of the same room', () => {
  assert.match(migration, /function private\.vocab_race_is_room_member\(p_room uuid\)/i);
  assert.match(migration, /p\.room_id = p_room\s+and p\.user_id = \(select auth\.uid\(\)\)/i);
  for (const policy of [
    'race_rooms_read_members',
    'race_players_read_room_members',
    'race_claims_read_room_members',
    'race_obstacle_waves_read_room_members'
  ]) {
    assert.match(migration, new RegExp('create policy "' + policy + '"', 'i'));
    const start = migration.toLowerCase().indexOf('create policy "' + policy.toLowerCase() + '"');
    const section = migration.slice(start, migration.indexOf(';', start));
    assert.match(section, /private\.vocab_race_is_room_member\(/i);
  }
  assert.match(migration, /SECURITY DEFINER vocab_race_join_room RPC/i);
});

test('learner scores are limited to self and the public leaderboard, teacher may read all', () => {
  assert.match(migration, /function private\.diligence_score_visible_to_user\(/i);
  assert.match(migration, /p_user_id = \(select auth\.uid\(\)\)/i);
  assert.match(migration, /'lddbaiu@gmail\.com'/i);
  assert.match(migration, /ahead\.diligence_score > target\.diligence_score/i);
  assert.match(migration, /\) < 10/i);
  assert.match(migration, /drop policy if exists "select_all_diligence_scores_authenticated"/i);
  assert.match(migration, /using \(private\.diligence_score_visible_to_user\(user_id, excluded\)\)/i);
  assert.match(migration, /revoke select on table public\.diligence_scores from authenticated/i);
  assert.match(migration, /revoke select \(%I\) on table public\.diligence_scores from authenticated/i);
  assert.match(migration, /grant select \(user_id,display_name,avatar_url,diligence_score,excluded\)/i);
});

test('private policy helpers are unavailable to anon and have restricted execution grants', () => {
  assert.match(migration, /revoke all on function private\.vocab_race_is_room_member\(uuid\) from public, anon/i);
  assert.match(migration, /revoke all on function private\.diligence_score_visible_to_user\(uuid, boolean\) from public, anon/i);
  assert.match(migration, /grant execute on function private\.vocab_race_is_room_member\(uuid\) to authenticated, service_role/i);
  assert.match(migration, /grant execute on function private\.diligence_score_visible_to_user\(uuid, boolean\) to authenticated, service_role/i);
});

const anonAccessHardening = fs.readFileSync(
  path.resolve(__dirname, '..', 'revoke_anon_private_schedule_race_access_20261205.sql'),
  'utf8'
);

test('private schedule and race tables do not grant anonymous read or maintenance access', () => {
  assert.match(anonAccessHardening, /revoke select, maintain on table/i);
  for (const table of [
    'public.schedule_data',
    'public.vocab_race_rooms',
    'public.vocab_race_players',
    'public.vocab_race_lane_claims',
    'public.vocab_race_obstacle_waves'
  ]) {
    assert.ok(anonAccessHardening.includes(table), 'Missing anonymous privilege revocation for ' + table);
  }
  assert.match(anonAccessHardening, /from anon/i);
  assert.doesNotMatch(anonAccessHardening, /from authenticated/i);
});
