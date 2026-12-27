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
const originalLayout = read('ldd-ui-home-phonetics.css');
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
    // Legacy Home shortcuts intentionally keep their original text glyphs.

    ...Array.from(today.matchAll(/dailyTask\('([^']+)'/g), m => m[1]),
    'clock', 'trophy', 'reset', 'lock', 'video', 'game', 'forward', 'home', 'back'
  ]);
  assert.ok(keys.size >= 18);
  assert.match(home, /actionHtml\('Aa'/);
  assert.match(home, /actionHtml\('G'/);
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

test('Home restores the pre-#173 dashboard and navigation structure while keeping the three selected cards', () => {
  const targets = Array.from(home.matchAll(/actionHtml\('[^']+', '[^']+', '[^']+', '(tab-[^']+)'/g), m => m[1]);
  assert.deepEqual(targets.sort(), ['tab-giai-tri', 'tab-kiem-tra', 'tab-ngu-phap', 'tab-tu-vung']);
  assert.match(home, /'<div class="ldd-home-main">'/);
  assert.match(home, /'<aside class="ldd-home-side ldd-today-shell">'/);
  assert.match(shell, /<nav class="header-tabs" id="header-tabs-nav"/);
  assert.match(originalLayout, /\.ldd-home-dashboard\s*\{[^}]*grid-template-columns:\s*minmax\(0,1\.6fr\) minmax\(250px,\.8fr\)/);
  assert.doesNotMatch(loader, /ldd-home-legacy-layout/);
  assert.doesNotMatch(shell, /<\/nav>\s*<\/nav>/);
  assert.doesNotMatch(shell, /ldd-mobile-navigation\.(js|css)/);
  assert.doesNotMatch(styles, /#tab-trang-chu\s+\.(ldd-home-dashboard|ldd-study-overview|ldd-home-main|ldd-home-discovery)\b/);
  assert.match(today, /icon\.innerHTML = window\.LDDIcon\?\.\(item\.target\)/);
  assert.match(read('ldd-tab-history.js'), /<span aria-hidden="true">⌂<\/span>/);
  assert.match(today, /overview\.append\(buildStudyWeek\(days\), nextTaskCard, buildHomeDiscovery\(\)\)/);
  assert.match(today, /className = 'ldd-study-plan'/);
  assert.match(styles, /#ldd-home-study-feedback/);
  assert.match(styles, /\.ldd-home-live-card/);
  assert.match(today, /activeTasks\.filter\(item => item !== priority\)/);
  assert.match(today, /createElement\('details'\)[\s\S]*?createElement\('summary'\)/);
});
test('Oci uses its own animated study guide without changing the equipped companion', () => {
  const oci = read('ldd-mascot-oci.js');
  assert.doesNotMatch(oci, /LDDCompanions|LDDOwlSvg|ldd:friend-ready|ldd:companion-changed/);
  assert.match(oci, /mascot\.appendChild\(el\('span','ldd-oci-anime'\)\)/);
  assert.match(oci, /mascot\.setAttribute\('aria-hidden','true'\)/);
  const css = read('ldd-mascot-oci.css');
  assert.match(css, /assets\/oci-anime-sprite\.webp/);
  const sprite = fs.readFileSync(path.join(__dirname, '..', 'assets/oci-anime-sprite.webp'));
  assert.equal(sprite.toString('ascii', 0, 4), 'RIFF');
  assert.equal(sprite.toString('ascii', 8, 12), 'WEBP');
  assert.equal(sprite.toString('ascii', 12, 16), 'VP8X');
  assert.equal(sprite.readUIntLE(24, 3) + 1, 2880);
  assert.equal(sprite.readUIntLE(27, 3) + 1, 240);
  assert.ok(sprite.length < 160 * 1024, 'Keep Oci sprite below 160 KiB');
  assert.match(css, /1200% 100% no-repeat/);
  assert.match(css, /lddOciAnimeAct 6s steps\(11, end\) infinite/);
  assert.match(css, /html\.ldd-effects-disabled[^{}]+\.ldd-oci-anime \{\s*animation: none !important/);
  assert.match(css, /prefers-reduced-motion: reduce\) \{\s*#tab-trang-chu #ldd-oci-welcome \.ldd-oci-anime \{\s*animation: none/);
  assert.match(css, /#ldd-oci-welcome > \.ldd-oci-theme-mascot \{[^}]*position: absolute !important;[^}]*inset-block-start: auto !important;[^}]*inset-block-end: 0 !important;/);
  assert.match(css, /body\.ldd-blue-app-theme-active #tab-trang-chu #ldd-oci-welcome > \.ldd-oci-theme-mascot \{\s*inset-block-end: 1px !important;/);
  const phone = css.split('@media (width < 768px) {')[1];
  assert.match(phone, /#ldd-oci-welcome > \.ldd-oci-theme-mascot,[^{]+\.ldd-oci-anime \{\s*display: none !important;\s*animation: none !important;\s*background-image: none !important;/);
  assert.match(phone, /\.ldd-oci-preview-content \{\s*padding-inline-end: 0 !important;\s*min-block-size: 0 !important;/);
  assert.match(oci, /welcome\.append\(body,mascot\)/);
  assert.doesNotMatch(css, /\.ldd-oci-theme-mascot\.is-oci-(?:leaving|entering)/);
  assert.doesNotMatch(css, /\.ldd-oci-theme-mascot \.ldd-companion-owl/);
  assert.match(oci, /document\.documentElement\.classList\.contains\('ldd-effects-disabled'\)/);
  assert.match(today, /if \(reducedMotion \|\| document.documentElement.classList.contains\('ldd-effects-disabled'\)\) return/);
});

test('The study plan is a separate card from the upper overview, including themed shells', () => {
  assert.match(today, /host\.appendChild\(overview\);[\s\S]*?work\.className = 'ldd-study-plan';[\s\S]*?host\.appendChild\(work\);/);
  const split = styles.match(/\.ldd-home-side\.ldd-today-shell:has\(> #ldd-today-tasks > \.ldd-study-plan\) \{([^}]+)\}/)[1];
  for (const property of ['padding: 0', 'border: 0', 'background: transparent', 'box-shadow: none']) assert.ok(split.includes(property + ' !important'), property);
  const overview = styles.match(/#ldd-today-tasks > \.ldd-study-overview:has\(\+ \.ldd-study-plan\) \{([^}]+)\}/)[1];
  assert.match(overview, /padding: clamp\(11px, 1.5vw, 20px\) !important/);
  assert.match(overview, /border: 1px solid var\(--learning-edge\) !important/);
  assert.match(overview, /background: var\(--ldd-dk-raised, var\(--ldd-color-surface\)\) !important/);
  assert.match(styles, /body\[data-ldd-web-skin\] #tab-trang-chu #ldd-today-tasks > \.ldd-study-overview:has\(\+ \.ldd-study-plan\) \{\s*background: var\(--skin-panel/);
  assert.match(styles, /#tab-trang-chu #ldd-today-tasks > \.ldd-study-overview \+ \.ldd-study-plan \{[^}]*margin-block-start: var\(--study-gap, 12px\) !important/);
});
