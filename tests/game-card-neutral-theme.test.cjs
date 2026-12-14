'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'ldd-colorful-cards.css'), 'utf8');
const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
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
  assert.ok(loader.includes('ldd-colorful-cards.css?v=20261214-game-covers-clean-fit1'));
});


test('game cover thumbnails hide duplicate glyphs and fit their image frames', () => {
  assert.ok(coverLayer.includes('font-size:0!important'));
  assert.ok(coverLayer.includes('content:none!important'));
  assert.ok(coverLayer.includes('aspect-ratio:16 / 5'));
  assert.ok(coverLayer.includes('background-size:cover!important'));
  assert.ok(coverLayer.includes('border:0!important'));
  assert.ok(coverLayer.includes('@media(min-width:541px)'));
});
