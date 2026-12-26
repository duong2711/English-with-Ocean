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
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }
};
