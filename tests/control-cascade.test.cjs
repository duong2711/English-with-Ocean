'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = process.env.LDD_CASCADE_ROOT || path.resolve(__dirname,'..');
const css = fs.readFileSync(path.join(root,'ldd-learning-ui.css'),'utf8');
const grammar = fs.readFileSync(path.join(root,'ldd-ui-vocab-grammar.css'),'utf8');
const rule = selector => {
  const start=css.indexOf(selector+' {');
  assert.ok(start>=0,'Missing rule '+selector);
  return css.slice(start,css.indexOf('}',start));
};
test('Home primary border is owned by the active theme token',()=>{
  assert.match(rule('#tab-trang-chu :is(.ldd-study-next-copy button,.ldd-oci-go,.ldd-oci-next)'),/border:\s*1px solid var\(--ldd-color-accent-border\) !important/);
});
test('grammar and body-level lookup use one semantic form role, including custom edge and focus',()=>{
  const fields='body.ldd-authenticated :is(#grammar-search-input, #ldd-quick-lookup-input)';
  const normal=rule(fields);
  assert.match(normal,/background: var\(--ldd-color-control-bg\)/);
  assert.match(normal,/color: var\(--ldd-color-control-text\)/);
  assert.match(normal,/var\(--ldd-readable-control-edge, var\(--ldd-color-control-border\)\)/);
  assert.match(rule(fields+':focus'),/border-color: var\(--ldd-color-border-focus\)/);
  assert.match(rule(fields+'::placeholder'),/var\(--ldd-color-control-placeholder\)/);
  assert.doesNotMatch(css,/\.grammar-search-bar input,\.ldd-shop-search input/);
  assert.match(rule('body.ldd-authenticated > .ldd-quick-lookup-overlay .ldd-quick-lookup-submit'),/background: var\(--ldd-color-accent-bg\)/);
});
test('obsolete wrapper inset no longer contradicts the responsive width guard',()=>{
  assert.doesNotMatch(grammar,/width: calc\(100% - 14px\) !important/);
  assert.match(grammar,/body #tab-ngu-phap \.grammar-header > \.grammar-search-bar\s*\{[^}]*width: 100% !important/);
});
