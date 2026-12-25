'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
const baseUrl = 'https://lddenglish.page';
const urls = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1]);

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

test('expanded sitemap lists canonical public pages generated from lesson data', () => {
  assert.match(sitemap, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(sitemap, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.match(sitemap, /<\/urlset>\s*$/);
  assert.ok(urls.length >= 160, 'Sitemap should include the public vocabulary directory and its content pages');
  assert.equal(new Set(urls).size, urls.length, 'Sitemap URLs must be unique');
  assert.ok(urls.includes(baseUrl + '/'));
  assert.ok(urls.includes(baseUrl + '/kiem-tra-unit-3-lop-9.html'));
  for (const forbidden of ['about-me', 'comic-upload', 'ldd-speaking-pilot', 'local_pronunciation', 'streak-flame-demo', 'skin-preview', 'nyan-redesign-demo', 'admin', 'account', 'student']) {
    assert.ok(!sitemap.toLowerCase().includes(forbidden), 'Private, demo or noindex URL must not be listed: ' + forbidden);
  }
});

test('every generated page is linked from sitemap and declares its own canonical URL', () => {
  const generatedFiles = walk(path.join(root, 'tu-vung')).filter(file => file.endsWith('index.html'));
  assert.ok(generatedFiles.length >= 160, 'Expected substantial, data-backed SEO page coverage');
  const expected = new Set(generatedFiles.map(file => {
    const relative = path.relative(root, file).split(path.sep).join('/');
    return baseUrl + '/' + relative.replace(/index\.html$/, '');
  }));
  for (const url of expected) assert.ok(urls.includes(url), 'Missing sitemap URL: ' + url);
  for (const file of generatedFiles) {
    const html = fs.readFileSync(file, 'utf8');
    const relative = path.relative(root, file).split(path.sep).join('/');
    const canonical = baseUrl + '/' + relative.replace(/index\.html$/, '');
    assert.ok(html.includes('<link rel="canonical" href="' + canonical + '">'), 'Missing canonical: ' + relative);
    assert.match(html, /<meta name="description" content="[^"]{50,160}">/, 'Missing unique description: ' + relative);
    assert.match(html, /<h1>/, 'Missing one main heading: ' + relative);
    assert.match(html, /<meta name="robots" content="index,follow">/);
  }
});

test('homepage and the existing public exam keep their canonical declarations', () => {
  const homepage = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const exam = fs.readFileSync(path.join(root, 'kiem-tra-unit-3-lop-9.html'), 'utf8');
  assert.match(homepage, /<link rel="canonical" href="https:\/\/lddenglish\.page\/">/);
  assert.match(exam, /<link rel="canonical" href="https:\/\/lddenglish\.page\/kiem-tra-unit-3-lop-9\.html">/);
});

test('robots.txt advertises the sitemap without blocking public crawling', () => {
  const robots = fs.readFileSync(path.join(root, 'robots.txt'), 'utf8');
  assert.match(robots, /^User-agent: \*\s*Allow: \/\s*$/m);
  assert.match(robots, /Sitemap: https:\/\/lddenglish\.page\/sitemap\.xml/);
});


test('public introduction pages are indexable descriptions, not copies of private app content', () => {
  const introPages = JSON.parse(fs.readFileSync(path.join(root, 'scripts', 'public-intro-pages.json'), 'utf8'));
  assert.equal(introPages.length, 16);
  for (const page of introPages) {
    const html = fs.readFileSync(path.join(root, page.path), 'utf8');
    const canonical = baseUrl + '/' + page.path.replace(/index\.html$/, '');
    assert.ok(html.includes('<link rel="canonical" href="' + canonical + '">'), 'Missing canonical: ' + page.path);
    assert.match(html, /<meta name="robots" content="index,follow">/, 'Page should be indexable: ' + page.path);
    assert.match(html, /<h1>/, 'Missing H1: ' + page.path);
    assert.match(html, /Đăng nhập để học và luyện tập/, 'Missing login CTA: ' + page.path);
    assert.match(html, /Phạm vi công khai/, 'Missing disclosure about public scope: ' + page.path);
    assert.doesNotMatch(html, /<script\s+src=/i, 'Introduction must not load app scripts: ' + page.path);
    assert.doesNotMatch(html, /<form\b|<input\b|supabase\.co|sb_publishable_[A-Za-z0-9_-]+/i, 'Introduction must not expose login/backend payloads: ' + page.path);
  }
});

test('the logged-out homepage links to the public discovery directory', () => {
  const homepage = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(homepage, /href="\/kham-pha\/">Khám phá các khu vực học tập công khai/);
  const testsIntro = fs.readFileSync(path.join(root, 'bai-kiem-tra', 'index.html'), 'utf8');
  assert.ok(testsIntro.includes('/kiem-tra-unit-3-lop-9.html'));
});


test('teacher identity and LDD English brand pages connect the person, aliases and platform', () => {
  function schemas(html) {
    return Array.from(html.matchAll(/<script type="application\\/ld\\+json">([\\s\\S]*?)<\\/script>/g), match => {
      const value = JSON.parse(match[1]);
      return Array.isArray(value) ? value : [value];
    }).flat();
  }

  const profilePath = path.join(root, 'le-dai-duong', 'index.html');
  const profileHtml = fs.readFileSync(profilePath, 'utf8');
  const profileUrl = baseUrl + '/le-dai-duong/';
  assert.ok(profileHtml.includes('<link rel="canonical" href="' + profileUrl + '">'));
  assert.match(profileHtml, /Thầy Lê Đại Dương/);
  assert.match(profileHtml, /Jerry Lê/);
  assert.match(profileHtml, /Jerry Lee/);
  assert.match(profileHtml, /người mất gốc/);
  assert.match(profileHtml, /người đi làm/);
  assert.match(profileHtml, /THCS/);
  assert.match(profileHtml, /THPT/);
  assert.match(profileHtml, /IELTS/);
  assert.match(profileHtml, /0988007529/);
  assert.match(profileHtml, /kiểm tra trình độ đầu vào miễn phí/);

  const profileSchema = schemas(profileHtml).find(item => item['@type'] === 'ProfilePage');
  assert.ok(profileSchema, 'Teacher page should expose ProfilePage structured data');
  assert.equal(profileSchema.mainEntity['@type'], 'Person');
  assert.equal(profileSchema.mainEntity.name, 'Lê Đại Dương');
  assert.deepEqual(profileSchema.mainEntity.alternateName, ['Jerry Lê', 'Jerry Lee']);
  assert.ok(profileSchema.mainEntity.sameAs.includes('https://www.facebook.com/le.jerry.271105'));
  assert.ok(profileSchema.mainEntity.sameAs.includes('https://www.tiktok.com/@ldd.english'));
  assert.ok(profileSchema.mainEntity.sameAs.includes('https://www.youtube.com/@ldd_english'));
  assert.equal(profileSchema.mainEntity.worksFor['@id'], baseUrl + '/#organization');

  const brandPath = path.join(root, 'ldd-english', 'index.html');
  const brandHtml = fs.readFileSync(brandPath, 'utf8');
  const brandUrl = baseUrl + '/ldd-english/';
  assert.ok(brandHtml.includes('<link rel="canonical" href="' + brandUrl + '">'));
  assert.match(brandHtml, /LDD English/);
  assert.match(brandHtml, /lddenglish/);
  assert.match(brandHtml, /thầy Lê Đại Dương/);
  assert.match(brandHtml, /0988007529/);
  const brandSchema = schemas(brandHtml).find(item => item['@type'] === 'EducationalOrganization');
  assert.ok(brandSchema, 'LDD English page should expose organization structured data');
  assert.equal(brandSchema.name, 'LDD English');
  assert.deepEqual(brandSchema.alternateName, ['LDD', 'lddenglish', 'ldd english']);
  assert.equal(brandSchema.founder['@id'], baseUrl + '/#person');
  assert.equal(brandSchema.telephone, '+84988007529');
});
