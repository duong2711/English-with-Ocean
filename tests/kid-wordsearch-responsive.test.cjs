'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'stylephonetics.css'), 'utf8');
const vocabCss = fs.readFileSync(path.join(root, 'ldd-ui-vocab-grammar.css'), 'utf8');

test('Word-search layout stays within the vocabulary tab on desktop', () => {
  assert.match(
    css,
    /\.kid-ws-wrap\{[^}]*width:100%;max-width:100%;[^}]*box-sizing:border-box;/
  );

  const desktop = css.match(/@media \(min-width:1024px\)\s*\{([\s\S]*?)\n\}/);
  assert.ok(desktop, 'Desktop word-search layout exists');
  assert.match(desktop[1], /\.kid-ws-wrap\{[^}]*max-width:100%;/);
  assert.match(desktop[1], /\.kid-ws-clues\{[^}]*min-width:0;/);
  assert.match(desktop[1], /\.kid-ws-grid-col\{[^}]*min-width:0;/);
  assert.doesNotMatch(desktop[1], /\.kid-ws-scroll-hint\{display:none/);

  const scroll = css.match(/\.kid-ws-grid-scroll\s*\{([\s\S]*?)\n\}/);
  assert.ok(scroll, 'The word-search board has its own scroll container');
  assert.match(scroll[1], /box-sizing:border-box;/);
  assert.match(scroll[1], /overflow:auto;/);


  assert.match(
    css,
    /#kid-sub-crossword \.kid-ws-wrap\s*\{\s*display:grid !important;/
  );
  assert.match(
    css,
    /#kid-sub-crossword #kid-crossword-clues\s*\{\s*grid-column:1 !important;\s*grid-row:2 !important;/
  );
  assert.match(
    css,
    /#kid-sub-crossword #kid-ws-scroll-hint\s*\{\s*grid-column:2 !important;\s*grid-row:1 !important;/
  );
  assert.match(
    css,
    /#kid-sub-crossword \.kid-ws-grid-scroll\s*\{\s*grid-column:2 !important;\s*grid-row:2 !important;/
  );
  assert.match(
    css,
    /#kid-sub-crossword \.kid-ws-grid-col\s*\{\s*display:contents !important;\s*\}/
  );

  assert.match(
    vocabCss,
    /#inside > #tab-tu-vung\.ldd-vocab-page\s*\{[^}]*width:\s*min\(100%,\s*1080px\);/
  );
  assert.match(
    vocabCss,
    /#inside > #tab-tu-vung\.ldd-vocab-page\s*\{[^}]*padding:\s*0 !important;/
  );

  assert.match(
    vocabCss,
    /body\.ldd-ui-v2 #kid-panel\s*\{[^}]*width:\s*min\(100%,\s*1080px\);/
  );

  assert.match(
    vocabCss,
    /#inside > #tab-tu-vung > #vocab-folder-grid\s*\{[^}]*margin-block-end:\s*0 !important;/
  );

  assert.match(
    vocabCss,
    /#inside > #tab-tu-vung > #thcs-panel\s*\{[^}]*margin-block-end:\s*0 !important;/
  );

  assert.match(
    vocabCss,
    /body\.ldd-ui-v2 #inside > \.main-tab-content\s*\{[^}]*width:\s*100% !important;[^}]*max-width:\s*none !important;[^}]*margin:\s*0 !important;/
  );
  const vocabSurfaceReset = vocabCss.slice(vocabCss.indexOf('Remove only the outer section surface from the vocabulary tab'));
  assert.match(vocabSurfaceReset, /#tab-tu-vung\.main-tab-content\.ldd-section-surface\s*\{[^}]*background:\s*transparent !important;[^}]*border:\s*0 !important;[^}]*box-shadow:\s*none !important;/);
  assert.match(vocabSurfaceReset, /#tab-tu-vung\.main-tab-content\.ldd-section-surface::after\s*\{[^}]*display:\s*none !important;/);

  const outerGutterReset = vocabCss.slice(vocabCss.indexOf('UNIVERSAL OUTER GUTTER RESET'));
  assert.ok(outerGutterReset.includes('body.ldd-ui-v2 #inside > .main-tab-content:not(#tab-trang-chu) > :is('));
  assert.ok(outerGutterReset.includes('margin-block-end: 0 !important;'));
});
