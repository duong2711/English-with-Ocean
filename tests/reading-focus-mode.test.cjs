'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'ldd-reading-focus.css'), 'utf8');
const js = fs.readFileSync(path.join(root, 'ldd-reading-focus.js'), 'utf8');
const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');

test('Reading Focus is loaded through the existing UI upgrade bootstrap', () => {
  assert.match(loader, /ldd-reading-focus\.css\?v=20261214-lucian-focus1/);
  assert.match(loader, /ldd-reading-focus\.js\?v=20261214-lucian-focus1/);
});

test('Reading Focus is limited to the Reading tab and only appears inside an open stage', () => {
  assert.match(js, /const PAGE_ID = 'tab-luyen-doc'/);
  assert.match(js, /const STAGE_IDS = \['rd-stage1-panel', 'rd-stage2-panel', 'rd-stage3-panel'\]/);
  assert.match(js, /function isReadingStageOpen\(\)/);
  assert.match(js, /control\.hidden = !available/);
});

test('Reading Focus can be toggled off by its button or Escape', () => {
  assert.match(js, /aria-pressed/);
  assert.match(js, /event\.key === 'Escape'/);
  assert.match(js, /setFocusMode\(!document\.body\.classList\.contains\(BODY_CLASS\)\)/);
  assert.match(js, /tabButton\.getAttribute\('data-main-target'\) !== PAGE_ID/);
});

test('Reading Focus uses existing theme tokens and does not introduce layout motion', () => {
  assert.match(css, /var\(--ldd-color-accent-bg/);
  assert.match(css, /var\(--ldd-color-on-accent/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.doesNotMatch(css, /(?:^|[;{\s])transform\s*:/m);
  assert.doesNotMatch(css, /@keyframes/);
});
