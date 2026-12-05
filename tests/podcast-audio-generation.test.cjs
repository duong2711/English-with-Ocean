const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const core = fs.readFileSync(path.join(root, 'scriptphonetics.js'), 'utf8');
const edge = fs.readFileSync(path.join(root, 'supabase/functions/podcast-synthesize/index.ts'), 'utf8');

test('Podcast 16 exposes AI MP3 generation only inside the teacher editor', () => {
  assert.match(html, /podcast-admin-generate-audio-btn/);
  assert.match(html, /podcast-admin-generate-audio-status/);
  assert.match(core, /supportsGeneratedAudio = isTeacher && Number\(p\.id\) === 16/);
});

test('Podcast AI generator uses the signed-in teacher session, not a browser-side service key', () => {
  assert.match(core, /sb\.auth\.getSession\(\)/);
  assert.match(core, /Authorization: 'Bearer ' \+ session\.access_token/);
  assert.match(core, /functions\/v1\/podcast-synthesize/);
  assert.doesNotMatch(core, /SUPABASE_SERVICE_ROLE_KEY/);
});

test('Podcast synthesis Edge Function checks teacher identity and explicitly refuses non-F0 tiers', () => {
  assert.match(edge, /TEACHERS\.has\(user\.email\.toLowerCase\(\)\)/);
  assert.match(edge, /SPEECH_TIER !==? ?["']F0["']/);
  assert.match(edge, /SPEECH_ENABLED/);
});

test('Podcast synthesis uploads a persistent MP3 and writes timing back without replacing the YouTube source', () => {
  assert.match(edge, /X-Microsoft-OutputFormat/);
  assert.match(edge, /contentType:"audio\/mpeg"/);
  assert.match(edge, /audio_url:audioUrl,segments:timedSegments/);
  assert.match(edge, /eq\("video_url",SOURCE_VIDEO\)/);
  assert.match(edge, /crypto\.randomUUID\(\)/);
});
