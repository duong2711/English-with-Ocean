#!/usr/bin/env node
/* Keeps browser caches honest without hand-editing ?v= strings.
 *  - every local <script src>/<link href> in index.html gets `ldd-h=<content hash of that file>`
 *  - the loader tag also gets `ldd-build=<hash of every root .js/.css>`, which ldd-ui-upgrade.js
 *    forwards to all assets it loads dynamically.
 * Usage: node scripts/stamp-assets.cjs          (rewrites index.html)
 *        node scripts/stamp-assets.cjs --check  (exit 1 if index.html is stale)
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = process.env.LDD_ASSET_ROOT || path.join(__dirname, '..');
const indexPath = path.join(root, 'index.html');
const sha = (buffer) => crypto.createHash('sha1').update(buffer).digest('hex').slice(0, 10);
const hashFile = (name) => sha(fs.readFileSync(path.join(root, name)));



function setParam(url, key, value) {
  const [base, hash = ''] = url.split('#');
  const [file, query = ''] = base.split('?');
  const params = query.split('&').filter((p) => p && !p.startsWith(key + '='));
  params.push(key + '=' + value);
  return file + '?' + params.join('&') + (hash ? '#' + hash : '');
}

// Dynamic loader hashes use the SHA-256 contract checked by regression tests.
// Process leaf references before their parent loader and compute the build from
// the resulting bytes, including in --check mode without writing any files.
const staged = new Map();
const readAsset = name => staged.has(name) ? staged.get(name) : fs.readFileSync(path.join(root, name));
for (const loader of ['ldd-ui-home-phonetics.js', 'ldd-ui-upgrade.js']) {
  if (!fs.existsSync(path.join(root, loader))) continue;
  const original = readAsset(loader).toString('utf8');
  const updated = original.replace(/(['"])([\w.-]+\.(?:js|css)\?[^'"\n]+)\1/g, (match, quote, url) => {
    const file = url.split('?')[0];
    if (file === loader || !fs.existsSync(path.join(root, file))) return match;
    const digest = crypto.createHash('sha256').update(readAsset(file)).digest('hex').slice(0, 10);
    return quote + setParam(url, 'ldd-h', digest) + quote;
  });
  if (updated !== original) staged.set(loader, Buffer.from(updated));
}
const rootAssets = fs.readdirSync(root).filter(n => /\.(js|css)$/.test(n)).sort();
const buildHash = sha(Buffer.from(rootAssets.map(n => n + ':' + sha(readAsset(n))).join('\n')));

const html = fs.readFileSync(indexPath, 'utf8');
const stamped = html.replace(/(<(?:script|link)\b[^>]*?\b(?:src|href)=")([^"#?]+\.(?:js|css))([^"]*)(")/g, (match, head, file, rest, tail) => {
  if (/^(?:[a-z]+:)?\/\//i.test(file) || !fs.existsSync(path.join(root, file))) return match;
  let url = file + rest;
  url = setParam(url, 'ldd-h', sha(readAsset(file)));
  if (file === 'ldd-ui-upgrade.js') url = setParam(url, 'ldd-build', buildHash);
  return head + url + tail;
});

if (process.argv.includes('--check')) {
  if (staged.size || stamped !== html) { console.error('index.html cache stamps are stale: run node scripts/stamp-assets.cjs'); process.exit(1); }
  console.log('index.html cache stamps are current');
} else if (staged.size || stamped !== html) {
  for (const [name, bytes] of staged) fs.writeFileSync(path.join(root, name), bytes);
  fs.writeFileSync(indexPath, stamped);
  console.log('index.html cache stamps updated (build ' + buildHash + ')');
} else console.log('index.html cache stamps already current');
