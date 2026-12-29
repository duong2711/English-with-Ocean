import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lessons, countWords } from '../shared/skills.mjs'
import { grade } from '../server/grade.mjs'
import { parseCues, findLine, dialogue, gap } from '../shared/subtitles.mjs'

test('all four skills have three stages and each choice task has one key', () => {
  assert.equal(Object.keys(lessons).length, 4)
  const ids = new Set()
  for (const deck of Object.values(lessons)) {
    assert.equal(deck.length, 3)
    for (const lesson of deck) {
      if (lesson.turns) assert.equal(lesson.turns.length, 3)
      else if (lesson.prompt) assert.ok(lesson.min && lesson.checks.length)
      else
        for (const { id, choices } of lesson.questions) {
          assert.equal(grade(id, ' '), null)
          ids.add(id)
          if (!choices.length) continue
          assert.equal(choices.filter((v) => grade(id, v).correct).length, 1)
          assert.equal(grade(id, 'unknown'), null)
        }
    }
  }
  assert.equal(ids.size, 22)
})
test('short answers, translation alternatives and invalid input', () => {
  for (const [k, value] of [
    ['l3', 'Notebook.'],
    ['l8', 'noon'],
    ['l8', 'midday'],
    ['w1', 'i usually walk to school.'],
    ['w2', "She's reading a book."],
    ['w3', 'Yesterday we visited our grandmother'],
    ['w4', 'Could you help me?'],
  ]) {
    assert.equal(grade('skill-' + k, value).correct, true, value)
  }
  assert.equal(grade('skill-w1', 'I go to work').correct, false)
  assert.equal(grade('skill-unknown', 'abc'), null)
  assert.equal(countWords("I'm a part-time worker. I start at 8:30."), 8)
  assert.equal(countWords('  ... '), 0)
})
test('SRT keeps overlapping timestamps and multiline cues, rejects invalid times', () => {
  const cues = parseCues(
    '\uFEFF1\r\n00:00:01,020 --> 00:00:03,300\r\n<i>Take</i>\r\nthis.\r\n\r\n2\r\n00:00:03,000 --> 00:00:05,200\r\nThanks!\r\n\r\n00:00:70,000 --> 00:01:12,000\r\ninvalid',
  )
  assert.deepEqual(cues, [
    { start: 1.02, end: 3.3, text: 'Take this.' },
    { start: 3, end: 5.2, text: 'Thanks!' },
  ])
  assert.equal(findLine(cues, 0), 0)
  assert.equal(findLine(cues, 3.1), 1)
  assert.equal(findLine(cues, 10), 1)
})
test('VTT settings, identifiers and gaps between cues', () => {
  const cues = parseCues(
    'WEBVTT\n\nfirst\n00:01.500 --> 00:03.000 align:start\nHello!\n\n00:05.000 --> 00:06.001\nA pencil.\n\n00:07.000 --> 00:06.015\nInvalid',
  )
  assert.deepEqual(cues, [
    { start: 1.5, end: 3, text: 'Hello!' },
    { start: 5, end: 6.001, text: 'A pencil.' },
  ])
  assert.equal(findLine(cues, 4), 1)
  assert.equal(gap('Oh!'), null)
  assert.equal(gap('A pencil.').answer, 'pencil')
  for (const line of dialogue) {
    const { before, answer, after } = gap(line.text, line.word)
    assert.equal(before + answer + after, line.text)
    assert.equal(answer, line.word)
  }
})
