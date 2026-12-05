'use strict';

const { parse } = require('acorn');
const { chromium } = require('playwright');

const VIDEO_ID = '4801865070812160';
const VIDEO_PAGE = 'https://www.bilibili.tv/en/video/' + VIDEO_ID;
const LDD_ORIGIN = 'https://lddenglish.page';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const MEDIA_SUFFIXES = ['.bilivideo.com', '.bilivideo.cn', '.akamaized.net'];

function keyOf(node) {
  if (node?.type === 'Identifier') return node.name;
  if (node?.type === 'Literal') return String(node.value);
  throw new Error('Unsupported state property key');
}

function evaluateData(node, env) {
  if (!node) return undefined;
  switch (node.type) {
    case 'Literal':
      return node.value;
    case 'Identifier':
      if (!env.has(node.name)) throw new Error('Unknown state variable: ' + node.name);
      return env.get(node.name);
    case 'ArrayExpression':
      return node.elements.map(item => item ? evaluateData(item, env) : undefined);
    case 'ObjectExpression': {
      const output = Object.create(null);
      for (const property of node.properties) {
        if (property.type === 'SpreadElement') {
          const spread = evaluateData(property.argument, env);
          if (!spread || typeof spread !== 'object' || Array.isArray(spread)) throw new Error('Unsupported object spread');
          Object.assign(output, spread);
          continue;
        }
        if (property.type !== 'Property' || property.kind !== 'init' || property.method) {
          throw new Error('Unsupported state object member');
        }
        const key = keyOf(property.key);
        if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('Unsafe state key');
        output[key] = evaluateData(property.value, env);
      }
      return output;
    }
    case 'MemberExpression': {
      const target = evaluateData(node.object, env);
      const property = node.computed ? evaluateData(node.property, env) : node.property.name;
      return target == null ? undefined : target[property];
    }
    case 'CallExpression': {
      if (node.callee?.type !== 'Identifier' || node.callee.name !== 'Array' ||
          node.arguments.length !== 1 || node.arguments[0]?.type !== 'Literal') {
        throw new Error('Unsupported state initializer call');
      }
      const length = Number(node.arguments[0].value);
      if (!Number.isInteger(length) || length < 0 || length > 10000) throw new Error('Invalid state array length');
      return new Array(length);
    }
    case 'UnaryExpression': {
      const value = evaluateData(node.argument, env);
      if (node.operator === 'void') return undefined;
      if (node.operator === '!') return !value;
      if (node.operator === '+') return +value;
      if (node.operator === '-') return -value;
      throw new Error('Unsupported unary state expression');
    }
    default:
      throw new Error('Unsupported state expression: ' + node.type);
  }
}

