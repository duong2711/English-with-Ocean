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

test('YouTube remains source metadata only; the shared player reads a separate MP3 URL', () => {
  assert.match(html, /id="podcast-player"[^>]*controls/);
  assert.match(html, /id="podcast-audio-box"/);
  assert.doesNotMatch(html, /podcast-video-frame|podcast-video-box/);
  assert.ok(core.includes('audioEl.src = p.audio_url;'));
  assert.ok(!core.includes('audioEl.src = p.video_url'));
  assert.doesNotMatch(core, /youtube-nocookie\.com\/embed\//);
});

test('Podcast cards retain their established visual style', () => {
  assert.ok(core.includes("format.textContent = 'PODCAST'"));
  assert.match(core, /LISTEN\s+·\s+LEARN\s+·\s+GROW/);
  assert.doesNotMatch(core, /VIDEO PODCAST|WATCH\s+·\s+LISTEN|hqdefault\.jpg/);
});

test('The native audio bar retains full-width controls and dictation synchronization', () => {
  assert.match(audioCss, /\.pod-audio-box audio\s*\{[^}]*width:\s*100%/s);
  assert.ok(core.includes('function updateAudioBox()'));
  assert.ok(core.includes('podChunkStartSec(chunk)'));
  assert.ok(core.includes('podPlayCurrentSegment()'));
});

test('The teacher editor keeps direct B2 MP3 and YouTube source fields', () => {
  assert.ok(html.includes('Link audio MP3 (Backblaze B2)'));
  assert.ok(html.includes('Nguồn YouTube (chỉ dùng để soạn script, không phát video)'));
  assert.ok(core.includes('function parsePodcastYoutubeId'));
  assert.ok(core.includes('video_url: currentPodcast.video_url'));
  assert.ok(core.includes('resource_url: currentPodcast.resource_url'));
});

test('TTS was removed from the client and the old server endpoint is disabled', () => {
  assert.ok(!core.includes('podcast-synthesize'));
  assert.ok(!core.includes('startPodcastAudioGeneration'));
  assert.ok(!html.includes('podcast-admin-generate-audio-btn'));
  assert.ok(edge.includes('PODCAST_SYNTHESIS_DISABLED'));
  assert.ok(edge.includes('status: 410'));
});

test('Database migration keeps source metadata separate from audio_url', () => {
  assert.match(migration, /add column if not exists video_url text/i);
  assert.match(migration, /add column if not exists resource_url text/i);
  assert.doesNotMatch(migration, /update public\.podcast_content\s+set\s+audio_url/i);
});
