'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const skins = fs.readFileSync(path.join(root, 'ldd-skin-universal.css'), 'utf8');
const exam = fs.readFileSync(path.join(root, 'ldd-grade7-book-tests.css'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

const skinKeys = [
  'pink-dream',
  'cyber-night',
  'sky-paradise',
  'nature-forest',
  'galaxy-explorer'
];

test('every Web Skin defines a contrast-safe accent foreground', () => {
  for (const skin of skinKeys) {
    assert.ok(skins.includes('body[data-ldd-web-skin="' + skin + '"]'));
  }
  assert.equal((skins.match(/--ldd-color-on-accent:/g) || []).length, 5);
});

test('legacy component color variables are bridged to semantic theme tokens', () => {
  for (const alias of ['--card-bg:', '--hover-bg:', '--border-color:', '--text-color:', '--input-bg:']) {
    assert.ok(skins.includes(alias), 'Missing theme compatibility alias: ' + alias);
  }
});

test('new components have semantic surface, text, control, status and border roles', () => {
  for (const role of [
    '[data-ldd-surface="card"]',
    '[data-ldd-surface="raised"]',
    '[data-ldd-text="secondary"]',
    '[data-ldd-control="primary"]',
    '[data-ldd-status="success"]',
    '[data-ldd-border="strong"]'
  ]) {
    assert.ok(skins.includes(role), 'Missing semantic role: ' + role);
  }
});

test('Grade 7 book tests use skin tokens instead of white-card fallbacks when a skin is active', () => {
  assert.ok(exam.includes('Theme-safe exam surfaces.'));
  for (const token of [
    'var(--ldd-color-surface)',
    'var(--ldd-color-text)',
    'var(--ldd-color-surface-subtle)',
    'var(--ldd-color-control-bg)',
    'var(--ldd-color-border-focus)',
    'var(--ldd-color-on-accent)'
  ]) {
    assert.ok(exam.includes(token), 'Exam theme override is missing: ' + token);
  }
  const themeOverride = exam.slice(exam.indexOf('/* Theme-safe exam surfaces.'));
  assert.doesNotMatch(themeOverride, /background:\s*(?:#fff|white)\b/i);
});

test('semantic theme contract is loaded and the dynamic exam stylesheet is versioned', () => {
  const link = index.indexOf('id="ldd-skin-universal-css"');
  const close = index.lastIndexOf('</body>');
  assert.ok(link >= 0 && link < close);
  assert.ok(index.includes('ldd-skin-universal.css?v=20261203-semantic-contract1'));

  const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
  assert.ok(loader.includes('ldd-grade7-book-tests.css?v=20261203-theme-contract1'));
});
