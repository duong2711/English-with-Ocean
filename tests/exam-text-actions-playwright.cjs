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
  await page.addScriptTag({content:"window.LDDTestAnnotations={isTeacherReview:data=>!!data.range.commonAncestorContainer.parentElement?.closest('[data-ldd-teacher-review]')};"});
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

async function dragSelectText(page){
  const points=await page.locator('#exam-copy').evaluate(el=>{
    const node=el.firstChild;
    const start=node.nodeValue.indexOf('quick');
    const end=node.nodeValue.indexOf('fox')+3;
    const first=document.createRange();
    first.setStart(node,start);
    first.setEnd(node,start+1);
    const last=document.createRange();
    last.setStart(node,end-1);
    last.setEnd(node,end);
    const a=first.getBoundingClientRect();
    const b=last.getBoundingClientRect();
    return {
      x1:a.left+1,y1:a.top+a.height/2,
      x2:b.right-1,y2:b.top+b.height/2
    };
  });
  await page.mouse.move(points.x1,points.y1);
  await page.mouse.down();
  await page.mouse.move(points.x2,points.y2,{steps:12});
  await page.mouse.up();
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

      // Native text selection (the browser selectionchange event) opens all
      // three actions for both learner and teacher exam views.
      await dragSelectText(page);
      await menu.waitFor({state:'visible',timeout:1500});
      assert.equal(await menu.locator('[data-action]').count(),3,kind+': selection opens three actions');
      assert.deepEqual(
        await menu.locator('[data-action]').evaluateAll(items=>items.map(item=>item.dataset.action)),
        ['translate','highlight','note']
      );

      // A plain click after clearing the selection must not reopen the menu.
      await page.evaluate(()=>window.getSelection()?.removeAllRanges());
      await page.waitForTimeout(450);
      assert.equal(await menu.isVisible(),false,kind+': cleared selection closes the toolbar');
      await text.click({position:{x:4,y:10}});
      await page.waitForTimeout(100);
      assert.equal(await menu.isVisible(),false,kind+': single click stays inert');

      // Double-click still selects a word and exposes the same three actions.
      await text.dblclick({position:{x:50,y:10}});
      await menu.waitFor({state:'visible',timeout:1500});
      assert.equal(await menu.locator('[data-action]').count(),3);
      assert.deepEqual(errors,[]);
      await page.close();
      console.log('PASS '+kind+' exam: text selection and double-click show three actions; plain click stays closed.');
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

    // Simulate the native selection created by a long-press/drag on mobile.
    await selectText(mobile);
    await menu.waitFor({state:'visible',timeout:1500});
    assert.equal(await menu.locator('[data-action]').count(),3);
    assert.deepEqual(mobileErrors,[]);
    console.log('PASS mobile exam: long-press text selection opens all three actions; one tap stays closed.');
  }finally{
    await browser.close();
  }
})().catch(error=>{
  console.error(error);
  process.exitCode=1;
})();
