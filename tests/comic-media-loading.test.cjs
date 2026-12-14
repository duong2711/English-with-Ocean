'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const entertainment = read('ldd-entertainment.js');
const film = read('ldd-film-cloze.js');
const loader = read('ldd-ui-upgrade.js');
const index = read('index.html');
const migration = read('supabase/migrations/20261205230000_allow_published_mp4_view_only_lessons.sql');

test('comic media uses either supported Supabase browser storage area', () => {
  const helperStart = entertainment.indexOf('function comicSessionToken()');
  const helperEnd = entertainment.indexOf('function comicRequestHeaders()', helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart);
  const helper = entertainment.slice(helperStart, helperEnd);
  assert.match(helper, /window\.localStorage/);
  assert.match(helper, /window\.sessionStorage/);
  assert.match(helper, /saved\?\.session\?\.access_token/);

  const framesStart = entertainment.indexOf('async function fetchComicFrames');
  const framesEnd = entertainment.indexOf('// Load only image pointers', framesStart);
  const frames = entertainment.slice(framesStart, framesEnd);
  assert.match(frames, /const token = comicSessionToken\(\)/);
  assert.match(frames, /Authorization: 'Bearer ' \+ token/);
  assert.doesNotMatch(frames, /localStorage\.getItem/);

  const coversStart = entertainment.indexOf('async function fetchComicCovers');
  const coversEnd = entertainment.indexOf('function init()', coversStart);
  const covers = entertainment.slice(coversStart, coversEnd);
  assert.match(covers, /const token = comicSessionToken\(\)/);
  assert.match(covers, /if \(!token\) throw Error/);
  assert.doesNotMatch(covers, /localStorage\.getItem/);
});

test('published MP4 lessons are included in the student view-only catalog', () => {
  assert.match(migration, /where published[\s\S]*provider in \('fsonline', 'mp4'\)/);
  assert.match(migration, /or jsonb_array_length\(segments\) > 0/);
});

test('MP4 player stays inside LDD and explains media load failures in place', () => {
  const player = film.slice(film.indexOf('async function openStandalone('), film.indexOf('async function openLesson('));
  assert.doesNotMatch(player, /externalOpen|ldd-film-external-open|target = '_blank'/);
  assert.ok(player.includes("video.addEventListener('error'"));
  assert.ok(player.includes('Không tải được file video từ máy chủ B2'));
  assert.ok(player.includes('Hãy kiểm tra lại đường dẫn video và quyền truy cập nguồn trong LDD'));
  assert.ok(player.includes("video.addEventListener('loadeddata'"));
});

test('UI loader requests cache-busted comic and film player assets', () => {
  assert.match(loader, /ldd-entertainment\.js\?v=20261205-entertainment-root-fix1/);
  assert.match(loader, /ldd-film-cloze\.js\?v=20261213-teacher-vietnamese-inline-edit1/);
  assert.ok(index.includes('ldd-ui-upgrade.js?v=20261214-home-discovery-two-cards-visible1'));
});
