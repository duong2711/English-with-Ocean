'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SITE_URL = process.env.LDD_SITE_URL || 'https://lddenglish.page/';
const LOCAL_ORIGIN = 'https://ldd-local.invalid';
const LOCAL_BASE = new URL(LOCAL_ORIGIN + '/');
const LIVE_BASE = new URL(SITE_URL);

function isIgnorableReference(value) {
  const ref = String(value || '').trim();
  return !ref || ref.startsWith('#') ||
    /^(?:data:|blob:|javascript:|mailto:|tel:|about:)/i.test(ref) ||
    /^var\(/i.test(ref);
}

function getTagAssets(html, baseUrl) {
  const assets = [];
  const tags = /<(script|img|source|audio|video|iframe|link)\b[^>]*>/gi;
  let tagMatch;

  while ((tagMatch = tags.exec(html))) {
    const tagName = tagMatch[1].toLowerCase();
    const tag = tagMatch[0];
    const attribute = tagName === 'link' ? 'href' : 'src';
    const attrMatch = tag.match(attribute === 'href'
      ? /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i
      : /\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const reference = attrMatch?.[1] ?? attrMatch?.[2];
    if (!reference || isIgnorableReference(reference)) continue;

    let url;
    try {
      url = new URL(reference.trim(), baseUrl);
    } catch {
      continue;
    }

    let kind = 'resource';
    if (tagName === 'script') kind = 'script';
    else if (tagName === 'img') kind = 'image';
    else if (['source', 'audio', 'video'].includes(tagName)) kind = 'media';
    else if (tagName === 'iframe') kind = 'document';
    else if (/\.css$/i.test(url.pathname)) kind = 'css';

    assets.push({ url: url.href, kind, from: baseUrl.href });

    let url;
    try {
      url = new URL(attrMatch[2].trim(), baseUrl);
    } catch {
      continue;
    }

    let kind = 'resource';
    if (tagName === 'script') kind = 'script';
    else if (tagName === 'img') kind = 'image';
    else if (['source', 'audio', 'video'].includes(tagName)) kind = 'media';
    else if (tagName === 'iframe') kind = 'document';
    else if (/\.css$/i.test(url.pathname)) kind = 'css';

    assets.push({ url: url.href, kind, from: baseUrl.href });
  }

  return assets;
}

function getCssAssets(css, baseUrl) {
  const assets = [];
  const urlPattern = /url\(\s*(?:(["'])(.*?)\1|([^)]*?))\s*\)/gi;
  let match;

  while ((match = urlPattern.exec(css))) {
    const raw = (match[2] !== undefined ? match[2] : match[3] || '').trim();
    if (isIgnorableReference(raw)) continue;
    try {
      const url = new URL(raw, baseUrl);
      const kind = /\.css$/i.test(url.pathname) ? 'css' : 'resource';
      assets.push({ url: url.href, kind, from: baseUrl.href });
    } catch {
      // Ignore malformed or non-URL CSS values; the browser handles those declarations.
    }
  }

  const importPattern = /@import\s+(?!url\()\s*(["'])(.*?)\1/gi;
  while ((match = importPattern.exec(css))) {
    const raw = match[2].trim();
    if (isIgnorableReference(raw)) continue;
    try {
      const url = new URL(raw, baseUrl);
      assets.push({ url: url.href, kind: 'css', from: baseUrl.href });
    } catch {
      // Ignore malformed imports.
    }
  }

  return assets;
}

function writeReport(title, lines, failures) {
  const report = [
    '# ' + title,
    '',
    ...lines.map(line => '- ' + line),
    '',
    failures.length ? '## Failed checks' : '## Result',
    ...(failures.length ? failures.map(item => '- ' + item) : ['- PASS: no missing local assets were found.']),
    ''
  ].join('\n');

  console.log(report);
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (summaryPath) fs.appendFileSync(summaryPath, report + '\n', 'utf8');
}

function resolveLocalReference(rawUrl, fromUrl) {
  let url;
  try {
    url = new URL(rawUrl, fromUrl);
  } catch {
    return null;
  }

  if (url.origin !== LOCAL_ORIGIN) return null;

  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return null;
  }

  const relative = pathname.replace(/^\/+/, '') || 'index.html';
  const filePath = path.resolve(ROOT, relative);
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    throw new Error('Reference escapes repository root: ' + rawUrl);
  }

  const publicUrl = new URL('/' + relative.split(path.sep).join('/'), LOCAL_BASE);
  return { filePath, publicUrl };
}

function checkLocalRepository() {
  const indexPath = path.join(ROOT, 'index.html');
  if (!fs.existsSync(indexPath)) {
    writeReport('LDD local asset integrity', [], ['index.html is missing from the repository root']);
    process.exitCode = 1;
    return;
  }

  const html = fs.readFileSync(indexPath, 'utf8');
  const failures = [];
  const seen = new Set();
  const queue = getTagAssets(html, LOCAL_BASE);
  let checked = 0;
  let cssChecked = 0;

  if (!html.includes('id="site-header"') || !html.includes('scriptphonetics.js')) {
    failures.push('The main page is missing a required application marker (site header or core script reference).');
  }

  while (queue.length) {
    const asset = queue.shift();
    const local = resolveLocalReference(asset.url, new URL(asset.from));
    if (!local) continue;

    const key = local.filePath;
    if (seen.has(key)) continue;
    seen.add(key);

    if (!fs.existsSync(local.filePath)) {
      failures.push('Missing local asset: ' + path.relative(ROOT, local.filePath));
      continue;
    }

    let stat;
    try {
      stat = fs.statSync(local.filePath);
    } catch (error) {
      failures.push('Cannot inspect local asset ' + path.relative(ROOT, local.filePath) + ': ' + error.message);
      continue;
    }
    if (!stat.isFile()) {
      failures.push('Referenced asset is not a file: ' + path.relative(ROOT, local.filePath));
      continue;
    }

    checked++;
    if (asset.kind === 'css' || /\.css$/i.test(local.filePath)) {
      cssChecked++;
      const css = fs.readFileSync(local.filePath, 'utf8');
      queue.push(...getCssAssets(css, local.publicUrl));
    }

    if (checked > 3000) {
      failures.push('Stopped after 3,000 references to prevent an accidental reference loop.');
      break;
    }
  }

  writeReport(
    'LDD local asset integrity',
    [
      'Repository root: ' + ROOT,
      'Unique local files checked: ' + checked,
      'CSS files parsed for nested url()/@import references: ' + cssChecked,
      'External CDN references are intentionally not checked in local mode.'
    ],
    failures
  );

  if (failures.length) process.exitCode = 1;
}

async function checkLiveSite() {
  const failures = [];
  const seen = new Set();
  let checked = 0;
  let cssChecked = 0;

  let homeResponse;
  let html;
  try {
    homeResponse = await fetch(LIVE_BASE.href, {
      redirect: 'follow',
      cache: 'no-store',
      signal: AbortSignal.timeout(30000),
      headers: { 'cache-control': 'no-cache' }
    });
    if (!homeResponse.ok) {
      throw new Error('HTTP ' + homeResponse.status + ' ' + homeResponse.statusText);
    }
    html = await homeResponse.text();
  } catch (error) {
    writeReport('LDD production site monitor', ['URL: ' + LIVE_BASE.href], ['Homepage request failed: ' + error.message]);
    process.exitCode = 1;
    return;
  }

  if (!html.includes('id="site-header"')) {
    failures.push('Production HTML does not contain the expected #site-header element.');
  }
  if (!html.includes('scriptphonetics.js')) {
    failures.push('Production HTML does not reference the main application script.');
  }

  const queue = getTagAssets(html, new URL(homeResponse.url || LIVE_BASE.href));
  const maxAssets = 3000;

  while (queue.length) {
    const batch = queue.splice(0, 8);
    await Promise.all(batch.map(async asset => {
      let url;
      try {
        url = new URL(asset.url, asset.from);
      } catch {
        return;
      }
      if (url.origin !== LIVE_BASE.origin) return;

      const key = url.href;
      if (seen.has(key)) return;
      seen.add(key);

      try {
        const response = await fetch(url.href, {
          redirect: 'follow',
          cache: 'no-store',
          signal: AbortSignal.timeout(20000),
          headers: { 'cache-control': 'no-cache' }
        });

        if (!response.ok) {
          failures.push('HTTP ' + response.status + ': ' + url.pathname + url.search);
          try { await response.body?.cancel(); } catch {}
          return;
        }

        checked++;
        if (asset.kind === 'css' || /\.css$/i.test(url.pathname)) {
          cssChecked++;
          const css = await response.text();
          const cssBase = new URL(response.url || url.href);
          queue.push(...getCssAssets(css, cssBase));
        } else {
          try { await response.body?.cancel(); } catch {}
        }
      } catch (error) {
        failures.push('Request failed: ' + url.pathname + url.search + ' — ' + error.message);
      }
    }));

    if (checked + failures.length > maxAssets) {
      failures.push('Stopped after the 3,000-reference safety limit.');
      break;
    }
  }

  writeReport(
    'LDD production site monitor',
    [
      'Production URL: ' + LIVE_BASE.href,
      'Homepage HTTP status: ' + homeResponse.status,
      'Unique same-origin assets checked: ' + checked,
      'CSS files parsed for nested url()/@import references: ' + cssChecked,
      'Third-party CDN/API availability and JavaScript interaction flows are outside this smoke check.'
    ],
    failures
  );

  if (failures.length) process.exitCode = 1;
}

async function main() {
  if (process.argv.includes('--live')) {
    await checkLiveSite();
  } else {
    checkLocalRepository();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
