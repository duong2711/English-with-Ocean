const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('no stylesheet uses body:has(), which re-scans the whole DOM on every mutation', () => {
  for (const file of fs.readdirSync(path.join(__dirname, '..')).filter(name => name.endsWith('.css'))) {
    assert.doesNotMatch(read(file).replace(/\/\*[\s\S]*?\*\//g, ''), /(^|[\s,{}])(html|body)(\.[\w-]+|\[[^\]]*\])*:has\(/m, file);
  }
  const flags = read('ldd-style-flags.js');
  for (const name of ['ldd-game-live', 'ldd-game-setup', 'ldd-ent-modal-open', 'ldd-exam-lookup-off']) assert.ok(flags.includes(name), name);
  assert.match(read('index.html'), /ldd-style-flags\.js/);
});

test('profile leaderboard shows avatar decorations for all ten rows', () => {
  const shop = read('ldd-shop.js');
  assert.match(shop, /rows\.slice\(0, 10\)/);
  assert.match(shop, /rows\.slice\(0, 5\)/);
  assert.match(read('ldd-shop.css'), /#profile-modal \.leaderboard-row > \.ldd-shop-avatar-decoration-host/);
});
