'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const phoneticsJs = fs.readFileSync(path.join(root, 'ldd-ui-home-phonetics.js'), 'utf8');
const mainScript = fs.readFileSync(path.join(root, 'scriptphonetics.js'), 'utf8');
const phoneticsCss = fs.readFileSync(path.join(root, 'ldd-ui-home-phonetics.css'), 'utf8');
const roadmapCss = fs.readFileSync(path.join(root, 'ldd-ui-roadmap-news.css'), 'utf8');
const styleCss = fs.readFileSync(path.join(root, 'stylephonetics.css'), 'utf8');
const entertainmentJs = fs.readFileSync(path.join(root, 'ldd-entertainment.js'), 'utf8');
const entertainmentCss = fs.readFileSync(path.join(root, 'ldd-entertainment.css'), 'utf8');
const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const vocabJs = fs.readFileSync(path.join(root, 'ldd-ui-vocab-grammar.js'), 'utf8');
const vocabCss = fs.readFileSync(path.join(root, 'ldd-ui-vocab-grammar.css'), 'utf8');
const systemCss = fs.readFileSync(path.join(root, 'ldd-lucian-ui-system.css'), 'utf8');

test('Pronunciation heading uses the vocabulary hero structure and content hierarchy', () => {
  assert.match(phoneticsJs, /heading\.className = 'ldd-phonetics-heading ldd-vocab-hero'/);
  assert.doesNotMatch(phoneticsJs, /ldd-vocab-hero-icon/);
  assert.match(phoneticsJs, /ldd-vocab-hero-kicker/);
  assert.match(phoneticsJs, /LUYỆN PHÁT ÂM/);
  assert.match(phoneticsJs, /Học bảng IPA, nghe mẫu phát âm và ghi âm/);
  assert.match(phoneticsJs, /IPA · Video · Ghi âm/);
  assert.ok(phoneticsCss.includes('.ldd-phonetics-heading.ldd-vocab-hero {'));
  assert.ok(phoneticsCss.includes('grid-template-columns: minmax(0, 1fr) auto;'));
  assert.ok(phoneticsCss.includes('grid-column: 1;'));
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
  assert.match(loader, /ldd-ui-home-phonetics\.css\?v=[^']+&hero=20261218-v2/);
  assert.match(loader, /ldd-ui-home-phonetics\.js\?v=[^'"&]+[^'"\s]*&ldd-h=[a-f0-9]{10}/);
  assert.match(loader, /ldd-entertainment\.css\?v=[^']+&hero=20261218-v2/);
  assert.match(loader, /ldd-entertainment\.js\?v=20261220-game-open-chrome3/);
  assert.ok(html.includes('&hero=20261218-v6'));
});


test('Vocabulary hero visibility follows the folder grid display state', () => {
  assert.match(vocabJs, /function syncVocabularyHeroVisibility\(hero, grid\)/);
  assert.match(vocabJs, /grid\.style\.display === 'none'/);
  assert.match(vocabJs, /hero\.hidden = isGridHidden/);
  assert.match(vocabJs, /attributeFilter: \['style', 'class', 'hidden'\]/);
  assert.match(vocabCss, /\.ldd-vocab-hero\[hidden\]\s*\{\s*display: none !important;/);
});

test('Hero description paragraphs are hidden on mobile across learning sections', () => {
  assert.match(
    vocabCss,
    /@media \(max-width: 767px\)[\s\S]*?#inside :is\([\s\S]*?\.ldd-vocab-hero,[\s\S]*?\.ldd-entertainment-hero,[\s\S]*?\.ldd-roadmap-hero,[\s\S]*?\.ldd-phonetics-heading[\s\S]*?\) :is\(p, span\)\s*\{\s*display: none !important;/
  );
});

test('Grammar hero description is hidden on mobile', () => {
  assert.match(
    vocabCss,
    /@media \(max-width: 767px\)[\s\S]*?html body\.ldd-ui-v2 #inside \.grammar-header\.ldd-grammar-hero p\s*\{\s*display: none !important;/
  );
});

test('Phonetics tab surface has no outer padding gutter, background, or border', () => {
  assert.ok(
    phoneticsCss.includes(`body.ldd-ui-v2 #tab-phien-am.ldd-section-surface {
    padding: 0 !important;
    background: transparent !important;
    background-image: none !important;
    border: 0 !important;
}`)
  );
  assert.ok(
    phoneticsCss.includes(`body.ldd-ui-v2 #tab-phien-am.ldd-section-surface::after {
    content: none !important;
    display: none !important;
}`)
  );
});

test('Phonetics hero has no outer margin', () => {
  assert.match(
    phoneticsCss,
    /\.ldd-phonetics-heading\.ldd-vocab-hero\s*\{[^}]*margin:\s*0\s*;/
  );
});

test('Roadmap hero paragraphs and spans are hidden on mobile with direct, high-specificity rules', () => {
  assert.ok(
    roadmapCss.includes(`@media (max-width: 767px) {
    html body .ldd-roadmap-hero p,
    html body .ldd-roadmap-hero span {
        display: none !important;
    }
}`)
  );
});

test('Roadmap pagers resize to the active page content without a fixed CSS height', () => {
  assert.match(mainScript, /function bindRoadmapPagerAutoHeight\(pagerEl, track\)/);
  assert.match(mainScript, /page\.getBoundingClientRect\(\)\.height/);
  assert.match(mainScript, /page\.scrollHeight/);
  assert.match(mainScript, /new ResizeObserver\(measureActivePage\)/);
  assert.equal((mainScript.match(/syncPagerHeight\(currentPage\);/g) || []).length, 8);
  assert.match(mainScript, /bindRoadmapPagerAutoHeight\(document\.getElementById\(prefix \+ '-pager'\), track\)/);
  assert.match(styleCss, /\.roadmap-pager\s*\{[^}]*min-height:\s*0;[^}]*transition:\s*height/);
});

test('Kid flashcard search wrapper keeps its border while the search input stays borderless', () => {
  assert.match(
    systemCss,
    /body #inside \.kid-flash-search\s*\{\s*border: 0 !important;/
  );
  assert.doesNotMatch(
    systemCss,
    /body #inside \.kid-flash-search-wrap(?:,[\s\S]*?)?\s*\{[^}]*border: 0 !important;/
  );
});

test('mobile vocabulary progress uses full card width and numeric folder badges share one size', () => {
  assert.match(vocabCss, /@media \(max-width: 480px\)[\s\S]*?#vocab-folder-grid > #myvocab-folder-card \.ldd-vocab-card-progress\s*\{[^}]*grid-column: 1 \/ -1;[^}]*width: 100%;/);
  assert.match(vocabCss, /#vocab-folder-grid > \.folder-card :is\(\.tab-badge-count-corner, \.ldd-incomplete-number-badge\)\s*\{[^}]*min-width: 36px !important;[^}]*height: 36px !important;/);
  assert.equal((loader.match(/ldd-ui-vocab-grammar\.css\?v=20261227-mobile-vocab-copy-grid1/g) || []).length, 2);
  assert.match(vocabCss, /#myvocab-folder-card:not\(\[hidden\]\)\s*\{[^}]*grid-template-columns: 43px minmax\(0, 1fr\) !important;/);
  assert.match(vocabCss, /#myvocab-folder-card > \.ldd-vocab-card-copy\s*\{[^}]*grid-column: 2 !important;/);
  assert.match(vocabCss, /#myvocab-folder-card > \.ldd-vocab-card-progress\s*\{[^}]*grid-column: 1 \/ -1 !important;/);
  assert.match(vocabCss, /#myvocab-folder-card:not\\(\\[hidden\\]\\)\\s*\\{[^}]*grid-template-columns: 43px minmax\\(0, 1fr\\) !important;/);
  assert.match(vocabCss, /#myvocab-folder-card > \\.ldd-vocab-card-copy\\s*\\{[^}]*grid-column: 2 !important;/);
  assert.match(vocabCss, /#myvocab-folder-card > \\.ldd-vocab-card-progress\\s*\\{[^}]*grid-column: 1 \\/ -1 !important;/);
});
