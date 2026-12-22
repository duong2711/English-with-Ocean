'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const loto = read('scriptphonetics.js');
const shooter = read('ldd-vocab-shooter.js');
const cloud = read('ldd-word-cloud-game.js');
const race = read('ldd-vocab-race-v5.js');
const migration = read('ldd_games_solo_abandon_20261219.sql');
const loader = read('ldd-ui-upgrade.js');
const raceLoader = read('ldd-vocab-race.js');
const index = read('index.html');

test('all four games route solo exits to their dedicated abandon RPC', () => {
  assert.match(loto, /\['loto_abandon_solo',\s*\{\s*p_user_id:\s*currentUserId\s*\}\]/);
  assert.match(shooter, /rpc\('ldd_shooter_abandon_solo'/);
  assert.match(cloud, /rpc\('ldd_shooter_abandon_solo'/);
  assert.match(race, /rpc\('vocab_race_abandon_solo'/);
});

test('solo exit controls clear local room state so the next open shows setup', () => {
  assert.match(shooter, /else if\(isSoloPlaying\(\)\)[\s\S]*?newGame\(\)/);
  assert.match(cloud, /else if\(isSoloPlaying\(\)\)[\s\S]*?resetRoom\(\)/);
  assert.match(race, /if \(isSoloPlaying\(\)\)[\s\S]*?leaveLocalRoom\(\)/);
  assert.match(loto, /isLotoSoloPlaying[\s\S]*?loto_abandon_solo/);
});

test('database deletion is restricted to the caller own active solo room', () => {
  assert.match(migration, /v_room\.capacity <> 1/);
  assert.match(migration, /v_room\.host_user_id IS DISTINCT FROM v_uid/);
  assert.match(migration, /v_players <> 1 OR v_mine <> 1/);
  assert.match(migration, /coalesce\(v_room\.questions -> 0 ->> 'play_mode', ''\) <> 'solo'/);
  assert.match(migration, /DELETE FROM public\.ldd_shooter_rooms WHERE id = p_room/);
  assert.match(migration, /DELETE FROM public\.vocab_race_rooms WHERE id = p_room/);
});

test('shared Loto is reset only when one real account is participating', () => {
  assert.match(migration, /IF v_humans <> 1 THEN[\s\S]*?RETURN v_row;/);
  assert.match(migration, /DELETE FROM public\.game_presence WHERE game_type = 'loto' AND room_key = '1'/);
  assert.match(migration, /status = 'lobby'[\s\S]*?winner = NULL, win_reason = NULL/);
});

test('the abandoned sessions also clear stale race presence and use refreshed script URLs', () => {
  assert.match(migration, /DELETE FROM public\.game_presence WHERE game_type = 'race' AND room_key = p_room::text/);
  assert.ok(loader.includes('ldd-word-cloud-game.js?v=20261220-back-label2'));
  assert.ok(loader.includes('ldd-vocab-shooter.js?v=20261219-solo-abandon1'));
  assert.ok(loader.includes('ldd-vocab-race.js?v=20261219-solo-abandon1'));
  assert.ok(raceLoader.includes('ldd-vocab-race-v5.js?v=20261220-inner-shell1'));
  assert.ok(index.includes('scriptphonetics.js?v=20261221-word-lookup-close-gate-fit4-exit1-optional1-dropdown1-cards1&solo-abandon=20261219-v2'));
});

test('mobile parent tab menu stays open when opening it scrolls the tab bar', () => {
  const main = fs.readFileSync(path.resolve(__dirname, '../scriptphonetics.js'), 'utf8');
  assert.ok(main.includes('lastParentTriggerAt = Date.now();'));
  assert.ok(/headerTabsNav\.addEventListener\('scroll', \(\) => \{\s*if \(Date\.now\(\) - lastParentTriggerAt < 700\)/.test(main),
    'a scroll caused by revealing the parent tab must reposition, not close, the dropdown');
});

test('each IPA tab panel contains only its own ipa-section', () => {
  const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
  for (const [id, count] of [['monophthongs', 12], ['diphthongs', 8], ['consonants', 24]]) {
    const start = html.indexOf(`<div class="ipa-tab-content`);
    assert.ok(start >= 0);
    const at = html.indexOf(`id="${id}"`, start);
    const open = html.lastIndexOf('<div', at);
    const sectionAt = html.indexOf(`<div class="ipa-section" id="${id}-section"`, at);
    assert.ok(/^<div class="ipa-tab-content[^"]*" id="[a-z]+" data-title="[^"]+">\s*$/.test(html.slice(open, sectionAt)),
      `${id}: nothing but the section may precede it inside the panel`);
    const next = html.indexOf('<div class="ipa-tab-content', sectionAt);
    const block = html.slice(sectionAt, next > 0 ? next : sectionAt + 40000);
    assert.equal((block.match(/class="ipa-symbol"/g) || []).length, count);
  }
});

test('inactive IPA panels do not stretch the active panel height on mobile', () => {
  const css = fs.readFileSync(path.resolve(__dirname, '../stylephonetics.css'), 'utf8');
  assert.ok(/\.ipa-tabs-container \{[^}]*align-items: flex-start/.test(css));
  assert.ok(/\.ipa-tab-content:not\(\.active\) \{[^}]*height: 0/.test(css));
  assert.ok(/\.ipa-tab-content:not\(\.active\) \{ height: auto;/.test(css), 'desktop keeps every panel visible');
});

test('panel headers stick under the fixed navigation with an opaque background (not in games)', () => {
  const css = fs.readFileSync(path.resolve(__dirname, '../ldd-ui-vocab-grammar.css'), 'utf8');
  const m = css.match(/body\.ldd-ui-v2 \.grammar-panel-header:not\(([^)]*)\) \{([^}]*)\}/);
  assert.ok(m, 'sticky panel header rule exists');
  assert.ok(m[1].includes('#loto-panel') && m[1].includes('#vocab-race-panel'), 'game panels are excluded');
  assert.ok(/position: sticky;/.test(m[2]) && /top: var\(--total-top/.test(m[2]) && /background: var\(--surface/.test(m[2]));
});

test('loto panel top corners are square only while its sticky header is pinned', () => {
  const css = fs.readFileSync(path.resolve(__dirname, '../ldd-game-fit.css'), 'utf8');

  assert.ok(css.includes(
    'html.ldd-game-live #tab-giai-tri #loto-panel {\n border-top-left-radius:0!important;\n border-top-right-radius:0!important;'
  ));
  assert.ok(css.includes(
    '@media (max-width:900px),(max-height:820px) {\n html.ldd-game-setup #tab-giai-tri #loto-panel {\n  border-top-left-radius:0!important;\n  border-top-right-radius:0!important;'
  ));
  assert.ok(css.includes('#tab-giai-tri #loto-panel.is-loto-playing{'));
  assert.ok(css.includes('overflow:hidden;overscroll-behavior:contain;'));
});

test('sticky panel headers bleed to the card edges and corners', () => {
  const css = fs.readFileSync(path.resolve(__dirname, '../ldd-ui-vocab-grammar.css'), 'utf8');
  assert.ok(css.includes('--ldd-card-pad: clamp(15px, 2vw, 22px);'));
  assert.ok(/margin: calc\(-1 \* var\(--ldd-card-pad\)\) calc\(-1 \* var\(--ldd-card-pad\)\) 16px;/.test(css));
  assert.ok(/border-radius: calc\(var\(--ldd-card-radius\) - 1px\) calc\(var\(--ldd-card-radius\) - 1px\) 0 0;/.test(css));
});

test('my-vocabulary cards have a compact mobile layout with collapsible usage/context', () => {
  const css = fs.readFileSync(path.resolve(__dirname, '../ldd-ui-vocab-grammar.css'), 'utf8');
  const main = fs.readFileSync(path.resolve(__dirname, '../scriptphonetics.js'), 'utf8');
  assert.ok(main.includes('class="myvocab-more-btn" aria-expanded="false">Chi tiết ▾</button>'));
  assert.ok(main.includes("e.target.closest('.myvocab-more-btn')"));
  assert.ok(/\.myvocab-item:not\(\.is-open\) \.myvocab-usage,[\s\S]*\.ldd-vocab-sense-usage,[\s\S]*\{ display: none; \}/.test(css));
  assert.ok(/\.myvocab-more-btn \{ display: none; \}/.test(css), 'toggle only appears on mobile');
});

test('sticky panel header drops its rounded corners once stuck to the navigation', () => {
  const css = fs.readFileSync(path.resolve(__dirname, '../ldd-ui-vocab-grammar.css'), 'utf8');
  const js = fs.readFileSync(path.resolve(__dirname, '../ldd-ui-vocab-grammar.js'), 'utf8');
  assert.ok(/\.grammar-panel-header\.is-stuck \{\s*border-radius: 0 !important;/.test(css));
  assert.ok(js.includes("h.classList.toggle('is-stuck', stuck)"));
});

test('my-vocabulary filter bar sticks under the panel header and squares off when stuck', () => {
  const css = fs.readFileSync(path.resolve(__dirname, '../ldd-ui-vocab-grammar.css'), 'utf8');
  const js = fs.readFileSync(path.resolve(__dirname, '../ldd-ui-vocab-grammar.js'), 'utf8');
  assert.ok(/#myvocab-panel > \.ldd-myvocab-filters \{\s*position: sticky;\s*top: calc\(var\(--total-top, 0px\) \+ var\(--ldd-ph-h, 0px\)\);/.test(css));
  assert.ok(/\.ldd-myvocab-filters\.is-stuck \{\s*border-radius: 0;/.test(css));
  assert.ok(js.includes("f.style.setProperty('--ldd-ph-h'"));
});
