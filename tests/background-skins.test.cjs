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
const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
const catalogMigration = fs.readFileSync(
  path.join(root, 'supabase/migrations/20261217120000_background_skin_catalog.sql'),
  'utf8'
);
const expansionMigration = fs.readFileSync(
  path.join(root, 'supabase/migrations/20261217170510_expand_background_skin_catalog_to_15_effects_20261218.sql'),
  'utf8'
);
const sources = fs.readFileSync(path.join(root, 'background-skins/SOURCES.md'), 'utf8');

const effects = [
  ['background-skin-galaxy-dream', 'bb-star-trail'],
  ['background-skin-sakura-moon', 'bb-ambient-ribbon'],
  ['background-skin-neon-city', 'bb-neon-rails'],
  ['background-skin-mystic-forest', 'bb-contour-flow'],
  ['background-skin-ocean-depth', 'bb-liquid-lines'],
  ['background-skin-cozy-library', 'bb-drifting-orbs'],
  ['background-skin-sky-islands', 'bb-light-shafts'],
  ['background-skin-aurora-night', 'bb-silk-waves'],
  ['background-skin-digital-glitch', 'bb-digital-glitch'],
  ['background-skin-digital-rain', 'bb-digital-rain'],
  ['background-skin-fluid-morph', 'bb-fluid-morph'],
  ['background-skin-glow-swirl', 'bb-glow-swirl'],
  ['background-skin-gradient-slats', 'bb-gradient-slats'],
  ['background-skin-hexagon-wave', 'bb-hexagon-wave'],
  ['background-skin-smoke-ring', 'bb-smoke-ring']
];

test('Background Skin shop JavaScript parses without syntax errors', () => {
  assert.doesNotThrow(() => new vm.Script(shop, { filename: 'ldd-shop.js' }));
});

test('Background colors follow the currently applied Web Skin for every effect', () => {
  assert.ok(shop.includes('function getThemeBackgroundPalette()'));
  assert.ok(shop.includes('--ldd-color-page'));
  assert.ok(shop.includes('--ldd-color-surface-subtle'));
  assert.ok(shop.includes('--ldd-color-accent-bg'));
  assert.ok(shop.includes("attributes['bg-colors'] = palette.background.join(',')"));
  assert.ok(shop.includes("attributes['wash-colors'] = [palette.background[0], palette.background[1], palette.accent, palette.accentStrong].join(',')"));
  assert.ok(shop.includes('function parseBackgroundThemeColor(value)'));
  assert.ok(shop.includes('function setThemeHueRange(attributes, prefix, palette, options)'));
  for (const token of ['particle-colors','ribbon-hue-start','line-colors','orb-colors','shaft-colors','silk-color','font-color-hue-start','colors =','swirl-colors','ring-colors']) {
    assert.ok(shop.includes(token), 'Missing theme-based Background Skin color attribute: ' + token);
  }
  assert.ok(shop.includes("attributes['base-lightness'] = palette.isDark ? '18' : '78'"));
  assert.ok(shop.includes('function syncBackgroundEffectThemeColors'));
  assert.ok(shop.includes("attributeFilter: ['data-ldd-web-skin']"));
  assert.ok(shop.includes('data-background-skin-id'));
  assert.ok(!shop.split(String.fromCharCode(10)).some(line => line.trim().startsWith("'bg-colors':")));
  assert.ok(!shop.split(String.fromCharCode(10)).some(line => line.trim().startsWith("'wash-colors':")));
});

