const test = require('node:test');
const assertAssetRevision = require('./assert-asset-revision.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('companion items cost 200 points and use their own equipment slot', () => {
  const sql = read('supabase/migrations/20261218100000_companion_catalog.sql');
  for (const id of ['companion-cat', 'companion-frog', 'companion-wolf']) assert.match(sql, new RegExp("'" + id + "'"));
  assert.match(sql, /'companion','companion'[\s\S]*?\n\s+200,'epic'/);
  assert.match(sql, /student_shop_equipped_slot_key_check[\s\S]*'companion'::text/);
  assert.match(sql, /shop_unequip_item[\s\S]*'companion'/);
});

test('shop lists companions and applies the equipped one', () => {
  const shop = read('ldd-shop.js');
  assert.match(shop, /data-category="companion"/);
  assert.match(shop, /if \(!disabled\) \{[\s\S]*?const companionItem = visibleItem\('companion'\) \|\| preservedEquippedItem\('companion'\);[\s\S]*?applyCompanion\(companionItem\)/);
  assert.match(shop, /applyCompanion\(companionItem\)/);
  const html = read('index.html');
  const loader = read('ldd-ui-upgrade.js');
  const appGroup = loader.slice(loader.indexOf('"app": function'), loader.indexOf('"tu-vung": function'));
  assert.ok(appGroup.indexOf('ldd-companions.js') > 0 && appGroup.indexOf('ldd-companions.js') < appGroup.indexOf('ldd-shop.js'));
});

test('every companion reuses the owl class vocabulary so progress and friend effects keep working', () => {
  const src = read('ldd-companions.js');
  for (const cls of ['ldd-owl-body', 'ldd-owl-eye-opening', 'ldd-owl-eye-aperture', 'ldd-owl-pupils', 'ldd-owl-happy', 'ldd-owl-wing', 'ldd-owl-book', 'ldd-owl-pencil', 'ldd-owl-stars', 'ldd-owl-check']) {
    assert.ok(src.includes(cls), cls);
  }
  const friend = read('ldd-owl-friend.js');
  for (const action of ['tail', 'ears', 'puff', 'leap', 'howl']) assert.match(friend, new RegExp(action + ': function'));
});


test('daily task card uses its inline progress message instead of a floating owl speech bubble', () => {
  const friend = read('ldd-owl-friend.js');
  const start = friend.indexOf('function say(owl, text)');
  const end = friend.indexOf('\n    function move(', start);
  assert.ok(start >= 0 && end > start, 'speech bubble function is present');
  const say = friend.slice(start, end);
  assert.match(say, /owl\.closest\('\.ldd-study-next-with-companion'\)/);
  assert.match(say, /hideBubble\(\);\s*return;/);
  const today = read('ldd-ui-today.js');
  assert.match(today, /className = 'ldd-study-next ldd-study-next-with-companion'/);
  assert.match(today, /class="ldd-companion-message"/);
  assertAssetRevision(read('ldd-ui-upgrade.js'), 'ldd-owl-friend.js');
});
