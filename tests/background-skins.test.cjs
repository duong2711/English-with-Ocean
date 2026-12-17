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
const refreshedAssets = assets.map(slug => slug + '-v2');
const artworkMigration = fs.readFileSync(
  path.join(root, 'supabase/migrations/20261217170000_refresh_background_skin_artwork.sql'),
  'utf8'
);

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

test('Initial collection contains eight original static SVG backgrounds priced at 150 points', () => {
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

test('Redesigned Background Skins use fresh, self-contained SVG asset paths', () => {
  assert.equal(refreshedAssets.length, 8);
  for (const slug of refreshedAssets) {
    const assetPath = path.join(root, 'background-skins', slug + '.svg');
    assert.ok(fs.existsSync(assetPath), 'Missing redesigned asset: ' + slug);
    const svg = fs.readFileSync(assetPath, 'utf8');
    assert.match(svg, /^<svg\\s/);
    assert.match(svg, /<title>/);
    assert.match(svg, /viewBox="0 0 1920 1080"/);
    assert.doesNotMatch(svg, /<(?:script|animate|foreignObject)\\b|\\b(?:href|src)=["']https?:\\/\\//i);
    assert.ok(artworkMigration.includes('background-skins/' + slug + '.svg'));
  }
  for (const slug of assets) {
    assert.match(artworkMigration, new RegExp('background-skin-' + slug));
  }
});

test('Shop assets use current cache versions and Background Skin category styles are present', () => {
  assert.ok(index.includes('ldd-shop.css?v=20261217-background-skins-v4'));
  assert.ok(index.includes('ldd-shop.js?v=20261217-background-skins-v2'));
  assert.match(shopCss, /\\.ldd-shop-background-art/);
});


test('Background Skin also updates the home owl backdrop and explains light/dark compatibility', () => {
  assert.match(shop, /--ldd-background-skin-image/);
  assert.match(shop, /Background Skin tối với Web Skin tối/);
  assert.match(shop, /Background Skin sáng với Web Skin sáng/);
  assert.match(shopCss, /\.ldd-shop-background-compat-note/);
  assert.match(shopCss, /body\.ldd-background-skin-host #tab-trang-chu \.ldd-study-next\.ldd-study-next-with-companion\s*\{/);
  assert.match(shopCss, /linear-gradient\(90deg,rgba\(7,15,35/);
  assert.match(shopCss, /var\(--ldd-background-skin-image\)/);
  assert.match(shopCss, /\.ldd-study-next\.ldd-study-next-with-companion::before\s*\{[^}]*radial-gradient/s);
  assert.match(shopCss, /\.ldd-study-next\.ldd-study-next-with-companion::after\s*\{[^}]*radial-gradient/s);
  assert.match(shopCss, /@keyframes lddStudyAuroraDriftA/);
  assert.match(shopCss, /prefers-reduced-motion:reduce/);
  assert.doesNotMatch(shopCss, /\.ldd-study-next-with-companion \.ldd-study-companion\s*\{/);
});
