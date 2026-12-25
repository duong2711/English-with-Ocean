'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
const robots = fs.readFileSync(path.join(root, 'robots.txt'), 'utf8');
const urls = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1]);

test('XML sitemap lists unique public pages using the sitemap protocol', () => {
  assert.match(sitemap, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(sitemap, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.match(sitemap, /<\/urlset>\s*$/);
  assert.ok(urls.length >= 160, 'Sitemap should include the generated vocabulary landing pages');
  assert.equal(new Set(urls).size, urls.length, 'Sitemap must not contain duplicate URLs');
  assert.ok(urls.includes('https://lddenglish.page/'));
  assert.ok(urls.includes('https://lddenglish.page/kiem-tra-unit-3-lop-9.html'));
  for (const forbidden of ['about-me', 'comic-upload', 'ldd-speaking-pilot', 'local_pronunciation', 'streak-flame-demo', 'skin-preview', 'nyan-redesign-demo']) {
    assert.ok(!sitemap.includes(forbidden), 'Internal, demo or noindex URL must not be listed: ' + forbidden);
  }
});

test('robots.txt advertises the public sitemap without blocking crawling', () => {
  assert.match(robots, /^User-agent: \*\s*Allow: \/\s*$/m);
  assert.match(robots, /Sitemap: https:\/\/lddenglish\.page\/sitemap\.xml/);
});
