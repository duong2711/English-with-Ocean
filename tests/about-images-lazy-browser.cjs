/* Offline Chromium. Serve the actual local previews, intercept all external URLs.
 * Run with Playwright and optional CHROMIUM_PATH. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const origin = 'http://about.test';
const originals = [
    '2026082215/1787412066087.png',
    '2026082215/1787412011157.png',
    '2026081806/1787033980454.png',
    '2026081806/1787034932102.jpeg'
].map(file => 'https://bio.linkcdn.cc/upload/8081504tsrpqt/' + file);
const previews = ['cover', 'avatar', 'gallery-1', 'gallery-2'].map(name => '/assets/about-me/' + name + '.webp');
const sdk = `window.supabase = { createClient: () => ({
    auth: {
        getSession: async () => ({data:{session:null}}),
        onAuthStateChange: cb => queueMicrotask(() => cb('INITIAL_SESSION', null))
    },
    rpc: async () => ({data:[],error:null})
}) };`;

async function run(browser, width, direct) {
    const page = await browser.newPage({ viewport: { width, height: 850 }, reducedMotion: 'reduce',
        hasTouch: width < 700, serviceWorkers: 'block' });
    page.setDefaultTimeout(6000);
    const small = [], full = [], errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.hostname === 'bio.linkcdn.cc') {
            full.push(url.href);
            // Simulate a CDN failure for the avatar on the direct-link path.
            if (direct && url.href === originals[1]) return route.abort();
            return route.fulfill({ path: path.join(root, previews[0]) });
        }
        if (url.href === 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2') {
            return route.fulfill({ contentType: 'application/javascript', body: sdk });
        }
        if (url.origin !== origin) return route.abort();
        if (url.pathname.startsWith('/assets/about-me/')) small.push(url.pathname);
        const file = url.pathname.slice(1) || 'index.html';
        if (!/^[\w.-]+\.(js|css|html)$/.test(file) && !previews.includes(url.pathname)) return route.abort();
        return route.fulfill({ path: path.join(root, file) });
    });
    await page.goto(origin + (direct ? '/?about-me=1' : '/'));
    const modal = page.locator('#about-me-modal');
    const photos = modal.locator('img[data-about-lightbox-index]');
    const viewer = page.locator('#about-gallery-lightbox-image');
    assert.equal(await photos.count(), 4);
    if (!direct) {
        await page.waitForLoadState('networkidle');
        assert.deepEqual([small, full], [[], []], 'closed modal must not request any profile image');
        await page.locator('#about-me-open-btn').click();
    }
    await modal.waitFor({ state: 'visible' });
    const rects = () => photos.evaluateAll(nodes => nodes.map(n => [n.offsetLeft, n.offsetTop, n.offsetWidth, n.offsetHeight]));
    const initial = await rects();
    for (const photo of await photos.all()) await photo.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll('img[data-about-lightbox-index]')]
        .every(img => img.complete && img.naturalWidth > 0));
    assert.deepEqual(await rects(), initial);
    assert.deepEqual([...small].sort(), [...previews].sort());
    assert.deepEqual(full, [], 'previews must not fetch originals');
    assert.deepEqual(await photos.evaluateAll(nodes => nodes.map(n => n.dataset.fullSrc)), originals);

    const show = async index => {
        await viewer.waitFor({ state: 'visible' });
        const expected = direct && index === 1 ? origin + previews[index] : originals[index];
        await page.waitForFunction(src => {
            const image = document.getElementById('about-gallery-lightbox-image');
            return image.src === src && image.complete && image.naturalWidth > 0;
        }, expected);
        assert.equal(full.at(-1), originals[index]);
    };
    if (width < 700) await photos.nth(1).tap();
    else await photos.nth(1).press('Enter');
    await show(1);
    assert.deepEqual(full, [originals[1]], 'zoom loads only the selected original');
    await page.keyboard.press('ArrowRight');
    await show(2);
    await page.locator('#about-gallery-next').click();
    await show(3);
    await page.keyboard.press('ArrowRight');
    await show(0);
    await page.keyboard.press('Escape');
    assert.ok(await viewer.isHidden());
    assert.ok(await modal.isVisible());
    await page.keyboard.press('Escape');
    assert.ok(await modal.isHidden());
    assert.deepEqual(errors, []);
    console.log('PASS', width, direct ? 'share link + offline fallback' : 'closed/open', 'zoom and navigation');
    await page.close();
}

(async () => {
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
    try {
        for (const width of [390, 768, 1366]) await run(browser, width, false);
        await run(browser, 390, true);
    } finally {
        await browser.close();
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
