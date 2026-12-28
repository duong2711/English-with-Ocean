/* Offline Chromium check for the five roadmap tabs shipped as inert markup.
 * Run: node tests/lazy-roadmap-tabs-browser.cjs (needs playwright). */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const origin = 'http://tabs.test';
const IDS = ['tab-mat-goc', 'tab-di-lam', 'tab-ielts', 'tab-thi-thpt', 'tab-thi-thcs'];
const SUPABASE_STUB = `(function(){
 function q(){let single=false;const p=new Proxy(function(){},{get(_,k){
   if(k==='then')return (res,rej)=>Promise.resolve({data:single?null:[],error:null,count:0}).then(res,rej);
   if(k==='catch')return f=>Promise.resolve({data:[],error:null}).catch(f);
   if(k==='finally')return f=>Promise.resolve().finally(f);
   return ()=>{if(k==='single'||k==='maybeSingle')single=true;return p;};}});return p;}
 const channel={on(){return this},subscribe(){return this},track(){return Promise.resolve()},send(){return Promise.resolve()},unsubscribe(){return Promise.resolve()},presenceState(){return{}}};
 const ok=d=>Promise.resolve({data:d,error:null});
 const client={from:q,rpc:q,channel:()=>channel,removeChannel(){},getChannels:()=>[],
  auth:{getSession:()=>ok({session:null}),getUser:()=>ok({user:null}),refreshSession:()=>ok({session:null}),signOut:()=>ok({}),
   onAuthStateChange(cb){setTimeout(()=>cb('INITIAL_SESSION',null),50);return{data:{subscription:{unsubscribe(){}}}}}},
  functions:{invoke:()=>ok({})},storage:{from:()=>({getPublicUrl:()=>({data:{publicUrl:''}}),list:()=>ok([])})}};
 window.supabase={createClient:()=>client};
})();`;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sources = {};
for (const m of indexHtml.matchAll(/<script type="text\/x-ldd-tab" data-ldd-tab-source="([^"]+)">([\s\S]*?)<\/script>/g)) sources[m[1]] = m[2];
assert.deepEqual(Object.keys(sources).sort(), IDS.slice().sort(), 'index.html ships exactly the five roadmap tab sources');
assert.ok(/ldd-tab-mount\.js/.test(indexHtml));

(async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.href.includes('supabase-js')) return route.fulfill({ contentType: 'text/javascript', body: SUPABASE_STUB });
        if (url.origin !== origin) return route.abort();
        const file = path.join(root, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
        return fs.existsSync(file) && fs.statSync(file).isFile() ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: '' });
    });
    await page.goto(origin + '/', { waitUntil: 'load' });
    await sleep(2000);

    const before = await page.evaluate(ids => ({
        total: document.getElementsByTagName('*').length,
        perTab: ids.map(id => document.getElementById(id).getElementsByTagName('*').length),
        pending: ids.map(id => window.LDDTabMount.isPending(id))
    }), IDS);
    assert.ok(before.perTab.every(n => n <= 12), 'login page builds no roadmap tab content: ' + before.perTab);
    assert.ok(before.pending.every(Boolean));
    assert.ok(before.total < 3200, 'login page element count stays small: ' + before.total);

    // Activation alone builds the tab (safety net for any navigation path).
    await page.evaluate(() => document.getElementById('tab-ielts').classList.add('active'));
    await sleep(300);
    assert.equal(await page.evaluate(() => window.LDDTabMount.isPending('tab-ielts')), false);
    await page.evaluate(() => document.getElementById('tab-ielts').classList.remove('active'));

    await page.evaluate(() => window.LDDTabMount.mountAll());
    await sleep(500);
    for (const id of IDS) {
        const result = await page.evaluate(([id, source]) => {
            const host = document.getElementById(id);
            const reference = document.createElement('div');
            reference.innerHTML = source;
            return { count: host.getElementsByTagName('*').length, refCount: reference.getElementsByTagName('*').length, mountedFlag: host.getAttribute('data-ldd-tab-mounted'), hasSource: !!document.querySelector('script[data-ldd-tab-source="' + id + '"]') };
        }, [id, sources[id]]);
        assert.equal(result.hasSource, false, id + ' source consumed');
        assert.ok(result.count >= result.refCount, id + ' contains every source element');
    }

    // Wiring that used to run at load now runs on mount: the pager buttons must work.
    const moved = await page.evaluate(() => {
        const track = document.getElementById('roadmap-track');
        const before = track.style.transform;
        document.getElementById('roadmap-next-btn').click();
        return [before, track.style.transform];
    });
    assert.notEqual(moved[0], moved[1], 'roadmap pager responds after mount: ' + moved.join(' -> '));
    const icons = await page.evaluate(() => Array.from(document.querySelectorAll('#tab-mat-goc [data-ldd-icon]')).every(slot => slot.innerHTML.trim().length > 0));
    assert.equal(icons, true, 'icon slots inside mounted tabs are filled');
    assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
    await browser.close();
    console.log('lazy roadmap tabs: ok');
})().catch(error => { console.error(error); process.exit(1); });
