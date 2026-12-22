'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const lookupCss = fs.readFileSync(path.join(root, 'ldd-quick-lookup.css'), 'utf8');
const baseCss = fs.readFileSync(path.join(root, 'stylephonetics.css'), 'utf8');
const blueCss = fs.readFileSync(path.join(root, 'ldd-home-blue-preview.css'), 'utf8');
const shopCss = fs.readFileSync(path.join(root, 'ldd-shop.css'), 'utf8');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const upgradeJs = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
const quickLookupJs = fs.readFileSync(path.join(root, 'ldd-quick-lookup.js'), 'utf8');
const appJs = fs.readFileSync(path.join(root, 'scriptphonetics.js'), 'utf8');
const menuCss = fs.readFileSync(path.join(root, 'ldd-lucian-menu.css'), 'utf8');
const menuJs = fs.readFileSync(path.join(root, 'ldd-lucian-menu.js'), 'utf8');
const accountNameFitJs = fs.readFileSync(path.join(root, 'ldd-account-name-fit.js'), 'utf8');
const vocabJs = fs.readFileSync(path.join(root, 'ldd-ui-vocab-grammar.js'), 'utf8');
const vocabCss = fs.readFileSync(path.join(root, 'ldd-ui-vocab-grammar.css'), 'utf8');
const colorfulCardsCss = fs.readFileSync(path.join(root, 'ldd-colorful-cards.css'), 'utf8');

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

test('Main header navigation preserves breakpoint geometry while Nameplates overlay its surface', () => {
  assert.doesNotMatch(baseCss, /\.header-tabs\s*\{[^}]*min-height:\s*40px;/);
  const desktopNavRule = shopCss.match(/@media\(min-width:1025px\)\s*\{\s*#site-header\.ldd-shop-nameplate-host > #header-tabs-nav\s*\{([^}]*)\}/);
  assert.ok(desktopNavRule, 'Nameplate overlay rule should only apply where nav shares the desktop header row');
  assert.match(desktopNavRule[1], /background:transparent!important;/);
  assert.match(desktopNavRule[1], /background-color:transparent!important;/);
  assert.doesNotMatch(desktopNavRule[1], /position|top|left|right|bottom|height|padding|margin\s*:/,
    'Nameplate CSS must not change navigation position or geometry');
  assert.match(shopCss, /#site-header\.ldd-shop-nameplate-host > \.ldd-shop-nameplate-bg\s*\{[^}]*z-index:2!important;/);
  assert.match(shopCss, /#site-header\.ldd-shop-nameplate-host > #header-tabs-nav > \.header-tab-btn,[\s\S]*?#site-header\.ldd-shop-nameplate-host > #header-tabs-nav > \.header-tab-dropdown\s*\{[^}]*z-index:3!important;/);
  assert.ok(indexHtml.includes('ldd-shop.css?v=20261221-live-sky-background-guard1&header-tabs=solid1&nameplate-transparent4'));
  assert.ok(indexHtml.includes('<nav class="header-tabs" id="header-tabs-nav">'));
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
  assert.ok(indexHtml.includes('scriptphonetics.js?v=20261221-word-lookup-close-gate'));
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
  assert.ok(indexHtml.includes('ldd-home-blue-preview.css?v=20261221-mobile-responsive-audit1'));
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


test('Blue-theme phone navigation fills the fixed tab row instead of shrinking to half the screen', () => {
  const mobileStart = blueCss.lastIndexOf('@media (max-width: 759px) {');
  assert.ok(mobileStart >= 0, 'Blue-theme mobile header block exists');
  const navStart = blueCss.indexOf('body.ldd-blue-app-theme-active #site-header #header-tabs-nav {', mobileStart);
  assert.ok(navStart > mobileStart, 'Blue-theme mobile tab rule exists');
  const navEnd = blueCss.indexOf('}', navStart);
  const navRule = blueCss.slice(navStart, navEnd + 1);
  assert.match(navRule, /width:\s*100%\s*!important/);
  assert.match(navRule, /max-width:\s*100%\s*!important/);
  assert.match(navRule, /overflow-x:\s*auto\s*!important/);
  assert.doesNotMatch(navRule, /45vw/);
  assert.ok(indexHtml.includes('ldd-home-blue-preview.css?v=20261221-mobile-responsive-audit1'));
});

test('Vocabulary exit controls use the requested desktop label and mobile arrow', () => {
  assert.match(vocabJs, /setVocabExitLabel\\(back\\);/);
  assert.match(vocabJs, /if \\(conjBack\\) setVocabExitLabel\\(conjBack\\);/);
  assert.match(vocabJs, /btn\\.innerHTML = '← <span class="ldd-vocab-exit-label">Thoát<\\/span>';/);
  assert.match(vocabCss, /@media \\(max-width: 767px\\)[\\s\\S]*?#thcs-back-btn::before[\\s\\S]*?content: "<-"/);
  assert.match(vocabCss, /@media \\(max-width: 767px\\)[\\s\\S]*?#conj-back-btn::before[\\s\\S]*?content: "<-"/);
  assert.ok(upgradeJs.includes('ldd-ui-vocab-grammar.css?v=20261221-vocab-back-labels1-sticky2-cards1'));
  assert.ok(upgradeJs.includes('ldd-ui-vocab-grammar.js?v=20261221-mobile-responsive-audit1-cards1'));
  assert.ok(upgradeJs.includes('loto-parent-radius=20261222-v1'));
  assert.ok(colorfulCardsCss.includes('@media (max-width: 480px) {\\n  #thcs-panel .school-vocab-grid {\\n    grid-template-columns: minmax(0, 1fr) !important;'));
  assert.ok(upgradeJs.includes('ldd-colorful-cards.css?v=20261221-mobile-responsive-audit2'));
});
