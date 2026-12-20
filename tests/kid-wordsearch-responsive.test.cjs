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
    /@media\s*\(min-width:1024px\)\s*\{[\s\S]*?\.kid-ws-wrap\s*\{[^}]*display:grid;/
  );
  assert.match(
    css,
    /@media\s*\(min-width:1024px\)\s*\{[\s\S]*?#kid-crossword-clues\s*\{[^}]*grid-column:1;[^}]*grid-row:2;/
  );
  assert.match(
    css,
    /@media\s*\(min-width:1024px\)\s*\{[\s\S]*?#kid-ws-scroll-hint\s*\{[^}]*grid-column:2;[^}]*grid-row:1;/
  );
  assert.match(
    css,
    /@media\s*\(min-width:1024px\)\s*\{[\s\S]*?\.kid-ws-grid-scroll\s*\{[^}]*grid-column:2;[^}]*grid-row:2;/
  );
  assert.match(
    css,
    /@media\s*\(min-width:1024px\)\s*\{[\s\S]*?\.kid-ws-grid-col\s*\{\s*display:contents;\s*\}/
  );

  assert.match(
    vocabCss,
    /body\.ldd-ui-v2 #tab-tu-vung\.ldd-vocab-page\s*\{[^}]*width:\s*min\(100%,\s*1080px\);/
  );
});
