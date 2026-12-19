'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('Bắn từ outer panel fills its entertainment container and the shell is the only visual frame', () => {
  const css = read('ldd-vocab-shooter.css');
  assert.match(css, /#shooter-panel\{box-sizing:border-box;width:100%;max-width:none;min-width:0;margin:0;font-family:inherit\}/);
  assert.match(css, /#shooter-panel\{width:100%;max-width:none;min-width:0;margin:0 auto;\}/);
  assert.match(css, /#shooter-panel>\.shooter-shell\{width:100%;max-width:none;min-width:0;margin:0 auto;\}/);
  assert.match(css, /@media\(max-width:690px\)\{#shooter-panel\{width:100%;max-width:none;min-width:0;margin:0;padding:0\}/);
});

test('Bắn từ panel alignment uses a fresh stylesheet cache key', () => {
  const loader = read('ldd-ui-upgrade.js');
  assert.match(loader, /ldd-vocab-shooter\.css\?v=[^"'\s]*panel-align=20261220-v1/);
});
