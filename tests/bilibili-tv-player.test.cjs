'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const js = fs.readFileSync(path.resolve(__dirname, '../ldd-film-cloze.js'), 'utf8');
const css = fs.readFileSync(path.resolve(__dirname, '../ldd-film-cloze.css'), 'utf8');
const edge = fs.readFileSync(path.resolve(__dirname, '../supabase/functions/bilibili-tv-player/index.ts'), 'utf8');

test('Bilibili TV is served by a video-only DASH player, not an embedded source website', () => {
  assert.match(js, /async function loadDashJs\(\)/);
  assert.match(js, /dashPlayer\.initialize\(video, manifestUrl, false\)/);
  assert.match(js, /client\.functions\.invoke\('bilibili-tv-player'/);
  assert.match(js, /parsed\.platform === 'bilibili-tv'/);
  assert.match(js, /function providerOf\(raw\)/);
  assert.match(css, /\.ldd-film-screen>iframe,#tab-giai-tri \.ldd-film-screen>video/);
  const biliBranch = js.slice(
    js.indexOf("if (parsed.provider === 'bilibili' && parsed.platform === 'bilibili-tv')"),
    js.indexOf("if (parsed.provider === 'mp4') {")
  );
  assert.ok(biliBranch.length > 0);
  assert.doesNotMatch(biliBranch, /iframe/);
  assert.match(js, /LDD chưa lấy được luồng DASH để phát video này/);
});

test('Bilibili TV playback uses temporary upstream metadata and checks CORS/range support', () => {
  assert.match(edge, /window\\.__initialState=/);
  assert.match(edge, /function evaluateData/);
  assert.match(edge, /function extractDashFromStateScript/);
  assert.match(edge, /function probeBrowserAccess/);
  assert.match(edge, /Range\": \"bytes=0-1\"/);
  assert.match(edge, /Cache-Control\": \"private, no-store/);
  assert.match(edge, /Deno\.serve/);
  assert.doesNotMatch(edge, /\\beval\\s*\\(/);
  assert.doesNotMatch(edge, /new\\s+Function\\s*\\(/);
  assert.doesNotMatch(edge, /client\\.from\\(/);
});
