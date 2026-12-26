/* Offline Chromium integration for real appearance assets. No app auth or APIs.
 * Run: node tests/theme-appearance-browser.cjs
 * Optional CHROMIUM_PATH points to a system Chromium executable.
 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { defaults, keyFor, oldKey } = require('../ldd-theme-custom.js');
const root = path.join(__dirname,'..');
const origin = 'http://appearance.test';
const AUTH = 'sb-ywqbaksmmtvwbojcgsdd-auth-token';
const stylesheet = ['stylephonetics.css','ldd-web-skins.css','ldd-shop.css',
    'ldd-home-blue-preview.css','ldd-ui-today.css','ldd-skin-universal.css',
    'ldd-theme-custom.css','ldd-lucian-ui-pilot.css','ldd-lucian-ui-system.css',
    'ldd-lucian-home.css','ldd-lucian-menu.css','ldd-effects-control.css'];
const html = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    stylesheet.map(file=>'<link rel="stylesheet" href="/'+file+'">').join('') +
    '<script src="/ldd-effects-control.js"></script><body class="ldd-authenticated" data-ldd-web-skin="cyber-night">' +
    '<div id="impersonation-banner" style="display:none">Teacher view</div>' +
    '<header id="site-header"><div id="account-area" style="display:flex"><button id="account-trigger">Account</button></div></header>' +
    '<div id="account-menu" class="account-menu open" aria-hidden="false"><button id="ldd-effects-toggle">Effects</button><button id="logout-btn">Logout</button></div>' +
    '<main id="inside" style="display:block"><div id="tab-trang-chu" class="main-tab-content active">' +
    '<div class="ldd-home-dashboard"><div class="ldd-home-actions"><div class="ldd-home-action"><strong>Ngữ pháp</strong><small>Tiếp tục học</small></div></div></div>' +
    '<div id="actual-card" data-ldd-surface="card">Card</div><div id="actual-page" data-ldd-surface="page">Page</div>' +
    '<div id="actual-action" data-ldd-control="primary">Action</div><div id="actual-feedback" data-ldd-status="success">Correct</div></div></main>' +
    '<script src="/ldd-theme-custom.js"></script>';
const data = uid=>JSON.stringify({ access_token:'fixture', user:{id:uid} });
const setOwner = (page,uid)=>page.evaluate(({auth,session})=>{
    localStorage.setItem(auth,session);
    document.dispatchEvent(new CustomEvent('ldd:auth-boot-complete',{detail:{userId:JSON.parse(session).user.id}}));
},{auth:AUTH,session:data(uid)});
const setTheme=(page,theme)=>page.evaluate(theme=>{
    if(theme==='default') document.body.removeAttribute('data-ldd-web-skin');
    else document.body.dataset.lddWebSkin=theme;
},theme);
const open=async page=>{
    await page.evaluate(()=>document.getElementById('account-menu').classList.add('open'));
    await page.locator('#ldd-appearance-open').evaluate(el=>{assertVisible(el);el.click();function assertVisible(node){if(node.hidden)throw new Error('Appearance control hidden');}});
    await page.locator('#ldd-appearance-dialog[open]').waitFor();
};
const close=page=>page.locator('.ldd-theme-custom-close').click();
const value=(page,field)=>page.locator('#ldd-appearance-'+field).inputValue().then(Number);
const input=(page,field,n)=>page.locator('#ldd-appearance-'+field).evaluate((el,n)=>{
    el.value=String(n);el.dispatchEvent(new Event('input',{bubbles:true}));
},n);
const waitValue=(page,field,n)=>page.waitForFunction(({field,n})=>
    Number(document.getElementById('ldd-appearance-'+field).value)===n,{field,n});
const colors=page=>page.evaluate(()=>{
    const css=(id,prop)=>getComputedStyle(document.querySelector(id)).getPropertyValue(prop);
    return {
        canvas:css('body','background-color'), sampleCanvas:css('.ldd-theme-custom-preview','background-color'),
        card:css('#actual-card','background-color'),sampleCard:css('.ldd-theme-custom-card','background-color'),
        signature:css('#inside .ldd-home-action','background-image'),sampleSignature:css('.ldd-theme-custom-signature','background-image'),
        action:css('#actual-action','background-color'),sampleAction:css('.ldd-theme-custom-cta','background-color'),
        feedback:css('#actual-feedback','color')
    };
});
function samePreview(c,dark=true){
    assert.equal(c.sampleCanvas,c.canvas,'canvas matches');
    assert.equal(c.sampleCard,c.card,'card matches');
    if(dark) assert.equal(c.sampleSignature,c.signature,'signature gradient matches real home card');
    assert.equal(c.sampleAction,c.action,'primary action matches');
}
(async()=>{
    const browser = await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
    try {
        const context=await browser.newContext({viewport:{width:420,height:760}});
        const errors=[];
        await context.route('**/*',route=>{
            const u=new URL(route.request().url());
            if(u.origin!==origin) return route.abort();
            if(u.pathname==='/') return route.fulfill({contentType:'text/html',body:html});
            const file=u.pathname.slice(1);
            if(!stylesheet.includes(file)&&!['ldd-theme-custom.js','ldd-effects-control.js'].includes(file)) return route.abort();
            return route.fulfill({path:path.join(root,file),contentType:file.endsWith('.css')?'text/css':'application/javascript'});
        });
        const a=await context.newPage();
        a.on('pageerror',e=>errors.push(e.message));
        await a.goto(origin);
        await a.evaluate(({auth,session,k})=>{
            localStorage.setItem(auth,session);
            localStorage.setItem('ldd-theme-contrast-v1','70');
            localStorage.setItem(k,'[82,30,50]');
            document.dispatchEvent(new CustomEvent('ldd:auth-boot-complete',{detail:{userId:'A'}}));
        },{auth:AUTH,session:data('A'),k:oldKey('A','cyber-night')});
        await open(a);
        assert.equal(await a.locator('#ldd-appearance-open').count(),1);
        assert.equal(await a.locator('#ldd-theme-contrast').count(),0);
        assert.equal(await value(a,'text'),0);
        assert.equal(await value(a,'separation'),82);
        assert.equal(await value(a,'brightness'),30);
        await a.locator('[data-adopt]').click();
        assert.equal(await value(a,'text'),70);
        assert.equal(await a.locator('[data-legacy]').isVisible(),false);
        samePreview(await colors(a));
        await input(a,'brightness',84);
        await input(a,'text',42);
        const custom=await colors(a);
        samePreview(custom);
        await close(a);
        await setTheme(a,'galaxy-explorer');
        await open(a);
        assert.equal(await value(a,'text'),0);
        await a.locator('[data-dismiss]').click();
        await input(a,'saturation',25);
        await close(a);
        await setOwner(a,'B');
        await setTheme(a,'cyber-night');
        await open(a);
        assert.equal(await value(a,'text'),0);
        assert.equal(await value(a,'separation'),65);
        assert.equal(await value(a,'brightness'),45);
        samePreview(await colors(a));
        await input(a,'text',15);
        await close(a);
        await setOwner(a,'A');
        await open(a);
        assert.equal(await value(a,'brightness'),84);
        assert.equal(await value(a,'text'),42);
        const b=await context.newPage();
        b.on('pageerror',e=>errors.push(e.message));
        await b.goto(origin);
        await open(b);
        assert.equal(await value(b,'brightness'),84);
        await input(a,'brightness',63);
        await waitValue(b,'brightness',63);
        await input(b,'separation',88);
        await waitValue(a,'separation',88);
        await a.locator('[data-reset]').click();
        await waitValue(b,'brightness',45);
        for(const field of ['text','separation','brightness','saturation']) assert.equal(await value(a,field),defaults[field]);
        assert.equal(await a.locator('body').getAttribute('data-ldd-custom-dark'),null);
        samePreview(await colors(a));
        assert.equal((await colors(a)).feedback,custom.feedback);
        const preserved=await a.evaluate(k=>localStorage.getItem(k),oldKey('A','cyber-night'));
        assert.equal(preserved,'[82,30,50]');
        await a.reload();
        await open(a);
        for(const field of ['text','separation','brightness','saturation']) assert.equal(await value(a,field),defaults[field]);
        samePreview(await colors(a));
        await close(a);
        await setTheme(a,'galaxy-explorer'); await open(a);
        assert.equal(await value(a,'saturation'),25);
        // Block the write after opening: an event in the same JS task must not
        // persist even before the MutationObserver runs.
        const before=await a.evaluate(k=>localStorage.getItem(k),keyFor('A','galaxy-explorer'));
        await a.evaluate(()=>{
            document.getElementById('impersonation-banner').style.display='flex';
            const input=document.getElementById('ldd-appearance-text');
            input.value='99';input.dispatchEvent(new Event('input',{bubbles:true}));
        });
        await a.locator('#ldd-appearance-open').waitFor({state:'hidden'});
        assert.equal(await a.locator('#ldd-appearance-dialog').evaluate(el=>el.open),false);
        assert.equal(await a.evaluate(k=>localStorage.getItem(k),keyFor('A','galaxy-explorer')),before);
        await a.evaluate(()=>document.getElementById('impersonation-banner').style.display='none');
        await open(a);
        await a.evaluate(()=>{
            const native=Storage.prototype.setItem;
            Storage.prototype.setItem=function(k,v){if(k.startsWith('ldd-appearance:v2:'))throw new DOMException('blocked','QuotaExceededError');return native.call(this,k,v);};
        });
        await input(a,'text',89);
        assert.equal(await value(a,'text'),89);
        assert.match(await a.locator('[data-storage-status]').textContent(),/tạm thời/);
        assert.equal(await a.evaluate(k=>localStorage.getItem(k),keyFor('A','galaxy-explorer')),before);
        samePreview(await colors(a));
        await close(a);
        for(const theme of ['default','pink-dream','sky-paradise','nature-forest']){
            await setTheme(a,theme); await open(a);
            assert.equal(await a.locator('#ldd-appearance-text').isVisible(),true);
            for (const field of ['brightness','separation','saturation']) {
                assert.equal(await a.locator('#ldd-appearance-'+field).isVisible(),true,theme+' '+field);
                assert.equal(await value(a,field),defaults[field]);
            }
            assert.equal(await value(a,'text'),0);
            const bounds=await a.locator('#ldd-appearance-dialog').boundingBox();
            assert.ok(bounds.x>=0 && bounds.x+bounds.width<=420);
            await close(a);
        }
        assert.deepEqual(errors,[]);
        console.log('PASS: two accounts, six themes, two tabs, reset/reload, real preview tokens, impersonation, blocked writes, mobile viewport; no external requests');
    } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
