#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const BASE_URL = 'https://lddenglish.page';
const OUTPUT_ROOT = path.join(ROOT, 'tu-vung');
const MODE_WRITE = process.argv.includes('--write');
const MODE_CHECK = process.argv.includes('--check');

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (char) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char];
  });
}

function normalizeText(value) {
  return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
}

function truncate(value, max) {
  const text = normalizeText(value);
  if (text.length <= max) return text;
  return text.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
}

function loadData(fileName, variableName) {
  const filePath = path.join(ROOT, fileName);
  const source = fs.readFileSync(filePath, 'utf8');
  const context = vm.createContext({});
  const script = new vm.Script(
    source + '\n;globalThis.__LDD_SEO_DATA__ = ' + variableName + ';',
    { filename: fileName }
  );
  script.runInContext(context, { timeout: 1500 });
  if (!Array.isArray(context.__LDD_SEO_DATA__)) {
    throw new Error(fileName + ' did not expose an array named ' + variableName);
  }
  return context.__LDD_SEO_DATA__;
}

function cleanWords(words) {
  return (Array.isArray(words) ? words : []).filter(function (word) {
    return word && normalizeText(word.en) && normalizeText(word.vi);
  });
}

function wordSlug(value) {
  return normalizeText(value).toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function wordListHtml(words) {
  return '<div class="word-list">' + words.map(function (word) {
    const ipa = normalizeText(word.ipa);
    const example = normalizeText(word.ex);
    const translation = normalizeText(word.trVi);
    return '<article class="word-card" id="tu-' + escapeHtml(wordSlug(word.en)) + '">' +
      '<div class="word-heading"><h3>' + escapeHtml(word.en) + '</h3>' +
      (ipa ? '<span class="ipa">' + escapeHtml(ipa) + '</span>' : '') + '</div>' +
      '<p class="meaning"><strong>Nghĩa:</strong> ' + escapeHtml(word.vi) + '</p>' +
      (example ? '<p class="example"><strong>Ví dụ:</strong> <span lang="en">' + escapeHtml(example) + '</span></p>' : '') +
      (translation ? '<p class="translation"><strong>Dịch:</strong> ' + escapeHtml(translation) + '</p>' : '') +
      '</article>';
  }).join('') + '</div>';
}

function canonicalFor(relativePath) {
  let route = '/' + relativePath.replace(/\\/g, '/');
  route = route.replace(/index\.html$/, '');
  return BASE_URL + route;
}

function renderPage(options) {
  const title = truncate(options.title, 68);
  const description = truncate(options.description, 158);
  const canonical = options.canonical;
  const crumbs = options.breadcrumbs || [];
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(function (crumb, index) {
      return {
        '@type': 'ListItem',
        position: index + 1,
        name: crumb.name,
        item: crumb.url
      };
    })
  };
  const pageSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: title,
    description: description,
    url: canonical,
    inLanguage: 'vi',
    isPartOf: { '@type': 'WebSite', name: 'LDD English', url: BASE_URL + '/' }
  };
  const schemaText = JSON.stringify([pageSchema, breadcrumbSchema]).replace(/</g, '\\u003c');
  const breadcrumbHtml = crumbs.map(function (crumb, index) {
    const final = index === crumbs.length - 1;
    return (index ? '<span class="crumb-sep" aria-hidden="true">›</span>' : '') +
      (final ? '<span aria-current="page">' + escapeHtml(crumb.name) + '</span>' :
        '<a href="' + escapeHtml(crumb.url) + '">' + escapeHtml(crumb.name) + '</a>');
  }).join('');
  return '<!doctype html>\n' +
    '<html lang="vi">\n<head>\n' +
    '  <meta charset="utf-8">\n' +
    '  <meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '  <title>' + escapeHtml(title) + '</title>\n' +
    '  <meta name="description" content="' + escapeHtml(description) + '">\n' +
    '  <meta name="robots" content="index,follow">\n' +
    '  <link rel="canonical" href="' + escapeHtml(canonical) + '">\n' +
    '  <meta property="og:site_name" content="LDD English">\n' +
    '  <meta property="og:type" content="website">\n' +
    '  <meta property="og:title" content="' + escapeHtml(title) + '">\n' +
    '  <meta property="og:description" content="' + escapeHtml(description) + '">\n' +
    '  <meta property="og:url" content="' + escapeHtml(canonical) + '">\n' +
    '  <meta property="og:locale" content="vi_VN">\n' +
    '  <meta name="twitter:card" content="summary">\n' +
    '  <meta name="twitter:title" content="' + escapeHtml(title) + '">\n' +
    '  <meta name="twitter:description" content="' + escapeHtml(description) + '">\n' +
    '  <script type="application/ld+json">' + schemaText + '</script>\n' +
    '  <style>\n' +
    '    :root{color-scheme:light;--ink:#172b4d;--muted:#5d6b82;--line:#dce4ef;--surface:#fff;--soft:#f4f7fb;--link:#2457a7}\n' +
    '    *{box-sizing:border-box}body{margin:0;background:var(--soft);color:var(--ink);font:16px/1.65 system-ui,-apple-system,"Segoe UI",sans-serif}\n' +
    '    a{color:var(--link);text-decoration:none}a:hover{text-decoration:underline}.shell{width:min(980px,calc(100% - 32px));margin:0 auto}\n' +
    '    .site-head{background:#fff;border-bottom:1px solid var(--line)}.head-inner{min-height:62px;display:flex;align-items:center;justify-content:space-between;gap:16px}\n' +
    '    .brand{font-weight:800;letter-spacing:.01em}.home-link{font-size:14px;font-weight:700}.breadcrumbs{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:18px 0;color:var(--muted);font-size:14px}\n' +
    '    .crumb-sep{color:#98a4b5}.content{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:clamp(20px,4vw,36px);margin:0 auto 28px}\n' +
    '    h1{font-size:clamp(27px,4vw,38px);line-height:1.2;letter-spacing:-.025em;margin:0 0 14px}h2{font-size:22px;line-height:1.3;margin:30px 0 14px}h3{font-size:18px;line-height:1.35;margin:0}\n' +
    '    .intro{font-size:17px;color:#35445d;margin:0 0 20px}.muted{color:var(--muted)}.word-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:16px}\n' +
    '    .word-card{min-width:0;padding:15px 16px;border:1px solid var(--line);border-radius:13px;background:#fff}.word-heading{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:7px 12px}\n' +
    '    .ipa{color:var(--muted);font-size:14px;font-family:ui-monospace,SFMono-Regular,Consolas,monospace}.meaning,.example,.translation{margin:8px 0 0}.example{color:#263a59}.translation{font-size:14px;color:var(--muted)}\n' +
    '    .unit-list,.topic-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:0;list-style:none}.unit-link,.topic-link{display:block;padding:14px 16px;background:#fff;border:1px solid var(--line);border-radius:12px;height:100%}\n' +
    '    .unit-link strong,.topic-link strong{display:block}.unit-link span,.topic-link span{display:block;color:var(--muted);font-size:14px;margin-top:3px}.unit-preview{border-top:1px solid var(--line);padding-top:18px;margin-top:22px}\n' +
    '    .cta{display:inline-flex;align-items:center;justify-content:center;min-height:44px;margin-top:22px;padding:10px 17px;border-radius:10px;background:#2457a7;color:#fff;font-weight:700}.site-foot{padding:10px 0 36px;text-align:center;color:var(--muted);font-size:13px}\n' +
    (options.publicIntro ?
      '    .intro-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;padding:0;list-style:none}.intro-card{display:block;height:100%;padding:16px;border:1px solid var(--line);border-radius:12px;background:#fff;color:var(--ink)}.intro-card strong{display:block}.intro-card span{display:block;margin-top:5px;color:var(--muted);font-size:14px}.feature-list{padding-left:1.25rem}.feature-list li+li{margin-top:8px}.access-note{margin-top:22px;padding:14px 16px;border:1px solid var(--line);border-radius:12px;background:var(--soft);color:var(--muted)}\\n' +
      '    @media(max-width:680px){.word-list,.unit-list,.topic-list,.intro-grid{grid-template-columns:1fr}.content{border-radius:14px}.head-inner{min-height:56px}}\\n' :
      '    @media(max-width:680px){.word-list,.unit-list,.topic-list{grid-template-columns:1fr}.content{border-radius:14px}.head-inner{min-height:56px}}\\n') +
    '  </style>\n</head>\n<body>\n' +
    '  <header class="site-head"><div class="shell head-inner"><a class="brand" href="' + BASE_URL + '/">LDD English</a><a class="home-link" href="' + BASE_URL + '/">Vào nền tảng học tập ↗</a></div></header>\n' +
    '  <div class="shell"><nav class="breadcrumbs" aria-label="Đường dẫn">' + breadcrumbHtml + '</nav></div>\n' +
    '  <main class="shell content">\n' + options.body + '\n' +
    '    <a class="cta" href="' + escapeHtml(options.ctaUrl || (BASE_URL + '/')) + '">' + escapeHtml(options.ctaLabel || 'Khám phá LDD English') + '</a>\n' +
    '  </main>\n' +
    '  <footer class="shell site-foot">LDD English · Tài liệu tự học tiếng Anh</footer>\n' +
    '</body>\n</html>\n';
}

