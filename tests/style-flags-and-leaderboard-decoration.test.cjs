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
  assert.match(flags, /#shooter-panel\.is-shooter-fullscreen-fallback/);
  assert.match(flags, /GAME_SETUP_PANELS\.some/);
  assert.match(flags, /getBoundingClientRect\(\)/);
  assert.match(flags, /--ldd-game-header-offset/);
  const gameFit = read('ldd-game-fit.css');
  for (const state of ['ldd-game-live', 'ldd-game-setup']) {
    assert.match(gameFit, new RegExp('html\\.' + state + ' #inside'));
  }
  assert.match(gameFit, /top:var\(--ldd-game-header-offset,86px\)!important/);
  assert.match(gameFit, /bottom:0!important;[\s\S]*height:auto!important/);
  assert.match(gameFit, /#tab-giai-tri #loto-panel\.is-loto-playing/);
  assert.match(gameFit, /Non-native gameplay overlays use the same measured header offset at every size/);
  const finalAlignment = gameFit.slice(gameFit.indexOf('FINAL GAME VIEWPORT ALIGNMENT'));
  assert.equal(finalAlignment.slice(0, finalAlignment.indexOf('/* Running games')).includes('[style*='), false);

  assert.match(read('index.html'), /ldd-style-flags\.js/);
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
