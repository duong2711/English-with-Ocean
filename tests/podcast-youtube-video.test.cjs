const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const core = fs.readFileSync(path.join(root, 'scriptphonetics.js'), 'utf8');
const audioCss = fs.readFileSync(path.join(root, 'stylephonetics.css'), 'utf8');
const migration = fs.readFileSync(path.join(root, 'podcast_youtube_support_20261205.sql'), 'utf8');
const edge = fs.readFileSync(path.join(root, 'supabase/functions/podcast-synthesize/index.ts'), 'utf8');

test('YouTube source is never rendered as a video; podcast detail keeps the shared MP3 player', () => {
  assert.match(html, /id="podcast-player"[^>]*controls/);
  assert.match(html, /id="podcast-audio-box"/);
  assert.doesNotMatch(html, /podcast-video-frame|podcast-video-box/);
  assert.doesNotMatch(core, /youtube-nocookie\.com\/embed\//);
  assert.match(core, /audioEl\.src = p\.audio_url/);
});

test('Podcast cards use the same audio-podcast cover and metadata style for every source', () => {
  assert.match(core, /format\.textContent = 'PODCAST'/);
  assert.match(core, /LISTEN\s+·\s+LEARN\s+·\s+GROW/);
  assert.doesNotMatch(core, /VIDEO PODCAST|WATCH\s+·\s+LISTEN|hqdefault\.jpg/);
});

test('The native podcast audio bar retains full-width controls and existing dictation synchronization', () => {
  assert.match(audioCss, /\.pod-audio-box audio\s*\{[^}]*width:\s*100%/s);
  assert.match(core, /function updateAudioBox\(\)/);
  assert.match(core, /podChunkStartSec\(chunk\)/);
  assert.match(core, /podPlayCurrentSegment\(\)/);
});

test('The YouTube URL remains a validated teacher-only source reference, not a playback element', () => {
  assert.match(html, /Nguồn YouTube \(chỉ dùng để soạn script, không phát video\)/);
  assert.match(core, /function parsePodcastYoutubeId/);
  assert.match(core, /\^\[A-Za-z0-9_-\]\{11\}\$/);
  assert.match(core, /video_url: currentPodcast\.video_url/);
  assert.match(core, /resource_url: currentPodcast\.resource_url/);
});

test('YouTube remains only the source reference; the player uses a separately generated MP3', () => {
  assert.doesNotMatch(core, /audioEl\.src = p\.video_url/);
  assert.match(core, /sb\.functions\.invoke\('podcast-synthesize'/);
  assert.match(core, /audioEl\.src = data\.audio_url/);
  assert.match(edge, /const english=segments\.map/);
  assert.match(edge, /contentType:"audio\/mpeg"/);
});

test('MP3 generation remains protected by teacher authentication and Azure F0 checks', () => {
  assert.match(edge, /TEACHERS\.has\(user\.email\.toLowerCase\(\)\)/);
  assert.match(edge, /SPEECH_TIER!==["']F0["']/);
  assert.match(edge, /SPEECH_ENABLED/);
  assert.match(edge, /contentType:"audio\/mpeg"/);
  assert.match(edge, /audio_url:audioUrl/);
  assert.match(edge, /segments:timedSegments/);
  assert.match(edge, /audio_generation_status:"ready"/);
  assert.match(edge, /eq\("video_url",SOURCE_VIDEO\)/);
});

test('Database migration adds source metadata without replacing existing audio URLs', () => {
  assert.match(migration, /add column if not exists video_url text/i);
  assert.match(migration, /add column if not exists resource_url text/i);
  assert.doesNotMatch(migration, /update public\.podcast_content\s+set\s+audio_url/i);
});
