'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'ldd-motion-pilot.css'), 'utf8');
const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');

test('motion pilot only enhances existing LDD components without changing layout', () => {
  for (const selector of [
    '#tab-trang-chu .ldd-home-action',
    '#tab-trang-chu .ldd-daily-mission',
    '#tab-cua-hang .ldd-shop-card',
    '#tab-cua-hang .ldd-shop-category',
    '#tab-cua-hang .ldd-shop-btn',
    '.ctest-test-row',
    '.header-tab-dropdown-menu.open'
  ]) {
    assert.ok(css.includes(selector), 'Missing pilot component: ' + selector);
  }
  assert.match(css, /transform: translateY\(-3px\) scale\(1\.006\)/);
  assert.match(css, /@keyframes ldd-motion-menu-pop/);
  assert.match(css, /:focus-visible/);
  assert.doesNotMatch(css, /(?:^|[;{\s])(?:width|height|min-width|max-width|min-height|max-height|padding|margin|display|position|grid-template-columns|grid-template-rows)\s*:/m);
});

test('motion pilot respects reduced-motion preferences and uses theme tokens', () => {
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.ok(css.includes('var(--primary)'));
  assert.ok(css.includes('var(--ldd-motion-spring)'));
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b/i);
});

test('motion pilot can be disabled without removing the original UI', () => {
  assert.match(loader, /get\('ldd-motion'\)\s*===\s*'off'/);
  assert.match(loader, /ldd-motion-pilot-style/);
  assert.match(loader, /ldd-motion-pilot/);
});
