const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const fast = read('ldd-fast-progress.js');
const today = read('ldd-ui-today.js');

test('Podcast completion is saved to and loaded from one persistent Supabase table', () => {
  assert.match(fast, /podcast_stage1_completions/);
  assert.match(fast, /podcast_fill_progress/);
  assert.match(fast, /savedKeys\.size\s*<\s*expected/);
  assert.match(fast, /on_conflict=user_id,podcast_id/);
  assert.match(today, /podcast_stage1_completions/);
  assert.match(today, /podcastCompletions/);
});

test('Podcast status does not use device-local completion flags', () => {
  assert.doesNotMatch(fast, /ldd_podcast_stage1_done::|ldd_podcast_today_done::/);
  assert.doesNotMatch(today, /ldd_podcast_stage1_done::|ldd_podcast_today_done::/);
});

test('Existing Stage 2 progress remains valid proof of Stage 1 completion', () => {
  assert.match(fast, /Number\(row\.stage\)\s*===\s*2/);
  assert.match(today, /Number\(row\.stage\)\s*!==\s*2/);
});


test('Podcast completion ratio parser uses a valid numeric regular expression', () => {
  const line = fast.split('\n').find(value => value.includes('.match(') && value.includes('Giai đoạn 1'));
  assert.ok(line);
  assert.match(line, /\.match\(\/\(\d\+\)/);
});
