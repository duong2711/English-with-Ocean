const test = require('node:test');
const assert = require('node:assert/strict');
const N = require('../ldd-film-normalize.js');

const cue = (start, end, text, vi = '', focus) => {
  const c = { start, end, text, translation_vi: vi };
  if (focus) c.translation_focus = focus;
  return c;
};

test('merges adjacent too-short cues and keeps real times', () => {
  const r = N.plan([
    cue(0, 1, 'Hello.', 'Xin chào.'),
    cue(1.2, 2.4, 'How are you?', 'Bạn khỏe không?'),
    cue(5, 10, 'I am fine, thank you very much today.', 'Tôi khỏe, cảm ơn nhiều.')
  ]);
  assert.equal(r.segments.length, 2);
  assert.equal(r.segments[0].start, 0);
  assert.equal(r.segments[0].end, 2.4);
  assert.equal(r.segments[0].text, 'Hello. How are you?');
  assert.equal(r.segments[0].translation_vi, 'Xin chào. Bạn khỏe không?');
  assert.deepEqual(r.merges, [[0, 1]]);
});

test('never merges across a long gap or beyond the size limits', () => {
  const far = N.plan([cue(0, 1, 'Hi there.'), cue(10, 11, 'Bye now.')]);
  assert.equal(far.segments.length, 2);
  const big = N.plan([
    cue(0, 4, 'one two three four five six seven eight nine ten eleven'),
    cue(4, 5, 'ok')
  ]);
  assert.equal(big.segments.length, 1, 'merge still fits the limits, so a short tail joins');
  const huge = N.plan([
    cue(0, 8, 'a b c d e f g h i j k l m n o p q r s t u v'),
    cue(8, 9, 'ok')
  ]);
  assert.equal(huge.segments.length, 2);
  assert.equal(huge.merges.length, 0);
});

test('never splits long cues, only reports them', () => {
  const words = Array.from({ length: 35 }, (_, i) => 'w' + i).join(' ');
  const r = N.plan([cue(0, 12, words)]);
  assert.equal(r.segments.length, 1);
  assert.deepEqual(r.tooLong, [0]);
});

test('keeps bold Vietnamese focus only when complete', () => {
  const ok = N.plan([
    cue(0, 1, 'I {love} it.', 'Tôi yêu nó.', ['yêu']),
    cue(1, 2.2, 'So {much} fun.', 'Rất vui.', ['vui'])
  ]);
  assert.deepEqual(ok.segments[0].translation_focus, ['yêu', 'vui']);
  const missing = N.plan([
    cue(0, 1, 'I {love} it.', 'Tôi yêu nó.', ['yêu']),
    cue(1, 2.2, 'So {much} fun.', 'Rất vui.')
  ]);
  assert.equal(missing.segments[0].translation_focus, undefined);
});

test('analyze counts short, long and blank-free cues', () => {
  const s = N.analyze([cue(0, 1, 'Hi.'), cue(0, 5, 'I {really} like this film a lot', 'x', ['y'])]);
  assert.equal(s.short, 1);
  assert.equal(s.noBlank, 1);
  assert.equal(s.noFocus, 0);
});

test('intentional overlaps are preserved unless the cues are merged', () => {
  const untouched = N.plan([
    cue(0, 8, 'This is a full sentence containing enough useful words.'),
    cue(6, 12, 'This is another complete sentence with enough useful words.')
  ]);
  assert.equal(untouched.segments.length, 2);
  assert.deepEqual(untouched.segments.map(c => [c.start, c.end]), [[0, 8], [6, 12]]);

  const merged = N.plan([
    cue(0, 5, 'This is a complete sentence with enough words.'),
    cue(3, 8, 'Yes.'),
    cue(7, 12, 'Another complete sentence with enough words too.')
  ]);
  assert.equal(merged.segments.length, 2);
  assert.deepEqual(merged.segments.map(c => [c.start, c.end]), [[0, 8], [7, 12]]);
  assert.equal(merged.segments[0].text, 'This is a complete sentence with enough words. Yes.');
  assert.equal(N.repairOverlaps, undefined);
  assert.equal(N.splitLong, undefined);
});

test('long cues remain one cue with exactly their source timestamps', () => {
  const longText = 'One two three four five six seven eight. Nine ten eleven twelve thirteen fourteen fifteen. Sixteen seventeen eighteen nineteen twenty twenty one. Twenty two twenty three twenty four twenty five twenty six.';
  const source = cue(10, 40, longText, 'Một bản dịch đủ dài. Một câu nữa. Một câu ba. Một câu bốn.');
  const r = N.rebalance([source]);
  assert.equal(r.segments.length, 1);
  assert.equal(r.segments[0].start, 10);
  assert.equal(r.segments[0].end, 40);
  assert.deepEqual(r.segments.map(c => [c.start, c.end]), [[10, 40]]);
});

test('redialogue: line breaks become "/- " speaker markers, no newline survives', () => {
  const r = N.collapseLines([
    cue(0, 3, '- Hi Sheldon.\n- Hello, Missy.', '- Chào Sheldon.\n- Chào Missy.'),
    cue(3, 6, 'I went to the\nstore and bought milk.', 'Tôi đi\nmua sữa.')
  ]);
  assert.equal(r.segments[0].text, 'Hi Sheldon. /- Hello, Missy.');
  assert.equal(r.segments[0].translation_vi, 'Chào Sheldon. /- Chào Missy.');
  assert.equal(r.segments[1].text, 'I went to the store and bought milk.');
  assert.equal(r.segments[1].translation_vi, 'Tôi đi mua sữa.');
  assert.ok(r.segments.every(c => !/[\r\n]/.test(c.text + c.translation_vi)));
});

