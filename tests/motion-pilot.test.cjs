'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'ldd-motion-pilot.css'), 'utf8');
const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');

test('motion pilot applies pronounced spring interactions to existing LDD components', () => {
  for (const selector of [
    '#tab-trang-chu .ldd-home-action',
    '#tab-trang-chu .ldd-daily-mission',
    '#tab-cua-hang .ldd-shop-card',
    '#tab-cua-hang .ldd-shop-category',
    '#tab-cua-hang .ldd-shop-btn',
    '.ctest-test-row'
  ]) {
    assert.ok(css.includes(selector), 'Missing pilot component: ' + selector);
  }
  assert.match(css, /perspective\(850px\) translateY\(-8px\)/);
  assert.match(css, /scale\(1\.028\)/);
  assert.match(css, /@keyframes ldd-motion-icon-bob/);
  assert.match(css, /@keyframes ldd-motion-card-enter/);
  assert.match(css, /:focus-visible/);
});

test('motion pilot never changes component dimensions or page layout', () => {
  assert.doesNotMatch(css, /(?:^|[;{\s])(?:width|height|min-width|max-width|min-height|max-height|padding|margin|display|position|grid-template-columns|grid-template-rows)\s*:/m);
  assert.ok(css.includes('box-shadow:'));
  assert.ok(css.includes('border-color: var(--primary)'));
});

test('motion pilot respects reduced motion and mobile press interactions', () => {
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /@media \(hover: none\)/);
  assert.ok(css.includes('var(--primary)'));
});

test('motion pilot can be disabled without removing the original UI', () => {
  assert.match(loader, /get\('ldd-motion'\)\s*===\s*'off'/);
  assert.match(loader, /ldd-motion-pilot-style/);
  assert.match(loader, /ldd-motion-pilot\.css\?v=20261213-pilot6-no-side-shift1/);
  assert.match(loader, /ldd-motion-pilot/);
});

test('daily missions no longer slide right or scale up on hover', () => {
  const match = css.match(/body\.ldd-motion-pilot #tab-trang-chu \.ldd-daily-mission:hover\s*\{([^}]*)\}/);
  assert.ok(match, 'Daily mission hover rule remains available');
  assert.match(match[1], /transform:\s*translateY\(-1px\) scale\(1\.018\)/);
  assert.doesNotMatch(match[1], /translateX/);
});
