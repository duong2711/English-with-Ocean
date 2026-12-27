'use strict';
// Offline Chromium: actual stylesheets + representative DOM, no remote APIs.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { keyFor } = require('../ldd-theme-custom.js');
const root = path.resolve(__dirname, '..');
const origin = 'http://cascade.test';
const base = ['stylephonetics.css','ldd-ui-upgrade.css','ldd-web-skins.css','ldd-shop.css',
  'ldd-home-blue-preview.css','ldd-ui-today.css','ldd-skin-universal.css','ldd-theme-custom.css',
  'ldd-lucian-ui-pilot.css','ldd-lucian-ui-system.css','ldd-lucian-home.css','ldd-lucian-menu.css',
  'ldd-effects-control.css','ldd-learning-ui.css','ldd-ui-home-phonetics.css','ldd-quick-lookup.css'];
const routeStyles = ['ldd-ui-vocab-grammar.css','ldd-ui-roadmap-news.css','ldd-skill-roadmap.css','ldd-exam-navigation.css'];
const markup = `<body class="ldd-authenticated ldd-ui-v2" data-ldd-web-skin="cyber-night">
<main id="inside" style="display:block">
<!-- Mirror the real Home ancestors. The task layout uses the today shell container. -->
<div id="tab-trang-chu" class="main-tab-content active ldd-home-page">
  <div class="ldd-home-dashboard">
    <div class="ldd-home-main"></div>
    <aside class="ldd-home-side ldd-today-shell">
      <div id="ldd-today-tasks" class="ldd-today-tasks">
        <div class="ldd-study-overview">
          <div class="ldd-study-week"></div>
          <section class="ldd-study-next ldd-study-next-with-companion">
            <div class="ldd-study-next-copy"><small>Việc hôm nay</small><h3>Từ vựng</h3><p>Hoàn thành bài tập</p><button type="button" data-ldd-control="primary">Bắt đầu luyện →</button></div>
            <div class="ldd-study-companion"></div>
          </section>
          <div class="ldd-home-discovery"></div>
        </div>
        <section class="ldd-study-plan"></section>
      </div>
    </aside>
  </div>
</div>
<div id="tab-tu-vung" class="main-tab-content"><div id="vocab-folder-grid" class="folder-grid"><div class="folder-card" id="myvocab-folder-card" data-ldd-vocab-enhanced="1" data-ldd-vocab-kind="mine"><span class="ldd-vocab-card-icon">☆</span><span class="ldd-vocab-card-copy"><span class="ldd-vocab-card-title">Từ vựng của tôi</span><span class="ldd-vocab-card-subtitle">Kho từ bạn đã lưu khi học và đọc bài</span></span><span class="tab-badge-count tab-badge-count-corner">40</span><span class="ldd-vocab-card-progress">Đã học: 0/108 từ</span></div><div class="folder-card" data-ldd-vocab-enhanced="1"><span class="ldd-vocab-card-icon">☆</span><span class="ldd-vocab-card-copy"><span class="ldd-vocab-card-title">Vận dụng theo chủ đề</span><span class="ldd-vocab-card-subtitle">Flashcard, nối từ và trò chơi · 20 chủ đề</span></span><span class="tab-badge-count tab-badge-count-corner">20</span></div><div class="folder-card" data-ldd-vocab-enhanced="1"><span class="ldd-vocab-card-icon">☆</span><span class="ldd-vocab-card-copy"><span class="ldd-vocab-card-title">Theo chương trình lớp học</span><span class="ldd-vocab-card-subtitle">Từ vựng bám SGK Global Success</span></span></div><div class="folder-card" data-ldd-vocab-enhanced="1"><span class="ldd-vocab-card-icon">☆</span><span class="ldd-vocab-card-copy"><span class="ldd-vocab-card-title">Tin ngắn</span><span class="ldd-vocab-card-subtitle">Đọc báo, tra từ và luyện dịch thực tế</span></span><span class="tab-badge-count tab-badge-count-corner">86</span></div><div class="folder-card" data-ldd-vocab-enhanced="1"><span class="ldd-vocab-card-icon">☆</span><span class="ldd-vocab-card-copy"><span class="ldd-vocab-card-title">Podcast</span><span class="ldd-vocab-card-subtitle">Nghe, điền từ và luyện nghe hiểu</span></span><span class="tab-badge-count tab-badge-count-corner">16</span></div><div class="folder-card" hidden style="display:none">Liên từ</div></div></div>
<div id="tab-ngu-phap" class="main-tab-content"><div class="grammar-header"><h2>Ngữ pháp</h2><div class="grammar-search-bar"><span class="grammar-search-icon">⌕</span><input id="grammar-search-input" type="text" placeholder="Tìm kiếm ngữ pháp..." autocomplete="off"><button id="grammar-search-clear" class="grammar-search-clear visible">✕</button></div></div><div id="grammar-folder-grid"><div class="grammar-folder-card">Bài 1</div></div></div>
</main><div id="ldd-quick-lookup-overlay" class="ldd-quick-lookup-overlay" hidden><section class="ldd-quick-lookup-dialog" role="dialog"><button class="ldd-quick-lookup-close">×</button><h2>Tra từ</h2><form><label for="ldd-quick-lookup-input">Từ hoặc cụm từ</label><div class="ldd-quick-lookup-input-row"><input id="ldd-quick-lookup-input" type="text" placeholder="Ví dụ: take care of"><button class="ldd-quick-lookup-submit" type="submit">Tìm kiếm</button></div></form></section></div>
<script src="/ldd-theme-custom.js"></script>`;
const targets = ['.ldd-study-next-copy button','#grammar-search-input','#grammar-search-clear','.ldd-quick-lookup-submit','#ldd-quick-lookup-input'];
const themes = ['', 'pink-dream','cyber-night','sky-paradise','nature-forest','galaxy-explorer'];
async function load(page, files) {
  await page.evaluate(async files=>{for (const f of files) {
    const link=document.createElement('link');link.rel='stylesheet';link.href='/'+f;
    await new Promise((resolve,reject)=>{link.onload=resolve;link.onerror=reject;document.body.append(link);});
  }},files);
}
async function tab(page,id) {
  await page.evaluate(id=>document.querySelectorAll('.main-tab-content').forEach(el=>el.classList.toggle('active',el.id===id)),id);
}
async function configure(page,theme,values) {
  await page.evaluate(({theme,values,key})=>{
    if(theme) document.body.dataset.lddWebSkin=theme; else delete document.body.dataset.lddWebSkin;
    if(theme) localStorage.setItem(key,JSON.stringify({version:2,...values}));
    document.dispatchEvent(new CustomEvent('ldd:auth-boot-complete',{detail:{userId:'fixture'}}));
  },{theme,values,key:keyFor('fixture',theme)});
}
async function snapshot(page,selector) {
  return page.locator(selector).evaluate(el=>{
    const s=getComputedStyle(el),r=el.getBoundingClientRect(),p=el.parentElement.getBoundingClientRect();
    const probe=document.createElement('span');probe.style.cssText='display:none';el.parentElement.append(probe);
    const token=name=>{probe.style.color='var('+name+')';return getComputedStyle(probe).color;};
    const expected={ink:token('--ldd-color-control-text'),field:token('--ldd-color-control-bg'),edge:token('--ldd-readable-control-edge'),accent:token('--ldd-color-accent-bg'),on:token('--ldd-color-on-accent'),accentEdge:token('--ldd-color-accent-border')};probe.remove();
    return {color:s.color,background:s.backgroundColor,bgImage:s.backgroundImage,border:s.borderTopColor,borderWidth:s.borderTopWidth,outline:s.outlineStyle,outlineWidth:s.outlineWidth,outlineColor:s.outlineColor,opacity:s.opacity,width:Math.round(r.width),height:Math.round(r.height),fits:r.width>0&&r.left>=p.left-1&&r.right<=p.right+1,expected};
  });
}
async function assertVocabularyLayout(page,width) {
  await tab(page,'tab-tu-vung');
  const layout=await page.locator('#myvocab-folder-card').evaluate(card=>{
    const rect=el=>{const {x,y,width,height,right,bottom}=el.getBoundingClientRect();return {x,y,width,height,right,bottom};};
    const copy=card.querySelector('.ldd-vocab-card-copy'), icon=card.querySelector('.ldd-vocab-card-icon');
    const progress=card.querySelector('.ldd-vocab-card-progress'),badge=card.querySelector('.tab-badge-count');
    return {card:rect(card),copy:rect(copy),icon:rect(icon),progress:rect(progress),badge:rect(badge),badgePosition:getComputedStyle(badge).position,hidden:card.parentElement.querySelector('[hidden]').getBoundingClientRect().height};
  });
  const {card,copy,icon,progress,badge,badgePosition,hidden}=layout;
  assert.ok(copy.width>card.width*.45,'Personal vocabulary text squeezed by progress');
  assert.ok(copy.x>=icon.right && progress.y>=copy.bottom-1,'Progress must follow description');
  assert.ok(Math.abs(progress.x-(width<=480?icon.x:copy.x))<=1,'Progress alignment');
  assert.ok(progress.right<=card.right+1 && progress.bottom<=card.bottom+1,'Progress fits card');
  assert.equal(badgePosition,'absolute','Corner badge must not occupy a grid track');
  assert.ok(badge.right<=card.right+1 && badge.x>=card.x,'Badge fits card');
  assert.equal(hidden,0,'Hidden vocabulary folder stays hidden');
}
async function collect(page) {
  const result={};
  for (const [i,selector] of targets.entries()) {
    await tab(page,i===0?'tab-trang-chu':'tab-ngu-phap');
    await page.evaluate(show=>document.querySelector('.ldd-quick-lookup-overlay').hidden=!show,i>=3);
    const loc=page.locator(selector);
    await loc.evaluate(el=>{el.disabled=false;el.blur();});
    result[selector]={normal:await snapshot(page,selector)};
    await loc.evaluate(el=>{const before=document.createElement('span');before.tabIndex=0;before.id='cascade-focus-probe';before.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;opacity:0';el.before(before);before.focus();});
    await page.keyboard.press('Tab');
    assert.ok(await loc.evaluate(el=>el===document.activeElement),selector+' did not receive Tab focus');
    await page.locator('#cascade-focus-probe').evaluate(el=>el.remove());
    result[selector].focus=await snapshot(page,selector);
    await loc.evaluate(el=>{el.blur();el.disabled=true;});
    result[selector].disabled=await snapshot(page,selector);
    await loc.evaluate(el=>el.disabled=false);
  }
  return result;
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
  try {
    const context=await browser.newContext({viewport:{width:1200,height:900},reducedMotion:'reduce'});
    await context.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.origin!==origin)return r.abort();
      if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+base.map(f=>'<link rel="stylesheet" href="/'+f+'">').join('')+'<style>*, *::before, *::after {transition:none !important;animation:none !important}</style>'+markup});
      const f=u.pathname.slice(1);
      if(![...base,...routeStyles,'ldd-theme-custom.js'].includes(f))return r.abort();
      return r.fulfill({path:path.join(root,f),contentType:f.endsWith('.css')?'text/css':'application/javascript'});
    });
    const a=await context.newPage(),b=await context.newPage();
    await a.goto(origin);await b.goto(origin);
    await a.evaluate(()=>localStorage.setItem('sb-ywqbaksmmtvwbojcgsdd-auth-token',JSON.stringify({access_token:'fixture',user:{id:'fixture'}})));
    // Both routes load the actual shared grammar/vocabulary bundle. Reverse
    // other feature CSS arrival order to exercise warm/cold lazy routes.
    await tab(a,'tab-ngu-phap');await load(a,routeStyles);
    await tab(b,'tab-trang-chu');await tab(b,'tab-tu-vung');await load(b,[routeStyles[0]]);
    await load(b,routeStyles.slice(1).reverse());await tab(b,'tab-ngu-phap');
    for(const width of [360,1200]) {
      await a.setViewportSize({width,height:900});await b.setViewportSize({width,height:900});
      for(const theme of themes) {
        for(const values of [{brightness:0,separation:0,saturation:0,text:0},{brightness:100,separation:100,saturation:100,text:0}]) {
          await configure(a,theme,values);await configure(b,theme,values);
          await assertVocabularyLayout(a,width);await assertVocabularyLayout(b,width);
          const x=await collect(a),y=await collect(b);
          if(process.env.CASCADE_REPORT){console.log(JSON.stringify({theme,width,values,x,y}));continue;}
          assert.deepEqual(x,y,`${theme||'default'} ${width}: route-dependent CSS`);
          for(const [selector,states] of Object.entries(x)) {
            const {normal,focus,disabled}=states;
            assert.ok(normal.fits,selector+' does not fit');
            assert.ok(focus.outline!=='none'&&parseFloat(focus.outlineWidth)>=2,selector+' keyboard focus missing');
            if(selector.includes('input')) {
              assert.equal(normal.color,normal.expected.ink,selector+' input ink');
              assert.equal(normal.background,normal.expected.field,selector+' input fill');
              if(theme==='cyber-night'||theme==='galaxy-explorer') assert.equal(normal.border,normal.expected.edge,selector+' input edge');
            } else if(selector!=='#grammar-search-clear') {
              assert.equal(normal.color,normal.expected.on,selector+' primary ink');
              assert.equal(normal.background,normal.expected.accent,selector+' primary fill');
              assert.equal(normal.border,normal.expected.accentEdge,selector+' primary edge');
              assert.ok(Number(disabled.opacity)<1,selector+' disabled state');
            }
          }
        }
      }
    }
    // Wide desktop: all five vocabulary cards share one row, as in the reported layout.
    await a.setViewportSize({width:1836,height:900});
    await b.setViewportSize({width:1836,height:900});
    await assertVocabularyLayout(a,1836);await assertVocabularyLayout(b,1836);
    console.log('Vocabulary layout: 2 routes × mobile, desktop and wide desktop');
    console.log('Control cascade: 2 routes × 2 widths × 6 themes × 2 palettes');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
