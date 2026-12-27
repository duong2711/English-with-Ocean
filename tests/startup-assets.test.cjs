'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const source = read('ldd-ui-upgrade.js');
const html = read('index.html');
const main = read('scriptphonetics.js');

test('only the final timetable is built, after the login shell', () => {
  assert.doesNotMatch(html, /slotsHtml/);
  assert.equal((main.match(/function buildSchedule\(/g) || []).length, 1);
  assert.match(html, /id="schedule-grid"/);
});

test('a new build preserves per-file cache keys, external URLs and the unstamped fallback', () => {
  const fn = source.slice(source.indexOf('function withBuildRevision('), source.indexOf('function onReady('));
  const revision = vm.runInNewContext(fn + '\nwithBuildRevision', {LDD_ASSET_BUILD: 'abc123'});
  const leaf = 'lesson.js?v=3&ldd-h=123456789a#part';
  const external = 'https://esm.sh/beautiful-backgrounds@2.5.0';
  assert.equal(revision(leaf), leaf);
  assert.equal(revision(external), external);
  assert.equal(revision('lesson.js?v=1#part'), 'lesson.js?v=1&ldd-build=abc123#part');
});

test('the conjunction banks, keys and translations load together only with vocabulary or direct intent', () => {
  const context = {window: {}};
  vm.runInNewContext(read('ldd-conjunction-data.js'), context);
  const {CONJ_DATA, CONJ_MC_BANK, CONJ_FILL_BANK, CONJ_VI_TRANSLATIONS, conjItemMeta} = context.window.LDDConjunctionData;
  assert.equal(CONJ_DATA.length, 4);
  assert.equal(Object.keys(conjItemMeta).length, 51);
  for (const bank of [CONJ_MC_BANK, CONJ_FILL_BANK]) {
    assert.equal(bank.length, 100);
    for (const q of bank) {
      assert.ok(conjItemMeta[q.id], q.id);
      assert.ok(CONJ_VI_TRANSLATIONS[q.example], q.example);
    }
  }
  assert.doesNotMatch(main, /const CONJ_MC_BANK =/);
  assert.doesNotMatch(html, /ldd-conjunction-data\.js/);
  const app = source.slice(source.indexOf('"app": function'), source.indexOf('"parent-shells": function'));
  assert.doesNotMatch(app, /loadConjunctionData|beautiful-backgrounds|thcs-writing/);
  assert.match(source, /"tu-vung": function \(\) \{\s+loadConjunctionData\(\)/);
  assert.match(source, /ldd-conjunction-data\.js\?v=1&ldd-h=[a-f0-9]{10}/);
  assert.doesNotMatch(source, /setTimeout\(.*luyen-viet/);
});
