'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const timing = require('../ldd-film-timing.js');

const segment = (start, end, text = 'I {love} my mom.') => ({ start, end, text });

test('normal script passes timeline validation', () => {
  const result = timing.check([segment(1, 5), segment(6, 13), segment(14, 20)], { duration: 145 });
  assert.equal(result.ok, true);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
});

test('regression: 47-second lost time is flagged before publication', () => {
  const result = timing.check([segment(51, 58), segment(105, 110)]);
  assert.equal(result.ok, true);
  assert.match(result.warnings.join(' '), /47 giây/);
});

test('video duration boundary prevents impossible transcript', () => {
  const result = timing.check([segment(100, 179)], { duration: 144 });
  assert.equal(result.ok, false);
  assert.match(result.errors.join(' '), /thời lượng video/);
});

test('intentional overlaps are valid, while reversed order and malformed times still fail', () => {
  assert.equal(timing.check([segment(1, 10), segment(8, 12)]).ok, true);
  assert.equal(timing.check([segment(12, 14), segment(2, 5)]).ok, false);
  assert.equal(timing.check([segment(-1, 2)]).ok, false);
  assert.equal(timing.check([segment(2, 2)]).ok, false);
});

test('overlapping timestamps pass validation and are counted without being rewritten', () => {
  const overlapping = [segment(1, 10), segment(8, 12)];
  const before = overlapping.map(cue => [cue.start, cue.end]);
  const strict = timing.check(overlapping);
  const display = timing.checkForDisplay(overlapping);

  assert.equal(strict.ok, true);
  assert.deepEqual(strict.errors, []);
  assert.deepEqual(strict.warnings, []);
  assert.equal(display.ok, true);
  assert.equal(display.overlapCount, 1);
  assert.deepEqual(display.errors, []);
  assert.deepEqual(overlapping.map(cue => [cue.start, cue.end]), before);

  const nested = [segment(0, 10), segment(2, 3), segment(4, 5)];
  assert.equal(timing.check(nested).ok, true);
  assert.equal(timing.checkForDisplay(nested).overlapCount, 2);

  const reversed = timing.checkForDisplay([segment(12, 14), segment(2, 5)]);
  assert.equal(reversed.ok, false);
});

test('seeking does not trigger an old unanswered question', () => {
  const cues = [segment(1, 5), segment(7, 10), segment(12, 15)];
  assert.equal(timing.cueAtTime(cues, 5.03), 0);
  assert.equal(timing.cueAtTime(cues, 10.06), 1);
  assert.equal(timing.cueAtTime(cues, 15.05), 2);
  assert.equal(timing.cueAtTime(cues, 20), -1);
  assert.equal(timing.cueAtTime(cues, 5.03, index => index === 0), -1);
});

test('a subtitle cue containing two sentences is not split by guessed durations', () => {
  const window = { LDDFilmTiming: timing };
  const script = fs.readFileSync(path.resolve(__dirname, '../ldd-film-cloze.js'), 'utf8');
  vm.runInNewContext(script, { window, URL });
  const srt = '1\n00:00:01,000 --> 00:00:05,000\nI love my mom. She is kind.\n\n' +
    '2\n00:00:06,000 --> 00:00:08,000\nThank you, Mom.';
  const cues = window.LDDFilmCloze.parseSubtitles(srt, true);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].start, 1);
  assert.equal(cues[0].end, 5);
  assert.match(cues[0].text, /She is \{kind\}/);
  assert.equal(cues[1].text, 'Thank you, Mom.');
  assert.doesNotMatch(cues[1].text, /\{[^}]+\}/, 'short dialogue remains visible without a cloze');
});


test('imports timestamps copied from YouTubeToTranscript without inventing word-level timings', () => {
  const text = '[00:01] At four, we say, Mommy, I love you.\n' +
    '[00:06] At fourteen, we say, I have trouble.\n' +
    '[00:13] At eighteen, we say, I want to leave this house.';
  const result = timing.parseTimestampedTranscript(text, '02:24');
  assert.deepEqual(result.errors, []);
  assert.equal(result.segments.length, 3);
  assert.equal(result.segments[0].start, 1);
  assert.equal(result.segments[0].end, 6);
  assert.equal(result.segments[1].end, 13);
  assert.equal(result.segments[2].end, 144);
  assert.ok(result.warnings.length);
});

test('rejects copied timestamps when duration is unknown, timestamp order is wrong, or text is missing', () => {
  const text = '00:01 Hello.\n00:04 Goodbye.';
  assert.ok(timing.parseTimestampedTranscript(text, '').errors.length);
  assert.ok(timing.parseTimestampedTranscript('00:02 Hi.\n00:01 Bye.', '00:12').errors.length);
  assert.ok(timing.parseTimestampedTranscript('00:01\n00:04 Goodbye.', '00:12').errors.length);
});

test('scene titles are not quiz questions and existing segment indices stay stable', () => {
  const source = [
    segment(0.26, 5.08),
    { start: 55, end: 58, text: 'In the classroom.' },
    segment(64.74, 70.22, 'Look at the {blackboard}.')
  ];
  const exerciseIndices = source.map((cue, i) =>
    /\{[^{}]+\}/.test(cue.text) ? i : -1).filter(i => i >= 0);
  assert.deepEqual(exerciseIndices, [0, 2]);
  assert.equal(timing.cueAtTime(source, 58.02, i => !exerciseIndices.includes(i)), -1);
  assert.equal(timing.cueAtTime(source, 70.24, i => !exerciseIndices.includes(i)), 2);
});


