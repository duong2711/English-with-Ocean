'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const film = fs.readFileSync(path.resolve(__dirname, '../ldd-film-cloze.js'), 'utf8');
const boot = fs.readFileSync(path.resolve(__dirname, '../ldd-ui-upgrade.js'), 'utf8');

test('film cloze uses the authenticated AI dictionary to enrich vocabulary entries', () => {
  const start = film.indexOf('async function queueFilmVocabularyEnrichment');
  const end = film.indexOf('const scoreLabel', start);
  assert.ok(start >= 0 && end > start, 'AI enrichment helper is present');
  const helper = film.slice(start, end);

  assert.match(helper, /client\.functions\.invoke\('ai-proxy'/);
  for (const field of [
    'p_word_type', 'p_meaning', 'p_usage_note',
    'p_phonetic', 'p_example_en', 'p_example_vi'
  ]) assert.ok(helper.includes(field), field + ' is stored');

  assert.match(helper, /ai\.found !== true/);
  assert.match(helper, /exampleVi/);
  assert.match(helper, /Không làm giàu được từ đục lỗ bằng AI/);
});

test('both correct answers and revealed hints trigger film vocabulary enrichment', () => {
  assert.ok(film.includes(
    'queueFilmVocabularyEnrichment(hintedWord, exampleSentence, lesson.title, true)'
  ), 'hinted words use the already-saved vocabulary record');
  assert.ok(film.includes(
    'queueFilmVocabularyEnrichment(correctWord, exampleSentence, lesson.title, false)'
  ), 'correct answers are first added to the vocabulary bank');
});

test('film script cache is refreshed for the AI vocabulary change', () => {
  assert.ok(boot.includes('ldd-film-cloze.js?v=20261222-film-cloze-ai-vocab1'));
});
