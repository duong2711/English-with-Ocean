'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('all four entertainment games use the full available panel width', () => {
  const loto = read('ldd-entertainment.css');
  const skins = read('ldd-web-skins.css');
  const shooter = read('ldd-vocab-shooter.css');
  const race = read('ldd-vocab-race.css');
  const raceV8 = read('ldd-vocab-race-v8.css');
  const cloud = read('ldd-word-cloud.css');

  assert.doesNotMatch(loto, /:is\(\s*#loto-panel\s*,\s*#loto-game-panel\s*\)/);
  assert.match(loto, /#tab-giai-tri #loto-panel\s*\{/);
  assert.match(loto, /#tab-giai-tri #loto-game-panel\s*\{[^}]*width:\s*100%[^}]*border:\s*0/s);
  assert.doesNotMatch(skins, /:is\(\s*#loto-panel\s*,\s*#loto-game-panel\s*\)/);

  assert.match(shooter, /#shooter-panel\{box-sizing:border-box;width:100%;max-width:none;min-width:0;/);
  assert.doesNotMatch(shooter, /#shooter-panel\{[^}]*max-width:1170px/);

  assert.match(race, /\.vocab-race-panel\{width:100%;max-width:none;min-width:0;/);
  assert.match(raceV8, /body \.vocab-race-panel\{\s*width:100%!important;\s*max-width:none!important;\s*min-width:0!important;/);
  assert.doesNotMatch(raceV8, /width:min\(100%,\s*1120px\)!important/);

  assert.match(cloud, /\.ldd-cloud-panel\{width:100%;max-width:none;min-width:0;/);
  assert.doesNotMatch(cloud, /\.ldd-cloud-panel\{max-width:1200px/);
});

test('all changed game stylesheets are cache-busted through each loader path', () => {
  const loader = read('ldd-ui-upgrade.js');
  const raceLoader = read('ldd-vocab-race.js');
  const sharedCss = read('ldd-ui-upgrade.css');
  const index = read('index.html');

  assert.match(loader, /ldd-entertainment\.css\?v=[^"'\s]*game-panels=20261220-v2/);
  assert.match(loader, /ldd-vocab-shooter\.css\?v=[^"'\s]*panel-width=20261220-v2/);
  assert.match(loader, /ldd-vocab-race\.css\?v=20261220-game-width-v2/);
  assert.match(loader, /ldd-vocab-race\.js\?v=20261219-solo-abandon1&panel-width=20261220-v2/);
  assert.match(loader, /ldd-word-cloud\.css\?v=[^"'\s]*panel-width=20261220-v2/);
  for (const versionedStyle of [
    /ldd-vocab-race-v5\.css\?v=/,
    /ldd-vocab-race-v6\.css\?v=/,
    /ldd-vocab-race-v7\.css\?v=/,
    /ldd-vocab-race-v8\.css\?v=20261220-game-width-v2/,
    /ldd-vocab-race-v9\.css\?v=/
  ]) assert.match(raceLoader, versionedStyle);
  assert.doesNotMatch(sharedCss, /ldd-vocab-race-v[5-9]\.css/);
  assert.match(loader, /ldd-game-cross-platform\.css\?v=20261025/);
  assert.match(loader, /ldd-web-skins\.css\?v=[^"'\s]*loto-frame=20261220-v2/);
  assert.match(index, /ldd-ui-upgrade\.js\?v=[^"'\s]*game-panel-width=20261220-v2/);
});
