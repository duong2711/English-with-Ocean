/* Offline Chromium check: the Live Sky loop sleeps when no card is visible and
 * wakes with an immediate paint. No app auth, no network. Run: node tests/live-sky-visibility-browser.cjs */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const origin = 'http://sky.test';
const html = '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/ldd-live-sky.css">' +
    '<body><div id="spacer" style="height:0"></div><div id="tab-trang-chu" style="display:block">' +
    '<div class="ldd-study-next" id="card" style="width:600px;height:240px;position:relative"></div></div>' +
    '<div id="after" style="height:4000px"></div>' +
    '<script>window.__paints=0;window.__raf=0;' +
    'const g=CanvasRenderingContext2D.prototype.createLinearGradient;' +
    'CanvasRenderingContext2D.prototype.createLinearGradient=function(){window.__paints++;return g.apply(this,arguments)};' +
    'const r=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>{window.__raf++;return r(f)};</script>' +
    '<script src="/ldd-live-sky.js"></script>';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
    const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
    await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== origin) return route.abort();
        if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: html });
        const file = path.join(root, decodeURIComponent(url.pathname));
        return fs.existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: '' });
    });
    await page.goto(origin + '/');
    const read = () => page.evaluate(() => ({ paints: window.__paints, raf: window.__raf }));
    const grew = async (ms, key = 'paints') => { const a = await read(); await sleep(ms); const b = await read(); return b[key] - a[key]; };

    await sleep(500);
    assert.ok(await grew(700) >= 3, 'visible card keeps painting');

    await page.evaluate(() => { document.getElementById('tab-trang-chu').style.display = 'none'; });
    await sleep(400);
    assert.equal(await grew(800), 0, 'no painting while the home tab is hidden');
    assert.equal(await grew(800, 'raf'), 0, 'no requestAnimationFrame spinning while nothing is visible');

    await page.evaluate(() => { document.getElementById('tab-trang-chu').style.display = 'block'; });
    await sleep(250);
    assert.ok(await grew(500) >= 2, 'painting resumes when the card is shown again');

    await page.evaluate(() => window.scrollTo(0, 3000));
    await sleep(400);
    assert.equal(await grew(600), 0, 'no painting while the card is scrolled far away');
    await page.evaluate(() => window.scrollTo(0, 0));
    await sleep(250);
    assert.ok(await grew(500) >= 2, 'painting resumes after scrolling back');

    await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
        document.dispatchEvent(new Event('visibilitychange'));
    });
    await sleep(400);
    assert.equal(await grew(600, 'raf'), 0, 'no animation frames requested while the document is hidden');
    await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
        document.dispatchEvent(new Event('visibilitychange'));
    });
    await sleep(250);
    assert.ok(await grew(500) >= 2, 'painting resumes when the document is visible again');

    const state = await page.evaluate(() => ({
        painted: document.getElementById('card').classList.contains('ldd-live-sky-painted'),
        canvases: document.querySelectorAll('#card canvas').length
    }));
    assert.equal(state.painted, true);
    assert.equal(state.canvases, 1, 'wake/sleep never duplicates the scene');
    await browser.close();
    console.log('live sky visibility: ok');
})().catch(error => { console.error(error); process.exit(1); });
