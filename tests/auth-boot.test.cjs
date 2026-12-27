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
    style: { display: 'block' },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    getAttribute(name) { return this.attributes[name] ?? null; }
  };
}

function makeImage(rect, animations) {
  return {
    id: '',
    className: '',
    rect: { ...rect },
    style: {},
    attributes: {},
    parentNode: null,
    getBoundingClientRect() { return { ...this.rect }; },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    cloneNode() {
      const clone = makeImage(this.rect, animations);
      clone.animate = function (keyframes, options) {
        animations.push({ image: clone, keyframes, options });
        return { cancelled: false, cancel() { this.cancelled = true; } };
      };
      return clone;
    },
    remove() {
      if (this.parentNode && this.parentNode.removeChild) this.parentNode.removeChild(this);
      this.removed = true;
    }
  };
}

function createBootHarness(options = {}) {
  const overlay = makeElement('ldd-auth-boot');
  const inside = makeElement('inside');
  const header = makeElement('site-header');
  const footer = makeElement('site-footer');
  const subtitle = makeElement('ldd-boot-subtitle');
  const greeting = makeElement('ldd-boot-greeting');
  const authContainer = makeElement('auth-container');
  const scrim = makeElement('ldd-login-transition-scrim');
  const animations = [];
  const sourceImage = makeImage({ left: 100, top: 200, width: 132, height: 132 }, animations);
  const targetImage = makeImage({ left: 500, top: 100, width: 156, height: 156 }, animations);
  const logoMark = makeElement('ldd-boot-mark');
  authContainer.querySelector = () => sourceImage;
  overlay.querySelector = selector => selector === '.ldd-boot-mark' ? logoMark : targetImage;
  logoMark.querySelector = () => targetImage;
  const body = makeElement('body');
  body.children = [];
  body.appendChild = function (child) {
    child.parentNode = this;
    this.children.push(child);
    return child;
  };
  body.removeChild = function (child) {
    this.children = this.children.filter(item => item !== child);
    child.parentNode = null;
    return child;
  };
  const elements = {
    'ldd-auth-boot': overlay,
    inside,
    'site-header': header,
    'site-footer': footer,
    'ldd-boot-subtitle': subtitle,
    'ldd-boot-greeting': greeting,
    'auth-container': authContainer,
    'ldd-login-transition-scrim': scrim
  };
  const calls = [];
  const events = [];
  const scheduledTimers = new Map();
  let nextTimerId = 0;
  let resolveApp;
  let resolveParent;
  let resolveTheme;
  let themeReadyUserId = options.themeReadyUserId || null;
  const readyGroups = new Set(options.readyGroups || []);
  const appPromise = options.readyGroups?.includes('app')
    ? Promise.resolve()
    : new Promise(resolve => { resolveApp = resolve; });
  const parentPromise = options.readyGroups?.includes('parent-shells')
    ? Promise.resolve()
    : new Promise(resolve => { resolveParent = resolve; });
  const themePromise = themeReadyUserId
    ? Promise.resolve({ success: true, userId: themeReadyUserId })
    : new Promise(resolve => { resolveTheme = value => {
        themeReadyUserId = value && value.userId || null;
        resolve(value);
      }; });

  const document = {
    body,
    getElementById(id) { return elements[id] || null; },
    dispatchEvent(event) { events.push(event); return true; }
  };

  const window = {
    matchMedia() { return { matches: false }; },
    requestAnimationFrame(callback) { callback(); return 1; },
    getComputedStyle(element) { return { display: element.style && element.style.display || 'block' }; },
    setTimeout(callback, ms) {
      if (ms >= 16000) return setTimeout(callback, ms);
      const id = ++nextTimerId;
      scheduledTimers.set(id, { callback, ms });
      return id;
    },
    clearTimeout(id) {
      if (scheduledTimers.delete(id)) return;
      clearTimeout(id);
    },
    LDDLazy: {
      load(name) {
        calls.push(name);
        if (name === 'app') return appPromise;
        if (name === 'parent-shells') return parentPromise;
        return Promise.resolve();
      },
      isReady(name) { return readyGroups.has(name); }
    },
    LDDRewardShop: {
      whenThemeReady() { return themePromise; },
      isThemeReadyFor(userId) { return !!userId && themeReadyUserId === userId; }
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
    window, document, elements, overlay, inside, header, footer, subtitle, greeting, authContainer, scrim, body,
    sourceImage, targetImage, logoMark, animations,
    calls, events, resolveApp, resolveParent, resolveTheme,
    scheduledTimers,
    fireTimer(ms) {
      const entry = Array.from(scheduledTimers.entries()).find(([, timer]) => timer.ms === ms);
      if (!entry) throw new Error('No scheduled timer for ' + ms + 'ms');
      scheduledTimers.delete(entry[0]);
      entry[1].callback();
    }
  };
}

test('auth success shows intro synchronously before app shell can be revealed', async () => {
  const h = createBootHarness();
  const user = { id: 'user-1', email: 'learner@example.com', user_metadata: { display_name: 'Linh' } };

  const run = h.window.LDDAuthBoot.start(user);

  assert.equal(h.body.classList.contains('ldd-login-transitioning'), true);
  assert.equal(h.body.classList.contains('ldd-booting'), false);
  assert.equal(h.body.classList.contains('ldd-auth-pending'), true);
  assert.equal(h.authContainer.classList.contains('ldd-login-flipping'), true);
  assert.equal(h.scrim.classList.contains('is-active'), true);
  assert.equal(h.window.LDDAuthBoot.isLoginTransitionPending(run), true);
  assert.equal(h.overlay.classList.contains('is-running'), false);
  assert.equal(h.greeting.textContent, 'Xin chào, Linh!');

  const finished = h.window.LDDAuthBoot.finish(user, run);
  await new Promise(resolve => setImmediate(resolve));

  assert.ok(h.calls.includes('app'));
  assert.ok(h.calls.includes('parent-shells'));

  h.resolveApp();
  h.resolveParent();
  await new Promise(resolve => setImmediate(resolve));
  h.resolveTheme({ success: true, userId: 'user-1' });
  await new Promise(resolve => setImmediate(resolve));

  // The login-card flip finishes before the original splash takes over.
  h.fireTimer(760);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.body.classList.contains('ldd-login-transitioning'), false);
  assert.equal(h.body.classList.contains('ldd-booting'), true);
  assert.equal(h.overlay.classList.contains('is-running'), true);
  assert.equal(h.overlay.classList.contains('is-logo-flight'), true);
  assert.equal(h.overlay.classList.contains('is-shared-backdrop'), true);
  assert.equal(h.scrim.classList.contains('is-active'), true);
  assert.equal(h.overlay.classList.contains('is-greeting'), false);
  assert.equal(h.authContainer.style.display, 'none');
  assert.equal(h.authContainer.classList.contains('ldd-login-flipping'), false);

  const flight = h.body.children.find(node => node.id === 'ldd-login-flight-logo');
  assert.ok(flight, 'the revealed login logo must travel as one shared visual element');
  assert.equal(h.animations[0].options.duration, 760);
  assert.equal(h.animations[0].options.easing, 'cubic-bezier(.16,1,.3,1)');
  assert.match(h.animations[0].keyframes[1].transform, /translate3d\(400px, -100px, 0\)/);
  assert.match(h.animations[0].keyframes[1].transform, /scale\(1\.1818/);

  h.fireTimer(760);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.body.children.some(node => node.id === 'ldd-login-flight-logo'), false);
  assert.equal(h.overlay.classList.contains('is-logo-flight'), false);
  assert.equal(h.overlay.classList.contains('is-logo-arrived'), true);
  assert.equal(h.overlay.classList.contains('is-shared-backdrop'), true);
  assert.equal(h.scrim.classList.contains('is-active'), true,
    'the shared backdrop remains the only dark canvas throughout intro');
  assert.equal(h.logoMark.classList.contains('is-logo-ready'), true);

  h.fireTimer(2100);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.overlay.classList.contains('is-greeting'), true);
  assert.equal(h.overlay.classList.contains('is-running'), true);

  h.fireTimer(1350);
  await finished;
  assert.equal(h.overlay.classList.contains('is-finishing'), true);
  assert.equal(h.overlay.classList.contains('is-running'), true);
  assert.equal(h.scrim.classList.contains('is-active'), true);
  assert.equal(h.scrim.classList.contains('is-finishing'), true);

  h.fireTimer(520);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.body.classList.contains('ldd-booting'), false);
  assert.equal(h.body.classList.contains('ldd-auth-pending'), false);
  assert.equal(h.overlay.classList.contains('is-running'), false);
  assert.equal(h.overlay.classList.contains('is-shared-backdrop'), false);
  assert.equal(h.scrim.classList.contains('is-active'), false);
  assert.equal(h.scrim.classList.contains('is-finishing'), false);
  assert.equal(h.overlay.getAttribute('aria-hidden'), 'true');
  assert.equal(h.header.classList.contains('ldd-app-wake'), true);
  assert.equal(h.footer.classList.contains('ldd-app-wake'), true,
    'the footer must wake with the header during the same reveal phase');
  h.fireTimer(650);
  assert.equal(h.header.classList.contains('ldd-app-wake'), false);
  assert.equal(h.footer.classList.contains('ldd-app-wake'), false);
  assert.ok(h.events.some(event => event.type === 'ldd:auth-boot-complete'));
});

