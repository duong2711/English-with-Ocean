const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const main = fs.readFileSync(path.resolve(__dirname, '../scriptphonetics.js'), 'utf8');
const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

// Keep the HTML asset-version assertion synchronized with the production cache-bust.
function testHistory(entries, progress) {
  const begin = main.indexOf('function savedPronunciationScore(progress) {');
  const end = main.indexOf('// [MỚI] Badge số', begin);
  assert(begin > 0 && end > begin, 'find the exact pronunciation history helpers');
  const pureHelpers = main.slice(begin, end);
  return Function('myVocabList', 'vocabWordProgressMap', `
    'use strict';
    function normalizeWord(w) { return String(w || '').toLowerCase().trim(); }
    ${pureHelpers}
    return { savedPronunciationScore, recordedPronunciationForWord, isVocabWordPronounced };
  `)(entries, progress);
}

test('prior pronunciation scores from 0 to 100 prevent a repeat requirement', () => {
  const entries = [
    { id: 7, word: 'Apple', word_norm: 'apple' },
    { id: 8, word: 'APPLE', word_norm: 'apple' },
    { id: 9, word: 'banana' },
    { id: 10, word: 'pear' }
  ];
  const api = testHistory(entries, {
    '7': { pron_score: null, pron_first_checked: false },
    '8': { pron_score: 0, pron_first_checked: true },
    '9': { pron_score: '87.5', pron_first_checked: true },
    '10': { pron_score: null, pron_first_checked: false }
  });
  assert.deepEqual(api.recordedPronunciationForWord('apple'), { id: 8, score: 0 });
  assert.deepEqual(api.recordedPronunciationForWord('BANANA'), { id: 9, score: 87.5 });
  assert.equal(api.isVocabWordPronounced(7), true, 'same spelling with another meaning is already scored');
  assert.equal(api.isVocabWordPronounced(8), true);
  assert.equal(api.isVocabWordPronounced(9), true);
  assert.equal(api.isVocabWordPronounced(10), false);
  assert.equal(api.recordedPronunciationForWord('pear'), null);
});

test('missing, malformed or out-of-range scores do not bypass the first reading', () => {
  const api = testHistory([], {});
  for (const value of [null, undefined, '', 'abc', -1, 101, Infinity]) {
    assert.equal(api.savedPronunciationScore({ pron_score: value, pron_first_checked: true }), null);
  }
  assert.equal(api.savedPronunciationScore({ pron_score: '0' }), 0);
  assert.equal(api.savedPronunciationScore({ pron_score: 100 }), 100);
  assert.equal(api.savedPronunciationScore(null), null);
});

test('word tap checks account-specific history before deciding whether to gate', () => {
  const start = main.indexOf('async function handleWordTap(wordEl) {');
  const end = main.indexOf('window.lddExamLookupWord = handleWordTap;', start);
  const handler = main.slice(start, end);
  assert(start > 0 && end > start);
  assert(handler.includes('const lookupToken = ++wordLookupSeq;'));
  assert(handler.includes('await ensureMyVocabLoaded();'));
  assert(handler.includes('const recorded = recordedPronunciationForWord(norm);'));
  assert(handler.includes('wordLookupPronounceRequired = wordLookupIsGatedContext(wordEl, norm) && (recorded === null || (wordLookupExcluded && recorded.score < VOCAB_PRON_PASS_THRESHOLD));'));
  assert(handler.indexOf('window.speakEnglishWord(rawWord)') < handler.indexOf('await ensureMyVocabLoaded()'),
    'iOS speech remains in the synchronous tap');
  assert(handler.indexOf('await ensureMyVocabLoaded()') < handler.indexOf('const recorded = recordedPronunciationForWord(norm);'));
  assert(handler.includes('wordLookupPronounceVocabId = recorded ? recorded.id'));
});


test('an ordinary word lookup stays locked while pronunciation history is loading', () => {
  const start = main.indexOf('async function handleWordTap(wordEl) {');
  const end = main.indexOf('window.lddExamLookupWord = handleWordTap;', start);
  const handler = main.slice(start, end);
  const pendingAt = handler.indexOf('wordLookupGatePending = !isExamLookup;');
  const ensureAt = handler.indexOf('await ensureMyVocabLoaded();');
  const recordedAt = handler.indexOf('const recorded = recordedPronunciationForWord(norm);');
  const releaseAt = handler.indexOf('wordLookupGatePending = false;');
  assert(pendingAt >= 0 && pendingAt < ensureAt,
    'lock must start before any asynchronous history loading');
  assert(recordedAt >= 0 && releaseAt > recordedAt,
    'release the pending lock only after pronunciation history is checked');

  const closeStart = main.indexOf('function closeWordLookupPopup(force) {');
  const closeEnd = main.indexOf('if (wordLookupCloseBtn)', closeStart);
  const closeHandler = main.slice(closeStart, closeEnd);
  assert(closeHandler.includes('wordLookupGatePending ||'));
  assert(closeHandler.includes('wordLookupPronounceRequired && !wordLookupPronounceDone && !wordLookupMicBlocked'));
  assert(!closeHandler.includes('isMicRecordingSupported()'),
    'unsupported recording must not silently bypass the gate before the learner tries the microphone');
});

test('previously scored words can be viewed and optionally practiced without locking the popup', () => {
  assert(main.includes('wordLookupPronounceRequired = recorded === null;'));
  assert(main.includes("wordLookupPronounceStatus.textContent = '📝 ' + label"));
  assert(main.includes("wordLookupPronounceRow.style.display = wordLookupPreviousScore === null ? 'none' : 'flex';"));
  assert(main.includes('wordLookupPronounceRequired && !wordLookupPronounceDone && !wordLookupMicBlocked'));
  assert(main.includes('recordPronunciationAttempt(wordLookupPronounceVocabId, score)'));
  assert(html.includes('scriptphonetics.js?v=20261221-word-lookup-close-gate'));
});

test('personal vocabulary paints after the primary list query without waiting for lookup-history pagination', () => {
  const start = main.indexOf('async function ensureMyVocabLoaded()');
  const end = main.indexOf('// [MỚI] Tải tiến độ học từng từ', start);
  const loader = main.slice(start, end);
  assert(start > 0 && end > start, 'find the vocabulary loader');
  const paintAt = loader.indexOf('renderMyVocabPanel();');
  const historyAt = loader.indexOf('startWordLookupHistoryLoad(loadingUser);');
  const progressAt = loader.indexOf('await loadVocabWordProgress(loadingUser);');
  assert(paintAt >= 0 && historyAt > paintAt && progressAt > historyAt,
    'paint the list first, then start history in the background and load progress');
  assert(!loader.includes('await loadWordLookupHistory()'),
    'lookup history must not block the vocabulary panel');
  assert(loader.includes('if (myVocabLoadPromise && myVocabLoadingUserId === requestedUser)'),
    'parallel callers should share one in-flight vocabulary load');
});

test('personal vocabulary rendering uses one pronunciation-index pass, not a list scan per word', () => {
  const start = main.indexOf('function renderMyVocabPanel() {');
  const end = main.indexOf('function renderMyVocabIfOpen()', start);
  const renderer = main.slice(start, end);
  assert(start > 0 && end > start, 'find the personal vocabulary renderer');
  assert(renderer.includes('const pronunciationByWord = new Map();'));
  assert(renderer.includes('pronunciationByWord.get(normalizeWord(v.word_norm || v.word))'));
  assert(!renderer.includes('recordedPronunciationForWord('),
    'avoid scanning the whole vocabulary list once for every rendered card');
});
