'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.css'), 'utf8');
const app = fs.readFileSync(path.join(root, 'scriptphonetics.js'), 'utf8');

test('homepage exposes descriptive search and social metadata', () => {
  assert.match(html, /<title>LDD English \| Nền tảng tự học tiếng Anh<\/title>/);
  const description = html.match(/<meta name="description" content="([^"]+)">/);
  assert.ok(description, 'A unique page description must exist');
  assert.ok(description[1].length >= 100 && description[1].length <= 180,
    'The page description should be concise and descriptive');
  assert.match(html, /<link rel="canonical" href="https:\/\/lddenglish\.page\/">/);
  for (const property of ['og:site_name', 'og:type', 'og:title', 'og:description', 'og:url', 'og:locale']) {
    assert.match(html, new RegExp('<meta property="' + property.replace(':', '\\:') + '"'));
  }
  for (const name of ['twitter:card', 'twitter:title', 'twitter:description']) {
    assert.match(html, new RegExp('<meta name="' + name.replace(':', '\\:') + '"'));
  }
  const jsonLd = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(jsonLd, 'A structured WebSite description must exist');
  const structured = JSON.parse(jsonLd[1]);
  assert.equal(structured['@type'], 'WebSite');
  assert.equal(structured.url, 'https://lddenglish.page/');
  assert.equal(structured.inLanguage, 'vi');
});

test('keyboard users can skip directly to the current login or learning content', () => {
  const bodyStart = html.indexOf('<body>');
  const loginSkip = html.indexOf('class="ldd-skip-link ldd-skip-link-login" href="#auth-container"');
  const appSkip = html.indexOf('class="ldd-skip-link ldd-skip-link-app" href="#inside"');
  const header = html.indexOf('<header id="site-header">');
  assert.ok(bodyStart >= 0 && loginSkip > bodyStart && appSkip > loginSkip && header > appSkip,
    'Skip links must be the first interactive targets before the site header');
  assert.match(html, /<div id="auth-container" tabindex="-1">/);
  assert.match(html, /<div id="inside" role="main" aria-label="Nội dung chính" tabindex="-1">/);
  assert.match(html, /<nav class="header-tabs" id="header-tabs-nav" aria-label="Điều hướng chính">/);
  assert.match(html, /body:not\(\.ldd-authenticated\) #header-tabs-nav/);
});

test('skip links are visually hidden until focused, theme-aware and motion-safe', () => {
  assert.match(css, /\.ldd-skip-link\s*\{[\s\S]*?min-height:\s*44px;[\s\S]*?opacity:\s*0;[\s\S]*?pointer-events:\s*none;/);
  assert.match(css, /\.ldd-skip-link:focus-visible\s*\{[\s\S]*?opacity:\s*1;[\s\S]*?pointer-events:\s*auto;/);
  assert.match(css, /body:not\(\.ldd-authenticated\) \.ldd-skip-link-app,[\s\S]*?body\.ldd-authenticated \.ldd-skip-link-login\s*\{\s*display:\s*none;/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.ldd-skip-link\s*\{\s*transition:\s*none;/);
});


test('account menu triggers expose and synchronize their expanded state', () => {
  assert.match(html, /id="account-trigger" class="account-trigger" aria-controls="account-menu" aria-expanded="false"/);
  assert.match(html, /id="account-burger" class="account-burger" aria-label="Menu tài khoản" aria-controls="account-menu" aria-expanded="false"/);
  assert.match(html, /id="account-menu" class="account-menu" aria-hidden="true"/);
  assert.match(app, /function syncAccountMenuOpenState\(\)[\s\S]*?accountMenu\.setAttribute\('aria-hidden', open \? 'false' : 'true'\)[\s\S]*?trigger\.setAttribute\('aria-expanded', String\(open\)\)/);
  assert.match(app, /function closeAccountMenu\(\)[\s\S]*?syncAccountMenuOpenState\(\)/);
  assert.match(app, /accountMenu\.classList\.add\('open'\)[\s\S]*?syncAccountMenuOpenState\(\)/);
});

test('Escape closes the account menu and restores focus to its opener', () => {
  assert.match(app, /let accountMenuOpener = null/);
  assert.match(app, /accountMenuOpener = e\.currentTarget \|\| null/);
  assert.match(app, /event\.key !== 'Escape'[\s\S]*?closeAccountMenu\(\)[\s\S]*?opener\.focus\(\{ preventScroll: true \}\)/);
  assert.match(app, /syncAccountMenuOpenState\(\)[\s\S]*?trigger\.setAttribute\('aria-expanded', String\(open\)\)/);
});