test('Fresh Off the Boat Season 1 episode titles produce ordered playlist metadata', () => {
  assert.deepEqual(timing.seriesMetaForTitle('Fresh off the boat ep 1 season 1'), {
    playlist_name: 'Fresh Off the Boat · Season 1',
    playlist_position: 1
  });
  assert.deepEqual(timing.seriesMetaForTitle('Fresh off the boat ep 2 season 1 — Home Sweet Home-School'), {
    playlist_name: 'Fresh Off the Boat · Season 1',
    playlist_position: 2
  });
  assert.deepEqual(timing.seriesMetaForTitle('Fresh Off the Boat S1E4 — Success Perm'), {
    playlist_name: 'Fresh Off the Boat · Season 1',
    playlist_position: 4
  });
  assert.equal(timing.seriesMetaForTitle('Fresh Off the Boat Season 2 Episode 2'), null);
  assert.equal(timing.seriesMetaForTitle('Another show S1E2'), null);
});


test('Bilibili video URLs normalize to the official embed player, preserving part number', () => {
  const window = { LDDFilmTiming: timing };
  const script = fs.readFileSync(path.resolve(__dirname, '../ldd-film-cloze.js'), 'utf8');
  vm.runInNewContext(script, { window, URL });
  const parse = window.LDDFilmCloze.providerOf;

  const bv = parse('https://www.bilibili.com/video/BV1WEgJzMEK3/?p=2&vd_source=tracking');
  assert.equal(bv.provider, 'bilibili');
  assert.equal(bv.videoId, 'BV1WEgJzMEK3');
  assert.equal(bv.page, 2);
  assert.equal(bv.url, 'https://www.bilibili.com/video/BV1WEgJzMEK3/?p=2');
  assert.match(bv.embedUrl, /player\.bilibili\.com\/player\.html/);
  assert.match(bv.embedUrl, /bvid=BV1WEgJzMEK3/);
  assert.match(bv.embedUrl, /p=2/);
  assert.match(bv.embedUrl, /danmaku=0/);

  const av = parse('https://m.bilibili.com/video/av170001');
  assert.equal(av.provider, 'bilibili');
  assert.match(av.embedUrl, /aid=170001/);

  const player = parse('https://player.bilibili.com/player.html?bvid=BV1WEgJzMEK3&p=3');
  assert.equal(player.provider, 'bilibili');
  assert.match(player.embedUrl, /p=3/);

  const episode = parse('https://www.bilibili.com/bangumi/play/ep123456');
  assert.equal(episode.provider, 'bilibili');
  assert.match(episode.embedUrl, /episodeId=123456/);

  const tv = parse('https://www.bilibili.tv/en/video/4801865070812160?s_locale=vi_VN&bstar_from=share');
  assert.equal(tv.provider, 'bilibili');
  assert.equal(tv.platform, 'bilibili-tv');
  assert.equal(tv.videoId, '4801865070812160');
  assert.equal(tv.url, 'https://www.bilibili.tv/en/video/4801865070812160');
  assert.equal(tv.embedUrl, tv.url);

  const tvVi = parse('https://bilibili.tv/vi/video/1234567890123456');
  assert.equal(tvVi.url, 'https://www.bilibili.tv/vi/video/1234567890123456');
});

test('Bilibili short links are recognized for server-side resolution and spoofed hosts are rejected', () => {
  const window = { LDDFilmTiming: timing };
  const script = fs.readFileSync(path.resolve(__dirname, '../ldd-film-cloze.js'), 'utf8');
  vm.runInNewContext(script, { window, URL });
  const parse = window.LDDFilmCloze.providerOf;
  assert.equal(parse('https://bili.im/4PLf25t').provider, 'bilibili-short');
  assert.equal(parse('https://b23.tv/abc123').provider, 'bilibili-short');
  assert.equal(parse('https://bilibili.com.evil.example/video/BV1WEgJzMEK3'), null);
  assert.equal(parse('https://evil.example/bilibili.com/video/BV1WEgJzMEK3'), null);
});

test('subtitle parser handles missing blank separators and inline cue index on timestamp lines', () => {
  const window = { LDDFilmTiming: timing };
  const script = fs.readFileSync(path.resolve(__dirname, '../ldd-film-cloze.js'), 'utf8');
  vm.runInNewContext(script, { window, URL });

  const malformedSrt = [
    '1',
    '00:00:01,000 --> 00:00:02,500',
    'The first {sentence} is here.',
    '2',
    '00:00:02,700 --> 00:00:04,000',
    'The second {sentence} follows.',
    '3 00:00:04,200 --> 00:00:05,500',
    'The third {sentence} uses an inline cue index.'
  ].join('\n');

  const cues = window.LDDFilmCloze.parseSubtitles(malformedSrt, true);
  assert.equal(cues.length, 3);
  assert.equal(cues[0].text, 'The first {sentence} is here.');
  assert.equal(cues[1].text, 'The second {sentence} follows.');
  assert.equal(cues[2].text, 'The third {sentence} uses an inline cue index.');
  assert.deepEqual(Array.from(cues, cue => cue.start), [1, 2.7, 4.2]);
});