test('already-ready app and theme skip the intro completely at auth success', async () => {
  const h = createBootHarness({
    readyGroups: ['app', 'parent-shells', 'roadmap', 'luyen-nghe'],
    themeReadyUserId: 'user-fast'
  });
  const user = { id: 'user-fast', email: 'fast@example.com', user_metadata: {} };

  const run = h.window.LDDAuthBoot.start(user);
  assert.equal(h.body.classList.contains('ldd-booting'), false);
  assert.equal(h.overlay.classList.contains('is-running'), false);
  assert.equal(h.overlay.getAttribute('aria-hidden'), 'true');
  assert.equal(h.body.classList.contains('ldd-login-transitioning'), false);
  assert.equal(h.authContainer.classList.contains('ldd-login-flipping'), false);
  assert.equal(h.scrim.classList.contains('is-active'), false);
  assert.equal(h.footer.classList.contains('ldd-app-wake'), false);
  assert.equal(h.body.children.some(node => node.id === 'ldd-login-flight-logo'), false);
  assert.equal(h.window.LDDAuthBoot.isLoginTransitionPending(run), false);

  await h.window.LDDAuthBoot.finish(user, run);
  assert.deepEqual(h.calls, [], 'ready sessions must not reload bundles');

  assert.equal(h.body.classList.contains('ldd-booting'), false);
  assert.equal(h.body.classList.contains('ldd-auth-pending'), false);
  assert.equal(h.overlay.classList.contains('is-running'), false);
  assert.ok(h.events.some(event => event.type === 'ldd:auth-boot-complete'));
});

