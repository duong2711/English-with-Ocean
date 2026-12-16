'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const lookupCss = fs.readFileSync(path.join(root, 'ldd-quick-lookup.css'), 'utf8');
const baseCss = fs.readFileSync(path.join(root, 'stylephonetics.css'), 'utf8');
const blueCss = fs.readFileSync(path.join(root, 'ldd-home-blue-preview.css'), 'utf8');

test('Quick lookup inherits each equipped account frame border', () => {
  for (const frame of ['aurora', 'neon-wave', 'golden-laurel', 'rainbow-spark']) {
    assert.ok(
      lookupCss.includes('#account-trigger.ldd-shop-name-frame-' + frame),
      'Missing matching quick-lookup frame: ' + frame
    );
  }
  assert.match(lookupCss, /#account-area:has\(#account-trigger\\[class\\*="ldd-shop-name-frame-"\\]\\) #ldd-quick-lookup-trigger/);
  assert.match(lookupCss, /background: rgba\(255,255,255,\.35\) !important;/);
  assert.match(lookupCss, /background: rgba\(0,0,0,\.35\) !important;/);
  assert.match(lookupCss, /-webkit-mask-composite: xor;/);
  assert.match(lookupCss, /mask-composite: exclude;/);
});

test('Standard tablet header keeps the inline tab navigation visible and scrollable', () => {
  assert.match(baseCss, /@media \(min-width: 900px\) and \(max-width: 1199px\)[\s\S]*?#site-header > #header-tabs-nav\s*\{[^}]*display: flex !important;[^}]*min-width: 0 !important;[^}]*overflow-x: auto !important;/);
});

test('Blue preview keeps separate-row navigation on small tablets and inline navigation on wider tablets', () => {
  assert.match(blueCss, /@media \(min-width: 760px\) and \(max-width: 899px\)[\s\S]*?--tabbar-h: 56px;[\s\S]*?--total-top: calc\(var\(--header-h\) \+ var\(--tabbar-h\) \+ var\(--banner-h\)\);/);
  assert.match(blueCss, /@media \(min-width: 760px\) and \(max-width: 899px\)[\s\S]*?position: fixed !important;[\s\S]*?width: 100% !important;[\s\S]*?overflow-x: auto !important;/);
  assert.match(blueCss, /@media \(min-width: 900px\) and \(max-width: 1199px\)[\s\S]*?position: static !important;[\s\S]*?min-width: 0 !important;[\s\S]*?overflow-x: auto !important;/);
  assert.doesNotMatch(blueCss, /Keep tablet header on one stable row; the tab strip scrolls inside its slot/);
});
