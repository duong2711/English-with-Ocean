'use strict';

const test = require('node:test');
const assertAssetRevision = require('./assert-asset-revision.cjs');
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
const contrastFixes = fs.readFileSync(path.join(root, 'ldd-contrast-fixes.css'), 'utf8');
const adminEquipMigration = fs.readFileSync(path.join(root, 'supabase/migrations/20261215100000_shop_admin_equip_all_catalog_items.sql'), 'utf8');

const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
function loaderAssetParams(file) {
  const start = loader.indexOf(file + '?');
  assert.ok(start >= 0, 'Missing lazy-loader URL for ' + file);
  const end = loader.indexOf('"', start);
  assert.ok(end > start, 'Malformed lazy-loader URL for ' + file);
  return new URLSearchParams(loader.slice(start + file.length + 1, end));
}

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

test('flashcard and dictionary microphone buttons keep readable contrast across every theme', () => {
  assert.match(contrastFixes, /body \.kf-mic-btn:not\(\.kf-mic-done\):not\(\.kf-mic-listening\):not\(#_\)\s*\{[^}]*background: var\(--primary-dark, #3a56d4\) !important;/);
  assert.match(contrastFixes, /color: var\(--ldd-color-on-accent, #fff\) !important;/);
  assert.match(contrastFixes, /#word-lookup-popup \.kf-mic-btn:not\(\.kf-mic-done\):not\(\.kf-mic-listening\):not\(#_\) :is\(\.kf-mic-icon, \.kf-mic-label\)/);
  assert.match(contrastFixes, /\.kf-mic-btn\.kf-mic-done:not\(#_\)[\s\S]*?background: #0d684b !important;[\s\S]*?color: #fff !important;/);
  assert.match(contrastFixes, /\.kf-mic-btn\.kf-mic-listening:not\(#_\)[\s\S]*?background: #a51d32 !important;[\s\S]*?color: #fff !important;/);

  for (const skin of skinKeys) {
    const ink = skinTokens(skin).onAccent;
    assert.ok(ink, 'A semantic on-accent foreground exists for ' + skin);
  }
  assert.ok(index.includes('ldd-contrast-fixes.css?v=20261219-account-contrast1&footer-copy-align-left=20261222-v1&mic-button-contrast=20261222-v1-disabled1'));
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
    tertiary: read('--text-light'),
    link: read('--ldd-skin-accent-ink'),
    successBg: read('--success-light'),
    successText: read('--ldd-status-success-text'),
    warningBg: read('--warning-light'),
    warningText: read('--ldd-status-warning-text'),
    dangerBg: read('--ldd-status-danger-bg'),
    dangerText: read('--ldd-status-danger-text'),
    primary: read('--primary'),
    primaryDark: read('--primary-dark'),
    accentBg: (() => {
      const matches = [...blocks.matchAll(/--ldd-color-accent-bg:\s*([^;]+)/g)];
      return matches.length ? matches[matches.length - 1][1].trim() : 'var(--primary)';
    })(),
    onAccent: read('--ldd-color-on-accent'),
    gameActionBg: read('--ldd-game-action-bg'),
    gameActionInk: read('--ldd-game-action-ink'),
    successActionBg: read('--ldd-success-action-bg'),
    successActionInk: read('--ldd-success-action-ink')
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

test('tertiary text and input placeholders meet WCAG AA on every skin surface', () => {
  for (const skin of skinKeys) {
    const tokens = skinTokens(skin);
    for (const [surfaceName, background] of Object.entries({
      page: tokens.bg,
      card: tokens.surface,
      subtleCard: tokens.surface2
    })) {
      assert.ok(contrast(tokens.tertiary, background) >= 4.5,
        skin + ' tertiary/placeholder text should be at least 4.5:1 on ' + surfaceName);
    }
  }
});

test('links and semantic feedback labels meet WCAG AA in all five skins', () => {
  for (const skin of skinKeys) {
    const tokens = skinTokens(skin);
    assert.ok(contrast(tokens.link, tokens.surface) >= 4.5,
      skin + ' links should be at least 4.5:1 on cards');
    assert.ok(contrast(tokens.link, tokens.surface2) >= 4.5,
      skin + ' links should be at least 4.5:1 on subtle cards');
    for (const [name, foreground, background] of [
      ['success', tokens.successText, tokens.successBg],
      ['warning', tokens.warningText, tokens.warningBg],
      ['danger', tokens.dangerText, tokens.dangerBg]
    ]) {
      assert.ok(contrast(foreground, background) >= 4.5,
        skin + ' ' + name + ' feedback text should be at least 4.5:1');
    }
  }
});

test('primary, muted and accent text meet readable contrast in all five skins', () => {
  for (const skin of skinKeys) {
    const tokens = skinTokens(skin);
    assert.ok(contrast(tokens.text, tokens.surface) >= 7,
      skin + ' primary text should be at least 7:1');
    assert.ok(contrast(tokens.muted, tokens.surface) >= 4.5,
      skin + ' secondary text should be at least 4.5:1');
    const accentFill = tokens.accentBg === 'var(--primary-dark)'
      ? tokens.primaryDark
      : tokens.accentBg === 'var(--primary)' ? tokens.primary : tokens.accentBg;
    assert.ok(contrast(tokens.onAccent, accentFill) >= 4.5,
      skin + ' primary-action text should be at least 4.5:1 against its actual fill');
    assert.ok(contrast(tokens.gameActionInk, tokens.gameActionBg) >= 4.5,
      skin + ' game-action text should be at least 4.5:1 against its actual fill');
    assert.ok(contrast(tokens.successActionInk, tokens.successActionBg) >= 4.5,
      skin + ' success-action text should be at least 4.5:1 against its actual fill');
    if (['pink-dream', 'sky-paradise', 'nature-forest'].includes(skin)) {
      assert.equal(tokens.onAccent.toLowerCase(), '#ffffff',
        skin + ' saturated pink/blue/green primary actions must use white text');
    } else {
      assert.ok(luminance(tokens.onAccent) <= 0.1,
        skin + ' bright cyan/lavender accents must keep dark foregrounds');
    }
  }
});

test('saturated light-skin skill CTAs use white foregrounds consistently', () => {
  for (const skin of ['pink-dream', 'sky-paradise', 'nature-forest']) {
    const declarations = [...skins.matchAll(new RegExp('body\\[data-ldd-web-skin="' + skin + '"\\]\\s*\\{([^}]*)\\}', 'g'))]
      .map(match => match[1])
      .filter(rule => /--ldd-color-on-accent:/.test(rule));
    assert.ok(declarations.length, 'Missing accent foreground declaration for ' + skin);
    for (const rule of declarations) {
      assert.match(rule, /--ldd-color-on-accent:\s*#ffffff/i,
        skin + ' saturated skill actions must keep white text');
    }
  }
  for (const selector of [
    '.ldd-skill-roadmap .ldd-stage-open:focus-visible',
    '.ldd-skill-roadmap .ldd-roadmap-btn.is-primary',
    '.ldd-stage-lab .ldd-roadmap-btn.is-primary',
    '.ldd-placement-listen, .ldd-placement-mic'
  ]) {
    assert.ok(skins.includes(selector), 'Missing white-ink skill CTA mapping: ' + selector);
  }
});



test('dark skins keep a dim canvas, distinct card levels and legible accents', () => {
  assert.ok(skins.includes('DARK SKINS — DEEP SPACE'));
  for (const skin of ['cyber-night', 'galaxy-explorer']) {
    const tokens = skinTokens(skin);
    assert.ok(luminance(tokens.bg) >= 0.012 && luminance(tokens.bg) <= 0.05,
      skin + ' canvas should stay dark without crushing shadow detail');
    assert.ok(contrast(tokens.surface, tokens.bg) >= 1.08,
      skin + ' card surface must be distinct from the page');
    assert.ok(contrast(tokens.surface2, tokens.surface) >= 1.12,
      skin + ' secondary surface must be separated from the main card');
    assert.ok(contrast(tokens.border, tokens.surface) >= 1.8,
      skin + ' card border must be visible against its surface');
    assert.ok(contrast(tokens.primary, tokens.bg) >= 6,
      skin + ' accent must stand out on the page background');
  }
});





test('saturated filled actions share the semantic accent foreground throughout the app', () => {
  const contract = skins.slice(skins.lastIndexOf('LDD ACCENT FOREGROUND CONTRACT'));
  for (const selector of [
    '[data-ldd-control="primary"]',
    '.ldd-oci-go',
    '.ldd-shop-btn.primary',
    '.ldd-shop-category[aria-pressed="true"]',
    '.ldd-comic-translation-submit',
    '.ldd-film-check',
    '.ldd-exam-submit',
    '.ldd-test-submit',
    '.vocab-race-primary',
    '.shooter-primary'
  ]) {
    assert.ok(contract.includes(selector), 'Missing accent foreground integration for ' + selector);
  }
  assert.ok(contract.includes('background-color: var(--ldd-color-accent-bg) !important;'));
  assert.ok(contract.includes('color: var(--ldd-color-on-accent) !important;'));
  assert.ok(contract.includes('.ldd-shop-btn.subtle'));
  assert.ok(contract.includes('var(--ldd-color-accent-soft-text)'));
  assert.ok(contract.includes('#tab-trang-chu .ldd-oci-go'));
});




test('Luyện kỹ năng and Lộ trình component classes are explicitly theme-mapped', () => {
  const block = skins.slice(skins.lastIndexOf('LDD SKILL AND ROADMAP COMPONENT CONTRACT'));
  for (const selector of [
    '.ldd-skill-roadmap, .ldd-stage-lab',
    '.ldd-audience-chip.is-active',
    '.ldd-listening-track-option.is-active',
    '.ldd-stage-open',
    '.ldd-placement-listen, .ldd-placement-mic',
    '.ldd-skill-icon, .ldd-stage-lab-index, .ldd-focus-main-index',
    '.ldd-placement-option.is-selected',
    '.roadmap-switcher-tab.active',
    '.grade-tab-btn.active',
    '.g12-switcher-tab.active',
    '#dropdown-luyen-ky-nang:has(.main-tab-btn.active)',
    '#dropdown-chuyen-sau:has(.main-tab-btn.active)'
  ]) {
    assert.ok(block.includes(selector), 'Missing deep Luyện kỹ năng/Lộ trình mapping: ' + selector);
  }
  for (const token of [
    '--skill-accent: var(--ldd-color-accent-bg)',
    '--ldd-skill-ink: var(--ldd-color-text)',
    'var(--ldd-color-on-accent)',
    'var(--ldd-color-accent-soft-text)'
  ]) {
    assert.ok(block.includes(token), 'Missing skill/roadmap semantic token: ' + token);
  }
});

test('deep interaction contrast reaches parent tabs, nested controls, actions and game states', () => {
  const matrix = skins.slice(skins.lastIndexOf('LDD DEEP INTERACTION CONTRAST MATRIX'));
  for (const selector of [
    '#site-header #header-tabs-nav .header-tab-btn.active',
    '#site-header .header-tab-dropdown-menu .header-tab-btn.active',
    '.roadmap-switcher-tab.active',
    '.grade-tab-btn.active',
    '.g12-switcher-tab.active',
    '.tab-button.active',
    '.kid-subtab-btn.active:not(.phase-completed)',
    '.pod-line-vi-toggle.is-active',
    '.ilt-part-nav-btn.active',
    '.irt-part-nav-btn.active',
    '.wr-sub-tab.active',
    '.wr-level-btn.active',
    '.ldd-preview-nav-item.is-active',
    '.vocab-race-fullscreen-btn[aria-pressed="true"]',
    '#profile-modal .profile-btn-primary',
    '#ldd-teacher-tools-dock > #create-student-account-btn',
    '.ldd-text-action-menu button:last-child',
    '.vocab-race-eat-btn',
    '.shooter-primary',
    '.ldd-cloud-primary',
    '.loto-pick-btn',
    '.loto-bingo-btn',
    '.loto-cell.marked',
    '.loto-timer-display:not(.warning):not(.danger)'
  ]) {
    assert.ok(matrix.includes(selector), 'Deep theme contrast missing selector: ' + selector);
  }
  for (const token of [
    '--ldd-game-action-bg:', '--ldd-game-action-ink:',
    '--ldd-success-action-bg:', '--ldd-success-action-ink:'
  ]) {
    assert.ok(matrix.includes(token), 'Missing per-skin interaction contrast token: ' + token);
  }
  for (const softState of [
    '.ldd-myvocab-filter.is-active',
    '.ldd-tab-home-btn.is-active',
    '.ldd-vocab-poor-filter.is-active',
    '.pod-stage-btn.active',
    '.wr-chip.active',
    '.ln2-type-tab.active',
    '.ctest-match-selected'
  ]) {
    assert.ok(matrix.includes(softState), 'Soft selected state should keep theme-aware dark ink: ' + softState);
  }
  assert.ok(matrix.includes('background: var(--ldd-color-accent-bg) !important;'));
  assert.ok(matrix.includes('color: var(--ldd-color-on-accent) !important;'));
  assert.ok(matrix.includes('color: var(--ldd-game-action-ink) !important;'));
  assert.ok(matrix.includes('color: var(--ldd-success-action-ink) !important;'));
});

test('Cyber Night and Galaxy Explorer are shop skins while owned inactive items remain usable', () => {
  assert.ok(shop.includes("'cyber-night':'Cyber Night'"),
    'Cyber Night must remain mapped to its Web Skin key');
  assert.ok(shop.includes("'galaxy-explorer':'Galaxy Explorer'"),
    'Galaxy Explorer must remain mapped to its Web Skin key');
  assert.ok(shop.includes("shop_catalog?select=*&order=sort_order.asc"),
    'Catalog must load active items plus RLS-authorized owned inactive items');
  assert.ok(!shop.includes('shop_catalog?select=*&is_active=eq.true'),
    'Client must be able to hydrate details of already-owned inactive items');
  assert.ok(shop.includes("state.category === 'inventory'"));
  assert.ok(shop.includes("state.owned.has(item.item_id)"));
  assert.ok(shop.includes("item.is_active === true"),
    'The shop must list active items for sale');
  assert.ok(shop.includes("function currentItem(itemId)"),
    'Owned inactive items must remain resolvable for equip/unequip');
  assert.ok(shop.includes("if (activeSkin && skinNames[activeSkin])"),
    'Existing owned/equipped themes must continue to apply');
});

test('diligence points shop provides live category-aware search', () => {
  assert.match(shop, /searchQuery: ''/);
  assert.match(shop, /id="ldd-shop-search"/);
  assert.match(shop, /data-shop-clear-search/);
  assert.ok(shop.includes('<div class="ldd-shop-search" role="search">'));
  assert.ok(shop.includes(".replace(/[\\u0300-\\u036f]/g, '')"));
  assert.match(shop, /state\.searchQuery = event\.target\.value \|\| ''/);
  assert.match(shop, /function normaliseShopSearchText\(value\)/);
  assert.match(shop, /const searchQuery = normaliseShopSearchText\(state\.searchQuery\)/);
  assert.match(shop, /item\.name, item\.description, item\.item_id, item\.category/);
  assert.match(shop, /const itemsBeforeSearch = items\.length/);
  assert.match(shop, /searchInput\.placeholder = 'Tìm trong '/);
  assert.match(shop, /itemsBeforeSearch\.toLocaleString\('vi-VN'\)/);
  assert.doesNotMatch(shop, /ldd-shop-sort|ldd-shop-count|ldd-shop-promise/);
  assert.ok(shop.includes('<div class="ldd-shop-background-settings">'));
  assert.ok(shop.includes('class="ldd-shop-background-opacity"'));
  assert.ok(shop.includes('class="ldd-shop-background-compat-note"'));
  assert.doesNotMatch(shopCss, /ldd-shop-promise|ldd-shop-sort/);
  assert.match(shopCss, /@media \(min-width:768px\)[\s\S]*?grid-template-areas:"note opacity"/);
  assert.match(shopCss, /grid-template-columns:minmax\(0,1\.25fr\) minmax\(280px,\.85fr\)/);
  assert.match(shop, /Không tìm thấy vật phẩm/);
  assert.match(shop, /state\.page = 1/);
  assert.match(shopCss, /#tab-cua-hang \.ldd-shop-search:focus-within/);
  assert.match(shopCss, /#tab-cua-hang \.ldd-shop-search\s*\{[^}]*border:0;/s);
  assert.doesNotMatch(shopCss, /#tab-cua-hang \.ldd-shop-search:focus-within\s*\{[^}]*border-color:/s);
  assert.match(shopCss, /#tab-cua-hang #ldd-shop-search/);
  assert.ok(shopCss.includes('#inside #tab-cua-hang #ldd-shop-search {'));
  assert.ok(shopCss.includes('border:1px solid var(--border-strong,var(--border))!important;'));
  assert.ok(shopCss.includes('#tab-cua-hang .ldd-shop-search-icon {' + String.fromCharCode(10) + '  position:absolute;'));
  assert.ok(shopCss.includes('#tab-cua-hang .ldd-shop-search-clear {' + String.fromCharCode(10) + '  position:absolute;'));
  const shopCssParams = loaderAssetParams('ldd-shop.css');
  assert.equal(shopCssParams.get('v'), '20261221-live-sky-background-guard1');
  assert.equal(shopCssParams.get('header-tabs'), 'solid1');
  assert.ok(shopCssParams.has('nameplate-transparent4'));
  const shopJsParams = loaderAssetParams('ldd-shop.js');
  assert.equal(shopJsParams.get('v'), '20261220-effects-equipment-toggle3');
});

test('Shop search typing stays responsive by deferring card rendering and caching catalog text', () => {
  const inputStart = shop.indexOf("tab.addEventListener('input'");
  const inputEnd = shop.indexOf("tab.addEventListener('change'", inputStart);
  const inputHandler = shop.slice(inputStart, inputEnd);
  assert.ok(inputStart >= 0 && inputEnd > inputStart);
  assert.match(inputHandler, /scheduleSearchRender\(\)/);
  assert.doesNotMatch(inputHandler, /render\(\)/);
  assert.match(shop, /function scheduleSearchRender\(\)/);
  assert.match(shop, /}, 110\)/);
  assert.match(shop, /function cancelScheduledSearchRender\(\)/);
  assert.match(shop, /const shopSearchTextCache = new WeakMap\(\)/);
  assert.match(shop, /function getShopSearchText\(item\)/);
  assert.match(shop, /items\.filter\(item => getShopSearchText\(item\)\.includes\(searchQuery\)\)/);
});

test('shop button text color is selected for the actual accent background', () => {
  assert.ok(shopCss.includes('color: var(--ldd-color-on-accent, #fff) !important;'));
  assert.ok(shopCss.includes('color: var(--ldd-color-text, var(--text)) !important;'));
  assert.ok(shopCss.includes('color: var(--ldd-color-text-secondary, var(--text-muted)) !important;'));
  assert.ok(shopCss.includes('color: var(--ldd-color-success-text, var(--success-dark)) !important;'));
  assert.ok(shopCss.includes('color: var(--ldd-color-link, var(--primary-dark)) !important;'));
  const shopCssParams = loaderAssetParams('ldd-shop.css');
  assert.equal(shopCssParams.get('v'), '20261221-live-sky-background-guard1');
  assert.equal(shopCssParams.get('header-tabs'), 'solid1');
  assert.ok(shopCssParams.has('nameplate-transparent4'));
  const shopJsParams = loaderAssetParams('ldd-shop.js');
  assert.equal(shopJsParams.get('v'), '20261220-effects-equipment-toggle3');
  assert.ok(index.includes('ldd-ui-upgrade.js?v='));
  assert.ok(shop.includes('data-shop-action="edit-avatar-url"'),
    'Shop admin must be able to open the URL editor for each animated avatar');
  assert.ok(shop.includes('/rest/v1/rpc/shop_admin_update_avatar_url'),
    'Avatar URL changes must be saved through the admin-only RPC');
  assert.ok(shop.includes('function normaliseAvatarAssetUrl(value)'),
    'Avatar URLs must be validated before saving');
  assert.ok(shopCss.includes('.ldd-shop-avatar-url-editor'),
    'Avatar URL editor must have its own responsive layout');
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

test('All major learning tabs receive a shared dashboard-style section surface', () => {
  assert.match(skins, /Shared section surfaces across learning tabs/);
  for (const selector of [
    '#inside > .main-tab-content:not(#tab-trang-chu) > .folder-grid',
    '#inside > .main-tab-content:not(#tab-trang-chu) > .grammar-header',
    '#inside > .main-tab-content:not(#tab-trang-chu) > #grammar-panels',
    '#inside > .main-tab-content:not(#tab-trang-chu) > #guide-display',
    '#inside > .main-tab-content:not(#tab-trang-chu) > .schedule-wrapper',
    '#inside > .main-tab-content:not(#tab-trang-chu) > .huongdan-panel',
    '#inside > .main-tab-content:not(#tab-trang-chu) > .ldd-ent-view',
    '#inside > .main-tab-content:not(#tab-trang-chu) > .roadmap-pager',
    '#inside > .main-tab-content:not(#tab-trang-chu) > .grade-panel',
    '#inside > .main-tab-content:not(#tab-trang-chu) > .wip-panel',
    '#inside > .main-tab-content:not(#tab-trang-chu) > [id$="-panel"]'
  ]) assert.ok(skins.includes(selector), 'Missing section selector: ' + selector);
  assert.match(skins, /border-radius:22px/);
  assert.match(skins, /var\(--surface,#fff\)/);
  assert.match(skins, /var\(--ldd-skin-shadow,0 10px 26px/);
  assert.match(skins, /@media \(max-width:760px\)/);
  assert.match(skins, /@media \(max-width:420px\)/);
  assertAssetRevision(fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8'), 'ldd-skin-universal.css');
});

test('semantic theme contract is loaded and the dynamic exam stylesheet is versioned', () => {
  const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
  const appGroup = loader.slice(loader.indexOf('"app": function'), loader.indexOf('"tu-vung": function'));
  const link = appGroup.indexOf('ldd-skin-universal.css?v=');
  assert.ok(link >= 0);
  assert.ok(loader.includes('ldd-grade7-book-tests.css?v=20261203-theme-contract1-dk1-flags1'));

});

test('roadmap theme contract reaches grade tabs, five-part switcher, icons and mobile rail', () => {
  const roadmapCss = fs.readFileSync(path.join(root, 'ldd-ui-roadmap-news.css'), 'utf8');
  const block = roadmapCss.slice(roadmapCss.lastIndexOf('LDD ROADMAP — FINAL THEME INTEGRATION'));
  for (const selector of [
    '.ldd-roadmap-page .grade-tabs',
    '.grade-tab-btn', '.thpt-grade-tab-btn',
    '.roadmap-switcher', '.roadmap-switcher-tabs',
    '.g6-switcher-tab', '.g7-switcher-tab', '.g8-switcher-tab', '.g9-switcher-tab',
    '.g10-switcher-tab', '.g11-switcher-tab', '.g12-switcher-tab',
    '.roadmap-nav-btn', ':focus-visible', '@media (max-width: 700px)'
  ]) {
    assert.ok(block.includes(selector), 'Roadmap theme coverage missing: ' + selector);
  }
  for (const token of [
    '--roadmap-nav-surface:', '--roadmap-nav-muted:', '--roadmap-nav-accent:',
    '--roadmap-nav-on-accent:', '--roadmap-nav-soft-ink:'
  ]) {
    assert.ok(block.includes(token), 'Roadmap semantic color role missing: ' + token);
  }
  assert.ok(block.includes('color: var(--roadmap-nav-on-accent) !important;'));
  assert.ok(block.includes(':is(span, small, strong, i, svg, em)'));
  const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
  assert.ok(loader.includes('ldd-ui-roadmap-news.css?v=20261204-roadmap-theme-deep1-dk1'));
});


test('Lucian UI pilot is loaded after skin tokens and remains visual-only', () => {
  const pilot = fs.readFileSync(path.join(root, 'ldd-lucian-ui-pilot.css'), 'utf8');
  const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
  const appGroup = loader.slice(loader.indexOf('"app": function'), loader.indexOf('"tu-vung": function'));
  const skinLink = appGroup.indexOf('ldd-skin-universal.css?v=');
  const pilotLink = appGroup.indexOf('ldd-lucian-ui-pilot.css?v=20261213-pilot1');

  assert.ok(skinLink >= 0 && pilotLink > skinLink,
    'Lucian pilot must be injected after the universal skin token layer');
  assert.ok(pilot.includes('Seokwoooo/lucian-uxui-prompt'));
  assert.ok(pilot.includes('var(--primary'));
  assert.ok(pilot.includes(':focus-visible'));
  assert.ok(pilot.includes('@media (hover: hover) and (pointer: fine)'));
  assert.ok(pilot.includes('@media (hover: none), (pointer: coarse)'));

  assert.doesNotMatch(pilot, /(^|[;{}]\s*)(?:display|position|width|height|margin|padding|grid|flex|transform)\s*:/m,
    'The pilot must not change layout geometry or move components');

  for (const skin of [
    'pink-dream', 'cyber-night', 'sky-paradise', 'nature-forest', 'galaxy-explorer'
  ]) {
    assert.ok(skins.includes('body[data-ldd-web-skin="' + skin + '"]'),
      'Pilot relies on an existing theme token set: ' + skin);
  }
});

test('Lucian full interaction system maps to LDD skins and is loaded after existing theme layers', () => {
  const system = fs.readFileSync(path.join(root, 'ldd-lucian-ui-system.css'), 'utf8');
  const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
  const appGroup = loader.slice(loader.indexOf('"app": function'), loader.indexOf('"tu-vung": function'));
  const skinLink = appGroup.indexOf('ldd-skin-universal.css?v=');
  const pilotLink = appGroup.indexOf('ldd-lucian-ui-pilot.css?v=20261213-pilot1');
  const systemLink = appGroup.indexOf('ldd-lucian-ui-system.css?v=20261224-kid-flash-search-wrapper-border1');

  assert.ok(skinLink >= 0 && pilotLink > skinLink && systemLink > pilotLink,
    'Lucian system must be injected after the existing theme and interaction layers');
  for (const token of [
    '--ux-page: var(--bg', '--ux-surface: var(--surface',
    '--ux-ink: var(--text', '--ux-accent: var(--primary',
    '--ldd-lucian-focus:', '--ldd-lucian-hover-shadow:'
  ]) assert.ok(system.includes(token), 'Missing LDD theme mapping: ' + token);
  for (const selector of [
    ':focus-visible', '#site-header .main-tab-dropdown-btn',
    '.ldd-home-action', '.ldd-shop-card', '.ldd-text-action-menu',
    '[aria-invalid="true"]', '.loading-skeleton',
    '@media (hover: none), (pointer: coarse)',
    '@media (prefers-reduced-motion: reduce)'
  ]) assert.ok(system.includes(selector), 'Lucian interaction coverage missing: ' + selector);
  assert.doesNotMatch(system, /(^|[;{}]\\s*)(?:display|position|width|height|margin|padding|grid|flex|transform|top|left|right|bottom|z-index)\\s*:/m,
    'Lucian system must not change component geometry or layout');
});


test('shop administrator can equip every catalog item without creating student ownership', () => {
  assert.ok(shop.includes('const admin = isShopAdmin();'));
  assert.ok(shop.includes("if (!item || (!admin && !state.owned.has(itemId))) return;"));
  assert.ok(shop.includes('Trang bị miễn phí'));
  assert.ok(adminEquipMigration.includes('drop constraint if exists student_shop_equipped_owned_item_fkey'));
  assert.ok(adminEquipMigration.includes('references public.shop_catalog(item_id)'));
  assert.ok(adminEquipMigration.includes("v_uid = 'b30200bf-9cb9-4d95-93c7-d710545946cd'::uuid"));
  assert.ok(adminEquipMigration.includes('or exists ('));
  assert.ok(adminEquipMigration.includes('public.student_shop_inventory'));
  assert.ok(adminEquipMigration.includes('delete from public.student_shop_equipped'));
  const equippedIndexMigration = fs.readFileSync(path.join(root, 'supabase/migrations/20261215100100_index_shop_equipped_catalog_item.sql'), 'utf8');
  assert.ok(equippedIndexMigration.includes('student_shop_equipped_item_catalog_idx'));
});
