const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const core = fs.readFileSync(path.join(root, 'scriptphonetics.js'), 'utf8');
const edge = fs.readFileSync(path.join(root, 'supabase/functions/podcast-synthesize/index.ts'), 'utf8');

test('Podcast audio uses the shared native player and a direct MP3 URL', () => {
  assert.match(html, /id="podcast-player"[^>]*controls/);
  assert.match(html, /id="podcast-audio-box"/);
  assert.match(html, /Link audio MP3 \(Backblaze B2\)/);
  assert.ok(core.includes('audioEl.src = p.audio_url;'));
  assert.ok(core.includes('function updateAudioBox()'));
});

test('Podcast pages no longer invoke TTS or expose a generate-audio control', () => {
  assert.ok(!html.includes('podcast-admin-generate-audio-btn'));
  assert.ok(!html.includes('podcast-audio-pending'));
  assert.ok(!core.includes('podcast-synthesize'));
  assert.ok(!core.includes('startPodcastAudioGeneration'));
  assert.ok(!core.includes('watchPodcastAudioGeneration'));
  assert.ok(!core.includes('audio_generation_status'));
});

test('The legacy server-side synthesis endpoint is disabled', () => {
  assert.ok(edge.includes('PODCAST_SYNTHESIS_DISABLED'));
  assert.ok(edge.includes('status: 410'));
});
