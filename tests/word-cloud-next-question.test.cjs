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
  assert.ok(game.includes("advanceRound(true)"));
  assert.ok(game.includes("function advanceRound(force)"));
  assert.ok(game.includes("if(next<30)renderPlaying()"));
});

test('completed word cloud questions auto-advance after five seconds but can advance immediately', () => {
  assert.match(game, /const ROUND_REVEAL_MS=5000/);
  assert.match(game, /revealTimer=setTimeout\(advanceRound,ROUND_REVEAL_MS\)/);
  assert.match(game, /setText\(note,seconds>0\?'Tự động chuyển sau '/);
  assert.match(styles, /\.ldd-cloud-next\{display:block/);
});

test('the game starts immediately without a client-side preparation countdown', () => {
  assert.match(sql, /started_at=clock_timestamp\(\)/);
  assert.doesNotMatch(sql, /started_at=clock_timestamp\(\)\+interval/);
  assert.doesNotMatch(game, /Chuẩn bị/);
  assert.doesNotMatch(game, /Date\.now\(\)<Date\.parse\(room\.started_at/);
});

test('word cloud assets are cache-busted through the current page loader', () => {
  assert.match(index, /ldd-ui-upgrade\.js\?v=20261220-about-gallery-lightbox1/);
  assert.ok(loader.includes("ldd-word-cloud-game.js?v=20261220-back-label2"));
  assert.match(game, /room&&room\.status==='playing'\?'🚪 Thoát':'← Quay lại'/);
  assert.match(game, /id="ldd-cloud-back" class="ldd-cloud-secondary">← Quay lại/);
  assert.match(loader, /ldd-word-cloud\.css\?v=20261219-exit-row-retry/);
});

test('the updated game JavaScript remains syntactically valid', () => {
  assert.doesNotThrow(() => new Function(game));
});
