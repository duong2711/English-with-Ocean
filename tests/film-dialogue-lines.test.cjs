'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const filmNormalize = require('../ldd-film-normalize.js');

const js = fs.readFileSync(path.resolve(__dirname, '../ldd-film-cloze.js'), 'utf8');
const css = fs.readFileSync(path.resolve(__dirname, '../ldd-film-cloze.css'), 'utf8');

test('dialogue splitting uses only existing newlines and preserves every character', () => {
  const start = js.indexOf('function dialogueLinesOf(source) {');
  const end = js.indexOf('\n  }', start) + 4;
  assert.ok(start >= 0 && end > start, 'the display-only line splitter exists');
  const dialogueLinesOf = vm.runInNewContext('(' + js.slice(start, end) + ')');
  const original = 'First speaker: {hello}.\nSecond speaker: How are you?\nThird speaker: Fine.';
  const lines = Array.from(dialogueLinesOf(original));
  assert.deepEqual(lines, [
    'First speaker: {hello}.',
    'Second speaker: How are you?',
    'Third speaker: Fine.'
  ]);
  assert.equal(lines.join('\n'), original, 'no wording, punctuation, or whitespace is lost');
});

test('merged transcript lines render as separate display blocks without creating new cues', () => {
  assert.ok(js.includes('function appendDialogueLines(container, source, renderLine)'));
  assert.ok(js.includes('appendDialogueLines(sentence, cue.text'));
  assert.ok(js.includes('appendDialogueLines(sentence, updatedCue.text'));
  assert.ok(css.includes('.ldd-film-dialogue-line {'));
  assert.ok(css.includes('.ldd-film-dialogue-line + .ldd-film-dialogue-line {'));
});


function getDialogueFocusHelpers() {
  const start = js.indexOf('  function dialogueFocusPartsOf(source) {');
  const end = js.indexOf('  function appendDialogueLines(container, source, renderLine) {', start);
  assert.ok(start >= 0 && end > start, 'dialogue focus helpers are present');
  return new Function('filmNormalize',
    js.slice(start, end) + '\nreturn { dialogueFocusPartsOf, dialogueFocusTimeline };'
  )(filmNormalize);
}

test('focus segmentation preserves the exact source text while separating sentences and speaker turns', () => {
  const { dialogueFocusPartsOf } = getDialogueFocusHelpers();
  const source = 'He said {come} here. /- She answered, "Not now!" Then she left.';
  const parts = dialogueFocusPartsOf(source);
  assert.equal(parts.map(part => part.text).join(''), source);
  assert.deepEqual(parts.filter(part => part.focusable).map(part => part.text), [
    'He said {come} here.',
    'She answered, "Not now!"',
    'Then she left.'
  ]);
  assert.ok(parts.some(part => !part.focusable && part.text.includes('/-')),
    'speaker marker remains visible between focusable parts');
});

test('focus timeline estimates each inner segment within its parent cue and ends exactly at cue end', () => {
  const { dialogueFocusTimeline } = getDialogueFocusHelpers();
  const source = [
    { text: 'Yes.' },
    { text: 'I need to talk to you about something important.' },
    { text: 'Really?' }
  ];
  const timeline = dialogueFocusTimeline(source, 12, 21);
  assert.equal(timeline.length, 3);
  assert.equal(timeline[0].startTime, 12);
  assert.equal(timeline[2].endTime, 21);
  assert.ok(timeline.every((part, index) =>
    part.endTime > part.startTime &&
    (index === 0 || part.startTime === timeline[index - 1].endTime)
  ));
  assert.ok(timeline[1].endTime - timeline[1].startTime >
    timeline[0].endTime - timeline[0].startTime,
    'longer dialogue receives more of the parent cue duration');
  assert.deepEqual(timeline.map(part => part.text), source.map(part => part.text));
});

test('automatic dialogue focus follows video time and exposes an accessible focus toggle', () => {
  assert.match(js, /activateDialogueFocus\(activePlaybackCue, t\)/);
  assert.match(js, /heading\.append\(numberGroup, playControls\);/);
  assert.match(js, /focusParts: dialogueFocusRender\.parts, focusBar: dialogueFocusRender\.bar, focusTimeline/);
  assert.match(js, /focusToggle\.hidden = !items\.some\(row => row\.focusTimeline\?\.length > 1\)/);
  assert.match(js, /row\.focusCount\.textContent = \(nextPart \+ 1\) \+ ' \/ ' \+ timeline\.length/);
  assert.match(js, /aria-pressed', 'true'/);
  assert.match(js, /focusToggle\.textContent = focusModeEnabled \? 'Tắt focus' : 'Bật focus'/);
  assert.match(css, /ldd-film-caption-practice-list\.is-focus-mode[\s\S]*?filter:blur\(1px\)/);
  assert.match(css, /ldd-film-dialogue-focus-bar/);
  assert.match(css, /ldd-film-caption-focus-toggle\\[hidden\\]\\{display:none!important\\}/);
  assert.match(css, /prefers-reduced-motion:reduce[\s\S]*?ldd-film-dialogue-focus-unit/);
});
