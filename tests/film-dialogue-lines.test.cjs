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

test('film dialogue transcript keeps the original plain line rendering without focus mode', () => {
  assert.doesNotMatch(js, /dialogueFocusPartsOf|dialogueFocusTimeline|activateDialogueFocus|focusToggle/);
  assert.doesNotMatch(css, /ldd-film-dialogue-focus|ldd-film-caption-focus-toggle|is-focus-mode/);
  assert.match(js, /function appendDialogueLines\(container, source, renderLine\)/);
  assert.match(js, /appendDialogueLines\(sentence, cue\.text/);
});
