/* LDD English — conditional authenticated boot.
   Keep the app hidden while its foundation and saved theme are prepared.
   Skip the splash entirely when everything is ready quickly. */
(function () {
    'use strict';

    if (window.LDDAuthBoot) return;

    const INTRO_DELAY_MS = 240;
    const INTRO_LOGO_PHASE_MS = 2100;
    const INTRO_GREETING_PHASE_MS = 1350;
    const RESOURCE_TIMEOUT_MS = 24000;
    const THEME_TIMEOUT_MS = 16000;
    const EXIT_MS = 320;

    let runId = 0;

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

    function isCurrent(id) {
        return id === runId;
    }

    async function playIntro(user, id) {
        if (!isCurrent(id)) return false;

        const overlay = get('ldd-auth-boot');
        const greeting = get('ldd-boot-greeting');

        document.body.classList.remove('ldd-boot-pending');
        document.body.classList.add('ldd-booting');

        if (greeting) greeting.textContent = 'Xin chào, ' + displayName(user) + '!';
        setStatus('Đang hoàn tất chuẩn bị không gian học tập...');

        if (overlay) {
            overlay.classList.remove('is-greeting', 'is-finishing', 'is-running');
            overlay.setAttribute('aria-hidden', 'false');
            void overlay.offsetWidth;
            // Start with the complete logo/title/progress phase. Do not switch to
            // the greeting phase until the opening animation has fully played.
            overlay.classList.add('is-running');
        }

        await wait(INTRO_LOGO_PHASE_MS);
        if (!isCurrent(id)) return false;

        if (overlay) overlay.classList.add('is-greeting');
        await wait(INTRO_GREETING_PHASE_MS);
        return isCurrent(id);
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

    function dispatchReady(user) {
        document.body.classList.remove('ldd-boot-pending', 'ldd-booting');
        const overlay = get('ldd-auth-boot');
        if (overlay) {
            overlay.classList.remove('is-running', 'is-greeting', 'is-finishing');
            overlay.setAttribute('aria-hidden', 'true');
        }
        document.dispatchEvent(new CustomEvent('ldd:auth-boot-complete', {
            detail: { userId: user && user.id || null }
        }));
    }

    function revealApp(user, id) {
        if (!isCurrent(id)) return;

        const overlay = get('ldd-auth-boot');
        const inside = get('inside');
        const header = get('site-header');

        document.body.classList.remove('ldd-boot-pending');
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

        const preparation = (async function () {
            setStatus('Đang nạp giao diện và khung các mục học tập...');

            const lazy = window.LDDLazy;
            let resourceResult = null;
            if (lazy && typeof lazy.load === 'function') {
                // Load only the shared app foundation and lightweight parent shells.
                // Lesson datasets, exams and games remain lazy until their tab is opened.
                const groups = ['app', 'parent-shells'];
                resourceResult = await withTimeout(
                    Promise.allSettled(groups.map(function (name) {
                        return lazy.load(name);
                    })),
                    RESOURCE_TIMEOUT_MS,
                    { timeout: true }
                );
            }

            if (!isCurrent(currentRun)) return null;

            if (resourceResult && resourceResult.timeout) {
                setStatus('Một số tài nguyên đang tải chậm; các mục còn lại sẽ tiếp tục nạp khi cần...');
            } else {
                setStatus('Đang áp dụng giao diện và trang phục của bạn...');
            }

            const theme = await waitForTheme();
            if (!isCurrent(currentRun)) return null;

            if (theme && theme.success === false) {
                setStatus(theme.timeout
                    ? 'Giao diện sẽ tiếp tục đồng bộ trong nền...'
                    : 'Đang dùng giao diện mặc định cho phiên học này...');
            } else {
                setStatus('Mọi thứ đã sẵn sàng...');
            }

            return { resourceResult: resourceResult, theme: theme };
        })();

        // Give fast cached sessions a short grace window. If preparation wins,
        // reveal the app directly without ever displaying the splash.
        const first = await Promise.race([
            preparation.then(function (result) {
                return { ready: true, result: result };
            }),
            wait(INTRO_DELAY_MS).then(function () {
                return { ready: false };
            })
        ]);

        if (!isCurrent(currentRun)) return;

        if (first.ready) {
            dispatchReady(user);
            return;
        }

        // Once the intro starts, play both phases to completion even if all
        // resources become ready halfway through. If preparation is slower,
        // keep the completed greeting visible until it is ready.
        const intro = playIntro(user, currentRun);
        await Promise.all([preparation, intro]);
        if (!isCurrent(currentRun)) return;
        revealApp(user, currentRun);
    }

    function start() {
        runId += 1;

        const overlay = get('ldd-auth-boot');
        document.body.classList.remove('ldd-booting');
        document.body.classList.add('ldd-boot-pending');

        if (overlay) {
            overlay.classList.remove('is-running', 'is-greeting', 'is-finishing');
            overlay.setAttribute('aria-hidden', 'true');
        }

        return runId;
    }

    function cancel() {
        runId += 1;
        const overlay = get('ldd-auth-boot');

        document.body.classList.remove('ldd-boot-pending', 'ldd-booting');
        if (overlay) {
            overlay.classList.remove('is-running', 'is-greeting', 'is-finishing');
            overlay.setAttribute('aria-hidden', 'true');
        }
        const inside = get('inside');
        const header = get('site-header');
        if (inside) inside.classList.remove('ldd-app-wake');
        if (header) header.classList.remove('ldd-app-wake');
    }

    window.LDDAuthBoot = Object.freeze({
        start: start,
        finish: finish,
        cancel: cancel
    });
})();
