'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('Vocab Race panel fills the entertainment container without a fixed max width', () => {
  const css = read('ldd-vocab-race.css');
  assert.match(css, /\.vocab-race-panel\{width:100%;max-width:none;min-width:0;margin:0 auto;padding-bottom:30px;box-sizing:border-box\}/);
  assert.doesNotMatch(css, /\.vocab-race-panel\{width:min\(100%,\s*1180px\)/);
});

test('Vocab Race v8 cannot reintroduce the legacy 1120px max width', () => {
  const v8 = read('ldd-vocab-race-v8.css');
  assert.match(v8, /body \.vocab-race-panel\{\s*width:100%!important;\s*max-width:none!important;\s*min-width:0!important;\s*box-sizing:border-box!important;/);
  assert.doesNotMatch(v8, /width:min\(100%,\s*1120px\)!important/);
});

test('Vocab Race base and layered stylesheets are refreshed through every loader', () => {
  const raceLoader = read('ldd-vocab-race.js');
  const uiLoader = read('ldd-ui-upgrade.js');
  const sharedCss = read('ldd-ui-upgrade.css');
  const index = read('index.html');
  assert.match(raceLoader, /ldd-vocab-race-v8\.css\?v=20261220-fullwidth1/);
  assert.match(sharedCss, /ldd-vocab-race-v8\.css\?v=20261220-fullwidth1/);
  assert.match(uiLoader, /ldd-vocab-race\.css\?v=4-dk1-panel-align/);
  assert.match(uiLoader, /ldd-vocab-race\.js\?v=20261220-panel-align1/);
  assert.match(index, /ldd-ui-upgrade\.css\?v=20261220-vocab-race-panel-align1/);
});
