const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const core = fs.readFileSync(path.join(root, 'scriptphonetics.js'), 'utf8');

test('Podcast 16 uses the shared native audio controls when a direct audio URL exists', () => {
  assert.match(html, /id="podcast-player"[^>]*controls/);
  assert.match(html, /id="podcast-audio-box"/);
  assert.match(core, /audioEl\.src = p\.audio_url/);
  assert.match(core, /function updateAudioBox\(\)/);
});

test('A YouTube watch URL is not incorrectly assigned to the HTML audio element', () => {
  assert.doesNotMatch(core, /audioEl\.src = p\.video_url/);
  assert.doesNotMatch(core, /youtube\.com\/watch[^\n]*audioEl\.src/);
});

test('Podcast 16 automatically starts teacher-authorized MP3 generation and exposes retry', () => {
  assert.match(html, /id="podcast-admin-generate-audio-btn"/);
  assert.match(html, /id="podcast-audio-pending"/);
  assert.match(core, /async function startPodcastAudioGeneration\(\)/);
  assert.match(core, /sb\.functions\.invoke\('podcast-synthesize'/);
  assert.match(core, /async function watchPodcastAudioGeneration\(\)/);
  assert.match(core, /audioEl\.src = data\.audio_url/);
});

test('YouTube video player is not embedded or disguised as a hidden audio player', () => {
  assert.doesNotMatch(core, /youtube-nocookie\.com\/embed\//);
  assert.doesNotMatch(html, /podcast-video-frame|podcast-video-box/);
});