function wordCountSummary(words) {
  return words.length + ' từ vựng';
}

function buildArtifacts() {
  const pages = new Map();
  const sitemapPaths = [];
  function add(relativePath, html) {
    if (pages.has(relativePath)) throw new Error('Duplicate generated path: ' + relativePath);
    pages.set(relativePath, html);
    sitemapPaths.push(canonicalFor(relativePath));
  }

  const gradeData = [];
  for (let grade = 1; grade <= 12; grade += 1) {
    gradeData.push({
      grade: grade,
      units: loadData('grade' + grade + '-data.js', 'GRADE' + grade + '_UNITS')
    });
  }
  const topics = loadData('topics-data.js', 'KID_TOPICS');

  const unitPages = new Set();
  gradeData.forEach(function (gradeRecord) {
    gradeRecord.units.forEach(function (unit) {
      const words = cleanWords(unit.words);
      if (gradeRecord.grade >= 3 && words.length >= 8) {
        unitPages.add(gradeRecord.grade + ':' + unit.number);
      }
    });
  });

  const gradeCards = gradeData.map(function (record) {
    const grade = record.grade;
    const publishedUnits = record.units.filter(function (unit) {
      return unitPages.has(grade + ':' + unit.number);
    }).length;
    return '<li><a class="unit-link" href="' + BASE_URL + '/tu-vung/lop-' + grade + '/">' +
      '<strong>Từ vựng lớp ' + grade + '</strong><span>' + record.units.length + ' Unit trong dữ liệu · ' +
      (grade <= 2 ? 'tổng hợp theo lớp' : publishedUnits + ' trang Unit chuyên sâu') + '</span></a></li>';
  }).join('');

  const topicCards = topics.map(function (topic) {
    return '<li><a class="topic-link" href="' + BASE_URL + '/tu-vung/chu-de/' + escapeHtml(topic.id) + '/">' +
      '<strong>' + escapeHtml(topic.title) + '</strong><span>' + wordCountSummary(cleanWords(topic.words)) + '</span></a></li>';
  }).join('');

  const mainBody = '<h1>Từ vựng tiếng Anh theo lớp và chủ đề</h1>' +
    '<p class="intro">Tra cứu từ vựng tiếng Anh theo chương trình lớp 1–12 hoặc theo các chủ đề quen thuộc. Mỗi mục từ có nghĩa tiếng Việt, phiên âm khi có dữ liệu và câu ví dụ để hỗ trợ ghi nhớ.</p>' +
    '<h2>Từ vựng theo lớp</h2><ul class="unit-list">' + gradeCards + '</ul>' +
    '<h2>Từ vựng theo chủ đề</h2><p class="muted">Các chủ đề từ vựng nền tảng dành cho người học nhỏ tuổi và người mới bắt đầu.</p><ul class="topic-list">' + topicCards + '</ul>';
  add('tu-vung/index.html', renderPage({
    title: 'Từ vựng tiếng Anh lớp 1–12 theo Unit và chủ đề | LDD English',
    description: 'Tra cứu từ vựng tiếng Anh lớp 1–12 theo Unit và 20 chủ đề quen thuộc, kèm nghĩa tiếng Việt, phiên âm IPA và câu ví dụ.',
    canonical: canonicalFor('tu-vung/index.html'),
    breadcrumbs: [{ name: 'Trang chủ', url: BASE_URL + '/' }, { name: 'Từ vựng', url: canonicalFor('tu-vung/index.html') }],
    body: mainBody
  }));

  gradeData.forEach(function (record) {
    const grade = record.grade;
    const units = record.units;
    const unitSections = units.map(function (unit) {
      const words = cleanWords(unit.words);
      const unitKey = grade + ':' + unit.number;
      const unitPath = 'tu-vung/lop-' + grade + '/unit-' + unit.number + '/index.html';
      const unitUrl = canonicalFor(unitPath);
      if (unitPages.has(unitKey)) {
        return '<li><a class="unit-link" href="' + escapeHtml(unitUrl) + '">' +
          '<strong>Unit ' + unit.number + ': ' + escapeHtml(unit.titleVi || unit.title || '') + '</strong>' +
          '<span>' + escapeHtml(unit.title || '') + ' · ' + wordCountSummary(words) + '</span></a></li>';
      }
      return '<li><div class="unit-link"><strong>Unit ' + unit.number + ': ' +
        escapeHtml(unit.titleVi || unit.title || '') + '</strong><span>' +
        escapeHtml(unit.title || '') + ' · ' + wordCountSummary(words) + ' · Nội dung được tổng hợp tại trang lớp.</span></div></li>';
    }).join('');

    let groupedContent = '';
    if (grade <= 2) {
      groupedContent = units.map(function (unit) {
        const words = cleanWords(unit.words);
        return '<section class="unit-preview"><h2>Unit ' + unit.number + ': ' +
          escapeHtml(unit.titleVi || unit.title || '') + '</h2><p class="muted">' +
          escapeHtml(unit.title || '') + ' · ' + wordCountSummary(words) + '</p>' +
          wordListHtml(words) + '</section>';
      }).join('');
    } else {
      groupedContent = units.filter(function (unit) {
        return !unitPages.has(grade + ':' + unit.number);
      }).map(function (unit) {
        const words = cleanWords(unit.words);
        return '<section class="unit-preview"><h2>Unit ' + unit.number + ': ' +
          escapeHtml(unit.titleVi || unit.title || '') + '</h2><p class="muted">' +
          escapeHtml(unit.title || '') + ' · ' + wordCountSummary(words) + '</p>' +
          wordListHtml(words) + '</section>';
      }).join('');
    }

    const totalWords = units.reduce(function (sum, unit) { return sum + cleanWords(unit.words).length; }, 0);
    const body = '<h1>Từ vựng tiếng Anh lớp ' + grade + ' theo Unit</h1>' +
      '<p class="intro">Tổng hợp ' + totalWords + ' mục từ trong ' + units.length +
      ' Unit theo chủ đề của lớp ' + grade + '. Mỗi từ hiển thị nghĩa tiếng Việt và câu ví dụ; phiên âm được bổ sung khi có trong dữ liệu.</p>' +
      '<h2>Danh sách Unit</h2><ul class="unit-list">' + unitSections + '</ul>' +
      (groupedContent ? '<h2>Nội dung từ vựng tổng hợp</h2>' + groupedContent : '');
    add('tu-vung/lop-' + grade + '/index.html', renderPage({
      title: 'Từ vựng tiếng Anh lớp ' + grade + ' theo Unit | LDD English',
      description: 'Tổng hợp từ vựng tiếng Anh lớp ' + grade + ' theo ' + units.length +
        ' Unit, kèm nghĩa tiếng Việt, phiên âm và câu ví dụ để ôn tập.',
      canonical: canonicalFor('tu-vung/lop-' + grade + '/index.html'),
      breadcrumbs: [
        { name: 'Trang chủ', url: BASE_URL + '/' },
        { name: 'Từ vựng', url: canonicalFor('tu-vung/index.html') },
        { name: 'Lớp ' + grade, url: canonicalFor('tu-vung/lop-' + grade + '/index.html') }
      ],
      body: body
    }));

    units.forEach(function (unit) {
      const words = cleanWords(unit.words);
      if (grade < 3 || words.length < 8) return;
      const unitPath = 'tu-vung/lop-' + grade + '/unit-' + unit.number + '/index.html';
      const unitUrl = canonicalFor(unitPath);
      const titleSubject = normalizeText(unit.titleVi || unit.title);
      const pageTitle = 'Từ vựng tiếng Anh lớp ' + grade + ' Unit ' + unit.number + ': ' +
        titleSubject + ' | LDD English';
      const description = 'Học ' + words.length + ' từ vựng tiếng Anh lớp ' + grade + ' Unit ' +
        unit.number + ' – ' + titleSubject + ', kèm phiên âm IPA, nghĩa tiếng Việt và câu ví dụ.';
      const body = '<h1>Từ vựng tiếng Anh lớp ' + grade + ' – Unit ' + unit.number +
        ': ' + escapeHtml(titleSubject) + '</h1>' +
        '<p class="intro">Bộ từ vựng theo chủ đề ' + escapeHtml(titleSubject) + ' dành cho người học lớp ' +
        grade + '. Trang này tổng hợp ' + words.length +
        ' từ, nghĩa tiếng Việt, phiên âm khi có và câu ví dụ để bạn ôn tập theo bài.</p>' +
        '<h2>Danh sách từ vựng Unit ' + unit.number + '</h2>' +
        wordListHtml(words) +
        '<p class="muted">Xem thêm các bài khác trong <a href="' +
        escapeHtml(canonicalFor('tu-vung/lop-' + grade + '/index.html')) +
        '">từ vựng tiếng Anh lớp ' + grade + '</a>.</p>';
      add(unitPath, renderPage({
        title: pageTitle,
        description: description,
        canonical: unitUrl,
        breadcrumbs: [
          { name: 'Trang chủ', url: BASE_URL + '/' },
          { name: 'Từ vựng', url: canonicalFor('tu-vung/index.html') },
          { name: 'Lớp ' + grade, url: canonicalFor('tu-vung/lop-' + grade + '/index.html') },
          { name: 'Unit ' + unit.number, url: unitUrl }
        ],
        body: body
      }));
    });
  });

  const topicIndexBody = '<h1>Từ vựng tiếng Anh theo chủ đề</h1>' +
    '<p class="intro">Học từ vựng qua các chủ đề gần gũi như gia đình, trường học, nghề nghiệp, sức khỏe, du lịch và đời sống hằng ngày. Mỗi chủ đề có danh sách từ, phiên âm, nghĩa và ví dụ.</p>' +
    '<ul class="topic-list">' + topicCards + '</ul>';
  add('tu-vung/chu-de/index.html', renderPage({
    title: 'Từ vựng tiếng Anh theo 20 chủ đề quen thuộc | LDD English',
    description: 'Học từ vựng tiếng Anh theo 20 chủ đề quen thuộc, mỗi chủ đề khoảng 50 từ kèm phiên âm IPA, nghĩa tiếng Việt và câu ví dụ.',
    canonical: canonicalFor('tu-vung/chu-de/index.html'),
    breadcrumbs: [
      { name: 'Trang chủ', url: BASE_URL + '/' },
      { name: 'Từ vựng', url: canonicalFor('tu-vung/index.html') },
      { name: 'Theo chủ đề', url: canonicalFor('tu-vung/chu-de/index.html') }
    ],
    body: topicIndexBody
  }));

  topics.forEach(function (topic) {
    if (!/^[a-z0-9-]+$/.test(topic.id || '')) throw new Error('Unsafe topic id: ' + topic.id);
    const words = cleanWords(topic.words);
    if (words.length < 20) throw new Error('Topic ' + topic.id + ' has too few valid words: ' + words.length);
    const topicPath = 'tu-vung/chu-de/' + topic.id + '/index.html';
    const topicUrl = canonicalFor(topicPath);
    const title = 'Từ vựng tiếng Anh chủ đề ' + normalizeText(topic.title) + ' | LDD English';
    const description = 'Học ' + words.length + ' từ vựng tiếng Anh chủ đề ' +
      normalizeText(topic.title) + ', kèm phiên âm, nghĩa tiếng Việt và câu ví dụ dễ nhớ.';
    const body = '<h1>Từ vựng tiếng Anh chủ đề ' + escapeHtml(topic.title) + '</h1>' +
      '<p class="intro">Cùng học từ vựng tiếng Anh qua chủ đề ' + escapeHtml(topic.title) +
      '. Danh sách gồm ' + words.length +
      ' mục từ với nghĩa tiếng Việt, phiên âm khi có và câu ví dụ song ngữ để luyện tập.</p>' +
      '<h2>Danh sách từ vựng</h2>' + wordListHtml(words) +
      '<p class="muted">Khám phá thêm <a href="' + escapeHtml(canonicalFor('tu-vung/chu-de/index.html')) +
      '">các chủ đề từ vựng tiếng Anh khác</a>.</p>';
    add(topicPath, renderPage({
      title: title,
      description: description,
      canonical: topicUrl,
      breadcrumbs: [
        { name: 'Trang chủ', url: BASE_URL + '/' },
        { name: 'Từ vựng', url: canonicalFor('tu-vung/index.html') },
        { name: 'Theo chủ đề', url: canonicalFor('tu-vung/chu-de/index.html') },
        { name: normalizeText(topic.title), url: topicUrl }
      ],
      body: body
    }));
  });


  const publicIntroPages = JSON.parse(fs.readFileSync(
    path.join(ROOT, 'scripts/public-intro-pages.json'),
    'utf8'
  ));
  if (!Array.isArray(publicIntroPages)) {
    throw new Error('scripts/public-intro-pages.json must contain an array');
  }
  publicIntroPages.forEach(function (page) {
    if (!page || typeof page.path !== 'string' ||
        !page.path.endsWith('/index.html') ||
        typeof page.title !== 'string' ||
        typeof page.description !== 'string' ||
        typeof page.bodyHtml !== 'string' ||
        !Array.isArray(page.breadcrumbs)) {
      throw new Error('Invalid public introduction page record');
    }
    add(page.path, renderPage({
      title: page.title,
      description: page.description,
      canonical: canonicalFor(page.path),
      breadcrumbs: page.breadcrumbs,
      body: page.bodyHtml,
      ctaLabel: 'Đăng nhập để học và luyện tập',
      ctaUrl: BASE_URL + '/',
      publicIntro: true
    }));
  });

  const fixedUrls = [BASE_URL + '/', BASE_URL + '/kiem-tra-unit-3-lop-9.html'];
  const allUrls = fixedUrls.concat(sitemapPaths).sort();
  const sitemapXml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    allUrls.map(function (url) { return '  <url><loc>' + escapeHtml(url) + '</loc></url>'; }).join('\n') +
    '\n</urlset>\n';

  return { pages: pages, sitemap: sitemapXml, urls: allUrls };
}

