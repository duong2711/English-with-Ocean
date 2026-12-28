/* =============================================================
   LDD ENGLISH — HOME + PHONETICS UI v8.7
   Dedicated Home tab + Pronunciation Studio.
   ============================================================= */
(function () {
    'use strict';

    function ready(fn) {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
        else fn();
    }


    function ensureTabHistoryAssets() {
        ensureStyle('ldd-tab-history-style', 'ldd-tab-history.css?v=2&ldd-h=36d53b6d54');
        ensureScript('ldd-tab-history-script', 'ldd-tab-history.js?v=6&ldd-h=c474c994d4');
    }

    function ensureTodayAssets() {
        ensureStyle('ldd-today-style', 'ldd-ui-today.css?v=20261220-study-week-restore1&oci-rev=20261227-oci-actions3&ldd-h=b4d3c05199');
        ensureStyle('ldd-home-discovery-single-card-style', 'ldd-home-discovery-single-card.css?v=20261214-discovery-fixed-frame1&ldd-h=3fa364ba12');
        ensureScript('ldd-today-script', 'ldd-ui-today.js?v=20261226-home-lifecycle1&lazy=20261223-v1&home-data=20261226-v2&oci-rev=20261227-oci-mood4&ldd-h=551daf074d');
        ensureScript('ldd-streak-flame-loader', 'ldd-streak-flame-loader.js?v=20261204-transparent-flame1&ldd-h=eb9f365602');
    }

    function ensureStyle(id, href) {
        let link = document.getElementById(id);
        if (link) {
            if (link.getAttribute('href') !== href) link.setAttribute('href', href);
            return;
        }
        link = document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        link.href = href;
        document.head.appendChild(link);
    }

    // Capture the parent build at evaluation time, not in a later callback.
    const homeAssetBuild = (function () {
        try {
            const script = document.currentScript;
            return script && script.src ? new URL(script.src, document.baseURI).searchParams.get('ldd-build') : null;
        } catch (_) { return null; }
    })();

    function homeAssetRevision(src) {
        if (!homeAssetBuild) return src;
        const url = new URL(src, document.baseURI);
        if (url.origin !== window.location.origin) return src;
        url.searchParams.set('ldd-build', homeAssetBuild);
        return url.href;
    }

    function ensureScript(id, src) {
        if (document.getElementById(id)) return;
        const script = document.createElement('script');
        script.id = id;
        script.src = homeAssetRevision(src);
        script.defer = true;
        document.body.appendChild(script);
    }

    function enhanceHomeAndPhonetics() {
        const phoneticsTab = document.getElementById('tab-phien-am');
        if (!phoneticsTab) {
            watchPhoneticsTab();
            return;
        }
        phoneticsTab.classList.add('ldd-section-surface');
        const homeTab = ensureHomeTab(phoneticsTab);
        addHomeDashboard(homeTab);
        addPhoneticsHeading(phoneticsTab);
        ensureHomeHeaderButton();
        bindHomeCompatibility(homeTab);

        const active = document.querySelector('.main-tab-content.active');
        const hasLddHistory = !!(history.state && history.state.lddNav === true);
        if (isLoggedIn() && !hasLddHistory && (!active || active.id === 'tab-phien-am')) activateHomeDirect();
    }

    // Retry if the pronunciation tab is mounted after the initial page load.
    function watchPhoneticsTab() {
        if (!document.body || document.body.dataset.lddPhoneticsTabObserver === '1') return;
        document.body.dataset.lddPhoneticsTabObserver = '1';

        const observer = new MutationObserver(function () {
            if (!document.getElementById('tab-phien-am')) return;
            observer.disconnect();
            delete document.body.dataset.lddPhoneticsTabObserver;
            enhanceHomeAndPhonetics();
        });
        observer.observe(document.body, { childList: true, subtree: true });
    }

    function isLoggedIn() {
        const account = document.getElementById('account-area');
        return !!(account && window.getComputedStyle(account).display !== 'none');
    }

    function ensureHomeTab(phoneticsTab) {
        let home = document.getElementById('tab-trang-chu');
        if (!home) {
            home = document.createElement('div');
            home.id = 'tab-trang-chu';
            home.className = 'main-tab-content ldd-home-page';
            phoneticsTab.parentNode.insertBefore(home, phoneticsTab);
        }
        const oldDashboard = phoneticsTab.querySelector('.ldd-home-dashboard');
        if (oldDashboard && !home.contains(oldDashboard)) home.appendChild(oldDashboard);
        return home;
    }

    function ensureHomeHeaderButton() {
        const nav = document.getElementById('header-tabs-nav');
        if (!nav || document.getElementById('ldd-home-main-tab')) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'ldd-home-main-tab';
        btn.className = 'header-tab-btn main-tab-btn ldd-home-main-tab';
        btn.dataset.mainTarget = 'tab-trang-chu';
        btn.textContent = 'Trang chủ';
        btn.addEventListener('click', function () {
            if (!isLoggedIn()) return;
            const home = document.getElementById('tab-trang-chu');
            if (home && home.classList.contains('active')) return;
            activateHomeDirect();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
        nav.insertBefore(btn, nav.firstChild);
    }

    function bindHomeCompatibility(homeTab) {
        if (homeTab.dataset.lddCompatBound === '1') return;
        homeTab.dataset.lddCompatBound = '1';

        document.addEventListener('click', function (event) {
            const btn = event.target.closest('.main-tab-btn[data-main-target]');
            if (btn && btn.dataset.mainTarget !== 'tab-trang-chu') {
                homeTab.classList.remove('active');
                const homeButton = document.getElementById('ldd-home-main-tab');
                if (homeButton) homeButton.classList.remove('active');
            }
        }, true);

        const account = document.getElementById('account-area');
        if (account) {
            const sync = function () {
                const loggedIn = window.getComputedStyle(account).display !== 'none';
                if (!loggedIn) {
                    homeTab.classList.remove('active');
                    return;
                }
                const hasLddHistory = !!(history.state && history.state.lddNav === true);
                const active = document.querySelector('.main-tab-content.active');
                if (!hasLddHistory && (!active || active.id === 'tab-phien-am')) activateHomeDirect();
            };
            new MutationObserver(sync).observe(account, { attributes: true, attributeFilter: ['style', 'class'] });
            sync();
        }
    }

    function activateHomeDirect() {
        document.querySelectorAll('.main-tab-content').forEach(function (panel) {
            panel.classList.toggle('active', panel.id === 'tab-trang-chu');
        });
        document.querySelectorAll('.main-tab-btn[data-main-target]').forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.mainTarget === 'tab-trang-chu');
        });
        document.querySelectorAll('.main-tab-dropdown-btn').forEach(function (btn) { btn.classList.remove('active'); });
    }

    function addHomeDashboard(tab) {
        if (tab.querySelector('.ldd-home-dashboard')) return;
        const dashboard = document.createElement('section');
        dashboard.className = 'ldd-home-dashboard';
        dashboard.innerHTML =
            '<div class="ldd-home-main">' +
                '<div class="ldd-home-intro">' +
                '</div>' +
                '<div class="ldd-home-tools">' +
                    '<div class="ldd-home-actions">' +
                    actionHtml('Aa', 'Từ vựng', 'Ôn & vận dụng', 'tab-tu-vung', 'vocab') +
                    actionHtml('G', 'Ngữ pháp', 'Học & luyện bài', 'tab-ngu-phap') +
                    actionHtml('★', 'Giải trí', 'Học mà chơi', 'tab-giai-tri') +
                    actionHtml('✓', 'Kiểm tra', 'Bài được giao', 'tab-kiem-tra', 'tests') +
                    '</div>' +
                '</div>' +
            '</div>' +
            '<aside class="ldd-home-side ldd-today-shell">' +
                '<div class="ldd-today-head">' +
                    '<div class="ldd-today-head-copy">' +
                    '</div>' +
                '</div>' +
                '<div id="ldd-today-tasks" class="ldd-today-tasks"><div class="ldd-today-loading">Đang tải nhiệm vụ...</div></div>' +
            '</aside>';
        tab.appendChild(dashboard);
        dashboard.querySelectorAll('[data-ldd-target]').forEach(function (button) {
            button.addEventListener('click', function () { openMainTab(button.dataset.lddTarget); });
        });
        bindActionBadges(dashboard);
    }

    function actionHtml(icon, title, subtitle, target, badgeKey) {
        return '<button type="button" class="ldd-home-action" data-ldd-target="' + target + '">' +
            '<span class="ldd-home-action-icon" aria-hidden="true">' + icon + '</span>' +
            '<span class="ldd-home-action-title">' + title + '</span>' +
            (badgeKey ? '<span class="ldd-home-action-badge" data-home-action-badge="' + badgeKey + '" hidden>0</span>' : '') +
        '</button>';
    }

    function bindActionBadges(dashboard) {
        const configs = {
            vocab: ['myvocab-folder-badge', 'news-folder-badge'],
            tests: ['ctest-folder-badge', 'vocab-test-folder-badge']
        };

        const groups = [];
        function readTotal(group) {
            let total = 0;
            group.sources.forEach(function (badge) {
                if (window.getComputedStyle(badge).display === 'none') return;
                const raw = String(badge.textContent || '').trim();
                const n = parseInt(raw.replace(/\D/g, ''), 10);
                total += Number.isFinite(n) ? n : (raw ? 1 : 0);
            });
            return total;
        }

        function update(dirty) {
            // Read all computed styles before changing any dashboard card.
            const totals = dirty.map(readTotal);
            dirty.forEach(function (group, index) {
                const out = group.out;
                const total = totals[index];
                const label = total > 99 ? '99+' : String(total);
                if (out.textContent !== label) out.textContent = label;
                if (out.hidden !== (total <= 0)) out.hidden = total <= 0;
                const card = out.closest('.ldd-home-action');
                if (card) card.classList.toggle('has-badge', total > 0);
            });
        }

        const observer = new MutationObserver(function (records) {
            update(groups.filter(function (group) {
                return group.sources.some(function (badge) {
                    return records.some(function (record) { return badge.contains(record.target); });
                });
            }));
        });
        Object.keys(configs).forEach(function (key) {
            const out = dashboard.querySelector('[data-home-action-badge="' + key + '"]');
            if (!out) return;
            const sources = configs[key].map(function (id) { return document.getElementById(id); }).filter(Boolean);
            groups.push({ out, sources });
            sources.forEach(function (badge) {
                observer.observe(badge, {
                    childList: true, characterData: true, subtree: true,
                    attributes: true, attributeFilter: ['style', 'class']
                });
            });
        });
        update(groups);
    }

    function openMainTab(target) {
        if (target === 'tab-tu-vung' && window.LDDVocabNavigation && typeof window.LDDVocabNavigation.resetToRoot === 'function') {
            window.LDDVocabNavigation.resetToRoot();
        }
        if (window.LDDNavigation && typeof window.LDDNavigation.goToTab === 'function') {
            window.LDDNavigation.goToTab(target);
            return;
        }
        const trigger = document.querySelector('.main-tab-btn[data-main-target="' + target + '"]');
        if (trigger) trigger.click();
        else document.querySelectorAll('.main-tab-content').forEach(function (el) { el.classList.toggle('active', el.id === target); });
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }


    function addPhoneticsHeading(tab) {
        const existing = tab.querySelector('.ldd-phonetics-heading');
        if (existing && existing.classList.contains('ldd-vocab-hero')) return;
        if (existing) existing.remove();

        const guide = tab.querySelector('#guide-display');
        const chart = tab.querySelector('.ipa-chart');
        const grading = tab.querySelector('#phonam-grading-panel');
        const topLevelChild = function (node) {
            while (node && node.parentNode !== tab) node = node.parentNode;
            return node && node.parentNode === tab ? node : null;
        };
        const anchor = topLevelChild(guide) || topLevelChild(chart) ||
            (grading && grading.parentNode === tab ? grading.nextSibling : null);

        const heading = document.createElement('section');
        heading.className = 'ldd-phonetics-heading ldd-vocab-hero';

        const copy = document.createElement('div');
        copy.className = 'ldd-vocab-hero-copy ldd-phonetics-heading-copy';

        const kicker = document.createElement('div');
        kicker.className = 'ldd-vocab-hero-kicker';
        kicker.textContent = 'LUYỆN PHÁT ÂM';

        const title = document.createElement('h2');
        title.textContent = 'Phiên âm';

        const desc = document.createElement('p');
        desc.textContent = 'Học bảng IPA, nghe mẫu phát âm và ghi âm để luyện nói rõ ràng, chính xác hơn.';

        const badge = document.createElement('span');
        badge.className = 'ldd-phonetics-badge';
        badge.textContent = 'IPA · Video · Ghi âm';

        copy.append(kicker, title, desc);
        heading.append(copy, badge);
        if (anchor) tab.insertBefore(heading, anchor);
        else tab.appendChild(heading);
    }
    ready(function () {
        ensureTabHistoryAssets();
        ensureTodayAssets();
        enhanceHomeAndPhonetics();
    });

})();

