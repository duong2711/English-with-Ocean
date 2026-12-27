const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'ldd-cdn-media.js'), 'utf8');
const window = {};
vm.runInNewContext(source, { window, URL, URLSearchParams });
const toCdnUrl = window.LDDMedia.toCdnUrl;

test('B2 bucket URLs are still rewritten to the CDN, in every casing and position', () => {
  assert.equal(toCdnUrl('https://f000.backblazeb2.com/file/lddenglish/a/b.mp3?x=1'), 'https://cdn.lddenglish.page/a/b.mp3?x=1');
  assert.equal(toCdnUrl('HTTPS://F1.BACKBLAZEB2.COM/FILE/lddenglish/x'), 'HTTPS://F1.BACKBLAZEB2.COM/FILE/lddenglish/x'.replace(/https?:\/\/[^/]+\.backblazeb2\.com\/file\/lddenglish/i, 'https://cdn.lddenglish.page'));
  assert.equal(
    toCdnUrl('<img src="https://f2.backblazeb2.com/file/lddenglish/p.png"> https://f3.backblazeb2.com/file/lddenglish'),
    '<img src="https://cdn.lddenglish.page/p.png"> https://cdn.lddenglish.page');
});

test('anything else is returned untouched, including look-alikes and non-strings', () => {
  for (const value of ['', 'plain', '<div><img src="/a.png"></div>', 'backblazeb2.com mention only',
    'https://f2.backblazeb2.com/file/other/x']) assert.equal(toCdnUrl(value), value);
  assert.equal(toCdnUrl('https://f2.backblazeb2.com/file/lddenglishX/x'), 'https://f2.backblazeb2.com/file/lddenglishX/x');
  assert.equal(toCdnUrl(null), null);
  assert.equal(toCdnUrl(undefined), undefined);
  assert.equal(toCdnUrl(42), 42);
});