test('missing theme readiness prevents skipping the intro', () => {
  const h = createBootHarness({ readyGroups: ['app', 'parent-shells', 'roadmap', 'luyen-nghe'] });
  const user = { id: 'user-no-theme', email: 'learner@example.com', user_metadata: {} };

  h.window.LDDAuthBoot.start(user);

  assert.equal(h.body.classList.contains('ldd-login-transitioning'), true);
  assert.equal(h.body.classList.contains('ldd-booting'), false);
  assert.equal(h.authContainer.classList.contains('ldd-login-flipping'), true);
  assert.equal(h.overlay.classList.contains('is-running'), false);
});

test('cancelling during the shared logo flight removes the temporary image and clears the dim layer', async () => {
  const h = createBootHarness();
  const user = { id: 'user-flight-cancel', email: 'learner@example.com', user_metadata: {} };
  const run = h.window.LDDAuthBoot.start(user);
  const finished = h.window.LDDAuthBoot.finish(user, run);
  await new Promise(resolve => setImmediate(resolve));

  h.resolveApp();
  h.resolveParent();
  await new Promise(resolve => setImmediate(resolve));
  h.resolveTheme({ success: true, userId: user.id });
  await new Promise(resolve => setImmediate(resolve));

  h.fireTimer(760);
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(h.body.children.some(node => node.id === 'ldd-login-flight-logo'));
  assert.equal(h.overlay.classList.contains('is-shared-backdrop'), true);

  h.window.LDDAuthBoot.cancel();
  await finished;

  assert.equal(h.body.children.some(node => node.id === 'ldd-login-flight-logo'), false);
  assert.equal(h.overlay.classList.contains('is-logo-flight'), false);
  assert.equal(h.overlay.classList.contains('is-shared-backdrop'), false);
  assert.equal(h.body.classList.contains('ldd-booting'), false);
  assert.equal(h.body.classList.contains('ldd-login-transitioning'), false);
  assert.equal(h.scrim.classList.contains('is-active'), false);
});

