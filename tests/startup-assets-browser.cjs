/* Offline startup checks. Run with Playwright and optional CHROMIUM_PATH.
 * Mock an admitted screen only after the real signed-out bootstrap completes.
 * No credentials, cookies, CDN access or backend requests are needed. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const origin = 'http://ldd.test';
const sdk = `(() => {
  const account = id => id && ({
    user:{id,email:id+'@example.test',user_metadata:{has_seen_onboarding_tour:true}},
    access_token:'offline'
  });
  const listeners = new Set();
  let session = account(sessionStorage.getItem('offline-user'));
  let storageKey;
  function storeSession() {
    if (session && storageKey) localStorage.setItem(storageKey, JSON.stringify(session));
  }
  window.setOfflineUser = id => {
    session = account(id);
    storeSession();
    listeners.forEach(cb => cb(id ? 'SIGNED_IN' : 'SIGNED_OUT',session));
  };
  const empty = new Proxy({}, {get: (_,key) => key === 'then'
    ? resolve => resolve({data:[],error:null}) : () => empty});
  const client = {
    auth: {
      getSession: async () => ({data:{session}}),
      getUser: async () => ({data:{user:session?.user}}),
      onAuthStateChange: cb => {
        listeners.add(cb);
        queueMicrotask(() => cb('INITIAL_SESSION',session));
        return {data:{subscription:{unsubscribe(){listeners.delete(cb)}}}};
      }
    },
    from: table => table === 'grammar_folders'
      ? {select: () => ({order: async () => ({data:[{id:1,title:'Lesson 1'}]})})} : empty,
    rpc: async () => ({data:[],error:null})
  };
  window.supabase = { createClient: url => {
    storageKey = 'sb-' + new URL(url).hostname.split('.')[0] + '-auth-token';
    storeSession();
    return client;
  }};
})();`;

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
  const errors = [];
  let attempts = 0;
  let activityRequests = 0;
  let failActivity = false;
  try {
    const page = await browser.newPage({reducedMotion:'reduce', serviceWorkers:'block'});
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.href === 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2') {
        return route.fulfill({contentType:'application/javascript', body:sdk});
      }
      if (url.pathname === '/functions/v1/verify-device') {
        return route.fulfill({json:{trusted:true}, headers:{'access-control-allow-origin':'*'}});
      }
      if (url.origin !== origin) return route.abort();
      const file = url.pathname.substring(1) || 'index.html';
      if (!/^[\w.-]+\.(js|css|html)$/.test(file)) return route.abort();
      if (file === 'ldd-vocabulary-activities.js') {
        activityRequests++;
        if (failActivity) return route.abort();
      }
      if (file === 'ldd-conjunction-data.js' && ++attempts === 1) return route.abort();
      return route.fulfill({path:path.join(__dirname, '..', file)});
    });
    const admit = async restored => {
      const before = activityRequests;
      await page.goto(origin);
      await page.waitForFunction(() => window.LDDLazy && window.supabase.__lddShared);
      assert.equal(await page.locator('#schedule-grid .slot').count(), 238);
      assert.equal(await page.locator('script[src*="topics-data"]').count(), 0);
      assert.equal(activityRequests, before, 'activity code stays off the login screen');
      assert.equal(await page.evaluate(() => typeof window.LDDCreateVocabularyActivities), 'undefined');
      await page.evaluate(restored => {
        if (restored) {
          document.querySelectorAll('.main-tab-content.active').forEach(el => el.classList.remove('active'));
          document.getElementById('tab-luyen-viet').classList.add('active');
        }
        document.getElementById('inside').style.display = 'block';
        document.getElementById('auth-container').style.display = 'none';
        document.body.classList.add('ldd-authenticated');
        return Promise.all(['app','parent-shells','roadmap','luyen-nghe'].map(window.LDDLazy.load));
      },restored);
    };
    await admit(false);
    assert.equal(await page.evaluate(() => !!(window.kidTopicsAPI && window.thcsUnitsAPI)),true);
    assert.equal(activityRequests,1);
    assert.equal(attempts,0);
    assert.equal(await page.locator('script[src*="thcs-writing.js"],script[src*="beautiful-backgrounds"]').count(),0);
    await page.evaluate(() => window.LDDLazy.load('tu-vung'));
    assert.equal(attempts,1);
    assert.equal(activityRequests,1);
    assert.deepEqual(await page.evaluate(() => {
      const {kidTopicsAPI, thcsUnitsAPI} = window;
      window.LDDInitializeVocabularyDataModules();
      const click = id => document.getElementById(id).click();
      click('kid-folder-card');
      const topics = document.querySelectorAll('#kid-topic-grid .kid-topic-card').length;
      click('kid-back-btn');
      click('thcs-folder-card');
      const grades = document.querySelectorAll('#thcs-grade-grid .thcs-grade-card:not(.locked)').length;
      click('thcs-back-btn');
      return [kidTopicsAPI === window.kidTopicsAPI, thcsUnitsAPI === window.thcsUnitsAPI,
        topics > 0 && topics === kidTopicsAPI.getTopics().length, grades];
    }),[true,true,true,12]);
    await page.evaluate(() => window.LDDVocabNavigation.openFolder('conj-folder-card'));
    await page.waitForFunction(() => document.querySelectorAll('#conj-content .conj-category').length === 4);
    assert.equal(attempts,2);
    await page.evaluate(() => {
      document.querySelector('#conj-subtabs [data-conj-view="practice"]').click();
      document.getElementById('conj-practice-start-btn').click();
    });
    await page.waitForFunction(() => document.getElementById('conj-practice-sentence').textContent.trim());
    await page.evaluate(() => {
      document.getElementById('conj-back-btn').click();
      document.querySelector('[data-main-target="tab-luyen-viet"]').dispatchEvent(new Event('focusin',{bubbles:true}));
    });
    await page.waitForFunction(() => window.LDDLazy.isReady('luyen-viet'));
    assert.equal(await page.locator('script[src*="grade7-data.js"]').count(),1);
    await admit(true);
    await page.waitForFunction(() => window.LDDLazy.isReady('luyen-viet'));
    await page.evaluate(() => document.querySelector('#tab-luyen-viet [data-skill-audience="thcs"]').click());
    await page.waitForSelector('#tab-luyen-viet .tw-top',{state:'attached'});
    assert.equal(await page.locator('script[src*="ldd-thcs-writing.js"]').count(),1);
    failActivity = true;
    await admit(false);
    assert.equal(await page.evaluate(() => window.LDDLazy.isReady('app')),false);
    assert.equal(activityRequests,3);
    failActivity = false;
    await page.evaluate(() => Promise.all(['app','tu-vung'].map(window.LDDLazy.load)));
    assert.equal(activityRequests,4);
    assert.equal(await page.evaluate(() => !!(window.kidTopicsAPI && window.thcsUnitsAPI)),true);
    // Exercise the real auth callbacks and saved vocabulary route with a
    // local SDK fixture. Hold back Grade 7 until the app is already ready.
    await page.evaluate(() => {
      sessionStorage.setItem('offline-user','student-a');
      localStorage.setItem('ldd_device_token::student-a@example.test','offline');
      localStorage.setItem('ldd_device_token::student-b@example.test','offline');
      document.querySelector('.main-tab-btn[data-main-target="tab-tu-vung"]').click();
      localStorage.setItem('ldd_vocab_thcs_location_v1:student-a',JSON.stringify({
        view:'unit', grade:7, unitId:'u1', sub:'translate', translateIndex:1, draft:'my draft'
      }));
    });
    let releaseGrade;
    const gate = new Promise(resolve => { releaseGrade = resolve; });
    await page.route('**/grade7-data.js*', async route => {await gate; await route.fallback();});
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => window.LDDLazy?.isReady('app'));
    await page.waitForFunction(() => document.querySelector('script[src*="grade7-data.js"]'));
    releaseGrade();
    await page.waitForFunction(() => document.querySelector('#thcs-translate-blank-input')?.value === 'my draft');
    assert.equal(activityRequests,5);
    // Deliver both auth events within one runtime to catch stale account captures.
    await page.evaluate(() => window.setOfflineUser(null));
    await page.waitForFunction(() => !document.body.classList.contains('ldd-authenticated'));
    await page.evaluate(() => window.setOfflineUser('student-b'));
    await page.waitForFunction(() => document.body.classList.contains('ldd-authenticated'));
    await page.evaluate(() => document.getElementById('thcs-folder-card').click());
    assert.deepEqual(await page.evaluate(() => ['student-a','student-b'].map(id =>
      JSON.parse(localStorage.getItem('ldd_vocab_thcs_location_v1:'+id))?.view)),['unit','grades']);
    assert.equal(activityRequests,5);
    // Grammar → Comics: switch grades before the series list finishes loading.
    // A stale list callback must not leave the current grade empty.
    const grades = [];
    let delayComics = false;
    let releaseComics;
    const comicGate = new Promise(resolve => { releaseComics = resolve; });
    await page.route('**/grade*-data.js*', async route => {
      const grade = Number(route.request().url().match(/grade(\d+)-data/)[1]);
      grades.push(grade);
      if (delayComics && grade === 7) await comicGate;
      return route.fallback();
    });
    const visit = async name => {
      await page.evaluate(name => {
        document.querySelector('.main-tab-btn[data-main-target="tab-'+name+'"]').click();
        return window.LDDLazy.load(name);
      },name);
    };
    const click = selector => page.locator(selector).first().evaluate(node => node.click());
    const series = '[data-series-id="dung-duong-school-story"]';
    // Isolate this cold visit from the saved student route in the prior case.
    await page.addInitScript(() => {
      sessionStorage.clear();
      localStorage.clear();
      history.replaceState(null, '');
    });
    await admit(false);
    await visit('ngu-phap');
    await click('.grammar-folder-card');
    assert.equal(await page.locator('#grammar-panel-title').textContent(),'Lesson 1');
    assert.deepEqual(grades,[6]);
    await visit('giai-tri');
    assert.deepEqual(grades,[6]);
    delayComics = true;
    await click('#ldd-ent-comics-entry');
    await click(series);
    for (const grade of [7,12,7]) await click('.ldd-ent-grade-btn[data-grade="'+grade+'"]');
    releaseComics();
    await page.waitForFunction(() => document.querySelectorAll('.ldd-ent-chapter-card').length === 12);
    assert.equal(await page.locator('.ldd-ent-grade-btn.is-active').getAttribute('data-grade'),'7');
    const chapters = page.locator('.ldd-ent-chapter-card');
    assert.match(await chapters.first().textContent(),/Lớp 7/);
    const counts = [];
    for(let grade = 6; grade<=12; grade++){
      await click('.ldd-ent-grade-btn[data-grade="'+grade+'"]');
      counts.push(await chapters.count());
    }
    assert.deepEqual(counts,[12,12,12,12,10,10,10]);
    assert.equal(counts.reduce((sum,count)=>sum+count,0),78);
    await click('#ldd-ent-comics-panel [data-ent-back]');
    await click('#ldd-ent-comics-entry');
    assert.match(await page.locator(series).textContent(),/78 chương/);
    await visit('tu-vung');
    assert.equal(grades.length,12);
    assert.equal(new Set(grades).size,12);
    assert.deepEqual(errors,[]);
    console.log('PASS: signed-out shell, deferred vocabulary, offline retry, practice, focus, restored writing and translation, account switch, grammar and delayed comics');
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error);process.exitCode = 1;});
