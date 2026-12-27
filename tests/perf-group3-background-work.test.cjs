const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

test('live sky sleeps without visible cards and keeps its 75 ms cadence when visible', () => {
  const source = read('ldd-live-sky.js');
  assert.match(source, /timestamp - previousFrame >= 75/, 'visible cadence unchanged');
  assert.match(source, /CANVAS_WIDTH = 2200/);
  assert.match(source, /CANVAS_HEIGHT = 1000/);
  assert.match(source, /if \(document\.hidden \|\| !loopHasWork\(\)\) return;/, 'loop stops instead of rescheduling');
  assert.match(source, /function wakeLoop\(\)/);
  assert.match(source, /new IntersectionObserver\(onCardVisibility/);
  assert.match(source, /if \(!document\.hidden\) scanCards\(\)/, 'background timer does not scan a hidden tab');
  // Every path that can create visible work must wake the loop.
  for (const marker of ['openEditor(card)', 'function ensureCard(card)'])
    assert.ok(source.includes(marker), marker);
  assert.ok((source.match(/wakeLoop\(\)/g) || []).length >= 5);
});

test('companion gaze only measures layout for art that has pupils to move', () => {
  const source = read('ldd-owl-friend.js');
  assert.match(source, /var pupils = owl\.querySelectorAll\('\.ldd-owl-pupils'\);\s*\n\s*if \(!pupils\.length \|\| !visible\(owl\)\) return;/);
});
