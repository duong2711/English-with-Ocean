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

const root = path.join(__dirname, '..');
const indexPath = path.join(root, 'index.html');
const sha = (buffer) => crypto.createHash('sha1').update(buffer).digest('hex').slice(0, 10);
const hashFile = (name) => sha(fs.readFileSync(path.join(root, name)));

const rootAssets = fs.readdirSync(root).filter((n) => /\.(js|css)$/.test(n)).sort();
const buildHash = sha(Buffer.from(rootAssets.map((n) => n + ':' + hashFile(n)).join('\n')));

function setParam(url, key, value) {
  const [base, hash = ''] = url.split('#');
  const [file, query = ''] = base.split('?');
  const params = query.split('&').filter((p) => p && !p.startsWith(key + '='));
  params.push(key + '=' + value);
  return file + '?' + params.join('&') + (hash ? '#' + hash : '');
}

const html = fs.readFileSync(indexPath, 'utf8');
const stamped = html.replace(/(<(?:script|link)\b[^>]*?\b(?:src|href)=")([^"#?]+\.(?:js|css))([^"]*)(")/g, (match, head, file, rest, tail) => {
  if (/^(?:[a-z]+:)?\/\//i.test(file) || !fs.existsSync(path.join(root, file))) return match;
  let url = file + rest;
  url = setParam(url, 'ldd-h', hashFile(file));
  if (file === 'ldd-ui-upgrade.js') url = setParam(url, 'ldd-build', buildHash);
  return head + url + tail;
});

if (process.argv.includes('--check')) {
  if (stamped !== html) { console.error('index.html cache stamps are stale: run node scripts/stamp-assets.cjs'); process.exit(1); }
  console.log('index.html cache stamps are current');
} else if (stamped !== html) {
  fs.writeFileSync(indexPath, stamped);
  console.log('index.html cache stamps updated (build ' + buildHash + ')');
} else console.log('index.html cache stamps already current');
