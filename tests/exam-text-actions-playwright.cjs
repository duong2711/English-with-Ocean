// Browser regression test for the shared three-action exam text toolbar.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

const root=path.resolve(__dirname,'..');
const actions=fs.readFileSync(path.join(root,'ldd-text-actions.js'),'utf8');
const styles=fs.readFileSync(path.join(root,'ldd-text-actions.css'),'utf8');

async function install(page,kind){
  const rootMarkup=kind==='teacher'
    ? '<div id="ctest-result-sections" data-ldd-teacher-review="true" data-ldd-text-actions=""><p id="exam-copy">The quick brown fox jumps over the lazy dog.</p></div>'
    : '<div id="ctest-take-sections" class="ldd-exam-lookup-root"><p id="exam-copy">The quick brown fox jumps over the lazy dog.</p></div>';
  await page.setContent('<!doctype html><html><head><meta charset="utf-8"></head><body>'+
    '<main id="ctest-take-view">'+rootMarkup+'</main></body></html>');
  await page.addStyleTag({content:styles});
  await page.addScriptTag({content:"window.LDDTestAnnotations={isTeacherReview:data=>!!data.range.commonAncestorContainer.parentElement?.closest('[data-ldd-teacher-review=\"true\"]')};"});
  await page.addScriptTag({content:actions});
  await page.waitForSelector('.ldd-text-action-menu');
}

async function selectText(page){
  await page.evaluate(()=>{
    const node=document.querySelector('#exam-copy').firstChild;
    const start=node.nodeValue.indexOf('quick');
    const end=node.nodeValue.indexOf('fox')+3;
    const range=document.createRange();
    range.setStart(node,start);
    range.setEnd(node,end);
    const selection=window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  });
}

(async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.EXAM_BROWSER_PATH||undefined,
    args:['--no-sandbox','--disable-dev-shm-usage'],
    headless:true
  });
  try{
    for(const kind of ['student','teacher']){
      const page=await browser.newPage({viewport:{width:1280,height:800}});
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await install(page,kind);
      const text=page.locator('#exam-copy');
      const menu=page.locator('.ldd-text-action-menu');

      // Selecting text: selectionchange must never open the test toolbar.
      await selectText(page);
      await page.waitForTimeout(550);
      assert.equal(await menu.isVisible(),false,kind+': drag selection must not open the toolbar');

      // One click is inert, even if an old selection remains active.
      await text.click();
      assert.equal(await menu.isVisible(),false,kind+': single click must not open the toolbar');

      // Only the explicit double-click opens the three actions.
      await text.dblclick();
      await menu.waitFor({state:'visible'});
      assert.equal(await menu.locator('[data-action]').count(),3);
      assert.deepEqual(
        await menu.locator('[data-action]').evaluateAll(items=>items.map(item=>item.dataset.action)),
        ['translate','highlight','note']
      );
      assert.deepEqual(errors,[]);
      await page.close();
      console.log('PASS '+kind+' exam: selecting and single click stay closed; double-click opens exactly three actions.');
    }

    const mobile=await browser.newPage({
      viewport:{width:390,height:844},
      isMobile:true,
      hasTouch:true
    });
    const mobileErrors=[];
    mobile.on('pageerror',error=>mobileErrors.push(error.message));
    await install(mobile,'student');
    const text=mobile.locator('#exam-copy');
    const menu=mobile.locator('.ldd-text-action-menu');
    await text.tap();
    assert.equal(await menu.isVisible(),false,'mobile single tap must not open the toolbar');
    await text.tap();
    await menu.waitFor({state:'visible',timeout:1500});
    assert.equal(await menu.locator('[data-action]').count(),3);
    assert.deepEqual(mobileErrors,[]);
    console.log('PASS mobile exam: one tap stays closed; two quick taps open exactly three actions.');
  }finally{
    await browser.close();
  }
})().catch(error=>{
  console.error(error);
  process.exitCode=1;
});
