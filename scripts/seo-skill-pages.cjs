'use strict';

/*
 * Public introduction pages for the skill areas of LDD English.
 *
 * Every page is generated from data that already ships with the site and contains only
 * descriptive material: titles, stage descriptions, pronunciation guides, task prompts and
 * example sentences. Listening scripts, expected answers, reading questions, model essays and
 * test answer keys are never read by this module, so they cannot end up in a public page.
 */

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const BASE_URL = 'https://lddenglish.page';

const AREAS = [
  { path: 'tu-vung/index.html', name: 'Từ vựng', note: 'Từ vựng theo lớp và theo chủ đề, có phiên âm và ví dụ' },
  { path: 'phat-am/index.html', name: 'Phát âm IPA', note: 'Bảng 44 âm tiếng Anh kèm cách phát âm' },
  { path: 'ngu-phap/index.html', name: 'Ngữ pháp', note: 'Chủ điểm ngữ pháp và câu ví dụ từ lớp 1 đến lớp 12' },
  { path: 'luyen-nghe/index.html', name: 'Luyện nghe', note: 'Lộ trình nghe cho người mới và học sinh THCS' },
  { path: 'luyen-noi/index.html', name: 'Luyện nói', note: 'Từ phản xạ hỏi đáp đến nêu quan điểm' },
  { path: 'luyen-doc/index.html', name: 'Luyện đọc', note: 'Từ câu ngắn đến văn bản học thuật' },
  { path: 'luyen-viet/index.html', name: 'Luyện viết', note: 'Từ câu đúng đến email và bài nghị luận' },
  { path: 'kiem-tra/index.html', name: 'Kiểm tra', note: 'Đề kiểm tra theo lớp, chuyển cấp và IELTS' },
  { path: 'giai-tri/index.html', name: 'Giải trí', note: 'Trò chơi, phim và truyện tranh tiếng Anh' }
];

function read(fileName) {
  return fs.readFileSync(path.join(ROOT, fileName), 'utf8');
}

function newSandbox() {
  const noop = function () {};
  const context = vm.createContext({
    console: { log: noop, warn: noop, error: noop },
    setTimeout: noop,
    document: {},
    localStorage: { getItem: function () { return null; } }
  });
  context.window = context;
  return context;
}

function runFile(fileName, context) {
  new vm.Script(read(fileName), { filename: fileName }).runInContext(context, { timeout: 3000 });
  return context;
}

// Returns the text of the first balanced {...} or [...] after `marker`, skipping strings and comments.
function extractBlock(source, marker) {
  const start = source.indexOf(marker);
  if (start < 0) throw new Error('Marker not found: ' + marker);
  let i = start + marker.length;
  while (i < source.length && source[i] !== '{' && source[i] !== '[') i += 1;
  const begin = i;
  let depth = 0;
  for (; i < source.length; i += 1) {
    const ch = source[i];
    const next = source[i + 1];
    if (ch === '/' && next === '/') { while (i < source.length && source[i] !== '\n') i += 1; continue; }
    if (ch === '/' && next === '*') { i = source.indexOf('*/', i + 2); if (i < 0) break; i += 1; continue; }
    if (ch === '\'' || ch === '"' || ch === '`') {
      const quote = ch;
      i += 1;
      while (i < source.length && source[i] !== quote) { if (source[i] === '\\') i += 1; i += 1; }
      continue;
    }
    if (ch === '{' || ch === '[') depth += 1;
    if (ch === '}' || ch === ']') {
      depth -= 1;
      if (depth === 0) return source.slice(begin, i + 1);
    }
  }
  throw new Error('Unbalanced block after: ' + marker);
}

function evalLiteral(text) {
  return new vm.Script('(' + text + ')', { filename: 'seo-literal' }).runInNewContext({}, { timeout: 2000 });
}

function decodeEntities(value) {
  return String(value == null ? '' : value)
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, '\'');
}

function attr(tag, name) {
  const match = new RegExp('\\s' + name + '="([^"]*)"').exec(tag);
  return match ? decodeEntities(match[1]) : '';
}

