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

test('grammar search input stays constrained inside its bar at every viewport', () => {
  assert.match(css, /body #tab-ngu-phap \.grammar-header > \.grammar-search-bar\s*\{[^}]*display:\s*flex\s*!important/s);
  assert.match(css, /body #tab-ngu-phap \.grammar-header > \.grammar-search-bar\s*\{[^}]*width:\s*100%\s*!important/s);
  assert.match(css, /body #tab-ngu-phap \.grammar-search-bar > #grammar-search-input\s*\{[^}]*min-width:\s*0\s*!important/s);
  assert.match(css, /body #tab-ngu-phap \.grammar-search-bar > #grammar-search-input\s*\{[^}]*flex:\s*1 1 0\s*!important/s);
});

test('grammar search CSS cache is refreshed through the UI loader', () => {
  assert.match(loader, /ldd-ui-vocab-grammar\.css\?v=[^'"]+/);
  assert.match(loader, /function withBuildRevision\(url\)/);
  assert.match(loader, /link\.href = withBuildRevision\(href\)/);
});
