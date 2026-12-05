const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const core = fs.readFileSync(path.join(root, 'scriptphonetics.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'ldd-ui-vocab-grammar.css'), 'utf8');
const migration = fs.readFileSync(path.join(root, 'podcast_youtube_support_20261205.sql'), 'utf8');

test('Podcast editor keeps YouTube and companion resources separate from MP3', () => {
  assert.match(html, /podcast-admin-video-input/);
  assert.match(html, /podcast-admin-resource-input/);
  assert.match(html, /podcast-video-frame/);
  assert.match(core, /video_url: currentPodcast\.video_url/);
  assert.match(core, /resource_url: currentPodcast\.resource_url/);
});

test('Podcast cards declare the video ID before using it in card labels and thumbnails', () => {
  const cardStart = core.indexOf("PODCASTS.forEach((p, index) => {");
  const idDeclaration = core.indexOf("const videoId = parsePodcastYoutubeId(p.video_url);", cardStart);
  const labelUse = core.indexOf("format.textContent = videoId ?", cardStart);
  const thumbnailUse = core.indexOf("thumb.src = 'https://i.ytimg.com/vi/' + videoId", cardStart);
  assert.ok(cardStart >= 0 && idDeclaration > cardStart);
  assert.ok(labelUse > idDeclaration, 'videoId must exist before setting the format label');
  assert.ok(thumbnailUse > idDeclaration, 'videoId must exist before constructing the thumbnail');
});

test('Podcast embeds only validated YouTube IDs using the privacy-enhanced player', () => {
  assert.match(core, /function parsePodcastYoutubeId/);
  assert.match(core, /https:\/\/www\.youtube-nocookie\.com\/embed\//);
  assert.match(core, /\^\[A-Za-z0-9_-\]\{11\}\$/);
  assert.match(core, /Video đã sẵn sàng/);
});

test('Podcast video player and thumbnail are responsive', () => {
  assert.match(css, /\.ldd-podcast-video-frame/);
  assert.match(css, /aspect-ratio:\s*16\s*\/\s*9/);
  assert.match(css, /\.ldd-podcast-art-thumb/);
});

test('Database migration adds optional fields without changing existing MP3 data', () => {
  assert.match(migration, /add column if not exists video_url text/i);
  assert.match(migration, /add column if not exists resource_url text/i);
  assert.doesNotMatch(migration, /update public\.podcast_content\s+set\s+audio_url/i);
});
