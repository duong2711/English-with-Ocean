'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');

test('Supabase Egress Guard passes and tracks the existing legacy exceptions', () => {
  const output = execFileSync(process.execPath, [
    path.join(root, 'scripts/supabase-egress-guard.mjs')
  ], { cwd: root, encoding: 'utf8' });
  assert.match(output, /Supabase Egress Guard: passed/);
  assert.match(output, /scriptphonetics\.js Storage uploads\/playback/);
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

test('Current browser Supabase Storage audio/avatar/IELTS paths are explicitly documented as legacy debt', () => {
  const client = read('scriptphonetics.js');
  const policy = read('EGRESS_POLICY.md');
  for (const marker of [
    "const AUDIO_BUCKET_NAME = 'audio_comments'",
    "const AVATAR_BUCKET_NAME = 'avatars'",
    "const ILT_AUDIO_BUCKET = 'ielts_listening_audio'",
    "const ILT_IMAGE_BUCKET = 'ielts_listening_images'",
    "const IRT_IMAGE_BUCKET = 'ielts_reading_images'",
    "const LN3_IMAGE_BUCKET = 'listening_lv3_images'",
    "LN_STAGE_AUDIO_BUCKET"
  ]) assert.ok(client.includes(marker), 'Missing reviewed legacy bucket marker: ' + marker);
  assert.match(client, /\/functions\/v1\/get-secure-media/);
  assert.match(client, /sb\.storage\s*\.from\(AUDIO_BUCKET_NAME\)\s*\.upload/);
  assert.match(client, /sb\.storage\s*\.from\(AVATAR_BUCKET_NAME\)/);
  assert.equal((client.match(/\.storage\s*\.\s*from\s*\([^)]{1,180}\)\s*\.upload\s*\(/g) || []).length, 8);
  assert.equal((client.match(/fetch\(\s*\`\$\{SUPABASE_URL\}\/functions\/v1\/get-secure-media\`/g) || []).length, 2);
  assert.match(policy, /scriptphonetics\.js/);
  assert.match(policy, /get-secure-media/);
  assert.match(policy, /audio_comments/);
  assert.match(policy, /ielts_listening_audio/);
  assert.match(policy, /Migration plan/);
});

test('Vocabulary illustration URLs on byetoeic.com are not attributed to the primary Supabase project', () => {
  const topics = read('topics-data.js');
  const policy = read('EGRESS_POLICY.md');
  const count = (topics.match(/https:\/\/byetoeic\.com\/storage\/v1\/object\/public\/vocabulary-images\//g) || []).length;
  assert.ok(count >= 900, 'Expected the existing large external vocabulary image set to remain intact.');
  assert.doesNotMatch(topics, /ywqbaksmmtvwbojcgsdd\.supabase\.co/);
  assert.match(policy, /byetoeic\.com/);
  assert.match(policy, /origin.*verified/);
});

test('Only the documented Zalo reminder image remains as a server Storage signed-URL exception', () => {
  const source = read('ldd-zalo-official-edge-function.ts');
  const policy = read('EGRESS_POLICY.md');
  assert.match(source, /admin\.storage\.from\("ldd-reminder-media"\)\.createSignedUrl\("ldd-reminder-2\.jpg",300\)/);
  assert.match(source, /zalo\("sendPhoto"/);
  assert.match(policy, /ldd-reminder-media\/ldd-reminder-2\.jpg/);
});

test('No client uses storage-proxy; get-secure-media remains limited to the reviewed legacy client file', () => {
  const policy = read('EGRESS_POLICY.md');
  const client = read('scriptphonetics.js');
  const scanFiles = fs.readdirSync(root).filter(file => /\.(?:html|js|mjs|jsx)$/.test(file));
  assert.match(policy, /storage-proxy/);
  assert.match(policy, /no current client call site/i);
  assert.match(client, /\/functions\/v1\/get-secure-media/);
  assert.doesNotMatch(client, /\/functions\/v1\/storage-proxy/);
  for (const file of scanFiles) {
    if (file === 'scriptphonetics.js') continue;
    assert.doesNotMatch(read(file), /\/functions\/v1\/get-secure-media/);
  }
});
