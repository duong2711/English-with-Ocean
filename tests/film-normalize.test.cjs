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
