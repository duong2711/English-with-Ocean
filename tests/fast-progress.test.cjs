const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.resolve(__dirname, '../ldd-fast-progress.js'), 'utf8');

test('podcast completion derives a saved stage-one count from unique blank cells', () => {
  assert.match(source, /function podcastSavedCount\(podcastId\)/);
  assert.match(source, /const savedCells = new Set\(\)/);
  assert.match(source, /String\(row\.podcast_id\) !== id/);
  assert.match(source, /Number\(row\.stage == null \? 1 : row\.stage\) !== 1/);
  assert.match(source, /savedCells\.add\(segmentIndex \+ ':' \+ blankIndex\)/);
  assert.match(source, /podcastSavedCount\(id\) >= expected/);
});
