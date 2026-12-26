'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = name => path.resolve(__dirname,'..',name);
const read = name => fs.readFileSync(file(name),'utf8');

module.exports = async function studyBrowser(browser, output) {
  const context = await browser.newContext({serviceWorkers:'block',viewport:{width:360,height:800}});
  const errors=[];
  try {
    await context.route('**/*',route=>route.abort());
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    await page.setContent('<main id="tab-trang-chu" class="active"><div class="ldd-study-companion"></div></main><section id="practice"><div class="ldd-listening-track-picker"></div></section>');
    for(const name of ['ldd-skill-roadmap.css','ldd-owl-friend.css','ldd-ui-today.css','ldd-skin-universal.css','ldd-learning-ui.css'])
      await page.addStyleTag({path:file(name)});
    const today=read('ldd-ui-today.js');
    await page.addScriptTag({content:today.slice(today.indexOf('let owlInstance'),today.indexOf('let lastCompanionMilestone'))});
    await page.addScriptTag({path:file('ldd-companions.js')});
    await page.evaluate(()=>{
      const box=document.querySelector('.ldd-study-companion');
      document.body.classList.add('ldd-authenticated');
      box.style.setProperty('--ldd-owl-eye-radius', '18%');
      box.innerHTML=['owl','cat','frog','wolf'].map(k=>window.LDDCompanions.svg(k)).join('');
    });
    await page.addScriptTag({path:file('ldd-owl-friend.js')});
    // The live renderers are interactive SVGs. Check the actual computed
    // gradient, not a serialized copy of the markup (which never changes).
    const friends = page.locator('svg.ldd-companion-owl[data-owl-friend="1"][role="button"]');
    await friends.nth(3).waitFor({state:'attached',timeout:5000});
    assert.equal(await friends.count(), 4);
    const owl = friends.first();
    const stop = owl.locator('stop').nth(1);
    const before = await stop.evaluate(el=>getComputedStyle(el).getPropertyValue('stop-color'));
    assert.ok(before);
    await page.evaluate(()=>{document.body.dataset.lddWebSkin='pink-dream';});
    await page.waitForFunction(prev=>{
      const stops = document.querySelectorAll('.ldd-companion-owl stop');
      return stops.length >= 2 && getComputedStyle(stops[1]).getPropertyValue('stop-color') !== prev;
    },before,{timeout:3000});
    await owl.press('Enter');
    assert.equal(await page.locator('.ldd-study-companion').evaluate(box=>
        box.style.getPropertyValue('--ldd-owl-eye-radius')), '50%');
    const road=read('ldd-skill-roadmap.js');
    await page.addScriptTag({content:road.slice(road.indexOf('const AUDIENCES'),road.indexOf('const SKILLS'))+
        road.slice(road.indexOf('const miniLessons'),road.indexOf('function renderHub'))});
    await page.evaluate(()=>addMiniLesson(document.querySelector('#practice'),'reading','foundation'));
    await page.locator('.ldd-mini > summary').click();
    await page.getByLabel('Mục tiêu luyện nhanh').selectOption('ielts');
    await page.getByLabel('Bài luyện nhanh').selectOption('4');
    await page.getByRole('button',{name:'The effect may depend on class format.'}).click();
    assert.match(await page.locator('.ldd-mini [role=status]').textContent(),/Chính xác/);
    for(const width of [320,390,768,1440]){
      await page.setViewportSize({width,height:800});
      assert(await page.locator('.ldd-mini').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    }
    await page.screenshot({path:path.join(output,'study-friends.png')});
    // Compare against the actual pre-redesign styles at each width. Neither
    // CSS specificity nor !important layers may move the original regions.
    const homePage = await context.newPage();
    await homePage.setContent(`<body class="ldd-authenticated ldd-ui-v2"><div id="inside" style="display:block">
      <main class="main-tab-content active" id="tab-trang-chu"><div class="ldd-home-dashboard">
        <div class="ldd-home-main"><div class="ldd-home-intro">Tin ngắn</div>
          <div class="ldd-home-tools"><div class="ldd-home-actions"><button class="ldd-home-action">Từ vựng</button></div>
          <section id="ldd-home-study-feedback"><h3>Nhận xét</h3></section></div></div>
        <aside class="ldd-home-side ldd-today-shell"><div class="ldd-today-tasks" id="ldd-today-tasks">
          <div class="ldd-study-overview"><div class="ldd-study-week">Tuần</div>
          <div class="ldd-study-next">Hôm nay</div><div class="ldd-home-discovery">Truyện</div></div>
          <section class="ldd-study-plan"><details><summary>Đã hoàn thành</summary><p>Đã luyện</p></details></section>
        </div></aside><div class="ldd-home-live-panel" id="ldd-home-live-panel">
          <div class="ldd-home-live-card">Ôn lại</div><div class="ldd-home-live-card">Top 5</div>
        </div></div></main></div></body>`);
    for (const name of ['stylephonetics.css','ldd-ui-home-phonetics.css','ldd-ui-today.css','ldd-ui-timers.css','ldd-mascot-oci.css','ldd-skin-universal.css'])
      // The offline context blocks the external Google Fonts import.
      await homePage.addStyleTag({content:read(name).replace(/^@import url\(['"]https:\/\/fonts\.googleapis\.com\/[^'"]+['"]\);/gm,'')});
    const capture = async width => {
      await homePage.setViewportSize({width,height:850});
      return homePage.evaluate(()=>['#tab-trang-chu','.ldd-home-dashboard','.ldd-home-main','.ldd-home-side',
        '.ldd-study-overview','.ldd-home-actions','.ldd-study-week','.ldd-home-discovery','#ldd-home-live-panel'].map(selector=>{
          const el=document.querySelector(selector),s=getComputedStyle(el);
          return [selector,s.display,s.order,s.gridArea,s.gridTemplateAreas,s.flexDirection,s.padding,s.gap];
        }));
    };
    const widths=[320,390,768,1366], baseline=[];
    for(const width of widths) baseline.push(await capture(width));
    await homePage.addStyleTag({path:file('ldd-learning-ui.css')});
    for (const [i,width] of widths.entries()) {
      assert.deepEqual(await capture(width),baseline[i],'Classic layout changed at '+width);
      const visible=await homePage.evaluate(()=>Array.from(document.querySelectorAll('.ldd-study-plan,#ldd-home-study-feedback,.ldd-home-live-card'),
        el=>el.offsetWidth>0 && parseFloat(getComputedStyle(el).borderRadius)>0));
      assert.deepEqual(visible,[true,true,true,true]);
    }
    await homePage.locator('summary').click();
    assert.equal(await homePage.locator('details').evaluate(el=>el.open),true);
    await homePage.close();
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }
};
