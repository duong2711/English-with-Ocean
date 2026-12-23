'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('shared game viewport tracks keyboard-resized visual viewport', () => {
  const flags = read('ldd-style-flags.js');
  assert.match(flags, /window\.visualViewport/);
  assert.match(flags, /--ldd-game-visual-height/);
  assert.match(flags, /--ldd-game-visual-top/);
  assert.match(flags, /ldd-game-keyboard-open/);
  assert.match(flags, /addEventListener\('focusin'/);
  assert.match(flags, /addEventListener\('focusout'/);
  assert.match(flags, /visualViewport\.addEventListener\('resize'/);
  assert.match(flags, /visualViewport\.addEventListener\('scroll'/);
  assert.match(flags, /compactSetup/);
});

test('all four active games use the same visible viewport and stay above the site chrome', () => {
  const css = read('ldd-game-fit.css');
  for (const selector of [
    '#shooter-panel.is-shooter-mobile-playing',
    '#shooter-panel.is-shooter-fullscreen-fallback',
    '#vocab-race-panel.is-race-fullscreen',
    '#vocab-race-panel.is-race-fullscreen-fallback',
    '#tab-giai-tri #loto-panel.is-loto-playing',
    '#ldd-cloud-panel.is-cloud-playing'
  ]) {
    assert.ok(css.includes(selector), 'Missing live viewport selector: ' + selector);
  }
  assert.match(css, /html\.ldd-game-live #site-header/);
  assert.match(css, /html\.ldd-game-live #site-footer/);
  assert.match(css, /height:\s*var\(--ldd-game-visual-height, 100dvh\)\s*!important/);
  assert.match(css, /top:\s*var\(--ldd-game-visual-top, 0px\)\s*!important/);
});

test('compact setup panels scroll inside the visible viewport and preserve form usability', () => {
  const css = read('ldd-game-fit.css');
  for (const selector of [
    '#shooter-panel:not(.is-shooter-mobile-playing)',
    '#vocab-race-panel:not(.is-race-fullscreen)',
    '#tab-giai-tri #loto-panel:not(.is-loto-playing)',
    '#ldd-cloud-panel:not([hidden]):not(.is-cloud-playing)'
  ]) {
    assert.ok(css.includes(selector), 'Missing setup selector: ' + selector);
  }
  assert.match(css, /overflow-y:\s*auto\s*!important/);
  assert.match(css, /-webkit-overflow-scrolling:\s*touch\s*!important/);
  assert.match(css, /font-size:\s*16px\s*!important/);
  assert.match(css, /scroll-margin-block:\s*20px\s*!important/);
});

test('the shooter keeps the answer field and exit control visible when the native keyboard opens', () => {
  const css = read('ldd-game-fit.css');
  assert.match(css, /ldd-game-keyboard-open body #shooter-panel\.is-shooter-mobile-playing \.shooter-scoreboard/);
  assert.match(css, /ldd-game-keyboard-open body #shooter-panel\.is-shooter-mobile-playing #shooter-answer/);
  assert.match(css, /min-height:42px!important/);
  assert.match(css, /height:42px!important/);
});

test('the updated visual viewport assets are cache-busted from the page and loader', () => {
  assert.match(read('ldd-ui-upgrade.js'), /ldd-style-flags\.js\?v=20261220-game-layer\d/);
  assert.match(read('ldd-ui-upgrade.js'), /ldd-game-fit\.css\?v=20261220-bgskin-cloud-shooter3/);
  assert.match(read('index.html'), /ldd-ui-upgrade\.js\?v=[^"']*game-bgskin=20261220-v2/);
});

test('compact game screens are one opaque visible-viewport layer above header/footer, independent of JS flags', () => {
  const css = read('ldd-game-fit.css');
  assert.match(css, /:root:root:root:root body #vocab-race-panel:not\(:fullscreen\)/);
  assert.match(css, /height:var\(--ldd-game-visual-height,100dvh\)!important;\s*min-height:0!important;\s*max-height:var\(--ldd-game-visual-height,100dvh\)!important/);
  assert.match(css, /z-index:2147483001!important;\s*\}\s*\}/);
  assert.match(css, /Opaque: the page hero/);
  const flags = read('ldd-style-flags.js');
  assert.match(flags, /function revealFocusedField/);
});

test('equipped Background Skin remains visible behind Word Cloud and Shooter in every game state', () => {
  const css = read('ldd-game-fit.css');
  assert.ok(css.includes('html body.ldd-background-skin-host #inside #shooter-panel:not([style*="display: none"])'));
  assert.ok(css.includes('html body.ldd-background-skin-host #inside #ldd-cloud-panel:not([hidden])'));
  assert.ok(css.includes('#shooter-panel:not([style*="display: none"]) > .shooter-shell'));
  assert.ok(css.includes('#ldd-cloud-panel:not([hidden]) > .ldd-cloud-shell'));
  assert.match(css, /background:\s*transparent\s*!important/);
  assert.match(css, /color-mix\(in srgb, var\(--game-panel, rgba\(10, 22, 48, \.92\)\) 84%, transparent\)/);
  assert.match(css, /background-color:\s*transparent\s*!important/);
});

test('all four game headers have a background from the active Web Skin palette', () => {
  const css = read('ldd-game-fit.css');
  for (const selector of [
    '#shooter-panel .shooter-head',
    '#vocab-race-panel .vocab-race-panel-head',
    '#ldd-cloud-panel .ldd-cloud-head',
    '#loto-panel > .loto-setup-shell > .grammar-panel-header'
  ]) assert.ok(css.includes(selector), 'Missing themed game header: ' + selector);
  assert.ok(css.includes('#inside #tab-giai-tri #loto-panel > .loto-setup-shell > .grammar-panel-header'));
  const lotoHeaderStart = css.indexOf('html body #tab-giai-tri #loto-panel > .loto-setup-shell > .grammar-panel-header {');
  const lotoHeaderEnd = css.indexOf('}', lotoHeaderStart);
  assert.ok(lotoHeaderStart >= 0 && lotoHeaderEnd > lotoHeaderStart);
  assert.ok(
    css.slice(lotoHeaderStart, lotoHeaderEnd).includes(
      'border:1px solid var(--game-line,var(--ldd-skin-line,var(--border,#dce3ef)))!important;'
    ),
    'Loto sticky header must keep a theme-aware border even without an active Web Skin'
  );
  assert.match(css, /background: linear-gradient\(\s*135deg,\s*var\(--game-panel, var\(--ldd-skin-surface/);
  assert.match(css, /border: 1px solid var\(--game-line, var\(--ldd-skin-line/);
  assert.match(css, /color: var\(--game-ink, var\(--ldd-skin-ink/);
});

test('background skin shows behind the game shell: lifted layer, transparent root, no tab animation trap', () => {
  const css = read('ldd-game-fit.css');
  assert.match(css, /body\.ldd-background-skin-host #ldd-site-background-skin-layer \{\s*z-index:100!important/);
  assert.match(css, /background:transparent!important/);
  assert.match(css, /z-index:101!important/);
  assert.match(css, /\.main-tab-content, \.ldd-ent-view\) \{\s*animation:none!important/);});
