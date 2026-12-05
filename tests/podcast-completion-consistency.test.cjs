const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const fast = read('ldd-fast-progress.js');
const today = read('ldd-ui-today.js');
const core = read('scriptphonetics.js');

test('Podcast completion is saved to and loaded from one persistent Supabase table', () => {
  assert.match(fast, /podcast_stage1_completions/);
  assert.match(fast, /podcast_fill_progress/);
  assert.match(fast, /savedKeys\.size\s*<\s*expected/);
  assert.match(fast, /on_conflict=user_id,podcast_id/);
  assert.match(fast, /resolution=ignore-duplicates,return=minimal/);
  assert.match(today, /podcast_stage1_completions/);
  assert.match(today, /podcastCompletions/);
});

test('Podcast status does not use device-local completion flags', () => {
  assert.doesNotMatch(fast, /ldd_podcast_stage1_done::|ldd_podcast_today_done::/);
  assert.doesNotMatch(today, /ldd_podcast_stage1_done::|ldd_podcast_today_done::/);
});

test('Existing Stage 2 progress remains valid proof of Stage 1 completion', () => {
  assert.match(fast, /Number\(row\.stage\)\s*===\s*2/);
  assert.match(today, /Number\(row\.stage\)\s*===\s*2/);
});


test('Podcast completion ratio parser uses a valid numeric regular expression', () => {
  const line = fast.split('\n').find(value => value.includes('.match(') && value.includes('Giai đoạn 1'));
  assert.ok(line);
  const regexLiteral = line.match(/\.match\((\/.*\/[a-z]*)\)/i);
  assert.ok(regexLiteral);
  assert.doesNotThrow(() => new Function('return ' + regexLiteral[1]));
});


test('Podcast stage unlock waits for confirmed persistence and unique blank coordinates', () => {
  const start = core.indexOf('async function markBlankDone(');
  const end = core.indexOf('// [SỬA] "seg"', start);
  const fn = core.slice(start, end);
  const saveAt = fn.indexOf("await sb.from('podcast_fill_progress').upsert");
  const pushAt = fn.indexOf('progressRows.push(savedRow)', saveAt);
  assert.ok(saveAt >= 0 && pushAt > saveAt);
  const checker = core.slice(core.indexOf("checkBtn.addEventListener('click'"), core.indexOf('maybeShowQuiz();', core.indexOf("checkBtn.addEventListener('click'")));
  assert.match(checker, /const saved = await markBlankDone\(line\.index, bi, 1\)/);
  assert.match(checker, /const saved = await markBlankDone\(line\.index, bi, 2\)/);
});

test('Final confirmed Stage 1 answer immediately updates the outer Podcast card', () => {
  assert.match(core, /ldd:podcast-stage1-completed/);
  assert.match(fast, /addEventListener\('ldd:podcast-stage1-completed'/);
  assert.match(fast, /podcastCompletionIds\.add\(id\);\s*currentPodcastId = id;\s*renderPodcastState\(\)/);
});

test('Dashboard and Podcast cards share the exact lesson blank count', () => {
  assert.match(core, /LDDPodcastProgressTools/);
  assert.match(core, /podGroupIntoChunks\(lines\)/);
  assert.match(fast, /expectedStage1BlankCount\(pod\)/);
  assert.match(fast, /id,title,segments,custom_phrases/);
  assert.match(today, /expectedStage1BlankCount\(pod\)/);
  assert.match(today, /stage1ByPodcast/);
});


test('Blank-free podcast chunks are not falsely marked as completed', () => {
  assert.ok(core.includes('function podChunkBlankCount(chunk)'));
  assert.ok(core.includes('return blankCount > 0 && chunk.lines.every'));
  assert.ok(core.includes('function podChunkCanAdvance(chunk, stage)'));
  assert.ok(core.includes('podChunkBlankCount(chunk) === 0 || podChunkAllBlanksDone(chunk, stage)'));
  assert.ok(core.includes('Đoạn này không có cụm từ mục tiêu cần điền'));
  assert.ok(core.includes('Đoạn này không có ô trống để điền'));
});

test('Blank-free podcast chunks remain skippable without counting as completed exercises', () => {
  assert.ok(core.includes('segNextBtn.disabled = !(isTeacher || podChunkCanAdvance(chunk, currentStage))'));
  assert.ok(core.includes('if (!podChunkCanAdvance(chunk, currentStage)) return'));
  assert.ok(core.includes("checkBtn.style.display = hasBlanks ? '' : 'none'"));
});

test('Revised podcast transcript can use a separate progress-index namespace', () => {
  assert.ok(core.includes('const storedProgressIndex = Number(seg.progress_index)'));
  assert.ok(core.includes('index: progressIndex'));
});



test('Every Podcast segment has exactly four blanks, including custom-phrase segments', () => {
  assert.ok(core.includes('const BLANKS_PER_SEGMENT = 4;'));
  assert.ok(core.includes('if (Number(currentPodcast && currentPodcast.id) === 16) return BLANKS_PER_SEGMENT;'));
  assert.ok(core.includes('if (Number(currentPodcast && currentPodcast.id) !== 16) {'));
  assert.ok(core.includes('function podAppendRandomWordBlanks(lines, slotsNeeded, seedText)'));
  assert.ok(core.includes('takeWeighted(hardPool);\n            takeWeighted(easyPool);\n            takeWeighted(shortPool);'));
  assert.ok(core.includes('if (selectedPhraseCount >= target) break;'));
  assert.ok(core.includes('podAppendRandomWordBlanks(lines, target - selectedPhraseCount, seedText)'));
  assert.ok(core.includes('podAppendRandomWordBlanks(lines, podBlanksTargetForChunk(totalWords), seedText)'));
});
