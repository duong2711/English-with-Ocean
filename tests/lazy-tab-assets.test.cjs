const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const indexHtml = read('index.html');
const loader = read('ldd-ui-upgrade.js');
const groups = loader.slice(loader.indexOf('const lazyAssetGroups'), loader.indexOf('const lazyAssetDependencies'));
const install = loader.slice(loader.indexOf('function installLazyAssetLoading()'), loader.indexOf('function ensureStylesheet('));

test('login keeps only authentication, login UI and safety bootstrap', () => {
  for (const asset of [
    'scriptphonetics.js',
    'ldd-ui-upgrade.js',
    'ldd-egress-guard.js',
    'ldd-lucian-login.js',
    'ldd-lucian-login.css',
    'ldd-login-skins.css'
  ]) assert.match(indexHtml, new RegExp(asset.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));

  assert.doesNotMatch(indexHtml, /(?:topics-data|grade6-data)\.js/);
  assert.doesNotMatch(indexHtml, /grade(?:[1-5]|[7-9]|1[0-2])-data\.js/);
  assert.doesNotMatch(indexHtml, /ldd-web-skins\.css/);
  assert.doesNotMatch(indexHtml, /(?:src|href)=["'][^"']*(?:ldd-(?:shop|skill-roadmap|exam-navigation|exam-matching|thcs-writing|listening-curriculum|news-content|facebook-cloud|teacher-accounts|device-approval-admin|vocab-weekly-overlay|web-skins|selective-vfx|live-sky|owl-friend|lucian-menu)|ldd-home-blue-preview|ldd-test-skills|ldd-game-exit|ldd-game-lifecycle)/i);
  assert.doesNotMatch(indexHtml, /https:\/\/esm\.sh\/beautiful-backgrounds/);
  const appGroup = groups.slice(groups.indexOf('"app": function'), groups.indexOf('"parent-shells": function'));
  assert.ok(appGroup.indexOf('topics-data.js') < appGroup.indexOf('ldd-fast-progress.js'));
  assert.ok(appGroup.indexOf('grade6-data.js') < appGroup.indexOf('ldd-dictionary-speed.js'));
});

test('base app resources are deferred until a verified signed-in view is visible', () => {
  assert.match(loader, /function ensureAppBaseAssets\(\)/);
  assert.match(groups, /ensureAppBaseAssets\(\)/);
  assert.match(install, /if \(appVisible\(\)\)\s*\{\s*loadLazyAssets\('app'\)/);
  assert.match(install, /appObserver\.observe\(inside/);
  assert.match(install, /const loadRestoredActiveRoutes = function/);
  assert.match(install, /loadLazyAssets\('app'\)\.then\(loadRestoredActiveRoutes\)/);
  assert.doesNotMatch(install, /localStorage|hasSession/);
  assert.match(loader, /keepLiveSkyStyleLast\(\)/);
});

test('vocabulary topic and school modules initialize after their lazy datasets arrive', () => {
  const auth = read('scriptphonetics.js');

  assert.match(auth, /function initializeKidVocabularyTopics\(\)/);
  assert.match(auth, /window\.LDDInitializeKidVocabularyTopics = initializeKidVocabularyTopics/);
  assert.match(auth, /function initializeThcsVocabulary\(\)/);
  assert.match(auth, /window\.LDDInitializeThcsVocabulary = initializeThcsVocabulary/);
  assert.match(auth, /window\.LDDInitializeVocabularyDataModules = function/);
  assert.match(auth, /window\.LDDRefreshThcsGradeGrid = function/);

  assert.match(loader, /if \(name === 'app' \|\| name === 'tu-vung'\)/);
  assert.match(loader, /window\.LDDInitializeVocabularyDataModules\(\)/);
  assert.match(loader, /window\.LDDRefreshThcsGradeGrid\(\)/);

  const vocabularyGroup = groups.slice(groups.indexOf('"tu-vung": function'), groups.indexOf('"giai-tri": function'));
  for (const grade of [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12]) {
    assert.ok(vocabularyGroup.includes(`grade${grade}-data.js`), 'Missing lazy vocabulary data for grade ' + grade);
  }
  assert.ok(groups.includes('topics-data.js'));
  assert.ok(groups.includes('grade6-data.js'));
});

test('legacy skill stage grids are hidden while their DOM controls remain for compatibility', () => {
  for (const id of [
    'ln-stage-folder-grid',
    'ls-stage-folder-grid',
    'rd-stage-folder-grid',
    'wr-stage-folder-grid'
  ]) {
    assert.match(indexHtml, new RegExp('<div class="folder-grid" id="' + id + '" hidden aria-hidden="true">'));
  }
  for (const heading of [
    '🎧 Luyện Nghe',
    '🗣️ Luyện Nói',
    '📖 Luyện Đọc',
    '✍️ Luyện Viết'
  ]) {
    assert.ok(indexHtml.includes('<h2 hidden>' + heading + '</h2>'), 'Legacy skill heading is still visible: ' + heading);
  }
  const skill = read('ldd-skill-roadmap.js');
  assert.match(skill, /gridId: 'ln-stage-folder-grid'/);
  assert.match(skill, /gridId: 'ls-stage-folder-grid'/);
  assert.match(skill, /gridId: 'rd-stage-folder-grid'/);
  assert.match(skill, /gridId: 'wr-stage-folder-grid'/);
});

test('feature bundles are grouped by destination and loaded once on tab intent', () => {
  for (const name of ['app', 'parent-shells', 'tu-vung', 'giai-tri', 'kiem-tra', 'luyen-ky-nang', 'luyen-nghe', 'luyen-doc', 'luyen-viet', 'roadmap', 'teacher']) {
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
  assert.match(loader, /const lazyAssetDependencies = \{/);
  assert.match(loader, /"luyen-nghe": \["luyen-ky-nang"\]/);
  assert.match(loader, /"luyen-doc": \["luyen-ky-nang"\]/);
  assert.match(loader, /"luyen-viet": \["luyen-ky-nang"\]/);
  const skillShell = loader.slice(loader.indexOf('"luyen-ky-nang": function'), loader.indexOf('"luyen-nghe": function'));
  const roadmap = loader.slice(loader.indexOf('"roadmap": function'), loader.indexOf('"teacher": function'));
  assert.match(skillShell, /ldd-skill-roadmap\.js\?v=20261224-skill-loader-routing-fix1/);
  assert.doesNotMatch(roadmap, /ldd-skill-roadmap\.js/);
  assert.match(install, /\['luyen-ky-nang', \['tab-luyen-nghe', 'tab-luyen-noi', 'tab-luyen-doc', 'tab-luyen-viet'\]\]/);
  assert.match(loader, /name !== 'app' && name !== 'luyen-ky-nang'/);
  assert.match(install, /ldd-skill-loading/);
  assert.match(read('ldd-skill-roadmap.css'), /ldd-skill-loading::after/);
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

test('flagship login boot waits for app shell, parent tab styles and the active tab', () => {
  const boot = read('ldd-auth-boot.js');
  const auth = read('scriptphonetics.js');
  const shop = read('ldd-shop.js');
  const parentGroup = groups.slice(groups.indexOf('"parent-shells": function'), groups.indexOf('"tu-vung": function'));

  for (const asset of [
    'ldd-ui-vocab-grammar.css',
    'ldd-entertainment.css',
    'ldd-grade7-book-tests.css',
    'ldd-ui-roadmap-news.css',
    'ldd-thcs-writing.css',
    'ldd-skill-roadmap.css'
  ]) assert.ok(parentGroup.includes(asset), 'Missing parent shell stylesheet: ' + asset);

  assert.doesNotMatch(parentGroup, /grade[1-9]-data\.js|ldd-vocab-race\.js|ldd-game-exit\.js|ldd-grade7-book-tests-data\.js|ldd-game-cross-platform\.css/);
  assert.match(boot, /const groups = \['app', 'parent-shells'\]/);
  assert.match(boot, /lazy\.load\(name\)/);
  assert.doesNotMatch(boot, /ACTIVE_GROUP_BY_PANEL|activeFeatureGroup/);
  assert.match(boot, /whenThemeReady\(\)/);
  assert.match(boot, /ldd-boot-sequence.*is-running|is-running/);
  assert.match(auth, /LDDAuthBoot\.start\(user\)/);
  assert.match(auth, /LDDAuthBoot\.finish\(user, authBootToken\)/);
  assert.match(auth, /LDDAuthBoot\.cancel\(\)/);
  assert.match(shop, /whenThemeReady: function \(\) \{ return initialThemeReadyPromise; \}/);
  assert.match(shop, /ldd:theme-ready/);
  assert.match(shop, /beginInitialThemeReady\(session\.user && session\.user\.id/);
  assert.match(loader, /link\._lddLoaded = new Promise/);
  assert.match(loader, /lazyScriptCollector\.push\(link\._lddLoaded\)/);
});

test('login keeps speaking/news helpers and game-only styles out of the first screen', () => {
  const guard = read('ldd-egress-guard.js');
  const uiCss = read('ldd-ui-upgrade.css');
  const listening = loader.slice(loader.indexOf('"luyen-nghe": function'), loader.indexOf('"luyen-doc": function'));
  const reading = loader.slice(loader.indexOf('"luyen-doc": function'), loader.indexOf('"luyen-viet": function'));
  const games = loader.slice(loader.indexOf('"giai-tri": function'), loader.indexOf('"kiem-tra": function'));

  assert.doesNotMatch(guard, /ldd-local-pronunciation\.js|ldd-news-translation-score\.js/);
  assert.match(listening, /ldd-local-pronunciation\.js/);
  assert.match(reading, /ldd-news-translation-score\.js/);
  assert.match(games, /ldd-game-cross-platform\.css/);
  for (const asset of ['ldd-vocab-race-v5.css','ldd-vocab-race-v6.css','ldd-vocab-race-v7.css','ldd-vocab-race-v8.css','ldd-vocab-race-v9.css','ldd-game-cross-platform.css']) {
    assert.ok(!uiCss.includes(asset), 'Game-only stylesheet still imports at login: ' + asset);
  }
});

test('auth success starts the covering intro before revealing the home shell', () => {
  const boot = read('ldd-auth-boot.js');
  const auth = read('scriptphonetics.js');
  const start = auth.indexOf('function updateUIForUser(user)');
  const end = auth.indexOf('LDDAuthBoot.finish(user, authBootToken)', start);
  const callback = auth.slice(start, end);
  const introStart = callback.indexOf('LDDAuthBoot.start(user)');
  const authHide = callback.indexOf("authContainer.style.display = 'none'");
  const homeShow = callback.indexOf("insideWrapper.style.display = 'block'");

  assert.ok(introStart >= 0);
  assert.ok(authHide > introStart, 'the auth form is hidden only after the intro has started');
  assert.match(callback, /isLoginTransitionPending\(authBootToken\)/,
    'Keep the login card visible until its flip-to-logo transition finishes.');
  assert.ok(homeShow > introStart, 'the home shell is revealed only after the intro has started');
  assert.ok(indexHtml.includes('id="ldd-auth-boot-critical"'));
  assert.ok(indexHtml.includes('body.ldd-booting > :not(#ldd-auth-boot):not(#ldd-login-transition-scrim):not(#auth-container.ldd-login-flipping):not(#ldd-login-flight-logo)'));
  assert.ok(indexHtml.includes('body.ldd-login-transitioning'));
  assert.ok(indexHtml.includes('body.ldd-login-transitioning,\nbody.ldd-booting {\n    background: #06080d !important;'));
  assert.ok(indexHtml.includes('body.ldd-booting #inside:not(.ldd-app-wake)'));
  assert.ok(indexHtml.includes('body.ldd-auth-pending #inside:not(.ldd-app-wake)'));
  assert.ok(indexHtml.includes('body.ldd-booting #site-footer:not(.ldd-app-wake)'));
  assert.ok(indexHtml.includes('body.ldd-auth-pending #site-footer:not(.ldd-app-wake)'));
  assert.ok(indexHtml.includes(':not(#inside.ldd-app-wake)'));
  assert.ok(indexHtml.includes(':not(#site-footer.ldd-app-wake)'));
  assert.ok(read('ldd-ui-upgrade-core.css').includes('body.ldd-boot-pending #site-footer'));
  assert.ok(read('ldd-ui-upgrade-core.css').includes('footer.ldd-app-wake'));
  assert.ok(boot.includes("const footer = get('site-footer')"));
  assert.ok(indexHtml.includes('#ldd-login-transition-scrim.is-active'));
  assert.ok(indexHtml.includes('#ldd-login-transition-scrim.is-active.is-finishing'));
  assert.ok(indexHtml.includes('body.ldd-booting > #ldd-auth-boot.is-shared-backdrop'));
  assert.ok(boot.includes("overlay.classList.add('is-shared-backdrop')"));
  assert.ok(boot.includes("scrim.classList.add('is-finishing')"));
  assert.ok(indexHtml.includes('#auth-container.ldd-login-flipping'));
  assert.ok(indexHtml.includes('.ldd-login-flip-back'));
  assert.ok(indexHtml.includes('#ldd-auth-boot.is-logo-flight .ldd-boot-mark img'));
  assert.ok(indexHtml.includes('#ldd-login-flight-logo'));
  assert.ok(indexHtml.includes('body.ldd-auth-pending #site-header'));
  assert.ok(indexHtml.includes('.ldd-boot-sequence.is-running'));
  assert.ok(indexHtml.includes('@keyframes lddBootGreetingIn'));
  assert.ok(indexHtml.includes('body.ldd-booting #site-header'));
  const bootCritical = indexHtml.slice(
    indexHtml.indexOf('<style id="ldd-auth-boot-critical">'),
    indexHtml.indexOf('</style>', indexHtml.indexOf('<style id="ldd-auth-boot-critical">'))
  );
  const bootBodyRuleStart = bootCritical.indexOf('body.ldd-booting {');
  const bootBodyRuleEnd = bootCritical.indexOf('\n}', bootBodyRuleStart);
  const bootBodyRule = bootCritical.slice(bootBodyRuleStart, bootBodyRuleEnd);
  assert.ok(bootBodyRuleStart >= 0 && bootBodyRuleEnd > bootBodyRuleStart, 'The booting body rule must remain present.');
  assert.equal(bootBodyRule.includes('background:'), false,
    'The booting layout rule itself must not add a second background layer.');
  assert.ok(bootCritical.includes('body.ldd-login-transitioning,' + String.fromCharCode(10) + 'body.ldd-booting {' + String.fromCharCode(10) + '    background: #06080d !important;'),
    'A separate dark fallback canvas must remain active throughout the handoff.');
  assert.ok(bootCritical.includes('animation: lddBootScreenIn .68s cubic-bezier(.22,1,.36,1) both'),
    'The dark intro background must use the smooth fade-in animation.');
  assert.ok(indexHtml.includes('body:not(.ldd-authenticated) #header-tabs-nav'));
  assert.ok(indexHtml.indexOf('id="ldd-auth-boot"') < indexHtml.indexOf('id="impersonation-banner"'));
  assert.equal(indexHtml.includes('\\n'), false, 'index.html must not contain a literal backslash-n before the critical intro CSS');
  assert.match(auth, /classList\.toggle\('ldd-authenticated', !!user\)/);
  const authStateStart = auth.indexOf('sb.auth.onAuthStateChange');
  const authStateEnd = auth.indexOf('loginForm.addEventListener', authStateStart);
  const authStateHandler = auth.slice(authStateStart, authStateEnd);
  assert.match(authStateHandler, /document\.body\.classList\.add\('ldd-auth-pending'\)/);
  assert.match(authStateHandler, /sameAdmittedUser/);
  assert.match(loader, /isReady: function \(name\)/);
  assert.match(loader, /const lazyAssetReady = Object\.create\(null\)/);
  assert.match(read('ldd-shop.js'), /isThemeReadyFor: function \(userId\)/);
  assert.match(loader, /lazyAssetReady\[name\] = dependencies\.every/);
  assert.ok(indexHtml.includes('ldd-auth-boot.js?v=20261224-shared-logo-no-white-flash2'));
  assert.ok(indexHtml.includes('scriptphonetics.js?v=20261224-login-card-flip1'));
  assert.ok(loader.includes('auth-theme-ready=20261224-v2'));
  assert.ok(indexHtml.includes('ldd-ui-upgrade.css?v=20261224-header-footer-sync1'));
  assert.ok(read('ldd-ui-upgrade.css').includes('ldd-ui-upgrade-core.css?v=17-header-footer-sync1'));
});

test('login keeps the intro logo but does not add a second logo above the sign-in title', () => {
  assert.ok(indexHtml.includes('id="ldd-auth-boot"'));
  assert.equal(indexHtml.includes('class="ldd-login-brand"'), false);
  assert.ok(indexHtml.includes('ldd-boot-mark'));
  assert.ok(indexHtml.includes('ldd-auth-boot.js'));
  assert.ok(indexHtml.indexOf('<script src="ldd-auth-boot.js') < indexHtml.indexOf('<script src="scriptphonetics.js'), 'The boot controller must exist before the first auth callback.');
  assert.ok(indexHtml.includes('fetchpriority="high"'));
  assert.ok(indexHtml.includes('Gemini-Generated-Image-2ugr442ugr442ugr.png'));
  assert.equal(indexHtml.includes('accounts.google.com/gsi/client'), false);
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