test('cancelling a boot removes the transition and ignores late resource completion', async () => {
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

  assert.equal(h.body.classList.contains('ldd-booting'), false);
  assert.equal(h.body.classList.contains('ldd-auth-pending'), false);
  assert.equal(h.body.classList.contains('ldd-login-transitioning'), false);
  assert.equal(h.authContainer.classList.contains('ldd-login-flipping'), false);
  assert.equal(h.scrim.classList.contains('is-active'), false);
  assert.equal(h.body.children.some(node => node.id === 'ldd-login-flight-logo'), false);
  assert.equal(h.overlay.classList.contains('is-logo-flight'), false);
  assert.equal(h.overlay.classList.contains('is-running'), false);
  assert.equal(h.events.some(event => event.type === 'ldd:auth-boot-complete'), false);
});

test('duplicate finish calls share one preparation and emit readiness once', async () => {
  const h = createBootHarness({
    readyGroups: ['app', 'parent-shells', 'roadmap', 'luyen-nghe'],
    themeReadyUserId: 'user-fast'
  });
  const user = { id: 'user-fast' };
  const run = h.window.LDDAuthBoot.start(user);
  const first = h.window.LDDAuthBoot.finish(user, run);
  const second = h.window.LDDAuthBoot.finish(user, run);
  assert.equal(first, second);
  await Promise.all([first, second]);
  await h.window.LDDAuthBoot.finish(user, run);
  assert.deepEqual(h.calls, []);
  assert.equal(h.events.filter(e => e.type === 'ldd:auth-boot-complete').length, 1);
  const next = h.window.LDDAuthBoot.start(user);
  await h.window.LDDAuthBoot.finish(user, next);
  assert.equal(h.events.filter(e => e.type === 'ldd:auth-boot-complete').length, 2);
});

test('an equipped background gates reveal, a late completion cannot reveal a cancelled account', async () => {
  const h = createBootHarness({
    readyGroups: ['app', 'parent-shells', 'roadmap', 'luyen-nghe'],
    themeReadyUserId: 'first'
  });
  h.elements['ldd-site-background-skin-layer'] = makeElement('ldd-site-background-skin-layer');
  const load = h.window.LDDLazy.load;
  let resolveBackground;
  const background = new Promise(resolve => { resolveBackground = resolve; });
  const requested = [];
  h.window.LDDLazy.load = name => {
    requested.push(name);
    return name === 'backgrounds' ? background : load(name);
  };
  const boot = h.window.LDDAuthBoot;
  const user = {id: 'first'};
  const token = boot.start(user);
  const finished = boot.finish(user, token);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(requested.filter(name => name === 'backgrounds').length, 1);
  for (const duration of [760, 760, 2100, 1350]) {
    h.fireTimer(duration);
    await new Promise(resolve => setImmediate(resolve));
  }
  assert.equal(h.overlay.classList.contains('is-finishing'), false);
  boot.cancel();
  resolveBackground();
  await finished;
  assert.equal(h.events.some(event => event.type === 'ldd:auth-boot-complete'), false);
});

test('a theme ready for another account cannot skip the intro', () => {
  const h = createBootHarness({
    readyGroups: ['app', 'parent-shells', 'roadmap', 'luyen-nghe', 'backgrounds'],
    themeReadyUserId: 'first'
  });
  const token = h.window.LDDAuthBoot.start({id:'second'});
  assert.equal(h.window.LDDAuthBoot.isLoginTransitionPending(token), true);
  h.window.LDDAuthBoot.cancel();
});
