/* Run with Playwright and optional CHROMIUM_PATH. Pass a second checkout as
 * argv[2] for the same workload without the new regression assertions. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const baseline = process.argv[2];
const root = path.resolve(baseline || path.join(__dirname, '..'));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
function section(file, start, end) {
  const src = read(file);
  const a = src.indexOf(start), b = src.indexOf(end, a);
  assert.ok(a >= 0 && b > a, start);
  return src.slice(a, b);
}
const teacher = section('ldd-ui-upgrade.js', 'function installTeacherCompactMode', '// Heavy feature bundles');
const rows = section('ldd-ui-upgrade.js', 'function observeCustomTestRows', 'function enhanceLearningRoadmaps');
const badges = section('ldd-ui-home-phonetics.js', 'function bindActionBadges', 'function openMainTab');
const fixture = `<!doctype html><meta charset="utf-8"><body>
<div id="account-menu"><button id="logout-btn">Logout</button></div>
<button id="create-student-account-btn"></button><button id="bandwidth-manager-btn"></button>
<button class="ldd-whisper-admin-launch"></button>
<div id="inside" style="display:block">
<section id="home">
<button class="ldd-home-action">Tests<span class="ldd-home-action-badge" data-home-action-badge="tests"></span></button>
<button class="ldd-home-action">Vocab<span class="ldd-home-action-badge" data-home-action-badge="vocab"></span></button>
</section>
<span id="myvocab-folder-badge">1</span><span id="news-folder-badge">2</span>
<span id="ctest-folder-badge">3</span><span id="vocab-test-folder-badge">1</span>
<div id="ctest-list-container" style="height:100px;overflow:auto">
${'<div class="ctest-test-row"><span class="ctest-status-draft">Test</span></div>'.repeat(100)}
<div class="ctest-test-row"><input value="answer"><mark>highlight</mark><textarea>note</textarea></div>
</div><section id="tab-tu-vung"><div id="podcast-grid"></div><div id="kid-topic-grid"></div>
<div id="kid-folder-card"></div><button id="podcast-stage2-btn" class="pod-stage-locked"></button></section>
<div id="other"></div></div>`;

async function workload(page) {
  await page.addStyleTag({content:read('ldd-ui-home-phonetics.css')});
  await page.evaluate(() => {
    window.counts = {callbacks:0, menu:0, rows:0, badges:0, renders:0};
    const Native = window.MutationObserver;
    window.MutationObserver = class extends Native {
      constructor(fn) { super((records, observer) => { counts.callbacks++; fn(records, observer); }); }
    };
    const select = document.querySelector.bind(document);
    document.querySelector = s => {
      if (s === '.ldd-whisper-admin-launch') counts.menu++;
      return select(s);
    };
    const all = document.querySelectorAll.bind(document);
    document.querySelectorAll = s => {
      if (s === '#podcast-grid .folder-card[data-id]') counts.renders++;
      return all(s);
    };
    new Native(list => { counts.rows += list.length; }).observe(select('#ctest-list-container'),
      {subtree:true, attributes:true, attributeFilter:['data-ldd-status']});
    new Native(list => { counts.badges += list.length; }).observe(select('#home'), {subtree:true, childList:true});
    window.ensureScript = async () => true;
  });
  await page.addScriptTag({content:teacher + rows + badges +
    'installTeacherCompactMode(); observeCustomTestRows(); bindActionBadges(document.querySelector("#home"));'});
  await page.addScriptTag({content:read('ldd-fast-progress.js')});
  await page.waitForTimeout(80);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable', {timeDomain:'threadTicks'});
  const cpu = async () => (await cdp.send('Performance.getMetrics')).metrics.find(m => m.name === 'TaskDuration').value;
  const before = await cpu();
  const result = await page.evaluate(async () => {
    const $ = s => document.querySelector(s), input = $('input'), list = $('#ctest-list-container');
    input.focus();
    input.setSelectionRange(1,4);
    const top = list.scrollTop, mark = $('mark'), note = $('textarea');
    const card = $('.ldd-home-action');
    const bounds = () => JSON.stringify(card.getBoundingClientRect());
    const rect = bounds();
    const sources = [...document.querySelectorAll('[id$="-folder-badge"]')];
    for (const key in counts) counts[key] = 0;
    for (let i=0; i<100; ++i) {
      $('#other').textContent = String(i);
      $('#other').classList.toggle('active');
      $('.ctest-status-draft').textContent = String(i);
      for (const source of sources) source.textContent = source.textContent;
      await Promise.resolve();
    }
    await Promise.resolve();
    return {counts:{...counts}, focus:document.activeElement === input && input.selectionStart === 1 &&
      input.selectionEnd === 4 && input.value === 'answer', scroll:top > 0 && top === list.scrollTop,
      notes:mark === $('mark') && note === $('textarea') && note.value === 'note', stable:rect === bounds()};
  });
  console.log('100 batches',result.counts,'thread CPU ms',((await cpu() - before)*1000).toFixed(2));
  for (const key of ['focus','scroll','notes','stable']) assert.ok(result[key], key);
  if (!baseline) {
    assert.equal(result.counts.rows, 0);
    assert.equal(result.counts.menu, 0);
    assert.equal(result.counts.badges, 0);
    assert.ok(result.counts.callbacks <= 205);
  }
  await page.evaluate(() => {
    document.getElementById('podcast-grid').innerHTML = '<button class="folder-card" data-id="1">A</button>';
    document.getElementById('kid-topic-grid').innerHTML = '<span class="kid-topic-card">B</span>';
    counts.renders = 0;
  });
  await page.waitForTimeout(300);
  const renders = await page.evaluate(() => counts.renders);
  console.log('Podcast renders in 300 ms',renders);
  if (baseline) return;
  assert.ok(renders >= 1 && renders <= 2);
  assert.equal(await page.locator('#kid-folder-card').innerText(), '1');
  const state = await page.evaluate(async () => {
    const $ = s => document.querySelector(s), row = $('.ctest-test-row');
    const badge = $('[data-home-action-badge="tests"]');
    const rect = () => JSON.stringify(badge.parentElement.getBoundingClientRect());
    const initial = rect();
    const values = [badge.textContent, $('[data-home-action-badge="vocab"]').textContent, row.dataset.lddStatus];
    row.firstChild.className = 'ctest-status-in-progress';
    $('#ctest-folder-badge').firstChild.data = '99';
    await Promise.resolve();
    values.push(row.dataset.lddStatus, badge.textContent, rect() === initial);
    row.innerHTML = '<span class="ctest-status-submitted">done</span>';
    $('#ctest-folder-badge').style.display = 'none';
    $('#vocab-test-folder-badge').textContent = '';
    await Promise.resolve();
    values.push(row.dataset.lddStatus, badge.hidden, rect() === initial);
    row.firstChild.firstChild.data = 'Đang giao bài';
    await Promise.resolve();
    values.push(row.dataset.lddStatus);
    row.firstChild.remove();
    $('#ctest-list-container').insertAdjacentHTML('beforeend','<section><div class="ctest-test-row"><i class="ctest-status-draft"></i></div></section>');
    await Promise.resolve();
    values.push(row.dataset.lddStatus, $('section > .ctest-test-row').dataset.lddStatus);
    return values;
  });
  assert.deepEqual(state,['4','3','draft','progress','99+',true,'submitted',true,true,'published','neutral','draft']);
  const writers = section('scriptphonetics.js','function updateKiemtraTabBadgeTotal','async function refreshCtestBadge');
  await page.addScriptTag({content:`
    let ctestUnfinishedCountCache = 0, vocabTestPendingCountCache = 0;
    const kiemtraTabBadgeEl = document.createElement('span');
    const ctestFolderBadgeEl = document.getElementById('ctest-folder-badge');
    const vocabTestFolderBadgeEl = document.getElementById('vocab-test-folder-badge');
    ${writers}
  `});
  assert.deepEqual(await page.evaluate(async () => {
    setCtestBadgeCount(10);
    setVocabTestFolderBadge(true);
    await Promise.resolve();
    const label = document.querySelector('[data-home-action-badge="tests"]');
    const current = label.firstChild, source = ctestFolderBadgeEl.firstChild;
    setCtestBadgeCount(10);
    setVocabTestFolderBadge(true);
    await Promise.resolve();
    return [label.textContent, current === label.firstChild, source === ctestFolderBadgeEl.firstChild];
  }),['11',true,true]);
}

async function roles(page) {
  // Local session fixtures only. Neither admin module can reach a backend.
  const value = name => teacher.match(new RegExp('const ' + name + " = '([^']+)'"))[1];
  const key = 'sb-' + value('projectRef') + '-auth-token';
  const email = value('teacherEmail'), sub = value('teacherId');
  const login = async (claims, notify = true) => page.evaluate(({claims,key,notify}) => {
    if (claims) localStorage.setItem(key,JSON.stringify({access_token:'fixture.' + btoa(JSON.stringify(claims)) + '.invalid'}));
    else localStorage.removeItem(key);
    if (notify) window.dispatchEvent(new Event('storage'));
  }, {claims,key,notify});
  await page.goto('http://ldd.test/');
  await page.addStyleTag({content:read('ldd-ui-upgrade.css')});
  await page.evaluate(() => {
    window.fetch = async () => Response.json({pendingCount:2,accounts:[],pending:[],devices:[]});
    window.ensureScript = async () => true;
    window.clicks = [];
    for (const el of document.querySelectorAll('body > button')) el.onclick = () => clicks.push(el.id || el.className);
  });
  await page.addScriptTag({content:teacher + 'installTeacherCompactMode();'});
  const proxies = page.locator('[data-ldd-teacher-tool]:visible');
  const tools = page.locator('.account-menu-item-teacher:visible');
  for (const claims of [{sub,email:'student@example.test'},{sub:'student',email},null]) {
    await login(claims);
    assert.equal(await proxies.count(),0);
  }
  await login({sub,email});
  await page.addScriptTag({content:read('ldd-device-approval-admin.js')});
  await page.addScriptTag({content:read('ldd-teacher-accounts.js')});
  await page.waitForFunction(() => document.getElementById('device-approval-badge')?.textContent === '2');
  assert.equal(await tools.count(),5);
  assert.equal(await page.locator('body > button:visible').count(),0);
  await page.evaluate(() => {
    for (const button of document.querySelectorAll('[data-ldd-teacher-tool]')) {
      document.getElementById('account-menu').classList.add('open');
      button.click();
    }
  });
  assert.deepEqual(await page.evaluate(() => clicks),['create-student-account-btn','bandwidth-manager-btn','ldd-whisper-admin-launch']);
  await page.locator('#device-approval-menu-btn').click();
  await page.locator('#device-approval-modal').waitFor({state:'visible'});
  await page.keyboard.press('Escape');
  await page.locator('#device-approval-modal').waitFor({state:'hidden'});
  await page.locator('#account-menu').getByText('Quản lý học viên').click();
  await page.getByRole('heading',{name:'Quản lý tài khoản học viên'}).waitFor();
  await page.locator('[data-close]').click();
  await page.evaluate(() => {
    document.getElementById('bandwidth-manager-btn').remove();
    document.querySelector('[data-ldd-teacher-tool="pronunciation-report"]').remove();
  });
  assert.equal(await proxies.count(),2);
  await page.evaluate(() => document.body.insertAdjacentHTML('beforeend','<button id="bandwidth-manager-btn"></button>'));
  assert.equal(await proxies.count(),3);
  await login({sub:'student',email:'student@example.test'});
  assert.equal(await proxies.count(),0);
  await page.waitForFunction(() => [...document.querySelectorAll('.account-menu-item-teacher')].every(b => !b.getClientRects().length));
  await login({sub,email},false);
  await page.waitForFunction(() => document.querySelectorAll('[data-ldd-teacher-tool]:not([hidden])').length === 3);
  await page.evaluate(() => { document.getElementById('inside').style.display = 'none'; });
  await login(null);
  assert.equal(await proxies.count(),0);
  assert.equal(await page.locator('#ldd-teacher-compact-style').count(),0);
}

async function motion(page) {
  await page.goto('http://ldd.test/');
  await page.evaluate(() => {
    window.calls = [];
    const rect = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function () {
      if (this.matches('.news-card')) calls.push('measure');
      return rect.call(this);
    };
  });
  await page.addScriptTag({content:read('ldd-motion-runtime.js')});
  await page.waitForFunction(() => document.documentElement.dataset.lddMotionRuntime === 'ready');
  await page.evaluate(() => {
    calls.length = 0;
    const host = document.getElementById('other');
    for (let i=0;i<10;i++) {
      const root = document.createElement('section');
      host.append(root);
      root.innerHTML = '<button class="news-card">Card</button>';
      if (i === 9) root.remove();
    }
  });
  const events = await page.evaluate(() => calls);
  assert.deepEqual(events, [...Array(9).fill('measure'), ...Array(9).fill('animate')]);
  await page.evaluate(() => {
    document.documentElement.classList.add('ldd-effects-disabled');
    calls.length = 0;
    document.getElementById('other').innerHTML = '<button class="news-card">Off</button>';
  });
  assert.deepEqual(await page.evaluate(() => calls), []);
}

async function vfx(page) {
  for (const reducedMotion of ['no-preference','reduce']) {
    await page.emulateMedia({reducedMotion});
    await page.goto('http://ldd.test/');
    for (const file of ['ldd-web-skins.css','ldd-skin-universal.css','ldd-selective-vfx.css']) {
      await page.addStyleTag({content:read(file)});
    }
    await page.addScriptTag({content:read('ldd-selective-vfx.js')});
    for (const width of [390,768,1366]) {
      await page.setViewportSize({width,height:820});
      for (const skin of ['', 'pink-dream','cyber-night','sky-paradise','nature-forest','galaxy-explorer']) {
        await page.evaluate(skin => {
          if (skin) document.body.dataset.lddWebSkin = skin;
          else delete document.body.dataset.lddWebSkin;
          const root = document.createElement('section');
          document.body.prepend(root);
          root.innerHTML = '<button class="folder-card">Card</button>';
        },skin);
        const card = page.locator('.folder-card');
        if (reducedMotion === 'reduce') assert.equal(await card.getAttribute('data-ldd-vfx-seen'),null);
        else await page.waitForSelector('.folder-card.ldd-vfx-visible',{timeout:2500});
        assert.ok(await card.evaluate(async el => {
          const original = el.className;
          const root = el.parentElement;
          el.remove();
          await Promise.resolve();
          root.append(el);
          await Promise.resolve();
          const ok = original === el.className && el.getBoundingClientRect().height > 0;
          root.remove();
          return ok;
        }));
      }
    }
  }
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
  try {
    const page = await browser.newPage({serviceWorkers:'block'});
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.route('**/*', route => {
      const url = route.request().url();
      if (url === 'http://ldd.test/') return route.fulfill({contentType:'text/html',body:fixture});
      if (/^http:\/\/ldd\.test\/ldd-[\w-]+\.css/.test(url)) {
        return route.fulfill({contentType:'text/css',body:read(new URL(url).pathname.slice(1))});
      }
      if (url.startsWith('https://cdn.jsdelivr.net/npm/motion@')) return route.fulfill({
        contentType:'application/javascript', headers:{'Access-Control-Allow-Origin':'*'},
        body:`export function animate(el) { if (el.matches('.news-card')) calls.push('animate'); return Promise.resolve(); }
              export function hover() {} export function press() {} export function inView() {}`
      });
      return route.abort();
    });
    await page.goto('http://ldd.test/');
    await workload(page);
    if (!baseline) {
      await roles(page);
      await motion(page);
      await vfx(page);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',baseline || 'rows, badges, progress, roles, popup, motion and 36 VFX combinations');
  } finally { await browser.close(); }
})().catch(e => {console.error(e); process.exitCode = 1;});
