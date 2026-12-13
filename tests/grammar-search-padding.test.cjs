'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'ldd-ui-vocab-grammar.css'), 'utf8');
const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');

test('grammar search input has a left inset without changing its wrapper layout', () => {
  assert.match(css, /body #tab-ngu-phap #grammar-search-input\s*\{[^}]*padding-left:\s*12px\s*!important/s);
  assert.match(css, /body #tab-ngu-phap #grammar-search-input\s*\{[^}]*box-sizing:\s*border-box\s*!important/s);
});

test('grammar search CSS cache is refreshed through the UI loader', () => {
  assert.ok(loader.includes('ldd-ui-vocab-grammar.css?v=20261214-search-inset1'));
});
