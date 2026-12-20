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

test('repairOverlaps clamps the previous end without changing the cue count', () => {
  const N = require('../ldd-film-normalize.js');
  const r = N.repairOverlaps([
    { start: 0, end: 5, text: 'a' }, { start: 3, end: 8, text: 'b' }, { start: 3.1, end: 7, text: 'c' }
  ]);
  assert.equal(r.segments.length, 3);
  assert.equal(r.fixed, 2);
  assert.deepEqual(r.segments.map(c => [c.start, c.end]), [[0, 3], [3, 8], [8, 8.5]]);
  const filmTiming = require('../ldd-film-timing.js');
  assert.ok(filmTiming.check(r.segments).ok);
});

test('splitLong cuts only at matching sentence boundaries and keeps blanks with their bold phrase', () => {
  const N = require('../ldd-film-normalize.js');
  const cue = {
    start: 10, end: 40,
    text: 'Hello there my friend. I {went} to the store yesterday and bought milk. Then I came home. Mr. Smith called me at noon, and we talked for a long time about nothing.',
    translation_vi: 'Xin chào bạn tôi. Tôi đã đi đến cửa hàng hôm qua và mua sữa. Rồi tôi về nhà. Ông Smith gọi tôi lúc trưa, và chúng tôi nói rất lâu.',
    translation_focus: ['đã đi']
  };
  const r = N.splitLong([cue]);
  assert.ok(r.segments.length >= 2);
  assert.equal(r.segments[0].start, 10);
  assert.equal(r.segments[r.segments.length - 1].end, 40);
  r.segments.forEach((c, i) => {
    if (i) assert.equal(c.start, r.segments[i - 1].end);
    assert.equal(N.blankCount(c.text), (c.translation_focus || []).length);
  });
  assert.ok(r.segments.some(c => c.text.includes('Mr. Smith')) && !r.segments.some(c => /Mr\.$/.test(c.text)));
  // Vietnamese with a different sentence count is never guessed.
  const bad = N.splitLong([{ ...cue, translation_vi: 'Xin chào bạn tôi và mọi thứ khác.' }]);
  assert.equal(bad.segments.length, 1);
  assert.deepEqual(bad.unsplit, [0]);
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

test('redialogue: marks speaker changes when cues are merged and splits long cues at sentences', () => {
  const r = N.rebalance([
    cue(0, 2, '- Are you ready?', '- Sẵn sàng chưa?'),
    cue(2.2, 4, '- Almost. Give me a minute to finish.', '- Gần xong. Chờ tôi một phút.')
  ]);
  assert.equal(r.segments.length, 1);
  assert.equal(r.segments[0].text, 'Are you ready? /- Almost. Give me a minute to finish.');
  const long = N.rebalance([cue(0, 20,
    'One two three four five six seven eight. Nine ten eleven twelve thirteen fourteen fifteen. /- Sixteen seventeen eighteen nineteen twenty twenty one. Twenty two twenty three twenty four twenty five twenty six.',
    'Một hai ba bốn năm sáu bảy tám. Chín mười mười một mười hai mười ba mười bốn. /- Mười sáu mười bảy mười tám. Mười chín hai mươi hai mốt hai hai.')]);
  assert.equal(long.segments.length, 2);
  assert.ok(long.segments[0].end <= long.segments[1].start + 1e-9);
  long.segments.forEach(c => assert.ok(N.satisfies(c.text, N.REDIALOGUE)));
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
  assert.match(src, /young\\s\*sheldon/i);
});
