'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const shopMovie = fs.readFileSync(path.resolve(__dirname, '../ldd-film-cloze.js'), 'utf8');

test('movie exercise rows follow the same time-sorted cues used by playback', () => {
  assert.match(shopMovie, /const cues = displayEntries\.map\(entry => entry\.cue\)/);
  assert.match(shopMovie, /cues\.forEach\(\(cue, idx\) => \{/);
  assert.doesNotMatch(shopMovie, /const items = \[\];[\s\S]{0,180}raw\.forEach\(\(cue, idx\)/);
  assert.match(shopMovie, /const sourceIndexAt = idx => displayEntries\[idx\]\?\.sourceIndex \?\? idx/);
});


test('pause schedule includes every clozed cue in end-time order, including overlaps, and skips blank-free cues', () => {
  const helperStart = shopMovie.indexOf('  function blankCueStopOrder(items) {');
  const helperEnd = shopMovie.indexOf('\n  // A single answer slot', helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart, 'pure pause-order helper exists');
  const blankCueStopOrder = new Function(
    shopMovie.slice(helperStart, helperEnd) + '\nreturn blankCueStopOrder;'
  )();
  const items = [
    { start: 0, end: 3, blankCount: 0 },
    { start: 2, end: 6, blankCount: 1 },
    { start: 2.2, end: 4, blankCount: 2 },
    { start: 2.5, end: 4, blankCount: 1 },
    { start: 7, end: 8, blankCount: 0 },
    { start: 9, end: 10, blankCount: 1 }
  ];
  assert.deepEqual(blankCueStopOrder(items), [2, 3, 1, 5]);
  assert.match(shopMovie, /blankCount: blanksIn\(cue\?\.text\)\.length/);
  assert.match(shopMovie, /const rebuildBlankStopOrder = \(fromTime = 0\) =>/);
  assert.match(shopMovie, /rebuildBlankStopOrder\(replayStartTime\)/);
  assert.match(shopMovie, /rebuildBlankStopOrder\(t\)/);
  assert.match(shopMovie, /if \(!teacherPreview && nextBlankCue &&\s*t >= nextBlankCue\.end - 0\.055\)/);
  assert.match(shopMovie, /nextBlankStopOrderIndex \+= 1/);
  assert.doesNotMatch(shopMovie, /waitingForAnswer|alreadyComplete/);
});

test('every timed dialogue exposes the next action even when its cloze is unanswered', () => {
  assert.match(shopMovie, /row\.next\.hidden = idx !== stoppedCueIndex \|\| !waitingForNext;/);
  assert.match(shopMovie, /Nhấn Phát hoặc Space để sang hội thoại tiếp theo/);
  assert.match(shopMovie, /const canAdvance = waitingForNext && stoppedCueIndex === idx/);
});

test('auto cloze processing includes short dialogue and refuses a partially repaired cue list', () => {
  assert.match(shopMovie, /const AUTO_CLOZE_MIN_WORDS = 1/);
  assert.match(shopMovie, /kể cả câu rất ngắn/);
  assert.match(shopMovie, /vẫn phải chọn từ\/cụm mang nghĩa giao tiếp rõ nhất/);
  assert.match(shopMovie, /if \(!String\(cue\?\.text \|\| ''\)\.trim\(\) \|\| !blanks\.length\) return true/);
  assert.match(shopMovie, /alignedVietnameseFocusSpans\(cue\) === null/);
  assert.match(shopMovie, /Đục lỗ từng câu · căn đậm nghĩa Việt/);
});

test('teacher editor flags overlong cues and blocks republishing extreme segments without source timestamps', () => {
  assert.match(shopMovie, /const cueQualityIssues = \(segments, maxWords = 40, maxSeconds = 18\)/);
  assert.match(shopMovie, /const longCues = cueQualityIssues\(s, 28, 12\)/);
  assert.match(shopMovie, /cueQualityIssues\(withTranslations, 40, 18\)/);
  assert.match(shopMovie, /Hệ thống không tự bịa mốc kết thúc/);
});
