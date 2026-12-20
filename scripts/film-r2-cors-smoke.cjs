'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const TARGET_URL = process.env.LDD_R2_SMOKE_URL ||
  'https://r2test.lddenglish.page/Fresh%20off%20boat%20ep%201%20s1.mp4';
const ORIGINS = ['https://lddenglish.page', 'https://www.lddenglish.page'];
const R2_ORIGIN = new URL(TARGET_URL).origin;

async function readPreflight(origin) {
  const response = await fetch(TARGET_URL, {
    method: 'OPTIONS',
    headers: {
      Origin: origin,
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'if-range',
    },
    signal: AbortSignal.timeout(20000),
  });
  const headers = Object.fromEntries(response.headers.entries());
  return { status: response.status, headers };
}

async function testOrigin(browser, origin) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const networkEvents = [];

  page.on('response', response => {
    if (new URL(response.url()).origin !== R2_ORIGIN) return;
    networkEvents.push((async () => ({
      method: response.request().method(),
      requestHeaders: response.request().headers(),
      status: response.status(),
      headers: await response.allHeaders(),
    }))());
  });

  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 45000 });
    const actualOrigin = new URL(page.url()).origin;
    if (actualOrigin !== origin) {
      console.log('SKIP ' + origin + ': redirected to ' + actualOrigin + '; alias was not tested as an independent origin.');
      return { skipped: true, origin, actualOrigin };
    }

    const result = await page.evaluate(async targetUrl => {
      async function runRequest(method, headers) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 25000);
        try {
          const response = await fetch(targetUrl, {
            method,
            headers: headers || {},
            mode: 'cors',
            cache: 'no-store',
            signal: controller.signal,
          });
          const details = {
            status: response.status,
            type: response.type,
            ok: response.ok,
            contentType: response.headers.get('content-type'),
            contentLength: response.headers.get('content-length'),
            acceptRanges: response.headers.get('accept-ranges'),
            contentRange: response.headers.get('content-range'),
            etag: response.headers.get('etag'),
            lastModified: response.headers.get('last-modified'),
          };
          if (response.body) await response.body.cancel().catch(() => {});
          return details;
        } catch (error) {
          return { error: String(error && (error.name + ': ' + error.message) || error) };
        } finally {
          clearTimeout(timer);
        }
      }

      const head = await runRequest('HEAD');
      const range = await runRequest('GET', { Range: 'bytes=0-1' });
      const validator = head.etag && !/^W\//i.test(head.etag)
        ? head.etag
        : (head.lastModified || null);
      const ifRangeHeader = validator || '"ldd-cors-smoke-no-match"';
      const ifRange = await runRequest('GET', {
        Range: 'bytes=0-1',
        'If-Range': ifRangeHeader,
      });

      return {
        head,
        range,
        ifRange,
        ifRangeValidator: validator ? (head.etag && validator === head.etag ? 'ETag' : 'Last-Modified') : 'none',
      };
    }, TARGET_URL);

    const network = await Promise.all(networkEvents);
    const headNet = network.find(item => item.method === 'HEAD');
    const rangeNet = network.find(item => item.method === 'GET' && item.requestHeaders.range === 'bytes=0-1' && !item.requestHeaders['if-range']);
    const ifRangeNet = network.find(item => item.method === 'GET' && item.requestHeaders['if-range']);
    const preflight = await readPreflight(origin);

    function allowedOrigin(headers) {
      const value = String(headers && headers['access-control-allow-origin'] || '').trim();
      return value === origin || value === '*';
    }
    function listContains(headers, name, value) {
      return String(headers && headers[name] || '')
        .split(',')
        .some(item => item.trim().toLowerCase() === value.toLowerCase());
    }

    assert.ok(!result.head.error, origin + ' HEAD CORS fetch failed: ' + (result.head.error || ''));
    assert.ok(result.head.status >= 200 && result.head.status < 300, origin + ' HEAD returned HTTP ' + result.head.status);
    assert.ok(headNet && allowedOrigin(headNet.headers), origin + ' HEAD response is missing a matching Access-Control-Allow-Origin header.');
    assert.ok(result.head.etag || result.head.lastModified, origin + ' cannot read ETag or Last-Modified from JavaScript; check ExposeHeaders.');

    assert.ok(!result.range.error, origin + ' Range GET CORS fetch failed: ' + (result.range.error || ''));
    assert.equal(result.range.status, 206, origin + ' Range GET must return HTTP 206; received ' + result.range.status);
    assert.match(String(result.range.contentRange || ''), /^bytes 0-1\/\d+$/i, origin + ' Range response did not expose a valid Content-Range.');
    assert.ok(rangeNet && allowedOrigin(rangeNet.headers), origin + ' Range response is missing a matching Access-Control-Allow-Origin header.');
    assert.ok(/^bytes$/i.test(String(result.range.acceptRanges || result.head.acceptRanges || '')), origin + ' browser cannot read Accept-Ranges: bytes.');

    assert.ok(!result.ifRange.error, origin + ' If-Range fetch failed: ' + (result.ifRange.error || ''));
    assert.ok(ifRangeNet && ifRangeNet.requestHeaders['if-range'], origin + ' browser did not send the If-Range request header.');
    if (result.ifRangeValidator === 'none') {
      assert.equal(result.ifRange.status, 200, origin + ' If-Range fallback should return the full representation when the validator does not match.');
    } else {
      assert.equal(result.ifRange.status, 206, origin + ' If-Range with a current validator should return HTTP 206.');
      assert.match(String(result.ifRange.contentRange || ''), /^bytes 0-1\/\d+$/i, origin + ' If-Range response did not expose Content-Range.');
    }
    assert.ok(ifRangeNet && allowedOrigin(ifRangeNet.headers), origin + ' If-Range response is missing a matching Access-Control-Allow-Origin header.');

    assert.ok(preflight.status >= 200 && preflight.status < 300, origin + ' preflight returned HTTP ' + preflight.status);
    assert.ok(allowedOrigin(preflight.headers), origin + ' preflight is missing a matching Access-Control-Allow-Origin header.');
    assert.ok(listContains(preflight.headers, 'access-control-allow-methods', 'GET'), origin + ' preflight does not allow GET.');
    assert.ok(listContains(preflight.headers, 'access-control-allow-headers', 'If-Range'), origin + ' preflight does not allow If-Range.');

    const report = {
      origin,
      head: result.head,
      range: result.range,
      ifRange: result.ifRange,
      preflight: {
        status: preflight.status,
        allowOrigin: preflight.headers['access-control-allow-origin'],
        allowMethods: preflight.headers['access-control-allow-methods'],
        allowHeaders: preflight.headers['access-control-allow-headers'],
      },
    };
    console.log('PASS ' + JSON.stringify(report));
    return { skipped: false, origin };
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    let passed = 0;
    for (const origin of ORIGINS) {
      const result = await testOrigin(browser, origin);
      if (!result.skipped) passed += 1;
    }
    assert.ok(passed >= 1, 'No production origin could be tested independently.');
    console.log('R2 CORS and byte-range smoke test passed for ' + passed + ' production origin(s).');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error && error.stack || error);
  process.exitCode = 1;
});
