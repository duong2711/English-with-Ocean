'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');

test('Supabase Egress Guard passes against the checked-in application sources', () => {
  const output = execFileSync(process.execPath, [
    path.join(root, 'scripts/supabase-egress-guard.mjs')
  ], { cwd: root, encoding: 'utf8' });
  assert.match(output, /Supabase Egress Guard: passed/);
});

test('MP4 thumbnail capture remains direct from R2/CDN and video proxy remains disabled', () => {
  const edge = read('supabase/functions/movie-thumbnail-service/index.ts');
  const film = read('ldd-film-cloze.js');
  assert.match(edge, /Video streaming through Supabase is disabled/);
  assert.match(edge, /Video proxy has been permanently disabled/);
  assert.doesNotMatch(edge, /proxyVideoRange|proxySecretKey|signProxyLesson|mintVideoProxyUrl/);
  assert.match(film, /video\.src\s*=\s*videoUrl\.href/);
  assert.doesNotMatch(film, /createMovieVideoProxyUrl|mint-video-proxy|proxy_url/);
  assert.match(edge, /MAX_IMAGE_BYTES\s*=\s*4\s*\*\s*1024\s*\*\s*1024/);
});

test('Bilibili player only probes source CDN ranges and cancels the probe bodies', () => {
  const edge = read('supabase/functions/bilibili-tv-player/index.ts');
  const browser = read('ldd-film-cloze.js');
  assert.match(edge, /"Range":\s*"bytes=0-1"/);
  assert.match(edge, /await response\.body\?\.cancel\(\)/);
  assert.match(edge, /Media bytes are never proxied through Supabase/);
  assert.doesNotMatch(edge, /new Response\s*\(\s*(?:response|video|audio|upstream)\.body/);
  assert.match(browser, /client\.functions\.invoke\('bilibili-tv-player'/);
  assert.match(browser, /dashPlayer\.initialize\(video,\s*manifestUrl,\s*false\)/);
});

test('Only the documented Zalo reminder image remains as a Storage signed-URL exception', () => {
  const source = read('ldd-zalo-official-edge-function.ts');
  const policy = read('EGRESS_POLICY.md');
  assert.match(source, /admin\.storage\.from\("ldd-reminder-media"\)\.createSignedUrl\("ldd-reminder-2\.jpg",300\)/);
  assert.match(source, /zalo\("sendPhoto"/);
  assert.match(policy, /ldd-reminder-media\/ldd-reminder-2\.jpg/);
  assert.match(policy, /Known remaining Storage exception/);
});

test('legacy Storage proxy endpoints are documented but not called by browser source', () => {
  const policy = read('EGRESS_POLICY.md');
  assert.match(policy, /storage-proxy/);
  assert.match(policy, /get-secure-media/);
  const browserFiles = ['index.html', 'ldd-film-cloze.js', 'ldd-entertainment.js', 'ldd-ui-today.js'];
  for (const file of browserFiles) {
    assert.doesNotMatch(read(file), /functions\/v1\/(?:storage-proxy|get-secure-media)/);
    assert.doesNotMatch(read(file), /functions\.invoke\s*\(\s*['"](?:storage-proxy|get-secure-media)['"]/);
  }
});