test('redialogue: every cue has >=2 sentences or >=15 words and none is huge', () => {
  const segs = [];
  const lines = ['Yes.', 'No way.', 'What are you doing over there today?', 'I am building a very large rocket.',
    'It will fly.', 'Really?', 'Of course it will.', 'Okay then.', 'Good.', 'Fine.'];
  lines.forEach((t, i) => segs.push(cue(i * 2, i * 2 + 1.5, t, 'Việt ' + i + '.')));
  const r = N.rebalance(segs);
  assert.ok(r.segments.length < segs.length);
  r.segments.forEach(c => {
    assert.ok(N.satisfies(c.text, N.REDIALOGUE), c.text);
    assert.ok(N.countWords(c.text) <= 40);
  });
  assert.equal(r.short.length, 0);
  assert.equal(r.segments[0].start, 0);
  assert.ok(Number.isFinite(r.firstChange));
});

test('redialogue: marks speaker changes when cues are merged and retains long cues without splitting', () => {
  const r = N.rebalance([
    cue(0, 2, '- Are you ready?', '- Sẵn sàng chưa?'),
    cue(2.2, 4, '- Almost. Give me a minute to finish.', '- Gần xong. Chờ tôi một phút.')
  ]);
  assert.equal(r.segments.length, 1);
  assert.equal(r.segments[0].text, 'Are you ready? /- Almost. Give me a minute to finish.');
  const long = N.rebalance([cue(0, 20,
    'One two three four five six seven eight. Nine ten eleven twelve thirteen fourteen fifteen. /- Sixteen seventeen eighteen nineteen twenty twenty one. Twenty two twenty three twenty four twenty five twenty six.',
    'Một hai ba bốn năm sáu bảy tám. Chín mười mười một mười hai mười ba mười bốn. /- Mười sáu mười bảy mười tám. Mười chín hai mươi hai mốt hai hai.')]);
  assert.equal(long.segments.length, 1);
  assert.deepEqual([long.segments[0].start, long.segments[0].end], [0, 20]);
  assert.ok(N.satisfies(long.segments[0].text, N.REDIALOGUE));
});

test('redialogue: an isolated short cue far away is reported, not merged across silence', () => {
  const r = N.rebalance([cue(0, 3, 'This is a perfectly fine sentence with enough words in it to really stand alone.'), cue(40, 41, 'Bye.')]);
  assert.equal(r.segments.length, 2);
  assert.deepEqual(r.short, [1]);
});

test('teacher editor wires the redialogue button for Fresh Off the Boat + Young Sheldon', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'ldd-film-cloze.js'), 'utf8');
  assert.match(src, /ldd-film-redialogue/);
  assert.match(src, /redialogue: true/);
  assert.match(src, /filmNormalize\.rebalance\(/);
  assert.doesNotMatch(src, /filmNormalize\.(?:splitLong|repairOverlaps)\(/);
  assert.match(src, /cue\?\.start !== working\[index\]\?\.start/);
  assert.match(src, /young\\s\*sheldon/i);
});


test('source-boundary reconciliation merges invented splits and preserves 700ms padding plus intentional overlap', () => {
  const source = [
    { start: 0, end: 2, text: 'Original cue one.' },
    { start: 2, end: 3, text: 'Original cue two.' }
  ];
  const current = [
    cue(0, 1, 'Hello {there}.', 'Xin chào.', ['Xin chào']),
    cue(1, 2.7, 'How are you {today}?', 'Hôm nay thế nào?', ['Hôm nay']),
    cue(2, 3.7, 'Welcome {back}.', 'Chào mừng trở lại.', ['Trở lại'])
  ];
  assert.equal(N.checkSourceBoundaries(current, source).ok, false);
  const plan = N.reconcileSourceBoundaries(current, source);
  assert.equal(plan.segments.length, 2);
  assert.deepEqual(plan.segments.map(c => [c.start, c.end]), [[0, 2.7], [2, 3.7]]);
  assert.equal(plan.segments[0].text, 'Hello {there}. How are you {today}?');
  assert.deepEqual(plan.segments[0].translation_focus, ['Xin chào', 'Hôm nay']);
  assert.equal(plan.check.ok, true);
  assert.ok(plan.segments[1].start < plan.segments[0].end);
});

test('source-boundary checker rejects an inner split but never edits cue timestamps', () => {
  const source = [{ start: 4, end: 9, text: 'One original timestamp window.' }];
  const split = [cue(4, 6, 'First half.'), cue(6, 9.7, 'Second half.')];
  const result = N.checkSourceBoundaries(split, source);
  assert.equal(result.ok, false);
  assert.deepEqual(split.map(c => [c.start, c.end]), [[4, 6], [6, 9.7]]);
});

test('Fresh Off the Boat publishing guard validates against the stored Whisper source cues', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'ldd-film-cloze.js'), 'utf8');
  assert.match(src, /from\('movie_lesson_source_cues'\)/);
  assert.match(src, /filmNormalize\.checkSourceBoundaries\(working, sourceReference\.source_cues\)/);
  assert.match(src, /Đã huỷ lưu để không phát hành đoạn bị tự tách hoặc timestamp tự tạo/);
});
