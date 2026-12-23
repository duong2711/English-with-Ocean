const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const loader = read('ldd-ui-upgrade.js');
const eager = loader.slice(loader.indexOf('function ensureUpgradeAssets()'), loader.indexOf('function ensureStylesheet('));
const groups = loader.slice(loader.indexOf('const lazyAssetGroups'), loader.indexOf('window.LDDLazy'));

test('heavy tab bundles are not requested by the eager loader', () => {
  assert.doesNotMatch(eager, /ldd-grade7-book-tests/);
  assert.doesNotMatch(eager, /ldd-vocab-race|ldd-vocab-shooter|ldd-word-cloud|ldd-game-grammar|ldd-entertainment\.js/);
  assert.doesNotMatch(eager, /ensureScript\('ldd-(film-cloze|text-actions|test-annotations|mascot-oci)/);
});

test('each lazy group keeps the original script order and per-file URLs', () => {
  for (const name of ['app', 'giai-tri', 'kiem-tra']) assert.match(groups, new RegExp("'" + name + "': function"));
  assert.match(groups, /ensureScript\('ldd-grade7-book-tests-data'[\s\S]*ensureScript\('ldd-grade7-book-tests', /);
  assert.match(groups, /ensureScript\('ldd-vocab-race-script'/);
  assert.match(groups, /ensureScript\('ldd-entertainment-script'/);
  assert.match(groups, /ensureScript\('ldd-film-cloze-script'/);
});

test('groups load when their panel becomes active, on hover intent, and after sign-in', () => {
  assert.match(loader, /\['giai-tri', 'tab-giai-tri'\], \['kiem-tra', 'tab-kiem-tra'\]/);
  assert.match(loader, /panel\.classList\.contains\('active'\)/);
  assert.match(loader, /pointerover/);
  assert.match(loader, /sb-ywqbaksmmtvwbojcgsdd-auth-token/);
  assert.match(loader, /inside\.style\.display === 'block'/);
  assert.match(loader, /window\.LDDLazy = \{ load: loadLazyAssets \}/);
});

test('home deep links wait for the entertainment bundle before clicking its entries', () => {
  assert.match(read('ldd-ui-today.js'), /LDDLazy\.load\('giai-tri'\)/);
  assert.match(read('ldd-film-cloze.js'), /LDDLazy\?\.load \? window\.LDDLazy\.load\('giai-tri'\)/);
});
