'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('index.html');
const control = read('ldd-effects-control.js');
const css = read('ldd-effects-control.css');
const runtime = read('ldd-motion-runtime.js');
const loader = read('ldd-ui-upgrade.js');

test('effects preference appears in the account menu before logout', () => {
  const menuStart = html.indexOf('<div id="account-menu"');
  const menuEnd = html.indexOf('<!-- ===== ABOUT ME', menuStart);
  const menu = html.slice(menuStart, menuEnd);
  const toggle = menu.indexOf('id="ldd-effects-toggle"');
  const logout = menu.indexOf('id="logout-btn"');
  assert.ok(menuStart >= 0 && toggle > 0 && logout > toggle);
  assert.match(menu.slice(toggle, logout), /✨ Hiệu ứng giao diện/);
  assert.match(menu.slice(toggle, logout), /data-effects-status>Đang bật/);
  assert.match(menu.slice(toggle, logout), /aria-pressed="true"/);
});

test('the preference is applied before page styles and persists only in local browser storage', () => {
  const forceMotion = html.indexOf('ldd-force-motion.js');
  const localControl = html.indexOf('ldd-effects-control.js');
  const firstStylesheet = html.indexOf('rel="stylesheet"');
  assert.ok(forceMotion >= 0 && localControl > forceMotion && localControl < firstStylesheet);
  assert.match(control, /const STORAGE_KEY = 'ldd-effects-mode'/);
  assert.match(control, /localStorage\.setItem\(STORAGE_KEY/);
  assert.match(control, /localStorage\.getItem\(STORAGE_KEY/);
  assert.match(control, /classList\.toggle\('ldd-effects-disabled'/);
  assert.match(control, /ldd:effects-preference-changed/);
  assert.doesNotMatch(control, /fetch\s*\(|supabase|student_shop_equipped|shop_unequip/i);
  assert.doesNotThrow(() => new vm.Script(control, { filename: 'ldd-effects-control.js' }));
});

test('the effects stylesheet is loaded after the main UI styles', () => {
  assert.match(html, /ldd-effects-control\.css\?v=20261220-account-effects1/);
  assert.ok(html.lastIndexOf('ldd-effects-control.css') > html.lastIndexOf('ldd-contrast-fixes.css'));
  assert.doesNotThrow(() => new vm.Script(runtime, { filename: 'ldd-motion-runtime.js' }));
  assert.doesNotThrow(() => new vm.Script(loader, { filename: 'ldd-ui-upgrade.js' }));
});

test('turning effects off hides locally rendered equipped cosmetics without changing shop state', () => {
  for (const selector of [
    '#ldd-site-background-skin-layer',
    '.ldd-shop-avatar-overlay',
    '.ldd-shop-avatar-decoration-overlay',
    '.ldd-shop-board-avatar-overlay',
    '.ldd-shop-nameplate-bg',
    '.ldd-shop-board-nameplate-bg'
  ]) assert.ok(css.includes(selector), 'Missing local cosmetic suppression: ' + selector);

  assert.match(css, /\.ldd-shop-avatar-host > img:not\(\.ldd-shop-avatar-overlay\)[\s\S]*?visibility:visible!important/);
  assert.match(css, /\.ldd-shop-board-avatar-host > img:not\(\.ldd-shop-board-avatar-overlay\)[\s\S]*?visibility:visible!important/);
  assert.match(css, /\.ldd-home-rank-row\[class\*="ldd-shop-board-frame-"\]/);
  assert.match(css, /\.leaderboard-row\[class\*="ldd-shop-board-frame-"\]/);
  assert.match(css, /ldd-shop-board-nameplate-active::after/);
  assert.match(css, /ldd-shop-name-frame-/);
  assert.match(css, /ldd-background-skin-host #tab-trang-chu \.ldd-study-next/);
  const hiddenCosmetics = css.slice(css.indexOf('/* Hide equipped avatar art'), css.indexOf('/* Shop avatar rendering hides'));
  for (const learningElement of ['.ldd-study-week', '.ldd-study-next', '.ldd-study-companion', '.ldd-companion-ring', '.ldd-companion-message']) {
    assert.equal(hiddenCosmetics.includes(learningElement), false, learningElement + ' must not be hidden with cosmetics');
  }
  assert.ok(css.includes('html.ldd-effects-disabled #tab-trang-chu .ldd-study-week {\\n  display:block!important;'));
  assert.ok(css.includes('html.ldd-effects-disabled #tab-trang-chu .ldd-study-next {\\n  display:grid!important;'));
  assert.ok(css.includes('html.ldd-effects-disabled #tab-trang-chu .ldd-study-companion {\\n  display:flex!important;'));
  assert.ok(css.includes('html.ldd-effects-disabled #tab-trang-chu .ldd-companion-ring,'));
  assert.ok(css.includes('html.ldd-effects-disabled .ldd-shop-avatar-decoration-host {\\n  border:0!important;'));
  // The toggle is local display-only; it never calls the shop RPC or clears equipment.')));
  }
  assert.match(css, /#tab-trang-chu \.ldd-study-week[\\s\\S]*?display:block!important/);
  assert.match(css, /#tab-trang-chu \.ldd-study-next[\\s\\S]*?display:grid!important/);
  assert.match(css, /#tab-trang-chu \.ldd-study-companion[\\s\\S]*?display:flex!important/);
  assert.match(css, /#tab-trang-chu \.ldd-companion-ring[\\s\\S]*?display:block!important/);
  assert.match(css, /\.ldd-shop-avatar-decoration-host[\\s\\S]*?box-shadow:none!important/);
  // The toggle is local display-only; it never calls the shop RPC or clears equipment.
  assert.doesNotMatch(control, /student_shop_equipped|rpc\(|\.rpc\(/i);
});

test('turning effects off suppresses transitions, animations, tab and hover movement', () => {
  assert.match(css, /html\.ldd-effects-disabled \*,[\s\S]*?animation:none!important;[\s\S]*?transition:none!important/);
  assert.match(css, /scroll-behavior:auto!important/);
  assert.match(css, /:hover/);
  assert.match(css, /:active/);
  assert.match(css, /transform:none!important/);
  assert.match(css, /scale:1!important/);
  assert.match(runtime, /classList\.contains\('ldd-effects-disabled'\)/);
  assert.match(runtime, /ldd:effects-preference-changed/);
  assert.match(runtime, /event\.detail\.enabled !== true/);
  assert.match(runtime, /isDisabled\(\) \|\| target\.matches/);
  assert.match(loader, /ldd-motion-runtime\.js\?v=20261220-effects-preference1/);
});

test('Web Skin palette remains untouched while the local effects preference is off', () => {
  assert.doesNotMatch(control, /removeAttribute\(['"]data-ldd-web-skin/);
  assert.doesNotMatch(css, /data-ldd-web-skin.*display:none/);
  assert.doesNotMatch(css, /\.main-tab-content.*display:none/);
});
