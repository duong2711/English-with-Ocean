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
  assert.doesNotMatch(indexHtml, /ldd-effects-control\.js/);
  assert.ok(indexHtml.includes('class="ldd-login-brand"'), 'The login card must show the LDD logo.');
  assert.doesNotMatch(indexHtml, /ldd-web-skins\.css/);
  assert.doesNotMatch(indexHtml, /(?:src|href)=["'][^"']*(?:ldd-(?:shop|skill-roadmap|exam-navigation|exam-matching|thcs-writing|listening-curriculum|news-content|facebook-cloud|teacher-accounts|device-approval-admin|vocab-weekly-overlay|web-skins|selective-vfx|live-sky|owl-friend|lucian-menu)|ldd-home-blue-preview|ldd-test-skills|ldd-game-exit|ldd-game-lifecycle)/i);
  assert.doesNotMatch(indexHtml, /https:\/\/esm\.sh\/beautiful-backgrounds/);
  const sharedCssLoader = read('ldd-ui-upgrade.css');
  assert.doesNotMatch(sharedCssLoader, /ldd-vocab-race-v[5-9]\.css|ldd-game-cross-platform\.css/);
  const egressGuard = read('ldd-egress-guard.js');
  assert.doesNotMatch(egressGuard, /ldd-local-pronunciation\.js|ldd-news-translation-score\.js/);
});

test('login intro waits for the app shell, parent-tab styles and the applied account theme', () => {
  const login = read('scriptphonetics.js');
  assert.match(login, /function beginLoginIntro\(user\)/);
  assert.match(login, /function completeLoginIntro\(user\)/);
  assert.match(login, /prepareForEntry\(\{/);
  assert.match(login, /else cancelLoginIntro\(\)/);
  assert.match(loader, /prepareForEntry: prepareForEntry/);
  assert.match(loader, /await loadLazyAssets\('app'\)/);
  assert.match(loader, /await loadLazyAssets\('core-tabs'\)/);
  assert.match(loader, /await waitForShopTheme\(settings\.userId/);
  assert.match(loader, /link\.addEventListener\('load'/);
  assert.match(loader, /lazyScriptCollector\.push\(link\._lddLoaded\)/);
  assert.match(read('ldd-shop.js'), /ldd:shop-theme-ready/);
  assert.match(read('ldd-ui-upgrade-core.css'), /ldd-boot-sequence\.is-loading \.ldd-boot-progress/);
});

test('base app resources are deferred until a verified signed-in view is visible', () => {
  assert.match(loader, /function ensureAppBaseAssets\(\)/);
  assert.match(groups, /ensureAppBaseAssets\(\)/);
  assert.match(install, /if \(appVisible\(\)\)\s*\{\s*loadLazyAssets\('app'\)/);
  assert.match(install, /appObserver\.observe\(inside/);
  assert.doesNotMatch(install, /localStorage|hasSession/);
  assert.match(loader, /keepLiveSkyStyleLast\(\)/);
});

test('parent-tab warmup excludes heavy lesson, exam-data and game engines', () => {
  assert.match(groups, /["']core-tabs["']: function/);
  const coreTabs = loader.slice(loader.indexOf('"core-tabs": function'), loader.indexOf('"tu-vung": function'));
  for (const asset of ['ldd-ui-vocab-grammar.css', 'ldd-entertainment.css', 'ldd-grade7-book-tests.css', 'ldd-exam-navigation.css', 'ldd-ui-roadmap-news.css', 'ldd-thcs-writing.css']) {
    assert.ok(coreTabs.includes(asset), 'Missing parent-tab shell: ' + asset);
  }
  assert.doesNotMatch(coreTabs, /grade[1-9]-data\.js|ldd-grade7-book-tests-unit|ldd-vocab-race\.js|ldd-vocab-shooter\.js|ldd-entertainment\.js/);
  const appGroup = loader.slice(loader.indexOf('"app": function'), loader.indexOf('"core-tabs": function'));
  assert.match(appGroup, /ldd-effects-control\.js/);
  const listeningGroup = loader.slice(loader.indexOf('"luyen-nghe": function'), loader.indexOf('"luyen-doc": function'));
  const readingGroup = loader.slice(loader.indexOf('"luyen-doc": function'), loader.indexOf('"luyen-viet": function'));
  assert.match(listeningGroup, /ldd-local-pronunciation\.js/);
  assert.match(readingGroup, /ldd-news-translation-score\.js/);
  assert.match(groups, /ldd-game-cross-platform\.css/);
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
