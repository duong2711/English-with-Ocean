// Extract only plain text. Neither execute the existing site nor embed image URLs.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { parse } from 'acorn'
const destination = new URL('../generated/', import.meta.url)
await mkdir(destination, { recursive: true })
function property(node, name) {
  return node.properties.find((p) => p.key?.name === name || p.key?.value === name)?.value
}
function field(node, key) {
  const value = property(node, key)
  if (!value) return ''
  if (value.type === 'Literal') return String(value.value).trim()
  if (value.type === 'TemplateLiteral' && !value.expressions.length)
    return value.quasis[0].value.cooked.trim()
  throw Error('Expected static text in ' + key)
}
const summary = []
for (const id of ['topics', ...Array.from({ length: 12 }, (_, i) => 'grade' + (i + 1))]) {
  const source = await readFile(new URL('../../' + id + '-data.js', import.meta.url), 'utf8')
  const ast = parse(source, { ecmaVersion: 'latest' })
  const variable = id === 'topics' ? 'KID_TOPICS' : id.toUpperCase() + '_UNITS'
  const list = ast.body.flatMap((x) => x.declarations || []).find((x) => x.id?.name === variable)
    ?.init?.elements
  if (!list?.length) throw Error('Could not read ' + id)
  const units = list.map((unit, i) => {
    const words = property(unit, 'words').elements.map((item) => {
      const [en, ipa, vi, ex, tr] = ['en', 'ipa', 'vi', 'ex', 'trVi'].map((k) => field(item, k))
      if (!en || !vi) throw Error('Missing word in ' + id + ' / ' + i)
      return { en, ipa, vi, ex, tr }
    })
    return {
      id: field(unit, 'id'),
      title: field(unit, 'title'),
      subtitle: field(unit, 'titleVi'),
      words,
    }
  })
  const count = units.reduce((sum, u) => sum + u.words.length, 0)
  await writeFile(new URL(id + '.json', destination), JSON.stringify(units))
  summary.push({ id, units: units.length, count })
}
console.table(summary)
console.log(
  'Total cards',
  summary.reduce((sum, u) => sum + u.count, 0),
)

// Keep the signed Vimeo links and the *original* symbol keys together. LDD uses
// "i" for /ɪ/, "i:" for /iː/ and ASCII "g" for /ɡ/. Words alone are ambiguous.
const { sounds } = await import('../app/learn/sounds.mjs')
const chart = await readFile(new URL('../../index.html', import.meta.url), 'utf8')
const videos = {}
for (const [tag] of chart.matchAll(/<div\s+class="ipa-symbol"[^>]*>/g)) {
  const symbol = tag.match(/data-symbol="([^"]+)"/)?.[1]
  const word = tag.match(/data-word="([^"]+)"/)?.[1]
  const url = tag.match(/data-video-src="([^"]+)"/)?.[1]
  const ipa = { i: 'ɪ', u: 'ʊ', g: 'ɡ' }[symbol] || symbol?.replace(':', 'ː')
  if (
    !ipa ||
    videos[ipa] ||
    !sounds.some((s) => s.ipa === ipa && s.word === word) ||
    !/^https:\/\/player\.vimeo\.com\/video\/\d+\?h=[a-f0-9]+$/.test(url || '')
  )
    throw Error('Check IPA data for ' + symbol)
  videos[ipa] = { symbol, url }
}
if (Object.keys(videos).length !== 44) throw Error('Incomplete IPA chart')
await writeFile(new URL('ipa.json', destination), JSON.stringify(videos))
