'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const phoneticsJs = fs.readFileSync(path.join(root, 'ldd-ui-home-phonetics.js'), 'utf8');
const phoneticsCss = fs.readFileSync(path.join(root, 'ldd-ui-home-phonetics.css'), 'utf8');
const entertainmentJs = fs.readFileSync(path.join(root, 'ldd-entertainment.js'), 'utf8');
const entertainmentCss = fs.readFileSync(path.join(root, 'ldd-entertainment.css'), 'utf8');
const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('Pronunciation heading uses the vocabulary hero structure and content hierarchy', () => {
  assert.match(phoneticsJs, /heading\.className = 'ldd-phonetics-heading ldd-vocab-hero'/);
  assert.doesNotMatch(phoneticsJs, /icon\\.className = 'ldd-vocab-hero-icon'/);
  assert.match(phoneticsJs, /ldd-vocab-hero-kicker/);
  assert.match(phoneticsJs, /LUYỆN PHÁT ÂM/);
  assert.match(phoneticsJs, /Học bảng IPA, nghe mẫu phát âm và ghi âm/);
  assert.match(phoneticsJs, /IPA · Video · Ghi âm/);
  assert.match(phoneticsCss, /\.ldd-phonetics-heading\.ldd-vocab-hero\s*\{[^}]*grid-template-columns: 58px minmax\(0, 1fr\) auto/s);
  assert.match(phoneticsCss, /@media \(max-width:760px\)[\s\S]*?\.ldd-phonetics-heading \.ldd-phonetics-badge\s*\{[^}]*grid-column: 2/s);
});

test('Entertainment heading is wrapped as a vocabulary hero without duplicating the original title', () => {
  assert.match(entertainmentJs, /function addEntertainmentHero\(tab, home\)/);
  assert.match(entertainmentJs, /ldd-vocab-hero ldd-entertainment-hero/);
  assert.doesNotMatch(entertainmentJs, /ldd-vocab-hero-icon/);
  assert.match(entertainmentJs, /copy\.append\(kicker, title, desc\)/);
  assert.match(entertainmentJs, /tab\.insertBefore\(hero, home\)/);
  assert.match(entertainmentJs, /if \(tab && home\) addEntertainmentHero\(tab, home\)/);
  assert.match(entertainmentCss, /#tab-giai-tri \.ldd-entertainment-hero-badge/);
  assert.match(entertainmentCss, /#tab-giai-tri\.ldd-film-is-watching > \.ldd-entertainment-hero\s*\{\s*display: none !important;/);
});

test('Pronunciation and entertainment hero assets are cache-busted through the UI loader', () => {
  assert.match(loader, /ldd-ui-home-phonetics\.css\?v=[^']+&hero=20261218-v1/);
  assert.match(loader, /ldd-ui-home-phonetics\.js\?v=[^']+&hero=20261218-v1/);
  assert.match(loader, /ldd-entertainment\.css\?v=[^']+&hero=20261218-v1/);
  assert.match(loader, /ldd-entertainment\.js\?v=[^']+&hero=20261218-v1/);
  assert.ok(html.includes('&hero=20261218-v2'));
});
