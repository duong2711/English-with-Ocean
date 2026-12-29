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
        assert.deepEqual(Object.keys(w), ['en', 'ipa', 'vi', 'ex', 'tr', 'sentence', 'key'])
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
import { reviewReader, previewSource } from '../scripts/ipa-preview.mjs'
test('IPA maps all 44 distinct LDD video links and legacy keys', () => {
  const media = JSON.parse(readFileSync('generated/ipa.json', 'utf8'))
  const chart = readFileSync('../index.html', 'utf8')
  assert.deepEqual(
    Object.keys(media),
    sounds.map((s) => s.ipa),
  )
  assert.equal(new Set(Object.values(media).map((v) => v.url)).size, 44)
  for (const { symbol, url } of Object.values(media)) {
    const line = chart.split('\n').find((line) => line.includes('data-symbol="' + symbol + '"'))
    assert(line.includes('data-video-src="' + url + '"'))
  }
  assert.equal(media['ɪ'].symbol, 'i')
  assert.equal(media['ʊ'].symbol, 'u')
  assert.equal(media['ɡ'].symbol, 'g')
  const fixture = 'const sb = createClient(); let currentUserId = null;'
  assert.match(previewSource(fixture, media), /window.lddPreviewReview/)
  assert.throws(() => previewSource('invalid', media))
})
test('preview reads one latest recording per owner and rejects stale feedback', async () => {
  const calls = []
  let owner = 'user1'
  const client = { data: [{ graded: true, is_correct: false, text: '  Sửa âm  ' }] }
  for (const m of ['from', 'select', 'eq', 'not', 'order', 'limit'])
    client[m] = (...args) => {
      calls.push([m, ...args])
      return client
    }
  const read = reviewReader(client, () => owner, ['i:'])
  await assert.rejects(read('other'))
  assert.deepEqual(await read('i:'), { state: 'redo', note: 'Sửa âm' })
  assert.deepEqual(calls, [
    ['from', 'comments'],
    ['select', 'graded,is_correct,text'],
    ['eq', 'user_id', 'user1'],
    ['eq', 'symbol', 'i:'],
    ['not', 'audio_url', 'is', null],
    ['order', 'created_at', { ascending: false }],
    ['limit', 1],
  ])
  client.data[0].graded = false
  assert.deepEqual(await read('i:'), { state: 'pending', note: '' })
  const result = read('i:')
  owner = 'user2'
  await assert.rejects(result)
  owner = null
  await assert.rejects(read('i:'))
})
import {
  cloze,
  similarity,
  passedReading,
  failed,
  puzzle,
  pathFor,
  storyParts,
} from '../shared/workshop.mjs'
test('all practice cards yield usable gaps and each textbook has four typed panels per lesson', () => {
  let cards = 0,
    panels = 0
  for (const key of [
    'a',
    'b',
    'c',
    'topics',
    ...Array.from({ length: 12 }, (_, i) => 'grade' + (i + 1)),
  ]) {
    const units = JSON.parse(readFileSync('generated/' + key + '.json', 'utf8'))
    for (const unit of units) {
      assert.equal(unit.frames.length, key.startsWith('grade') ? 4 : 0)
      for (const frame of unit.frames) {
        const chunks = storyParts(frame)
        const gaps = chunks.filter((s) => s.gap != null)
        assert(gaps.length > 0 && gaps.every((s) => s.value))
        panels++
      }
      for (const w of unit.words) {
        const { text, answer, before, after } = cloze(w)
        assert(answer && w.tr && text === before + answer + after)
        cards++
      }
      for (let i = 0; i < unit.words.length; i += 5) {
        const board = puzzle(unit.words.slice(i, i + 5).map((w) => w.en))
        board.paths.forEach((path, i) => {
          assert.deepEqual(pathFor(path[0], path.at(-1), board.n), path)
          assert.equal(path.map((i) => board.grid[i]).join(''), board.items[i])
        })
      }
    }
  }
  assert.equal(panels, 680)
  assert.equal(cards, 2677)
})
test('six errors fail, only scores strictly above 40 pass', () => {
  assert(!failed(5) && failed(6))
  assert(!passedReading(40) && passedReading(40.1) && !passedReading(null))
  assert.equal(similarity('It is my new bag.', 'it is'), 40)
  assert.equal(similarity('My book.', 'MY BOOK'), 100)
})
