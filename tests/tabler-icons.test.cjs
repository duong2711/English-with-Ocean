'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const sprite = read('assets/icons/tabler-sprite.svg');
const icons = read('ldd-icons.js');
const styles = read('ldd-icons.css');
const index = read('index.html');

function registryNames() {
  const start = icons.indexOf('const names = new Set');
  const end = icons.indexOf('const aliases', start);
  assert.ok(start >= 0 && end > start, 'The central icon registry must exist.');
  const block = icons.slice(start, end);
  return new Set([...block.matchAll(/'([^']+)'/g)].flatMap(match => match[1].split(/\s+/)).filter(Boolean));
}

function aliasNames() {
  const start = icons.indexOf('const aliases');
  const end = icons.indexOf('const scriptUrl', start);
  assert.ok(start >= 0 && end > start, 'The icon alias map must exist.');
  return [...icons.slice(start, end).matchAll(/:\s*'([a-z0-9-]+)'/g)].map(match => match[1]);
}

test('the local sprite contains unique, named 24px Tabler symbols', () => {
  const ids = [...sprite.matchAll(/<symbol id="tabler-([^"]+)" viewBox="0 0 24 24"/g)]
    .map(match => match[1]);
  assert.ok(ids.length >= 80, 'The icon set should cover the core app controls and learning areas.');
  assert.equal(new Set(ids).size, ids.length, 'SVG symbol IDs must be unique.');
  for (const id of ids) {
    assert.match(sprite, new RegExp('<symbol id="tabler-' + id + '"[^>]*stroke="currentColor"'));
  }
});

test('all registered names and aliases resolve to an included SVG symbol', () => {
  const ids = new Set([...sprite.matchAll(/<symbol id="tabler-([^"]+)"/g)].map(match => match[1]));
  const registry = registryNames();
  assert.deepEqual([...registry].filter(name => !ids.has(name)), []);
  assert.deepEqual(aliasNames().filter(name => !ids.has(name)), []);
});

test('the renderer references only the local sprite and does not fetch icons from a CDN', () => {
  assert.match(icons, /assets\/icons\/tabler-sprite\.svg/);
  assert.match(icons, /#tabler-/);
  assert.doesNotMatch(icons, /cdn\.jsdelivr\.net|unpkg\.com|esm\.sh/);
  assert.match(sprite, /stroke="currentColor"/);
});

test('icon colors inherit the active theme instead of defining a second palette', () => {
  assert.match(styles, /\.ldd-icon\s*\{[^}]*color:\s*inherit/s);
  assert.match(styles, /var\(--ldd-skin-accent-ink,\s*var\(--primary-dark,\s*var\(--text,\s*currentColor\)\)\)/);
  assert.doesNotMatch(styles, /(?:^|[;{])\s*color:\s*#[0-9a-f]{3,8}\b/i);
  assert.match(styles, /stroke:\s*currentColor/);
});

test('render is idempotent so MutationObserver cannot create an infinite SVG replacement loop', () => {
  assert.match(icons, /target\.dataset\.lddTablerIcon === iconName/);
  assert.match(icons, /current\.classList\.contains\('ldd-icon'\)/);
  assert.match(icons, /target\.replaceChildren\(node\)/);
});

test('dynamic icon updates are scoped and batched instead of decorating every added node', () => {
  assert.match(icons, /const scopeSelector = \[/);
  assert.match(icons, /const pendingRoots = new Set\(\)/);
  assert.match(icons, /window\.requestAnimationFrame\(flushPendingDecorations\)/);
  assert.match(icons, /node\.closest\(scopeSelector\)/);
  assert.doesNotMatch(icons, /roots\.add\(node\);\s*const relevantParent/);
});

test('the app loads the shared icon layer before feature scripts that use it', () => {
  const iconScript = index.indexOf('src="ldd-icons.js?v=20261223-tabler-icons2"');
  const upgradeScript = index.indexOf('src="ldd-ui-upgrade.js?');
  const roadmapScript = index.indexOf('src="ldd-skill-roadmap.js?');
  assert.ok(iconScript >= 0 && upgradeScript > iconScript && roadmapScript > iconScript);
  assert.ok(index.includes('href="ldd-icons.css?v=20261223-tabler-icons2"'));
});
