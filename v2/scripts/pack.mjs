import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
const out = 'dist'
await mkdir(out, { recursive: true })
async function pack(name) {
  const result = await build({
    plugins: [vue()],
    configFile: false,
    define: { 'process.env.NODE_ENV': '"production"' },
    build: {
      write: false,
      assetsInlineLimit: 1000000,
      lib: { entry: 'scripts/' + name + '.ts', formats: ['iife'], name: 'LddPreview' },
      minify: 'esbuild',
    },
  })
  const files = [result].flatMap((r) => (Array.isArray(r) ? r.flatMap((b) => b.output) : r.output))
  const js = files.find((i) => i.type === 'chunk').code
  const css = files
    .filter((i) => i.fileName.endsWith('.css'))
    .map((i) => i.source)
    .join('\n')
  return { js, css }
}
const licenses = await Promise.all(
  [
    '@fontsource-variable/nunito',
    '@fontsource-variable/bricolage-grotesque',
    '@fontsource/patrick-hand',
    'lucide-vue-next',
    'vue',
  ].map((name) => readFile('node_modules/' + name + '/LICENSE', 'utf8')),
)
const notice = licenses.join('\n').replaceAll('--', '- -')
const { js, css } = await pack('standalone')
const prelude =
  '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>LDD English · Sổ tay học tập</title>'
await writeFile(
  out + '/LDD-English-V2.html',
  prelude +
    '<style>' +
    css +
    '</style><body><div id="app"></div><script>' +
    js.replace(/<\/script/gi, '<\\/script') +
    '</script><!--' +
    notice +
    '--></body></html>',
)
const bridge = await pack('host')
await writeFile(out + '/bridge.js', bridge.js + '\n/*!' + notice.replaceAll('*/', '* /') + '*/')
if (process.argv.includes('--host')) {
  const source = await readFile('../index.html', 'utf8')
  if (!source.includes('</body>')) throw Error('Missing closing body')
  const preview = source.replace('</body>', '<script defer src="v2/dist/bridge.js"></script></body>')
  await writeFile('../ldd-notebook-preview.html', preview, { flag: 'wx' })
}
