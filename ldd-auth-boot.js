/* LDD English — authenticated flagship boot sequence.
   The login screen stays untouched on failed auth/device checks. Once the app
   admits a user, keep this splash visible while the shell, tab foundations and
   saved theme are prepared. Heavy lesson datasets remain lazy by tab. */
(function () {
    'use strict';

    if (window.LDDAuthBoot) return;

    const MIN_SPLASH_MS = 1900;
    const GREETING_MS = 1050;
    const EXIT_MS = 540;
    const THEME_TIMEOUT_MS = 16000;
    const ACTIVE_GROUP_BY_PANEL = Object.freeze({
        'tab-tu-vung': 'tu-vung',
        'tab-ngu-phap': 'tu-vung',
        'tab-giai-tri': 'giai-tri',
        'tab-kiem-tra': 'kiem-tra',
        'tab-luyen-nghe': 'luyen-nghe',
        'tab-luyen-doc': 'luyen-doc',
        'tab-luyen-viet': 'luyen-viet',
        'tab-mat-goc': 'roadmap',
        'tab-di-lam': 'roadmap',
        'tab-ielts': 'roadmap',
        'tab-toeic': 'roadmap',
        'tab-thi-thpt': 'roadmap',
        'tab-thi-thcs': 'roadmap'
    });

    let runId = 0;
    let startedAt = 0;

    function get(id) {
        return document.getElementById(id);
    }

    function wait(ms) {
        return new Promise(function (resolve) {
            window.setTimeout(resolve, ms);
        });
    }

    function withTimeout(promise, ms, fallback) {
        return new Promise(function (resolve) {
            let settled = false;
            const timer = window.setTimeout(function () {
                if (settled) return;
                settled = true;
                resolve(fallback);
            }, ms);
            Promise.resolve(promise).then(function (value) {
                if (settled) return;
                settled = true;
                window.clearTimeout(timer);
                resolve(value);
            }, function () {
                if (settled) return;
                settled = true;
                window.clearTimeout(timer);
                resolve(fallback);
            });
        });
    }

    function displayName(user) {
        const metadata = user && user.user_metadata || {};
        const candidate = String(
            metadata.display_name ||
            metadata.full_name ||
            metadata.name ||
            (user && user.email ? String(user.email).split('@')[0] : '') ||
            'bạn'
        ).replace(/\s+/g, ' ').trim();
        return Array.from(candidate).slice(0, 34).join('') || 'bạn';
    }

    function setStatus(message) {
        const status = get('ldd-boot-subtitle');
        if (status) status.textContent = message;
    }

    function activeFeatureGroup() {
        const active = document.querySelector('#inside > .main-tab-content.active');
        return active && ACTIVE_GROUP_BY_PANEL[active.id] || null;
    }

    function isCurrent(id) {
        return id === runId;
    }

    function start(user) {
        runId += 1;
        startedAt = Date.now();

        const overlay = get('ldd-auth-boot');
        const auth = get('auth-container');
        const greeting = get('ldd-boot-greeting');

        document.body.classList.add('ldd-booting');
        if (auth) auth.classList.add('ldd-auth-launching');

        if (greeting) greeting.textContent = 'Xin chào, ' + displayName(user) + '!';
        setStatus('Đang chuẩn bị không gian học tập...');

        if (overlay) {
            overlay.classList.remove('is-greeting', 'is-finishing');
            overlay.setAttribute('aria-hidden', 'false');
            // Restart the intro cleanly if a session is replaced in this document.
            overlay.classList.remove('is-running');
            void overlay.offsetWidth;
            overlay.classList.add('is-running');
        }

        return runId;
    }

    async function waitForTheme() {
        const shop = window.LDDRewardShop;
        if (!shop || typeof shop.whenThemeReady !== 'function') {
            return { success: false, unavailable: true };
        }
        return withTimeout(shop.whenThemeReady(), THEME_TIMEOUT_MS, {
            success: false,
            timeout: true
        });
    }

    function revealApp(user, id) {
        if (!isCurrent(id)) return;
        const overlay = get('ldd-auth-boot');
        const inside = get('inside');
        const header = get('site-header');
        const auth = get('auth-container');

        if (inside) inside.classList.add('ldd-app-wake');
        if (header) header.classList.add('ldd-app-wake');
        if (overlay) {
            overlay.classList.add('is-finishing');
            overlay.setAttribute('aria-label', 'Đã sẵn sàng');
        }

        window.setTimeout(function () {
            if (!isCurrent(id)) return;
            if (overlay) {
                overlay.classList.remove('is-running', 'is-greeting', 'is-finishing');
                overlay.setAttribute('aria-hidden', 'true');
            }
            document.body.classList.remove('ldd-booting');
            if (auth) auth.classList.remove('ldd-auth-launching');
            window.setTimeout(function () {
                if (inside) inside.classList.remove('ldd-app-wake');
                if (header) header.classList.remove('ldd-app-wake');
            }, 650);
            document.dispatchEvent(new CustomEvent('ldd:auth-boot-complete', {
                detail: { userId: user && user.id || null }
            }));
        }, EXIT_MS);
    }

    async function finish(user, id) {
        const currentRun = id == null ? runId : id;
        if (!isCurrent(currentRun)) return;

        setStatus('Đang nạp giao diện và khung các mục học tập...');

        const lazy = window.LDDLazy;
        let resourceResult = null;
        if (lazy && typeof lazy.load === 'function') {
            const groups = ['app', 'parent-shells'];
            const activeGroup = activeFeatureGroup();
            if (activeGroup && !groups.includes(activeGroup)) groups.push(activeGroup);

            resourceResult = await withTimeout(
                Promise.allSettled(groups.map(function (name) {
                    return lazy.load(name);
                })),
                24000,
                { timeout: true }
            );
        }

        if (!isCurrent(currentRun)) return;

        if (resourceResult && resourceResult.timeout) {
            setStatus('Một số tài nguyên đang tải chậm; các mục còn lại sẽ tiếp tục nạp khi cần...');
        } else {
            setStatus('Đang áp dụng giao diện và trang phục của bạn...');
        }
        const theme = await waitForTheme();
        if (!isCurrent(currentRun)) return;

        if (theme && theme.success === false) {
            setStatus(theme.timeout
                ? 'Giao diện sẽ tiếp tục đồng bộ trong nền...'
                : 'Đang dùng giao diện mặc định cho phiên học này...');
        } else {
            setStatus('Mọi thứ đã sẵn sàng...');
        }

        const remaining = Math.max(0, startedAt + MIN_SPLASH_MS - Date.now());
        if (remaining) await wait(remaining);
        if (!isCurrent(currentRun)) return;

        const overlay = get('ldd-auth-boot');
        const greeting = get('ldd-boot-greeting');
        if (greeting) greeting.textContent = 'Xin chào, ' + displayName(user) + '!';
        if (overlay) overlay.classList.add('is-greeting');

        await wait(GREETING_MS);
        if (!isCurrent(currentRun)) return;
        revealApp(user, currentRun);
    }

    function cancel() {
        runId += 1;
        const overlay = get('ldd-auth-boot');
        const auth = get('auth-container');
        const inside = get('inside');
        const header = get('site-header');

        document.body.classList.remove('ldd-booting');
        if (overlay) {
            overlay.classList.remove('is-running', 'is-greeting', 'is-finishing');
            overlay.setAttribute('aria-hidden', 'true');
        }
        if (auth) auth.classList.remove('ldd-auth-launching');
        if (inside) inside.classList.remove('ldd-app-wake');
        if (header) header.classList.remove('ldd-app-wake');
    }

    window.LDDAuthBoot = Object.freeze({
        start: start,
        finish: finish,
        cancel: cancel
    });
})();