/* Offline startup checks. Run with Playwright and optional CHROMIUM_PATH.
 * Mock an admitted screen only after the real signed-out bootstrap completes.
 * No credentials, cookies, CDN access or backend requests are needed. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const origin = 'http://ldd.test';
const sdk = `window.supabase = { createClient: () => ({
  auth: {
    getSession: async () => ({data:{session:null}}),
    onAuthStateChange: cb => queueMicrotask(() => cb('INITIAL_SESSION', null))
  },
  rpc: async () => ({data:[],error:null})
}) };`;

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
  const errors = [];
  let attempts = 0;
  try {
    const page = await browser.newPage({reducedMotion:'reduce', serviceWorkers:'block'});
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.href === 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2') {
        return route.fulfill({contentType:'application/javascript', body:sdk});
      }
      if (url.origin !== origin) return route.abort();
      const file = url.pathname.substring(1) || 'index.html';
      if (!/^[\w.-]+\.(js|css|html)$/.test(file)) return route.abort();
      if (file === 'ldd-conjunction-data.js' && ++attempts === 1) return route.abort();
      return route.fulfill({path:path.join(__dirname, '..', file)});
    });
    const admit = async restored => {
      await page.goto(origin);
      await page.waitForFunction(() => window.LDDLazy && window.supabase.__lddShared);
      assert.equal(await page.locator('#schedule-grid .slot').count(), 238);
      assert.equal(await page.locator('script[src*="topics-data"]').count(), 0);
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
    assert.equal(attempts,0);
    assert.equal(await page.locator('script[src*="thcs-writing.js"],script[src*="beautiful-backgrounds"]').count(),0);
    await page.evaluate(() => window.LDDLazy.load('tu-vung'));
    assert.equal(attempts,1);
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
    assert.deepEqual(errors,[]);
    console.log('PASS: signed-out shell, shared assets, offline retry, practice, focus, restored writing');
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error);process.exitCode = 1;});
