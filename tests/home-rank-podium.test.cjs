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
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('homepage leaderboard renders all Top 5 learners as consecutive rows in rank order', () => {
  assert.match(today, /function makeRankEntry\(row, rank, me\)/);
  assert.match(today, /rankRows\.forEach\(function \(row, index\)\s*\{\s*list\.appendChild\(makeRankEntry\(row, index \+ 1, me\)\)/);
  assert.match(today, /className = 'ldd-home-rank-list'/);
  assert.match(today, /ldd-home-rank-row ldd-home-rank-list-row/);
  assert.doesNotMatch(today, /ldd-home-rank-podium/);
  assert.doesNotMatch(today, /rankRows\.slice\(3\)/);
});

test('the homepage leaderboard remains Top 5 and equipped account frames target each complete leaderboard row', () => {
  assert.match(today, /rows\.slice\(0, 5\)/);
  assert.match(today, /limit: '5'/);
  assert.match(today, /host\._lddRankRows = rankRows/);
  assert.match(today, /applyLeaderboardCosmetics\(host, host\._lddRankRows\)/);
  assert.match(shop, /rows\.slice\(0, 5\)/);
  assert.doesNotMatch(shop, /score\.classList\.add\(frameClass\)/);
  assert.match(shop, /row\.classList\.add\(frameClass\)/);
  assert.doesNotMatch(shop, /avatar\.classList\.add\(frameClass\)/);
  assert.doesNotMatch(shop, /ldd-home-rank-podium-place/);
  assert.doesNotMatch(today, /applyLeaderboardNameBackdrop/);
});

test('flat rows are responsive, theme-safe and refreshed through both cache-busted loaders', () => {
  assert.match(timersCss, /\.ldd-home-rank-list\s*\{[^}]*display:\s*grid/);
  assert.match(timersCss, /\.ldd-home-rank-list-row\s*\{[^}]*min-height:\s*43px/);
  assert.match(timersCss, /data-rank="1"[\s\S]*?data-rank="2"[\s\S]*?data-rank="3"/);
  assert.match(timersCss, /body\.ldd-blue-app-theme-active #tab-trang-chu \.ldd-home-leaderboard/);
  assert.doesNotMatch(timersCss, /ldd-home-rank-podium/);
  assert.match(upgradeLoader, /ldd-ui-timers\.css\?v=20261215-leaderboard-row-frame1/);
  assert.match(homeLoader, /ldd-ui-today\.js\?v=20261215-leaderboard-list1/);
  assert.match(upgradeLoader, /ldd-ui-home-phonetics\.js\?v=20261215-leaderboard-list1/);
  assert.ok(index.includes('ldd-ui-upgrade.js?v=20261216-overlay-top-layer-priority1'));
});

test('Equipped account frames surround full leaderboard rows, including the current user row', () => {
  assert.match(timersCss, /\.ldd-home-rank-row\.ldd-home-rank-list-row\.ldd-shop-board-frame-aurora/);
  assert.match(timersCss, /\.ldd-home-rank-row\.ldd-home-rank-list-row\.ldd-shop-board-frame-neon-wave/);
  assert.match(timersCss, /\.ldd-home-rank-row\.ldd-home-rank-list-row\.ldd-shop-board-frame-golden-laurel/);
  assert.match(timersCss, /\.ldd-home-rank-row\.ldd-home-rank-list-row\.ldd-shop-board-frame-rainbow-spark/);
  assert.doesNotMatch(timersCss, /\.ldd-home-rank-avatar\.ldd-shop-board-frame-/);
  assert.doesNotMatch(timersCss, /\.ldd-home-rank-score\s*\{[^}]*background:/);
  assert.doesNotMatch(today, /ldd-home-rank-podium-backdrop|ldd-home-rank-podium-medal/);
});