function extractDash(script) {
  const ast = parse(script, { ecmaVersion: 'latest', sourceType: 'script' });
  const statement = ast.body.find(item => item.type === 'ExpressionStatement');
  const assignment = statement?.expression;
  if (assignment?.type !== 'AssignmentExpression' || assignment.operator !== '=' ||
      assignment.left?.type !== 'MemberExpression' ||
      assignment.left.object?.type !== 'Identifier' || assignment.left.object.name !== 'window' ||
      keyOf(assignment.left.property) !== '__initialState') {
    throw new Error('Bilibili TV state assignment shape changed');
  }

  const call = assignment.right;
  const fn = call?.type === 'CallExpression' ? call.callee : null;
  if (fn?.type !== 'FunctionExpression' || fn.body?.type !== 'BlockStatement' ||
      fn.params.some(param => param.type !== 'Identifier') ||
      call.arguments.length !== fn.params.length || fn.body.body.length > 500) {
    throw new Error('Bilibili TV state initializer shape changed');
  }

  const env = new Map();
  fn.params.forEach((param, index) => env.set(param.name, evaluateData(call.arguments[index], env)));
  let root = null;
  for (const item of fn.body.body) {
    if (item.type === 'ReturnStatement') {
      root = item.argument;
      break;
    }
    if (item.type !== 'ExpressionStatement' ||
        item.expression?.type !== 'AssignmentExpression' ||
        item.expression.operator !== '=' ||
        item.expression.left?.type !== 'MemberExpression') {
      throw new Error('Unsupported statement in serialized player state: ' + item.type);
    }
    const left = item.expression.left;
    const target = evaluateData(left.object, env);
    const property = left.computed ? evaluateData(left.property, env) : left.property.name;
    if (target == null || (typeof target !== 'object' && typeof target !== 'function')) {
      throw new Error('Invalid state assignment target');
    }
    target[property] = evaluateData(item.expression.right, env);
  }

  if (root?.type !== 'ObjectExpression') throw new Error('Bilibili TV state object missing');
  const rootKeys = root.properties.map(item => item.type === 'Property' ? keyOf(item.key) : item.type);
  const rootChildShapes = {};
  for (const wanted of ['global','common','ugc','ogv','share']) {
    const candidate = root.properties.find(item => item.type === 'Property' && keyOf(item.key) === wanted);
    if (candidate) {
      const value = evaluateData(candidate.value, env);
      rootChildShapes[wanted] = value && typeof value === 'object'
        ? Object.fromEntries(Object.entries(value).map(([key, child]) => [
            key,
            child && typeof child === 'object' ? Object.keys(child) : child
          ]))
        : value;
    }
  }
  const prop = root.properties.find(item => item.type === 'Property' && keyOf(item.key) === 'player');
  const player = prop ? evaluateData(prop.value, env) : null;
  const playerKeys = player && typeof player === 'object' ? Object.keys(player) : [];
  const rawPlayUrl = player?.playUrl || player?.playurl || player?.playURL;
  let playUrl = rawPlayUrl;
  if (typeof rawPlayUrl === 'string') {
    try { playUrl = JSON.parse(rawPlayUrl); } catch { playUrl = null; }
  }
  const playUrlKeys = playUrl && typeof playUrl === 'object' ? Object.keys(playUrl) : [];
  const dash = playUrl?.dash || playUrl?.DASH;
  if (!dash || !Array.isArray(dash.video) || !Array.isArray(dash.audio)) {
    const rawInfo = typeof rawPlayUrl === 'string' ? {
      type: 'string', length: rawPlayUrl.length,
      startsWith: rawPlayUrl.slice(0,1),
      looksJson: /^[\\s]*[\\[{]/.test(rawPlayUrl),
      includesDash: /dash/i.test(rawPlayUrl),
      includesVideo: /video/i.test(rawPlayUrl),
      includesAudio: /audio/i.test(rawPlayUrl),
      includesMpd: /mpd|m3u8/i.test(rawPlayUrl)
    } : { type: typeof rawPlayUrl };
    console.log('State root keys:', JSON.stringify(rootKeys));
    console.log('State child shapes:', JSON.stringify(rootChildShapes));
    console.log('Player keys:', JSON.stringify(playerKeys));
    console.log('Raw playUrl classification:', JSON.stringify(rawInfo));
    console.log('Parsed playUrl keys:', JSON.stringify(playUrlKeys));
    console.log('Player shape:', JSON.stringify(player ? Object.fromEntries(Object.entries(player).map(([key,value]) => [key, value && typeof value === 'object' ? Object.keys(value) : typeof value])) : null));
    throw new Error('DASH audio/video arrays missing');
  }
  return dash;
}

function allowedMedia(raw) {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && !url.username && !url.password &&
      MEDIA_SUFFIXES.some(suffix => url.hostname.toLowerCase().endsWith(suffix));
  } catch { return false; }
}

function safeTrack(track, type) {
  const baseUrl = track?.baseUrl || track?.base_url;
  const segment = track?.SegmentBase || track?.segmentBase || track?.segment_base || {};
  const initialization = segment?.Initialization || segment?.initialization;
  const indexRange = segment?.indexRange || segment?.index_range;
  if (!allowedMedia(baseUrl) || typeof initialization !== 'string' || !/^\d+-\d+$/.test(initialization) ||
      typeof indexRange !== 'string' || !/^\d+-\d+$/.test(indexRange) ||
      !/^\d+(\.\d+)?$/.test(String(track?.bandwidth || '')) ||
      typeof track?.codecs !== 'string' || !track.codecs ||
      (type === 'video' && (!Number.isFinite(Number(track.width)) || !Number.isFinite(Number(track.height))))) {
    throw new Error('Malformed ' + type + ' DASH track');
  }
  return {
    baseUrl,
    mimeType: String(track.mimeType || track.mime_type || (type === 'video' ? 'video/mp4' : 'audio/mp4')),
    codecs: track.codecs,
    bandwidth: Number(track.bandwidth),
    ...(type === 'video' ? { width: Number(track.width), height: Number(track.height) } : {}),
    initialization,
    indexRange
  };
}

async function probeRange(url, label) {
  let current = url;
  let response;
  for (let hop = 0; hop <= 4; hop++) {
    response = await fetch(current, {
      redirect: 'manual',
      headers: { Origin: LDD_ORIGIN, Referer: LDD_ORIGIN + '/', 'User-Agent': UA, Range: 'bytes=0-1' },
      signal: AbortSignal.timeout(12000)
    });
    if (![301, 302, 303, 307, 308].includes(response.status)) break;
    const location = response.headers.get('location');
    try { await response.body?.cancel(); } catch {}
    if (!location || hop === 4) throw new Error(label + ': too many CDN redirects');
    const next = new URL(location, current);
    if (!allowedMedia(next.href)) throw new Error(label + ': CDN redirect host not allowlisted');
    current = next.href;
    response = null;
  }
  if (!response) throw new Error(label + ': no CDN response');
  const result = {
    status: response.status,
    allowOrigin: response.headers.get('access-control-allow-origin'),
    contentRange: response.headers.get('content-range'),
    contentType: response.headers.get('content-type')
  };
  try { await response.body?.cancel(); } catch {}
  if (!(result.allowOrigin === '*' || result.allowOrigin === LDD_ORIGIN)) {
    throw new Error(label + ': CDN CORS does not allow LDD origin');
  }
  if (result.status !== 206 || !/^bytes\s+0-1\//i.test(result.contentRange || '')) {
    throw new Error(label + ': CDN does not honor the byte-range probe');
  }
  return result;
}

function makeMpd(video, audio, duration) {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;'
  })[ch]);
  const render = (track, type) => {
    const dimensions = type === 'video' ? ` width="${track.width}" height="${track.height}"` : '';
    return `<AdaptationSet mimeType="${esc(track.mimeType)}" segmentAlignment="true" startWithSAP="1">
      <Representation id="${type}" bandwidth="${track.bandwidth}"${dimensions} codecs="${esc(track.codecs)}">
        <BaseURL>${esc(track.baseUrl)}</BaseURL>
        <SegmentBase indexRange="${track.indexRange}">
          <Initialization range="${track.initialization}"/>
        </SegmentBase>
      </Representation>
    </AdaptationSet>`;
  };
  return `<?xml version="1.0" encoding="UTF-8"?>
  <MPD xmlns="urn:mpeg:dash:schema:mpd:2011" profiles="urn:mpeg:dash:profile:isoff-on-demand:2011"
       type="static" minBufferTime="PT1.5S" mediaPresentationDuration="PT${duration}S">
    <Period id="1" start="PT0S">${render(video, 'video')}${render(audio, 'audio')}</Period>
  </MPD>`;
}

