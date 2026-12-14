const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const game = fs.readFileSync(path.join(root, 'ldd-word-cloud-game.js'), 'utf8');
const styles = fs.readFileSync(path.join(root, 'ldd-word-cloud.css'), 'utf8');
const sql = fs.readFileSync(path.join(root, 'ldd_games_solo_cloud_five_two_misses.sql'), 'utf8');
const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('word cloud rounds expose a manual next-question control', () => {
  assert.match(game, /id="ldd-cloud-next"[^>]*>➡ Câu tiếp theo/);
  assert.match(game, /\$\('ldd-cloud-next'\)\.addEventListener\('click',advanceRound\)/);
  assert.match(game, /function advanceRound\(\)/);
});

test('completed word cloud questions auto-advance after five seconds but can advance immediately', () => {
  assert.match(game, /const ROUND_REVEAL_MS=5000/);
  assert.match(game, /revealTimer=setTimeout\(advanceRound,ROUND_REVEAL_MS\)/);
  assert.match(game, /note\.textContent=seconds>0\?'Tự động chuyển sau '/);
  assert.match(styles, /\.ldd-cloud-next\{display:block/);
});

test('the game starts with a six-second preparation countdown from the server timestamp', () => {
  assert.match(sql, /started_at=clock_timestamp\(\)\+interval '6 seconds'/);
  assert.match(game, /const start=Date\.parse\(room\.started_at\|\|0\)/);
  assert.match(game, /'Chuẩn bị '\+Math\.ceil\(\(start-Date\.now\(\)\)\/1000\)/);
});

test('word cloud assets are cache-busted through the current page loader', () => {
  assert.match(index, /ldd-ui-upgrade\.js\?v=20261214-word-cloud-next1-dk1/);
  assert.match(loader, /ldd-word-cloud-game\.js\?v=20261214-next-question1/);
  assert.match(loader, /ldd-word-cloud\.css\?v=20261214-next-question1/);
});

test('the updated game JavaScript remains syntactically valid', () => {
  assert.doesNotThrow(() => new Function(game));
});
