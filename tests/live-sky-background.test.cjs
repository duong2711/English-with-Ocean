const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('LDD live sky calculates sunrise and sunset for Ho Chi Minh City time', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'ldd-live-sky.js'), 'utf8');
  const listeners = {};
  const windowStub = {
    addEventListener: (name, fn) => { listeners[name] = fn; },
    setInterval: () => 0,
    MutationObserver: function () {},
    matchMedia: () => ({ matches: false })
  };
  const documentStub = {
    readyState: 'loading',
    addEventListener: (name, fn) => { listeners['document:' + name] = fn; }
  };
  const context = {
    window: windowStub,
    document: documentStub,
    Intl,
    Date,
    Math,
    Number,
    String,
    Object,
    Array,
    JSON,
    Map,
    Set,
    Promise,
    console,
    localStorage: { getItem: () => null },
    atob: (value) => Buffer.from(value, 'base64').toString('binary'),
    URLSearchParams,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {}
  };
  vm.runInNewContext(source, context);
  const api = windowStub.LDDLiveSky;
  assert.ok(api, 'diagnostic helpers are exposed');
  const phaseDate = new Date('2026-12-21T00:00:00.000Z');
  assert.equal(api.getMoonPhase(phaseDate), api.getMoonPhase(phaseDate.getTime()),
    'moon phase accepts Date and numeric timestamps');
  assert.ok(Number.isFinite(api.getMoonPhase(phaseDate.getTime())));
  const solar = api.getSunTimes(new Date('2026-12-20T17:00:00.000Z')); // 00:00 on Dec 21 in Vietnam
  assert.ok(solar.sunrise < solar.sunset, 'sunrise occurs before sunset');
  const sunriseLocal = new Date(solar.sunrise + 7 * 3600000);
  const sunsetLocal = new Date(solar.sunset + 7 * 3600000);
  const sunriseHour = sunriseLocal.getUTCHours() + sunriseLocal.getUTCMinutes() / 60;
  const sunsetHour = sunsetLocal.getUTCHours() + sunsetLocal.getUTCMinutes() / 60;
  assert.ok(sunriseHour > 5 && sunriseHour < 7, 'sunrise is in the expected local morning window');
  assert.ok(sunsetHour > 16.5 && sunsetHour < 18.5, 'sunset is in the expected local evening window');
});

test('teacher crop settings are clamped to safe limits', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'ldd-live-sky.js'), 'utf8');
  const listeners = {};
  const windowStub = { addEventListener: (name, fn) => { listeners[name] = fn; } };
  const documentStub = { readyState: 'loading', addEventListener: (name, fn) => { listeners[name] = fn; } };
  const context = { window: windowStub, document: documentStub, Intl, Date, Math, Number, String, Object, Array, JSON, Map, Set, Promise, console };
  vm.runInNewContext(source, context);
  const api = windowStub.LDDLiveSky;
  const crop = windowStub.LDDLiveSky.normalizeCrop({ x: -30, y: 140, zoom: 9 });
  assert.equal(crop.x, 0);
  assert.equal(crop.y, 100);
  assert.equal(crop.zoom, 1.7);
  assert.equal(api.normalizeCrop({ zoom: 0.2 }).zoom, 1);
});


test('teacher crop control recognizes authenticated sessions in either browser storage', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'ldd-live-sky.js'), 'utf8');
  const listeners = {};
  const teacherJwt = 'x.' + Buffer.from(JSON.stringify({
    sub: 'b30200bf-9cb9-4d95-93c7-d710545946cd',
    email: 'lddbaiu@gmail.com'
  })).toString('base64') + '.x';
  const storage = (value) => ({ getItem: () => value });
  const windowStub = {
    addEventListener: (name, fn) => { listeners[name] = fn; },
    localStorage: storage(null),
    sessionStorage: storage(JSON.stringify({ access_token: teacherJwt })),
    atob: (value) => Buffer.from(value, 'base64').toString('binary')
  };
  const documentStub = {
    readyState: 'loading',
    addEventListener: (name, fn) => { listeners['document:' + name] = fn; }
  };
  const context = {
    window: windowStub, document: documentStub, Intl, Date, Math, Number, String,
    Object, Array, JSON, Map, Set, Promise, console
  };
  vm.runInNewContext(source, context);
  assert.equal(windowStub.LDDLiveSky.isTeacher(), true);
});

