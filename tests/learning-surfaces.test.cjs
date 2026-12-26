'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const assertAssetRevision = require('./assert-asset-revision.cjs');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const loader = read('ldd-ui-upgrade.js');
const home = read('ldd-ui-home-phonetics.js');
const today = read('ldd-ui-today.js');
const styles = read('ldd-learning-ui.css');
const shell = read('index.html');

function beforeReady() {
  const window = {};
  vm.runInNewContext(loader, {window, document: {readyState: 'loading', addEventListener() {}}});
  return window;
}

test('the app loader stamps the responsive styles, cards and dashboard without preloading on login', () => {
  assert.doesNotMatch(shell, /(?:href|src)="(?:ldd-learning-ui\.css|assets\/oci-reporter\.webp)/);
  for (const file of ['ldd-learning-ui.css', 'ldd-ui-vocab-grammar.js', 'ldd-ui-home-phonetics.js']) {
    assertAssetRevision(loader, file);
  }
  assertAssetRevision(home, 'ldd-ui-today.js');
  assertAssetRevision(home, 'ldd-tab-history.js');
});

test('all declared icon slots and daily actions resolve to local decorative vectors', () => {
  const {LDDIcon} = beforeReady();
  const keys = new Set([
    ...Array.from(shell.matchAll(/data-ldd-icon="([^"]+)"/g), m => m[1]),
    ...Array.from(home.matchAll(/actionHtml\('([^']+)'/g), m => m[1]),
    ...Array.from(today.matchAll(/dailyTask\('([^']+)'/g), m => m[1]),
    'clock', 'trophy', 'reset', 'lock', 'video', 'game', 'forward', 'home', 'back'
  ]);
  assert.ok(keys.size >= 22);
  for (const key of keys) {
    const icon = LDDIcon(key);
    assert.match(icon, /<svg [^>]*aria-hidden="true"[^>]*focusable="false"[^>]*stroke="currentColor"/, key);
    assert.match(icon, /<path d="[^"]+"/, key);
    assert.doesNotMatch(icon, /<image|<text|href=/);
  }
  for (const name of ['__proto__', 'constructor', 'toString', '<svg onload="foo">']) assert.equal(LDDIcon(name), '');
});

test('keyboard folder activation is idempotent and never swallows a nested teacher action', () => {
  const {LDDEnableFolderKeys} = beforeReady();
  let hits = 0, prevented = 0;
  const handlers = [];
  const card = {
    matches: selector => selector === 'div.folder-card',
    hasAttribute(name) { return name === 'tabindex' && this.tabIndex === 0; },
    querySelector: () => ({}),
    addEventListener(name, fn) { assert.equal(name, 'keydown'); handlers.push(fn); },
    click() { hits++; }
  };
  LDDEnableFolderKeys(card);
  LDDEnableFolderKeys(card);
  assert.equal(card.tabIndex, 0);
  assert.equal(handlers.length, 1);
  const press = (key, options) => handlers[0]({target: card, key, preventDefault() { prevented++; }, ...options});
  press('Enter');
  press(' ');
  press('Enter', {target: {}});
  press(' ', {repeat: true});
  press('Enter', {defaultPrevented: true});
  press('Escape');
  assert.equal(hits, 2);
  assert.equal(prevented, 3);
});

test('home includes all shortcuts and preserves its seven areas when columns collapse', () => {
  const targets = Array.from(home.matchAll(/actionHtml\('[^']+', '[^']+', '(tab-[^']+)'/g), m => m[1]);
  assert.deepEqual(targets.sort(), ['tab-giai-tri', 'tab-kiem-tra', 'tab-ngu-phap', 'tab-tu-vung']);
  const layouts = [...styles.matchAll(/grid-template-areas:\s*([^;]+);/g)];
  assert.ok(layouts.length >= 3);
  for (const [,layout] of layouts) {
    const areas = new Set(layout.split('!')[0].match(/[a-z]+/g));
    assert.deepEqual([...areas].sort(), ['discover', 'live', 'news', 'next', 'tasks', 'tools', 'week']);
    assert.ok(layout.startsWith('"next'));
  }
  assert.match(today, /overview\.append\(nextTaskCard, buildStudyWeek\(days\)\)/);
  assert.match(today, /activeTasks\.filter\(item => item !== priority\)/);
  assert.match(today, /createElement\('details'\)[\s\S]*?createElement\('summary'\)/);
  assert.match(today, /!main\.querySelector\('\.ldd-home-discovery'\)/);
  assert.match(styles, /\[data-today-target="podcast"\]/);
});

test('news illustration has a local lightweight asset, a fallback and a motion preference', () => {
  const image = fs.readFileSync(path.join(__dirname, '../assets/oci-reporter.webp'));
  assert.equal(image.toString('ascii', 0, 4), 'RIFF');
  assert.equal(image.toString('ascii', 8, 12), 'WEBP');
  assert.ok(image.length > 1000 && image.length < 70000);
  const oci = read('ldd-mascot-oci.js');
  assert.match(oci, /preview\.dataset\.ociKind === 'news' && !unavailable[\s\S]*?reporter\.src='assets\/oci-reporter\.webp'/);
  assert.match(oci, /reporter\.addEventListener\('error'[\s\S]*?unavailable=true;\s*syncFriend\(\)/);
  assert.match(read('ldd-mascot-oci.css'), /prefers-reduced-motion: no-preference[\s\S]*?html:not\(\.ldd-effects-disabled\) \.ldd-oci-reporter/);
  assert.match(today, /if \(reducedMotion \|\| document.documentElement.classList.contains\('ldd-effects-disabled'\)\) return/);
});
