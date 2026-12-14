'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'ldd-colorful-cards.css'), 'utf8');
const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const cloudGame = fs.readFileSync(path.join(root, 'ldd-word-cloud-game.js'), 'utf8');
const shooterGame = fs.readFileSync(path.join(root, 'ldd-vocab-shooter.js'), 'utf8');
const raceGame = fs.readFileSync(path.join(root, 'ldd-vocab-race-v5.js'), 'utf8');
const raceLoader = fs.readFileSync(path.join(root, 'ldd-vocab-race.js'), 'utf8');
const start = css.indexOf('LDD game library — quiet, theme-aligned card treatment');
const coverStart = css.indexOf('LDD game cards — remove leftover icon glyphs and align the cover art.');
const neutralLayer = start >= 0 ? css.slice(start, coverStart >= 0 ? coverStart : undefined) : '';
const coverLayer = coverStart >= 0 ? css.slice(coverStart) : '';

test('entertainment game cards use LDD surface, border and typography tokens', () => {
  assert.ok(start >= 0, 'Neutral game-card style layer is present');
  assert.match(neutralLayer, /background:var\(--skin-panel,var\(--surface,#fff\)\)!important/);
  assert.match(neutralLayer, /color:var\(--text,/);
  assert.match(neutralLayer, /border:1px solid var\(--skin-line,var\(--border,/);
  assert.match(neutralLayer, /color:var\(--text-muted,/);
});

test('all four illustrated games retain their individual, softened cover art', () => {
  for (const id of [
    '#loto-folder-card',
    '#ldd-cloud-card',
    '#shooter-folder-card',
    '#vocab-race-folder-card'
  ]) {
    assert.ok(neutralLayer.includes(id), 'Missing tuned cover: ' + id);
  }
  assert.match(neutralLayer, /filter:saturate\(\.72\)!important/);
  assert.match(neutralLayer, /content:none!important/);
});

test('neutral game-card layer does not alter the existing card geometry or grid layout', () => {
  assert.doesNotMatch(
    neutralLayer,
    /(?:^|[;{\s])(?:width|height|min-height|max-height|min-width|max-width|padding|margin|display|position|grid-template-columns|grid-template-rows|gap)\s*:/m
  );
  assert.doesNotMatch(neutralLayer, /grid-template-columns\s*:/);
});

test('the dynamic loader cache is refreshed for the neutral game-card styles', () => {
  assert.ok(loader.includes('ldd-colorful-cards.css?v=20261214-game-covers-fullbleed1'));
  assert.ok(index.includes('ldd-ui-upgrade.js?v=20261214-discovery-aspect-layout2-dk1'));
});


test('game cover thumbnails hide duplicate glyphs and fit their image frames', () => {
  assert.ok(coverLayer.includes('font-size:0!important'));
  assert.ok(coverLayer.includes('content:none!important'));
  assert.ok(coverLayer.includes('aspect-ratio:16 / 5'));
  assert.ok(coverLayer.includes('background-size:cover!important'));
  assert.ok(coverLayer.includes('border:0!important'));
  assert.ok(coverLayer.includes('@media(min-width:541px)'));
});


test('game card icon spans are empty in static and dynamically created cards', () => {
  assert.ok(index.includes('<span class="loto-card-icon" aria-hidden="true"></span>'));
  assert.ok(cloudGame.includes('<span class="ldd-cloud-icon" aria-hidden="true"></span>'));
  assert.ok(shooterGame.includes('<span class="shooter-folder-emoji" aria-hidden="true"></span>'));
  assert.ok(raceGame.includes('<span class="vocab-race-card-icon" aria-hidden="true"></span>'));
  assert.ok(loader.includes('ldd-word-cloud-game.js?v=20261214-next-question1'));
  assert.ok(loader.includes('ldd-vocab-race.js?v=20261214-iconless1-dk1'));
  assert.ok(loader.includes('ldd-vocab-shooter.js?v=20261214-iconless1'));
  assert.ok(raceLoader.includes('ldd-vocab-race-v5.js?v=20261214-iconless1'));
});


test('game library cover art fills the whole fixed card and keeps its title readable at the bottom', () => {
  const fullBleedStart = css.indexOf('Full-bleed game artwork: keep the tile geometry');
  assert.ok(fullBleedStart >= 0, 'Full-bleed game artwork layer is present');
  const fullBleed = css.slice(fullBleedStart);
  assert.match(fullBleed, /\.folder-card > span:first-child\s*\{[^}]*position:absolute!important;[^}]*inset:0!important;[^}]*width:100%!important;[^}]*height:100%!important;/s);
  assert.match(fullBleed, /\.folder-card > span:last-child\s*\{[^}]*position:absolute!important;[^}]*bottom:0!important;[^}]*linear-gradient\(180deg,transparent/s);
  assert.match(fullBleed, /\.folder-card strong\s*\{[^}]*color:#fff!important;/s);
  assert.match(fullBleed, /@media\(max-width:540px\)/);
});

test('homepage discovery game thumbnails crop embedded side whitespace without resizing the frame', () => {
  assert.match(css, /#tab-trang-chu \.ldd-home-discovery-thumb-game\s*\{[^}]*overflow:hidden!important/s);
  assert.match(css, /#tab-trang-chu \.ldd-home-discovery-thumb-game img\s*\{[^}]*transform:scale\(1\.25\)!important/s);
  assert.match(css, /#tab-trang-chu \.ldd-home-discovery-thumb-game img\s*\{[^}]*object-fit:cover!important/s);
  assert.match(loader, /ldd-colorful-cards\.css\?v=20261214-game-covers-fullbleed1/);
});
