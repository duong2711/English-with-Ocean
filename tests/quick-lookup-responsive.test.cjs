'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const lookupCss = fs.readFileSync(path.join(root, 'ldd-quick-lookup.css'), 'utf8');
const baseCss = fs.readFileSync(path.join(root, 'stylephonetics.css'), 'utf8');
const blueCss = fs.readFileSync(path.join(root, 'ldd-home-blue-preview.css'), 'utf8');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const upgradeJs = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
const quickLookupJs = fs.readFileSync(path.join(root, 'ldd-quick-lookup.js'), 'utf8');
const appJs = fs.readFileSync(path.join(root, 'scriptphonetics.js'), 'utf8');
const menuCss = fs.readFileSync(path.join(root, 'ldd-lucian-menu.css'), 'utf8');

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

test('Standard tablet header keeps the inline tab navigation visible and scrollable', () => {
  assert.match(baseCss, /@media \(min-width: 900px\) and \(max-width: 1199px\)[\s\S]*?#site-header > #header-tabs-nav\s*\{[^}]*display: flex !important;[^}]*min-width: 0 !important;[^}]*overflow-x: auto !important;/);
});

test('Blue preview keeps utility controls above a dedicated nav row from 768px through 1024px', () => {
  assert.match(blueCss, /@media \\(min-width: 768px\\) and \\(max-width: 1024px\\)[\\s\\S]*?--tabbar-h: 56px;[\\s\\S]*?--total-top: calc\\(var\\(--header-h\\) \\+ var\\(--tabbar-h\\) \\+ var\\(--banner-h\\)\\);/);
  assert.match(blueCss, /@media \\(min-width: 768px\\) and \\(max-width: 1024px\\)[\\s\\S]*?flex-wrap: nowrap !important;[\\s\\S]*?height: 62px !important;/);
  assert.match(blueCss, /@media \\(min-width: 768px\\) and \\(max-width: 1024px\\)[\\s\\S]*?#header-tabs-nav\\s*\\{[\\s\\S]*?position: fixed !important;[\\s\\S]*?top: calc\\(var\\(--banner-h\\) \\+ var\\(--header-h\\)\\) !important;[\\s\\S]*?width: 100% !important;[\\s\\S]*?overflow-x: auto !important;/);
  assert.match(blueCss, /@media \\(min-width: 768px\\) and \\(max-width: 1024px\\)[\\s\\S]*?#ldd-tab-history-nav\\s*\\{[^}]*flex: 0 0 auto !important;/);
  assert.match(blueCss, /@media \\(min-width: 768px\\) and \\(max-width: 1024px\\)[\\s\\S]*?#ldd-quick-lookup-trigger\\s*\\{[^}]*flex: 0 0 40px !important;/);
  assert.match(blueCss, /@media \\(min-width: 1025px\\) and \\(max-width: 1099px\\)[\\s\\S]*?position: static !important;[\\s\\S]*?min-width: 0 !important;[\\s\\S]*?overflow-x: auto !important;/);
  assert.match(blueCss, /@media \\(min-width: 1100px\\)[\\s\\S]*?#site-header \\.header-logo,[\\s\\S]*?#site-header #header-tabs-nav\\s*\\{\\s*display: none !important;/);
  assert.doesNotMatch(blueCss, /@media \\(min-width: 900px\\) and \\(max-width: 1099px\\)/);
  assert.doesNotMatch(blueCss, /@media \\(min-width: 760px\\) and \\(max-width: 1099px\\)[\\s\\S]*?flex-wrap: wrap !important;[\\s\\S]*?position: static !important;/);
});

test('Account dropdown and quick lookup dialog stay above all navigation layers', () => {
  const accountLayerRule = baseCss.split('html body #account-menu.account-menu {')[1]?.split('}')[0] || '';
  const lookupOverlayRule = lookupCss.split('body > .ldd-quick-lookup-overlay {')[1]?.split('}')[0] || '';
  const lookupDialogRule = lookupCss.split('body > .ldd-quick-lookup-overlay > .ldd-quick-lookup-dialog {')[1]?.split('}')[0] || '';

  assert.ok(accountLayerRule.includes('z-index: 2147483647 !important;'));
  assert.ok(lookupOverlayRule.includes('z-index: 2147483647 !important;'));
  assert.ok(lookupDialogRule.includes('z-index: 1 !important;'));
  assert.ok(indexHtml.includes('stylephonetics.css?v=20261216-overlay-top-layer1'));
  assert.ok(upgradeJs.includes('ldd-quick-lookup.css?v=20261216-cross-browser-overlay2'));
  assert.ok(upgradeJs.includes('ldd-quick-lookup.js?v=20261216-cross-browser-account-frame1'));
  assert.ok(indexHtml.includes('ldd-ui-upgrade.js?v=20261217-film-cloze-cache3'));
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
  assert.ok(indexHtml.includes('ldd-home-blue-preview.css?v=20261218-tablet-header-two-row1'));
  assert.ok(indexHtml.includes('ldd-lucian-menu.css?v=20261216-cross-browser-menu1'));
});
