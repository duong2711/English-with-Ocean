'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const js = fs.readFileSync(path.resolve(__dirname, '../ldd-film-cloze.js'), 'utf8');
const css = fs.readFileSync(path.resolve(__dirname, '../ldd-film-cloze.css'), 'utf8');
const edge = fs.readFileSync(path.resolve(__dirname, '../supabase/functions/bilibili-tv-player/index.ts'), 'utf8');

test('Bilibili TV is served by an in-page DASH video player, never by the source website iframe', () => {
  assert.ok(js.includes('async function loadDashJs()'));
  assert.ok(js.includes('dashPlayer.initialize(video, manifestUrl, false)'));
  assert.ok(js.includes("client.functions.invoke('bilibili-tv-player'"));
  assert.ok(js.includes("parsed.platform === 'bilibili-tv'"));
  assert.ok(js.includes("platform: 'bilibili-tv'"));
  assert.ok(css.includes('#tab-giai-tri .ldd-film-screen>video'));
  const biliBranch = js.slice(
    js.indexOf("if (parsed.provider === 'bilibili' && parsed.platform === 'bilibili-tv')"),
    js.indexOf("if (parsed.provider === 'mp4') {")
  );
  assert.ok(biliBranch.length > 0);
  assert.ok(!biliBranch.includes('iframe'));
  assert.ok(js.includes('LDD chưa lấy được luồng DASH để phát video này'));
});

test('Bilibili TV playback uses temporary metadata and checks CORS/range support without eval or media storage', () => {
  assert.ok(edge.includes('window.__initialState='));
  assert.ok(edge.includes('function evaluateData'));
  assert.ok(edge.includes('function extractDashFromStateScript'));
  assert.ok(edge.includes('function probeBrowserAccess'));
  assert.ok(edge.includes('"Range": "bytes=0-1"'));
  assert.ok(edge.includes('"Cache-Control": "private, no-store'));
  assert.ok(edge.includes('Deno.serve'));
  assert.ok(!/\beval\s*\(/.test(edge));
  assert.ok(!/new\s+Function\s*\(/.test(edge));
  assert.ok(!edge.includes('client.from('));
});
