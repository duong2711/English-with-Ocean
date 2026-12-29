// Timings always come from the selected subtitle file. Never split or retime long cues.
function seconds(raw) {
  const fields = raw.replace(',', '.').split(':').map(Number)
  if (fields.length === 2) fields.unshift(0)
  if (fields.length !== 3 || fields[1] >= 60 || fields[2] >= 60) return NaN
  return fields[0] * 3600 + fields[1] * 60 + fields[2]
}
export function parseCues(source) {
  const lines = source
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .split(/\n[ \t]*\n+/)
  const result = []
  for (const block of lines) {
    const rows = block.split('\n')
    const i = rows.findIndex((r) => r.includes('-->'))
    if (i < 0 || i > 1) continue
    const match = rows[i]
      .trim()
      .match(/^((?:\d+:)?\d{2}:\d{2}[.,]\d{3})\s*-->\s*((?:\d+:)?\d{2}:\d{2}[.,]\d{3})(?:\s|$)/)
    if (!match) continue
    const start = seconds(match[1]),
      end = seconds(match[2])
    const text = rows
      .slice(i + 1)
      .join(' ')
      .replace(/<[^>]*>/g, '')
      .replace(/\s+/g, ' ')
      .trim()
    if (!(end > start) || !text) continue
    result.push({ start, end, text })
  }
  return result.sort((a, b) => a.start - b.start)
}
const skip = new Set([
  'the',
  'that',
  'this',
  'have',
  'with',
  'yeah',
  'okay',
  'well',
  'just',
  'gonna',
  'what',
  'they',
  'then',
  'there',
  'from',
  'your',
  'some',
  'about',
  'like',
  'right',
  'because',
  'would',
  'could',
  'should',
  'really',
])
export function gap(text, word) {
  const candidates = [...text.matchAll(/[a-zA-Z]+(?:['’-][a-zA-Z]+)*/g)].filter(
    (m) => m[0].length >= 3 && !skip.has(m[0].toLowerCase()),
  )
  const picked = candidates.sort((a, b) => b[0].length - a[0].length)[0]
  if (!word && !picked) return null
  const answer = word || picked[0]
  const pos = word ? text.indexOf(word) : picked.index
  if (pos < 0) return null
  return { before: text.slice(0, pos), answer, after: text.slice(pos + answer.length) }
}
export function findLine(cues, at) {
  let lo = 0,
    hi = cues.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (cues[mid].start <= at) lo = mid + 1
    else hi = mid
  }
  const i = Math.max(0, lo - 1)
  return at >= cues[i].end && i + 1 < cues.length ? i + 1 : i
}
export const dialogue = [
  ['Did you leave your ticket at home?', 'leave', 'Bạn có để quên vé ở nhà không?'],
  ['No, I put it in my jacket pocket.', 'jacket', 'Không, mình bỏ nó vào túi áo khoác.'],
  ['Take a look under your seat.', 'seat', 'Nhìn dưới ghế của bạn xem.'],
  ['Here it is! Thanks for your help.', 'help', 'Đây rồi! Cảm ơn bạn đã giúp nhé.'],
].map(([text, word, vi]) => ({ text, word, vi }))
