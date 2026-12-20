'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const lookupCss = fs.readFileSync(path.join(root, 'ldd-quick-lookup.css'), 'utf8');
const baseCss = fs.readFileSync(path.join(root, 'stylephonetics.css'), 'utf8');
const historyCss = fs.readFileSync(path.join(root, 'ldd-tab-history.css'), 'utf8');
const homePhoneticsJs = fs.readFileSync(path.join(root, 'ldd-ui-home-phonetics.js'), 'utf8');
const blueCss = fs.readFileSync(path.join(root, 'ldd-home-blue-preview.css'), 'utf8');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const upgradeJs = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
const quickLookupJs = fs.readFileSync(path.join(root, 'ldd-quick-lookup.js'), 'utf8');
const appJs = fs.readFileSync(path.join(root, 'scriptphonetics.js'), 'utf8');
const menuCss = fs.readFileSync(path.join(root, 'ldd-lucian-menu.css'), 'utf8');
const menuJs = fs.readFileSync(path.join(root, 'ldd-lucian-menu.js'), 'utf8');
const accountNameFitJs = fs.readFileSync(path.join(root, 'ldd-account-name-fit.js'), 'utf8');
const vocabJs = fs.readFileSync(path.join(root, 'ldd-ui-vocab-grammar.js'), 'utf8');
const vocabCss = fs.readFileSync(path.join(root, 'ldd-ui-vocab-grammar.css'), 'utf8');

