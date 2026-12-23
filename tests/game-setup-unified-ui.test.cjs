'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('all four game preparation screens share the same UI layer without touching live gameplay', () => {
  const css = read('ldd-game-setup-unified.css');
  assert.ok(css.includes('html.ldd-game-setup:not(.ldd-game-live)'));
  for (const selector of [
    '#shooter-panel .shooter-box',
    '#vocab-race-panel .vocab-race-entry-card',
    '#ldd-cloud-panel .ldd-cloud-box',
    '#tab-giai-tri #loto-panel .loto-pick-card'
  ]) assert.ok(css.includes(selector), 'Missing shared setup card: ' + selector);
  assert.ok(css.includes('--ldd-setup-surface'));
  assert.ok(css.includes('--ldd-setup-line'));
  assert.ok(css.includes('--ldd-setup-accent'));
  assert.ok(css.includes('@media (max-width: 760px)'));
  assert.ok(css.includes('@media (max-width: 600px)'));
  assert.ok(css.includes('Compact setup is still the same design system'));
});

test('the shared preparation layer loads after Vocab Race visual layers', () => {
  const bootstrap = read('ldd-vocab-race.js');
  const loader = read('ldd-ui-upgrade.js');
  const index = read('index.html');
  assert.ok(bootstrap.includes('ldd-game-setup-unified-style'));
  assert.ok(bootstrap.includes('ldd-game-setup-unified.css?v=20261220-race-shell5'));
  assert.ok(loader.includes('ldd-vocab-race.js?v=20261219-solo-abandon1&panel-width=20261220-v2&setup-ui=20261220-v7&loto-shell=20261220-v1&loto-shell2=20261220-v1&race-shell=20261220-v4'));
  assert.ok(index.includes('game-setup-ui=20261220-v3&loto-shell=20261220-v1&loto-shell2=20261220-v1&ent-game-shell=20261220-v1&race-shell=20261220-v2&game-open-chrome=20261220-v1&cloud-back=20261220-v2&game-shell-match=20261220-v2&game-chrome-hide=20261220-v3&race-inner-shell=20261220-v1&game-parent-view=20261220-v1&game-prep-hide=20261220-v1'));
});

test('desktop centering only targets the currently visible game panel', () => {
  const css = read('ldd-game-setup-unified.css');
  assert.ok(css.includes('#shooter-panel[style*="display: block"]'));
  assert.ok(css.includes('#vocab-race-panel[style*="display: block"]'));
  assert.ok(css.includes('#tab-giai-tri #loto-panel[style*="display: block"]'));
  assert.ok(css.includes('#ldd-cloud-panel:not([hidden]):not(.is-cloud-playing)'));
});

test('Loto preparation header and game content share one skin-backed shell', () => {
  const index = read('index.html');
  const css = read('ldd-game-setup-unified.css');
  const fit = read('ldd-game-fit.css');
  assert.ok(index.includes('<div class="loto-setup-shell" id="loto-setup-shell">'));
  const panelStart = index.indexOf('<div id="loto-panel" style="display:none;">');
  const shellStart = index.indexOf('<div class="loto-setup-shell" id="loto-setup-shell">', panelStart);
  const headerStart = index.indexOf('<div class="grammar-panel-header">', shellStart);
  const contentStart = index.indexOf('<div id="loto-game-panel">', headerStart);
  const tableStart = index.indexOf('<div class="loto-table-screen"', contentStart);
  assert.ok(panelStart >= 0 && shellStart > panelStart && headerStart > shellStart);
  assert.ok(contentStart > headerStart && tableStart > contentStart);
  assert.ok(index.indexOf('</div>', tableStart) > tableStart);
  assert.ok(css.includes('var(--game-panel,var(--ldd-setup-surface,#f5f7fb))'));
  assert.ok(css.includes('var(--game-panel-soft,var(--ldd-setup-card,#ffffff))'));
  assert.ok(css.includes('.loto-setup-shell > .grammar-panel-header'));
  assert.ok(css.includes('.loto-setup-shell > #loto-game-panel'));
  assert.ok(fit.includes('#loto-panel.is-loto-playing > .loto-setup-shell{display:contents!important}'));
  assert.ok(fit.includes('#loto-panel > .loto-setup-shell > .grammar-panel-header > #loto-back-btn'));
});


