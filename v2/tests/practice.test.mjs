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
