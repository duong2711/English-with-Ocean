// Browser-level regression test for the shared exam Matching interaction.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

const root=path.resolve(__dirname,'..');
const helper=fs.readFileSync(path.join(root,'ldd-exam-matching.js'),'utf8');
const css=fs.readFileSync(path.join(root,'ldd-exam-matching.css'),'utf8');

async function installFixture(page){
  await page.setContent('<!doctype html><html><head><meta charset="utf-8"></head><body><main id="fixtures"></main></body></html>');
  await page.addStyleTag({content:css});
  await page.addScriptTag({content:helper});
  await page.evaluate(()=>{
    const host=document.getElementById('fixtures');
    const options=[
      {value:'A',label:'A. Đáp án thứ nhất'},
      {value:'B',label:'B. Đáp án thứ hai'},
      {value:'C',label:'C. Đáp án thứ ba'}
    ];
    const changes=[];
    function add(label){
      const section=document.createElement('section');
      const title=document.createElement('p');
      title.textContent=label;
      const picker=window.LDDExamMatching.createPicker({
        value:'',
        options,
        placeholder:'— Chọn đáp án —',
        ariaLabel:label,
        onChange:value=>changes.push({label,value})
      });
      section.append(title,picker.element);
      host.append(section);
      return picker;
    }
    window.matchingFixture={
      first:add('Câu Matching thứ nhất'),
      second:add('Câu Matching thứ hai'),
      changes
    };
  });
}

(async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.EXAM_BROWSER_PATH||undefined,
    args:['--no-sandbox','--disable-dev-shm-usage'],
    headless:true
  });
  try{
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await installFixture(page);
    const first=page.locator('.ldd-exam-match-picker').nth(0);
    const second=page.locator('.ldd-exam-match-picker').nth(1);
    const firstTrigger=first.locator('.ldd-exam-match-trigger');
    const firstMenu=first.locator('.ldd-exam-match-menu');

    // One click selects/highlights the matching question but does not open options.
    await firstTrigger.click();
    assert(await first.evaluate(el=>el.classList.contains('is-active')));
    assert.equal(await firstTrigger.getAttribute('aria-expanded'),'false');
    assert.equal(await firstMenu.isVisible(),false);
    assert.equal(await page.evaluate(()=>matchingFixture.first.getValue()),'');
    assert.equal(await page.evaluate(()=>matchingFixture.changes.length),0);

    // A second rapid click (double-click) opens all three answer choices.
    await firstTrigger.dblclick();
    assert.equal(await firstTrigger.getAttribute('aria-expanded'),'true');
    assert.equal(await firstMenu.isVisible(),true);
    assert.equal(await first.locator('.ldd-exam-match-option').count(),3);

    // Clicking an answer chooses it, closes the option list and persists once.
    await first.locator('.ldd-exam-match-option').nth(1).click();
    assert.equal(await page.evaluate(()=>matchingFixture.first.getValue()),'B');
    assert.equal((await firstTrigger.textContent()).trim(),'B. Đáp án thứ hai');
    assert.equal(await firstMenu.isVisible(),false);
    assert.deepEqual(await page.evaluate(()=>matchingFixture.changes),[
      {label:'Câu Matching thứ nhất',value:'B'}
    ]);

    // Selecting another question moves the active highlight and closes any open menu.
    await firstTrigger.dblclick();
    assert.equal(await firstMenu.isVisible(),true);
    await page.locator('body').click({position:{x:1,y:1}});
    assert.equal(await firstMenu.isVisible(),false);
    await second.locator('.ldd-exam-match-trigger').click();
    assert(await second.evaluate(el=>el.classList.contains('is-active')));
    assert.equal(await first.evaluate(el=>el.classList.contains('is-active')),false);
    assert.equal(await firstMenu.isVisible(),false);
    assert.equal(await second.locator('.ldd-exam-match-menu').isVisible(),false);

    // Keyboard access remains available; Escape closes the list without changing the answer.
    const secondTrigger=second.locator('.ldd-exam-match-trigger');
    await secondTrigger.focus();
    await secondTrigger.press('Enter');
    assert.equal(await second.locator('.ldd-exam-match-menu').isVisible(),true);
    await secondTrigger.press('Escape');
    assert.equal(await second.locator('.ldd-exam-match-menu').isVisible(),false);
    assert.equal(await page.evaluate(()=>matchingFixture.second.getValue()),'');

    assert.deepEqual(errors,[]);
    console.log('PASS desktop Matching: single click selects; double-click opens three options; option click saves selection.');
    console.log('PASS desktop Matching: active question is unique; keyboard Enter/Escape works.');

    // Touch devices receive two-tap-as-double-click behavior as many mobile
    // browsers do not dispatch a native dblclick event.
    const mobile=await browser.newPage({
      viewport:{width:390,height:844},
      isMobile:true,
      hasTouch:true
    });
    const mobileErrors=[];
    mobile.on('pageerror',error=>mobileErrors.push(error.message));
    await installFixture(mobile);
    const mobilePicker=mobile.locator('.ldd-exam-match-picker').first();
    const mobileTrigger=mobilePicker.locator('.ldd-exam-match-trigger');
    await mobileTrigger.tap();
    assert.equal(await mobilePicker.locator('.ldd-exam-match-menu').isVisible(),false);
    assert.equal(await mobile.evaluate(()=>matchingFixture.first.getValue()),'');
    await mobileTrigger.tap();
    assert.equal(await mobilePicker.locator('.ldd-exam-match-menu').isVisible(),true);
    assert.equal(await mobilePicker.locator('.ldd-exam-match-option').count(),3);
    await mobilePicker.locator('.ldd-exam-match-option').nth(2).tap();
    assert.equal(await mobile.evaluate(()=>matchingFixture.first.getValue()),'C');
    assert.deepEqual(await mobile.evaluate(()=>matchingFixture.changes),[
      {label:'Câu Matching thứ nhất',value:'C'}
    ]);
    assert.deepEqual(mobileErrors,[]);
    console.log('PASS mobile Matching: one tap selects; two quick taps open three options; choosing an option saves.');

  }finally{
    await browser.close();
  }
})().catch(error=>{
  console.error(error);
  process.exitCode=1;
});
