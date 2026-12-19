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

test('Vocab Race panel alignment uses a fresh stylesheet cache key', () => {
  const loader = read('ldd-ui-upgrade.js');
  assert.match(loader, /ldd-vocab-race\.css\?v=4-dk1-panel-align/);
});
