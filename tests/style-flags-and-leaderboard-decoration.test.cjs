const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('no stylesheet uses body:has(), which re-scans the whole DOM on every mutation', () => {
  for (const file of fs.readdirSync(path.join(__dirname, '..')).filter(name => name.endsWith('.css'))) {
    assert.doesNotMatch(read(file).replace(/\/\*[\s\S]*?\*\//g, ''), /(^|[\s,{}])(html|body)(\.[\w-]+|\[[^\]]*\])*:has\(/m, file);
  }
});

test('non-game dialogs and exam screens retain their visibility flags', () => {
  const flags = read('ldd-style-flags.js');
  assert.match(flags, /ldd-ent-modal-open/);
  assert.match(flags, /ldd-exam-lookup-off/);
  assert.doesNotMatch(flags, /GAME_LIVE|GAME_SETUP|ldd-game-/);
});

test('profile leaderboard shows avatar decorations for all ten rows', () => {
  const shop = read('ldd-shop.js');
  assert.match(shop, /rows\.slice\(0, 10\)/);
  assert.match(shop, /rows\.slice\(0, 5\)/);
  assert.match(read('ldd-shop.css'), /#profile-modal \.leaderboard-row > \.ldd-shop-avatar-decoration-host/);
});

test('login form keeps readable text: Google button always dark-on-white, light skins use dark helper text', () => {
  const css = read('ldd-contrast-fixes.css');
  assert.match(css, /#google-login-btn:not\(#_\):not\(#__\) span/);
  assert.match(css, /#4b5565/);
  assert.match(read('index.html'), /ldd-contrast-fixes\.css\?v=20261219-account-contrast1/);
});