test('the Entertainment hero and parent Back button follow actual visible game panels', () => {
  const entertainment = read('ldd-entertainment.js');
  const fit = read('ldd-game-fit.css');
  const loader = read('ldd-ui-upgrade.js');
  assert.ok(entertainment.includes("const GAME_PANEL_SELECTOR = '#loto-panel, #shooter-panel, #vocab-race-panel, #ldd-cloud-panel'"));
  assert.ok(entertainment.includes("tab.classList.toggle('ldd-ent-game-open', hasOpenGame)"));
  assert.ok(entertainment.includes("games.classList.toggle('ldd-ent-game-open', hasOpenGame)"));
  assert.ok(entertainment.includes("subtree: true"));
  assert.ok(entertainment.includes("attributeFilter: ['style', 'hidden', 'class']"));
  assert.ok(entertainment.includes("record.target === games || record.target.matches(GAME_PANEL_SELECTOR)"));
  assert.ok(fit.includes('#tab-giai-tri.ldd-ent-game-open .ldd-entertainment-hero'));
  assert.ok(fit.includes('#ldd-ent-games-panel.ldd-ent-game-open:not([hidden]) {'));
  assert.ok(fit.includes('#ldd-ent-games-panel.ldd-ent-game-open:not([hidden]) > .ldd-ent-panel-heading'));
  assert.ok(fit.includes('#ldd-ent-games-panel.ldd-ent-game-open:not([hidden]) > #entertainment-games-grid'));
  assert.ok(fit.includes('#tab-giai-tri.ldd-ent-game-open #ldd-ent-games-panel > .ldd-ent-panel-heading'));
  assert.ok(fit.includes('Definitive preparation-window cleanup'));
  assert.ok(loader.includes('prep-parent-hide=20261220-v1'));
  assert.ok(fit.includes('#ldd-ent-games-panel:not([hidden]):has(> #loto-panel[style*="display: block"])'));
  assert.ok(fit.includes('#ldd-ent-games-panel:not([hidden]):has(> #loto-panel[style*="display: block"]) > :is(.ldd-ent-panel-heading, #entertainment-games-grid)'));
  assert.ok(fit.includes('display: contents !important;'));
});

test('all game-specific back controls use the unified Back label outside active play', () => {
  const race = read('ldd-vocab-race-v5.js');
  const shooter = read('ldd-vocab-shooter.js');
  const index = read('index.html');
  assert.match(race, /id="vocab-race-back-btn">← Quay lại/);
  assert.match(shooter, /id="shooter-back" class="shooter-back">← Quay lại/);
  assert.match(index, /id="loto-back-btn">← Quay lại/);
});
  
test('Vocab Race wraps its setup content in the same shell as Word Cloud', () => {
  const setup = read('ldd-game-setup-unified.css');
  const motion = read('ldd-vocab-race-v10-motion.css');
  const skins = read('ldd-web-skins.css');
  const race = read('ldd-vocab-race-v5.js');
  const cloud = read('ldd-word-cloud-game.js');
  const index = read('index.html');
  assert.ok(setup.includes('#vocab-race-panel > .vocab-race-shell,'));
  assert.ok(setup.includes('#ldd-cloud-panel .ldd-cloud-shell,'));
  assert.ok(setup.includes('border-radius: 22px !important;'));
  assert.ok(setup.includes('background: linear-gradient(145deg, var(--ldd-setup-surface), var(--ldd-setup-card)) !important;'));
  assert.ok(setup.includes('display: contents !important;'));
  assert.ok(setup.includes('width: min(100%, 1320px);'));
  assert.doesNotMatch(setup, /#vocab-race-panel \{\s*color: var\(--game-ink/);
  assert.ok(motion.includes('var(--game-panel-soft, #1d244f) 63%'));
  assert.ok(setup.includes('#vocab-race-panel > .vocab-race-shell'));
  assert.ok(setup.includes('border-radius: 22px !important;'));
  assert.ok(setup.includes('#vocab-race-panel > .vocab-race-shell > *'));
  assert.ok(race.includes('<div class="vocab-race-shell">'));
  assert.ok(skins.includes('#vocab-race-panel > .vocab-race-shell'));
  assert.ok(read('ldd-ui-upgrade.js').includes('ldd-web-skins.css?v=20261220-effects-study-card-keep1&loto-frame=20261220-v2&race-shell=20261220-v1'));
  assert.match(cloud, /id="ldd-cloud-back" class="ldd-cloud-secondary">← Quay lại/);
});
