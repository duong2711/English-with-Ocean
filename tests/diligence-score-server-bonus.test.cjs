'use strict';

const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const migration = fs.readFileSync(
  path.resolve(__dirname, '..', 'diligence_scores_server_bonus_validation_20261205.sql'),
  'utf8'
);

test('repeat-completion reward is derived from saved topic and THCS completion counters', () => {
  assert.match(migration, /from public\.kid_topic_progress\s+where user_id = new\.user_id/i);
  assert.match(migration, /from public\.thcs_unit_progress\s+where user_id = new\.user_id/i);
  assert.match(migration, /new\.redo_bonus_points := \(v_kid_redo_count \+ v_thcs_redo_count\) \* 5/i);
});

test('vocabulary rewards are derived from saved mastery, answer, review and pronunciation rows', () => {
  assert.match(migration, /from public\.vocab_word_progress\s+where user_id = new\.user_id/i);
  assert.match(migration, /from public\.vocab_weekly_test_items\s+where user_id = new\.user_id\s+and is_correct = true/i);
  assert.match(migration, /from public\.vocab_review_checks\s+where user_id = new\.user_id\s+and is_correct = false/i);
  assert.match(migration, /new\.vocab_pct :=[\s\S]*v_learned_words \* 2[\s\S]*v_correct_vocab_answers[\s\S]*v_wrong_vocab_reviews \* 0\.5[\s\S]*v_pronunciation_bonus/i);
});

test('podcast points are rebuilt from persisted stage-1 and stage-2 blank counts', () => {
  assert.match(migration, /from public\.podcast_fill_progress\s+where user_id = new\.user_id/i);
  assert.match(migration, /new\.podcast_points := v_podcast_stage1 \+ \(v_podcast_stage2 \* 2\)/i);
});

test('legacy IPA bonus cannot be supplied on insert or overwritten by a learner update', () => {
  assert.match(migration, /if tg_op = 'INSERT' then\s+new\.ipa_bonus_points := 0;\s+else\s+new\.ipa_bonus_points := coalesce\(old\.ipa_bonus_points, 0\);/i);
});
