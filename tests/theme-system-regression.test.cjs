'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

const css = read('ldd-skin-universal.css');
const loader = read('ldd-ui-upgrade.js');
const themes = ['cyber-night','galaxy-explorer'];
function tokens(theme) {
 const result = {};
 for (const m of css.matchAll(/body\[data-ldd-web-skin="([^"]+)"\]\s*\{([^{}]*)\}/g)) {
  if (m[1] !== theme) continue;
  for (const p of m[2].matchAll(/(--[\w-]+)\s*:\s*([^;{}]+);/g)) result[p[1]]=p[2].trim();
 }
 return result;
}
function luminance(hex) {
 assert.match(hex,/^#[0-9a-f]{6}$/i);
 const rgb=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
 return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
}
function contrast(a,b) { const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); }
for (const theme of themes) {
 test(theme+' has complete semantic palette',()=>{
  const t=tokens(theme);
  for(const key of ['--signature-hero','--signature-card','--signature-accent','--signature-line','--nav-chrome','--nav-selected','--study-paper','--study-ink','--teacher-workspace','--teacher-row','--discovery-base']) assert.ok(t[key],key);
 });
 test(theme+' reading, navigation and raised surface contrast',()=>{
  const t=tokens(theme);
  for(const [fg,bg] of [[t['--study-ink'],t['--study-paper']],['#f4f6fb',t['--nav-selected']],[t['--text-muted'],t['--ldd-color-surface-raised']],[t['--text-light'],t['--ldd-color-surface-raised']],[t['--ldd-color-accent-text'],t['--ldd-color-accent-bg']]]) assert.ok(contrast(fg,bg)>=4.5,fg+' on '+bg);
 });
}
test('theme stylesheet is versioned',()=>assert.match(loader,/ldd-skin-universal\.css\?v=[\w-]+/));
test('shared theme reduced motion and touch rules exist',()=>{
 assert.match(css,/@media\s*\(prefers-reduced-motion:reduce\)\s*\{\s*body\[data-ldd-web-skin\][^{}]+\.ldd-shop-card[^{}]+\{[^{}]*animation:none !important;[^{}]*transition:none !important;/);
 assert.match(css,/@media\s*\(hover:none\)\s*\{\s*body\[data-ldd-web-skin\][^{}]+\.ldd-shop-card[^{}]+\{[^{}]*transform:none !important;/);
});
