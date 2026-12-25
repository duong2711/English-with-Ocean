'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
const robots = fs.readFileSync(path.join(root, 'robots.txt'), 'utf8');
const homepage = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const exam = fs.readFileSync(path.join(root, 'kiem-tra-unit-3-lop-9.html'), 'utf8');

const locations = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1]);
const expectedLocations = [
  'https://lddenglish.page/',
  'https://lddenglish.page/kiem-tra-unit-3-lop-9.html'
];

test('XML sitemap contains only known, canonical public pages', () => {
  assert.match(sitemap, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(sitemap, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.match(sitemap, /<\/urlset>\s*$/);
  assert.equal(locations.length, expectedLocations.length, 'Sitemap should contain exactly the approved public URLs');
  assert.equal(new Set(locations).size, locations.length, 'Sitemap must not contain duplicate URLs');
  assert.deepEqual([...locations].sort(), [...expectedLocations].sort());
  assert.match(sitemap, /<lastmod>2026-12-25<\/lastmod>/);
  for (const forbidden of ['about-me', 'comic-upload', 'ldd-speaking-pilot', 'local_pronunciation', 'streak-flame-demo', 'skin-preview', 'nyan-redesign-demo']) {
    assert.ok(!sitemap.includes(forbidden), 'Internal, demo or noindex URL must not be listed: ' + forbidden);
  }
});

test('each sitemap URL has a matching canonical declaration', () => {
  assert.match(homepage, /<link rel="canonical" href="https:\/\/lddenglish\.page\/">/);
  assert.match(exam, /<link rel="canonical" href="https:\/\/lddenglish\.page\/kiem-tra-unit-3-lop-9\.html">/);
  assert.match(exam, /<meta name="description" content="[^"]{100,180}">/);
});

test('robots.txt advertises the public sitemap without blocking crawling', () => {
  assert.match(robots, /^User-agent: \*\s*Allow: \/\s*$/m);
  assert.match(robots, /Sitemap: https:\/\/lddenglish\.page\/sitemap\.xml/);
});