test('Quick lookup inherits each equipped account frame border', () => {
  for (const frame of ['aurora', 'neon-wave', 'golden-laurel', 'rainbow-spark']) {
    assert.ok(
      lookupCss.includes('#ldd-quick-lookup-trigger.ldd-quick-lookup-frame-' + frame),
      'Missing matching quick-lookup frame: ' + frame
    );
  }
  assert.doesNotMatch(lookupCss, /#account-area:has\(/);
  assert.match(lookupCss, /#ldd-quick-lookup-trigger\.ldd-quick-lookup-has-frame/);
  assert.match(lookupCss, /#ldd-quick-lookup-trigger\.ldd-quick-lookup-frame-aurora/);
  assert.match(lookupCss, /#ldd-quick-lookup-trigger\.ldd-quick-lookup-frame-neon-wave/);
  assert.match(lookupCss, /#ldd-quick-lookup-trigger\.ldd-quick-lookup-frame-golden-laurel/);
  assert.match(lookupCss, /#ldd-quick-lookup-trigger\.ldd-quick-lookup-frame-rainbow-spark/);
  assert.match(quickLookupJs, /function syncAccountFrame\(\)/);
  assert.match(quickLookupJs, /accountTrigger\.classList\.contains\('ldd-shop-name-frame-' \+ key\)/);
  assert.match(quickLookupJs, /new MutationObserver\(syncAccountFrame\)/);
  assert.match(lookupCss, /background: rgba\(255,255,255,\.35\) !important;/);
  assert.match(lookupCss, /background: rgba\(0,0,0,\.35\) !important;/);
  assert.match(lookupCss, /-webkit-mask-composite: xor;/);
  assert.match(lookupCss, /mask-composite: exclude;/);
});

test('Sliding pill uses the actual containing block when tablet nav is static', () => {
  assert.match(menuCss, /body #site-header #header-tabs-nav\.ldd-lx-rel\s*\{[^}]*position: relative !important;/);
  assert.match(menuJs, /var origin = pill\.offsetParent \|\| nav;/);
  assert.match(menuJs, /var o = origin\.getBoundingClientRect\(\), b = button\.getBoundingClientRect\(\);/);
  assert.match(menuJs, /var x = b\.left - o\.left - origin\.clientLeft \+ origin\.scrollLeft;/);
  assert.match(menuJs, /nav\.addEventListener\('scroll', queue, \{ passive: true \}\)/);
});

test('Vocabulary hero uses the same full icon-free card layout as pronunciation and entertainment', () => {
  assert.match(vocabJs, /hero\.className = 'ldd-vocab-hero'/);
  assert.doesNotMatch(vocabJs, /ldd-vocab-hero-icon/);
  assert.doesNotMatch(vocabCss, /ldd-vocab-hero-icon/);
  assert.match(vocabJs, /hero\.appendChild\(copy\)/);

  const heroStart = vocabCss.indexOf('.ldd-vocab-hero {');
  const heroEnd = vocabCss.indexOf('\n}', heroStart);
  const heroBase = vocabCss.slice(heroStart, heroEnd);
  assert.ok(heroStart >= 0 && heroEnd > heroStart);
  assert.match(heroBase, /linear-gradient\(135deg/);
  assert.match(heroBase, /border: 1px solid var\(--border\)/);
  assert.match(heroBase, /border-radius: var\(--radius-lg\)/);
  assert.match(heroBase, /box-shadow: var\(--shadow-sm\)/);
  assert.match(vocabCss, /body\.ldd-ui-v2 #tab-tu-vung \.ldd-vocab-hero\s*\{\s*grid-template-columns: minmax\(0, 1fr\);/);
  assert.doesNotMatch(vocabCss, /#tab-tu-vung \.ldd-vocab-hero::after \{\s*content: none/);
  assert.doesNotMatch(vocabCss, /#tab-tu-vung \.ldd-vocab-hero-kicker \{\s*display: none/);
  assert.match(vocabCss, /@media \(max-width: 760px\)[\s\S]*?\.ldd-vocab-hero\s*\{\s*grid-template-columns: minmax\(0, 1fr\);/);
});

test('Tab history navigation keeps solid, theme-aware surfaces at every viewport size', () => {
  assert.match(baseCss, /#site-header > #ldd-tab-history-nav\\s*\\{[\\s\\S]*?background: var\\(--surface-2,[\\s\\S]*?color-mix\\(in srgb,[\\s\\S]*?\\)\\s*!important;/);
  assert.match(baseCss, /#site-header > #ldd-tab-history-nav \\.ldd-tab-history-btn\\s*\\{[\\s\\S]*?background: var\\(--surface,[\\s\\S]*?background-image: none !important;/);
  assert.match(baseCss, /#site-header > #ldd-tab-history-nav \\.ldd-tab-history-btn:disabled\\s*\\{[\\s\\S]*?opacity: \\.72 !important;/);
  assert.match(
    historyCss,
    /#site-header > #ldd-tab-history-nav\\s*\\{[\\s\\S]*?background-color:\\s*var\\(--surface-2,\\s*var\\(--surface,\\s*#f8f9ff\\)\\)\\s*!important;[\\s\\S]*?background-image:\\s*none\\s*!important;/
  );
  assert.match(homePhoneticsJs, /ldd-tab-history\\.css\\?v=20261220-solid-history-nav2/);
  assert.ok(upgradeJs.includes('ldd-ui-home-phonetics.js?v=20261220-streak-fire-lucian3&history-nav=20261220-solid-history-nav2'));
  assert.ok(indexHtml.includes('stylephonetics.css?v=20261220-kid-ws-fit-tab1&history-nav=20261220-opaque2'));
});

test('All skins use the tablet two-row navigation from 768px through 1024px', () => {
  const start = baseCss.lastIndexOf('@media (min-width: 768px) and (max-width: 1024px) {');
  assert.ok(start >= 0, 'Global 768–1024px tablet header block exists');
  const tablet = baseCss.slice(start, baseCss.indexOf('/* Global overlay priority', start));
  for (const rule of [
    '--header-h: 62px;',
    '--tabbar-h: 56px;',
    '--total-top: calc(var(--header-h) + var(--tabbar-h) + var(--banner-h));',
    'position: fixed !important;',
    'top: calc(var(--banner-h) + var(--header-h)) !important;',
    'height: var(--tabbar-h) !important;',
    'overflow-x: auto !important;',
    '#ldd-tab-history-nav',
    '#ldd-quick-lookup-trigger'
  ]) assert.ok(tablet.includes(rule), 'Global tablet header is missing: ' + rule);
  const historyBlock = tablet.split('#site-header > #ldd-tab-history-nav {')[1]?.split('}')[0] || '';
  assert.ok(!historyBlock.includes('display: flex'), 'Keep the history controls hidden until their logged-in state is active');
  assert.match(baseCss, /@media \(min-width: 900px\)[\s\S]*?\.header-tabs\s*\{[^}]*position: static;/);
  assert.ok(indexHtml.includes('stylephonetics.css?v='));
});

test('Blue preview keeps utility controls above a dedicated nav row from 768px through 1024px', () => {
  const tabletStart = blueCss.lastIndexOf('@media (min-width: 768px) and (max-width: 1024px) {');
  assert.ok(tabletStart >= 0, '768–1024px tablet header block exists');
  const tablet = blueCss.slice(tabletStart);
  for (const rule of [
    '--tabbar-h: 56px;',
    '--total-top: calc(var(--header-h) + var(--tabbar-h) + var(--banner-h));',
    'flex-wrap: nowrap !important;',
    'height: 62px !important;',
    'position: fixed !important;',
    'top: calc(var(--banner-h) + var(--header-h)) !important;',
    'overflow-x: auto !important;',
    '#ldd-tab-history-nav',
    '#ldd-quick-lookup-trigger'
  ]) assert.ok(tablet.includes(rule), 'Tablet header is missing: ' + rule);

  const inlineStart = blueCss.lastIndexOf('@media (min-width: 1025px) and (max-width: 1099px) {');
  assert.ok(inlineStart >= 0 && inlineStart < tabletStart, '1025–1099px retains inline navigation');
  const inlineTablet = blueCss.slice(inlineStart, tabletStart);
  assert.ok(inlineTablet.includes('position: static !important;'));
  assert.ok(inlineTablet.includes('min-width: 0 !important;'));
  assert.ok(inlineTablet.includes('overflow-x: auto !important;'));
  assert.ok(blueCss.includes('@media (min-width: 1100px)'));
  assert.ok(!blueCss.includes('@media (min-width: 900px) and (max-width: 1099px)'));
});

test('Quick lookup opens its input after first paint and pauses decoration while typing', () => {
  assert.match(quickLookupJs, /window\.requestAnimationFrame\(function \(\) \{[\s\S]*?if \(!overlay\.hidden\) input\.focus\(\)/);
  assert.match(lookupCss, /backdrop-filter: blur\(2px\)/);
  assert.match(lookupCss, /\.ldd-quick-lookup-dialog:focus-within \.ldd-quick-bird-body/);
  assert.match(lookupCss, /animation-play-state: paused !important/);
});

test('Account dropdown and quick lookup dialog stay above all navigation layers', () => {
  const accountLayerRule = baseCss.split('html body #account-menu.account-menu {')[1]?.split('}')[0] || '';
  const lookupOverlayRule = lookupCss.split('body > .ldd-quick-lookup-overlay {')[1]?.split('}')[0] || '';
  const lookupDialogRule = lookupCss.split('body > .ldd-quick-lookup-overlay > .ldd-quick-lookup-dialog {')[1]?.split('}')[0] || '';

  assert.ok(accountLayerRule.includes('z-index: 2147483647 !important;'));
  assert.ok(lookupOverlayRule.includes('z-index: 2147483647 !important;'));
  assert.ok(lookupDialogRule.includes('z-index: 1 !important;'));
  assert.ok(indexHtml.includes('stylephonetics.css?v='));
  assert.ok(upgradeJs.includes('ldd-quick-lookup.css?v=20261219-input-responsive1'));
  assert.ok(upgradeJs.includes('ldd-quick-lookup.js?v=20261219-input-responsive1'));
  assert.ok(indexHtml.includes('ldd-ui-upgrade.js?v='));
});

test('Account menu is portaled to body so no header stacking context can cover it', () => {
  assert.match(appJs, /const accountMenu = document\.getElementById\('account-menu'\);[\s\S]*?document\.body\.appendChild\(accountMenu\);/);
  assert.match(appJs, /dd\._dropdownMenuEl \|\| dd\.querySelector\('\.header-tab-dropdown-menu'\)/);
  assert.doesNotMatch(menuCss, /:has\(#account-menu\.open\)/);
  assert.match(menuCss, /body\.ldd-account-menu-open #account-trigger \.account-caret/);
  assert.match(menuCss, /body\.ldd-account-menu-open #account-burger span:nth-child\(1\)/);
  assert.match(appJs, /document\.body\.classList\.add\('ldd-account-menu-open'\)/);
  assert.match(appJs, /document\.body\.classList\.remove\('ldd-account-menu-open'\)/);
  assert.match(appJs, /new MutationObserver\(syncAccountMenuOpenState\)/);
  assert.match(appJs, /window\.visualViewport\.addEventListener\('resize'/);
  assert.match(appJs, /visualViewport \? visualViewport\.height : window\.innerHeight/);
  assert.doesNotMatch(blueCss, /body\.ldd-blue-app-theme-active #site-header \.account-menu/);
  assert.match(blueCss, /body\.ldd-blue-app-theme-active #account-menu\.account-menu/);
  assert.ok(indexHtml.includes('scriptphonetics.js?v=20261216-cross-browser-account-menu2'));
  const headerStart = indexHtml.indexOf('<header id="site-header">');
  const headerEnd = indexHtml.indexOf('</header>', headerStart);
  const accountMenuStart = indexHtml.indexOf('<div id="account-menu"');
  assert.ok(headerStart >= 0 && headerEnd > headerStart);
  assert.ok(accountMenuStart > headerEnd, 'Account menu must be a body-level sibling after the fixed header');
  assert.ok(!indexHtml.slice(headerStart, headerEnd).includes('id="account-menu"'));
  const mobileAccountPosition = appJs.slice(
    appJs.indexOf('function positionAccountMenu()'),
    appJs.indexOf('function toggleAccountMenu(e)')
  );
  assert.match(mobileAccountPosition, /style\.setProperty\('top', top \+ 'px', 'important'\)/);
  assert.match(mobileAccountPosition, /style\.setProperty\('left', left \+ 'px', 'important'\)/);
  assert.match(mobileAccountPosition, /style\.setProperty\('right', 'auto', 'important'\)/);
  assert.match(mobileAccountPosition, /visibleBottom - top - 12/);
  assert.ok(indexHtml.includes('ldd-home-blue-preview.css?v=20261219-account-name-fit1'));
  assert.ok(indexHtml.includes('ldd-lucian-menu.css?v=20261218-pill-offset-parent1'));
});


test('Account trigger shows up to 20 characters and only then adds an ellipsis', () => {
  assert.match(accountNameFitJs, /characters\.length > 20/);
  assert.match(accountNameFitJs, /characters\.slice\(0, 20\)/);
  assert.match(accountNameFitJs, /new MutationObserver\(renderName\)/);
  assert.match(accountNameFitJs, /name\.classList\.add\('ldd-account-name-fit'\)/);
  assert.match(baseCss, /#site-header #account-display-name\.ldd-account-name-fit::before/);
  assert.match(baseCss, /max-width: min\(340px, calc\(100vw - 120px\)\)/);
  assert.match(blueCss, /body\.ldd-blue-app-theme-active #site-header #account-display-name\.ldd-account-name-fit::before/);
  assert.ok(indexHtml.includes('ldd-account-name-fit.js?v=20261219-character-limit2'));
});
