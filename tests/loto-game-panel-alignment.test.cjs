'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('Loto keeps one outer frame; its inner game panel is a full-width content wrapper', () => {
  const entertainment = read('ldd-entertainment.css');
  const skins = read('ldd-web-skins.css');
  const fit = read('ldd-game-fit.css');

  assert.doesNotMatch(entertainment, /:is\(\s*#loto-panel\s*,\s*#loto-game-panel\s*\)/);
  assert.doesNotMatch(skins, /:is\(\s*#loto-panel\s*,\s*#loto-game-panel\s*\)/);
  assert.match(entertainment, /#tab-giai-tri #loto-panel\s*\{/);
  assert.match(skins, /#tab-giai-tri #loto-panel\s*\{/);
  assert.match(fit, /#loto-game-panel\{padding:0!important;margin:0!important;min-width:0;width:100%;box-sizing:border-box\}/);
});

test('Loto alignment styles are cache-busted in the dynamic loader and theme stylesheet', () => {
  const index = read('index.html');
  const loader = read('ldd-ui-upgrade.js');

  assert.match(index, /ldd-web-skins\.css\?v=[^"'\s]*loto-align=20261220-v1/);
  assert.match(loader, /ldd-entertainment\.css\?v=[^"'\s]*loto-align=20261220-v1/);
});