(async () => {
  console.log('Fetching current Bilibili TV page for video', VIDEO_ID);
  const page = await fetch(VIDEO_PAGE, {
    headers: { Accept: 'text/html,application/xhtml+xml', 'User-Agent': UA, Referer: 'https://www.bilibili.tv/' },
    signal: AbortSignal.timeout(20000)
  });
  console.log('Bilibili HTTP status:', page.status, 'final host:', new URL(page.url).hostname);
  if (!page.ok) throw new Error('Bilibili TV page returned HTTP ' + page.status);
  if (!['bilibili.tv', 'www.bilibili.tv'].includes(new URL(page.url).hostname)) throw new Error('Bilibili redirected outside bilibili.tv');
  const html = await page.text();
  const stateStart = html.indexOf('window.__initialState=');
  const scriptEnd = stateStart >= 0 ? html.indexOf('</script>', stateStart) : -1;
  if (stateStart < 0 || scriptEnd < 0 || scriptEnd - stateStart > 500000) {
    throw new Error('No supported __initialState script found in current page');
  }
  console.log('Serialized state script bytes:', scriptEnd - stateStart);
  const scriptTags = [...html.matchAll(/<script[^>]*>/gi)].map(match => match[0]);
  const jsRefs = [...html.matchAll(/(?:src|href)=["']([^"']+[.]m?js(?:[?#][^"']*)?)["']/gi)]
    .map(match => {
      try { return new URL(match[1].replace(/&amp;/g, '&'), page.url).href; } catch { return ''; }
    }).filter(Boolean);
  const uniqueScriptUrls = [...new Set(jsRefs)].slice(0, 80);
  console.log('HTML script tag count:', scriptTags.length);
  console.log('HTML JavaScript asset paths:', JSON.stringify(uniqueScriptUrls.map(raw => {
    const url = new URL(raw);
    return url.hostname + url.pathname;
  })));
  const endpointSnippets = [];
  for (const assetUrl of uniqueScriptUrls) {
    let asset;
    try {
      const response = await fetch(assetUrl, {
        headers: { 'User-Agent': UA, Referer: VIDEO_PAGE },
        signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) continue;
      asset = await response.text();
    } catch { continue; }
    if (/index-|vendor-|biliintl-player/.test(new URL(assetUrl).pathname)) {
      const literals = [...asset.matchAll(/"([^"]{1,160})"/g)]
        .map(match => match[1])
        .filter(value => /playurl|play.?url|video\/play|ugc|ogv/i.test(value));
      console.log('Player bundle API-like string literals:', JSON.stringify([...new Set(literals)].slice(0, 100)));
      const allPlayUrlHits = [];
      let searchFrom = 0;
      while (allPlayUrlHits.length < 30) {
        const at = asset.toLowerCase().indexOf('playurl', searchFrom);
        if (at < 0) break;
        allPlayUrlHits.push(asset.slice(Math.max(0, at - 240), Math.min(asset.length, at + 380)));
        searchFrom = at + 7;
      }
      console.log('Player bundle playurl contexts:', JSON.stringify(allPlayUrlHits));
      const apiCalls = [];
      for (const method of ['.api.get(', '.api.post(', '.api.put(', '.api.delete(']) {
        let from = 0;
        while (apiCalls.length < 100) {
          const at = asset.indexOf(method, from);
          if (at < 0) break;
          apiCalls.push(asset.slice(at, Math.min(asset.length, at + 280)));
          from = at + method.length;
        }
      }
      console.log('Player bundle API method calls:', JSON.stringify(apiCalls));
      const routeStrings = [...asset.matchAll(/"([^"]{1,120})"/g)]
        .map(match => match[1])
        .filter(value => value.includes('/') && /video|play|ugc|ogv|media|season|page/i.test(value));
      console.log('Player bundle route-like strings:', JSON.stringify([...new Set(routeStrings)].slice(0, 160)));
      const getCalls = [];
      for (const method of ['.get(', '.post(', '.getJson(', '.request(']) {
        let from = 0;
        while (getCalls.length < 180) {
          const at = asset.indexOf(method, from);
          if (at < 0) break;
          getCalls.push(asset.slice(Math.max(0, at - 90), Math.min(asset.length, at + 240)));
          from = at + method.length;
        }
      }
      console.log('Application bundle request call contexts:', JSON.stringify(getCalls));
      const urlTerms = [];
      for (const term of ['playurl', 'playUrl', 'play_url', 'video/play', 'ugc/', 'web/v2/']) {
        let from = 0;
        while (urlTerms.length < 120) {
          const at = asset.toLowerCase().indexOf(term.toLowerCase(), from);
          if (at < 0) break;
          urlTerms.push({term, context: asset.slice(Math.max(0, at - 100), Math.min(asset.length, at + 220))});
          from = at + term.length;
        }
      }
      console.log('Application bundle play-related contexts:', JSON.stringify(urlTerms));
    }
    for (const term of ['intl/gateway', 'playurl', 'playUrl', 'play_url']) {
      let from = 0;
      let found = 0;
      while (found < 3) {
        const at = asset.toLowerCase().indexOf(term.toLowerCase(), from);
        if (at < 0) break;
        endpointSnippets.push({
          asset: new URL(assetUrl).pathname,
          term,
          snippet: asset.slice(Math.max(0, at - 170), Math.min(asset.length, at + 320))
            .replaceAll('https://', '[https]//').replaceAll('http://', '[http]//')
        });
        from = at + term.length;
        found++;
      }
    }
    if (endpointSnippets.length >= 24) break;
  }
  console.log('Frontend player API references:', JSON.stringify(endpointSnippets.slice(0, 24)));
  const dash = extractDash(html.slice(stateStart, scriptEnd));
  const duration = Number(dash.duration);
  if (!Number.isFinite(duration) || duration <= 0 || duration > 36000) throw new Error('Invalid DASH duration');
  const videoSources = dash.video.filter(track => /^avc1\./i.test(String(track?.codecs || '')));
  const videoRaw = (videoSources.length ? videoSources : dash.video).slice().sort((a,b) =>
    Number(b?.height || 0)-Number(a?.height || 0) || Number(b?.bandwidth || 0)-Number(a?.bandwidth || 0))[0];
  const audioRaw = dash.audio.slice().sort((a,b) => Number(b?.bandwidth || 0)-Number(a?.bandwidth || 0))[0];
  const video = safeTrack(videoRaw, 'video');
  const audio = safeTrack(audioRaw, 'audio');
  console.log('Resolved DASH:', JSON.stringify({
    durationSeconds: duration,
    video: { host: new URL(video.baseUrl).hostname, codec: video.codecs, width: video.width, height: video.height, bandwidth: video.bandwidth, init: video.initialization, index: video.indexRange },
    audio: { host: new URL(audio.baseUrl).hostname, codec: audio.codecs, bandwidth: audio.bandwidth, init: audio.initialization, index: audio.indexRange }
  }));

  const [videoProbe, audioProbe] = await Promise.all([
    probeRange(video.baseUrl, 'video track'),
    probeRange(audio.baseUrl, 'audio track')
  ]);
  console.log('CDN Range/CORS video:', JSON.stringify(videoProbe));
  console.log('CDN Range/CORS audio:', JSON.stringify(audioProbe));

  if (process.env.SKIP_BROWSER === '1') {
    console.log('BILIBILI_TV_METADATA_AND_CORS_OK');
    return;
  }

  const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    const context = await browser.newContext({ ignoreHTTPSErrors: false });
    const browserPage = await context.newPage();
    const nav = await browserPage.goto(LDD_ORIGIN, { waitUntil: 'domcontentloaded', timeout: 45000 });
    console.log('LDD production origin HTTP:', nav?.status() ?? 'no response');
    await browserPage.addScriptTag({ url: 'https://cdn.dashjs.org/v5.3.0/modern/umd/dash.all.min.js' });
    const result = await browserPage.evaluate(async ({ mpd, timeoutMs }) => {
      const video = document.createElement('video');
      video.controls = true;
      video.muted = true;
      video.playsInline = true;
      video.style.cssText = 'position:fixed;left:8px;top:8px;width:360px;height:203px;z-index:2147483647;background:#000';
      video.setAttribute('aria-label', 'Bilibili live probe');
      document.body.append(video);
      const dash = window.dashjs.MediaPlayer().create();
      const errors = [];
      const errorEvent = window.dashjs.MediaPlayer.events?.ERROR;
      if (errorEvent) dash.on(errorEvent, event => errors.push({
        category: event?.error?.message || event?.event?.message || 'DASH playback error'
      }));
      let metadataTimer;
      try {
        const loaded = new Promise((resolve, reject) => {
          metadataTimer = setTimeout(() => reject(new Error('Timed out waiting for loadedmetadata')), timeoutMs);
          video.addEventListener('loadedmetadata', () => resolve(), { once: true });
          video.addEventListener('error', () => reject(new Error(video.error?.message || 'HTMLMediaElement error')), { once: true });
        });
        const blob = URL.createObjectURL(new Blob([mpd], { type: 'application/dash+xml' }));
        dash.initialize(video, blob, false);
        await loaded;
        clearTimeout(metadataTimer);
        await video.play();
        const first = { duration: video.duration, width: video.videoWidth, height: video.videoHeight, readyState: video.readyState };
        const before = video.currentTime;
        await new Promise(resolve => setTimeout(resolve, 4500));
        const after = video.currentTime;
        dash.reset();
        URL.revokeObjectURL(blob);
        video.remove();
        if (!(first.width > 0 && first.height > 0 && first.readyState >= 2)) throw new Error('Video metadata decoded but no video frame is ready');
        if (!(after - before >= 1)) throw new Error('Playback clock did not advance');
        return { ok: true, first, advancedSeconds: Number((after - before).toFixed(2)), dashErrors: errors.length };
      } catch (error) {
        clearTimeout(metadataTimer);
        try { dash.reset(); } catch {}
        video.remove();
        throw new Error((error?.message || 'Playback failed') + (errors.length ? ' | DASH: ' + JSON.stringify(errors.slice(0, 2)) : ''));
      }
    }, { mpd: makeMpd(video, audio, duration), timeoutMs: 25000 });
    console.log('Browser playback result:', JSON.stringify(result));
    await context.close();
  } finally {
    await browser.close();
  }
  console.log('BILIBILI_TV_LIVE_PROBE_OK');
})().catch(error => {
  console.error('BILIBILI_TV_LIVE_PROBE_FAILED:', error?.stack || error);
  process.exitCode = 1;
});
