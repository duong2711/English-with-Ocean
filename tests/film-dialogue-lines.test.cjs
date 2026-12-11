'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const js = fs.readFileSync(path.resolve(__dirname, '../ldd-film-cloze.js'), 'utf8');
const css = fs.readFileSync(path.resolve(__dirname, '../ldd-film-cloze.css'), 'utf8');

test('dialogue splitting uses only existing newlines and preserves every character', () => {
  const match = js.match(/function dialogueLinesOf\\(source\\) \\{[\\s\\S]*?\\n  \\}/);
  assert.ok(match, 'the display-only line splitter exists');
  const dialogueLinesOf = vm.runInNewContext('(' + match[0] + ')');
  const original = 'First speaker: {hello}.\\nSecond speaker: How are you?\\nThird speaker: Fine.';
  const lines = Array.from(dialogueLinesOf(original));
  assert.deepEqual(lines, [
    'First speaker: {hello}.',
    'Second speaker: How are you?',
    'Third speaker: Fine.'
  ]);
  assert.equal(lines.join('\\n'), original, 'no wording, punctuation, or whitespace is lost');
});

test('merged transcript lines render as separate display blocks without creating new cues', () => {
  assert.match(js, /function appendDialogueLines\\(container, source, renderLine\\)/);
  assert.match(js, /appendDialogueLines\\(sentence, cue\\.text/);
  assert.match(js, /appendDialogueLines\\(sentence, updatedCue\\.text/);
  assert.match(css, /\\.ldd-film-dialogue-line\\s*\\{[^}]*display:block/s);
  assert.match(css, /\\.ldd-film-dialogue-line \\+ \\.ldd-film-dialogue-line\\s*\\{/);
});
