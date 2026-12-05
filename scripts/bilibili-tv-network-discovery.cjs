'use strict';

const { chromium } = require('playwright');

const VIDEO_ID = '4801865070812160';
const URL = 'https://www.bilibili.tv/en/video/' + VIDEO_ID;
const SAFE_HOSTS = new Set(['api.bilibili.tv', 'www.bilibili.tv', 'p.bstarstatic.com']);
const API_EVENTS = [];
const MEDIA_EVENTS = [];
const RESOURCE_EVENTS = [];
const PAGE_ERRORS = [];

function safeUrl(raw) {
  try {
    const u = new URL(raw);
    return {
      host: u.hostname,
      path: u.pathname,
      queryKeys: [...new Set([...u.searchParams.keys()])].sort()
    };
  } catch {
    return { host: '', path: '', queryKeys: [] };
  }
}

function keysOnly(value, depth = 0) {
  if (depth > 4 || value == null) return typeof value;
  if (Array.isArray(value)) {
    return { type: 'array', length: value.length, sample: value.length ? keysOnly(value[0], depth + 1) : null };
  }
  if (typeof value !== 'object') return typeof value;
  const out = {};
  for (const [key, child] of Object.entries(value).slice(0, 40)) {
    if (['baseUrl','base_url','backupUrl','backup_url','url','uri','durl','url_info'].includes(key)) {
      out[key] = '[present]';
    } else if (key === 'video' || key === 'audio') {
      out[key] = Array.isArray(child)
        ? { type:'array', length:child.length, tracks:child.slice(0,3).map(track => ({
            codec: track?.codecs || track?.codec || null,
            width: track?.width || null,
            height: track?.height || null,
            mimeType: track?.mimeType || track?.mime_type || null,
            bandwidth: track?.bandwidth || null,
            hasBaseUrl: !!(track?.baseUrl || track?.base_url)
          })) }
        : keysOnly(child, depth + 1);
    } else {
      out[key] = keysOnly(child, depth + 1);
    }
  }
  return out;
}

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  });
  try {
    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
    });
    const page = await context.newPage();
    page.on('pageerror', error => PAGE_ERRORS.push(String(error.message).slice(0,180)));
    page.on('requestfailed', request => {
      const u = safeUrl(request.url());
      if (u.host === 'api.bilibili.tv' || u.path.includes('playurl')) {
        API_EVENTS.push({ type:'requestfailed', ...u, error:(request.failure()?.errorText || '').slice(0,120) });
      }
      if (/\\.js$/i.test(u.path) || u.host.includes('bstarstatic')) {
        RESOURCE_EVENTS.push({type:'requestfailed',...u,error:(request.failure()?.errorText||'').slice(0,120)});
      }
    });
    page.on('request', request => {
      const u = safeUrl(request.url());
      if (u.host === 'api.bilibili.tv') {
        const body = request.postData();
        let bodyShape = null;
        if (body) {
          try { bodyShape = keysOnly(JSON.parse(body)); }
          catch { bodyShape = { type:'string', length:body.length }; }
        }
        API_EVENTS.push({
          type:'request',
          method:request.method(),
          ...u,
          postBodyShape:bodyShape
        });
      }
      if (/\.m4s(?:$|\?)/i.test(request.url()) || /\.mpd(?:$|\?)/i.test(request.url())) {
        MEDIA_EVENTS.push({type:'request', ...u});
      }
    });
    page.on('response', async response => {
      const u = safeUrl(response.url());
      if (u.host.includes('bstarstatic') || /\\.js$/i.test(u.path)) {
        RESOURCE_EVENTS.push({type:'response',status:response.status(),...u});
      }
      if (u.host === 'api.bilibili.tv') {
        const event = {type:'response', status:response.status(), ...u};
        try {
          const ct = response.headers()['content-type'] || '';
          if (ct.includes('json')) {
            const data = await response.json();
            event.responseShape = keysOnly(data);
            if (data?.data?.playUrl?.dash) event.hasDash = true;
            if (data?.data?.dash) event.hasDash = true;
            if (data?.data?.playurl?.dash) event.hasDash = true;
          }
        } catch {
          event.body = 'unavailable';
        }
        API_EVENTS.push(event);
      }
      if (/\.m4s(?:$|\?)/i.test(response.url()) || /\.mpd(?:$|\?)/i.test(response.url())) {
        MEDIA_EVENTS.push({type:'response', status:response.status(), ...u});
      }
    });

    console.log('Opening live Bilibili TV page:', URL);
    const response = await page.goto(URL, {waitUntil:'domcontentloaded', timeout:45000});
    console.log('Initial page response:', response?.status() ?? 'no response');
    await page.waitForTimeout(18000);

    const playerSummary = await page.evaluate(() => ({
      readyState: document.readyState,
      title: document.title,
      scripts: [...document.scripts].map(s => ({src:s.src ? (() => {const u=new URL(s.src);return u.hostname+u.pathname;})() : 'inline',type:s.type||'classic',async:s.async,defer:s.defer})),
      scriptCount: document.scripts.length,
      appRoots: [...document.querySelectorAll('[id*="app"],[class*="player"],[id*="player"]')].slice(0,50).map(el=>({tag:el.tagName,id:el.id,className:String(el.className||'').slice(0,140),text:(el.textContent||'').trim().slice(0,100)})),
      bodyText: (document.body?.innerText || '').slice(0,1200),
      videoElements: [...document.querySelectorAll('video')].map(v => ({
        readyState: v.readyState,
        duration: Number.isFinite(v.duration) ? v.duration : null,
        width: v.videoWidth,
        height: v.videoHeight,
        currentTime: v.currentTime,
        hasSrc: !!v.getAttribute('src'),
        paused: v.paused
      })),
      textHints: [...document.querySelectorAll('body *')]
        .filter(el => el.children.length === 0 && /play|reload|error|retry|播放/i.test(el.textContent || ''))
        .slice(0,15).map(el => String(el.textContent || '').trim().slice(0,70))
    }));

    console.log('Player DOM state:', JSON.stringify(playerSummary));
    console.log('Bilibili API traffic:', JSON.stringify(API_EVENTS));
    console.log('Static JS resources:', JSON.stringify(RESOURCE_EVENTS));
    console.log('Media traffic:', JSON.stringify(MEDIA_EVENTS));
    console.log('Page JS errors:', JSON.stringify(PAGE_ERRORS));
    if (API_EVENTS.some(event => event.type === 'response' && event.status === 200)) {
      console.log('BILIBILI_TV_API_NETWORK_CAPTURE_COMPLETE');
    } else {
      console.log('BILIBILI_TV_API_NETWORK_CAPTURE_INCOMPLETE');
    }
    await context.close();
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error('BILIBILI_TV_NETWORK_DISCOVERY_FAILED:', error?.stack || error);
  process.exitCode = 1;
});
