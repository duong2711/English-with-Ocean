import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dayKey, exercises, allowed } from '../shared/catalog.mjs'
import { grade } from '../server/grade.mjs'

test('every multiple-choice exercise has exactly one accepted option', () => {
  for (const [id, [, options]] of Object.entries(exercises)) {
    assert(allowed.has(id))
    if (options.length) assert.equal(options.filter((x) => grade(id, x).correct).length, 1, id)
  }
})
test('written practice tolerates case, space and optional period', () => {
  assert(grade('luyen-viet', '  SHE  likes playing TENNIS. ').correct)
  assert(grade('luyen-viet', 'She likes playing tennis').correct)
  assert(!grade('luyen-viet', 'She like playing tennis').correct)
})
test('invalid requests cannot produce scores', () => {
  for (const data of [
    ['constructor', 'x'],
    ['__proto__', 'x'],
    ['luyen-viet', ' . '],
    ['tu-vung', null],
    ['luyen-viet', 'a'.repeat(161)],
    ['phien-am', 'bad'],
  ]) {
    assert.equal(grade(...data), null)
  }
})
test('Vietnam daily boundary', () => {
  assert.equal(dayKey(new Date('2026-12-31T16:59:59Z')), '2026-12-31')
  assert.equal(dayKey(new Date('2026-12-31T17:00:00Z')), '2027-01-01')
})

import { lessons } from '../shared/grammar.mjs'
import { sounds } from '../app/learn/sounds.mjs'
import { readFileSync } from 'node:fs'
test('each grammar question has one valid answer and an explanation', () => {
  const questions = lessons.flatMap((l) => l.questions)
  assert.equal(questions.length, 24)
  assert.equal(new Set(questions.map((q) => q.id)).size, 24)
  for (const q of questions) {
    assert.equal(grade(q.id, ''), null)
    assert.equal(grade(q.id, 'unlisted answer'), null)
    const results = q.choices.map((c) => grade(q.id, c))
    assert(results.every((r) => r.note))
    assert.equal(results.filter((r) => r.correct).length, 1, q.id)
  }
})
test('IPA groups match LDD chart in the same order', () => {
  const original = readFileSync('../index.html', 'utf8')
  const words = Array.from(
    original.matchAll(/class="ipa-symbol"[^>]*?data-word="([^"]+)"/g),
    (m) => m[1],
  )
  assert.deepEqual(
    sounds.map((s) => s.word),
    words,
  )
  assert.deepEqual(
    [0, 1, 2].map((g) => sounds.filter((s) => s.group === g).length),
    [12, 8, 24],
  )
  assert.equal(new Set(sounds.map((s) => s.ipa)).size, 44)
})
test('generated sets cover every grade and contain only study text', () => {
  for (const id of ['topics', ...Array.from({ length: 12 }, (_, i) => 'grade' + (i + 1))]) {
    const units = JSON.parse(readFileSync('generated/' + id + '.json', 'utf8'))
    assert(units.length > 0)
    assert.equal(new Set(units.map((u) => u.id)).size, units.length)
    for (const unit of units) {
      assert(unit.words.length && unit.title)
      for (const w of unit.words) {
        assert.deepEqual(Object.keys(w), ['en', 'ipa', 'vi', 'ex', 'tr'])
        assert(w.en && w.vi && w.ex && w.ipa)
      }
    }
  }
})
import { normalizeRecall } from '../shared/recall.mjs'
test('vocabulary recall requires an answer and ignores case, punctuation at the end and spaces', () => {
  assert.equal(normalizeRecall('  School    BAG. '), 'school bag')
  assert.equal(normalizeRecall('I’m'), "i'm")
  assert.equal(normalizeRecall(' . '), '')
  assert.notEqual(normalizeRecall('walking'), normalizeRecall('walk'))
})
