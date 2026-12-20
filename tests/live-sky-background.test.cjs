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
    URLSearchParams,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {}
  };
  vm.runInNewContext(source, context);
  const api = windowStub.LDDLiveSky;
  assert.ok(api, 'diagnostic helpers are exposed');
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
  const crop = windowStub.LDDLiveSky.normalizeCrop({ x: -30, y: 140, zoom: 9 });
  assert.equal(crop.x, 0);
  assert.equal(crop.y, 100);
  assert.equal(crop.zoom, 1.7);
  assert.equal(api.normalizeCrop({ zoom: 0.2 }).zoom, 1);
});
