/* Offline Chromium check: About me images are not requested until the window opens,
 * and the zoom viewer still receives the original image. Run: node tests/about-images-lazy-browser.cjs */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const origin = 'http://about.test';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const imageRequests = [];
    await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.hostname === 'bio.linkcdn.cc') { imageRequests.push(url.pathname); return route.fulfill({ contentType: 'image/png', body: PNG }); }
        if (url.origin !== origin) return route.abort();
        const file = path.join(root, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
        return fs.existsSync(file) && fs.statSync(file).isFile() ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: '' });
    });
    await page.goto(origin + '/', { waitUntil: 'load' });
    await sleep(2500);
    assert.deepEqual(imageRequests, [], 'closed About me window requests no profile image');

    await page.evaluate(() => document.getElementById('about-me-open-btn').click());
    await sleep(1200);
    const loaded = [...new Set(imageRequests)];
    assert.equal(loaded.length, 4, 'opening the window loads the 4 profile images: ' + loaded.join(','));

    await page.evaluate(() => document.querySelector('.about-linkbio-avatar').click());
    await sleep(300);
    const viewer = await page.evaluate(() => ({
        open: document.getElementById('about-gallery-lightbox').classList.contains('is-open'),
        src: document.getElementById('about-gallery-lightbox-image').getAttribute('src')
    }));
    assert.equal(viewer.open, true, 'zoom viewer still opens');
    assert.ok(/linkcdn\.cc\/upload\/.*1787412011157\.png$/.test(viewer.src), 'viewer gets the original avatar URL');
    await browser.close();
    console.log('about images lazy: ok');
})().catch(error => { console.error(error); process.exit(1); });
