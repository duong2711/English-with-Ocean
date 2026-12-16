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

function getEntryAssetRefs(html, baseUrl) {
  const base = new URL(baseUrl);
  return Array.from(new Set(getTagAssets(html, base)
    .filter(asset => asset.kind === 'script' || asset.kind === 'css')
    .map(asset => {
      const url = new URL(asset.url, asset.from);
      return url.origin === base.origin ? url.pathname + url.search : null;
    })
    .filter(Boolean))).sort();
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function readLiveEntryAsset(html, baseUrl, filename) {
  const base = new URL(baseUrl);
  const asset = getTagAssets(html, base).find(item => {
    const url = new URL(item.url, item.from);
    return url.origin === base.origin && url.pathname.endsWith('/' + filename);
  });
  if (!asset) throw new Error('Production HTML does not reference ' + filename);

  const url = new URL(asset.url, asset.from);
  const response = await fetch(url.href, {
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(30000),
    headers: { 'cache-control': 'no-cache' }
  });
  if (!response.ok) throw new Error(filename + ' returned HTTP ' + response.status);
  return { url: url.href, text: await response.text() };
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
  const localHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const expectedEntryRefs = getEntryAssetRefs(localHtml, LOCAL_BASE);
  let observedEntryRefs = [];

  try {
    // GitHub Pages deployment and the production smoke job run in parallel.
    // Revalidate the homepage until it serves the exact cache-busted entry
    // assets from the checked-out main branch, rather than accepting an older
    // but still healthy HTML page.
    for (let attempt = 0; attempt < 24; attempt++) {
      const probeUrl = new URL(LIVE_BASE.href);
      probeUrl.searchParams.set('__ldd_health_probe', Date.now() + '-' + attempt);
      homeResponse = await fetch(probeUrl.href, {
        redirect: 'follow',
        cache: 'no-store',
        signal: AbortSignal.timeout(30000),
        headers: { 'cache-control': 'no-cache' }
      });
      if (!homeResponse.ok) {
        throw new Error('HTTP ' + homeResponse.status + ' ' + homeResponse.statusText);
      }
      html = await homeResponse.text();
      observedEntryRefs = getEntryAssetRefs(html, new URL(homeResponse.url || LIVE_BASE.href));
      const missingEntryRefs = expectedEntryRefs.filter(ref => !observedEntryRefs.includes(ref));
      if (!missingEntryRefs.length) break;
      if (attempt < 23) await sleep(5000);
    }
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

  const missingEntryRefs = expectedEntryRefs.filter(ref => !observedEntryRefs.includes(ref));
  if (missingEntryRefs.length) {
    failures.push(
      'Production HTML is still serving entry assets from an older deployment. Missing current refs: ' +
      missingEntryRefs.join(', ') +
      '. Current production refs: ' + observedEntryRefs.join(', ')
    );
  }

  const liveBase = new URL(homeResponse.url || LIVE_BASE.href);
  const queue = getTagAssets(html, liveBase);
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

  // Confirm that the live entry points contain the expected runtime fixes;
  // a 200 response alone is not enough to prove the browser received them.
  if (!missingEntryRefs.length) {
    try {
      const appJs = await readLiveEntryAsset(html, liveBase, 'scriptphonetics.js');
      const upgradeJs = await readLiveEntryAsset(html, liveBase, 'ldd-ui-upgrade.js');
      const baseCss = await readLiveEntryAsset(html, liveBase, 'stylephonetics.css');
      const menuCss = await readLiveEntryAsset(html, liveBase, 'ldd-lucian-menu.css');

      if (!appJs.text.includes('document.body.appendChild(accountMenu)') ||
          !appJs.text.includes("style.setProperty('top', top + 'px', 'important')") ||
          !appJs.text.includes("classList.add('ldd-account-menu-open')") ||
          !appJs.text.includes('window.visualViewport')) {
        failures.push('The live scriptphonetics.js is missing the cross-browser account-menu state/viewport fix.');
      }
      if (menuCss.text.includes(':has(#account-menu.open)') ||
          !menuCss.text.includes('body.ldd-account-menu-open #account-burger')) {
        failures.push('The live Lucian menu stylesheet still depends on :has() for account-menu state.');
      }
      if (!baseCss.text.includes('html body #account-menu.account-menu') ||
          !baseCss.text.includes('z-index: 2147483647 !important;')) {
        failures.push('The live stylephonetics.css is missing the global account-menu priority rule.');
      }

      const quickLookupCssRef = upgradeJs.text.match(/ldd-quick-lookup\.css\?v=[^'"]+/);
      const quickLookupJsRef = upgradeJs.text.match(/ldd-quick-lookup\.js\?v=[^'"]+/);
      if (!quickLookupCssRef || !quickLookupJsRef) {
        failures.push('The live UI loader does not request both quick-lookup assets.');
      } else {
        const quickLookupCssUrl = new URL(quickLookupCssRef[0], upgradeJs.url);
        const quickLookupJsUrl = new URL(quickLookupJsRef[0], upgradeJs.url);
        const [quickLookupCssResponse, quickLookupJsResponse] = await Promise.all([
          fetch(quickLookupCssUrl.href, {
            redirect: 'follow',
            cache: 'no-store',
            signal: AbortSignal.timeout(30000),
            headers: { 'cache-control': 'no-cache' }
          }),
          fetch(quickLookupJsUrl.href, {
            redirect: 'follow',
            cache: 'no-store',
            signal: AbortSignal.timeout(30000),
            headers: { 'cache-control': 'no-cache' }
          })
        ]);
        if (!quickLookupCssResponse.ok || !quickLookupJsResponse.ok) {
          failures.push('A live quick-lookup asset returned a non-success HTTP response.');
        } else {
          const [quickLookupCss, quickLookupJs] = await Promise.all([
            quickLookupCssResponse.text(),
            quickLookupJsResponse.text()
          ]);
          if (!quickLookupCss.includes('body > .ldd-quick-lookup-overlay') ||
              !quickLookupCss.includes('z-index: 2147483647 !important;') ||
              quickLookupCss.includes('#account-area:has(') ||
              !quickLookupCss.includes('.ldd-quick-lookup-frame-rainbow-spark')) {
            failures.push('The live quick-lookup stylesheet is missing its overlay or :has()-free frame fix.');
          }
          if (!quickLookupJs.includes('function syncAccountFrame()') ||
              !quickLookupJs.includes('new MutationObserver(syncAccountFrame)')) {
            failures.push('The live quick-lookup script is missing the account-frame class synchronizer.');
          }
        }
      }
    } catch (error) {
      failures.push('Could not verify the live account/lookup runtime assets: ' + error.message);
    }
  }

  writeReport(
    'LDD production site monitor',
    [
      'Production URL: ' + LIVE_BASE.href,
      'Homepage HTTP status: ' + homeResponse.status,
      'Unique same-origin assets checked: ' + checked,
      'CSS files parsed for nested url()/@import references: ' + cssChecked,
      'Entry asset versions match the checked-out main branch: ' + (missingEntryRefs.length ? 'NO' : 'YES'),
      'Entry assets: ' + observedEntryRefs.join(', '),
      'Third-party CDN/API availability and interactive rendering are checked separately.'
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
