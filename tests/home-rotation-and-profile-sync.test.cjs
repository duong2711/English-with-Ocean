const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const today = fs.readFileSync(path.join(root, 'ldd-ui-today.js'), 'utf8');
const todayCss = fs.readFileSync(path.join(root, 'ldd-ui-today.css'), 'utf8');
const mascot = fs.readFileSync(path.join(root, 'ldd-mascot-oci.js'), 'utf8');
const profile = fs.readFileSync(path.join(root, 'scriptphonetics.js'), 'utf8');
const homeLoader = fs.readFileSync(path.join(root, 'ldd-ui-home-phonetics.js'), 'utf8');
const upgradeLoader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('Home discovery keeps rotating while visible, ignores passive hover and respects reduced-motion without stopping', () => {
  assert.match(today, /homeDiscoveryKinds = \['video', 'comic', 'game'\]/);
  assert.match(today, /homeTab\.classList\.contains\('active'\)/);
  assert.match(today, /target\.getClientRects\(\)\.length/);
  assert.match(today, /keyboardInteractionPaused = target\.contains\(document\.activeElement\)/);
  assert.doesNotMatch(today, /section\.matches\(':hover'\)/);
  assert.match(today, /paintHomeDiscovery\(target, !reducedMotion\)/);
  assert.match(today, /}, 5500\)/);
});

test('The home recommendation carousel still rotates News, Podcast and IPA every 30 seconds', () => {
  assert.match(mascot, /const types\s*=\s*\['news',\s*'podcast',\s*'ipa'\]/);
  assert.match(mascot, /}, 30000\)/);
  assert.match(mascot, /if \(document\.hidden \|\| !nodes \|\| !nodes\.preview\) return false/);
  assert.match(mascot, /nodes\.preview\.matches && nodes\.preview\.matches\(':hover'\)/);
  assert.match(mascot, /nodes\.preview\.contains\(document\.activeElement\)/);
});

test('Owl blinking uses an unconditional final animation rule without losing progress-based eye aperture', () => {
  assert.match(todayCss, /--ldd-owl-eye-radius/);
  assert.match(todayCss, /@keyframes lddOwlBlink\s*\{[\s\S]*?7\.5%\s*\{transform:scaleY\(\.04\)\}/s);
  assert.match(todayCss, /#tab-trang-chu \.ldd-study-companion \.ldd-owl-eye-opening\s*\{[^}]*animation: lddOwlBlink 7s ease-in-out infinite !important/s);
});

test('Renaming the profile mirrors the name to diligence_scores and refreshes both leaderboard views', () => {
  assert.match(profile, /sb\.auth\.updateUser\(\{ data: \{ display_name: newName \} \}\)/);
  assert.match(profile, /\.from\('diligence_scores'\)[\s\S]*?\.update\(\{ display_name: newName, updated_at:/);
  assert.match(profile, /\.eq\('user_id', currentUserId\)[\s\S]*?\.select\('user_id'\)/);
  assert.match(profile, /renderDiligenceLeaderboard\(boardEl\)/);
  assert.match(profile, /new CustomEvent\('ldd:today-refresh'\)/);
  assert.match(profile, /ensureDiligenceLeaderboardRealtime\(\)/);
  assert.match(profile, /stopDiligenceLeaderboardRealtime\(\)/);
  assert.match(profile, /sb\s*\.channel\('ldd-diligence-leaderboard-' \+ currentUserId\)/);
  assert.match(profile, /\.on\('postgres_changes', \{[\s\S]*?table: 'diligence_scores'/);
  assert.match(html, /scriptphonetics\.js\?v=20261205-diligence-realtime1/);
  assert.match(today, /addEventListener\('ldd:today-refresh'/);
});

test('Khám phá giải trí keeps a balanced thumbnail-to-copy gap at desktop and mobile sizes', () => {
  assert.match(todayCss, /#tab-trang-chu \.ldd-home-discovery-card,[\s\S]*?column-gap: 10px !important/);
  assert.match(todayCss, /@media \(max-width: 670px\)[\s\S]*?\.ldd-home-discovery-card,[\s\S]*?column-gap: 8px !important/);
  assert.match(todayCss, /@container ldd-today \(max-width: 360px\)[\s\S]*?\.ldd-home-discovery-card,[\s\S]*?column-gap: 7px !important/);
  assert.doesNotMatch(todayCss, /column-gap: 4px !important/);
});

test('Updated Home carousel assets are cache-busted through the loader chain', () => {
  assert.match(homeLoader, /ldd-ui-today\.css\?v=20261205-owl-blink-fix1/);
  assert.match(homeLoader, /ldd-ui-today\.js\?v=20261205-home-autoslide-fix1/);
  assert.match(upgradeLoader, /ldd-ui-home-phonetics\.js\?v=20261205-home-rotation-fix2/);
  assert.match(html, /ldd-ui-upgrade\.js\?v=20261206-fullscreen-panel-reference-fix2/);
});
