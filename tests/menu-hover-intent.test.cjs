'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const loader = fs.readFileSync(path.join(__dirname, '..', 'ldd-ui-upgrade.js'), 'utf8');
const install = loader.slice(loader.indexOf('function installLazyAssetLoading()'), loader.indexOf('function ensureStylesheet('));
const flush = () => new Promise(resolve => setImmediate(resolve));

async function menu(t) {
  const { window } = new JSDOM(`<main id="inside" style="display:block">
    <button data-main-target="tab-giai-tri"><span>Games</span></button>
    <button data-main-target="tab-ngu-phap">Grammar</button>
    <button data-main-target="tab-luyen-viet">Writing</button>
    <section id="tab-kiem-tra"></section></main>`, { pretendToBeVisual: true, runScripts: 'outside-only' });
  t.after(() => window.close());
  const [games, grammar, writing] = window.document.querySelectorAll('button');
  const calls = [];
  window.loadLazyAssets = async name => { calls.push(name); };
  // jsdom has no real pointer. Simulate its location and advance only the hover clock.
  t.mock.timers.enable({ apis: ['setTimeout'] });
  window.setTimeout = setTimeout;
  window.clearTimeout = clearTimeout;
  let hovered;
  const matches = window.Element.prototype.matches;
  window.Element.prototype.matches = function (selector) {
    return selector === ':hover' ? this.contains(hovered) : matches.call(this, selector);
  };
  function pointer(el, type, relatedTarget = null, pointerType = 'mouse') {
    if (type === 'pointerover') hovered = el;
    if (type === 'pointerout') hovered = relatedTarget;
    const e = new window.MouseEvent(type, { bubbles: true, relatedTarget });
    Object.defineProperty(e, 'pointerType', { value: pointerType });
    el.dispatchEvent(e);
  }
  window.eval(install + '\ninstallLazyAssetLoading();');
  await flush();
  assert.deepEqual(calls.splice(0), ['app']);
  return { window, games, grammar, writing, calls, pointer };
}

test('a sweep loads nothing, dwelling on a button and its child warms only that tab', async t => {
  const { games, grammar, calls, pointer } = await menu(t);
  pointer(grammar, 'pointerover');
  t.mock.timers.tick(90);
  pointer(grammar, 'pointerout', games);
  pointer(games, 'pointerover', grammar);
  t.mock.timers.tick(120);
  pointer(games, 'pointerout');
  t.mock.timers.tick(500);
  await flush();
  assert.deepEqual(calls, []);
  pointer(games, 'pointerover');
  t.mock.timers.tick(120);
  pointer(games, 'pointerout', games.firstChild);
  pointer(games.firstChild, 'pointerover', games);
  t.mock.timers.tick(79);
  await flush();
  assert.deepEqual(calls, []);
  t.mock.timers.tick(1);
  await flush();
  assert.deepEqual(calls, ['giai-tri']);
});

test('press, touch, focus and restored panel activation never wait for hover', async t => {
  const { window, games, grammar, writing, calls, pointer } = await menu(t);
  pointer(games, 'pointerover');
  pointer(games, 'pointerdown');
  await flush();
  assert.deepEqual(calls.splice(0), ['giai-tri']);
  pointer(grammar, 'pointerover', null, 'touch');
  t.mock.timers.tick(500);
  await flush();
  assert.deepEqual(calls, []);
  pointer(grammar, 'pointerdown', null, 'touch');
  await flush();
  assert.deepEqual(calls.splice(0), ['ngu-phap']);
  writing.focus();
  await flush();
  assert.ok(calls.includes('luyen-viet') && calls.indexOf('roadmap') > calls.indexOf('luyen-viet'));
  calls.length = 0;
  window.document.getElementById('tab-kiem-tra').classList.add('active');
  await flush();
  assert.deepEqual(calls, ['kiem-tra']);
});

test('cancelled pointers, blur, backgrounding, removed controls and sign-out cancel speculation', async t => {
  const { window, games, grammar, calls, pointer } = await menu(t);
  for (const cancel of [
    () => pointer(games, 'pointercancel'),
    () => window.dispatchEvent(new window.Event('blur')),
    () => window.document.dispatchEvent(new window.Event('visibilitychange')),
    () => games.remove(),
    () => { window.document.getElementById('inside').style.display = 'none'; }
  ]) {
    pointer(games.isConnected ? games : grammar, 'pointerover');
    cancel();
    t.mock.timers.tick(500);
    await flush();
    assert.deepEqual(calls, []);
  }
});
