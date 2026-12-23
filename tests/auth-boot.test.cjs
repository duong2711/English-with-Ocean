'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'ldd-auth-boot.js'), 'utf8');

function makeClassList() {
  const values = new Set();
  return {
    add: (...names) => names.forEach(name => values.add(name)),
    remove: (...names) => names.forEach(name => values.delete(name)),
    contains: name => values.has(name)
  };
}

function makeElement(id) {
  return {
    id,
    classList: makeClassList(),
    attributes: {},
    textContent: '',
    offsetWidth: 1,
    setAttribute(name, value) { this.attributes[name] = String(value); },
    getAttribute(name) { return this.attributes[name] ?? null; }
  };
}

function createBootHarness() {
  const overlay = makeElement('ldd-auth-boot');
  const auth = makeElement('auth-container');
  const inside = makeElement('inside');
  const header = makeElement('site-header');
  const subtitle = makeElement('ldd-boot-subtitle');
  const greeting = makeElement('ldd-boot-greeting');
  const body = makeElement('body');
  const elements = {
    'ldd-auth-boot': overlay,
    'auth-container': auth,
    inside,
    'site-header': header,
    'ldd-boot-subtitle': subtitle,
    'ldd-boot-greeting': greeting
  };
  const activePanel = {
    id: 'tab-luyen-doc',
    classList: { contains: value => value === 'active' }
  };
  const calls = [];
  const events = [];
  let resolveApp;
  let resolveParent;
  let resolveTheme;
  const appPromise = new Promise(resolve => { resolveApp = resolve; });
  const parentPromise = new Promise(resolve => { resolveParent = resolve; });
  const themePromise = new Promise(resolve => { resolveTheme = resolve; });

  const document = {
    body,
    getElementById(id) { return elements[id] || null; },
    querySelector(selector) {
      return selector === '#inside > .main-tab-content.active' ? activePanel : null;
    },
    dispatchEvent(event) { events.push(event); return true; }
  };

  const window = {
    setTimeout(callback, ms) {
      // Keep the 16s safety timeout real; compress animation/minimum-display waits.
      return setTimeout(callback, ms >= 16000 ? ms : 0);
    },
    clearTimeout,
    LDDLazy: {
      load(name) {
        calls.push(name);
        if (name === 'app') return appPromise;
        if (name === 'parent-shells') return parentPromise;
        return Promise.resolve();
      }
    },
    LDDRewardShop: {
      whenThemeReady() { return themePromise; }
    }
  };

  class FakeCustomEvent {
    constructor(type, options) {
      this.type = type;
      this.detail = options && options.detail || null;
    }
  }

  vm.runInNewContext(source, {
    window,
    document,
    CustomEvent: FakeCustomEvent,
    Promise,
    Date,
    Array,
    Object,
    String,
    Number,
    Math
  }, { filename: 'ldd-auth-boot.js' });

  return {
    window, document, elements, overlay, auth, inside, header, subtitle, greeting, body,
    calls, events, resolveApp, resolveParent, resolveTheme
  };
}

test('flagship boot keeps the splash visible until app foundation, parent shells and saved theme are ready', async () => {
  const h = createBootHarness();
  const user = { id: 'user-1', email: 'learner@example.com', user_metadata: { display_name: 'Linh' } };
  const run = h.window.LDDAuthBoot.start(user);

  assert.equal(h.body.classList.contains('ldd-boot-pending'), true);
  assert.equal(h.overlay.classList.contains('is-running'), false);
  assert.match(h.greeting.textContent, /Xin chào, Linh!/);

  const finished = h.window.LDDAuthBoot.finish(user, run);
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(h.overlay.classList.contains('is-running'), true,
    'the splash appears only after preparation exceeds the short grace window');
  assert.equal(h.body.classList.contains('ldd-boot-pending'), false);
  assert.ok(h.calls.includes('app'));
  assert.ok(h.calls.includes('parent-shells'));
  assert.equal(h.calls.includes('luyen-doc'), false, 'the active tab data bundle stays lazy until the learner opens it');
  assert.equal(h.overlay.classList.contains('is-running'), true);

  h.resolveApp();
  h.resolveParent();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.body.classList.contains('ldd-booting'), true,
    'the app must remain covered while the saved theme is still pending');

  h.resolveTheme({ success: true, userId: 'user-1' });
  await finished;
  await new Promise(resolve => setTimeout(resolve, 10));

  assert.equal(h.body.classList.contains('ldd-booting'), false);
  assert.equal(h.overlay.classList.contains('is-running'), false);
  assert.equal(h.overlay.getAttribute('aria-hidden'), 'true');
  assert.ok(h.events.some(event => event.type === 'ldd:auth-boot-complete'));
});

test('fast cached preparation skips the splash completely', async () => {
  const h = createBootHarness();
  const user = { id: 'user-fast', email: 'fast@example.com', user_metadata: {} };
  h.resolveApp();
  h.resolveParent();
  h.resolveTheme({ success: true, userId: 'user-fast' });

  const run = h.window.LDDAuthBoot.start(user);
  const finished = h.window.LDDAuthBoot.finish(user, run);
  await finished;
  await new Promise(resolve => setTimeout(resolve, 10));

  assert.equal(h.overlay.classList.contains('is-running'), false);
  assert.equal(h.overlay.getAttribute('aria-hidden'), 'true');
  assert.equal(h.body.classList.contains('ldd-boot-pending'), false);
  assert.equal(h.body.classList.contains('ldd-booting'), false);
  assert.ok(h.events.some(event => event.type === 'ldd:auth-boot-complete'));
});

test('cancelling a boot prevents a late resource completion from revealing the old account', async () => {
  const h = createBootHarness();
  const user = { id: 'user-2', email: 'learner@example.com', user_metadata: {} };
  const run = h.window.LDDAuthBoot.start(user);
  const finished = h.window.LDDAuthBoot.finish(user, run);
  await new Promise(resolve => setImmediate(resolve));

  h.window.LDDAuthBoot.cancel();
  h.resolveApp();
  h.resolveParent();
  h.resolveTheme({ success: true, userId: 'user-2' });
  await finished;
  await new Promise(resolve => setTimeout(resolve, 10));

  assert.equal(h.body.classList.contains('ldd-booting'), false);
  assert.equal(h.overlay.classList.contains('is-running'), false);
  assert.equal(h.events.some(event => event.type === 'ldd:auth-boot-complete'), false);
});
