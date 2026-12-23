const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const indexHtml = read('index.html');
const loader = read('ldd-ui-upgrade.js');
const groups = loader.slice(loader.indexOf('const lazyAssetGroups'), loader.indexOf('const lazyAssetDependencies'));
const install = loader.slice(loader.indexOf('function installLazyAssetLoading()'), loader.indexOf('function ensureStylesheet('));

test('login keeps only authentication, login UI, safety bootstrap and required core data', () => {
  for (const asset of [
    'scriptphonetics.js',
    'ldd-ui-upgrade.js',
    'ldd-egress-guard.js',
    'ldd-lucian-login.js',
    'ldd-lucian-login.css',
    'ldd-login-skins.css',
    'topics-data.js',
    'grade6-data.js'
  ]) assert.match(indexHtml, new RegExp(asset.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));

  assert.doesNotMatch(indexHtml, /grade(?:[1-5]|[7-9]|1[0-2])-data\.js/);
  assert.doesNotMatch(indexHtml, /ldd-web-skins\.css/);
  assert.doesNotMatch(indexHtml, /(?:src|href)=["'][^"']*(?:ldd-(?:shop|skill-roadmap|exam-navigation|exam-matching|thcs-writing|listening-curriculum|news-content|facebook-cloud|teacher-accounts|device-approval-admin|vocab-weekly-overlay|web-skins|selective-vfx|live-sky|owl-friend|lucian-menu)|ldd-home-blue-preview|ldd-test-skills|ldd-game-exit|ldd-game-lifecycle)/i);
  assert.doesNotMatch(indexHtml, /https:\/\/esm\.sh\/beautiful-backgrounds/);
});

test('base app resources are deferred until a verified signed-in view is visible', () => {
  assert.match(loader, /function ensureAppBaseAssets\(\)/);
  assert.match(groups, /ensureAppBaseAssets\(\)/);
  assert.match(install, /if \(appVisible\(\)\)\s*\{\s*loadLazyAssets\('app'\)/);
  assert.match(install, /appObserver\.observe\(inside/);
  assert.doesNotMatch(install, /localStorage|hasSession/);
  assert.match(loader, /keepLiveSkyStyleLast\(\)/);
});

test('feature bundles are grouped by destination and loaded once on tab intent', () => {
  for (const name of ['app', 'tu-vung', 'giai-tri', 'kiem-tra', 'luyen-nghe', 'luyen-doc', 'luyen-viet', 'roadmap', 'teacher']) {
    assert.match(groups, new RegExp(`["']${name}["']: function`));
  }
  assert.match(groups, /grade1-data\.js/);
  assert.match(groups, /ldd-vocab-grammar\.js|ldd-ui-vocab-grammar\.js/);
  assert.match(groups, /ldd-vocab-race\.js/);
  assert.match(groups, /ldd-game-lifecycle\.js/);
  assert.match(groups, /ldd-grade7-book-tests-data\.js/);
  assert.match(groups, /ldd-listening-curriculum\.js/);
  assert.match(groups, /ldd-news-content\.js/);
  assert.match(groups, /ldd-thcs-writing\.js/);
  const writingGroup = loader.slice(loader.indexOf('"luyen-viet": function'), loader.indexOf('"roadmap": function'));
  assert.ok(writingGroup.includes('grade7-data.js'));
  assert.ok(writingGroup.includes('grade12-data.js'));
  assert.match(loader, /const lazyAssetDependencies = \{\};/);
  assert.match(groups, /ldd-skill-roadmap\.js/);
  assert.match(groups, /ldd-facebook-cloud\.js/);
  assert.match(install, /\['tu-vung', \['tab-tu-vung', 'tab-ngu-phap'\]\]/);
  assert.match(install, /\['kiem-tra', \['tab-kiem-tra'\]\]/);
  assert.match(install, /\['luyen-nghe', \['tab-luyen-nghe'\]\]/);
  assert.match(install, /\['roadmap', \['tab-mat-goc'/);
  assert.match(install, /pointerover/);
  assert.match(install, /pointerdown/);
  assert.match(install, /focusin/);
});

test('teacher modules and compact-mode styles wait for the signed-in teacher session', () => {
  assert.match(loader, /window\.LDDLazy\.load\('teacher'\)/);
  assert.match(loader, /const activeTeacher = isTeacher && appVisible/);
  assert.match(groups, /ldd-device-approval-admin\.js/);
  assert.match(groups, /ldd-teacher-accounts\.js/);
  assert.match(groups, /ldd-whisper-admin\.js/);
});

test('deep links still await the entertainment bundle before opening movie content', () => {
  assert.match(read('ldd-ui-today.js'), /LDDLazy\.load\('giai-tri'\)/);
  assert.match(read('ldd-film-cloze.js'), /LDDLazy\?\.load \? window\.LDDLazy\.load\('giai-tri'\)/);
});
