'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const runtime = fs.readFileSync(path.join(root, 'ldd-motion-runtime.js'), 'utf8');
const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');

test('LDD loads the pinned official Motion.dev JavaScript module', () => {
  assert.match(runtime, /cdn\.jsdelivr\.net\/npm\/motion@15\.0\.1\/\+esm/);
  assert.match(runtime, /import\(MOTION_MODULE_URL\)/);
  assert.match(runtime, /motionApi\.animate/);
  assert.match(runtime, /motionApi\.inView/);
  assert.match(runtime, /motionApi\.press/);
});

test('Motion runtime is disabled for reduced motion and the existing opt-out query', () => {
  assert.match(runtime, /ldd-motion.*off/);
  assert.match(runtime, /prefers-reduced-motion:\s*reduce/);
  assert.match(runtime, /if \(isDisabled\(\)\) return/);
});

test('Motion runtime does not alter layout geometry or app event behaviour', () => {
  assert.doesNotMatch(runtime, /preventDefault\s*\(/);
  assert.doesNotMatch(runtime, /innerHTML\s*=/);
  assert.doesNotMatch(runtime, /(?:^|[;{\s])(?:width|height|min-width|max-width|padding|margin|display|position|grid-template-columns|grid-template-rows)\s*:/m);
  assert.match(runtime, /opacity-only entrance/i);
});

test('existing UI loader installs Motion without replacing current modules', () => {
  assert.match(loader, /ensureScript\(['"]ldd-motion-runtime-script['"],\s*['"]ldd-motion-runtime\.js\?v=20261213-motion-dev1['"]\)/);
  assert.match(loader, /if \(!motionPilotOff\)/);
});

test('Motion covers flashcards, film learning, listening/reading/writing/speaking and games', () => {
  for (const selector of [
    '.flashcard', '.flashcard-container', '.flashcard-item',
    '.ldd-film-player', '.ldd-film-transcript', '.ldd-film-segment',
    '.listening-card', '.reading-card', '.writing-card', '.speaking-card',
    '.podcast-player', '.pod-line', '.vocab-race-card', '.vocab-race-question',
    '.ldd-comic-card', '.ldd-comic-page'
  ]) {
    assert.ok(runtime.includes(selector), 'Missing Motion target: ' + selector);
  }
});

test('Motion covers exam screens, question transitions and matching without changing gestures', () => {
  for (const selector of [
    '.ldd-exam-paper', '.ldd-exam-inline-sheet',
    '.ldd-exam-match-trigger', '.ldd-mlh7-section',
    '.ldd-mlh7-question', '.test-question', '.question-card',
    '.quiz-question', '.matching-question'
  ]) {
    assert.ok(runtime.includes(selector), 'Missing exam Motion target: ' + selector);
  }
  assert.match(runtime, /attributes:\s*true/);
  assert.match(runtime, /attributeFilter:\s*\['class', 'aria-hidden'\]/);
  assert.match(runtime, /opacity-only/i);
  assert.doesNotMatch(runtime, /preventDefault\s*\(/);
  assert.doesNotMatch(runtime, /stopPropagation\s*\(/);
});

test('Motion uses opacity-only transitions so flashcard flips and responsive geometry remain owned by the app', () => {
  assert.match(runtime, /Opacity-only: preserve card flips/);
  assert.doesNotMatch(runtime, /transform:\s*\[/);
  assert.doesNotMatch(runtime, /height:\s*\[/);
  assert.doesNotMatch(runtime, /width:\s*\[/);
});
