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

test('playback tracks the active timestamped cue and pauses at the end of every cue', () => {
  assert.match(shopMovie, /let currentPlaybackCueIndex = -1/);
  assert.match(shopMovie, /if \(spokenIndex >= 0\) currentPlaybackCueIndex = spokenIndex/);
  assert.match(shopMovie, /reachedReplayEnd\(activePlaybackCue, t\)/);
  assert.match(shopMovie, /currentPlaybackCueIndex = -1;[\s\S]{0,220}stoppedCueIndex = blockedIndex/);
  assert.match(shopMovie, /waitingForAnswer = blankCount > 0 && !alreadyComplete/);
  assert.match(shopMovie, /waitingForNext = !waitingForAnswer/);
});

test('blank-free legacy cues and previously completed cues expose an explicit next action', () => {
  assert.match(shopMovie, /row\.next\.hidden = idx !== stoppedCueIndex \|\| !waitingForNext \|\|[\s\S]*?row\.fields\.length === 0 \|\|[\s\S]*?isComplete\(idx\)/);
  assert.match(shopMovie, /Câu này chưa có ô trống; video tạm dừng tại đây/);
  assert.match(shopMovie, /đã hoàn thành trước đó\. Video đang dừng; bấm “Câu sau”/);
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
