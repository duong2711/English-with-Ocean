'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const indexHtml = html;
const css = fs.readFileSync(path.join(root, 'ldd-ui-vocab-grammar.css'), 'utf8');
const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
const skins = fs.readFileSync(path.join(root, 'ldd-skin-universal.css'), 'utf8');
const vocabJs = fs.readFileSync(path.join(root, 'ldd-ui-vocab-grammar.js'), 'utf8');

const vocabularyBackButtonIds = [
  'myvocab-back-btn',
  'kid-back-btn',
  'thcs-back-btn',
  'news-back-btn',
  'podcast-back-btn',
  'conj-back-btn'
];

test('every vocabulary folder back button has the desktop exit label', () => {
  for (const id of vocabularyBackButtonIds.filter(id => id !== 'conj-back-btn')) {
    assert.ok(
      html.includes('<button class="grammar-back-btn ldd-vocab-exit-btn" id="' + id + '">← <span class="ldd-vocab-exit-label">Thoát</span></button>'),
      id + ' must show the new desktop exit label'
    );
  }

  assert.ok(vocabJs.includes("const originalConjBackText = '<- thoát';"));
  assert.ok(vocabJs.includes('if (conjBack) setVocabExitLabel(conjBack);'));
  assert.ok(vocabJs.includes("btn.innerHTML = '← <span class=\"ldd-vocab-exit-label\">Thoát</span>';"));
});


test('all vocabulary folder back buttons show only an arrow on mobile', () => {
  const start = css.lastIndexOf('/* Vocabulary folder back buttons:');
  assert.notEqual(start, -1, 'shared vocabulary back-button mobile rules exist');
  const mobileRules = css.slice(start);

  for (const id of vocabularyBackButtonIds) {
    assert.ok(mobileRules.includes('#' + id), id + ' is included in shared mobile styles');
    assert.ok(mobileRules.includes('#' + id + '::before'), id + ' renders the mobile arrow');
  }

  assert.match(mobileRules, /font-size:\s*0\s*!important/);
  assert.match(mobileRules, /content:\s*"<-"/);
});

test('my-vocabulary header keeps no outer gutter and has a theme-aware bottom divider', () => {
  const selector = 'body.ldd-ui-v2 #myvocab-panel > .grammar-panel-header';
  const ruleStart = css.indexOf(selector);
  const ruleOpen = css.indexOf('{', ruleStart);
  const ruleEnd = css.indexOf('}', ruleOpen);
  assert.ok(ruleStart >= 0 && ruleOpen > ruleStart && ruleEnd > ruleOpen, 'personal vocabulary header rule exists');
  const headerRule = css.slice(ruleOpen + 1, ruleEnd);
  assert.ok(headerRule.includes('margin: 0 !important;'));
  assert.ok(headerRule.includes('margin-block: 0 !important;'));
  assert.ok(headerRule.includes('border-bottom: 1px solid var(--border, #d8dee8) !important;'));
  assert.ok(headerRule.includes('border-block-end: 1px solid var(--border, #d8dee8) !important;'));
});

test('my-vocabulary filter toolbar sticks directly below its grammar panel header', () => {
  assert.match(
    vocabJs,
    /\.ldd-myvocab-filters\{position:sticky;top:calc\(var\(--total-top,0px\) \+ var\(--ldd-myvocab-sticky-offset,72px\)\);z-index:39;/
  );
  assert.match(vocabJs, /\.ldd-myvocab-filters\{[^}]*margin:0 0 16px/);
  assert.match(vocabJs, /@media\(max-width:560px\)\{\.ldd-myvocab-filters\{[^}]*margin:0 0 12px/);
  assert.match(vocabJs, /const panelHeader = panel\.querySelector\('\.grammar-panel-header'\);/);
  assert.match(vocabJs, /function syncMyVocabFilterStickyOffset\(\)/);
  assert.match(vocabJs, /const offset = Math\.ceil\(headerHeight \+ headerGap\);/);
  assert.match(vocabJs, /new ResizeObserver\(syncMyVocabFilterStickyOffset\)/);
  assert.match(vocabJs, /--ldd-myvocab-sticky-offset/);
});

test('my-vocabulary outer frame keeps rounded top corners while its header is sticky', () => {
  assert.equal(css.includes('#myvocab-panel.is-header-stuck'), false);
  assert.equal(vocabJs.includes('is-header-stuck'), false);

  assert.ok(skins.includes('#inside > .main-tab-content:not(#tab-trang-chu) > [id$="-panel"]'));
  assert.match(skins, /border-radius:22px;/);
  assert.ok(
    css.includes('border-radius: calc(var(--ldd-card-radius) - 1px) calc(var(--ldd-card-radius) - 1px) 0 0;')
  );
});

test('vocabulary back-button CSS cache is refreshed by the UI loader', () => {
  assert.match(indexHtml, /ldd-ui-upgrade\.js\?v=[^"]+&ldd-build=[^"]+/);
  assert.match(loader, /ldd-ui-vocab-grammar\.css\?v=[^'"]+/);
  assert.match(loader, /function withBuildRevision\(url\)/);
});