function main() {
  const artifacts = buildArtifacts();
  const expected = new Map(artifacts.pages);
  expected.set('sitemap.xml', artifacts.sitemap);
  let missing = 0;
  let stale = 0;
  expected.forEach(function (content, relativePath) {
    const filePath = path.join(ROOT, relativePath);
    if (MODE_WRITE) {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, content, 'utf8');
      return;
    }
    if (!fs.existsSync(filePath)) {
      missing += 1;
      console.error('Missing generated SEO file: ' + relativePath);
    } else if (fs.readFileSync(filePath, 'utf8') !== content) {
      stale += 1;
      console.error('Stale generated SEO file: ' + relativePath);
    }
  });
  if (!MODE_WRITE && (missing || stale)) {
    console.error('SEO generation check failed: ' + missing + ' missing, ' + stale + ' stale.');
    process.exitCode = 1;
  } else if (MODE_WRITE) {
    console.log('Generated ' + artifacts.pages.size + ' SEO pages and sitemap with ' + artifacts.urls.length + ' URLs.');
  } else {
    console.log('SEO generation check passed: ' + artifacts.pages.size + ' pages and ' + artifacts.urls.length + ' sitemap URLs.');
  }
}

if (require.main === module) {
  if (!MODE_WRITE && !MODE_CHECK) {
    console.error('Usage: node scripts/generate-seo-pages.mjs --write|--check');
    process.exitCode = 2;
  } else {
    main();
  }
}
