'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('preparation screens mirror the original Tìm từ còn thiếu (Đám mây) visual language', () => {
  const css = read('ldd-game-setup-unified.css');
  const cloud = read('ldd-word-cloud.css');
  assert.ok(cloud.includes('linear-gradient(142deg,#0b1536,#1d244f 63%,#102e49)'));
  assert.ok(css.includes('linear-gradient(142deg,#0b1536,#1d244f 63%,#102e49)'));
  assert.ok(css.includes('rgba(255,255,255,.055)'));
  assert.ok(css.includes('rgba(141,163,225,.32)'));
  assert.ok(css.includes('linear-gradient(110deg,#28c1e4,#8170fa)'));
  for (const selector of [
    '#shooter-panel .shooter-shell',
    '#vocab-race-panel',
    '#tab-giai-tri #loto-panel',
    '#shooter-panel .shooter-box',
    '#vocab-race-panel .vocab-race-entry-card',
    '#tab-giai-tri #loto-panel .loto-pick-card'
  ]) assert.ok(css.includes(selector), 'Missing cloud-style mapping: ' + selector);
  assert.ok(!css.includes('#ldd-cloud-panel .ldd-cloud-box {'));
  assert.doesNotMatch(css, /#ldd-cloud-panel \.ldd-cloud-shell\s*\{[^}]*\b(background|border|border-radius|padding|box-shadow)\s*:/s);
});

test('cloud setup CSS is refreshed and loaded after the Vocab Race style layers', () => {
  const bootstrap = read('ldd-vocab-race.js');
  const loader = read('ldd-ui-upgrade.js');
  const index = read('index.html');
  assert.ok(bootstrap.includes('ldd-game-setup-unified.css?v=20261220-cloud-reference2'));
  assert.ok(loader.includes('ldd-vocab-race.js?v=20261219-solo-abandon1&panel-width=20261220-v2&setup-ui=20261220-cloud-reference2'));
  assert.ok(index.includes('game-setup-ui=20261220-cloud-reference2'));
});

test('desktop setup remains vertically centered and mobile setup remains single-column', () => {
  const css = read('ldd-game-setup-unified.css');
  assert.ok(css.includes('justify-content: center;'));
  assert.ok(css.includes('min-height: calc(100svh - var(--ldd-game-header-offset, 86px) - 56px)'));
  assert.ok(css.includes('@media (max-width: 720px)'));
  assert.ok(css.includes('grid-template-columns: minmax(0,1fr) !important;'));
});

test('active skins use the cloud panel and card surface tokens for other game setups', () => {
  const css = read('ldd-game-setup-unified.css');
  assert.ok(css.includes('body[data-ldd-web-skin] #inside #shooter-panel .shooter-shell'));
  assert.ok(css.includes('body[data-ldd-web-skin] #inside #tab-giai-tri #vocab-race-panel .vocab-race-entry-card'));
  assert.ok(css.includes('body[data-ldd-web-skin] #inside #tab-giai-tri #loto-panel .loto-pick-card'));
  assert.ok(css.includes('background:var(--game-panel-soft)!important;'));
  assert.ok(css.includes('color:var(--game-muted)!important;'));
});
