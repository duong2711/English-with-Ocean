'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const js = read('ldd-film-cloze.js');
const css = read('ldd-film-cloze.css');
const loader = read('ldd-ui-upgrade.js');
const html = read('index.html');

function getProgressStatus() {
  const start = js.indexOf('function filmProgressStatus(');
  const end = js.indexOf('// A single answer slot may contain one word', start);
  assert.ok(start >= 0 && end > start, 'pure progress status helper is present');
  return new Function(js.slice(start, end) + '\nreturn filmProgressStatus;')();
}

test('movies with no attempted blanks keep the current default card appearance', () => {
  const status = getProgressStatus();
  assert.deepEqual(status(12, 0, false, false), {
    status: 'default', total: 12, completed: 0, remaining: 12
  });
  assert.deepEqual(status(0, 0, false, false), {
    status: 'default', total: 0, completed: 0, remaining: 0
  });
  assert.match(js, /delete card\.dataset\.filmProgress/);
  assert.match(js, /mark\.hidden = true/);
});

test('started but unfinished movies become amber and show the exact remaining blank count', () => {
  const status = getProgressStatus();
  assert.deepEqual(status(12, 4, true, false), {
    status: 'in-progress', total: 12, completed: 4, remaining: 8
  });
  assert.deepEqual(status(12, 0, true, false), {
    status: 'in-progress', total: 12, completed: 0, remaining: 12
  });
  assert.match(js, /'Còn ' \+ progress\.remaining \+ ' từ đục lỗ'/);
  assert.match(css, /data-film-progress="in-progress"/);
  assert.match(css, /data-state="in-progress"/);
  assert.match(css, /--ldd-color-warning-bg/);
});

test('movies turn green only when every cloze blank is complete', () => {
  const status = getProgressStatus();
  assert.deepEqual(status(12, 12, true, false), {
    status: 'complete', total: 12, completed: 12, remaining: 0
  });
  assert.deepEqual(status(12, 0, false, true), {
    status: 'complete', total: 12, completed: 12, remaining: 0
  });
  assert.match(js, /'✓ Đã hoàn thành'/);
  assert.match(css, /data-film-progress="complete"/);
  assert.match(css, /data-state="complete"/);
  assert.match(css, /--ldd-color-success-bg/);
});

test('library progress is based on the signed-in learner and paginates all saved blank rows', () => {
  assert.match(js, /client\.from\('movie_cloze_progress'\)[\s\S]*?\.select\('movie_id,segment_index,blank_index,status'\)/);
  assert.match(js, /\.in\('movie_id', movieIds\)/);
  assert.match(js, /\.range\(offset, offset \+ 999\)/);
  assert.match(js, /row\.status === 'correct'/);
  assert.match(js, /progressReadSucceeded && \(saved\?\.attempted\.size \|\| 0\) > 0/);
  assert.match(js, /ldd:film-progress/);
  assert.match(js, /attemptedInSession = true/);
  assert.match(js, /body\.addEventListener\('ldd:film-progress', updateFilmProgress\)/);
});

test('library and recommendation cards both receive status updates; no-progress cards stay unstyled', () => {
  assert.match(js, /card\.dataset\.filmId = String\(item\.id\)/);
  assert.match(js, /applyFilmProgress\(card, item\)/);
  assert.match(js, /body\.querySelectorAll\('\[data-film-id\]'\)/);
  assert.match(css, /#tab-giai-tri \.ldd-ent-media-card\[data-film-progress="in-progress"\]/);
  assert.match(css, /#tab-giai-tri \.ldd-ent-media-card\[data-film-progress="complete"\]/);
});

test('film cloze script and stylesheet cache versions are refreshed through the UI loader', () => {
  assert.match(loader, /ldd-film-cloze\.css\?v=20261220-shared-cue-actions-autoscroll1/);
  assert.match(loader, /ldd-film-cloze\.js\?v=20261220-shared-cue-actions-autoscroll1/);
  assert.match(html, /film-progress=20261220-v1/);
});
