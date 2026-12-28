/* =============================================================
   LDD ENGLISH — UI UPGRADE v5.11
   Non-destructive DOM enhancement + low-egress bootstrap.
   Load AFTER scriptphonetics.js.
   ============================================================= */
(function () {
    'use strict';

    // Shared 24-unit line icons. Markup comes only from this local dictionary.
    const iconPaths = Object.freeze({
        book: 'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14',
        grammar: 'M4 5h16M4 10h10M4 15h6M4 20h5m5-3 2.5 2.5L22 13',
        game: 'M7 6h10c2.3 0 3.3 1.7 3.8 4l1.1 6.2c.5 3-2.4 4-4.2 2.2L15 16H9l-2.7 2.4c-1.8 1.8-4.7.8-4.2-2.2L3.2 10C3.7 7.7 4.7 6 7 6ZM6 11h4m-2-2v4m7-1h.1m2.4-2h.1',
        tests: 'M9 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-3M9 3h6v4H9Zm0 11 2 2 4-5',
        vocabtest: 'M5 18V5a2 2 0 0 1 2-2h12v14H7a2 2 0 0 0 0 4h12m-1-4v4M9 10l2 2 4-5',
        'vocab-poor': 'M3 11a9 9 0 1 1 2.5 7M3 5v6h6m0 2 2 2 4-5',
        'vocab-unpronounced': 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0V6Zm-4 5a7 7 0 0 0 14 0m-7 7v3m-3 0h6',
        ipa: 'M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4',
        news: 'M5 20h14a2 2 0 0 0 2-2V4H7v14a2 2 0 0 1-4 0V9h4m4-1h6m-6 4h6m-6 4h3',
        conj: 'M10 6 12 4a5.6 5.6 0 0 1 8 8l-2 2M6 10l-2 2a5.6 5.6 0 0 0 8 8l2-2M8 16l8-8',
        podcast: 'M3 15v-3a9 9 0 0 1 18 0v3M3 14a2 2 0 0 1 2-2h2v8H5a2 2 0 0 1-2-2Zm18 0a2 2 0 0 0-2-2h-2v8h2a2 2 0 0 0 2-2Z',
        mine: 'M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4Z',
        topics: 'M8 3h13v14H8zM3 7v14h13m-5-14h7m-7 4h4',
        school: 'M2 9l10-5 10 5-10 5L2 9Zm4 3v5q6 5 12 0v-5m4-3v7',
        flag: 'M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0',
        globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-18 0h18m-9-9q-8 9 0 18 8-9 0-18',
        reset: 'M3 4v6h6M3 10a9 9 0 1 1 1 8M12 7v5l3 2',
        headphones: 'M3 15v-3a9 9 0 0 1 18 0v3M3 14a2 2 0 0 1 2-2h2v8H5a2 2 0 0 1-2-2Zm18 0a2 2 0 0 0-2-2h-2v8h2a2 2 0 0 0 2-2Z',
        microphone: 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0V6Zm-4 5a7 7 0 0 0 14 0m-7 7v3m-3 0h6',
        pen: 'M3 21l1-5L17 3q1-1 2 0l2 2q1 1 0 2L8 20Zm11-15 4 4',
        compass: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-5-4-2 6-6 2 2-6Z',
        play: 'M8 5l11 7-11 7Z',
        check: 'M5 12l4 4L19 6',
        close: 'M6 6l12 12M18 6 6 18',
        unlock: 'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 7.5-2m-3.5 9v3',
        palette: 'M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1.4-3.4 1.8 1.8 0 0 1 1.3-3.1H18c2 0 3-2 3-4a9 9 0 0 0-9-7.5ZM7.5 11h.1m3-4h.1m4 0h.1m3 4h.1',
        lock: 'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
        clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-5v5l3 2',
        trophy: 'M7 3h10v7a5 5 0 1 1-10 0V3Zm0 2H3v2q0 4 4 4m10-6h4v2q0 4-4 4m-5 4v6m-4 0h8',
        video: 'M3 5h18v14H3Zm7 4 5 3-5 3Z',
        write: 'M3 21l1-5L17 3q1-1 2 0l2 2q1 1 0 2L8 20Zm11-15 4 4',
        store: 'M5 8h14l2 13H3ZM9 10V6a3 3 0 0 1 6 0v4',
        'user-plus': 'M15 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 21v-2a8 6 0 0 1 16 0v2m1-15v6m-3-3h6',
        users: 'M15 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 21v-2a8 6 0 0 1 16 0v2m-1-18a4 4 0 0 1 0 8m2 3q2 1 2 5v2',
        chart: 'M3 3v18h18M7 17v-5m5 5V8m5 9V5',
        bell: 'M5 17h14l-2-4V9a5 5 0 0 0-10 0v4l-2 4Zm5 3a2 2 0 0 0 4 0M12 2v2',
        user: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM5 21v-1a7 6 0 0 1 14 0v1',
        search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Zm-2 5.5 5 5',
        calendar: 'M4 5h16v16H4ZM8 3v4m8-4v4M4 10h16m-12 5h3',
        home: 'M3 10l9-7 9 7v10h-6v-7H9v7H3Z',
        back: 'M20 12H4m7-7-7 7 7 7',
        forward: 'M4 12h16m-7-7 7 7-7 7',
        logout: 'M10 4H4v16h6m0-8h11m-5-5 5 5-5 5',
        sliders: 'M3 7h5m4 0h9M3 17h9m4 0h5M8 5h4v4H8Zm4 10h4v4h-4Z'
    });
    window.LDDIcon = function (name) {
        if (!Object.prototype.hasOwnProperty.call(iconPaths, name)) return '';
        return '<svg class="ldd-line-icon" aria-hidden="true" focusable="false" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + iconPaths[name] + '"/></svg>';
    };

    // Account tools can be inserted after the first icon hydration, depending
    // on authentication and script order. Observe only direct menu children;
    // do not watch status/notification text or touch any visibility state.
    function installAccountMenuIcons() {
        const menu = document.getElementById('account-menu');
        if (!menu) return;
        function hydrate(row) {
            if (row.nodeType !== 1 || !row.matches('.account-menu-item')) return;
            const slot = row.querySelector(':scope > .account-menu-icon[data-ldd-icon]');
            if (slot && !slot.firstElementChild) slot.innerHTML = window.LDDIcon(slot.dataset.lddIcon);
        }
        Array.from(menu.children).forEach(hydrate);
        const observer = new MutationObserver(function (records) {
            records.forEach(function (record) {
                record.addedNodes.forEach(hydrate);
            });
        });
        observer.observe(menu, { childList: true });
    }

    // Existing folder actions are bound to clicks on divs. Route keyboard
    // activation through the same handler, leaving embedded teacher buttons alone.
    window.LDDEnableFolderKeys = function (card) {
        if (!card.matches('div.folder-card') || card.hasAttribute('tabindex')) return;
        card.tabIndex = 0;
        if (!card.querySelector('button')) card.setAttribute('role', 'button');
        card.addEventListener('keydown', function (event) {
            if (event.defaultPrevented || event.target !== card || !['Enter', ' '].includes(event.key)) return;
            event.preventDefault();
            if (!event.repeat) card.click();
        });
    };

    // Only unstamped local URLs need the whole-build fallback. A stamped leaf
    // must keep its cache key when unrelated lessons or styles change.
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
        if (!LDD_ASSET_BUILD || /[?&]ldd-h=[a-f0-9]{10}(?:&|#|$)/.test(source) ||
            /^(?:[a-z]+:)?\/\//i.test(source)) return source;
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
        let teacherAssetsRequested = false;

        function hasTeacherSession() {
            const key = 'sb-' + projectRef + '-auth-token';
            // Supabase normally uses localStorage. Also inspect sessionStorage so
            // a valid teacher session is not missed when the auth client uses it.
            for (const storageName of ['localStorage', 'sessionStorage']) {
                try {
                    const storage = window[storageName];
                    const stored = JSON.parse(storage.getItem(key) || 'null');
                    const session = stored && stored.access_token ? stored :
                        stored && stored.currentSession && stored.currentSession.access_token ? stored.currentSession :
                        stored && stored.session && stored.session.access_token ? stored.session :
                        Array.isArray(stored) && stored[0] && stored[0].access_token ? stored[0] : null;
                    if (!session || !session.access_token) continue;

                    const payloadPart = session.access_token.split('.')[1]
                        .replace(/-/g, '+').replace(/_/g, '/');
                    const payload = JSON.parse(atob(payloadPart.padEnd(Math.ceil(payloadPart.length / 4) * 4, '=')));
                    const email = String((session.user && session.user.email) || payload.email || '').toLowerCase();
                    if (email === teacherEmail && payload.sub === teacherId) return true;
                } catch (_) {
                    // Try the next storage area; never block the remaining page.
                }
            }
            return false;
        }

        // The three teacher tools are shown as account-menu items. Each item forwards its
        // click to the original (hidden) button, which still owns the behaviour.
        function menuTool(id, selector, label, title, iconName) {
            const menu = document.getElementById('account-menu');
            const logout = document.getElementById('logout-btn');
            if (!menu || !logout || logout.parentNode !== menu) return;
            let item = menu.querySelector('[data-ldd-teacher-tool="' + id + '"]');
            const source = document.querySelector(selector);
            if (source) {
                // Original admin controls stay hidden on every account type.
                // Teachers use the authenticated account-menu proxy above; students never see the source controls.
                if (!source.hidden) source.hidden = true;
                if (source.getAttribute('aria-hidden') !== 'true') source.setAttribute('aria-hidden', 'true');
                if (source.getAttribute('tabindex') !== '-1') source.setAttribute('tabindex', '-1');
            }
            if (!source) {
                if (item && !item.hidden) item.hidden = true;
                return;
            }
            if (!item) {
                item = document.createElement('button');
                item.type = 'button';
                item.className = 'account-menu-item account-menu-item-teacher';
                item.setAttribute('data-ldd-teacher-tool', id);
                const icon = document.createElement('span');
                icon.className = 'account-menu-icon';
                icon.dataset.lddIcon = iconName;
                icon.setAttribute('aria-hidden', 'true');
                const text = document.createElement('span');
                text.className = 'account-menu-label';
                text.textContent = label;
                item.append(icon, text);
                item.addEventListener('click', function () {
                    if (!hasTeacherSession()) {
                        sync();
                        return;
                    }
                    const target = document.querySelector(selector);
                    menu.classList.remove('open');
                    if (target) target.click();
                });
                menu.insertBefore(item, logout);
            }
            const hidden = !document.body.classList.contains('ldd-teacher-compact-mode');
            if (item.hidden !== hidden) item.hidden = hidden;
            const text = item.querySelector(".account-menu-label");
            if (text && text.textContent !== label) text.textContent = label;
            if (item.title !== title) item.title = title;
        }

        function organizeTools() {
            const inside = document.getElementById('inside');
            if (!inside || inside.style.display !== 'block') {
                // A sign-out can hide the learning surface before the menu closes.
                document.querySelectorAll('#account-menu [data-ldd-teacher-tool]:not([hidden])')
                    .forEach(function (item) { item.hidden = true; });
                return;
            }
            menuTool('create-student-account', '#create-student-account-btn', 'Tạo tài khoản học viên', 'Tạo tài khoản học viên', 'user-plus');
            menuTool('bandwidth-manager', '#bandwidth-manager-btn', 'Hạn mức và băng thông', 'Xem hạn mức và băng thông', 'chart');
            menuTool('pronunciation-report', '.ldd-whisper-admin-launch', 'Báo cáo phát âm', 'Báo cáo phát âm của học viên', 'microphone');
        }

        function sync() {
            const activeTeacher = hasTeacherSession();
            // Teacher tools belong to the account menu, not to the learning panel.
            // Load them as soon as the authenticated teacher session is known;
            // do not couple their availability to #inside's inline display value.
            document.body.classList.toggle('ldd-teacher-compact-mode', activeTeacher);

            // The menu uses the existing account styles. Resolving a session
            // must not activate a separate layout that hides profile sections.
            if (activeTeacher && !teacherAssetsRequested) {
                teacherAssetsRequested = true;
                // These two tools are account-menu controls, not app features.
                // Load them directly so a slow or unresolved full app bundle cannot
                // keep device approval and student management out of the menu.
                const teacherMenuLoads = [
                    ensureScript(
                        'ldd-lazy-ldd-device-approval-admin-js-script',
                        'ldd-device-approval-admin.js?v=20261225-independent-menu-load1&ldd-h=f96c8f871b'
                    ),
                    ensureScript(
                        'ldd-lazy-ldd-teacher-accounts-js-script',
                        'ldd-teacher-accounts.js?v=20261225-independent-menu-load1&ldd-h=55bfbb0928'
                    )
                ];
                Promise.all(teacherMenuLoads).then(function (results) {
                    if (results.some(function (loaded) { return loaded === false; })) {
                        console.error('[LDD UI] Could not load one or more teacher account menu tools.');
                    }
                });
            } else if (!activeTeacher) {
                teacherAssetsRequested = false;
            }
            organizeTools();
        }

        // The menu and the three launchers are direct body children. A single
        // delivery also covers a menu rebuild or a change of the login surface.
        const control = '#account-menu, #inside, #create-student-account-btn, #bandwidth-manager-btn, .ldd-whisper-admin-launch';
        let watchedMenu, watchedInside;
        function isControl(node) {
            return node.nodeType === 1 && node.matches(control);
        }
        const observer = new MutationObserver(function (records) {
            const changed = records.some(function (record) {
                return record.target !== document.body ||
                    Array.from(record.addedNodes).some(isControl) ||
                    Array.from(record.removedNodes).some(isControl);
            });
            if (!changed) return;
            watchControls();
            sync();
        });
        function watchControls() {
            const menu = document.getElementById('account-menu');
            const inside = document.getElementById('inside');
            if (menu === watchedMenu && inside === watchedInside) return;
            observer.disconnect();
            watchedMenu = menu;
            watchedInside = inside;
            observer.observe(document.body, { childList: true });
            if (menu) observer.observe(menu, { childList: true });
            if (inside) observer.observe(inside, { attributes: true, attributeFilter: ['style'] });
        }
        watchControls();
        sync();
        window.addEventListener('storage', sync);
        document.addEventListener('visibilitychange', sync);
        window.setInterval(sync, 2000);
    }

    // Heavy feature bundles load only when their tab is opened (or about to be),
    // not on the login page. Order inside a group is preserved by ensureScript.
    const lazyAssetGroups = {
        "app": function () {
            ensureScript('ldd-vocab-dedup-script', 'ldd-vocab-dedup.js?v=20261222-hide-unenriched-film-words2&ldd-h=32be2f5196');
            ensureScript('ldd-pronunciation-fix-script', 'ldd-pronunciation-fix.js?v=20261104-flash-mic4&ldd-h=950efff9bb');
            ensureScript('ldd-home-phonetics-script', 'ldd-ui-home-phonetics.js?v=20261220-study-week-restore1&home-data=20261226-v2&oci-rev=20261227-oci-mood4&ldd-h=96201d229c');
            ensureScript('ldd-student-presence-script', 'ldd-student-site-presence.js?v=20261124-score-audit1&ldd-h=fa7a1a9be8');
            // Load the shared activities and their data only after authentication.
            // Keep them ahead of the first app modules that read their globals.
            ensureScript('ldd-lazy-topics-data-script', 'topics-data.js?ldd-h=f75a1d1f12');
            ensureScript('ldd-lazy-grade6-data-script', 'grade6-data.js?v=20260920-localimg2&ldd-h=f95b6ef073');
            ensureScript('ldd-vocabulary-activities-script', 'ldd-vocabulary-activities.js?v=1&ldd-h=735a7d5f83');
            ensureScript('ldd-fast-progress-script', 'ldd-fast-progress.js?v=20261215-noloop1&ldd-h=be519b9056');
            ensureScript('ldd-quick-lookup-script', 'ldd-quick-lookup.js?v=20261219-input-responsive1&ldd-h=b78095957a');
            ensureScript("ldd-lazy-ldd-cdn-media-js-script", "ldd-cdn-media.js?v=20261206-b2-cdn1&ldd-h=cb25173d2b");
            ensureStylesheet("ldd-lazy-ldd-selective-vfx-css-style", "ldd-selective-vfx.css?v=20261129-2&ldd-h=a346e3dd9f");
            ensureStylesheet("ldd-lazy-ldd-web-skins-css-style", "ldd-web-skins.css?v=20261226-readable-dark2&ldd-h=66231aba11");
            ensureStylesheet("ldd-lazy-ldd-shop-css-style", "ldd-shop.css?v=20261221-live-sky-background-guard1&header-tabs=solid1&nameplate-transparent4&ldd-h=54264d2d53");
            ensureStylesheet("ldd-lazy-ldd-home-blue-preview-css-style", "ldd-home-blue-preview.css?v=20261221-mobile-responsive-audit1&ldd-h=dd863338d4");
            ensureScript("ldd-lazy-ldd-account-name-fit-js-script", "ldd-account-name-fit.js?v=20261219-character-limit2&ldd-h=9e12ee7d89");
            ensureStylesheet("ldd-today-style", "ldd-ui-today.css?v=20261220-study-week-restore1&oci-rev=20261227-oci-actions3&ldd-h=b4d3c05199");
            ensureScript("ldd-lazy-ldd-dictionary-speed-js-script", "ldd-dictionary-speed.js?v=20261101-1&ldd-h=72998ac2a8");
            ensureScript("ldd-lazy-ldd-leaderboard-identity-sync-js-script", "ldd-leaderboard-identity-sync.js?v=20261214-rank-profile-sync2&ldd-h=c90a518815");
            ensureScript("ldd-lazy-ldd-account-ui-guard-js-script", "ldd-account-ui-guard.js?v=20261203-profile-modal-toplayer2&ldd-h=6f17570945");
            ensureStylesheet("ldd-lazy-ldd-whisper-annotations-css-style", "ldd-whisper-annotations.css?v=20261128-2-dk1&ldd-h=f9598b76d7");
            ensureStylesheet("ldd-text-actions-style", "ldd-text-actions.css?v=20261212-exam-visuals-guard5-dk1&ldd-h=15e188c497");
            ensureScript("ldd-test-annotations-script", "ldd-test-annotations.js?v=20261224-exam-annotations-lookup-only1&ldd-h=67c68e7cb3");
            ensureScript("ldd-text-actions-script", "ldd-text-actions.js?v=20261224-exam-selection-lookup-only1&ldd-h=90c1d0c64d");
            ensureScript("ldd-style-flags-script", "ldd-style-flags.js?v=20261220-game-layer3&ldd-h=d4b31ab826");
            ensureScript("ldd-student-grade-script", "ldd-student-grade.js?v=20261124-zalo-teacher-1&ldd-h=859b2468ff");
            ensureScript("ldd-live-sky-script", "ldd-live-sky.js?v=20261221-visible-fallback1&ldd-h=c33506f6db");
            ensureScript("ldd-mascot-oci-script", "ldd-mascot-oci.js?v=20261213-mascot-compact-bottom8&oci-rev=20261227-oci-actions3&ldd-h=e5812ecf75");
            ensureScript("ldd-companions-script", "ldd-companions.js?v=20261226-soft-vector2&oci-rev=20261227-oci-direct2&ldd-h=df2b7e9cef");
            ensureScript("ldd-reward-shop-script", "ldd-shop.js?v=20261220-effects-equipment-toggle3&auth-theme-ready=20261224-v2&ldd-h=c8ec23b797");
            ensureScript("ldd-lazy-ldd-zalo-self-link-js-script", "ldd-zalo-self-link.js?v=20261128-no-student-stop1-dk1&ldd-h=e2fa0fc69d");
            ensureScript("ldd-lazy-ldd-selective-vfx-js-script", "ldd-selective-vfx.js?v=20261129-2&ldd-h=17f2ec7de8");
            ensureScript("ldd-lazy-ldd-home-blue-preview-js-script", "ldd-home-blue-preview.js?v=20261203-week-owl-rightstreak6&ldd-h=784094cbcb");
            ensureScript("ldd-lazy-ldd-logout-reset-js-script", "ldd-logout-reset.js?v=20261224-header-footer-sync1&ldd-h=90b54780c2");
            ensureStylesheet("ldd-skin-universal-css", "ldd-skin-universal.css?v=20261226-theme-system12&ldd-h=9827b8adf3");
            ensureStylesheet("ldd-theme-custom-css", "ldd-theme-custom.css?v=20261226-unified-appearance1&ldd-h=3f55431189");
            ensureScript("ldd-theme-custom-script", "ldd-theme-custom.js?v=20261226-unified-appearance1&ldd-h=2a670d5171");
            ensureStylesheet("ldd-lucian-ui-pilot-css", "ldd-lucian-ui-pilot.css?v=20261213-pilot1&ldd-h=e94c4e0a3f");
            ensureStylesheet("ldd-lucian-ui-system-css", "ldd-lucian-ui-system.css?v=20261224-kid-flash-search-wrapper-border1&ldd-h=9fd850eed5");
            ensureStylesheet("ldd-lucian-home-css", "ldd-lucian-home.css?v=1&ldd-h=97334effa1");
            ensureScript("ldd-lazy-ldd-lucian-home-js-script", "ldd-lucian-home.js?v=1&ldd-h=420e380c6f");
            ensureStylesheet("ldd-lazy-ldd-owl-friend-css-style", "ldd-owl-friend.css?v=20261226-vector1&ldd-h=ae6fd079a0");
            ensureScript("ldd-lazy-ldd-owl-friend-js-script", "ldd-owl-friend.js?v=20261226-vector1&oci-rev=20261227-oci-mood4&ldd-h=1d6c9cc002");
            ensureStylesheet("ldd-lucian-menu-css", "ldd-lucian-menu.css?v=20261218-pill-offset-parent1&ldd-h=6f99e1e7f8");
            ensureStylesheet("ldd-lazy-ldd-effects-control-css-style", "ldd-effects-control.css?v=20261220-account-effects4&ldd-h=6d90e09324");
            ensureScript("ldd-lazy-ldd-lucian-menu-js-script", "ldd-lucian-menu.js?v=20261218-pill-offset-parent1&ldd-h=18d3ec949f");
            ensureStylesheet("ldd-lazy-ldd-vocab-weekly-overlay-css-style", "ldd-vocab-weekly-overlay.css?v=20261220-topmost-layer1&ldd-h=f399c4c1b9");
            ensureStylesheet("ldd-live-sky-style", "ldd-live-sky.css?v=20261221-visible-fallback2&ldd-h=aeebec8f7a");
            ensureAppBaseAssets();
            keepLiveSkyStyleLast();
        },
        // Lightweight shells for the seven top-level learning areas. Data sets,
        // exam packs and game engines remain lazy until the learner opens that area.
        "parent-shells": function () {
            ensureStylesheet('ldd-vocab-grammar-style', 'ldd-ui-vocab-grammar.css?v=20261224-mobile-progress-badge-unify1&vocab-exit-label=20261222-v1&myvocab-header-divider=20261222-v1&ldd-h=7a2bbada86');
            ensureStylesheet('ldd-entertainment-style', 'ldd-entertainment.css?v=20261204-thumbnail-art1-dk1&hero=20261218-v2&flags=1&game-panels=20261220-v2&ldd-h=ea240839d5');
            ensureStylesheet('ldd-grade7-book-tests-style', 'ldd-grade7-book-tests.css?v=20261203-theme-contract1-dk1-flags1&ldd-h=62ec971e31');
            ensureStylesheet('ldd-roadmap-news-style', 'ldd-ui-roadmap-news.css?v=20261204-roadmap-theme-deep1-dk1&section=20261218-v1&mobile-roadmap-hero-description=hidden&mobile-roadmap-hero-spans=hidden&ldd-h=526f5c1b52');
            ensureStylesheet("ldd-lazy-ldd-thcs-writing-css-style", "ldd-thcs-writing.css?v=20261109-thpt1-dk1&ldd-h=150191216e");
            ensureStylesheet("ldd-lazy-ldd-skill-roadmap-css-style", "ldd-skill-roadmap.css?v=20261225-reading-passage-frame-justify1&placement-modal-top-layer=20261222-v1&ldd-h=ab04c6ebff");
        },
        "backgrounds": function () {
            ensureModuleScript('ldd-beautiful-backgrounds-module', 'https://esm.sh/beautiful-backgrounds@2.5.0');
        },
        "tu-vung": function () {
            loadConjunctionData();
            loadGradeData();
            ensureStylesheet('ldd-vocab-grammar-style', 'ldd-ui-vocab-grammar.css?v=20261224-mobile-progress-badge-unify1&vocab-exit-label=20261222-v1&myvocab-header-divider=20261222-v1&ldd-h=7a2bbada86');
            ensureScript('ldd-vocab-grammar-script', 'ldd-ui-vocab-grammar.js?v=20261221-mobile-responsive-audit1-cards1-stuck4&vocab-exit-label=20261222-v1&ldd-h=0ebee6ae91');
            ensureScript('ldd-thcs-vocab-reset-script', 'ldd-thcs-vocab-reset.js?v=11&ldd-h=a3b32faea1');
        },
        // Grammar content comes from Supabase folders and conjunction data; it never reads the
        // textbook grade files, so it no longer downloads them (Vocabulary still does).
        "ngu-phap": function () {
            loadConjunctionData();
            ensureStylesheet('ldd-vocab-grammar-style', 'ldd-ui-vocab-grammar.css?v=20261224-mobile-progress-badge-unify1&vocab-exit-label=20261222-v1&myvocab-header-divider=20261222-v1&ldd-h=7a2bbada86');
            ensureScript('ldd-vocab-grammar-script', 'ldd-ui-vocab-grammar.js?v=20261221-mobile-responsive-audit1-cards1-stuck4&vocab-exit-label=20261222-v1&ldd-h=0ebee6ae91');
            ensureScript('ldd-thcs-vocab-reset-script', 'ldd-thcs-vocab-reset.js?v=11&ldd-h=a3b32faea1');
        },
        "giai-tri": function () {
            ensureScript("ldd-game-exit-script", "ldd-game-exit.js?v=20261219-solo-abandon1&ldd-h=41322b68a0");
            ensureStylesheet('ldd-game-cross-platform-style', 'ldd-game-cross-platform.css?v=20261025&ldd-h=c903f890af');
            ensureScript("ldd-game-lifecycle-script", "ldd-game-lifecycle.js?v=20261201-auth-defer3-dk1-exit1&ldd-h=36364dd603");
            ensureScript('ldd-entertainment-data-script', 'ldd-entertainment-data.js?v=20261027-wimpy1&ldd-h=c7b66d278c');
            ensureScript('ldd-film-timing-script', 'ldd-film-timing.js?v=20261220-blank-cue-stop-queue1&ldd-h=0f8cbde625');
            ensureScript('ldd-film-normalize-script', 'ldd-film-normalize.js?v=20261220-whisper-boundary-guard1&ldd-h=54e8921613');
            ensureScript('ldd-film-cloze-script', 'ldd-film-cloze.js?v=20261226-playback-resume1&ldd-h=dbe8ce82e5');
            ensureStylesheet('ldd-entertainment-style', 'ldd-entertainment.css?v=20261204-thumbnail-art1-dk1&hero=20261218-v2&flags=1&game-panels=20261220-v2&ldd-h=ea240839d5');
            ensureStylesheet('ldd-film-cloze-style', 'ldd-film-cloze.css?v=20261220-dialogue-no-focus1&ldd-h=a412042180');
            ensureStylesheet('ldd-vocab-race-style', 'ldd-vocab-race.css?v=20261220-game-width-v2&ldd-h=3829ae5680');
            ensureStylesheet('ldd-vocab-shooter-style', 'ldd-vocab-shooter.css?v=20261115-solo1-dk1-end1-fit1&panel-width=20261220-v2&ldd-h=07b8dd1923');
            ensureStylesheet('ldd-game-grammar-style', 'ldd-game-grammar.css?v=20261114-grammar1-dk1&ldd-h=ab1732de89');
            ensureStylesheet('ldd-game-fit-style', 'ldd-game-fit.css?v=20261220-bgskin-cloud-shooter3-layer3&loto-shell=20261220-v1&game-back=20261220-v5&prep-parent-hide=20261220-v1&all-game-headers=20261220-v2&loto-parent-radius=20261222-v1&loto-header-border=20261222-v1&ldd-h=04c06ddff0');
            ensureStylesheet('ldd-word-cloud-style', 'ldd-word-cloud.css?v=20261219-exit-row-retry&panel-width=20261220-v2&ldd-h=7159410a25');
            ensureScript('ldd-game-grammar-script', 'ldd-game-grammar.js?v=20261115-cloud1&ldd-h=173696d665');
            ensureScript('ldd-word-cloud-bank-script', 'ldd-word-cloud-bank.js?v=20261115-five-choices1&ldd-h=8085103e7b');
            ensureScript('ldd-word-cloud-game-script', 'ldd-word-cloud-game.js?v=20261220-back-label2&ldd-h=ee59fff00d');
            ensureScript('ldd-vocab-race-script', 'ldd-vocab-race.js?v=20261219-solo-abandon1&panel-width=20261220-v2&setup-ui=20261220-v7&loto-shell=20261220-v1&loto-shell2=20261220-v1&race-shell=20261220-v4&ldd-h=c2944d5b65');
            ensureScript('ldd-vocab-shooter-script', 'ldd-vocab-shooter.js?v=20261219-solo-abandon1&ldd-h=98e829414e');
            ensureScript('ldd-entertainment-script', 'ldd-entertainment.js?v=20261220-game-open-chrome3&ldd-h=de4a6fbac0');
        },
        "kiem-tra": function () {
            ensureStylesheet('ldd-grade7-book-tests-style', 'ldd-grade7-book-tests.css?v=20261203-theme-contract1-dk1-flags1&ldd-h=62ec971e31');
            ensureStylesheet("ldd-lazy-ldd-exam-navigation-css-style", "ldd-exam-navigation.css?v=20261226-exam-clear2&ldd-h=29f49f94a4");
            ensureStylesheet("ldd-lazy-ldd-exam-matching-css-style", "ldd-exam-matching.css?v=20261211-exam-shared-ui2&ldd-h=f4ecfc2476");
            ensureScript("ldd-lazy-ldd-exam-navigation-js-script", "ldd-exam-navigation.js?v=20261225-nav-bottom-offset1&ldd-h=834d99cf0f");
            ensureStylesheet("ldd-lazy-ldd-test-skills-css-style", "ldd-test-skills.css?v=1-dk1&ldd-h=0eddac9fae");
            ensureScript("ldd-lazy-ldd-test-skills-js-script", "ldd-test-skills.js?v=1&ldd-h=a8069e3a2c");
            ensureScript("ldd-lazy-ldd-exam-matching-js-script", "ldd-exam-matching.js?v=20261211-exam-shared-ui2&ldd-h=7b670087df");
            ensureScript("ldd-lazy-ldd-custom-test-video-limit-js-script", "ldd-custom-test-video-limit.js?v=20261116-hv3-look1-u8-2plays&ldd-h=5ea08285d2");
            ensureScript("ldd-exam-word-lookup-script", "ldd-exam-word-lookup.js?v=20261212-exam-visuals-guard5-dk1&ldd-h=640d638141");
            ensureStylesheet('ldd-ctest-student-groups-style', 'ldd-ctest-student-groups.css?v=20261116-grouped1&ldd-h=854f992205');
            ensureScript('ldd-grade7-book-tests-data', 'ldd-grade7-book-tests-data.js?v=20261124-mlh7-1&ldd-h=bb68ffcc39');
            ensureScript('ldd-grade7-book-tests-unit2', 'ldd-grade7-book-tests-unit2.js?v=20261124-mlh7-1&ldd-h=507f0b3d08');
            ensureScript('ldd-grade7-book-tests-unit3', 'ldd-grade7-book-tests-unit3.js?v=20261124-mlh7-1&ldd-h=67ccc381e0');
            ensureScript('ldd-grade7-book-tests-unit4', 'ldd-grade7-book-tests-unit4.js?v=20261124-mlh7-1&ldd-h=7ebbc116cb');
            ensureScript('ldd-grade7-book-tests-unit5', 'ldd-grade7-book-tests-unit5.js?v=20261124-mlh7-1&ldd-h=53291a369b');
            ensureScript('ldd-grade7-book-tests-unit6', 'ldd-grade7-book-tests-unit6.js?v=20261124-mlh7-1&ldd-h=40d289542d');
            ensureScript('ldd-grade7-book-tests-unit7', 'ldd-grade7-book-tests-unit7.js?v=20261124-mlh7-full1&ldd-h=75c144e3bc');
            ensureScript('ldd-grade7-book-tests-unit8', 'ldd-grade7-book-tests-unit8.js?v=20261124-mlh7-full1&ldd-h=e3ab2ee69f');
            ensureScript('ldd-grade7-book-tests-unit9', 'ldd-grade7-book-tests-unit9.js?v=20261124-mlh7-full1&ldd-h=697b0aa74f');
            ensureScript('ldd-grade7-book-tests-unit10', 'ldd-grade7-book-tests-unit10.js?v=20261124-mlh7-full1&ldd-h=3d795d61c6');
            ensureScript('ldd-grade7-book-tests-unit11', 'ldd-grade7-book-tests-unit11.js?v=20261124-mlh7-full1&ldd-h=a0615da91d');
            ensureScript('ldd-grade7-book-tests-unit12', 'ldd-grade7-book-tests-unit12.js?v=20261124-mlh7-full1&ldd-h=13e5ae6cdb');
            ensureScript('ldd-grade7-book-tests-source-links', 'ldd-grade7-book-tests-source-links.js?v=20261124-mlh7-full1&ldd-h=4bd645e04d');
            ensureScript('ldd-grade7-book-tests', 'ldd-grade7-book-tests.js?v=20261212-test-doubleclick-guidance1&ldd-h=ae740168a7');
        },
        "luyen-nghe": function () {
            ensureScript("ldd-local-pronunciation-script", "ldd-local-pronunciation.js?v=20260917-1&ldd-h=727fc59bc6");
            ensureScript("ldd-lazy-ldd-listening-curriculum-js-script", "ldd-listening-curriculum.js?v=20261001-thcs-unit1&ldd-h=547dfe4041");
            ensureScript("ldd-lazy-ldd-thcs-listening-bank-js-script", "ldd-thcs-listening-bank.js?v=20261109-all-thcs-tf-short-long&ldd-h=651a78644a");
        },
        "luyen-doc": function () {
            ensureScript("ldd-news-translation-score-script", "ldd-news-translation-score.js?v=20261125-plus5&ldd-h=9f757f7790");
            ensureStylesheet('ldd-roadmap-news-style', 'ldd-ui-roadmap-news.css?v=20261204-roadmap-theme-deep1-dk1&section=20261218-v1&mobile-roadmap-hero-description=hidden&mobile-roadmap-hero-spans=hidden&ldd-h=526f5c1b52');
            ensureScript("ldd-lazy-ldd-news-content-js-script", "ldd-news-content.js?v=20261122-news-content-clean3&ldd-h=b10a5d9ef8");
        },
        "luyen-viet": function () {
            ensureScript("ldd-lazy-grade7-data-js-script", "grade7-data.js?v=20260920-localimg2&ldd-h=0ce2c32b41");
            ensureScript("ldd-lazy-grade8-data-js-script", "grade8-data.js?v=20260920-localimg2&ldd-h=4fb2259985");
            ensureScript("ldd-lazy-grade9-data-js-script", "grade9-data.js?v=20260920-localimg2&ldd-h=5f7a835c40");
            ensureScript("ldd-lazy-grade10-data-js-script", "grade10-data.js?v=20260920-localimg2&ldd-h=e0e9bf49a4");
            ensureScript("ldd-lazy-grade11-data-js-script", "grade11-data.js?v=20260920-localimg2&ldd-h=29edd4553e");
            ensureScript("ldd-lazy-grade12-data-js-script", "grade12-data.js?v=20260920-localimg2&ldd-h=8504e1e445");
            ensureStylesheet("ldd-lazy-ldd-thcs-writing-css-style", "ldd-thcs-writing.css?v=20261109-thpt1-dk1&ldd-h=150191216e");
            ensureScript("ldd-lazy-ldd-thcs-writing-api-js-script", "ldd-thcs-writing-api.js?v=20261109-1&ldd-h=32e5b87b32");
            ensureScript("ldd-lazy-ldd-thcs-writing-data-js-script", "ldd-thcs-writing-data.js?v=20261109-1&ldd-h=fc172c4b4c");
            ensureScript("ldd-lazy-ldd-thpt-writing-data-js-script", "ldd-thpt-writing-data.js?v=20261109-1&ldd-h=18401beccf");
            ensureScript("ldd-lazy-ldd-thcs-writing-js-script", "ldd-thcs-writing.js?v=20261125-remove-roadmap-entry1&ldd-h=2cad6d5ce1");
        },
        "roadmap": function () {
            ensureStylesheet('ldd-roadmap-news-style', 'ldd-ui-roadmap-news.css?v=20261204-roadmap-theme-deep1-dk1&section=20261218-v1&mobile-roadmap-hero-description=hidden&mobile-roadmap-hero-spans=hidden&ldd-h=526f5c1b52');
            ensureStylesheet("ldd-lazy-ldd-skill-roadmap-css-style", "ldd-skill-roadmap.css?v=20261225-reading-passage-frame-justify1&placement-modal-top-layer=20261222-v1&ldd-h=ab04c6ebff");
            ensureScript("ldd-lazy-ldd-skill-roadmap-js-script", "ldd-skill-roadmap.js?v=20261224-listening-load-race-fix1&placement-modal-open-top-layer=20261222-v1&ldd-h=fefb2af3ca");
        },
        "teacher": function () {
            ensureScript("ldd-lazy-ldd-whisper-admin-js-script", "ldd-whisper-admin.js?v=20261128-report-admin1&ldd-h=45165b24a9");
            ensureScript("ldd-lazy-ldd-device-approval-admin-js-script", "ldd-device-approval-admin.js?v=20260924-revoke-delete1-dk1&ldd-h=f96c8f871b");
            ensureScript("ldd-lazy-ldd-teacher-accounts-js-script", "ldd-teacher-accounts.js?v=20261204-student-account-manage1-dk1&ldd-h=55bfbb0928");
            ensureScript("ldd-lazy-ldd-facebook-cloud-js-script", "ldd-facebook-cloud.js?v=20261127-b2-cloud1&ldd-h=30874977dc");
            ensureScript("ldd-lazy-ldd-facebook-smart-comment-js-script", "ldd-facebook-smart-comment.js?v=20261127-b2-cloud1-dk1&ldd-h=27f50ea92a");
            ensureScript("ldd-lazy-ldd-facebook-lead-finder-js-script", "ldd-facebook-lead-finder.js?v=20261127-b3-queue1-dk1&ldd-h=d06fd3ddd9");
        }
    };
    const lazyAssetDependencies = {};
    const lazyAssetDone = {};
    const lazyAssetReady = Object.create(null);
    const lazyAssetPromise = {};
    let lazyScriptCollector = null;
    function loadLazyAssets(name) {
        if (!lazyAssetGroups[name]) return Promise.resolve();
        if (lazyAssetDone[name]) return lazyAssetPromise[name] || Promise.resolve();
        lazyAssetDone[name] = true;

        const dependencies = (lazyAssetDependencies[name] || []).slice();
        if (name !== 'app') dependencies.unshift('app');
        const dependencyPromises = dependencies.map(loadLazyAssets);

        lazyAssetPromise[name] = Promise.all(dependencyPromises).then(function () {
            const waits = [];
            const previous = lazyScriptCollector;
            lazyScriptCollector = waits;
            try {
                lazyAssetGroups[name]();
            } catch (error) {
                console.error('[LDD UI] lazy ' + name, error);
            } finally {
                lazyScriptCollector = previous;
                keepLiveSkyStyleLast();
            }
            return Promise.all(waits).then(function (results) {
                lazyAssetReady[name] = dependencies.every(function (dependency) {
                    return lazyAssetReady[dependency] === true;
                }) && results.every(function (result) {
                    return result !== false;
                });

                // Wait for both the activity code and its data. Reuse the same
                // instances when the remaining grades arrive on vocabulary intent.
                if (name === 'app' || name === 'tu-vung') {
                    // A failed activity download can retry on the next app request.
                    // Already loaded assets are reused by id, including the datasets.
                    if (name === 'app' && !lazyAssetReady.app) {
                        const script = document.getElementById('ldd-vocabulary-activities-script');
                        if (script && typeof window.LDDCreateVocabularyActivities !== 'function') {
                            script.remove();
                            lazyAssetDone.app = false;
                        }
                    }
                    try {
                        if (typeof window.LDDInitializeVocabularyDataModules === 'function') {
                            window.LDDInitializeVocabularyDataModules();
                        }
                        // The app group provides Grade 6 so the THCS module can initialize.
                        // The vocabulary group later provides the remaining grades, so refresh
                        // the grade picker once those datasets are all available.
                        if (name === 'tu-vung' &&
                            typeof window.LDDRefreshThcsGradeGrid === 'function') {
                            window.LDDRefreshThcsGradeGrid();
                        }
                    } catch (error) {
                        console.error('[LDD UI] vocabulary data initialization', error);
                    }
                }
            });
        });
        return lazyAssetPromise[name];
    }
    // Textbook vocabulary for grades 1-5 and 7-12 (grade 6 ships with the app group).
    // Same script ids as before, so a file is never fetched twice.
    function loadGradeData() {
        return Promise.all([
            ensureScript("ldd-lazy-grade1-data-js-script", "grade1-data.js?v=20261027-primary-vocab1&ldd-h=8c95f5f7cb"),
            ensureScript("ldd-lazy-grade2-data-js-script", "grade2-data.js?v=20261027-primary-vocab1&ldd-h=a93ef57f25"),
            ensureScript("ldd-lazy-grade3-data-js-script", "grade3-data.js?v=20261027-primary-vocab1&ldd-h=ab87be0971"),
            ensureScript("ldd-lazy-grade4-data-js-script", "grade4-data.js?v=20261027-primary-vocab1&ldd-h=7eced90840"),
            ensureScript("ldd-lazy-grade5-data-js-script", "grade5-data.js?v=20261027-primary-vocab1&ldd-h=d6fa3ccd57"),
            ensureScript("ldd-lazy-grade7-data-js-script", "grade7-data.js?v=20260920-localimg2&ldd-h=0ce2c32b41"),
            ensureScript("ldd-lazy-grade8-data-js-script", "grade8-data.js?v=20260920-localimg2&ldd-h=4fb2259985"),
            ensureScript("ldd-lazy-grade9-data-js-script", "grade9-data.js?v=20260920-localimg2&ldd-h=5f7a835c40"),
            ensureScript("ldd-lazy-grade10-data-js-script", "grade10-data.js?v=20260920-localimg2&ldd-h=e0e9bf49a4"),
            ensureScript("ldd-lazy-grade11-data-js-script", "grade11-data.js?v=20260920-localimg2&ldd-h=29edd4553e"),
            ensureScript("ldd-lazy-grade12-data-js-script", "grade12-data.js?v=20260920-localimg2&ldd-h=8504e1e445")
        ]);
    }
    function loadConjunctionData() {
        const id = 'ldd-conjunction-data-script';
        const loaded = ensureScript(id, 'ldd-conjunction-data.js?v=1&ldd-h=94b41c1f30');
        // An offline attempt must not poison the next explicit folder click.
        loaded.then(function (ok) {
            const script = document.getElementById(id);
            if ((!ok || !window.LDDConjunctionData) && script && script._lddLoaded === loaded) script.remove();
        });
        return loaded;
    }
    window.LDDLazy = Object.freeze({
        load: loadLazyAssets,
        loadConjunctionData: loadConjunctionData,
        loadGradeData: loadGradeData,
        isReady: function (name) { return lazyAssetReady[name] === true; }
    });

    onReady(function () {
        document.body.classList.add('ldd-ui-v2');
        initPremiumMotion();

        // Keep the rest of the UI bootstrap isolated so motion still works
        // even if another enhancement module throws.
        const safeInit = function (fn) {
            try { fn(); } catch (error) { console.error('[LDD UI]', error); }
        };

        safeInit(installLazyAssetLoading);
        document.querySelectorAll('[data-ldd-icon]').forEach(function (slot) {
            slot.innerHTML = window.LDDIcon(slot.dataset.lddIcon);
        });
        // Roadmap tabs are built after this point (ldd-tab-mount.js): fill their icon slots too.
        document.addEventListener('ldd:tab-mounted', function (event) {
            const host = event.detail && document.getElementById(event.detail.id);
            if (!host) return;
            host.querySelectorAll('[data-ldd-icon]').forEach(function (slot) {
                slot.innerHTML = window.LDDIcon(slot.dataset.lddIcon);
            });
        });
        safeInit(installAccountMenuIcons);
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

    function ensureAppBaseAssets() {
        const motionPilotOff = new URLSearchParams(window.location.search).get('ldd-motion') === 'off';
        if (document.body) document.body.classList.toggle('ldd-motion-pilot', !motionPilotOff);

        if (!motionPilotOff) {
            ensureStylesheet('ldd-motion-pilot-style', 'ldd-motion-pilot.css?v=20261215-shop-press-scale-off1&ldd-h=d1cd1ad378');
            ensureScript('ldd-motion-runtime-script', 'ldd-motion-runtime.js?v=20261220-effects-preference1&ldd-h=b7577c565c');
        }

        ensureStylesheet('ldd-learning-ui-style', 'ldd-learning-ui.css?v=20261227-account-icon-gap1&ldd-h=21510029c5');
        ensureStylesheet('ldd-home-phonetics-style', 'ldd-ui-home-phonetics.css?v=20261215-today-shell-responsive1&section=20261218-v1&hero=20261218-v2&phonetics-hero-margin=20261222-v1&phonetics-tab-outer-padding=0&phonetics-tab-background=transparent&phonetics-tab-border=0&ldd-h=d2389b081f');
        ensureStylesheet('ldd-mascot-oci-style', 'ldd-mascot-oci.css?v=20261213-mascot-compact-bottom8-dk1&oci-rev=20261227-anime-tablet6&ldd-h=744373aff3');
        ensureStylesheet('ldd-timers-style', 'ldd-ui-timers.css?v=20261215-leaderboard-row-frame1&ldd-h=71e46298fe');
        ensureStylesheet('ldd-student-grade-style', 'ldd-student-grade.css?v=1-dk1&ldd-h=59dd93cc2a');
        ensureStylesheet('ldd-quick-lookup-style', 'ldd-quick-lookup.css?v=20261219-input-responsive1&ldd-h=640d2f26b7');
        ensureStylesheet('ldd-colorful-cards-style', 'ldd-colorful-cards.css?v=20261221-mobile-responsive-audit2&ldd-h=36e90c84c1');
    }

    function installLazyAssetLoading() {
        const inside = document.getElementById('inside');
        const appVisible = function () {
            return !!inside && inside.style.display === 'block';
        };
        const routes = [
            ['tu-vung', ['tab-tu-vung']],
            ['ngu-phap', ['tab-ngu-phap']],
            ['giai-tri', ['tab-giai-tri']],
            ['kiem-tra', ['tab-kiem-tra']],
            ['luyen-nghe', ['tab-luyen-nghe']],
            ['luyen-doc', ['tab-luyen-doc']],
            ['luyen-viet', ['tab-luyen-viet']],
            ['roadmap', ['tab-mat-goc', 'tab-di-lam', 'tab-ielts', 'tab-toeic', 'tab-thi-thpt', 'tab-thi-thcs']],
            // The four skill tabs replace their legacy stage cards with the roadmap hub,
            // so the hub script must start with the tab instead of waiting for another one.
            ['roadmap', ['tab-luyen-nghe', 'tab-luyen-noi', 'tab-luyen-doc']],
            // Writing mounts its THCS/THPT workshop only when the writing bundle exists.
            ['roadmap', ['tab-luyen-viet'], ['luyen-viet']]
        ];
        const loadRoute = function (name, before) {
            return Promise.all((before || []).map(loadLazyAssets)).then(function () {
                return loadLazyAssets(name);
            }).then(function (result) {
                if (before && before.length && window.LDDSkillRoadmap && typeof window.LDDSkillRoadmap.refresh === 'function') {
                    window.LDDSkillRoadmap.refresh('writing');
                }
                return result;
            });
        };
        const loadRestoredActiveRoutes = function () {
            if (!appVisible()) return;
            // Writing loads on intent or restored selection, never on a Home timer.
            routes.forEach(function (route) {
                const group = route[0];
                route[1].forEach(function (id) {
                    const panel = document.getElementById(id);
                    if (panel && panel.classList.contains('active')) loadRoute(group, route[2]);
                });
            });
        };

        // A saved session token is not proof of an authenticated screen.
        // Wait until scriptphonetics.js actually reveals #inside after auth succeeds.
        // Once the app foundation is ready, warm only the restored active tab; its
        // data/scripts still load outside the intro and remain lazy to that tab.
        if (appVisible()) {
            loadLazyAssets('app').then(loadRestoredActiveRoutes);
        } else if (inside) {
            const appObserver = new MutationObserver(function () {
                if (appVisible()) {
                    appObserver.disconnect();
                    loadLazyAssets('app').then(loadRestoredActiveRoutes);
                }
            });
            appObserver.observe(inside, { attributes: true, attributeFilter: ['style', 'class'] });
        }

        const routesByTab = new Map();
        routes.forEach(function (route) {
            const name = route[0];
            const ids = route[1];
            const before = route[2];

            ids.forEach(function (id) {
                // A skill tab can require both its own bundle and the roadmap.
                if (!routesByTab.has(id)) routesByTab.set(id, []);
                routesByTab.get(id).push(route);
                const panel = document.getElementById(id);
                if (!panel) return;

                const check = function () {
                    if (appVisible() && panel.classList.contains('active')) loadRoute(name, before);
                };
                new MutationObserver(check).observe(panel, {
                    attributes: true,
                    attributeFilter: ['class']
                });
                check();
            });
        });

        // Only speculative hover waits. One timer covers the whole menu,
        // including moves between an icon, a label and a badge in one button.
        const hoverDelayMs = 200;
        let pendingTrigger = null;
        let hoverTimer;
        function triggerFor(node) {
            return node && node.closest && node.closest('[data-main-target]');
        }
        function cancelHover() {
            if (!pendingTrigger) return;
            clearTimeout(hoverTimer);
            pendingTrigger = null;
        }
        function warm(trigger) {
            if (!trigger || !appVisible()) return;
            const matches = routesByTab.get(trigger.dataset.mainTarget);
            if (matches) matches.forEach(function (route) { loadRoute(route[0], route[2]); });
        }
        function warmNow(event) {
            cancelHover();
            warm(triggerFor(event.target));
        }
        document.addEventListener('pointerover', function (event) {
            if (!appVisible() || event.pointerType === 'touch' || event.buttons) return;
            const trigger = triggerFor(event.target);
            if (!trigger || trigger === triggerFor(event.relatedTarget)) return;
            cancelHover();
            if (!routesByTab.has(trigger.dataset.mainTarget)) return;
            pendingTrigger = trigger;
            hoverTimer = setTimeout(function () {
                pendingTrigger = null;
                if (!document.hidden && trigger.isConnected && trigger.matches(':hover')) warm(trigger);
            }, hoverDelayMs);
        }, { passive: true });
        document.addEventListener('pointerout', function (event) {
            if (pendingTrigger && triggerFor(event.relatedTarget) !== pendingTrigger) cancelHover();
        }, { passive: true });
        document.addEventListener('pointercancel', cancelHover);
        document.addEventListener('visibilitychange', cancelHover);
        window.addEventListener('blur', cancelHover);
        document.addEventListener('pointerdown', warmNow, { passive: true, capture: true });
        document.addEventListener('focusin', warmNow, { passive: true });
    }

    function ensureStylesheet(id, href) {
        const existing = document.getElementById(id);
        if (existing) {
            const loaded = existing._lddLoaded || Promise.resolve();
            if (lazyScriptCollector) lazyScriptCollector.push(loaded);
            return loaded;
        }
        const link = document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        link.href = withBuildRevision(href);
        link._lddLoaded = new Promise(function (resolve) {
            link.addEventListener('load', function () { resolve(true); }, { once: true });
            link.addEventListener('error', function () { resolve(false); }, { once: true });
        });
        // Feature styles are injected after the static page/login styles so their cascade
        // order matches the old bottom-of-page stylesheet order.
        if (lazyScriptCollector) lazyScriptCollector.push(link._lddLoaded);
        document.body.appendChild(link);
        return link._lddLoaded;
    }

    function keepLiveSkyStyleLast() {
        const liveSkyStyle = document.getElementById('ldd-live-sky-style');
        if (liveSkyStyle && liveSkyStyle.parentNode) {
            liveSkyStyle.parentNode.appendChild(liveSkyStyle);
        }
    }

    function ensureScript(id, src) {
        const existing = document.getElementById(id);
        if (existing) {
            const loaded = existing._lddLoaded || Promise.resolve();
            if (lazyScriptCollector) lazyScriptCollector.push(loaded);
            return loaded;
        }
        const script = document.createElement('script');
        script.id = id;
        script.async = false;
        script.src = withBuildRevision(src);
        script._lddLoaded = new Promise(function (resolve) {
            script.addEventListener('load', function () { resolve(true); }, { once: true });
            script.addEventListener('error', function () { resolve(false); }, { once: true });
        });
        if (lazyScriptCollector) lazyScriptCollector.push(script._lddLoaded);
        document.body.appendChild(script);
        return script._lddLoaded;
    }

    function ensureModuleScript(id, src) {
        const existing = document.getElementById(id);
        if (existing) {
            const loaded = existing._lddLoaded || Promise.resolve();
            if (lazyScriptCollector) lazyScriptCollector.push(loaded);
            return loaded;
        }

        const script = document.createElement('script');
        script.id = id;
        script.type = 'module';
        script.src = withBuildRevision(src);
        script._lddLoaded = new Promise(function (resolve) {
            script.addEventListener('load', function () { resolve(true); }, { once: true });
            script.addEventListener('error', function () { resolve(false); }, { once: true });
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
        // Rails inside the roadmap tabs appear when those tabs are mounted, so the
        // list grows over time instead of being fixed at install.
        const rails = [];
        const knownRails = new WeakSet();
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
        function addRails(root) {
            root.querySelectorAll('.roadmap-switcher-tabs').forEach(function (rail) {
                if (knownRails.has(rail)) return;
                knownRails.add(rail);
                rails.push(rail);
                selections.observe(rail, {
                    subtree: true,
                    attributes: true,
                    attributeFilter: ['class']
                });
            });
        }
        addRails(document);
        document.addEventListener('ldd:tab-mounted', function (event) {
            const host = event.detail && document.getElementById(event.detail.id);
            if (!host) return;
            addRails(host);
            schedule(true);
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
            const preview = img.currentSrc || img.src;
            return { src: img.dataset.fullSrc || preview, preview, alt: img.alt || 'Ảnh giới thiệu' };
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
        // Keep the local preview usable if the full-size host is unavailable.
        if (galleryImage) galleryImage.addEventListener('error', function () {
            const item = galleryItems[galleryIndex];
            if (item && item.preview !== item.src && galleryImage.getAttribute('src') === item.src) {
                galleryImage.src = item.preview;
            }
        });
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
            { id: 'vocab-test-folder', icon: 'book', title: 'Từ vựng', subtitle: 'Ôn luyện và kiểm tra vốn từ', kind: 'vocab' },
            { index: 1, icon: 'school', title: 'Đề thi lớp 6–12', subtitle: 'Bài luyện theo từng khối lớp', kind: 'school' },
            { index: 2, icon: 'flag', title: 'Chuyển cấp THCS/THPT', subtitle: 'Luyện đề theo mục tiêu chuyển cấp', kind: 'school' },
            { id: 'ielts-sample-folder-card', icon: 'globe', title: 'Đề minh họa IELTS', subtitle: 'Làm quen cấu trúc bài thi IELTS', kind: 'ielts' },
            { id: 'ctest-folder-card', icon: 'tests', title: 'Bài kiểm tra riêng', subtitle: 'Bài giáo viên giao và kết quả', kind: 'private' }
        ];

        const cards = Array.from(grid.querySelectorAll(':scope > .folder-card'));
        configs.forEach(function (cfg) {
            const card = cfg.id ? document.getElementById(cfg.id) : cards[cfg.index];
            if (!card || card.dataset.lddEnhanced === '1') return;

            window.LDDEnableFolderKeys(card);
            card.dataset.lddEnhanced = '1';
            card.dataset.lddKind = cfg.kind;

            Array.from(card.childNodes).forEach(function (node) {
                if (node.nodeType === Node.TEXT_NODE) node.remove();
            });

            const icon = document.createElement('span');
            icon.className = 'ldd-folder-card-icon';
            icon.setAttribute('aria-hidden', 'true');
            icon.innerHTML = window.LDDIcon(cfg.icon);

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

        function decorate(row) {
            let status = 'neutral';
            if (row.querySelector('.ctest-status-draft')) status = 'draft';
            if (row.querySelector('.ctest-status-in-progress')) status = 'progress';
            if (row.querySelector('.ctest-status-submitted')) status = 'submitted';
            if ((row.textContent || '').toLowerCase().includes('đang giao bài')) status = 'published';
            if (row.dataset.lddStatus !== status) row.dataset.lddStatus = status;
        }

        const selector = '.ctest-test-row';
        new MutationObserver(function (records) {
            const dirty = new Set();
            for (const record of records) {
                const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
                const row = target && target.closest(selector);
                if (row) dirty.add(row);
                for (const node of record.addedNodes) {
                    if (node.nodeType !== 1 || !container.contains(node)) continue;
                    if (node.matches(selector)) dirty.add(node);
                    node.querySelectorAll(selector).forEach(function (item) { dirty.add(item); });
                }
            }
            dirty.forEach(function (row) {
                if (container.contains(row)) decorate(row);
            });
        }).observe(container, {
            childList: true, characterData: true, subtree: true,
            attributes: true, attributeFilter: ['class']
        });
        container.querySelectorAll(selector).forEach(decorate);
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
            '<div class="ldd-news-hero-icon" aria-hidden="true">' + window.LDDIcon('news') + '</div>' +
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