test('All 15 beautiful-backgrounds components are mapped to unique shop item IDs', () => {
  assert.match(shop, /const BACKGROUND_EFFECTS = Object\.freeze\(/);
  for (const [itemId, tag] of effects) {
    assert.ok(shop.includes("'" + itemId + "'"), 'Missing effect mapping: ' + itemId);
    assert.ok(shop.includes("'" + tag + "'"), 'Missing web component: ' + tag);
    assert.ok(catalogMigration.includes(itemId) || expansionMigration.includes(itemId),
      'Missing catalogue seed: ' + itemId);
  }
  assert.equal(effects.length, 15);
  assert.match(loader, /beautiful-backgrounds@2\.5\.0/);
});

test('New effects are inserted at 150 points and old IDs remain untouched', () => {
  const added = effects.slice(8);
  for (const [itemId] of added) assert.ok(expansionMigration.includes(itemId));
  assert.match(expansionMigration, /150/);
  assert.match(expansionMigration, /on conflict \(item_id\) do nothing/);
  assert.match(expansionMigration, /asset_url = null/);
  assert.match(catalogMigration, /'background_skin','background_skin'/);
});

test('Background Skin previews and full-page backgrounds never depend on photo URLs', () => {
  assert.match(shop, /function backgroundEffectMarkup\(itemId, className\)/);
  assert.match(shop, /function createBackgroundEffectElement/);
  assert.match(shop, /case 'background_skin':\s*return !!BACKGROUND_EFFECTS\[item\.item_id\]/);
  assert.doesNotMatch(shop, /if \(item\.category === 'background_skin' && item\.asset_url\)/);

  const applyStart = shop.indexOf('function applyBackgroundSkin(item)');
  const applyEnd = shop.indexOf('function applyEquipped()', applyStart);
  const applyCode = shop.slice(applyStart, applyEnd);
  assert.ok(applyCode.includes("if (child.tagName === 'IMG') child.remove()"));
  assert.ok(!applyCode.includes('createShopAssetNode'));

  const artStart = shop.indexOf('function renderArt(item)');
  const backgroundArtStart = shop.indexOf("if (item.category === 'background_skin')", artStart);
  const nextArtBranch = shop.indexOf("if (item.category === 'web_skin')", backgroundArtStart);
  const backgroundArtCode = shop.slice(backgroundArtStart, nextArtBranch);
  assert.ok(!backgroundArtCode.includes('shopAssetMediaMarkup'));
});

test('All 15 components fill the 16:9 shop preview and fixed site background', () => {
  for (const [, tag] of effects) {
    assert.ok(shopCss.includes('> ' + tag), 'Missing responsive CSS for ' + tag);
  }
  assert.match(shopCss, /\.ldd-shop-background-art\s*\{[^}]*aspect-ratio:16\/9/s);
  assert.match(shopCss, /#ldd-site-background-skin-layer\s*\{[^}]*position:fixed;[^}]*inset:0/s);
  assert.match(shopCss, /prefers-reduced-motion:reduce/);
  assert.ok(!shopCss.includes('#tab-cua-hang .ldd-shop-background-art > img'));
  assert.ok(!shopCss.includes('--ldd-background-skin-image'));
});

test('Background Skin overlays follow light and dark Web Skins', () => {
  assert.ok(shopCss.includes('--ldd-background-skin-overlay: rgba(255,255,255,.10);'));
  assert.ok(shopCss.includes('body[data-ldd-web-skin="cyber-night"],'));
  assert.ok(shopCss.includes('body[data-ldd-web-skin="galaxy-explorer"]'));
  assert.ok(shopCss.includes('--ldd-background-skin-overlay: rgba(5,9,22,.18);'));

  const siteOverlayStart = shopCss.indexOf('#ldd-site-background-skin-layer::after {');
  assert.ok(siteOverlayStart >= 0);
  const siteOverlay = shopCss.slice(siteOverlayStart, shopCss.indexOf('}', siteOverlayStart));
  assert.ok(siteOverlay.includes('background:var(--ldd-background-skin-overlay'));

  const previewOverlayStart = shopCss.indexOf('#tab-cua-hang .ldd-shop-background-art::after {');
  assert.ok(previewOverlayStart >= 0);
  const previewOverlay = shopCss.slice(previewOverlayStart, shopCss.indexOf('}', previewOverlayStart));
  assert.ok(previewOverlay.includes('background:var(--ldd-background-skin-overlay'));
  assert.ok(previewOverlay.includes('pointer-events:none;'));

  const accentOverlayStart = shopCss.indexOf('#tab-cua-hang .ldd-shop-card-art:has(.ldd-shop-background-art)::after');
  const accentOverlay = shopCss.slice(accentOverlayStart, shopCss.indexOf('}', accentOverlayStart));
  assert.ok(accentOverlay.includes('content:none;'));
  assert.ok(accentOverlay.includes('display:none;'));
});


test('Background Skins default to 80 percent opacity and allow a per-student adjustment', () => {
  const siteEffectStart = shopCss.indexOf('#ldd-site-background-skin-layer > .ldd-site-background-skin-effect {');
  const siteEffect = shopCss.slice(siteEffectStart, shopCss.indexOf('}', siteEffectStart));
  assert.ok(siteEffect.includes('opacity:var(--ldd-background-skin-opacity,.8);'));

  const previewStart = shopCss.indexOf('#tab-cua-hang .ldd-shop-background-effect-preview {');
  const preview = shopCss.slice(previewStart, shopCss.indexOf('}', previewStart));
  assert.ok(preview.includes('opacity:.8;'));
  assert.ok(shop.includes("BACKGROUND_OPACITY_STORAGE_PREFIX = 'ldd-shop-background-opacity:'"));
  assert.match(shop, /min="20" max="100" step="5" value="80"/);
});

test('Background Skin canvas rendering is capped for lower CPU and GPU load', () => {
  assert.ok(shop.includes('function installBackgroundPerformanceBudget()'));
  assert.ok(shop.includes('1000 / 30'));
  assert.ok(shop.includes('Math.min(configuredRatio, 1)'));
  assert.ok(shop.includes('customElements.whenDefined(tag)'));
  assert.ok(shop.includes('originalLoop.call(this'));
  assert.ok(shop.includes('installBackgroundPerformanceBudget();'));
});

test('Shop cache versions and upstream source documentation stay in sync', () => {
  assert.ok(loader.includes('ldd-shop.css?v=20261221-live-sky-background-guard1&header-tabs=solid1'));
  assert.ok(loader.includes('ldd-shop.js?v=20261220-effects-equipment-toggle3'));
  assert.match(sources, /beautiful-backgrounds@2\.5\.0/);
  assert.match(sources, /Storybook/);
  assert.match(sources, /15 animated backgrounds/);
  assert.match(sources, /MIT/);
});

test('Each catalogue effect uses one distinct component and no admin image URL editor', () => {
  const componentTags = effects.map(([, tag]) => tag);
  assert.equal(new Set(componentTags).size, 15);
  assert.doesNotMatch(shop, /\['avatar_decoration','nameplate','background_skin'\]\.includes\(item\.category\)/);
  assert.match(expansionMigration, /asset_url = null/);
});


test('students can adjust and persist their equipped Background Skin opacity per account', () => {
  assert.ok(shop.includes("BACKGROUND_OPACITY_STORAGE_PREFIX = 'ldd-shop-background-opacity:'"));
  assert.match(shop, /function normaliseBackgroundOpacity\(value\)/);
  assert.match(shop, /function loadBackgroundOpacityForUser\(userId\)/);
  assert.match(shop, /function setBackgroundOpacity\(value\)/);
  assert.match(shop, /localStorage\.setItem\(BACKGROUND_OPACITY_STORAGE_PREFIX \+ userId/);
  assert.match(shop, /min="20" max="100" step="5" value="80"/);
  assert.match(shop, /data-shop-background-opacity-reset/);
  assert.match(shop, /panel\.hidden = !available/);
  assert.ok(shopCss.includes('opacity:var(--ldd-background-skin-opacity,.8);'));
  assert.ok(shopCss.includes('.ldd-shop-background-opacity'));
  assert.match(shop, /loadBackgroundOpacityForUser\(state\.loadedUser\)/);
});
