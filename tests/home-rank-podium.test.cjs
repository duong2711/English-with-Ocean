const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const today = fs.readFileSync(path.join(root, 'ldd-ui-today.js'), 'utf8');
const timersCss = fs.readFileSync(path.join(root, 'ldd-ui-timers.css'), 'utf8');
const shop = fs.readFileSync(path.join(root, 'ldd-shop.js'), 'utf8');
const upgradeLoader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
const homeLoader = fs.readFileSync(path.join(root, 'ldd-ui-home-phonetics.js'), 'utf8');

test('homepage leaderboard uses a centered first-place podium with second and third on either side', () => {
  assert.match(today, /function makeRankEntry\(row, rank, me, podiumEntry\)/);
  assert.match(today, /\{ row: rankRows\[1\], rank: 2 \}[\s\S]*?\{ row: rankRows\[0\], rank: 1 \}[\s\S]*?\{ row: rankRows\[2\], rank: 3 \}/);
  assert.match(today, /rankRows\.slice\(3\)/);
  assert.match(today, /ldd-home-rank-podium-place rank-/);
  assert.match(today, /ldd-home-rank-list-row/);
});

test('the homepage leaderboard is Top 5 and equipped account frames target only Top 3 avatar rings', () => {
  assert.match(today, /rows\.slice\(0, 5\)/);
  assert.match(today, /limit: '5'/);
  assert.match(today, /host\._lddRankRows = rankRows/);
  assert.match(today, /applyLeaderboardCosmetics\(host, host\._lddRankRows\)/);
  assert.match(shop, /rows\.slice\(0, 5\)/);
  assert.doesNotMatch(shop, /score\.classList\.add\(frameClass\)/);
  assert.match(shop, /avatar\.classList\.add\(frameClass\)/);
  assert.doesNotMatch(today, /applyLeaderboardNameBackdrop/);
});

test('podium styling is responsive, theme-safe, and cache-busted through both loaders', () => {
  assert.match(timersCss, /\.ldd-home-rank-podium-place\.rank-1/);
  assert.match(timersCss, /\.ldd-home-rank-podium-place\.rank-2/);
  assert.match(timersCss, /\.ldd-home-rank-podium-place\.rank-3/);
  assert.match(timersCss, /@media \(max-width: 520px\)[\s\S]*?\.ldd-home-rank-podium/);
  assert.match(timersCss, /body\.ldd-blue-app-theme-active #tab-trang-chu \.ldd-home-leaderboard/);
  assert.match(upgradeLoader, /ldd-ui-timers\.css\?v=20261215-top5-account-frame4/);
  assert.match(homeLoader, /ldd-ui-today\.js\?v=20261215-top5-account-frame4/);
});

test('podium restores small original medals and uses each ranked learner avatar as a blurred background', () => {
  assert.doesNotMatch(today, /ldd-home-rank-podium-base/);
  assert.match(today, /medal\.textContent = \['🥇', '🥈', '🥉'\]/);
  assert.match(today, /ldd-home-rank-podium-backdrop/);
  assert.match(today, /Promise\.resolve\(shop\.applyLeaderboardLooks/);
  assert.doesNotMatch(today, /ldd-home-rank-podium-medal-shield/);
  assert.match(timersCss, /\.ldd-home-rank-podium-medal\s*\{[\s\S]*?min-height:\s*27px/);
  assert.match(timersCss, /\.ldd-home-rank-podium-backdrop img\s*\{[\s\S]*?object-fit:\s*cover/);
  assert.match(timersCss, /\.ldd-home-rank-podium-backdrop img\s*\{[\s\S]*?filter:\s*blur\(/);
  assert.match(timersCss, /rank-1 \.ldd-home-rank-avatar\s*\{[\s\S]*?width: 92px/);
  assert.match(timersCss, /rank-2 \.ldd-home-rank-avatar\s*\{[\s\S]*?width: 82px/);
  assert.match(timersCss, /rank-3 \.ldd-home-rank-avatar\s*\{[\s\S]*?width: 78px/);
  assert.match(timersCss, /\.ldd-home-rank-avatar\.ldd-shop-board-frame-aurora/);
  assert.doesNotMatch(timersCss, /\.ldd-home-rank-score\.ldd-shop-board-frame-/);
});

 
test('the outer Top 3 podium wrapper has no background or border', () => {
  assert.match(timersCss, /#tab-trang-chu \.ldd-home-rank-podium\s*\{[^}]*background:\s*none !important;[^}]*border:\s*0 !important;/);
});
