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

test('production smoke covers HEAD, byte Range, If-Range preflight and both allowed site origins', () => {
  assert.ok(smoke.includes("'https://lddenglish.page'"));
  assert.ok(smoke.includes("'https://www.lddenglish.page'"));
  assert.ok(smoke.includes("runRequest('HEAD')"));
  assert.ok(smoke.includes("{ Range: 'bytes=0-1' }"));
  assert.ok(smoke.includes("'If-Range': ifRangeHeader"));
  assert.ok(smoke.includes("item.method === 'OPTIONS'"));
  assert.ok(smoke.includes("'access-control-allow-origin'"));
  assert.ok(smoke.includes("'access-control-allow-headers'"));
  assert.ok(smoke.includes("result.range.status, 206"));
  assert.ok(smoke.includes("result.ifRange.status, 206"));
});

