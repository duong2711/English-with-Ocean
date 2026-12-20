'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const shop = fs.readFileSync(path.join(root, 'ldd-shop.js'), 'utf8');
const shopCss = fs.readFileSync(path.join(root, 'ldd-shop.css'), 'utf8');
const companions = fs.readFileSync(path.join(root, 'ldd-companions.js'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const migration = fs.readFileSync(
  path.join(root, 'supabase/migrations/20261215082331_shop_avatar_decorations_nameplates.sql'),
  'utf8'
);

test('shop JavaScript parses without syntax errors', () => {
  assert.doesNotThrow(() => new vm.Script(shop, { filename: 'ldd-shop.js' }));
});

test('Avatar Decorations and Nameplates are separate shop categories and equipment slots', () => {
  for (const category of ['avatar_decoration', 'nameplate']) {
    assert.ok(shop.includes("data-category=\"" + category + "\""));
    assert.ok(shop.includes("applyEquipped"));
    assert.ok(shop.includes("visibleItem('" + category + "')"));
  }
  assert.match(shop, /slot_key\]\s*===\s*item\.item_id/);
});

test('Avatar Decorations wrap existing circular account and profile avatars without replacing the avatar image', () => {
  assert.match(shop, /function applyAvatarDecoration\(item\)/);
  for (const id of ['account-avatar-img', 'account-avatar-img-menu', 'profile-avatar-img']) {
    assert.ok(shop.includes("$('" + id + "')"));
  }
  assert.match(shop, /ldd-shop-avatar-decoration-overlay/);
  assert.match(shop, /function ensureAvatarDecorationFrame\(host\)/);
  assert.match(shop, /function removeAvatarDecorationFrame\(host\)/);
  assert.match(shopCss, /\.ldd-shop-avatar-decoration-host\s*\{[^}]*overflow:visible!important/s);
  assert.match(shopCss, /\.ldd-shop-avatar-decoration-host > \.account-avatar[\s\S]*?overflow:hidden!important/);
  assert.match(shopCss, /\.ldd-shop-avatar-decoration-host > \.profile-avatar-preview[\s\S]*?overflow:hidden!important/);
  assert.match(shopCss, /\.ldd-shop-avatar-decoration-host > \.ldd-shop-avatar-decoration-overlay\s*\{[^}]*left:50%!important;[^}]*top:50%!important;[^}]*translate:-50% -50%!important;[^}]*width:134%!important;[^}]*height:134%!important;/s);
  assert.match(shopCss, /#tab-cua-hang \.ldd-shop-decoration-demo-avatar > \.ldd-shop-decoration-demo-overlay\s*\{[^}]*left:50%!important;[^}]*top:50%!important;[^}]*translate:-50% -50%!important;[^}]*width:134%!important;[^}]*height:134%!important;/s);
  assert.match(shop, /function applyAvatar\(item\)/);
  assert.doesNotMatch(shop, /applyAvatarDecoration\(item\)[\s\S]{0,500}baseImage\.style\.visibility\s*=\s*'hidden'/);
});

