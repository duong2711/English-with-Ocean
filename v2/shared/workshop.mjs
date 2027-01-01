import { normalizeRecall as norm } from './recall.mjs'
export const mistakeLimit = 5
export const passedReading = (score) => Number.isFinite(score) && score > 40
export const failed = (count) => count > mistakeLimit
export const letters = (s) => s.toUpperCase().replace(/[^A-Z]/g, '')
export function shuffle(list) {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}
// Match the actual inflected form in the example, never a partial word.
function forms(w) {
  const base = w.replace(/e$/, '')
  const double = /[^aeiou][aeiou][b-dg-npr-t]$/.test(w) ? w + w.slice(-1) : w
  return [
    w,
    w + 's',
    w + 'es',
    base + 'ed',
    base + 'ing',
    double + 'ed',
    double + 'ing',
    w.replace(/y$/, 'ies'),
    w.replace(/y$/, 'ied'),
    w + 'er',
    w + 'est',
  ]
}
export function cloze(w) {
  const text = w.sentence || w.ex
  const parts = [...text.matchAll(/[a-z0-9]+(?:['’\-][a-z0-9]+)*/gi)]
  for (const k of [w.key, w.en].filter(Boolean)) {
    const pos = text.toLowerCase().indexOf(k.toLowerCase())
    if (
      pos >= 0 &&
      !/[a-z-]/i.test(text[pos - 1] || '') &&
      !/[a-z-]/i.test(text[pos + k.length] || '')
    )
      return {
        before: text.slice(0, pos),
        answer: text.slice(pos, pos + k.length),
        after: text.slice(pos + k.length),
        text,
      }
    const target = norm(k).split(' ')
    for (const exact of [true, false]) {
      const start = parts.findIndex((_, i) =>
        target.every((token, j) => {
          const word = norm(parts[i + j]?.[0] || '')
          return exact ? token === word : forms(token).includes(word)
        }),
      )
      if (start < 0) continue
      const a = parts[start].index
      const end = parts[start + target.length - 1]
      const b = end.index + end[0].length
      return { before: text.slice(0, a), answer: text.slice(a, b), after: text.slice(b), text }
    }
  }
  return null
}
// Browser preview: word edit distance on the entire transcript. No microphone
// confidence is interpreted as a pronunciation score.
export function similarity(reference, heard) {
  const tokenize = (s) => norm(s).match(/[\p{L}\d']+/gu) || []
  const a = tokenize(reference),
    b = tokenize(heard)
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 0; i < a.length; i++) {
    const row = [i + 1]
    for (let j = 0; j < b.length; j++)
      row.push(Math.min(prev[j + 1] + 1, row[j] + 1, prev[j] + Number(a[i] !== b[j])))
    prev = row
  }
  return !a.length ? 0 : Math.max(0, Math.round((1 - prev[b.length] / a.length) * 100))
}
export function puzzle(words) {
  // One target per row or column ensures even long phrases can be played.
  const items = [...new Set(words.map(letters).filter(Boolean))]
  const n = Math.max(7, items.length + 1, ...items.map((x) => x.length))
  const grid = Array.from({ length: n * n }, () =>
    String.fromCharCode(65 + Math.floor(Math.random() * 26)),
  )
  const lines = shuffle(Array.from({ length: n }, (_, i) => i))
  const vertical = Math.random() < 0.5
  const paths = items.map((word, i) => {
    const offset = Math.floor(Math.random() * (n - word.length + 1))
    const path = Array.from(word, (_, j) =>
      vertical ? (j + offset) * n + lines[i] : lines[i] * n + j + offset,
    )
    if (Math.random() < 0.5) path.reverse()
    path.forEach((p, k) => {
      grid[p] = word[k]
    })
    return path
  })
  return { n, grid, items, paths }
}
export function pathFor(a, b, n) {
  const x = (b % n) - (a % n),
    y = Math.floor(b / n) - Math.floor(a / n)
  if (x && y && Math.abs(x) !== Math.abs(y)) return []
  const step = Math.sign(x) + Math.sign(y) * n
  return Array.from({ length: Math.max(Math.abs(x), Math.abs(y)) + 1 }, (_, i) => a + i * step)
}
export function storyParts(frame) {
  const basic = (s) =>
    s
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
  const chunks = String(frame.content_html || '')
    .split(/<b(?:\s[^>]*)?>(.*?)<\/b>|<strong(?:\s[^>]*)?>(.*?)<\/strong>/gis)
    .filter((v) => v !== undefined)
  let i = 0
  return chunks.map((v, j) => {
    const value = basic(v)
    if (j % 2 === 0) return { value }
    const keyword = Array.isArray(frame.keywords)
      ? frame.keywords.find((k) => norm(String(k?.key || '')) === norm(value)) || frame.keywords[i]
      : undefined
    return { value: value.trim(), gap: i++, meaning: keyword?.meaningVi || '' }
  })
}
