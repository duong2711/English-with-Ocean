'use strict';

const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

const anonRevocation = read('revoke_anon_private_schedule_race_access_20261205.sql');
const policyConsolidation = read('consolidate_permissive_rls_policies_20261205.sql');
const searchPathHardening = read('harden_security_definer_search_paths_20261205.sql');
const jwtCache = read('harden_rls_auth_scalar_subqueries_20261205.sql');
const fkIndexes = read('index_uncovered_foreign_keys_20261205.sql');

test('private schedule and game state revokes anonymous access only', () => {
  assert.match(anonRevocation, /revoke select, maintain on table/i);
  for (const table of [
    'public.schedule_data',
    'public.vocab_race_rooms',
    'public.vocab_race_players',
    'public.vocab_race_lane_claims',
    'public.vocab_race_obstacle_waves'
  ]) assert.ok(anonRevocation.includes(table));
  assert.match(anonRevocation, /from anon/i);
  assert.doesNotMatch(anonRevocation, /from authenticated/i);
});

test('RLS consolidation preserves student and teacher branches without changing table data', () => {
  for (const policy of [
    'comments_select_own_or_teacher',
    'submissions_student_or_teacher_all',
    'student_or_teacher_read_custom_tests',
    'diligence_scores_update_owner_or_teacher',
    'grade7_attempts_read_owner_or_teacher',
    'grade7_reviews_read_student_or_teacher',
    'ptest_attempt_student_or_teacher_all',
    'ptest_student_or_teacher_read',
    'shop_catalog_active_or_owned_read',
    'student_shop_equipped_owner_or_leaderboard'
  ]) assert.ok(policyConsolidation.includes(policy), 'Missing consolidated policy ' + policy);

  assert.match(policyConsolidation, /auth\.uid\(\)/);
  assert.match(policyConsolidation, /auth\.jwt\(\)/);
  assert.doesNotMatch(policyConsolidation, /\bdelete\s+from\s+public\./i);
  assert.doesNotMatch(policyConsolidation, /\btruncate\s+/i);
  assert.doesNotMatch(policyConsolidation, /\bdrop\s+table\b/i);
});

test('SECURITY DEFINER search paths explicitly put pg_temp last', () => {
  const statements = searchPathHardening.match(/alter function[\s\S]*?;/gi) || [];
  assert.equal(statements.length, 30);
  for (const statement of statements) {
    assert.match(statement, /set search_path to [^;]*, pg_temp;?\\s*$/i, statement);
  }
});

test('JWT expressions are cached as (select auth.jwt()) before reading the email claim', () => {
  assert.match(jwtCache, /\( SELECT auth\\.jwt\\(\\) AS jwt\\) ->> ''email''/i);
  assert.match(jwtCache, /alter policy/i);
  assert.match(jwtCache, /replace\(r\.using_expr, v_old, v_new\)/i);
  assert.match(jwtCache, /replace\(r\.check_expr, v_old, v_new\)/i);
});

test('all 18 advisor-reported uncovered foreign keys receive targeted indexes', () => {
  const indexes = fkIndexes.match(/create index if not exists/gi) || [];
  assert.equal(indexes.length, 18);
  for (const table of [
    'grade7_book_test_reviews',
    'grade7_book_test_teacher_annotation_dismissals',
    'ldd_bot_test_notification_deliveries',
    'ldd_shooter_claims',
    'ldd_zalo_vocab_quip_sessions',
    'movie_cloze_progress',
    'news_translation_scores',
    'podcast_fill_progress',
    'student_shop_equipped',
    'student_shop_inventory',
    'student_shop_transactions',
    'whisper_word_exclusions',
    'whisper_word_reports',
    'wimpy_translation_answers'
  ]) assert.ok(fkIndexes.includes('public.' + table), 'Missing FK index for ' + table);
  assert.doesNotMatch(fkIndexes, /\bdrop\s+index\b/i);
});
