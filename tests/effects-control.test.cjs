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
const shop = read('ldd-shop.js');
const webSkins = read('ldd-web-skins.css');
const shopCss = read('ldd-shop.css');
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
  const appGroup = loader.slice(loader.indexOf('"app": function'), loader.indexOf('"core-tabs": function'));
  assert.ok(forceMotion >= 0 && forceMotion < firstStylesheet);
  assert.equal(localControl, -1, 'The effects preference helper must not load on the login screen.');
  assert.match(appGroup, /ldd-effects-control\.js/);
  assert.match(control, /const STORAGE_KEY = 'ldd-effects-mode'/);
  assert.match(control, /localStorage\.setItem\(STORAGE_KEY/);
  assert.match(control, /localStorage\.getItem\(STORAGE_KEY/);
  assert.match(control, /classList\.toggle\('ldd-effects-disabled'/);
  assert.match(control, /ldd:effects-preference-changed/);
  assert.doesNotMatch(control, /fetch\s*\(|supabase|student_shop_equipped|shop_unequip/i);
  assert.doesNotThrow(() => new vm.Script(control, { filename: 'ldd-effects-control.js' }));
});

test('the effects stylesheet is loaded after the main UI styles', () => {
  assert.match(loader, /ldd-effects-control\.css\?v=20261220-account-effects4/);
  const appGroup = loader.slice(loader.indexOf('"app": function'), loader.indexOf('"tu-vung": function'));
  assert.ok(appGroup.indexOf('ldd-lucian-menu.css') < appGroup.indexOf('ldd-effects-control.css'));
  assert.match(loader, /document\.body\.appendChild\(link\)/);
  assert.doesNotThrow(() => new vm.Script(runtime, { filename: 'ldd-motion-runtime.js' }));
  assert.doesNotThrow(() => new vm.Script(loader, { filename: 'ldd-ui-upgrade.js' }));
});

test('turning effects off removes all equipped shop slots while preserving the dashboard study card', () => {
  for (const selector of [
    '#ldd-site-background-skin-layer',
    '.ldd-shop-avatar-overlay',
    '.ldd-shop-avatar-decoration-overlay',
    '.ldd-shop-board-avatar-overlay',
    '.ldd-shop-nameplate-bg',
    '.ldd-shop-board-nameplate-bg'
  ]) assert.ok(css.includes(selector), 'Missing local cosmetic suppression: ' + selector);

  assert.ok(css.includes('.ldd-shop-avatar-host > img:not(.ldd-shop-avatar-overlay)'));
  assert.ok(css.includes('.ldd-shop-board-avatar-host > img:not(.ldd-shop-board-avatar-overlay)'));
  assert.ok(css.includes('visibility:visible!important'));
  assert.ok(css.includes('.ldd-home-rank-row[class*="ldd-shop-board-frame-"]'));
  assert.ok(css.includes('.leaderboard-row[class*="ldd-shop-board-frame-"]'));
  assert.ok(css.includes('ldd-shop-board-nameplate-active::after'));
  assert.ok(css.includes('ldd-shop-name-frame-'));
  const protectedCardReferences = css.split(String.fromCharCode(10)).filter(line =>
    /ldd-study-next|ldd-study-companion|ldd-companion-ring|ldd-companion-message/.test(line)
  );
  assert.ok(protectedCardReferences.every(line => line.includes(':not(')),
    'The effects stylesheet may mention protected cards only in exclusion selectors.');

  const hiddenCosmetics = css.slice(css.indexOf('/* Hide equipped avatar art'), css.indexOf('/* Shop avatar rendering hides'));
  assert.doesNotMatch(hiddenCosmetics, /ldd-study-next|ldd-study-companion|ldd-companion-ring|ldd-companion-message/);
  assert.ok(css.includes('.ldd-shop-avatar-decoration-host'));

  // The control only emits a local preference event; the shop runtime owns the RPCs.
  assert.doesNotMatch(control, /student_shop_equipped|rpc\(|\.rpc\(/i);
  assert.match(control, /detail: \{ enabled: effectsEnabled, persist: !!persist \}/);
  assert.match(shop, /EFFECTS_EQUIPMENT_STORAGE_PREFIX = 'ldd-effects-equipped:v1:'/);
  assert.match(shop, /EFFECTS_EQUIPMENT_SLOT_ORDER = Object\.freeze\(\[/);
  assert.match(shop, /shop_unequip_item/);
  assert.match(shop, /shop_equip_item/);
  assert.ok(loader.includes('ldd-shop.js?v=20261220-effects-equipment-toggle3'));
  for (const slot of ['web_skin','background_skin','animated_avatar','avatar_decoration','name_frame','nameplate','companion']) {
    assert.ok(shop.includes("'" + slot + "'"), 'Missing effects equipment slot: ' + slot);
  }
  assert.ok(css.includes(':not(#tab-trang-chu .ldd-study-next *)'));
  assert.ok(css.includes(':not(#tab-trang-chu .ldd-study-next-with-companion *)'));
  assert.ok(shop.includes("if (!disabled)"));
  assert.ok(shop.includes("applyCompanion(companionItem)"));
  assert.ok(shop.includes("data-ldd-preserved-background-skin"));
  for (const skin of ['pink-dream','cyber-night','sky-paradise','nature-forest','galaxy-explorer']) {
    assert.ok(webSkins.includes('data-ldd-preserved-study-skin="' + skin + '"'));
  }
  assert.ok(shopCss.includes('body[data-ldd-preserved-background-skin] #tab-trang-chu .ldd-study-next'));
});

test('turning effects off suppresses motion outside the dashboard study-task variants', () => {
  assert.match(css, /html\.ldd-effects-disabled \*[^,]*:not\(#tab-trang-chu \.ldd-study-next\)[\s\S]*?animation:none!important;[\s\S]*?transition:none!important/);
  assert.match(css, /scroll-behavior:auto!important/);
  assert.match(css, /:hover/);
  assert.match(css, /:active/);
  assert.match(css, /transform:none!important/);
  assert.match(css, /scale:1!important/);
  assert.ok(css.includes(':not(#tab-trang-chu .ldd-study-next *)'));
  assert.ok(css.includes('.ldd-study-next-with-companion'));
  assert.match(runtime, /classList\.contains\('ldd-effects-disabled'\)/);
  assert.match(runtime, /ldd:effects-preference-changed/);
  assert.match(runtime, /event\.detail\.enabled !== true/);
  assert.match(runtime, /isDisabled\(\) \|\| target\.matches/);
  assert.match(loader, /ldd-motion-runtime\.js\?v=20261220-effects-preference1/);
});

test('Web Skin is removed globally while the study card keeps the original theme treatment', () => {
  assert.ok(shop.includes("body.removeAttribute('data-ldd-web-skin')"));
  assert.ok(shop.includes('data-ldd-preserved-study-skin'));
  for (const skin of ['pink-dream','cyber-night','sky-paradise','nature-forest','galaxy-explorer']) {
    assert.ok(webSkins.includes('data-ldd-preserved-study-skin="' + skin + '"'));
  }
  assert.ok(webSkins.includes(':is(body[data-ldd-web-skin],body[data-ldd-preserved-study-skin]) #tab-trang-chu .ldd-study-next'));
  assert.ok(css.split(String.fromCharCode(10)).filter(line => /ldd-study-next|ldd-study-companion/.test(line))
    .every(line => line.includes(':not(')));
  assert.ok(!css.includes('.main-tab-content.*display:none'));
});
