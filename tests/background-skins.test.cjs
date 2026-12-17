'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const shop = fs.readFileSync(path.join(root, 'ldd-shop.js'), 'utf8');
const shopCss = fs.readFileSync(path.join(root, 'ldd-shop.css'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const migration = fs.readFileSync(
  path.join(root, 'supabase/migrations/20261217120000_background_skin_catalog.sql'),
  'utf8'
);
const assets = [
  'galaxy-dream',
  'sakura-moon',
  'neon-city',
  'mystic-forest',
  'ocean-depth',
  'cozy-library',
  'sky-islands',
  'aurora-night'
];
const photoMigration = fs.readFileSync(
  path.join(root, 'supabase/migrations/20261217180000_use_github_photo_backgrounds.sql'),
  'utf8'
);
const photoSources = fs.readFileSync(path.join(root, 'background-skins/SOURCES.md'), 'utf8');
const upstreamRevision = 'f3e1234bf462dd59c4481950d863f6a7070d2fec';
const photoAssets = [
  ['background-skin-galaxy-dream', 'sky-pedra', 'CC BY-SA 4.0'],
  ['background-skin-neon-city', 'earth-europe', 'Public domain'],
  ['background-skin-mystic-forest', 'nc-mossy-forest', 'CC BY 4.0'],
  ['background-skin-aurora-night', 'sky-linnutee', 'CC BY-SA 4.0'],
  ['background-skin-sakura-moon', 'nc-loch-tummel', 'CC BY-SA 4.0'],
  ['background-skin-ocean-depth', 'beach-nosy', 'CC BY-SA 4.0'],
  ['background-skin-cozy-library', 'nc-khao-sok', 'CC BY 4.0'],
  ['background-skin-sky-islands', 'nc-kuang-si', 'CC BY-SA 4.0']
];

test('Background Skin shop JavaScript parses without syntax errors', () => {
  assert.doesNotThrow(() => new vm.Script(shop, { filename: 'ldd-shop.js' }));
});

test('Background Skins use an independent, single-equipment slot and existing shop ownership flow', () => {
  assert.match(shop, /data-category="background_skin"/);
  assert.match(shop, /state\.equipped\[item\.slot_key\] === item\.item_id/);
  assert.match(shop, /shop_purchase_item/);
  assert.match(shop, /shop_equip_item/);
  assert.match(shop, /shop_unequip_item/);
  assert.match(migration, /'background_skin'::text/);
  assert.match(migration, /'background_skin','background_skin'/);
});

test('Students can preview a background without purchasing and restore the equipped background', () => {
  assert.match(shop, /function previewSkin\(itemId\)/);
  assert.match(shop, /state\.previewBackground = item\.item_id/);
  assert.match(shop, /function exitPreview\(\)/);
  assert.match(shop, /state\.previewBackground = null/);
  assert.match(shop, /applyBackgroundSkin\(state\.previewBackground/);
  assert.match(shop, /if \(state\.previewSkin \|\| state\.previewBackground\) exitPreview\(\)/);
});

test('Full-site background layer is fixed behind the site, inert, and does not replace Web Skin state', () => {
  assert.match(shop, /id = 'ldd-site-background-skin-layer'/);
  assert.match(shopCss, /pointer-events:none/);
  assert.match(shopCss, /#ldd-site-background-skin-layer\s*\{[^}]*position:fixed;[^}]*inset:0;[^}]*z-index:-1;[^}]*pointer-events:none;/s);
  assert.match(shopCss, /#ldd-site-background-skin-layer > img\s*\{[^}]*object-fit:cover;/s);
  assert.match(shop, /data-ldd-web-skin/);
  assert.match(shop, /data-ldd-background-skin/);
});

test('The original seed keeps eight valid fallback SVGs and prices them at 150 points', () => {
  for (const slug of assets) {
    const assetPath = path.join(root, 'background-skins', slug + '.svg');
    assert.ok(fs.existsSync(assetPath), 'Missing asset: ' + slug);
    const svg = fs.readFileSync(assetPath, 'utf8');
    assert.match(svg, /^<svg\s/);
    assert.match(svg, /viewBox="0 0 1920 1080"/);
    assert.doesNotMatch(svg, /<(?:script|animate|foreignObject)\b|\b(?:href|src)=["']https?:\/\//i);
    assert.ok(migration.includes('background-skins/' + slug + '.svg'));
  }
  assert.match(migration, /150,seed\.rarity/);
});

test('Displayed Background Skins use real photo WebPs from a pinned GitHub source with attribution', () => {
  assert.equal(photoAssets.length, 8);
  for (const [itemId, slug, licence] of photoAssets) {
    const url = 'https://raw.githubusercontent.com/vesaaa/cleanviddatv/' + upstreamRevision + '/wallpapers/files/' + slug + '.webp';
    assert.ok(photoMigration.includes(itemId), 'Missing catalog item: ' + itemId);
    assert.ok(photoMigration.includes(url), 'Missing pinned GitHub asset URL: ' + slug);
    assert.ok(photoSources.includes(slug + '.webp'), 'Missing source documentation: ' + slug);
    assert.ok(photoSources.includes(licence), 'Missing licence attribution for: ' + slug);
  }
  assert.match(photoSources, /Wikimedia Commons/);
  assert.match(photoSources, /upstream revision/);
  assert.match(shop, /Xem nguồn ảnh và giấy phép/);
  assert.match(photoMigration, /raw\.githubusercontent\.com/);
});


test('Shop assets use current cache versions and Background Skin category styles are present', () => {
  assert.ok(index.includes('ldd-shop.css?v=20261217-background-effects-v7'));
  assert.ok(index.includes('ldd-shop.js?v=20261217-background-effects-v5'));
  assert.match(shopCss, /\.ldd-shop-background-art/);
});


test('Background Skins use only animated components; legacy photos never render', () => {
  const expectedTags = [
    'bb-star-trail','bb-ambient-ribbon','bb-neon-rails','bb-contour-flow',
    'bb-liquid-lines','bb-drifting-orbs','bb-light-shafts','bb-silk-waves'
  ];
  assert.ok(shop.includes('const BACKGROUND_EFFECTS = Object.freeze('));
  for (const tag of expectedTags) assert.ok(shop.includes(tag), 'Missing animated background: ' + tag);
  assert.ok(shop.includes('function createBackgroundEffectElement'));
  assert.ok(shop.includes('function backgroundEffectMarkup'));
  assert.ok(shop.includes('ldd-site-background-skin-effect'));
  assert.ok(shop.includes('ldd-shop-background-effect-preview'));
  assert.ok(shop.includes('data-ldd-background-skin'));

  const applyStart = shop.indexOf('function applyBackgroundSkin(item)');
  const applyEnd = shop.indexOf('function applyEquipped()', applyStart);
  const applyCode = shop.slice(applyStart, applyEnd);
  assert.ok(applyCode.includes("if (child.tagName === 'IMG') child.remove()"));
  assert.ok(!applyCode.includes("querySelector('img')"));

  const artStart = shop.indexOf('function renderArt(item)');
  const backgroundArtStart = shop.indexOf("if (item.category === 'background_skin')", artStart);
  const nextArtBranch = shop.indexOf("if (item.category === 'web_skin')", backgroundArtStart);
  const backgroundArtCode = shop.slice(backgroundArtStart, nextArtBranch);
  assert.ok(!backgroundArtCode.includes('shopAssetMediaMarkup'));

  assert.ok(shopCss.includes('#ldd-site-background-skin-layer > .ldd-site-background-skin-effect'));
  assert.ok(shopCss.includes('aspect-ratio:16/9'));
  assert.ok(shopCss.includes('inset:0'));
  assert.ok(shopCss.includes('body.ldd-background-skin-host #tab-trang-chu .ldd-study-next'));
  assert.ok(shopCss.includes('prefers-reduced-motion:reduce'));
  assert.ok(!shopCss.includes('#tab-cua-hang .ldd-shop-background-art > img'));
  assert.ok(!shopCss.includes('.ldd-study-next-with-companion .ldd-study-companion {'));
});;;

