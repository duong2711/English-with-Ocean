const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const core = fs.readFileSync(path.join(root, 'scriptphonetics.js'), 'utf8');
const edge = fs.readFileSync(path.join(root, 'supabase/functions/podcast-synthesize/index.ts'), 'utf8');

test('Podcast 16 has a native audio player and no embedded YouTube video player', () => {
  assert.match(html, /id="podcast-player"[^>]*controls/);
  assert.doesNotMatch(html, /podcast-video-frame|podcast-video-box/);
  assert.doesNotMatch(core, /youtube-nocookie\.com\/embed\//);
});

test('Only the signed-in LDD teacher can request MP3 generation', () => {
  assert.match(core, /sb\.auth\.getSession\(\)/);
  assert.match(core, /Authorization: 'Bearer ' \+ session\.access_token/);
  assert.match(edge, /TEACHERS\.has\(user\.email\.toLowerCase\(\)\)/);
  assert.match(edge, /SPEECH_TIER!==["']F0["']/);
  assert.match(edge, /SPEECH_ENABLED/);
});

test('Podcast 16 starts synthesis directly when the teacher opens the detail view', () => {
  assert.match(core, /Kick off Podcast 16 synthesis immediately on detail entry/);
  assert.match(core, /void startPodcastAudioGeneration\(16\)/);
  assert.doesNotMatch(core, /adminGenerateAudioBtn\.click\(\)/);
});

test('Long-running MP3 synthesis responds immediately and continues as a Supabase background task', () => {
  assert.match(edge, /EdgeRuntime\.waitUntil\(generatePodcastAudio\(admin\)\)/);
  assert.match(edge, /status:"processing"/);
  assert.match(edge, /audio_generation_status:"processing"/);
  assert.match(edge, /audio_generation_status:"ready"/);
  assert.match(edge, /audio_generation_status:"failed"/);
});

test('The player polls status and switches to the completed MP3 without a page reload', () => {
  assert.match(core, /async function pollPodcastAudioGeneration/);
  assert.match(core, /readPodcastAudioStatus\(podcastId\)/);
  assert.match(core, /audioEl\.src = data\.audio_url/);
  assert.match(core, /updateAudioBox\(\)/);
});

test('Generated MP3 is stored as audio/mpeg and timestamps the 33-line script', () => {
  assert.match(edge, /contentType:"audio\/mpeg"/);
  assert.match(edge, /audio_url:audioUrl/);
  assert.match(edge, /segments:timedSegments/);
  assert.match(edge, /crypto\.randomUUID\(\)/);
  assert.match(edge, /eq\("video_url",SOURCE_VIDEO\)/);
});