test('study card background and crop assets are wired into the page shell', () => {
  const loader = fs.readFileSync(path.join(__dirname, '..', 'ldd-ui-upgrade.js'), 'utf8');
  const appGroup = loader.slice(loader.indexOf('"app": function'), loader.indexOf('"tu-vung": function'));
  const css = fs.readFileSync(path.join(__dirname, '..', 'ldd-live-sky.css'), 'utf8');
  assert.match(appGroup, /ldd-live-sky-style/);
  assert.match(appGroup, /ldd-live-sky\.js/);
  assert.match(css, /\.ldd-live-sky-active/);
  assert.match(css, /background: var\(--ldd-live-sky-background/);
  assert.match(css, /background-color: #14294a !important/);
  assert.match(css, /\.ldd-live-sky-crop-open/);
});


test('first live sky frame is not blocked by the Supabase crop settings request', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'ldd-live-sky.js'), 'utf8');
  const init = source.match(/function initialize\(\) \{([\s\S]*?)\n    \}\n\n    function startLoop/);
  assert.ok(init, 'initialize function is available');
  assert.ok(init[1].indexOf('startLoop();') >= 0, 'animation starts');
  assert.ok(init[1].indexOf('loadCropSettings().then') > init[1].indexOf('startLoop();'),
    'Supabase crop configuration loads only after the animation starts');
  assert.doesNotMatch(init[1], /await\s+loadCropSettings/);
  assert.match(source, /safelyPaintSkyRecord\(record, Date\.now\(\)\)/,
    'each new card paints before its old background is replaced');
});

test('live sky uses a landscape canvas suited to the wide study task card', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'ldd-live-sky.js'), 'utf8');
  assert.match(source, /CANVAS_WIDTH = 2200/);
  assert.match(source, /CANVAS_HEIGHT = 1000/);
});


test('sky painter accepts the numeric timestamp used by the animation loop', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'ldd-live-sky.js'), 'utf8');
  assert.match(source, /function getMoonPhase\(dateOrTimestamp\)/);
  assert.match(source, /new Date\(dateOrTimestamp == null \? Date\.now\(\) : dateOrTimestamp\)\.getTime\(\)/);
  assert.match(source, /safelyPaintSkyRecord\(record, now\)/);
});


test('a real CSS sky fallback and readable foreground remain when canvas cannot paint', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'ldd-live-sky.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '..', 'ldd-live-sky.css'), 'utf8');
  assert.match(source, /function applyFallbackPalette\(record, now\)/);
  assert.match(source, /record\.host\.style\.background = background/);
  assert.match(source, /setProperty\('--ldd-live-sky-background', background\)/);
  assert.match(css, /\.ldd-live-sky-active\s*\{[^}]*background: var\(--ldd-live-sky-background/s);
  assert.match(css, /\.ldd-live-sky-scene\s*\{[^}]*background: var\(--ldd-live-sky-background/s);
  assert.match(css, /\.ldd-study-next-copy,small,h3,p,[\s\S]*?color: #fff !important/);
  assert.doesNotMatch(css, /ldd-live-sky-active:not\(\.ldd-live-sky-painted\)[^}]*visibility:\s*hidden/s);
});

test('canvas uses alpha transparency so the CSS sky fallback remains visible before paint', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'ldd-live-sky.js'), 'utf8');
  assert.match(source, /canvas\.getContext\('2d'\)/);
  assert.doesNotMatch(source, /getContext\('2d',\s*\{\s*alpha:\s*false/);
});


test('theme pseudo-art cannot cover the live sky or task foreground', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'ldd-live-sky.css'), 'utf8');
  assert.match(css, /body\.ldd-blue-app-theme-active #tab-trang-chu :is\(\.ldd-study-next,\.ldd-study-next-with-companion\)\.ldd-live-sky-active::after/);
  assert.match(css, /body\[data-ldd-web-skin\] #tab-trang-chu :is\(\.ldd-study-next,\.ldd-study-next-with-companion\)\.ldd-live-sky-active::before/);
  assert.match(css, /z-index: 2 !important/);
});


test('Background Skin does not override the live sky card surface or scene stacking', () => {
  const shopCss = fs.readFileSync(path.join(__dirname, '..', 'ldd-shop.css'), 'utf8');
  const blueCss = fs.readFileSync(path.join(__dirname, '..', 'ldd-home-blue-preview.css'), 'utf8');
  assert.match(shopCss, /\.ldd-study-next:not\(\.ldd-live-sky-active\)\s*\{/,
    'background-skin veil applies only to cards without live sky');
  assert.match(shopCss, /\.ldd-study-next:not\(\.ldd-live-sky-active\)\s*>\s*\*/,
    'background-skin stacking rule skips live-sky cards');
  assert.match(blueCss, /\.ldd-study-next\s*>\s*\*:not\(\.ldd-live-sky-scene\):not\(\.ldd-live-sky-crop-open\)/,
    'blue theme cannot move the full-card sky host into the foreground');
  const liveSky = fs.readFileSync(path.join(__dirname, '..', 'ldd-live-sky.css'), 'utf8');
  assert.match(liveSky, /\.ldd-live-sky-scene\s*\{[^}]*position:\s*absolute;[^}]*z-index:\s*0/s);
});
