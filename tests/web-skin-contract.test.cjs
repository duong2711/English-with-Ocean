'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const skins = fs.readFileSync(path.join(root, 'ldd-skin-universal.css'), 'utf8');
const legacySkins = fs.readFileSync(path.join(root, 'ldd-web-skins.css'), 'utf8');
const exam = fs.readFileSync(path.join(root, 'ldd-grade7-book-tests.css'), 'utf8');
const shop = fs.readFileSync(path.join(root, 'ldd-shop.js'), 'utf8');
const shopCss = fs.readFileSync(path.join(root, 'ldd-shop.css'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

const skinKeys = [
  'pink-dream',
  'cyber-night',
  'sky-paradise',
  'nature-forest',
  'galaxy-explorer'
];

test('every Web Skin defines a contrast-safe accent foreground', () => {
  for (const skin of skinKeys) {
    assert.ok(skins.includes('body[data-ldd-web-skin="' + skin + '"]'));
  }
  assert.ok((skins.match(/--ldd-color-on-accent:/g) || []).length >= 5);
});

test('legacy component color variables are bridged to semantic theme tokens', () => {
  for (const alias of ['--card-bg:', '--hover-bg:', '--border-color:', '--text-color:', '--input-bg:']) {
    assert.ok(skins.includes(alias), 'Missing theme compatibility alias: ' + alias);
  }
});

test('new components have semantic surface, text, control, status and border roles', () => {
  for (const role of [
    '[data-ldd-surface="card"]',
    '[data-ldd-surface="raised"]',
    '[data-ldd-text="secondary"]',
    '[data-ldd-control="primary"]',
    '[data-ldd-status="success"]',
    '[data-ldd-border="strong"]'
  ]) {
    assert.ok(skins.includes(role), 'Missing semantic role: ' + role);
  }
});



function skinTokens(skin) {
  const css = legacySkins + '\\n' + skins;
  const rule = new RegExp('body\\[data-ldd-web-skin="' + skin + '"\\]\\s*\\{([^}]*)\\}', 'g');
  const blocks = [...css.matchAll(rule)].map(match => match[1]).join('\\n');
  const read = name => {
    const matches = [...blocks.matchAll(new RegExp(name + ':\\s*([^;]+)', 'g'))];
    assert.ok(matches.length, 'Missing ' + name + ' for ' + skin);
    return matches[matches.length - 1][1].trim();
  };
  return {
    bg: read('--bg'),
    surface: read('--surface'),
    surface2: read('--surface-2'),
    border: read('--border'),
    text: read('--text'),
    muted: read('--text-muted'),
    primary: read('--primary'),
    onAccent: read('--ldd-color-on-accent')
  };
}

function luminance(hex) {
  assert.match(hex, /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i, 'Expected a three- or six-digit hex token: ' + hex);
  const value = hex.length === 4
    ? '#' + hex.slice(1).split('').map(char => char + char).join('')
    : hex;
  const rgb = [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16) / 255);
  const linear = rgb.map(value => value <= 0.04045
    ? value / 12.92
    : Math.pow((value + 0.055) / 1.055, 2.4));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(a, b) {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test('primary, muted and accent text meet readable contrast in all five skins', () => {
  for (const skin of skinKeys) {
    const tokens = skinTokens(skin);
    assert.ok(contrast(tokens.text, tokens.surface) >= 7,
      skin + ' primary text should be at least 7:1');
    assert.ok(contrast(tokens.muted, tokens.surface) >= 4.5,
      skin + ' secondary text should be at least 4.5:1');
    const whiteRatio = contrast('#ffffff', tokens.primary);
    const darkRatio = contrast('#182033', tokens.primary);
    assert.ok(contrast(tokens.onAccent, tokens.primary) >= 4.5,
      skin + ' primary-action text should be at least 4.5:1');
    if (whiteRatio >= darkRatio) {
      assert.ok(luminance(tokens.onAccent) >= 0.8,
        skin + ' has a dark accent fill and should use a white foreground');
    } else {
      assert.ok(luminance(tokens.onAccent) <= 0.1,
        skin + ' has a light accent fill and should use a dark foreground');
    }
  }
});



test('dark skins keep a visible mid-dark background, layered cards and readable edges', () => {
  assert.ok(skins.includes('DARK SKINS — VISIBILITY LIFT'));
  for (const skin of ['cyber-night', 'galaxy-explorer']) {
    const tokens = skinTokens(skin);
    assert.ok(luminance(tokens.bg) >= 0.024,
      skin + ' page background is too close to black');
    assert.ok(luminance(tokens.surface) > luminance(tokens.bg) + 0.015,
      skin + ' card surface must be visibly brighter than the page');
    assert.ok(luminance(tokens.surface2) > luminance(tokens.surface) + 0.02,
      skin + ' secondary surface must be separated from the main card');
    assert.ok(contrast(tokens.border, tokens.surface) >= 1.8,
      skin + ' card border must be visible against its surface');
  }
});



test('dark Web Skins are not sale items, but existing owners retain inventory and equip access', () => {
  assert.ok(shop.includes("shop_catalog?select=*&order=sort_order.asc"),
    'Catalog must load active items plus RLS-authorized owned inactive items');
  assert.ok(!shop.includes('shop_catalog?select=*&is_active=eq.true'),
    'Client must be able to hydrate details of already-owned inactive items');
  assert.ok(shop.includes("state.category === 'inventory'"));
  assert.ok(shop.includes("state.owned.has(item.item_id)"));
  assert.ok(shop.includes("item.is_active === true"),
    'Non-inventory categories must list active items only');
  assert.ok(shop.includes("function currentItem(itemId)"),
    'Owned inactive items must remain resolvable for equip/unequip');
  assert.ok(shop.includes("if (activeSkin && skinNames[activeSkin])"),
    'Existing owned/equipped themes must continue to apply');
});

test('shop button text color is selected for the actual accent background', () => {
  assert.ok(shopCss.includes('color: var(--ldd-color-on-accent, #fff) !important;'));
  assert.ok(shopCss.includes('color: var(--ldd-color-text, var(--text)) !important;'));
  assert.ok(shopCss.includes('color: var(--ldd-color-text-secondary, var(--text-muted)) !important;'));
  assert.ok(shopCss.includes('color: var(--ldd-color-success-text, var(--success-dark)) !important;'));
  assert.ok(shopCss.includes('color: var(--ldd-color-link, var(--primary-dark)) !important;'));
  assert.ok(index.includes('ldd-shop.css?v=20261203-owned-contrast3'));
  assert.ok(index.includes('ldd-shop.js?v=20261203-no-dark-sale-owned-retain1'));
});

test('Grade 7 book tests use skin tokens instead of white-card fallbacks when a skin is active', () => {
  assert.ok(exam.includes('Theme-safe exam surfaces.'));
  for (const token of [
    'var(--ldd-color-surface)',
    'var(--ldd-color-text)',
    'var(--ldd-color-surface-subtle)',
    'var(--ldd-color-control-bg)',
    'var(--ldd-color-border-focus)',
    'var(--ldd-color-on-accent)'
  ]) {
    assert.ok(exam.includes(token), 'Exam theme override is missing: ' + token);
  }
  const themeOverride = exam.slice(exam.indexOf('/* Theme-safe exam surfaces.'));
  assert.doesNotMatch(themeOverride, /background:\s*(?:#fff|white)\b/i);
});


test('equipped leaderboard frames remain visible when a Web Skin is active', () => {
  const frameOverride = skins.slice(skins.indexOf('/* Equipped leaderboard frames must survive the skin surface overrides. */'));
  for (const frame of ['aurora', 'neon-wave', 'golden-laurel', 'rainbow-spark']) {
    assert.ok(frameOverride.includes('.ldd-home-rank-row.ldd-shop-board-frame-' + frame),
      'Home leaderboard frame is missing its skin-safe override: ' + frame);
    assert.ok(frameOverride.includes('.leaderboard-row.ldd-shop-board-frame-' + frame),
      'Profile leaderboard frame is missing its skin-safe override: ' + frame);
  }
  assert.ok(frameOverride.includes('border: 1px solid transparent !important;'));
  assert.ok(frameOverride.includes('padding-box'));
  assert.ok(frameOverride.includes('border-box'));
});

test('semantic theme contract is loaded and the dynamic exam stylesheet is versioned', () => {
  const link = index.indexOf('id="ldd-skin-universal-css"');
  const close = index.lastIndexOf('</body>');
  assert.ok(link >= 0 && link < close);
  assert.ok(index.includes('ldd-skin-universal.css?v=20261203-theme-contrast-deep2'));

  const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
  assert.ok(loader.includes('ldd-grade7-book-tests.css?v=20261203-theme-contract1'));
});


test('saturated pink, blue and green hero surfaces use white text while paper cards retain dark text', () => {
  for (const skin of ['pink-dream', 'sky-paradise', 'nature-forest']) {
    assert.ok(skins.includes('body[data-ldd-web-skin="' + skin + '"] {'));
  }
  assert.ok(skins.includes('--skin-hero-ink: #FFFFFF;'));
  assert.ok(skins.includes('LDD THEME DEEP CONTRAST'));
  assert.ok(skins.includes('.ldd-home-intro'));
  assert.ok(skins.includes('[data-ldd-surface="accent"]'));
  assert.ok(skins.includes('.ldd-theme-accent-surface'));
  assert.ok(skins.includes('.ldd-study-next button *'));
  assert.ok(skins.includes('.ldd-home-discovery-card'));
  assert.ok(skins.includes('color: var(--ldd-color-text) !important;'));

  for (const background of ['#B52C70', '#8E215A', '#216A9D', '#1B527F', '#426F3F', '#2E5838']) {
    assert.ok(contrast('#ffffff', background) >= 4.5,
      'White foreground must remain readable on hero background ' + background);
  }
});