function addSkillPages(api) {
  const add = api.add;
  const renderPage = api.renderPage;
  const escapeHtml = api.escapeHtml;
  const normalizeText = api.normalizeText;
  const canonicalFor = api.canonicalFor;
  const sitemapUrls = [];

  const homeCrumb = { name: 'Trang chủ', url: BASE_URL + '/' };

  function e(value) { return escapeHtml(normalizeText(value)); }

  function exploreHtml(currentPath) {
    return '<h2>Khám phá thêm</h2><ul class="unit-list">' + AREAS.filter(function (area) {
      return area.path !== currentPath;
    }).map(function (area) {
      return '<li><a class="unit-link" href="' + e(canonicalFor(area.path)) + '"><strong>' + e(area.name) +
        '</strong><span>' + e(area.note) + '</span></a></li>';
    }).join('') + '</ul>';
  }

  function publish(relativePath, options) {
    const url = canonicalFor(relativePath);
    add(relativePath, renderPage({
      title: options.title,
      description: options.description,
      canonical: url,
      breadcrumbs: [homeCrumb].concat(options.crumbs || []).concat([{ name: options.crumbName, url: url }]),
      body: options.body + exploreHtml(relativePath)
    }));
    sitemapUrls.push(url);
  }

  function stageList(stages) {
    return '<div class="word-list">' + stages.map(function (stage, index) {
      const audiences = Array.isArray(stage.audiences) && stage.audiences.length
        ? '<p class="meaning"><strong>Phù hợp:</strong> ' + e(stage.audiences.join(', ')) + '</p>' : '';
      return '<article class="word-card"><div class="word-heading"><h3>Giai đoạn ' + (index + 1) + ': ' +
        e(stage.title) + '</h3></div><p class="example">' + e(stage.description) + '</p>' + audiences + '</article>';
    }).join('') + '</div>';
  }

  /* ---------- Pronunciation (IPA) ---------- */
  (function buildPronunciation() {
    const html = read('index.html');
    const groups = [];
    const sectionRe = /<div class="ipa-tab-content[^"]*" id="(monophthongs|diphthongs|consonants)" data-title="([^"]*)">/g;
    const marks = [];
    let match;
    while ((match = sectionRe.exec(html))) marks.push({ id: match[1], title: decodeEntities(match[2]), index: match.index });
    marks.forEach(function (mark, i) {
      const end = i + 1 < marks.length ? marks[i + 1].index : html.indexOf('</main>', mark.index) > 0 ? html.indexOf('</main>', mark.index) : mark.index + 60000;
      const chunk = html.slice(mark.index, end);
      const sounds = [];
      const symbolRe = /<div class="ipa-symbol"([^>]*)>[\s\S]*?<span class="symbol">([^<]*)<\/span>/g;
      let item;
      while ((item = symbolRe.exec(chunk))) {
        const guide = normalizeText(attr(item[1], 'data-guide'));
        const word = normalizeText(attr(item[1], 'data-word'));
        const symbol = normalizeText(decodeEntities(item[2]));
        if (symbol && word && guide) sounds.push({ symbol: symbol, word: word, guide: guide });
      }
      groups.push({ id: mark.id, title: mark.title, sounds: sounds });
    });
    const total = groups.reduce(function (sum, group) { return sum + group.sounds.length; }, 0);
    if (total < 40) throw new Error('Expected the IPA chart in index.html, found ' + total + ' sounds');
    const body = '<h1>Bảng phiên âm IPA tiếng Anh: ' + total + ' âm và cách phát âm</h1>' +
      '<p class="intro">Bảng IPA gồm nguyên âm đơn, nguyên âm đôi và phụ âm. Mỗi âm dưới đây có từ ví dụ và hướng dẫn vị trí môi, lưỡi để bạn phát âm đúng. Khi đã đăng nhập, bạn có thể nghe mẫu, xem video hướng dẫn và ghi âm để được chấm.</p>' +
      groups.map(function (group) {
        return '<h2>' + e(group.title) + '</h2><div class="word-list">' + group.sounds.map(function (sound) {
          return '<article class="word-card"><div class="word-heading"><h3>/' + e(sound.symbol) + '/</h3><span class="ipa">' +
            e(sound.word) + '</span></div><p class="meaning">' + e(sound.guide) + '</p></article>';
        }).join('') + '</div>';
      }).join('');
    publish('phat-am/index.html', {
      title: 'Bảng phiên âm IPA tiếng Anh: ' + total + ' âm và cách phát âm',
      description: 'Bảng IPA đầy đủ: nguyên âm đơn, nguyên âm đôi, phụ âm. Mỗi âm có từ ví dụ và hướng dẫn cách đặt môi, lưỡi để phát âm chuẩn.',
      crumbName: 'Phát âm IPA',
      body: body
    });
  }());

  /* ---------- Grammar ---------- */
  (function buildGrammar() {
    const catalog = evalLiteral(extractBlock(read('ldd-game-grammar.js'), 'const CATALOG ='));
    const grades = catalog.filter(function (entry) { return entry && Array.isArray(entry.topics) && entry.topics.length; })
      .sort(function (a, b) { return a.grade - b.grade; });
    if (grades.length < 12) throw new Error('Expected grammar topics for 12 grades');
    const hubUrl = canonicalFor('ngu-phap/index.html');
    const hubBody = '<h1>Ngữ pháp tiếng Anh từ lớp 1 đến lớp 12</h1>' +
      '<p class="intro">Các chủ điểm ngữ pháp được sắp xếp theo từng lớp, mỗi chủ điểm có câu ví dụ để bạn nhận ra cấu trúc trong câu thật. Chọn lớp để xem danh sách chủ điểm.</p>' +
      '<ul class="unit-list">' + grades.map(function (entry) {
        return '<li><a class="unit-link" href="' + e(canonicalFor('ngu-phap/lop-' + entry.grade + '/index.html')) +
          '"><strong>Ngữ pháp lớp ' + entry.grade + '</strong><span>' + entry.topics.length + ' chủ điểm: ' +
          e(entry.topics.map(function (topic) { return topic[0]; }).slice(0, 3).join(', ')) + (entry.topics.length > 3 ? '…' : '') +
          '</span></a></li>';
      }).join('') + '</ul>';
    publish('ngu-phap/index.html', {
      title: 'Ngữ pháp tiếng Anh lớp 1 đến lớp 12: chủ điểm và ví dụ',
      description: 'Tổng hợp chủ điểm ngữ pháp tiếng Anh theo từng lớp từ 1 đến 12, kèm câu ví dụ dễ hiểu để ôn tập và làm quen cấu trúc.',
      crumbName: 'Ngữ pháp',
      body: hubBody
    });
    grades.forEach(function (entry) {
      const topicCount = entry.topics.length;
      const body = '<h1>Ngữ pháp tiếng Anh lớp ' + entry.grade + ': ' + topicCount + ' chủ điểm</h1>' +
        '<p class="intro">Các chủ điểm ngữ pháp trọng tâm của lớp ' + entry.grade + ', mỗi chủ điểm có câu ví dụ. Hãy đọc to từng câu và thử đặt câu tương tự với thông tin của bạn.</p>' +
        entry.topics.map(function (topic) {
          const sentences = (topic[1] || []).slice(0, 8);
          return '<h2>' + e(topic[0]) + '</h2><ul>' + sentences.map(function (sentence) {
            return '<li lang="en">' + e(sentence) + '</li>';
          }).join('') + '</ul>';
        }).join('');
      publish('ngu-phap/lop-' + entry.grade + '/index.html', {
        title: 'Ngữ pháp tiếng Anh lớp ' + entry.grade + ': ' + topicCount + ' chủ điểm có ví dụ',
        description: 'Ngữ pháp tiếng Anh lớp ' + entry.grade + ': ' + entry.topics.slice(0, 3).map(function (t) { return t[0]; }).join(', ') + ' và các chủ điểm khác, kèm câu ví dụ.',
        crumbs: [{ name: 'Ngữ pháp', url: hubUrl }],
        crumbName: 'Lớp ' + entry.grade,
        body: body
      });
    });
  }());

  /* ---------- Listening ---------- */
  (function buildListening() {
    const context = runFile('ldd-listening-curriculum.js', newSandbox());
    const curriculum = context.LDD_LISTENING_CURRICULUM;
    const tracks = Object.keys(curriculum.tracks).map(function (key) { return curriculum.tracks[key]; });
    const countStage = function (track, stage) {
      return curriculum.exercises.filter(function (exercise) { return exercise.track === track.id && exercise.stage === stage; }).length;
    };
    const total = curriculum.exercises.length;
    const body = '<h1>Luyện nghe tiếng Anh: lộ trình ' + tracks.length + ' hướng học với ' + total + ' bài</h1>' +
      '<p class="intro">Lộ trình luyện nghe tách riêng cho người mới và học sinh THCS, đi từ nghe từ và câu ngắn đến hội thoại dài. Mỗi giai đoạn có bài nghe kèm câu hỏi chấm điểm ngay sau khi làm. Nội dung bài nghe và đáp án dành cho người đã đăng nhập.</p>' +
      tracks.map(function (track) {
        return '<h2>' + e(track.label) + '</h2><p class="muted">' + e(track.note) + '</p><div class="word-list">' +
          track.stages.map(function (stage) {
            const count = countStage(track, stage.stage);
            return '<article class="word-card"><div class="word-heading"><h3>Giai đoạn ' + e(stage.stage) + ': ' + e(stage.title) +
              '</h3><span class="ipa">' + e(stage.grade) + '</span></div><p class="example">' + e(stage.description) + '</p>' +
              (count ? '<p class="meaning"><strong>Số bài:</strong> ' + count + '</p>' : '') + '</article>';
          }).join('') + '</div>';
      }).join('');
    publish('luyen-nghe/index.html', {
      title: 'Luyện nghe tiếng Anh: lộ trình từ người mới đến THCS',
      description: 'Lộ trình luyện nghe tiếng Anh theo giai đoạn cho người mới và học sinh THCS: nghe từ, hỏi đáp, hội thoại, kèm bài tập chấm điểm ngay.',
      crumbName: 'Luyện nghe',
      body: body
    });
  }());

  /* ---------- Speaking, Reading, Writing ---------- */
  const skills = evalLiteral(extractBlock(read('ldd-skill-roadmap.js'), 'const SKILLS ='));
  const skillPages = [
    { key: 'speaking', dir: 'luyen-noi', name: 'Luyện nói',
      title: 'Luyện nói tiếng Anh: từ phản xạ hỏi đáp đến nêu quan điểm',
      lead: 'Luyện nói theo từng bước: trả lời câu ngắn, mở lời hội thoại, nhại giọng (shadowing), kể chuyện và trình bày quan điểm. Bạn nghe mẫu rồi ghi âm lại để được chấm.' },
    { key: 'reading', dir: 'luyen-doc', name: 'Luyện đọc',
      title: 'Luyện đọc tiếng Anh: từ câu ngắn đến văn bản học thuật',
      lead: 'Luyện đọc có bài đọc và câu hỏi chấm điểm ngay trên thiết bị, đi từ nhận biết từ loại và câu ngắn đến suy luận, văn bản học thuật và tài liệu thực tế.' },
    { key: 'writing', dir: 'luyen-viet', name: 'Luyện viết',
      title: 'Luyện viết tiếng Anh: từ câu đúng đến email và nghị luận',
      lead: 'Luyện viết độc lập từng bước: viết câu đúng, liên kết thành đoạn, viết email và lời nhắn, mô tả dữ liệu rồi đến bài nghị luận học thuật.' }
  ];

  // Writing tasks per grade, without model essays or review notes.
  const writingContext = newSandbox();
  runFile('ldd-thcs-writing-data.js', writingContext);
  runFile('ldd-thpt-writing-data.js', writingContext);
  const writingUnits = (writingContext.LDDTHCSWritingData && writingContext.LDDTHCSWritingData.units) || [];
  const writingByGrade = {};
  writingUnits.forEach(function (unit) {
    if (!unit || !unit.grade || !normalizeText(unit.title) || !normalizeText(unit.prompt)) return;
    (writingByGrade[unit.grade] = writingByGrade[unit.grade] || []).push(unit);
  });
  const writingGrades = Object.keys(writingByGrade).map(Number).sort(function (a, b) { return a - b; });

  skillPages.forEach(function (page) {
    const skill = skills[page.key];
    if (!skill || !Array.isArray(skill.stages) || !skill.stages.length) throw new Error('Missing roadmap stages for ' + page.key);
    let extra = '';
    if (page.key === 'writing' && writingGrades.length) {
      extra = '<h2>Đề viết theo lớp</h2><ul class="unit-list">' + writingGrades.map(function (grade) {
        return '<li><a class="unit-link" href="' + e(canonicalFor('luyen-viet/lop-' + grade + '/index.html')) + '"><strong>Đề viết lớp ' + grade +
          '</strong><span>' + writingByGrade[grade].length + ' đề theo từng Unit</span></a></li>';
      }).join('') + '</ul>';
    }
    publish(page.dir + '/index.html', {
      title: page.title,
      description: truncateText(skill.description, 150),
      crumbName: page.name,
      body: '<h1>' + e(page.title.split(':')[0]) + ': ' + skill.stages.length + ' giai đoạn' + '</h1><p class="intro">' + e(page.lead) +
        '</p><h2>Các giai đoạn</h2>' + stageList(skill.stages) + extra
    });
  });

  function truncateText(value, max) {
    const text = normalizeText(value);
    return text.length <= max ? text : text.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
  }

  writingGrades.forEach(function (grade) {
    const units = writingByGrade[grade].slice().sort(function (a, b) { return (a.unit || 0) - (b.unit || 0); });
    const body = '<h1>Đề luyện viết tiếng Anh lớp ' + grade + ': ' + units.length + ' đề theo Unit</h1>' +
      '<p class="intro">Các đề viết bám theo từng Unit của lớp ' + grade + '. Mỗi đề có yêu cầu và các câu hỏi gợi ý để lập ý trước khi viết. Bài viết mẫu và nhận xét dành cho người đã đăng nhập.</p>' +
      units.map(function (unit) {
        const questions = Array.isArray(unit.questions) ? unit.questions.filter(function (q) { return normalizeText(q); }) : [];
        return '<h2>Unit ' + e(unit.unit) + ': ' + e(unit.title) + '</h2><p><strong>Đề bài:</strong> ' + e(unit.prompt) + '</p>' +
          (questions.length ? '<p class="muted">Câu hỏi gợi ý:</p><ul>' + questions.map(function (q) { return '<li>' + e(q) + '</li>'; }).join('') + '</ul>' : '');
      }).join('');
    publish('luyen-viet/lop-' + grade + '/index.html', {
      title: 'Đề luyện viết tiếng Anh lớp ' + grade + ': ' + units.length + ' đề theo Unit',
      description: 'Đề luyện viết tiếng Anh lớp ' + grade + ' theo từng Unit, có yêu cầu đề bài và câu hỏi gợi ý giúp lập ý trước khi viết.',
      crumbs: [{ name: 'Luyện viết', url: canonicalFor('luyen-viet/index.html') }],
      crumbName: 'Lớp ' + grade,
      body: body
    });
  });

  /* ---------- Tests ---------- */
  (function buildTests() {
    const context = runFile('ldd-grade7-book-tests-data.js', newSandbox());
    const book = context.LDDGrade7BookTests;
    const units = Array.isArray(book.units) ? book.units.map(function (unit) { return typeof unit === 'string' ? unit : (unit && unit.title) || ''; }).filter(Boolean) : [];
    const body = '<h1>Bài kiểm tra tiếng Anh: đề theo lớp, chuyển cấp và IELTS</h1>' +
      '<p class="intro">Khu vực kiểm tra gồm đề theo lớp từ 6 đến 12, đề ôn chuyển cấp THCS và THPT, đề minh họa IELTS, bài nghe IELTS và bài đọc IELTS. Bài làm được chấm tự động; đáp án chỉ hiện sau khi bạn nộp bài.</p>' +
      '<h2>Đề công khai</h2><ul class="unit-list"><li><a class="unit-link" href="' + e(BASE_URL + '/kiem-tra-unit-3-lop-9.html') +
      '"><strong>Kiểm tra Unit 3 lớp 9</strong><span>Đề làm thử không cần đăng nhập</span></a></li></ul>' +
      (units.length ? '<h2>Bài kiểm tra theo Unit lớp 7</h2><p class="muted">Đề theo sách ' + e(book.source) + ', mỗi Unit có một bài kiểm tra.</p><ul>' +
        units.map(function (title, index) { return '<li>Unit ' + (index + 1) + ': ' + e(title) + '</li>'; }).join('') + '</ul>' : '') +
      '<h2>Các nhóm đề</h2><ul><li>Đề thi lớp 6 đến lớp 12</li><li>Đề thi chuyển cấp THCS và THPT</li><li>Đề minh họa IELTS</li><li>IELTS Listening Test</li><li>IELTS Reading Test</li></ul>';
    publish('kiem-tra/index.html', {
      title: 'Bài kiểm tra tiếng Anh: đề theo lớp, chuyển cấp và IELTS',
      description: 'Đề kiểm tra tiếng Anh theo lớp 6 đến 12, ôn chuyển cấp, đề minh họa IELTS Listening và Reading, chấm điểm tự động sau khi nộp bài.',
      crumbName: 'Kiểm tra',
      body: body
    });
  }());

  /* ---------- Entertainment ---------- */
  (function buildEntertainment() {
    const html = read('index.html');
    const root = html.indexOf('id="entertainment-folder-grid"');
    const chunk = html.slice(root, root + 6000);
    const cards = [];
    const cardRe = /<button type="button" class="folder-card ldd-entertainment-root-card" id="([^"]+)"[\s\S]*?<strong[^>]*>([^<]+)<\/strong><small[^>]*>([^<]*)<\/small>/g;
    let match;
    while ((match = cardRe.exec(chunk))) cards.push({ id: match[1], name: decodeEntities(match[2]), note: decodeEntities(match[3]) });
    const context = runFile('ldd-entertainment-data.js', newSandbox());
    const comics = (context.LDDEntMediaCatalog && context.LDDEntMediaCatalog.comics) || [];
    if (cards.length < 3) throw new Error('Expected entertainment entry cards in index.html');
    const body = '<h1>Học tiếng Anh qua giải trí: trò chơi, phim và truyện tranh</h1>' +
      '<p class="intro">Giải trí là cách học nhẹ nhàng mà vẫn quen tai, quen mắt với tiếng Anh. Bạn có thể chơi trò chơi từ vựng, xem phim ngắn có phụ đề, đọc truyện tranh và luyện lồng tiếng.</p>' +
      '<h2>Các mục giải trí</h2><div class="word-list">' + cards.map(function (card) {
        return '<article class="word-card"><div class="word-heading"><h3>' + e(card.name) + '</h3></div><p class="example">' + e(card.note) + '</p></article>';
      }).join('') + '</div>' +
      (comics.length ? '<h2>Truyện tranh</h2><ul>' + comics.map(function (comic) {
        return '<li><strong>' + e(comic.title) + '</strong>' + (normalizeText(comic.description) ? ': ' + e(comic.description) : '') + '</li>';
      }).join('') + '</ul>' : '');
    publish('giai-tri/index.html', {
      title: 'Học tiếng Anh qua trò chơi, phim và truyện tranh',
      description: 'Giải trí học tiếng Anh: trò chơi từ vựng nhiều người chơi, phim ngắn theo từng bộ, truyện tranh tiếng Anh và luyện lồng tiếng.',
      crumbName: 'Giải trí',
      body: body
    });
  }());

  return sitemapUrls;
}

module.exports = { addSkillPages: addSkillPages };
