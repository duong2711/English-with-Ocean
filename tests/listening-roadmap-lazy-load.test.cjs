'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'ldd-skill-roadmap.js'), 'utf8');

test('listening roadmap waits for its lazy curriculum and renders without a page reload', async () => {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', error => errors.push(error.message));

  const dom = new JSDOM(html, {
    url: 'https://qa.example/',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    virtualConsole
  });
  const w = dom.window;
  let loadCalls = 0;
  let lazyReady = false;
  const curriculum = {
    tracks: {
      foundation: {
        stages: [{
          stage: 1,
          grade: 'Nền tảng lớp 1',
          title: 'Bài nghe nền tảng',
          description: 'Bài kiểm tra tải trễ.'
        }]
      },
      thcs: {
        stages: [{
          stage: 1,
          grade: 'Lớp 6',
          title: 'Bài nghe THCS',
          description: 'Bài nghe theo chương trình lớp 6.'
        }]
      }
    },
    exercises: []
  };

  w.LDDWritingAPI = { session: async () => null };
  // Exercise the foundation track explicitly; production defaults new accounts to THCS.
  w.localStorage.setItem('ldd_skill_roadmap_v1::device', JSON.stringify({ skills: { listening: { audience: 'foundation' } } }));
  w.LDDLazy = {
    isReady(name) {
      assert.equal(name, 'luyen-nghe');
      return lazyReady;
    },
    load(name) {
      assert.equal(name, 'luyen-nghe');
      loadCalls += 1;
      return new Promise(resolve => {
        // The curriculum script can execute before the question-bank script.
        w.setTimeout(() => { w.LDD_LISTENING_CURRICULUM = curriculum; }, 5);
        w.setTimeout(() => {
          lazyReady = true;
          resolve(true);
        }, 30);
      });
    }
  };

  const tick = ms => new Promise(resolve => w.setTimeout(resolve, ms));

  try {
    w.eval(script);
    await tick(35);

    const tab = w.document.getElementById('tab-luyen-nghe');
    const hub = tab && tab.querySelector('.ldd-skill-roadmap[data-skill="listening"]');
    assert.ok(hub, 'listening roadmap should be mounted');
    assert.equal(loadCalls, 0, 'listening data should remain lazy while its tab is inactive');

    tab.classList.add('active');
    await tick(12);

    // A partially loaded curriculum must not be rendered before the full lazy group is ready.
    tab.classList.remove('active');
    await tick(2);
    tab.classList.add('active');
    await tick(5);
    assert.equal(hub.querySelectorAll('.ldd-stage-card').length, 0);
    assert.match(hub.textContent, /Đang tải chương trình Luyện Nghe/);

    await tick(60);
    assert.equal(loadCalls, 1, 'opening Listening should start one shared lazy load');
    assert.equal(hub.querySelectorAll('.ldd-stage-card').length, 1);
    assert.match(hub.textContent, /Bài nghe nền tảng/);
    assert.doesNotMatch(hub.textContent, /Hãy tải lại trang/);

    hub.querySelector('[data-listening-track="thcs"]').click();
    assert.match(hub.textContent, /Bài nghe THCS/);
    assert.equal(hub.querySelectorAll('.ldd-stage-card').length, 1);
    assert.equal(errors.length, 0, errors.join('\n'));
  } finally {
    dom.window.close();
  }
});
