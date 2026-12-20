'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const workflow = fs.readFileSync(path.resolve(__dirname, '../.github/workflows/ldd-site-health.yml'), 'utf8');
const smoke = fs.readFileSync(path.resolve(__dirname, '../scripts/film-r2-cors-smoke.cjs'), 'utf8');

test('site health CI runs the live R2 CORS and byte-range browser smoke after installing Playwright', () => {
  const install = workflow.indexOf('npx playwright install --with-deps chromium firefox webkit');
  const smokeStep = workflow.indexOf('node scripts/film-r2-cors-smoke.cjs');
  const responsive = workflow.indexOf('node scripts/ldd-browser-smoke.cjs');
  assert.ok(install >= 0, 'Playwright browsers must be installed');
  assert.ok(smokeStep > install, 'R2 smoke must run after browser installation');
  assert.ok(responsive > smokeStep, 'R2 smoke must run before the existing responsive suite');
  assert.match(workflow, /scripts\/film-r2-cors-smoke\.cjs/);
  assert.match(workflow, /r2test\.lddenglish\.page\/Fresh%20off%20boat%20ep%201%20s1\.mp4/);
});

test('production smoke covers HEAD, byte Range, If-Range request, explicit preflight and both allowed site origins', () => {
  assert.ok(smoke.includes("'https://lddenglish.page'"));
  assert.ok(smoke.includes("'https://www.lddenglish.page'"));
  assert.ok(smoke.includes("runRequest('HEAD')"));
  assert.ok(smoke.includes("{ Range: 'bytes=0-1' }"));
  assert.ok(smoke.includes("'If-Range': ifRangeHeader"));
  assert.ok(smoke.includes("async function readPreflight(origin)"));
  assert.ok(smoke.includes("method: 'OPTIONS'"));
  assert.ok(smoke.includes("'Access-Control-Request-Method': 'GET'"));
  assert.ok(smoke.includes("'Access-Control-Request-Headers': 'if-range'"));
  assert.ok(smoke.includes("ifRangeNet.requestHeaders['if-range']"));
  assert.ok(smoke.includes("listContains(preflight.headers, 'access-control-allow-headers', 'If-Range')"));
  assert.ok(smoke.includes("result.range.status, 206"));
  assert.ok(smoke.includes("result.ifRange.status, 206"));
  assert.ok(smoke.includes('async function videoCanvasProbe(url)'));
  assert.ok(smoke.includes("video.crossOrigin = 'anonymous'"));
  assert.ok(smoke.includes('videoCanvasProbe(targetUrl)'));
  assert.ok(smoke.includes('context.getImageData(0, 0, 1, 1)'));
  assert.ok(smoke.includes('result.videoCanvas.canvasRead'));
  assert.doesNotMatch(smoke, /item\.method === 'OPTIONS'/);
});

