export function normalizeRecall(word) {
  return word
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .replace(/\.$/, '')
    .trim()
}
