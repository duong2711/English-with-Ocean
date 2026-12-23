/* =============================================================
   LDD ENGLISH — UI UPGRADE v5.11
   Non-destructive DOM enhancement + low-egress bootstrap.
   Load AFTER scriptphonetics.js.
   ============================================================= */
(function () {
    'use strict';

    // One build token invalidates every script/stylesheet requested by this loader.
    // It is supplied by the loader's own URL in index.html; avoid per-file version drift.
    const LDD_ASSET_BUILD = (function () {
        try {
            const active = document.currentScript;
            return active && active.src
                ? new URL(active.src, document.baseURI).searchParams.get('ldd-build') || ''
                : '';
        } catch (_) {
            return '';
        }
    })();

    function withBuildRevision(url) {
        const source = String(url || '');
        if (!LDD_ASSET_BUILD) return source;
        const hashIndex = source.indexOf('#');
        const pathAndQuery = hashIndex >= 0 ? source.slice(0, hashIndex) : source;
        const fragment = hashIndex >= 0 ? source.slice(hashIndex) : '';
        const separator = pathAndQuery.indexOf('?') >= 0 ? '&' : '?';
        return pathAndQuery + separator + 'ldd-build=' + encodeURIComponent(LDD_ASSET_BUILD) + fragment;
    }

    function onReady(fn) {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
        else fn();
    }

    function installTeacherCompactMode() {
        const projectRef = 'ywqbaksmmtvwbojcgsdd';
        const teacherEmail = 'lddbaiu@gmail.com';
        const teacherId = 'b30200bf-9cb9-4d95-93c7-d710545946cd';
        let stylesheet = null;
        let dock = null;

        function hasTeacherSession() {
            try {
                const stored = JSON.parse(localStorage.getItem('sb-' + projectRef + '-auth-token') || 'null');
                const session = stored && stored.access_token ? stored :
                    stored && stored.currentSession && stored.currentSession.access_token ? stored.currentSession :
                    stored && stored.session && stored.session.access_token ? stored.session : null;
                if (!session || !session.access_token) return false;

                const payloadPart = session.access_token.split('.')[1]
                    .replace(/-/g, '+').replace(/_/g, '/');
                const payload = JSON.parse(payloadPart.padEnd(Math.ceil(payloadPart.length / 4) * 4, '='));
                const email = String((session.user && session.user.email) || payload.email || '').toLowerCase();
                return email === teacherEmail && payload.sub === teacherId;
            } catch (_) {
                return false;
            }
        }

        function ensureDock() {
            if (dock && dock.isConnected) return dock;
            dock = document.getElementById('ldd-teacher-tools-dock');
            if (!dock) {
                dock = document.createElement('div');
                dock.id = 'ldd-teacher-tools-dock';
                dock.setAttribute('role', 'group');
                dock.setAttribute('aria-label', 'Công cụ giảng viên');
                document.body.appendChild(dock);
            }
            return dock;
        }

        function compactButton(button, id, label, title) {
            if (!button) return;
            if (button.title !== title) button.title = title;
            if (button.getAttribute('aria-label') !== title) button.setAttribute('aria-label', title);
            if (button.textContent.trim() !== label) button.textContent = label;
            const host = ensureDock();
            if (button.parentNode !== host) host.appendChild(button);
        }

        function organizeTools() {
            if (!document.body) return;
            const create = document.getElementById('create-student-account-btn');
            const quota = document.getElementById('bandwidth-manager-btn');
            const report = document.querySelector('.ldd-whisper-admin-launch');

            compactButton(create, 'create-student-account-btn', '＋ Tài khoản', 'Tạo tài khoản học viên');
            compactButton(quota, 'bandwidth-manager-btn', '📊 Hạn mức', 'Xem hạn mức và băng thông');
            compactButton(report, 'ldd-whisper-admin-launch', '🎙 Báo cáo', 'Báo cáo phát âm của học viên');
        }

        function sync() {
            const isTeacher = hasTeacherSession();
            document.body.classList.toggle('ldd-teacher-compact-mode', isTeacher);
            if (isTeacher && !stylesheet) {
                stylesheet = document.createElement('link');
                stylesheet.id = 'ldd-teacher-compact-style';
                stylesheet.rel = 'stylesheet';
                stylesheet.href = 'ldd-teacher-compact.css?v=20261201-teacher-dock1-dk1';
                document.head.appendChild(stylesheet);
            }
            organizeTools();
        }

        const observer = new MutationObserver(organizeTools);
        observer.observe(document.body, { childList: true, subtree: true });
        sync();
        window.addEventListener('storage', sync);
        document.addEventListener('visibilitychange', sync);
        window.setInterval(sync, 2000);
    }

    // Heavy feature bundles load only when their tab is opened (or about to be),
    // not on the login page. Order inside a group is preserved by ensureScript.
    const lazyAssetGroups = {
        // Signed-in application scripts; the login page does not need them.
        'app': function () {
            ensureScript('ldd-vocab-dedup-script', 'ldd-vocab-dedup.js?v=20261222-hide-unenriched-film-words2');
            ensureScript('ldd-pronunciation-fix-script', 'ldd-pronunciation-fix.js?v=20261104-flash-mic4');
            ensureScript('ldd-vocab-grammar-script', 'ldd-ui-vocab-grammar.js?v=20261221-mobile-responsive-audit1-cards1-stuck4&vocab-exit-label=20261222-v1');
            ensureScript('ldd-home-phonetics-script', 'ldd-ui-home-phonetics.js?v=20261220-study-week-restore1');
            ensureScript('ldd-student-presence-script', 'ldd-student-site-presence.js?v=20261124-score-audit1');
            ensureScript('ldd-mascot-oci-script', 'ldd-mascot-oci.js?v=20261213-mascot-compact-bottom8');
            ensureScript('ldd-student-grade-script', 'ldd-student-grade.js?v=20261110-university-track1');
            ensureScript('ldd-thcs-vocab-reset-script', 'ldd-thcs-vocab-reset.js?v=11');
            ensureScript('ldd-fast-progress-script', 'ldd-fast-progress.js?v=20261215-noloop1');
            ensureScript('ldd-quick-lookup-script', 'ldd-quick-lookup.js?v=20261219-input-responsive1');
            ensureScript('ldd-entertainment-data-script', 'ldd-entertainment-data.js?v=20261027-wimpy1');
            ensureScript('ldd-film-timing-script', 'ldd-film-timing.js?v=20261220-blank-cue-stop-queue1');
            ensureScript('ldd-film-normalize-script', 'ldd-film-normalize.js?v=20261220-whisper-boundary-guard1');
            ensureScript('ldd-film-cloze-script', 'ldd-film-cloze.js?v=20261222-server-queued-ai2');
            ensureScript('ldd-text-actions-script', 'ldd-text-actions.js?v=20261212-fullscreen-film-selection1');
            ensureScript('ldd-test-annotations-script', 'ldd-test-annotations.js?v=20261212-fullscreen-film-notes1-dk1');
        },
        'giai-tri': function () {
        ensureStylesheet('ldd-vocab-race-style', 'ldd-vocab-race.css?v=20261220-game-width-v2');
        ensureStylesheet('ldd-vocab-shooter-style', 'ldd-vocab-shooter.css?v=20261115-solo1-dk1-end1-fit1&panel-width=20261220-v2');
        ensureStylesheet('ldd-game-grammar-style', 'ldd-game-grammar.css?v=20261114-grammar1-dk1');
        ensureStylesheet('ldd-game-fit-style', 'ldd-game-fit.css?v=20261220-bgskin-cloud-shooter3-layer3&loto-shell=20261220-v1&game-back=20261220-v5&prep-parent-hide=20261220-v1&all-game-headers=20261220-v2&loto-parent-radius=20261222-v1&loto-header-border=20261222-v1');
        ensureStylesheet('ldd-word-cloud-style', 'ldd-word-cloud.css?v=20261219-exit-row-retry&panel-width=20261220-v2');
        ensureScript('ldd-game-grammar-script', 'ldd-game-grammar.js?v=20261115-cloud1');
        ensureScript('ldd-word-cloud-bank-script', 'ldd-word-cloud-bank.js?v=20261115-five-choices1');
        ensureScript('ldd-word-cloud-game-script', 'ldd-word-cloud-game.js?v=20261220-back-label2');
        ensureScript('ldd-vocab-race-script', 'ldd-vocab-race.js?v=20261219-solo-abandon1&panel-width=20261220-v2&setup-ui=20261220-v7&loto-shell=20261220-v1&loto-shell2=20261220-v1&race-shell=20261220-v4');
        ensureScript('ldd-vocab-shooter-script', 'ldd-vocab-shooter.js?v=20261219-solo-abandon1');
        ensureScript('ldd-entertainment-script', 'ldd-entertainment.js?v=20261220-game-open-chrome3');
        },
        'kiem-tra': function () {
        ensureStylesheet('ldd-grade7-book-tests-style', 'ldd-grade7-book-tests.css?v=20261203-theme-contract1-dk1-flags1');
        ensureScript('ldd-grade7-book-tests-data', 'ldd-grade7-book-tests-data.js?v=20261124-mlh7-1');
        ensureScript('ldd-grade7-book-tests-unit2', 'ldd-grade7-book-tests-unit2.js?v=20261124-mlh7-1');
        ensureScript('ldd-grade7-book-tests-unit3', 'ldd-grade7-book-tests-unit3.js?v=20261124-mlh7-1');
        ensureScript('ldd-grade7-book-tests-unit4', 'ldd-grade7-book-tests-unit4.js?v=20261124-mlh7-1');
        ensureScript('ldd-grade7-book-tests-unit5', 'ldd-grade7-book-tests-unit5.js?v=20261124-mlh7-1');
        ensureScript('ldd-grade7-book-tests-unit6', 'ldd-grade7-book-tests-unit6.js?v=20261124-mlh7-1');
        ensureScript('ldd-grade7-book-tests-unit7', 'ldd-grade7-book-tests-unit7.js?v=20261124-mlh7-full1');
        ensureScript('ldd-grade7-book-tests-unit8', 'ldd-grade7-book-tests-unit8.js?v=20261124-mlh7-full1');
        ensureScript('ldd-grade7-book-tests-unit9', 'ldd-grade7-book-tests-unit9.js?v=20261124-mlh7-full1');
        ensureScript('ldd-grade7-book-tests-unit10', 'ldd-grade7-book-tests-unit10.js?v=20261124-mlh7-full1');
        ensureScript('ldd-grade7-book-tests-unit11', 'ldd-grade7-book-tests-unit11.js?v=20261124-mlh7-full1');
        ensureScript('ldd-grade7-book-tests-unit12', 'ldd-grade7-book-tests-unit12.js?v=20261124-mlh7-full1');
        ensureScript('ldd-grade7-book-tests-source-links', 'ldd-grade7-book-tests-source-links.js?v=20261124-mlh7-full1');
        ensureScript('ldd-grade7-book-tests', 'ldd-grade7-book-tests.js?v=20261212-test-doubleclick-guidance1');
        }
    };
    const lazyAssetDone = {};
    const lazyAssetPromise = {};
    let lazyScriptCollector = null;
    function loadLazyAssets(name) {
        if (!lazyAssetGroups[name]) return Promise.resolve();
        if (lazyAssetDone[name]) return lazyAssetPromise[name];
        lazyAssetDone[name] = true;
        const waits = [];
        if (name !== 'app') waits.push(loadLazyAssets('app'));
        const previous = lazyScriptCollector;
        lazyScriptCollector = waits;
        try { lazyAssetGroups[name](); } catch (error) { console.error('[LDD UI] lazy ' + name, error); }
        lazyScriptCollector = previous;
        lazyAssetPromise[name] = Promise.all(waits).then(function () {});
        return lazyAssetPromise[name];
    }
    window.LDDLazy = { load: loadLazyAssets };

    onReady(function () {
        document.body.classList.add('ldd-ui-v2');
        initPremiumMotion();

        // Keep the rest of the UI bootstrap isolated so motion still works
        // even if another enhancement module throws.
        const safeInit = function (fn) {
            try { fn(); } catch (error) { console.error('[LDD UI]', error); }
        };

        safeInit(ensureUpgradeAssets);
        safeInit(installLazyAssetLoading);
        safeInit(installTeacherCompactMode);
        safeInit(installParentNavigationState);
        safeInit(installRoadmapTabAutoScroll);
        safeInit(enhanceTestCenter);
        safeInit(installTestCenterNavigationGuard);
        safeInit(observeCustomTestRows);
        safeInit(enhanceLearningRoadmaps);
        safeInit(enhanceReadingLab);
        safeInit(initAboutMeModal);
        safeInit(linkifyLoginZaloNumber);
    });

    function ensureUpgradeAssets() {
        ensureStylesheet('ldd-live-sky-style', 'ldd-live-sky.css?v=20261221-visible-fallback2');
        ensureScript('ldd-live-sky-script', 'ldd-live-sky.js?v=20261221-visible-fallback1');
        const motionPilotOff = new URLSearchParams(window.location.search).get('ldd-motion') === 'off';
        if (document.body) {
            document.body.classList.toggle('ldd-motion-pilot', !motionPilotOff);
        }
        if (!motionPilotOff) {
            ensureStylesheet('ldd-motion-pilot-style', 'ldd-motion-pilot.css?v=20261215-shop-press-scale-off1');
            ensureScript('ldd-motion-runtime-script', 'ldd-motion-runtime.js?v=20261220-effects-preference1');
        }
        ensureStylesheet('ldd-roadmap-news-style', 'ldd-ui-roadmap-news.css?v=20261204-roadmap-theme-deep1-dk1&section=20261218-v1&mobile-roadmap-hero-description=hidden&mobile-roadmap-hero-spans=hidden');
        ensureStylesheet('ldd-vocab-grammar-style', 'ldd-ui-vocab-grammar.css?v=20261221-vocab-back-labels1-sticky2-cards1-stuck4&vocab-exit-label=20261222-v1&myvocab-header-divider=20261222-v1');
        ensureStylesheet('ldd-home-phonetics-style', 'ldd-ui-home-phonetics.css?v=20261215-today-shell-responsive1&section=20261218-v1&hero=20261218-v2&phonetics-hero-margin=20261222-v1&phonetics-tab-outer-padding=0&phonetics-tab-background=transparent&phonetics-tab-border=0');
        ensureStylesheet('ldd-mascot-oci-style', 'ldd-mascot-oci.css?v=20261213-mascot-compact-bottom8-dk1');
        ensureStylesheet('ldd-timers-style', 'ldd-ui-timers.css?v=20261215-leaderboard-row-frame1');
        ensureStylesheet('ldd-student-grade-style', 'ldd-student-grade.css?v=1-dk1');
        ensureStylesheet('ldd-quick-lookup-style', 'ldd-quick-lookup.css?v=20261219-input-responsive1');
        ensureStylesheet('ldd-entertainment-style', 'ldd-entertainment.css?v=20261204-thumbnail-art1-dk1&hero=20261218-v2&flags=1&game-panels=20261220-v2');
        ensureStylesheet('ldd-film-cloze-style', 'ldd-film-cloze.css?v=20261220-dialogue-no-focus1');
        ensureStylesheet('ldd-text-actions-style', 'ldd-text-actions.css?v=20261212-exam-visuals-guard5-dk1');
        ensureStylesheet('ldd-ctest-student-groups-style', 'ldd-ctest-student-groups.css?v=20261116-grouped1');

        ensureStylesheet('ldd-colorful-cards-style', 'ldd-colorful-cards.css?v=20261221-mobile-responsive-audit2');

        // Load first. Dynamic scripts are async by default, so ensureScript sets async=false
        // to preserve insertion order and let all helper modules benefit from the guard.
        ensureScript('ldd-egress-guard-script', 'ldd-egress-guard.js?v=20261213-daytick-events1');
    }


    function installLazyAssetLoading() {
        const authKey = 'sb-ywqbaksmmtvwbojcgsdd-auth-token';
        let hasSession = false;
        try { hasSession = !!window.localStorage.getItem(authKey); } catch (error) { hasSession = true; }
        const inside = document.getElementById('inside');
        const appVisible = function () {
            // scriptphonetics.js sets an explicit inline display:block on login.
            return !!inside && inside.style.display === 'block';
        };
        if (hasSession || !inside || appVisible()) loadLazyAssets('app');
        else {
            const appObserver = new MutationObserver(function () {
                if (appVisible()) { appObserver.disconnect(); loadLazyAssets('app'); }
            });
            appObserver.observe(inside, { attributes: true, attributeFilter: ['style', 'class'] });
        }
        [['giai-tri', 'tab-giai-tri'], ['kiem-tra', 'tab-kiem-tra']].forEach(function (pair) {
            const name = pair[0];
            const panel = document.getElementById(pair[1]);
            if (!panel) return;
            const check = function () { if (panel.classList.contains('active')) loadLazyAssets(name); };
            new MutationObserver(check).observe(panel, { attributes: true, attributeFilter: ['class'] });
            const warm = function (event) {
                const trigger = event.target && event.target.closest && event.target.closest('[data-main-target="' + pair[1] + '"]');
                if (trigger) loadLazyAssets(name);
            };
            document.addEventListener('pointerover', warm, { passive: true });
            document.addEventListener('pointerdown', warm, { passive: true, capture: true });
            document.addEventListener('focusin', warm, { passive: true });
            check();
        });
    }

    function ensureStylesheet(id, href) {
        if (document.getElementById(id)) return;
        const link = document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        link.href = withBuildRevision(href);
        document.head.appendChild(link);
    }

    function ensureScript(id, src) {
        const existing = document.getElementById(id);
        if (existing) return existing._lddLoaded || Promise.resolve();
        const script = document.createElement('script');
        script.id = id;
        script.async = false;
        script.src = withBuildRevision(src);
        script._lddLoaded = new Promise(function (resolve) {
            script.addEventListener('load', resolve, { once: true });
            script.addEventListener('error', resolve, { once: true });
        });
        if (lazyScriptCollector) lazyScriptCollector.push(script._lddLoaded);
        document.body.appendChild(script);
        return script._lddLoaded;
    }

    // Scroll only the horizontal tab rail. scrollIntoView can inadvertently
    // move the page vertically, especially when a learner is inside a test.
    function revealHorizontalTab(rail, item, smooth) {
        if (!rail || !item || !rail.contains(item) || rail.clientWidth <= 0 ||
            rail.scrollWidth <= rail.clientWidth + 1) return;
        const viewport = rail.getBoundingClientRect();
        const selected = item.getBoundingClientRect();
        const inset = 12;
        if (selected.left >= viewport.left + inset &&
            selected.right <= viewport.right - inset) return;
        const centerOffset = (selected.left + selected.right - viewport.left - viewport.right) / 2;
        const maxScroll = Math.max(0, rail.scrollWidth - rail.clientWidth);
        const target = Math.max(0, Math.min(maxScroll, rail.scrollLeft + centerOffset));
        if (Math.abs(target - rail.scrollLeft) < 1) return;
        const reducedMotion = window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        rail.scrollTo({
            left: target,
            behavior: smooth && !reducedMotion ? 'smooth' : 'auto'
        });
    }

    function installRoadmapTabAutoScroll() {
        // Includes Mất gốc, Đi làm, IELTS, THCS/THPT class selection and
        // their five-page curriculum switchers.
        const rails = Array.from(document.querySelectorAll('.roadmap-switcher-tabs'));
        if (!rails.length) return;
        let scheduled = false;
        let instant = false;

        function alignVisibleRails(smooth) {
            rails.forEach(function (rail) {
                if (rail.clientWidth <= 0) return; // hidden parent/grade
                const active = rail.querySelector(':scope > .active');
                if (active) revealHorizontalTab(rail, active, smooth);
            });
        }
        function schedule(snap) {
            if (snap === true) instant = true;
            if (scheduled) return;
            scheduled = true;
            requestAnimationFrame(function () {
                scheduled = false;
                const smooth = !instant;
                instant = false;
                alignVisibleRails(smooth);
            });
        }

        // Selection can change via tabs, previous/next arrows or pager dots.
        // Observe only tab selection attributes, never lesson/game content.
        const selections = new MutationObserver(function () { schedule(); });
        rails.forEach(function (rail) {
            selections.observe(rail, {
                subtree: true,
                attributes: true,
                attributeFilter: ['class']
            });
        });

        // A parent curriculum or a different grade may become visible
        // without changing its remembered inner selected tab.
        const mainTabs = new MutationObserver(function () { schedule(true); });
        document.querySelectorAll('.main-tab-content').forEach(function (panel) {
            mainTabs.observe(panel, { attributes: true, attributeFilter: ['class'] });
        });
        document.addEventListener('click', function (event) {
            if (event.target.closest('.roadmap-switcher-tabs, .roadmap-nav-btn, .roadmap-dot, .grade-tabs')) {
                schedule();
            }
        });
        window.addEventListener('resize', function () { schedule(true); }, { passive: true });
        window.addEventListener('popstate', function () { schedule(true); });

        // Initial alignment is immediate and never scrolls the document.
        alignVisibleRails(false);
    }

    function installParentNavigationState() {
        const nav = document.getElementById('header-tabs-nav');
        if (!nav || nav.dataset.lddParentState === '1') return;
        nav.dataset.lddParentState = '1';
        const parents = new Map();
        nav.querySelectorAll('.header-tab-dropdown').forEach(function (group) {
            const trigger = group.querySelector('.main-tab-dropdown-btn');
            const menu = group._dropdownMenuEl || group.querySelector('.header-tab-dropdown-menu');
            if (!trigger || !menu) return;
            menu.querySelectorAll('[data-main-target]').forEach(function (child) {
                parents.set(child.dataset.mainTarget, trigger);
            });
        });

        function revealSelected(item, smooth) {
            revealHorizontalTab(nav, item, smooth);
        }

        let queued = false;
        let forceReveal = false;
        let lastSelected = null;
        function sync() {
            queued = false;
            const panel = document.querySelector('.main-tab-content.active');
            const target = panel && panel.id;
            const parent = parents.get(target);
            let visibleItem = parent || null;
            nav.querySelectorAll('.main-tab-dropdown-btn, .main-tab-btn[data-main-target]').forEach(function (button) {
                const selected = button === parent || button.dataset.mainTarget === target;
                button.classList.toggle('active', selected);
                if (selected) button.setAttribute('aria-current', 'page');
                else button.removeAttribute('aria-current');
                // Menu items live in fixed dropdowns; scroll their parent trigger,
                // not the offscreen child (or the whole document).
                if (!visibleItem && selected && button.parentElement === nav) visibleItem = button;
            });
            const changed = target !== lastSelected;
            const shouldReveal = changed || forceReveal;
            forceReveal = false;
            if (visibleItem) lastSelected = target;
            if (shouldReveal && visibleItem) {
                const smooth = !forceInitialMotion;
                requestAnimationFrame(function () {
                    const active = document.querySelector('.main-tab-content.active');
                    if (active && active.id === target) revealSelected(visibleItem, smooth);
                });
            }
        }
        // First sync and viewport changes reposition instantly; tab switches
        // can animate unless the learner requests reduced motion.
        let forceInitialMotion = true;
        function schedule(reveal) {
            if (reveal === true) forceReveal = true;
            if (queued) return;
            queued = true;
            queueMicrotask(sync);
        }
        const observer = new MutationObserver(schedule);
        document.querySelectorAll('.main-tab-content').forEach(function (panel) {
            observer.observe(panel, { attributes: true, attributeFilter: ['class'] });
        });
        // Home tab is inserted by a later enhancement script.
        new MutationObserver(function () { schedule(true); }).observe(nav, { childList: true });
        // Reveal the parent as soon as its dropdown is opened, even before
        // a child tab is chosen. Instant alignment keeps the floating dropdown
        // anchored to the correct position on mobile and tablet.
        document.addEventListener('click', function (event) {
            const parentTrigger = event.target.closest('.main-tab-dropdown-btn');
            if (parentTrigger && nav.contains(parentTrigger)) {
                revealSelected(parentTrigger, false);
            }
            if (event.target.closest('[data-main-target], #ldd-tab-home')) schedule();
        }, true);
        window.addEventListener('popstate', function () { schedule(true); });
        if ('ResizeObserver' in window) {
            let previousWidth = nav.clientWidth;
            new ResizeObserver(function () {
                if (previousWidth !== nav.clientWidth) {
                    previousWidth = nav.clientWidth;
                    schedule(true);
                }
            }).observe(nav);
        } else {
            window.addEventListener('resize', function () { schedule(true); }, { passive: true });
        }
        sync();
        forceInitialMotion = false;
    }

    function initPremiumMotion() {
        if (document.body.dataset.lddMotion === 'ready') return;
        // Navigation is animated once by CSS. Do not watch every class/style
        // mutation: gameplay frames and nested views must not restart page motion.
        document.body.classList.remove('ldd-force-motion', 'ldd-booting');
        document.body.classList.add('ldd-motion-ready');
        document.body.dataset.lddMotion = 'ready';
    }

    function linkifyLoginZaloNumber() {
        const auth = document.getElementById('auth-container');
        if (!auth) return;

        const phone = '0988007529';
        const zaloUrl = 'https://zalo.me/0988007529';

        function linkify(root) {
            if (!root) return;

            const walker = document.createTreeWalker(
                root,
                NodeFilter.SHOW_TEXT,
                {
                    acceptNode: function (node) {
                        if (!node.nodeValue || !node.nodeValue.includes(phone)) {
                            return NodeFilter.FILTER_REJECT;
                        }
                        const parent = node.parentElement;
                        if (!parent || parent.closest('a, script, style, textarea, input')) {
                            return NodeFilter.FILTER_REJECT;
                        }
                        return NodeFilter.FILTER_ACCEPT;
                    }
                }
            );

            const nodes = [];
            while (walker.nextNode()) nodes.push(walker.currentNode);

            nodes.forEach(function (node) {
                const text = node.nodeValue;
                const parts = text.split(phone);
                if (parts.length < 2) return;

                const frag = document.createDocumentFragment();
                parts.forEach(function (part, index) {
                    if (part) frag.appendChild(document.createTextNode(part));
                    if (index < parts.length - 1) {
                        const link = document.createElement('a');
                        link.href = zaloUrl;
                        link.target = '_blank';
                        link.rel = 'noopener noreferrer';
                        link.className = 'login-zalo-inline-link';
                        link.textContent = phone;
                        link.setAttribute('aria-label', 'Liên hệ Zalo ' + phone);
                        frag.appendChild(link);
                    }
                });
                node.replaceWith(frag);
            });
        }

        linkify(auth);

        const observer = new MutationObserver(function (mutations) {
            mutations.forEach(function (mutation) {
                if (mutation.type === 'characterData') {
                    linkify(mutation.target.parentNode);
                    return;
                }
                mutation.addedNodes.forEach(function (node) {
                    if (node.nodeType === Node.TEXT_NODE) {
                        linkify(node.parentNode);
                    } else if (node.nodeType === Node.ELEMENT_NODE) {
                        linkify(node);
                    }
                });
            });
        });

        observer.observe(auth, {
            childList: true,
            subtree: true,
            characterData: true
        });
    }

    function initAboutMeModal() {
        const modal = document.getElementById('about-me-modal');
        const openBtn = document.getElementById('about-me-open-btn');
        const closeBtn = document.getElementById('about-me-close-btn');
        const homeBtn = document.getElementById('about-linkbio-home-btn');
        const galleryLightbox = document.getElementById('about-gallery-lightbox');
        const galleryImage = document.getElementById('about-gallery-lightbox-image');
        const galleryClose = document.getElementById('about-gallery-lightbox-close');
        const galleryPrev = document.getElementById('about-gallery-prev');
        const galleryNext = document.getElementById('about-gallery-next');
        const aboutPage = modal && modal.querySelector('.about-linkbio-page');
        // Make every content image in About Me zoomable; keep the website button logo
        // as a navigation control instead of turning it into an image-preview trigger.
        const galleryImages = Array.from(aboutPage ? aboutPage.querySelectorAll('img') : [])
            .filter(function (img) { return !img.closest('.about-linkbio-main-logo'); });
        const galleryItems = galleryImages.map(function (img, index) {
            img.dataset.aboutLightboxIndex = String(index);
            if (!img.closest('button, a')) {
                img.setAttribute('role', 'button');
                img.setAttribute('tabindex', '0');
                img.setAttribute('aria-label', 'Phóng to ' + (img.alt || 'ảnh giới thiệu'));
            }
            return { src: img.currentSrc || img.src, alt: img.alt || 'Ảnh giới thiệu' };
        }).filter(function (item) { return !!item.src; });
        let galleryIndex = 0;
        if (!modal || !openBtn || !closeBtn) return;

        // Keep the popup outside tab containers so it can open on every page and for guests.
        if (modal.parentElement !== document.body) document.body.appendChild(modal);
        if (galleryLightbox && galleryLightbox.parentElement !== document.body) {
            document.body.appendChild(galleryLightbox);
        }

        function openModal() {
            modal.classList.add('is-open');
            modal.setAttribute('aria-hidden', 'false');
            document.body.classList.add('about-me-open');
            closeBtn.focus();
        }
        function closeModal() {
            closeGallery();
            modal.classList.remove('is-open');
            modal.setAttribute('aria-hidden', 'true');
            document.body.classList.remove('about-me-open');
            openBtn.focus();
        }
        function closeGallery() {
            if (!galleryLightbox) return;
            galleryLightbox.classList.remove('is-open');
            galleryLightbox.setAttribute('aria-hidden', 'true');
            galleryLightbox.style.removeProperty('display');
            galleryLightbox.style.removeProperty('position');
            galleryLightbox.style.removeProperty('inset');
            galleryLightbox.style.removeProperty('z-index');
            if (galleryImage) {
                galleryImage.removeAttribute('src');
                galleryImage.alt = '';
            }
        }
        function renderGalleryImage() {
            if (!galleryItems.length || !galleryImage) return;
            const item = galleryItems[galleryIndex];
            galleryImage.src = item.src;
            galleryImage.alt = item.alt;
            if (galleryLightbox) galleryLightbox.scrollTop = 0;
        }
        function openGallery(index) {
            if (!galleryLightbox || !galleryItems.length) return;
            galleryIndex = Math.max(0, Math.min(galleryItems.length - 1, Number(index) || 0));
            renderGalleryImage();

            // Logout/reset code may previously have applied inline display:none.
            // Remove that override before relying on the .is-open CSS state.
            galleryLightbox.style.setProperty('position', 'fixed', 'important');
            galleryLightbox.style.setProperty('inset', '0', 'important');
            galleryLightbox.style.setProperty('display', 'flex', 'important');
            galleryLightbox.style.setProperty('z-index', '2147483647', 'important');
            galleryLightbox.classList.add('is-open');
            galleryLightbox.setAttribute('aria-hidden', 'false');
            galleryLightbox.scrollTop = 0;
            if (galleryClose) galleryClose.focus();
        }

        openBtn.addEventListener('click', openModal);
        closeBtn.addEventListener('click', closeModal);
        modal.querySelectorAll('[data-about-close]').forEach(function (el) {
            el.addEventListener('click', closeModal);
        });
        if (aboutPage) {
            // Delegate from the About Me page so the cover, avatar and gallery
            // thumbnails all open the same full-screen image viewer.
            aboutPage.addEventListener('click', function (event) {
                const galleryButton = event.target.closest('.about-linkbio-gallery-button[data-about-gallery-index]');
                const image = event.target.closest('img[data-about-lightbox-index]');
                const trigger = galleryButton || image;
                if (!trigger || !aboutPage.contains(trigger)) return;

                const targetImage = trigger.matches('img')
                    ? trigger
                    : trigger.querySelector('img[data-about-lightbox-index]');
                if (!targetImage) return;

                event.preventDefault();
                openGallery(parseInt(targetImage.dataset.aboutLightboxIndex || '0', 10));
            });

            aboutPage.addEventListener('keydown', function (event) {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                const image = event.target.closest('img[data-about-lightbox-index]');
                if (!image || image.closest('button, a')) return;
                event.preventDefault();
                openGallery(parseInt(image.dataset.aboutLightboxIndex || '0', 10));
            });
        }
        if (galleryClose) galleryClose.addEventListener('click', closeGallery);
        if (galleryLightbox) {
            galleryLightbox.querySelectorAll('[data-gallery-close]').forEach(function (el) {
                el.addEventListener('click', closeGallery);
            });
        }
        if (galleryPrev) galleryPrev.addEventListener('click', function () {
            if (!galleryItems.length) return;
            galleryIndex = (galleryIndex - 1 + galleryItems.length) % galleryItems.length;
            renderGalleryImage();
        });
        if (galleryNext) galleryNext.addEventListener('click', function () {
            if (!galleryItems.length) return;
            galleryIndex = (galleryIndex + 1) % galleryItems.length;
            renderGalleryImage();
        });
        if (homeBtn) homeBtn.addEventListener('click', function () {
            closeModal();
            if (window.LDDNavigation && typeof window.LDDNavigation.goToTab === 'function') {
                window.LDDNavigation.goToTab('tab-trang-chu');
            } else {
                const tab = document.querySelector('.main-tab-btn[data-main-target="tab-trang-chu"]');
                if (tab) tab.click();
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });

        // Explicit share links may still open the popup; normal page load keeps it hidden.
        if (new URLSearchParams(window.location.search).get('about-me') === '1') openModal();

        document.addEventListener('keydown', function (event) {
            if (galleryLightbox && galleryLightbox.classList.contains('is-open')) {
                if (event.key === 'Escape') { closeGallery(); return; }
                if (event.key === 'ArrowLeft' && galleryItems.length) {
                    galleryIndex = (galleryIndex - 1 + galleryItems.length) % galleryItems.length;
                    renderGalleryImage(); return;
                }
                if (event.key === 'ArrowRight' && galleryItems.length) {
                    galleryIndex = (galleryIndex + 1) % galleryItems.length;
                    renderGalleryImage(); return;
                }
            }
            if (event.key === 'Escape' && modal.classList.contains('is-open')) closeModal();
        });
    }

    function enhanceTestCenter() {
        const tab = document.getElementById('tab-kiem-tra');
        const grid = document.getElementById('kiemtra-folder-grid');
        if (!tab || !grid) return;
        enhanceFolderCards(grid);
    }

    const TEST_CENTER_VIEW_IDS = [
        'vocab-own-test-panel',
        'ldd-school-exams-panel',
        'ctest-panel',
        'ielts-sample-panel',
        'ilt-panel',
        'irt-panel'
    ];

    const TEST_CENTER_ROOT_CARDS = new Set([
        'vocab-test-folder',
        'ldd-school-exams-folder',
        'ielts-sample-folder-card',
        'ctest-folder-card'
    ]);

    function resetTestCenterViews(options) {
        options = options || {};
        const grid = document.getElementById('kiemtra-folder-grid');

        TEST_CENTER_VIEW_IDS.forEach(function (id) {
            const panel = document.getElementById(id);
            if (panel) panel.style.display = 'none';
        });

        // Modal "sẵn sàng" có thể nằm fixed bên ngoài flow của panel.
        ['ilt-ready-modal', 'irt-ready-modal'].forEach(function (id) {
            const modal = document.getElementById(id);
            if (modal) modal.style.display = 'none';
        });

        if (grid) grid.style.display = options.showGrid === false ? 'none' : '';
    }

    function installTestCenterNavigationGuard() {
        const tab = document.getElementById('tab-kiem-tra');
        const grid = document.getElementById('kiemtra-folder-grid');
        if (!tab || !grid || tab.dataset.lddTestNavGuard === '1') return;
        tab.dataset.lddTestNavGuard = '1';

        // Chỉ bắt các folder đã có module thật; các card placeholder lớp 6–12/chuyển cấp
        // chưa có handler thì không can thiệp để tránh bấm vào bị màn hình trắng.
        tab.addEventListener('click', function (event) {
            const card = event.target.closest('#kiemtra-folder-grid > .folder-card');
            if (!card || !TEST_CENTER_ROOT_CARDS.has(card.id)) return;
            resetTestCenterViews({ showGrid: false });
        }, true);

        window.LDDTestNavigation = Object.assign({}, window.LDDTestNavigation || {}, {
            resetToRoot: function () {
                resetTestCenterViews({ showGrid: true });
                return true;
            },
            openFolder: function (cardId) {
                if (!TEST_CENTER_ROOT_CARDS.has(cardId)) return false;
                const card = document.getElementById(cardId);
                if (!card || !grid.contains(card)) return false;
                resetTestCenterViews({ showGrid: true });
                card.click();
                return true;
            }
        });
    }

    function enhanceFolderCards(grid) {
        const configs = [
            { id: 'vocab-test-folder', icon: 'Aa', title: 'Từ vựng', subtitle: 'Ôn luyện và kiểm tra vốn từ', kind: 'vocab' },
            { index: 1, icon: '6–12', title: 'Đề thi lớp 6–12', subtitle: 'Bài luyện theo từng khối lớp', kind: 'school' },
            { index: 2, icon: 'TH', title: 'Chuyển cấp THCS/THPT', subtitle: 'Luyện đề theo mục tiêu chuyển cấp', kind: 'school' },
            { id: 'ielts-sample-folder-card', icon: 'IELTS', title: 'Đề minh họa IELTS', subtitle: 'Làm quen cấu trúc bài thi IELTS', kind: 'ielts' },
            { id: 'ctest-folder-card', icon: '✓', title: 'Bài kiểm tra riêng', subtitle: 'Bài giáo viên giao và kết quả', kind: 'private' }
        ];

        const cards = Array.from(grid.querySelectorAll(':scope > .folder-card'));
        configs.forEach(function (cfg) {
            const card = cfg.id ? document.getElementById(cfg.id) : cards[cfg.index];
            if (!card || card.dataset.lddEnhanced === '1') return;

            card.dataset.lddEnhanced = '1';
            card.dataset.lddKind = cfg.kind;

            Array.from(card.childNodes).forEach(function (node) {
                if (node.nodeType === Node.TEXT_NODE) node.remove();
            });

            const icon = document.createElement('span');
            icon.className = 'ldd-folder-card-icon';
            icon.setAttribute('aria-hidden', 'true');
            icon.textContent = cfg.icon;

            const copy = document.createElement('span');
            copy.className = 'ldd-folder-card-copy';

            const title = document.createElement('span');
            title.className = 'ldd-folder-card-title';
            title.textContent = cfg.title;


            copy.appendChild(title);
            if (cfg.subtitle) {
                const subtitle = document.createElement('span');
                subtitle.className = 'ldd-folder-card-subtitle';
                subtitle.textContent = cfg.subtitle;
                copy.appendChild(subtitle);
            }

            card.insertBefore(icon, card.firstChild);
            const firstBadge = Array.from(card.children).find(function (el) {
                return el.classList && el.classList.contains('tab-badge-count');
            });
            if (firstBadge) card.insertBefore(copy, firstBadge);
            else card.appendChild(copy);
        });
    }

    function observeCustomTestRows() {
        const container = document.getElementById('ctest-list-container');
        if (!container) return;

        const decorate = function () {
            container.querySelectorAll('.ctest-test-row').forEach(function (row) {
                let status = 'neutral';
                if (row.querySelector('.ctest-status-draft')) status = 'draft';
                if (row.querySelector('.ctest-status-in-progress')) status = 'progress';
                if (row.querySelector('.ctest-status-submitted')) status = 'submitted';

                const text = (row.textContent || '').toLowerCase();
                if (text.includes('đang giao bài')) status = 'published';
                row.dataset.lddStatus = status;
            });
        };

        new MutationObserver(decorate).observe(container, { childList: true, subtree: true });
        decorate();
    }

    function enhanceLearningRoadmaps() {
        const roadmaps = [
            { id: 'tab-mat-goc', title: 'Mất gốc', icon: '01', kicker: 'Lộ trình nền tảng', desc: 'Đi từng bước từ phiên âm, từ vựng và ngữ pháp để xây lại nền tiếng Anh thật chắc.', badge: 'Bắt đầu từ nền tảng' },
            { id: 'tab-thi-thcs', title: 'THCS', icon: '6–9', kicker: 'Lộ trình THCS', desc: 'Ôn theo khối lớp, bám chủ điểm trọng tâm và luyện lại kiến thức theo từng chặng.', badge: 'Theo chương trình THCS' },
            { id: 'tab-thi-thpt', title: 'THPT', icon: '10+', kicker: 'Lộ trình THPT', desc: 'Hệ thống kiến thức theo lớp và mục tiêu thi, ưu tiên phần cần dùng thật trong bài kiểm tra.', badge: 'Theo chương trình THPT' },
            { id: 'tab-di-lam', title: 'Tiếng Anh đi làm', icon: 'PRO', kicker: 'English for Work', desc: 'Tập trung nghe, nói, đọc và viết trong các tình huống công việc thực tế.', badge: 'Ứng dụng thực tế' },
            { id: 'tab-ielts', title: 'IELTS', icon: 'IELTS', kicker: 'IELTS Roadmap', desc: 'Chia mục tiêu thành từng chặng rõ ràng để biết mình đang học gì và vì sao cần học phần đó.', badge: 'Theo từng chặng' }
        ];

        roadmaps.forEach(function (cfg) {
            const tab = document.getElementById(cfg.id);
            if (!tab) return;
            tab.classList.add('ldd-roadmap-page', 'ldd-section-surface');
            if (tab.querySelector('.ldd-roadmap-hero')) return;

            // Preserve the original direct tab title; create a fallback heading
            // for legacy/lazy tab variants that do not provide a top-level H2.
            const title = Array.from(tab.children).find(function (el) { return el.tagName === 'H2'; }) ||
                document.createElement('h2');
            if (!title.parentNode) title.textContent = cfg.title;

            const hero = document.createElement('section');
            hero.className = 'ldd-roadmap-hero';

            const icon = document.createElement('div');
            icon.className = 'ldd-roadmap-hero-icon';
            icon.setAttribute('aria-hidden', 'true');
            icon.textContent = cfg.icon;

            const copy = document.createElement('div');
            copy.className = 'ldd-roadmap-hero-copy';

            const kicker = document.createElement('div');
            kicker.className = 'ldd-roadmap-kicker';
            kicker.textContent = cfg.kicker;

            const desc = document.createElement('p');
            desc.textContent = cfg.desc;

            copy.appendChild(kicker);
            copy.appendChild(title);
            copy.appendChild(desc);

            const badge = document.createElement('span');
            badge.className = 'ldd-roadmap-hero-badge';
            badge.innerHTML = '<span aria-hidden="true">◎</span>' + cfg.badge;

            hero.appendChild(icon);
            hero.appendChild(copy);
            hero.appendChild(badge);
            tab.insertBefore(hero, tab.firstChild);
        });

        // Some roadmap panels are created on demand after the UI loader runs.
        // Keep a short-lived observer only while one of the known tab roots is absent.
        if (roadmaps.some(function (cfg) { return !document.getElementById(cfg.id); })) {
            watchLearningRoadmapTabs(roadmaps);
        }
    }

    function watchLearningRoadmapTabs(roadmaps) {
        if (!document.body || document.body.dataset.lddRoadmapHeadingObserver === '1') return;
        document.body.dataset.lddRoadmapHeadingObserver = '1';

        const observer = new MutationObserver(function () {
            if (!roadmaps.every(function (cfg) { return !!document.getElementById(cfg.id); })) return;
            observer.disconnect();
            delete document.body.dataset.lddRoadmapHeadingObserver;
            enhanceLearningRoadmaps();
        });
        observer.observe(document.body, { childList: true, subtree: true });
    }

    function enhanceReadingLab() {
        const panel = document.getElementById('news-panel');
        if (panel) addNewsHero(panel);

        const grid = document.getElementById('news-cards-grid');
        if (panel && grid) installNewsSourceFilters(panel, grid);
        if (grid) {
            const decorate = function () { decorateNewsCards(grid); };
            new MutationObserver(decorate).observe(grid, { childList: true, subtree: true });
            decorate();
        }

        enhanceArticleMeta();
    }

    function installNewsSourceFilters(panel, grid) {
        if (!panel || !grid || panel.dataset.lddNewsSourceFilters === '1') return;
        panel.dataset.lddNewsSourceFilters = '1';

        const sourceOrder = {
            days: [
                'Days in Levels · How LEGO began',
                'Days in Levels · Why the Tower of Pisa leans',
                'Days in Levels · The Great Train Robbery',
                'Days in Levels · The first website goes public',
                "Days in Levels · Hiroshima's message of peace",
                'Days in Levels · The first Atlantic telegraph cable',
                'Days in Levels · A submarine beneath the North Pole',
                'Days in Levels · How World War I began',
                "Days in Levels · Concorde's final chapter",
                'Days in Levels · Machu Picchu reaches a wider world'
            ],
            news: [
                "News in Levels · Australia reviews its under-16 social media rule",
                'News in Levels · Narges Mohammadi and the call for rights',
                'News in Levels · A G20 report needs careful checking',
                'News in Levels · Salmon farming and the health of the sea',
                'News in Levels · A Danish TV prank starts a debate',
                "News in Levels · Taiwan's approach to recycling",
                'News in Levels · The rise of virtual shopping in Korea',
                'News in Levels · Europe debates tobacco and vape taxes',
                'News in Levels · A factory incident reported in Serbia',
                'News in Levels · An election story from eastern Germany'
            ]
        };

        const nav = document.createElement('div');
        nav.className = 'ldd-news-source-filters';
        nav.setAttribute('role', 'group');
        nav.setAttribute('aria-label', 'Lọc nguồn bài đọc');
        nav.innerHTML =
            '<button type="button" data-source="all" aria-pressed="true">Tất cả</button>' +
            '<button type="button" data-source="days" aria-pressed="false">Days in Levels</button>' +
            '<button type="button" data-source="news" aria-pressed="false">News in Levels</button>';
        grid.parentNode.insertBefore(nav, grid);

        const style = document.createElement('style');
        style.id = 'ldd-news-source-filters-style';
        style.textContent =
            '.ldd-news-source-filters{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}' +
            '.ldd-news-source-filters button{appearance:none;border:1px solid var(--border);border-radius:999px;padding:8px 14px;background:var(--surface);color:var(--text);font:inherit;font-size:.8rem;font-weight:700;cursor:pointer;transition:background .16s,border-color .16s,transform .16s}' +
            '.ldd-news-source-filters button[aria-pressed="true"]{background:var(--primary-light);border-color:var(--primary);color:var(--text)}' +
            '.ldd-news-source-filters button:focus-visible{outline:2px solid var(--primary);outline-offset:2px}' +
            '@media(max-width:560px){.ldd-news-source-filters{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.ldd-news-source-filters button{padding:8px 6px;font-size:.7rem;white-space:normal}}';
        document.head.appendChild(style);

        let sorting = false;

        function details(card) {
            const title = card.querySelector('.news-card-title');
            const label = String(title ? title.textContent : '');
            const source = label.startsWith('Days in Levels ·') ? 'days' :
                label.startsWith('News in Levels ·') ? 'news' : 'other';
            return { label: label, source: source };
        }

        function applyFilter(source) {
            nav.dataset.activeSource = source;
            nav.querySelectorAll('button[data-source]').forEach(function (button) {
                button.setAttribute('aria-pressed', button.dataset.source === source ? 'true' : 'false');
            });

            const cards = Array.from(grid.querySelectorAll('.news-card'));
            cards.forEach(function (card) {
                card.hidden = source !== 'all' && details(card).source !== source;
            });

            if (source === 'all') return;
            const rank = new Map(sourceOrder[source].map(function (title, index) {
                return [title, index];
            }));
            const filtered = cards.filter(function (card) { return details(card).source === source; });
            const sorted = filtered.slice().sort(function (a, b) {
                const aRank = rank.has(details(a).label) ? rank.get(details(a).label) : 999;
                const bRank = rank.has(details(b).label) ? rank.get(details(b).label) : 999;
                return aRank - bRank;
            });
            if (filtered.some(function (card, index) { return card !== sorted[index]; })) {
                sorting = true;
                sorted.forEach(function (card) { grid.appendChild(card); });
                sorting = false;
            }
        }

        nav.addEventListener('click', function (event) {
            const button = event.target.closest('button[data-source]');
            if (!button) return;
            applyFilter(button.dataset.source);
        });

        const observer = new MutationObserver(function () {
            if (!sorting) applyFilter(nav.dataset.activeSource || 'all');
        });
        observer.observe(grid, { childList: true, subtree: true });
        applyFilter('all');
    }

    function addNewsHero(panel) {
        if (panel.querySelector('.ldd-news-hero')) return;
        const header = panel.querySelector('.grammar-panel-header');
        if (!header) return;

        const hero = document.createElement('section');
        hero.className = 'ldd-news-hero';
        hero.innerHTML =
            '<div class="ldd-news-hero-icon" aria-hidden="true">📰</div>' +
            '<div class="ldd-news-hero-copy">' +
                '<h4>Đọc báo để học tiếng Anh</h4>' +
                '<div class="ldd-news-hero-chips">' +
                    '<span class="ldd-news-hero-chip">Đọc hiểu</span>' +
                    '<span class="ldd-news-hero-chip">Từ vựng</span>' +
                    '<span class="ldd-news-hero-chip">Luyện dịch</span>' +
                '</div>' +
            '</div>';

        header.insertAdjacentElement('afterend', hero);
    }

    function decorateNewsCards(grid) {
        grid.querySelectorAll('.news-card').forEach(function (card) {
            if (card.dataset.lddNewsEnhanced === '1') return;
            card.dataset.lddNewsEnhanced = '1';

            const cta = document.createElement('span');
            cta.className = 'ldd-news-card-cta';
            cta.innerHTML = '<span>Đọc & luyện bài</span><span class="ldd-news-card-cta-arrow" aria-hidden="true">→</span>';
            card.appendChild(cta);
        });
    }


    function renderNewsNonTranslateMeta(text) {
        if (!text) return;

        // Keep editorial source references in the stored article record but
        // omit the trailing external "Source(s)" line from the learner reading UI.
        text.querySelectorAll('p').forEach(function (paragraph) {
            const label = (paragraph.textContent || '').trim();
            if (/^sources?\s*:/i.test(label) && paragraph.querySelector('a[href]')) {
                paragraph.remove();
            }
        });

        // Keep image credit on the image itself, without a separate caption or icon.
        const articleImage = document.querySelector('#news-article-panel .news-article-img');
        const retainImageCredit = function (credit, source) {
            if (!articleImage) return;
            articleImage.title = [credit, source].filter(Boolean).join(' — ');
        };
        text.querySelectorAll('p > small').forEach(function (small) {
            const paragraph = small.parentElement;
            const credit = small.querySelector('a[href*="commons.wikimedia.org/wiki/File:"]');
            if (!paragraph || !credit || !/^Ảnh\s/i.test(small.textContent.trim())) return;
            const links = Array.from(small.querySelectorAll('a[href]')).map(function (link) { return link.href; });
            retainImageCredit(small.textContent.trim(), links.join(' · '));
            paragraph.remove();
        });
        text.querySelectorAll('details.ldd-news-image-attribution').forEach(function (details) {
            retainImageCredit(details.textContent.replace('ⓘ', '').trim(),
                Array.from(details.querySelectorAll('a[href]')).map(function (link) { return link.href; }).join(' · '));
            details.remove();
        });

        const anchor = text.querySelector('.ldd-news-meta-anchor[data-meta]');
        let box = document.getElementById('ldd-news-nontranslate-meta');

        if (!anchor) {
            if (box) box.remove();
            return;
        }

        const packed = String(anchor.getAttribute('data-meta') || '');
        if (!packed) {
            if (box) box.remove();
            return;
        }

        let meta = null;
        try {
            meta = JSON.parse(decodeURIComponent(packed));
        } catch (err) {
            console.warn('[LDD news meta] Không đọc được metadata ngoài phần dịch.', err);
            if (box) box.remove();
            return;
        }

        if (!box) {
            box = document.createElement('div');
            box.id = 'ldd-news-nontranslate-meta';
            box.className = 'ldd-news-nontranslate-meta';
            text.insertAdjacentElement('afterend', box);
        }

        if (box.dataset.metaSignature === packed) return;
        box.dataset.metaSignature = packed;
        box.replaceChildren();

        const words = Array.isArray(meta.difficultWords) ? meta.difficultWords : [];
        if (words.length) {
            const wordsLine = document.createElement('p');
            wordsLine.className = 'ldd-news-difficult-words';

            const label = document.createElement('strong');
            label.textContent = 'Difficult words: ';
            wordsLine.appendChild(label);

            words.forEach(function (item, index) {
                if (index) wordsLine.appendChild(document.createTextNode(', '));

                const word = document.createElement('strong');
                word.textContent = String((item && item.word) || '').trim();
                wordsLine.appendChild(word);

                const meaning = String((item && item.meaning) || '').trim();
                if (meaning) wordsLine.appendChild(document.createTextNode(' (' + meaning + ')'));
            });

            wordsLine.appendChild(document.createTextNode('.'));
            box.appendChild(wordsLine);
        }

        const imageCredit = String(meta.imageCredit || '').trim();
        if (imageCredit) retainImageCredit(imageCredit, String(meta.imageUrl || '').trim());

    }

    function enhanceArticleMeta() {
        const panel = document.getElementById('news-article-panel');
        const text = document.getElementById('news-article-text');
        if (!panel || !text) return;

        let meta = panel.querySelector('.ldd-reading-meta');
        if (!meta) {
            meta = document.createElement('div');
            meta.className = 'ldd-reading-meta';
            meta.innerHTML =
                '<span class="ldd-reading-meta-chip" data-reading-time>⏱ 1 phút đọc</span>' +
                '<span class="ldd-reading-meta-chip">🔎 Chạm từ để tra nghĩa</span>' +
                '<span class="ldd-reading-meta-chip">✍️ Luyện dịch bên dưới</span>';

            const header = panel.querySelector('.grammar-panel-header');
            if (header) header.insertAdjacentElement('afterend', meta);
            else panel.insertBefore(meta, panel.firstChild);
        }

        const update = function () {
            renderNewsNonTranslateMeta(text);
            const raw = (text.textContent || '').trim();
            const words = raw ? raw.split(/\s+/).filter(Boolean).length : 0;
            const minutes = Math.max(1, Math.ceil(words / 180));
            const timeChip = meta.querySelector('[data-reading-time]');
            if (timeChip) timeChip.textContent = '⏱ ' + minutes + ' phút đọc';
            meta.classList.toggle('is-visible', words > 0);
        };

        new MutationObserver(update).observe(text, { childList: true, characterData: true, subtree: true });
        update();
    }
})();