test('Nameplates render on the full site header above the desktop navigation surface', () => {
  assert.match(shop, /function applyNameplate\(item\)/);
  const nameplateFunction = shop.slice(
    shop.indexOf('function applyNameplate(item)'),
    shop.indexOf('function applyNameFrame(item)')
  );
  assert.ok(nameplateFunction.includes("$('site-header')"));
  assert.ok(nameplateFunction.includes("document.querySelector('#account-menu .account-menu-identity')"));
  const nameplateHostsStart = nameplateFunction.indexOf('const hosts = [');
  const nameplateHostsEnd = nameplateFunction.indexOf('].filter(Boolean);', nameplateHostsStart);
  const nameplateHosts = nameplateFunction.slice(nameplateHostsStart, nameplateHostsEnd);
  assert.ok(nameplateHosts.includes("$('site-header')"));
  assert.doesNotMatch(nameplateHosts, /account-trigger/);
  assert.match(nameplateFunction, /legacyAccountTrigger/);
  assert.match(shopCss, /#site-header\.ldd-shop-nameplate-host > \.ldd-shop-nameplate-bg\s*\{[^}]*right:0!important;[^}]*z-index:2!important;[^}]*width:auto!important;[^}]*height:100%!important;[^}]*object-position:right center!important;/s);
  assert.match(shopCss, /#site-header\.ldd-shop-nameplate-host > \.header-logo,[\s\S]*?#site-header\.ldd-shop-nameplate-host > #account-area\s*\{[^}]*position:relative!important;[^}]*z-index:3!important;/);
  const desktopNavRule = shopCss.match(/@media\(min-width:900px\)\s*\{\s*#site-header\.ldd-shop-nameplate-host > #header-tabs-nav\s*\{([^}]*)\}/);
  assert.ok(desktopNavRule, 'Desktop Nameplate must define a nav foreground layer');
  assert.match(shopCss, /#site-header\.ldd-shop-nameplate-host > #header-tabs-nav\s*\{[^}]*background:var\(--surface\)!important;/);
  assert.match(shopCss, /#site-header\.ldd-shop-nameplate-host > \.ldd-shop-nameplate-bg\s*\{[^}]*z-index:2!important;/);
  assert.match(shopCss, /#site-header\.ldd-shop-nameplate-host > #header-tabs-nav\.ldd-lx-nav > \.ldd-lx-pill\s*\{[^}]*z-index:1!important;/);
  assert.match(shopCss, /#site-header\.ldd-shop-nameplate-host > #header-tabs-nav > \.header-tab-btn,[\s\S]*?#site-header\.ldd-shop-nameplate-host > #header-tabs-nav > \.header-tab-dropdown\s*\{[^}]*z-index:3!important;/);
  assert.doesNotMatch(desktopNavRule[1], /position|top|left|right|bottom|height|padding|margin\s*:/,
    'Nameplate layering must not alter navigation geometry or responsive positioning');
  assert.ok(index.includes('header-tabs=nameplate-overlay3'));
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'stylephonetics.css'), 'utf8'), /\.header-tabs\s*\{[^}]*min-height:\s*40px;/);
  assert.match(shopCss, /#site-header\.ldd-shop-nameplate-host #account-trigger\.ldd-shop-name-frame-rainbow-spark,[\s\S]*?#account-menu \.account-menu-identity\.ldd-shop-name-frame-rainbow-spark\s*\{[^}]*background:transparent!important;/);
  assert.match(shopCss, /#site-header\.ldd-shop-nameplate-host #account-trigger\.ldd-shop-name-frame-rainbow-spark::before,[\s\S]*?mask-composite:exclude;/);
  assert.match(shopCss, /#tab-cua-hang \.ldd-shop-frame-demo\.rainbow-spark\s*\{[^}]*background:transparent!important;/);
  assert.doesNotMatch(shopCss, /#site-header\.ldd-shop-nameplate-host::after\s*\{/,
    'The full site header must not receive the black tint overlay');
  assert.match(shopCss, /#site-header\.ldd-shop-nameplate-host #account-trigger \.account-name,[\s\S]*?color:#fff!important;/);
  assert.match(shopCss, /#account-trigger\.ldd-shop-name-frame-rainbow-spark,[\s\S]*?background:rgba\(0,0,0,\.35\)!important;/);
  assert.match(shopCss, /#account-trigger\.ldd-shop-name-frame-rainbow-spark \.account-name,[\s\S]*?color:#fff!important;/);
  assert.doesNotMatch(shopCss, /body\[data-ldd-web-skin="cyber-night"\] #account-trigger\.ldd-shop-name-frame-rainbow-spark \.account-name,[\s\S]*?color:#000!important;/);
  assert.doesNotMatch(shopCss, /body\[data-ldd-web-skin="galaxy-explorer"\] #account-trigger\.ldd-shop-name-frame-rainbow-spark \.account-name,[\s\S]*?color:#000!important;/);
  assert.doesNotMatch(shopCss, /body\[data-ldd-web-skin="cyber-night"\] #site-header\.ldd-shop-nameplate-host #account-trigger\.ldd-shop-name-frame-rainbow-spark \.account-name,[^}]*\{[^}]*color:#000!important;/);
  assert.doesNotMatch(shopCss, /body\[data-ldd-web-skin="(?:cyber-night|galaxy-explorer)"\] #site-header\.ldd-shop-nameplate-host #account-trigger \.account-name,[^}]*\{[^}]*color:#000!important;/);
  assert.match(shopCss, /\.account-menu-identity\.ldd-shop-nameplate-host::after\s*\{[^}]*background:rgba\(0,0,0,\.35\);/s);
  assert.match(shopCss, /\.account-menu-identity\.ldd-shop-nameplate-host/);
});


test('Equipped Avatar Decorations and Nameplates also render on every diligence leaderboard row', () => {
  assert.match(shop, /function applyLeaderboardAvatarDecoration\(avatar, item\)/);
  assert.match(shop, /function applyLeaderboardNameplate\(row, item\)/);
  assert.match(shop, /applyLeaderboardAvatarDecoration\(avatar, look\.avatar_decoration\)/);
  assert.match(shop, /frame\.classList\.add\('ldd-shop-leaderboard-avatar-decoration-host'\)/);
  assert.match(shop, /frame\.dataset\.decorationItemId = String\(item\.item_id \|\| ''\)/);
  assert.match(shop, /applyLeaderboardNameplate\(row, look\.nameplate\)/);
  assert.match(shop, /entry\.slot_key === 'avatar_decoration'[\s\S]*?result\[userId\]\.avatar_decoration/);
  assert.match(shop, /\.filter\(id => \/\^\[a-z0-9\]\[a-z0-9-\]\{1,95\}\$\/i\.test\(id\)\)/);
  const longDecorationId = 'cosmetic-avatar-decoration-cat-ears-tied-with-pink-bows-above-f52b3a58';
  assert.ok(longDecorationId.length > 64);
  assert.match(longDecorationId, /^[a-z0-9][a-z0-9-]{1,95}$/i,
    'valid 70-character decoration item IDs must not be filtered out');
  assert.match(shop, /entry\.slot_key === 'nameplate'[\s\S]*?result\[userId\]\.nameplate/);
  assert.match(shopCss, /\.ldd-home-rank-profile > \.ldd-shop-avatar-decoration-host/);
  assert.match(shopCss, /\.ldd-shop-avatar-decoration-host\.ldd-shop-leaderboard-avatar-decoration-host\s*\{[^}]*z-index:4!important;[^}]*overflow:visible!important;/s);
  assert.match(shopCss, /\.ldd-shop-avatar-decoration-host\.ldd-shop-leaderboard-avatar-decoration-host >\s*\.ldd-shop-avatar-decoration-overlay\s*\{[^}]*z-index:5!important;[^}]*visibility:visible!important;/s);
  assert.match(shopCss, /#tab-trang-chu \.ldd-home-rank-profile >\s*\.ldd-shop-avatar-decoration-host\.ldd-shop-leaderboard-avatar-decoration-host\s*\{[^}]*width:30px!important;[^}]*height:30px!important;/s);
  assert.match(shopCss, /#profile-modal \.leaderboard-row >\s*\.ldd-shop-avatar-decoration-host\.ldd-shop-leaderboard-avatar-decoration-host/);
  assert.match(shop, /row\.insertBefore\(nextBackground, row\.firstChild\)/);
  assert.match(shop, /row\.classList\.add\('ldd-shop-board-nameplate-active'\)/);
  assert.match(shopCss, /\.ldd-home-rank-row\.ldd-home-rank-list-row > \.ldd-shop-board-nameplate-bg/);
  assert.match(shopCss, /\.ldd-home-rank-row\.ldd-home-rank-list-row\.ldd-shop-board-nameplate-active::after/);
  assert.doesNotMatch(shop, /name\.parentNode\.insertBefore\(host, name\)/);
  assert.match(shopCss, /#profile-modal \.leaderboard-row\.ldd-shop-board-nameplate-active\s*\{[^}]*position:relative!important;[^}]*isolation:isolate!important;[^}]*overflow:hidden!important;/s);
  assert.match(shopCss, /#profile-modal \.leaderboard-row > \.ldd-shop-board-nameplate-bg\s*\{[^}]*position:absolute!important;[^}]*inset:0!important;[^}]*object-fit:cover!important;/s);
  assert.match(shopCss, /#profile-modal \.leaderboard-row\.ldd-shop-board-nameplate-active::after/);
  assert.match(shopCss, /#profile-modal \.leaderboard-row\.ldd-shop-board-nameplate-active > :not\(\.ldd-shop-board-nameplate-bg\)/);
});


test('Equipped account frame is applied to the opened account-menu identity as well as the header controls', () => {
  assert.match(shop, /document\.querySelector\('#account-menu \.account-menu-identity'\)/);
  assert.match(shop, /host\.classList\.add\('ldd-shop-name-frame-' \+ item\.frame_key\)/);
  assert.match(shopCss, /#account-menu \.account-menu-identity\[class\*="ldd-shop-name-frame-"\]/);
  for (const key of ['aurora', 'neon-wave', 'golden-laurel', 'rainbow-spark']) {
    assert.ok(shopCss.includes('#account-menu .account-menu-identity.ldd-shop-name-frame-' + key));
  }
});


test('Header account trigger keeps its equipped frame and uses a 35% contrast fill', () => {
  assert.match(shopCss, /#account-trigger\[class\*="ldd-shop-name-frame-"\]\s*\{[^}]*border-width:2px!important;[^}]*background:rgba\(255,255,255,\.35\)!important;/s);
  assert.match(shopCss, /body\[data-ldd-web-skin="cyber-night"\] #account-trigger\[class\*="ldd-shop-name-frame-"\],[\s\S]*?background:rgba\(0,0,0,\.35\)!important;/);
  assert.match(shopCss, /#site-header\.ldd-shop-nameplate-host #account-trigger\[class\*="ldd-shop-name-frame-"\]\s*\{[^}]*background:rgba\(0,0,0,\.35\)!important;/s);
  assert.match(shopCss, /body\[data-ldd-web-skin="cyber-night"\] #site-header\.ldd-shop-nameplate-host #account-trigger\[class\*="ldd-shop-name-frame-"\],[\s\S]*?background:rgba\(255,255,255,\.35\)!important;/);
  for (const key of ['aurora', 'neon-wave', 'golden-laurel', 'rainbow-spark']) {
    assert.ok(shopCss.includes('#account-trigger.ldd-shop-name-frame-' + key),
      'The account-trigger must receive the ' + key + ' frame');
  }
});

test('Golden Laurel renders its account frame as a dedicated border overlay without replacing the contrast fill', () => {
  assert.match(shopCss, /#account-trigger\.ldd-shop-name-frame-golden-laurel,[\s\S]*?border-color:transparent!important;/);
  assert.match(shopCss, /#account-trigger\.ldd-shop-name-frame-golden-laurel::before,[\s\S]*?mask-composite:exclude;/);
  assert.match(shopCss, /background:linear-gradient\(115deg,#fff0b3,#d5a339,#8c641d,#f3d681,#c99a34\)/);
  assert.match(shopCss, /#account-trigger\[class\*="ldd-shop-name-frame-"\][\s\S]*?background:rgba\(255,255,255,\.35\)!important;/);
  assert.match(shopCss, /#site-header\.ldd-shop-nameplate-host #account-trigger\[class\*="ldd-shop-name-frame-"\][\s\S]*?background:rgba\(0,0,0,\.35\)!important;/);
});

test('Unframed account label and caret turn dark on the white Nameplate header surface', () => {
  assert.match(shopCss, /body:not\(\[data-ldd-web-skin="cyber-night"\]\):not\(\[data-ldd-web-skin="galaxy-explorer"\]\)[\s\S]*?#site-header\.ldd-shop-nameplate-host #account-trigger:not\(\[class\*="ldd-shop-name-frame-"\]\) \.account-name,[\s\S]*?color:#111!important;/);
  assert.match(shopCss, /#site-header\.ldd-shop-nameplate-host #account-trigger:not\(\[class\*="ldd-shop-name-frame-"\]\) \.account-caret/);
  assert.match(shopCss, /text-shadow:none!important;/);
});

test('Unframed account label stays white on dark web skins after header preview styles', () => {
  assert.match(shopCss, /body\[data-ldd-web-skin="cyber-night"\] #site-header #account-trigger:not\(\[class\*="ldd-shop-name-frame-"\]\) \.account-name,[\s\S]*?color:#fff!important;/);
  assert.match(shopCss, /body\[data-ldd-web-skin="galaxy-explorer"\] #site-header #account-trigger:not\(\[class\*="ldd-shop-name-frame-"\]\) \.account-name,[\s\S]*?color:#fff!important;/);
  assert.match(shopCss, /#site-header #account-trigger:not\(\[class\*="ldd-shop-name-frame-"\]\) \.account-name/);
});

test('All account frames use dark text on light fills and white text on dark fills', () => {
  for (const frame of ['aurora', 'neon-wave', 'golden-laurel', 'rainbow-spark']) {
    assert.ok(shopCss.includes('#account-trigger.ldd-shop-name-frame-' + frame),
      'Missing account frame: ' + frame);
  }
  assert.match(shopCss, /body:not\(\[data-ldd-web-skin="cyber-night"\]\):not\(\[data-ldd-web-skin="galaxy-explorer"\]\)[\s\S]*?#site-header #account-trigger\[class\*="ldd-shop-name-frame-"\] \.account-name,[\s\S]*?color:#111!important;/);
  assert.match(shopCss, /body\[data-ldd-web-skin="cyber-night"\] #site-header #account-trigger\[class\*="ldd-shop-name-frame-"\] \.account-name,[\s\S]*?color:#fff!important;/);
  assert.match(shopCss, /body\[data-ldd-web-skin="galaxy-explorer"\] #site-header #account-trigger\[class\*="ldd-shop-name-frame-"\] \.account-caret/);
  assert.match(shopCss, /#site-header\.ldd-shop-nameplate-host #account-trigger\[class\*="ldd-shop-name-frame-"\] \.account-name,[\s\S]*?color:#fff!important;/);
  assert.match(shopCss, /body\[data-ldd-web-skin="cyber-night"\] #site-header\.ldd-shop-nameplate-host #account-trigger\[class\*="ldd-shop-name-frame-"\] \.account-name,[\s\S]*?color:#111!important;/);
});

test('Account trigger uses neutral light/dark colors when no account frame is equipped', () => {
  assert.match(shopCss, /#account-trigger:not\(\[class\*="ldd-shop-name-frame-"\]\)\s*\{[^}]*background:#fff!important;[^}]*color:#111!important;/s);
  assert.match(shopCss, /body\[data-ldd-web-skin="cyber-night"\] #account-trigger:not\(\[class\*="ldd-shop-name-frame-"\]\)[\s\S]*?background:#000!important;[\s\S]*?color:#fff!important;/);
  assert.match(shopCss, /body\[data-ldd-web-skin="galaxy-explorer"\] #account-trigger:not\(\[class\*="ldd-shop-name-frame-"\]\)/);
  assert.match(shopCss, /#account-trigger:not\(\[class\*="ldd-shop-name-frame-"\]\) \.account-name,[\s\S]*?color:#111!important;/);
  assert.match(shopCss, /body\[data-ldd-web-skin="cyber-night"\] #account-trigger:not\(\[class\*="ldd-shop-name-frame-"\]\) \.account-name,[\s\S]*?color:#fff!important;/);
});

test('Every shop item type can be previewed locally without changing server equipment', () => {
  for (const category of ['web_skin', 'background_skin', 'companion', 'animated_avatar', 'avatar_decoration', 'name_frame', 'nameplate']) {
    assert.ok(shop.includes("case '" + category + "'"), 'Preview missing for ' + category);
  }
  assert.match(shop, /function canPreviewItem\(item\)/);
  assert.match(shop, /function activeItem\(slot\)/);
  assert.match(shop, /const isPreviewing = state\.previewItemId === item\.item_id/);
  assert.match(shop, /data-shop-action="preview"/);
  const previewStart = shop.indexOf('function previewSkin(');
  const previewEnd = shop.indexOf('function exitPreview(', previewStart);
  assert.ok(previewStart >= 0 && previewEnd > previewStart);
  const previewCode = shop.slice(previewStart, previewEnd);
  assert.match(previewCode, /state\.previewItemId = item\.item_id/);
  assert.doesNotMatch(previewCode, /shop_equip_item|shop_unequip_item|ldd:shop-cosmetics-changed|student_shop_equipped/);
});

test('Companion preview is memory-only and does not overwrite the saved selection', () => {
  assert.match(companions, /var previewKey = null/);
  assert.match(companions, /function previewCurrent\(key\)/);
  assert.match(companions, /function clearPreview\(\)/);
  const start = companions.indexOf('function previewCurrent(');
  const end = companions.indexOf('function clearPreview(', start);
  assert.ok(start >= 0 && end > start);
  assert.doesNotMatch(companions.slice(start, end), /localStorage|setItem|removeItem/);
  assert.match(shop, /api\.previewCurrent\(key \|\| 'owl'\)/);
});

test('Administrator can add and update the two new cosmetic asset types via guarded RPCs', () => {
  assert.match(shop, /function addCustomCosmetic\(event\)/);
  assert.match(shop, /shop_admin_add_cosmetic/);
  assert.match(shop, /shop_admin_update_cosmetic_asset/);
  assert.match(shop, /function saveCosmeticAssetUrl\(itemId, button\)/);
  assert.match(migration, /create or replace function public\.shop_admin_add_cosmetic/i);
  assert.match(migration, /create or replace function public\.shop_admin_update_cosmetic_asset/i);
  assert.match(migration, /v_uid is distinct from 'b30200bf-9cb9-4d95-93c7-d710545946cd'::uuid/);
  assert.match(migration, /grant execute on function public\.shop_admin_add_cosmetic[\s\S]*?to authenticated/i);
});

test('Database constraints and unequip RPC accept exactly the five supported shop slots', () => {
  for (const slot of ['web_skin', 'animated_avatar', 'name_frame', 'avatar_decoration', 'nameplate']) {
    assert.ok(migration.includes("'" + slot + "'::text"), 'Missing slot: ' + slot);
  }
  assert.match(migration, /create or replace function public\.shop_unequip_item/i);
  assert.match(migration, /'avatar_decoration'[\s\S]*?'nameplate'/);
});


test('Large reward catalogs load in batches, render 36 products per page, and lazy-load nameplate videos', () => {
  assert.match(shop, /SHOP_CATALOG_BATCH_SIZE\s*=\s*1000/);
  assert.match(shop, /SHOP_PAGE_SIZE\s*=\s*36/);
  assert.match(shop, /limit=' \+ SHOP_CATALOG_BATCH_SIZE \+ '&offset=' \+ offset/);
  assert.match(shop, /items\.slice\(start, start \+ SHOP_PAGE_SIZE\)/);
  assert.match(shop, /id=[\"']ldd-shop-pagination[\"']/);
  assert.match(shop, /data-shop-video-src/);
  assert.match(shop, /new IntersectionObserver/);
});

test('Homepage loads the updated shop JavaScript and CSS cache versions', () => {
  assert.ok(index.includes('ldd-shop.css?v=20261220-effects-study-card-keep1&header-tabs=solid1'));
  assert.ok(index.includes('ldd-shop.js?v=20261220-effects-equipment-toggle3'));
});


test('equipping purchased cosmetics plays lightweight one-shot feedback without affecting preview or page-load sync', () => {
  assert.match(shop, /function playEquipFeedback\(item\)/);
  assert.match(shop, /playEquipFeedback\(item\);[\s\S]*?ldd:shop-cosmetics-changed/);
  for (const cls of [
    'ldd-shop-equip-avatar',
    'ldd-shop-equip-decoration',
    'ldd-shop-equip-name-frame',
    'ldd-shop-equip-nameplate',
    'ldd-shop-equip-background',
    'ldd-shop-equip-theme',
    'ldd-shop-equip-companion'
  ]) assert.ok(shopCss.includes(cls), 'Missing feedback style: ' + cls);
  assert.match(shop, /prefers-reduced-motion: reduce/);
  assert.match(shopCss, /@media \(prefers-reduced-motion: reduce\)/);
  const equipStart = shop.indexOf('async function equip(');
  const previewStart = shop.indexOf('function previewSkin(');
  const pageSyncStart = shop.indexOf('function applyEquipped(');
  const pageSyncEnd = shop.indexOf('async function syncEquippedItemsForEffects', pageSyncStart);
  assert.ok(equipStart >= 0 && previewStart > equipStart && pageSyncStart >= 0 && pageSyncEnd > pageSyncStart);
  assert.match(shop.slice(equipStart, previewStart), /playEquipFeedback\(item\)/);
  assert.doesNotMatch(shop.slice(pageSyncStart, pageSyncEnd), /playEquipFeedback/);
});


test('equip feedback executes only in the successful equip handler', () => {
  const equipStart = shop.indexOf('async function equip(');
  const unequipStart = shop.indexOf('async function unequip(', equipStart);
  const previewStart = shop.indexOf('function previewSkin(', unequipStart);
  assert.ok(equipStart >= 0 && unequipStart > equipStart && previewStart > unequipStart);
  assert.match(shop.slice(equipStart, unequipStart), /applyEquipped\(\);[\s\S]*?playEquipFeedback\(item\);/);
  assert.doesNotMatch(shop.slice(unequipStart, previewStart), /playEquipFeedback/);
  assert.equal((shop.match(/^\s*playEquipFeedback\(item\);\s*$/gm) || []).length, 1);
});


test('equip feedback has visible bounce, sweep and glow rather than a faint opacity-only change', () => {
  for (const animation of [
    'lddShopEquipAvatarBounce',
    'lddShopEquipDecorationTurn',
    'lddShopEquipCompanionHop',
    'lddShopEquipFramePulse',
    'lddShopEquipNameplateSweep',
    'lddShopEquipBackgroundFlash',
    'lddShopEquipThemePulse'
  ]) assert.ok(shopCss.includes('@keyframes ' + animation), 'Missing animation: ' + animation);
  assert.match(shopCss, /scale\(1\.16\)/);
  assert.match(shopCss, /translateY\(-13px\)/);
  assert.match(shopCss, /0 0 30px 8px/);
  assert.match(shop, /}, 1350\)/);
});
