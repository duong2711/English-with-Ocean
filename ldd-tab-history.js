/* =============================================================
   LDD ENGLISH — MAIN TAB HISTORY NAVIGATION v3
   Back / Home / Forward + browser history.
   New browsing contexts and explicit logins start at Home.
   ============================================================= */
(function () {
    'use strict';

    const STORAGE_MAX_INDEX = 'ldd_tab_history_max_v3';
    const TAB_HISTORY_PATH_KEY = 'ldd_tab_history_path_v1';
    const CONTEXT_STARTED_KEY = 'ldd_home_context_started_v1';
    const FORCE_HOME_KEY = 'ldd_force_home_after_login_v1';
    const POSITION_KEY = 'ldd_last_reading_position_v4';
    const NAV_TARGET_SELECTOR = [
        '.folder-card', '[class*="-folder-card"]', '[class*="-grade-card"]',
        '[class*="-unit-card"]', '[class*="-topic-card"]', '[class*="-lesson-card"]',
        '.news-card', '.news-article-card', '.news-list-item', '.podcast-card',
        '.kid-subtab-btn',
        '.ldd-stage-card', '.ldd-ent-comic-cover-card', '.ldd-ent-grade-btn',
        '.ldd-ent-chapter-card', '.ldd-wimpy-card',
        '#ldd-ent-games-entry', '#ldd-ent-movies-entry', '#ldd-ent-comics-entry'
    ].join(', ');
    const BACK_TARGET_SELECTOR = '[id$="-back-btn"], [id$="-back"], [data-ent-back], .folder-back-btn, .grammar-back-btn, .ldd-ent-inline-back';

    const TAB_LABELS = {
        'tab-trang-chu': 'Trang chủ',
        'tab-phien-am': 'Phiên âm',
        'tab-tu-vung': 'Từ vựng',
        'tab-ngu-phap': 'Ngữ pháp',
        'tab-mat-goc': 'Mất gốc',
        'tab-thi-thcs': 'THCS',
        'tab-thi-thpt': 'THPT',
        'tab-di-lam': 'Đi làm',
        'tab-ielts': 'IELTS',
        'tab-luyen-nghe': 'Nghe',
        'tab-luyen-noi': 'Nói',
        'tab-luyen-doc': 'Đọc',
        'tab-luyen-viet': 'Viết',
        'tab-kiem-tra': 'Kiểm tra',
        'tab-giai-tri': 'Giải trí',
        'tab-lich-hoc': 'Lịch học',
        'tab-huong-dan': 'Hướng dẫn',
        'tab-cua-hang': 'Cửa hàng'
    };

    let currentIndex = 0;
    let maxIndex = 0;
    let pendingNavigation = null;
    let restoringHistory = false;
    let scrollTimer = null;
    let wasLoggedIn = false;
    let freshContext = false;
    let savedPosition = null;
    let replayingPosition = false;
    let navigationPath = [];
    let tabHistoryPath = [];
    let historyExpanded = false;
    let nestedScroll = {};
    let saveTimer = null;
    const isPageReload = (function () {
        const entry = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
        return !!(entry && entry.type === 'reload');
    })();

    function ready(fn) {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
        else fn();
    }
    ready(init);

    function init() {
        const header = document.getElementById('site-header');
        if (!header || document.getElementById('ldd-tab-history-nav')) return;
        if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

        savedPosition = isPageReload ? readSavedPosition() : null;
        freshContext = sessionStorage.getItem(CONTEXT_STARTED_KEY) !== '1' && !isPageReload;
        sessionStorage.setItem(CONTEXT_STARTED_KEY, '1');

        createHistoryControls(header);
        initialiseHistoryState();
        bindTabClicks();
        bindBrowserHistory();
        bindScrollMemory();
        bindNestedNavigation();
        bindLoginIntent();
        bindLoginVisibility();
        exposeNavigationApi();
        updateControls();
    }

    function createHistoryControls(header) {
        const nav = document.createElement('nav');
        nav.id = 'ldd-tab-history-nav';
        nav.className = 'ldd-tab-history-nav';
        nav.setAttribute('aria-label', 'Lịch sử điều hướng tab');
        nav.innerHTML =
            '<button type="button" id="ldd-tab-back" class="ldd-tab-history-btn" aria-label="Quay lại tab trước" title="Quay lại tab trước" disabled>' +
                '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.5 3.5 5.5 8l5 4.5"/></svg>' +
            '</button>' +
            '<button type="button" id="ldd-tab-home" class="ldd-tab-history-btn ldd-tab-home-btn" aria-label="Trang chủ" title="Trang chủ">' +
                '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 7 8 2.5 13.5 7v6.5H9.8V10H6.2v3.5H2.5z"/></svg>' +
            '</button>' +
            '<ol id="ldd-tab-history-list" class="ldd-tab-history-list" aria-label="Các tab đã truy cập"></ol>' +
            '<button type="button" id="ldd-tab-forward" class="ldd-tab-history-btn" aria-label="Đi tới tab tiếp theo" title="Đi tới tab tiếp theo" disabled>' +
                '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m5.5 3.5 5 4.5-5 4.5"/></svg>' +
            '</button>';

        const logo = header.querySelector('.header-logo');
        if (logo && logo.nextSibling) header.insertBefore(nav, logo.nextSibling);
        else if (logo) logo.insertAdjacentElement('afterend', nav);
        else header.insertBefore(nav, header.firstChild);

        document.getElementById('ldd-tab-back').addEventListener('click', function () {
            if (currentIndex <= 0) return;
            historyExpanded = false;
            rememberCurrentScroll();
            history.back();
        });
        document.getElementById('ldd-tab-forward').addEventListener('click', function () {
            if (currentIndex >= maxIndex) return;
            historyExpanded = false;
            rememberCurrentScroll();
            history.forward();
        });
        document.getElementById('ldd-tab-home').addEventListener('click', function () {
            historyExpanded = false;
            goToTab('tab-trang-chu');
        });

        const historyList = document.getElementById('ldd-tab-history-list');
        historyList.addEventListener('click', function (event) {
            const more = event.target.closest('[data-history-more]');
            if (more) {
                historyExpanded = true;
                renderHistoryBreadcrumbs();
                const firstStep = historyList.querySelector('[data-history-index]');
                if (firstStep) firstStep.focus({ preventScroll: true });
                return;
            }

            const step = event.target.closest('[data-history-index]');
            if (!step) return;
            const targetIndex = Number(step.dataset.historyIndex);
            if (!Number.isInteger(targetIndex) || targetIndex === currentIndex) return;
            historyExpanded = false;
            history.go(targetIndex - currentIndex);
        });
    }

    function initialiseHistoryState() {
        const activeTab = getActiveTabId() || (validTab('tab-trang-chu') ? 'tab-trang-chu' : 'tab-phien-am');
        const state = history.state;
        const resumeTab = savedPosition && validTab(savedPosition.tab) ? savedPosition.tab : null;
        tabHistoryPath = readTabHistoryPath();
        historyExpanded = false;

        if (state && state.lddNav === true && validTab(state.lddTab)) {
            currentIndex = Number.isFinite(state.lddIndex) ? state.lddIndex : 0;
            navigationPath = [];
            nestedScroll = {};
            const storedMax = parseInt(sessionStorage.getItem(STORAGE_MAX_INDEX) || '', 10);
            maxIndex = Number.isFinite(storedMax) ? Math.max(storedMax, currentIndex) : currentIndex;
            const target = resumeTab || state.lddTab;
            rememberTabHistoryEntry(currentIndex, target);
            if (target !== activeTab) restoreTab(target, Number.isFinite(state.lddScrollY) ? state.lddScrollY : 0);
            if (target !== state.lddTab) replaceCurrentState({ lddTab: target });
        } else {
            currentIndex = 0;
            maxIndex = 0;
            navigationPath = [];
            nestedScroll = {};
            sessionStorage.setItem(STORAGE_MAX_INDEX, '0');
            const target = resumeTab || activeTab;
            tabHistoryPath = [];
            rememberTabHistoryEntry(0, target);
            history.replaceState({ lddNav: true, lddTab: target, lddIndex: 0, lddScrollY: window.scrollY || 0 }, '', window.location.href);
            if (target !== activeTab) restoreTab(target, 0);
        }
    }

    function bindTabClicks() {
        document.addEventListener('click', function (event) {
            if (restoringHistory) return;
            const button = event.target.closest('.main-tab-btn[data-main-target]');
            if (!button) return;
            const target = button.dataset.mainTarget;
            if (!validTab(target)) return;
            pendingNavigation = { target: target, fromTab: getActiveTabId(), scrollY: window.scrollY || 0 };
        }, true);

        document.addEventListener('click', function (event) {
            if (restoringHistory) return;
            const button = event.target.closest('.main-tab-btn[data-main-target]');
            if (!button || !pendingNavigation) return;
            const nav = pendingNavigation;
            pendingNavigation = null;
            queueMicrotask(function () {
                if (restoringHistory) return;
                const activeNow = getActiveTabId();
                if (!validTab(nav.target) || nav.target === nav.fromTab || activeNow !== nav.target) {
                    updateControls();
                    return;
                }
                pushTabState(nav.target, nav.scrollY);
            });
        }, false);
    }

    function pushTabState(target, oldScrollY) {
        navigationPath = [];
        nestedScroll = {};
        replaceCurrentState({ lddScrollY: Number.isFinite(oldScrollY) ? oldScrollY : (window.scrollY || 0) });
        const nextIndex = currentIndex + 1;
        history.pushState({ lddNav: true, lddTab: target, lddIndex: nextIndex, lddScrollY: 0 }, '', window.location.href);
        currentIndex = nextIndex;
        maxIndex = nextIndex;
        tabHistoryPath = tabHistoryPath.filter(function (entry) { return entry.index <= currentIndex; });
        rememberTabHistoryEntry(currentIndex, target);
        sessionStorage.setItem(STORAGE_MAX_INDEX, String(maxIndex));
        updateControls();
        saveCurrentPosition();
    }

    function bindBrowserHistory() {
        window.addEventListener('popstate', function (event) {
            const state = event.state;
            if (!state || state.lddNav !== true || !validTab(state.lddTab)) return;
            currentIndex = Number.isFinite(state.lddIndex) ? state.lddIndex : 0;
            rememberTabHistoryEntry(currentIndex, state.lddTab);
            const storedMax = parseInt(sessionStorage.getItem(STORAGE_MAX_INDEX) || '', 10);
            if (Number.isFinite(storedMax)) maxIndex = Math.max(storedMax, currentIndex);
            restoreTab(state.lddTab, Number.isFinite(state.lddScrollY) ? state.lddScrollY : 0);
            updateControls();
            schedulePositionSave();
        });
    }

    function bindScrollMemory() {
        window.addEventListener('scroll', function () {
            if (restoringHistory) return;
            if (scrollTimer) clearTimeout(scrollTimer);
            scrollTimer = setTimeout(rememberCurrentScroll, 120);
        }, { passive: true });
        window.addEventListener('pagehide', rememberCurrentScroll);
    }

    function readSavedPosition() {
        try {
            const saved = JSON.parse(sessionStorage.getItem(POSITION_KEY) || 'null');
            if (!saved || saved.href !== location.pathname + location.search) return null;
            if (!validTab(saved.tab)) return null;
            return saved;
        } catch (_) { return null; }
    }

    function saveCurrentPosition() {
        if (savedPosition || replayingPosition || restoringHistory) return;
        const tab = getActiveTabId();
        if (!validTab(tab)) return;
        try {
            sessionStorage.setItem(POSITION_KEY, JSON.stringify({
                href: location.pathname + location.search,
                tab: tab,
                path: navigationPath.slice(-8),
                scrollY: window.scrollY || 0,
                nestedScroll: nestedScroll
            }));
        } catch (_) {}
    }

    function schedulePositionSave() {
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(saveCurrentPosition, 100);
    }

    // Only replay navigation controls, never answers, submissions, game starts or recordings.
    function bindNestedNavigation() {
        document.addEventListener('click', function (event) {
            if (replayingPosition || restoringHistory || savedPosition) return;
            const tabId = getActiveTabId();
            const root = tabId && document.getElementById(tabId);
            if (!root || !event.target || !event.target.closest) return;

            const main = event.target.closest('.main-tab-btn[data-main-target]');
            if (main) {
                navigationPath = [];
                nestedScroll = {};
                schedulePositionSave();
                return;
            }

            const back = event.target.closest(BACK_TARGET_SELECTOR);
            if (back && root.contains(back)) {
                navigationPath.pop();
                schedulePositionSave();
                return;
            }

            const target = event.target.closest(NAV_TARGET_SELECTOR);
            if (!target || !root.contains(target) || target.closest('[role="dialog"], dialog')) return;
            const selector = getNavigationSelector(target, root);
            if (!selector) return;
            const step = { selector: selector, label: String(target.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 70) };
            const isTopFolder = !!target.closest('#vocab-folder-grid, #kiemtra-folder-grid, #entertainment-folder-grid');
            if (isTopFolder) navigationPath = [];
            const subTabs = target.closest('.kid-subtabs');
            if (subTabs && subTabs.id) {
                const prefix = '#' + cssEscape(subTabs.id) + ' > ';
                navigationPath = navigationPath.filter(function (entry) {
                    return !entry.selector.startsWith(prefix);
                });
            }
            if (!navigationPath.length || navigationPath[navigationPath.length - 1].selector !== selector) {
                navigationPath.push(step);
                navigationPath = navigationPath.slice(-8);
            }
            schedulePositionSave();
        }, true);

        // Capture scrolling in independent panels, not just the page scrollbar.
        document.addEventListener('scroll', function (event) {
            if (replayingPosition || savedPosition) return;
            const target = event.target;
            const tab = getActiveTabId();
            if (!(target instanceof Element) || !target.id || !tab ||
                !document.getElementById(tab).contains(target)) return;
            if (target.scrollHeight > target.clientHeight + 8) {
                nestedScroll[target.id] = target.scrollTop;
                const keys = Object.keys(nestedScroll);
                if (keys.length > 20) delete nestedScroll[keys[0]];
                schedulePositionSave();
            }
        }, { capture: true, passive: true });
    }

    function getNavigationSelector(target, root) {
        if (target.id) return '#' + cssEscape(target.id);
        const attrs = ['data-article-id', 'data-unit-id', 'data-topic-id', 'data-grade',
            'data-unit', 'data-series-id', 'data-stage', 'data-id', 'data-ent-series',
            'data-ent-grade', 'data-ent-unit'];
        for (const attr of attrs) {
            const value = target.getAttribute(attr);
            if (!value || !/^[\w:.-]{1,100}$/.test(value)) continue;
            const selector = '[' + attr + '="' + value + '"]';
            if (root.querySelectorAll(selector).length === 1) return '#' + cssEscape(root.id) + ' ' + selector;
        }
        // Last resort for dynamically generated folder cards with no ID.
        const segments = [];
        let el = target;
        for (let depth = 0; depth < 5 && el && el !== root; depth++) {
            const parent = el.parentElement;
            if (!parent) break;
            const siblings = Array.from(parent.children).filter(node => node.tagName === el.tagName);
            const position = siblings.indexOf(el) + 1;
            if (!position) return null;
            segments.unshift(el.tagName.toLowerCase() + ':nth-of-type(' + position + ')');
            if (parent.id) return '#' + cssEscape(parent.id) + ' > ' + segments.join(' > ');
            el = parent;
        }
        return null;
    }

    function restoreSavedPosition(position) {
        if (!position || !validTab(position.tab)) return;
        replayingPosition = true;
        navigationPath = [];
        nestedScroll = {};
        const steps = Array.isArray(position.path) ? position.path.slice(0, 8) : [];
        let index = 0;
        let retries = 0;
        const root = document.getElementById(position.tab);
        if (getActiveTabId() !== position.tab) restoreTab(position.tab, 0);

        function finish() {
            const restoreScroll = function () {
                window.scrollTo({ top: Math.max(0, Number(position.scrollY) || 0), left: 0, behavior: 'auto' });
                const areas = position.nestedScroll || {};
                Object.keys(areas).slice(0, 20).forEach(function (id) {
                    const node = document.getElementById(id);
                    if (node && root.contains(node)) node.scrollTop = Math.max(0, Number(areas[id]) || 0);
                });
            };
            restoreScroll();
            setTimeout(restoreScroll, 300);
            setTimeout(function () {
                restoreScroll();
                nestedScroll = Object.assign({}, position.nestedScroll || {});
                replayingPosition = false;
                rememberCurrentScroll();
            }, 900);
        }
        function next() {
            if (index >= steps.length) return finish();
            const step = steps[index];
            let target = null;
            try { target = document.querySelector(step.selector); } catch (_) {}
            if (!target || !root.contains(target) || !target.matches(NAV_TARGET_SELECTOR) ||
                !target.getClientRects().length) {
                if (++retries <= 35) return setTimeout(next, 120);
                return finish();
            }
            // Prevent an nth-child fallback from opening an unrelated item after list changes.
            const currentLabel = String(target.textContent || '').trim().replace(/\s+/g, ' ');
            if (step.label && step.selector.includes(':nth-of-type(') && currentLabel.slice(0, 25) !== step.label.slice(0, 25)) {
                return finish();
            }
            retries = 0;
            target.click();
            navigationPath.push(step);
            index += 1;
            setTimeout(next, 320);
        }
        setTimeout(next, 350);
    }

    function bindLoginIntent() {
        const form = document.getElementById('login-form');
        const google = document.getElementById('google-login-btn');
        if (form) form.addEventListener('submit', markHomeAfterLogin, true);
        if (google) google.addEventListener('click', markHomeAfterLogin, true);
        const logout = document.getElementById('logout-btn');
        if (logout) logout.addEventListener('click', function () {
            sessionStorage.removeItem(POSITION_KEY);
            navigationPath = [];
            nestedScroll = {};
        }, true);
    }

    function markHomeAfterLogin() {
        sessionStorage.setItem(FORCE_HOME_KEY, '1');
        sessionStorage.removeItem(POSITION_KEY);
    }

    function bindLoginVisibility() {
        const accountArea = document.getElementById('account-area');
        const nav = document.getElementById('ldd-tab-history-nav');
        if (!nav) return;

        const refresh = function () {
            const loggedIn = !accountArea || window.getComputedStyle(accountArea).display !== 'none';
            nav.classList.toggle('is-visible', loggedIn);

            const explicitLogin = sessionStorage.getItem(FORCE_HOME_KEY) === '1';
            const becameLoggedIn = loggedIn && !wasLoggedIn;
            if (becameLoggedIn && (explicitLogin || (freshContext && !savedPosition))) {
                sessionStorage.removeItem(FORCE_HOME_KEY);
                freshContext = false;
                resetToHome({ smooth: false });
            } else if (loggedIn && savedPosition) {
                const position = savedPosition;
                savedPosition = null;
                restoreSavedPosition(position);
            }
            wasLoggedIn = loggedIn;
        };

        if (accountArea) new MutationObserver(refresh).observe(accountArea, { attributes: true, attributeFilter: ['style', 'class'] });
        refresh();
    }

    function goToTab(tabId, options) {
        options = options || {};
        if (!validTab(tabId)) return false;
        const from = getActiveTabId();
        if (from === tabId) {
            if (options.scrollTop !== false) window.scrollTo({ top: 0, behavior: options.smooth === false ? 'auto' : 'smooth' });
            updateControls();
            return true;
        }

        const oldScroll = window.scrollY || 0;
        const trigger = document.querySelector('.main-tab-btn[data-main-target="' + cssEscape(tabId) + '"]');
        if (trigger) {
            trigger.click();
        } else {
            activatePanelDirect(tabId);
            if (!options.noHistory) pushTabState(tabId, oldScroll);
        }
        if (options.scrollTop !== false) requestAnimationFrame(function () { window.scrollTo({ top: 0, behavior: options.smooth === false ? 'auto' : 'smooth' }); });
        return true;
    }

    function resetToHome(options) {
        options = options || {};
        if (!validTab('tab-trang-chu')) return false;
        restoringHistory = true;
        pendingNavigation = null;
        navigationPath = [];
        nestedScroll = {};
        currentIndex = 0;
        maxIndex = 0;
        tabHistoryPath = [];
        historyExpanded = false;
        rememberTabHistoryEntry(0, 'tab-trang-chu');
        sessionStorage.setItem(STORAGE_MAX_INDEX, '0');
        activatePanelDirect('tab-trang-chu');
        history.replaceState({ lddNav: true, lddTab: 'tab-trang-chu', lddIndex: 0, lddScrollY: 0 }, '', window.location.href);
        window.scrollTo({ top: 0, left: 0, behavior: options.smooth ? 'smooth' : 'auto' });
        requestAnimationFrame(function () {
            restoringHistory = false;
            updateControls();
            saveCurrentPosition();
        });
        return true;
    }

    function exposeNavigationApi() {
        window.LDDNavigation = Object.assign({}, window.LDDNavigation || {}, {
            goToTab: goToTab,
            home: function () { return goToTab('tab-trang-chu'); },
            resetToHome: resetToHome,
            getActiveTab: getActiveTabId
        });
    }

    function restoreTab(tabId, scrollY) {
        restoringHistory = true;
        pendingNavigation = null;
        const trigger = document.querySelector('.main-tab-btn[data-main-target="' + cssEscape(tabId) + '"]');
        if (trigger && tabId !== 'tab-trang-chu') trigger.click();
        else activatePanelDirect(tabId);
        requestAnimationFrame(function () {
            window.scrollTo({ top: Math.max(0, scrollY || 0), left: 0, behavior: 'auto' });
            requestAnimationFrame(function () {
                restoringHistory = false;
                updateControls();
            });
        });
    }

    function activatePanelDirect(tabId) {
        document.querySelectorAll('.main-tab-content').forEach(function (panel) {
            panel.classList.toggle('active', panel.id === tabId);
        });
        document.querySelectorAll('.main-tab-btn[data-main-target]').forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.mainTarget === tabId);
        });
        document.querySelectorAll('.main-tab-dropdown-btn').forEach(function (btn) { btn.classList.remove('active'); });
    }

    function rememberCurrentScroll() {
        const state = history.state;
        if (!state || state.lddNav !== true) return;
        replaceCurrentState({ lddTab: getActiveTabId() || state.lddTab, lddScrollY: window.scrollY || 0 });
        saveCurrentPosition();
    }

    function replaceCurrentState(changes) {
        const oldState = history.state && history.state.lddNav === true ? history.state : {};
        history.replaceState(Object.assign({}, oldState, changes, {
            lddNav: true,
            lddIndex: Number.isFinite(oldState.lddIndex) ? oldState.lddIndex : currentIndex
        }), '', window.location.href);
    }

    function readTabHistoryPath() {
        try {
            const raw = JSON.parse(sessionStorage.getItem(TAB_HISTORY_PATH_KEY) || '[]');
            if (!Array.isArray(raw)) return [];
            const byIndex = new Map();
            raw.forEach(function (entry) {
                if (!entry || !Number.isInteger(entry.index) || entry.index < 0 || !validTab(entry.tab)) return;
                byIndex.set(entry.index, { index: entry.index, tab: entry.tab });
            });
            return Array.from(byIndex.values()).sort(function (a, b) { return a.index - b.index; }).slice(-60);
        } catch (_) {
            return [];
        }
    }

    function persistTabHistoryPath() {
        try {
            sessionStorage.setItem(TAB_HISTORY_PATH_KEY, JSON.stringify(tabHistoryPath.slice(-60)));
        } catch (_) {}
    }

    function rememberTabHistoryEntry(index, tabId) {
        if (!Number.isInteger(index) || index < 0 || !validTab(tabId)) return;
        const existing = tabHistoryPath.findIndex(function (entry) { return entry.index === index; });
        const entry = { index: index, tab: tabId };
        if (existing >= 0) tabHistoryPath[existing] = entry;
        else tabHistoryPath.push(entry);
        tabHistoryPath.sort(function (a, b) { return a.index - b.index; });
        if (tabHistoryPath.length > 60) tabHistoryPath = tabHistoryPath.slice(-60);
        persistTabHistoryPath();
    }

    function renderHistoryBreadcrumbs() {
        const list = document.getElementById('ldd-tab-history-list');
        if (!list) return;

        const entries = tabHistoryPath.slice().sort(function (a, b) { return a.index - b.index; });
        const currentTab = getActiveTabId();
        if (!entries.some(function (entry) { return entry.index === currentIndex; }) && validTab(currentTab)) {
            entries.push({ index: currentIndex, tab: currentTab });
            entries.sort(function (a, b) { return a.index - b.index; });
        }

        // The home icon is the permanent root shortcut, so do not repeat it as a text crumb.
        const steps = entries.filter(function (entry) {
            return !(entry.index === 0 && entry.tab === 'tab-trang-chu');
        });
        const previous = steps.filter(function (entry) { return entry.index < currentIndex; });
        const collapsed = historyExpanded ? [] : previous.slice(0, Math.max(0, previous.length - 2));
        const collapsedIndexes = new Set(collapsed.map(function (entry) { return entry.index; }));
        list.replaceChildren();

        if (collapsed.length) {
            const moreLi = document.createElement('li');
            moreLi.className = 'ldd-tab-history-item';
            const shell = document.createElement('span');
            const inner = document.createElement('span');
            inner.className = 'ldd-tab-history-inner';
            inner.innerHTML = '<span class="ldd-tab-history-sep" aria-hidden="true"><svg viewBox="0 0 10 10"><path d="M3.8 2 6.8 5l-3 3"/></svg></span>';
            const more = document.createElement('button');
            more.type = 'button';
            more.className = 'ldd-tab-history-more';
            more.setAttribute('data-history-more', '');
            more.setAttribute('aria-expanded', 'false');
            more.setAttribute('aria-label', 'Hiện ' + collapsed.length + ' bước lịch sử đã thu gọn');
            more.title = 'Hiện ' + collapsed.length + ' bước lịch sử đã thu gọn';
            more.textContent = '…';
            inner.appendChild(more);
            shell.appendChild(inner);
            moreLi.appendChild(shell);
            list.appendChild(moreLi);
        }

        steps.forEach(function (entry) {
            const item = document.createElement('li');
            const isCurrent = entry.index === currentIndex;
            const isFuture = entry.index > currentIndex;
            const isCollapsed = collapsedIndexes.has(entry.index);
            const isShut = isFuture || isCollapsed;
            item.className = 'ldd-tab-history-item' + (isShut ? ' is-shut' : '') + (isCurrent ? ' is-current' : '');
            item.inert = isShut;
            item.setAttribute('aria-hidden', String(isShut));

            const shell = document.createElement('span');
            const inner = document.createElement('span');
            inner.className = 'ldd-tab-history-inner';
            inner.innerHTML = '<span class="ldd-tab-history-sep" aria-hidden="true"><svg viewBox="0 0 10 10"><path d="M3.8 2 6.8 5l-3-3"/></svg></span>';

            if (isCurrent) {
                const current = document.createElement('span');
                current.className = 'ldd-tab-current';
                current.setAttribute('aria-current', 'page');
                current.textContent = TAB_LABELS[entry.tab] || 'LDD English';
                inner.appendChild(current);
            } else {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'ldd-tab-history-link';
                button.dataset.historyIndex = String(entry.index);
                button.textContent = TAB_LABELS[entry.tab] || 'LDD English';
                button.setAttribute('aria-label', 'Chuyển về tab ' + button.textContent);
                button.title = button.textContent;
                inner.appendChild(button);
            }

            shell.appendChild(inner);
            item.appendChild(shell);
            list.appendChild(item);
        });

        const home = document.getElementById('ldd-tab-home');
        if (home) {
            const isHome = currentTab === 'tab-trang-chu';
            home.classList.toggle('is-active', isHome);
            if (isHome) home.setAttribute('aria-current', 'page');
            else home.removeAttribute('aria-current');
        }
    }

    function updateControls() {
        const back = document.getElementById('ldd-tab-back');
        const forward = document.getElementById('ldd-tab-forward');
        const active = getActiveTabId();
        if (back) {
            back.disabled = currentIndex <= 0;
            back.setAttribute('aria-disabled', back.disabled ? 'true' : 'false');
        }
        if (forward) {
            forward.disabled = currentIndex >= maxIndex;
            forward.setAttribute('aria-disabled', forward.disabled ? 'true' : 'false');
        }
        renderHistoryBreadcrumbs();
    }

    function getActiveTabId() {
        const active = document.querySelector('.main-tab-content.active');
        return active ? active.id : null;
    }
    function validTab(tabId) {
        const el = tabId && document.getElementById(tabId);
        return !!(el && el.classList.contains('main-tab-content'));
    }
    function cssEscape(value) {
        if (window.CSS && typeof window.CSS.escape === 'function') return window.CSS.escape(value);
        return String(value).replace(/(["\\])/g, '\\$1');
    }
})();
