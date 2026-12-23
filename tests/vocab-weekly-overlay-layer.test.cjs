'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'ldd-vocab-weekly-overlay.css'), 'utf8');

test('weekly vocabulary test overlay is a body-level global layer above fixed site chrome', () => {
  const overlay = html.indexOf('<div id="vocab-weekly-test-overlay"');
  const footer = html.indexOf('<footer id="site-footer"');
  const header = html.indexOf('<header id="site-header"');
  assert.ok(header >= 0 && footer >= 0 && overlay > footer);
  assert.match(html.slice(overlay, overlay + 500), /class="vocab-weekly-overlay"/);
  assert.match(html.slice(overlay, overlay + 500), /style="display:none;"/);
  assert.match(css, /html body #vocab-weekly-test-overlay\.vocab-weekly-overlay\s*\{[^}]*position:fixed!important;[^}]*inset:0!important;[^}]*z-index:2147483647!important;/s);
  assert.match(css, /\.vocab-weekly-modal\s*\{[^}]*z-index:1!important;[^}]*max-height:min\(88vh,calc\(100dvh - 32px\)\)!important;/s);
});

test('weekly vocabulary overlay stylesheet loads after the rest of the site styles', () => {
  const appGroup = loader.slice(loader.indexOf('"app": function'), loader.indexOf('"tu-vung": function'));
  const link = 'ldd-vocab-weekly-overlay.css?v=20261220-topmost-layer1';
  assert.ok(appGroup.includes(link));
  assert.ok(appGroup.lastIndexOf(link) < appGroup.lastIndexOf('ldd-live-sky.css'));
});
