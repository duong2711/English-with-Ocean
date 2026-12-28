'use strict';

const test = require('node:test');
const assertAssetRevision = require('./assert-asset-revision.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const runtime = fs.readFileSync(path.join(root, 'ldd-motion-runtime.js'), 'utf8');
const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');

test('LDD loads the pinned official Motion.dev JavaScript module', () => {
  assert.match(runtime, /cdn\.jsdelivr\.net\/npm\/motion@15\.0\.2\/\+esm/);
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
  assert.doesNotMatch(runtime, /(?:^|[;{\s])(?:width|height|min-width|max-width|padding|display|position|grid-template-columns|grid-template-rows)\s*:/m);
  assert.match(runtime, /opacity-only entrance/i);
});

test('existing UI loader installs Motion without replacing current modules', () => {
  assert.match(loader, /ensureScript\(['"]ldd-motion-runtime-script['"],\s*['"]ldd-motion-runtime\.js\?v=/);
  assertAssetRevision(loader, 'ldd-motion-runtime.js');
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

test('Motion.dev hover adds subtle spring feedback to learning and entertainment cards', () => {
  assert.ok(runtime.includes('motionApi.hover(element'));
  assert.ok(runtime.includes('function bindHover(element)'));
  assert.ok(runtime.includes('scale: 1.012, y: -2'));
  assert.ok(runtime.includes('scale: 1, y: 0'));
  for (const selector of [
    '.ldd-home-stat', '.news-card', '.school-vocab-card',
    '.roadmap-day-card', '.ldd-stage-card', '.ldd-reading-passage',
    '.ldd-writing-brief', '.ldd-listening-lesson', '.ldd-speaking-card',
    '.podcast-card', '.ldd-comic-card', '.ldd-entertainment-root-card'
  ]) {
    assert.ok(runtime.includes(selector), 'Missing hover target: ' + selector);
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

test('Motion targets the LDD home dashboard, shop, roadmaps, all skills and admin surfaces', () => {
  for (const selector of [
    '.ldd-home-dashboard', '.ldd-home-action', '.ldd-shop-card',
    '.kid-flashcard', '.ldd-stage-card', '.ldd-reading-passage',
    '.ldd-listening-bank', '.ldd-writing-brief', '.ldd-speaking-card',
    '.ldd-podcast-card', '.ldd-wimpy-reader', '.ldd-cloud-lobby',
    '.ldd-teacher-tools-panel', '.about-linkbio-shell'
  ]) {
    assert.ok(runtime.includes(selector), 'Missing platform-wide Motion target: ' + selector);
  }
});

test('newly mounted learning cards animate without hiding existing first-paint content', () => {
  assert.match(runtime, /function bindReveal\(element, isDynamic(, knownRect)?\)/);
  assert.match(runtime, /if \(isDynamic && rect\.top < window\.innerHeight/);
  assert.match(runtime, /node\.isConnected\) added\.add\(node\)/);
  assert.match(runtime, /if \(added\.has\(parent\)\) return false/);
  assert.match(runtime, /scanTrees\(roots, true\)/);
  assert.match(runtime, /initial viewport content is left untouched/i);
});

test('flashcard flipping uses a separate outer-shell pulse and preserves the inner CSS flip', () => {
  assert.match(runtime, /\.kid-flashcard\.flipped/);
  assert.match(runtime, /motionApi\.animate\(target, \{ scale: \[0\.975, 1\] \}/);
  assert.match(runtime, /inner rotateY flip stays owned by the existing card CSS/i);
});

test('home-side, today shell and live cards do not receive hover zoom', () => {
  const match = runtime.match(/const HOVER_SELECTOR = \[([\s\S]*?)\]\.join\('\s*,\s*'\);/);
  const hoverTargets = match ? match[1] : '';
  assert.ok(hoverTargets.includes("'.ldd-home-stat'"));
  assert.doesNotMatch(hoverTargets, /\.ldd-home-side|\.ldd-today-shell|\.ldd-home-live-card/);
  // They remain valid reveal targets; only hover transform binding is removed.
  assert.match(runtime, /const REVEAL_SELECTOR[\s\S]*?\.ldd-home-side/);
  assert.match(runtime, /const REVEAL_SELECTOR[\s\S]*?\.ldd-home-live-card/);
});

test('the HTML entry point cache-busts the UI loader after hover fixes', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(html.includes('ldd-ui-upgrade.js?v='));
  assert.ok(loader.includes('ldd-motion-pilot.css?v=20261215-shop-press-scale-off1'));
});

test('large personal vocabulary lists are not individually animated or hover-bound', () => {
  const reveal = runtime.match(/const REVEAL_SELECTOR = \[([\s\S]*?)\]\.join\('\s*,\s*'\);/);
  const hover = runtime.match(/const HOVER_SELECTOR = \[([\s\S]*?)\]\.join\('\s*,\s*'\);/);
  assert.ok(reveal && hover, 'find Motion target selectors');
  assert.doesNotMatch(reveal[1], /\.myvocab-item/);
  assert.doesNotMatch(hover[1], /\.myvocab-item/);
});

test('Motion runtime respects the account-level effects preference and can restart when re-enabled', () => {
  assert.match(runtime, /classList\.contains\('ldd-effects-disabled'\)/);
  assert.match(runtime, /if \(isDisabled\(\)\) return/);
  assert.match(runtime, /ldd:effects-preference-changed/);
  assert.match(runtime, /event\.detail\.enabled !== true/);
  assert.match(runtime, /document\.body\.querySelectorAll\(BUTTON_SELECTOR\)\.forEach\(bindPress\)/);
  assert.match(runtime, /document\.body\.querySelectorAll\(HOVER_SELECTOR\)\.forEach\(bindHover\)/);
  assert.match(runtime, /isDisabled\(\) \|\| target\.disabled/);
  assert.match(runtime, /isDisabled\(\) \|\| target\.matches/);
});
