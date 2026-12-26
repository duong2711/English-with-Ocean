'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const assertAssetRevision = require('./assert-asset-revision.cjs');

const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const film = read('ldd-film-cloze.js');
const boot = read('ldd-ui-upgrade.js');
const vocab = read('ldd-vocab-dedup.js');
const migration = read('supabase/manual/20261222_movie_vocab_auto_enqueue.sql');

test('movie cloze vocabulary is stored and queued for AI enrichment on the server', () => {
  assert.doesNotMatch(film, /queueFilmVocabularyEnrichment|filmVocabEnrichmentJobs/);

  const migrationLower = migration.toLowerCase();
  const upsertStart = migrationLower.indexOf('create or replace function public.upsert_user_vocabulary_sense');
  const upsertEnd = migrationLower.indexOf('create or replace function public.ldd_movie_vocab_complete_job', upsertStart);
  assert.ok(upsertStart >= 0 && upsertEnd > upsertStart, 'vocabulary upsert RPC is included');
  const upsert = migrationLower.slice(upsertStart, upsertEnd);
  assert.match(upsert, /perform public\.ldd_movie_vocab_enqueue_context\(v_id, trim\(p_word\), p_example_en, p_source_title\)/);

  const answerStart = migrationLower.indexOf('create or replace function public.movie_cloze_answer');
  assert.ok(answerStart >= 0, 'movie cloze answer RPC is included');
  const answer = migrationLower.slice(answerStart);
  assert.ok((answer.match(/v_saved := public\.upsert_user_vocabulary_sense\(/g) || []).length >= 2,
    'both hints and correct answers are saved through the vocabulary upsert');

  assert.match(migrationLower, /create or replace function public\.ldd_movie_vocab_enqueue_context/);
  assert.match(migrationLower, /ldd_vocab_merge_movie_sense/);
});

test('film words stay hidden from the vocabulary bank until every AI field is ready', () => {
  assert.ok(vocab.includes('function hasCompleteMovieSense(row, sense)'));
  assert.ok(vocab.includes("['word_type', 'meaning', 'usage_note', 'example_en', 'example_vi'].every"));
  assert.ok(vocab.includes("card.classList.toggle('ldd-vocab-ai-pending', isPendingMovieRow(row))"));
  assert.ok(vocab.includes('.myvocab-item.ldd-vocab-ai-pending{display:none!important}'));
  assert.ok(vocab.includes('if (isPendingMovieRow(canonical)) return'));
  assert.ok(vocab.includes('PENDING_VOCAB_REFRESH_MS = 60000'));
  assert.ok(vocab.includes("const url = REST_PREFIX + 'user_vocabulary?id=' + filter + '&select=*'"));
  assert.ok(vocab.includes('schedulePendingVocabularyRefresh()'));
  assert.ok(vocab.includes('cacheRows(rows)'));
  assert.ok(!vocab.includes('AI đang tra nghĩa, phiên âm, từ loại, cách dùng và bản dịch câu ví dụ'));
});
test('film and vocabulary assets are cache-busted through the UI loader', () => {
  assertAssetRevision(boot, 'ldd-film-cloze.js');
  assert.ok(boot.includes('ldd-vocab-dedup.js?v=20261222-hide-unenriched-film-words2'));
});
