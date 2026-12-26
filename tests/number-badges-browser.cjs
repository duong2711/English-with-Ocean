'use strict';
// Offline browser regression: no application scripts, authentication, or network.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const origin = 'http://badges.test';
const base = ['stylephonetics.css', 'ldd-ui-upgrade.css', 'ldd-web-skins.css',
  'ldd-home-blue-preview.css', 'ldd-ui-today.css', 'ldd-skin-universal.css',
  'ldd-theme-custom.css', 'ldd-lucian-ui-system.css', 'ldd-lucian-menu.css',
  'ldd-learning-ui.css', 'ldd-mobile-navigation.css'];
const lazy = ['ldd-ui-home-phonetics.css', 'ldd-ui-vocab-grammar.css'];
const markup = `<body class="ldd-ui-v2 ldd-authenticated ldd-blue-app-theme-active">
<div id="inside" style="display:block">
<section id="tab-trang-chu" class="main-tab-content active">
<button class="ldd-home-action" style="width:140px"><span class="ldd-home-action-icon">A</span><span class="ldd-home-action-badge" data-number>7</span></button>
</section>
<div style="display:flex;gap:8px">
<button class="header-tab-btn">Kiểm tra<span class="tab-badge-count" data-number>7</span></button>
<button class="header-tab-btn">Nền tảng<span class="tab-badge-count tab-badge-dot"></span></button>
</div>
<div id="vocab-folder-grid"><div class="folder-card"><span class="ldd-vocab-card-icon">A</span><span class="tab-badge-count tab-badge-count-corner" data-number>7</span></div>
<div class="folder-card"><span class="ldd-vocab-card-icon">B</span><span class="ldd-incomplete-number-badge" data-number>7</span></div></div>
<div id="kiemtra-folder-grid"><div class="folder-card"><span class="ldd-folder-card-icon">A</span><span class="tab-badge-count tab-badge-count-corner" data-number>7</span></div></div>
<div style="display:flex"><button class="account-menu-item"><span class="account-menu-label">Duyệt thiết bị</span><span id="device-approval-badge" class="ldd-number-badge" data-number>7</span></button></div>
<span class="tab-badge-count" style="display:none" id="hidden-inline">0</span><span class="ldd-home-action-badge" hidden id="hidden-attr">0</span>
</div></body>`;
(async () => {
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox']});
  try {
    const page = await browser.newPage();
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/') return route.fulfill({contentType:'text/html', body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">'+base.map(f=>'<link rel="stylesheet" href="/'+f+'">').join('')+markup});
      const file = url.pathname.slice(1);
      if (!/^[-\w.]+\.css$/.test(file) || !fs.existsSync(path.join(root,file))) return route.abort();
      return route.fulfill({path:path.join(root,file),contentType:'text/css'});
    });
    for (const order of [lazy,[...lazy].reverse()]) {
      await page.goto(origin);
      for (const f of order) await page.addStyleTag({url:origin+'/'+f});
      for (const width of [360,768,1366]) {
        await page.setViewportSize({width,height:900});
        for (const theme of ['', 'pink-dream','cyber-night','sky-paradise','nature-forest','galaxy-explorer']) {
          await page.evaluate(theme=>{
            if(theme) document.body.dataset.lddWebSkin=theme;
            else delete document.body.dataset.lddWebSkin;
          },theme);
          for (const n of ['0','7','99','1000']) {
            const stats = await page.evaluate(n=>{
              const nodes = [...document.querySelectorAll('[data-number]')];
              for(const el of nodes) el.textContent=n;
              const geometry = el => {
                const s=getComputedStyle(el),r=el.getBoundingClientRect();
                return {width:r.width,height:r.height,minWidth:s.minWidth,padding:s.padding,border:s.borderWidth,radius:s.borderRadius,fontSize:s.fontSize,fontWeight:s.fontWeight,lineHeight:s.lineHeight,align:s.alignItems,justify:s.justifyContent,whiteSpace:s.whiteSpace};
              };
              return {numbers:nodes.map(geometry),dot:geometry(document.querySelector('.tab-badge-dot')),
                hidden:['hidden-inline','hidden-attr'].map(id=>getComputedStyle(document.getElementById(id)).display)};
            },n);
            const label = `${theme||'default'} / ${width}px / ${n}`;
            assert.equal(stats.numbers[0].height,22,label);
            for (const shape of stats.numbers) assert.deepEqual(shape,stats.numbers[0],label);
            assert.equal(stats.dot.width,9,label);
            assert.equal(stats.dot.height,9,label);
            assert.deepEqual(stats.hidden,['none','none'],label);
          }
        }
      }
    }
    console.log('Numeric badges: 2 CSS orders × 3 viewports × 6 themes × 4 counts; hidden and dot states preserved.');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
