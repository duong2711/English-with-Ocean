/* LDD English — immediate conditional authenticated boot.
   Decide synchronously at auth success: skip only when the app and theme
   are already ready; otherwise show the intro before revealing the app. */
(function () {
    'use strict';

    if (window.LDDAuthBoot) return;

    const INTRO_LOGO_PHASE_MS = 2100;
    const INTRO_GREETING_PHASE_MS = 1350;
    const LOGIN_FLIP_PHASE_MS = 820;
    const LOGIN_REDUCED_FLIP_PHASE_MS = 180;
    const INTRO_FADE_IN_MS = 680;
    const LOGIN_CARD_HANDOFF_MS = 920;
    const RESOURCE_TIMEOUT_MS = 24000;
    const THEME_TIMEOUT_MS = 16000;
    const EXIT_MS = 520;

    let runId = 0;
    let introStartedRun = null;
    let loginTransitionStartedRun = null;
    let introPromise = Promise.resolve(true);
    let cancelIntroWait = null;
    let transitionScrimFadeTimer = null;
    let transitionCardHideTimer = null;

    function get(id) {
        return document.getElementById(id);
    }

    function clearLoginTransitionTimers() {
        if (transitionScrimFadeTimer != null) {
            window.clearTimeout(transitionScrimFadeTimer);
            transitionScrimFadeTimer = null;
        }
        if (transitionCardHideTimer != null) {
            window.clearTimeout(transitionCardHideTimer);
            transitionCardHideTimer = null;
        }
    }

    function loginFlipDuration() {
        return window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ? LOGIN_REDUCED_FLIP_PHASE_MS
            : LOGIN_FLIP_PHASE_MS;
    }

    function isLoginCardVisible() {
        const card = get('auth-container');
        if (!card || (card.style && card.style.display === 'none')) return false;
        if (typeof window.getComputedStyle === 'function') {
            const computed = window.getComputedStyle(card);
            if (computed && computed.display === 'none') return false;
        }
        return true;
    }

    function beginLoginCardTransition(id) {
        if (!isCurrent(id)) return false;
        const card = get('auth-container');
        const scrim = get('ldd-login-transition-scrim');
        if (!card || !scrim || !isLoginCardVisible()) return false;

        document.body.classList.add('ldd-login-transitioning');
        card.classList.remove('ldd-login-flipping');
        scrim.classList.remove('is-active');
        void scrim.offsetWidth;
        void card.offsetWidth;
        scrim.classList.add('is-active');
        card.classList.add('ldd-login-flipping');
        return true;
    }

    function waitIntroPhase(ms) {
        return new Promise(function (resolve) {
            let settled = false;
            let timer = null;

            function finish(completed) {
                if (settled) return;
                settled = true;
                if (cancelIntroWait === cancel) cancelIntroWait = null;
                resolve(completed);
            }

            function cancel() {
                if (timer != null) window.clearTimeout(timer);
                finish(false);
            }

            cancelIntroWait = cancel;
            timer = window.setTimeout(function () {
                finish(true);
            }, ms);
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

    function resourcesAlreadyReady(user) {
        const userId = user && user.id;
        const lazy = window.LDDLazy;
        const shop = window.LDDRewardShop;

        // Be conservative: skip only when both app bundles and this account's
        // theme have already completed. Any uncertainty means show the intro.
        return !!(
            userId &&
            lazy &&
            typeof lazy.isReady === 'function' &&
            lazy.isReady('app') === true &&
            lazy.isReady('parent-shells') === true &&
            shop &&
            typeof shop.isThemeReadyFor === 'function' &&
            shop.isThemeReadyFor(userId) === true
        );
    }

    async function playIntro(user, id, shouldFlipLoginCard) {
        if (!isCurrent(id)) return false;

        const overlay = get('ldd-auth-boot');
        const greeting = get('ldd-boot-greeting');

        if (greeting) greeting.textContent = 'Xin chào, ' + displayName(user) + '!';
        setStatus('Đang chuẩn bị không gian học tập...');

        // The actual login card is the front of the transition. Its reverse face
        // carries the same logo used by the flagship intro.
        const flipped = !!shouldFlipLoginCard && beginLoginCardTransition(id);
        if (flipped) {
            const flipCompleted = await waitIntroPhase(loginFlipDuration());
            if (!flipCompleted || !isCurrent(id)) return false;
            document.body.classList.remove('ldd-login-transitioning');
        } else {
            const loginCard = get('auth-container');
            if (loginCard) loginCard.style.display = 'none';
        }

        if (!isCurrent(id)) return false;
        document.body.classList.add('ldd-booting');

        if (overlay) {
            overlay.classList.remove('is-greeting', 'is-finishing', 'is-running');
            overlay.setAttribute('aria-hidden', 'false');
            overlay.setAttribute('aria-label', 'Đang chuẩn bị không gian học tập');
            void overlay.offsetWidth;
            // The transition scrim and logo face stay below this overlay during
            // its fade-in, then hand off to the unchanged intro animation.
            overlay.classList.add('is-running');
        }

        if (flipped) {
            const scrim = get('ldd-login-transition-scrim');
            transitionScrimFadeTimer = window.setTimeout(function () {
                if (!isCurrent(id)) return;
                if (scrim) scrim.classList.remove('is-active');
                transitionScrimFadeTimer = null;
            }, INTRO_FADE_IN_MS);

            const loginCard = get('auth-container');
            transitionCardHideTimer = window.setTimeout(function () {
                if (!isCurrent(id)) return;
                if (loginCard) {
                    loginCard.classList.remove('ldd-login-flipping');
                    loginCard.style.display = 'none';
                }
                loginTransitionStartedRun = null;
                transitionCardHideTimer = null;
            }, LOGIN_CARD_HANDOFF_MS);
        }

        const logoCompleted = await waitIntroPhase(INTRO_LOGO_PHASE_MS);
        if (!logoCompleted || !isCurrent(id)) return false;

        if (overlay) overlay.classList.add('is-greeting');

        const greetingCompleted = await waitIntroPhase(INTRO_GREETING_PHASE_MS);
        return greetingCompleted && isCurrent(id);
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
        document.body.classList.remove('ldd-boot-pending', 'ldd-booting', 'ldd-auth-pending', 'ldd-login-transitioning');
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

        if (inside) inside.classList.add('ldd-app-wake');
        if (header) header.classList.add('ldd-app-wake');

        if (overlay) {
            overlay.classList.add('is-finishing');
            overlay.setAttribute('aria-label', 'Đã sẵn sàng');
        }

        // Match the complete CSS exit transition; never remove the intro mid-fade.
        window.setTimeout(function () {
            if (!isCurrent(id)) return;
            if (overlay) {
                overlay.classList.remove('is-running', 'is-greeting', 'is-finishing');
                overlay.setAttribute('aria-hidden', 'true');
            }
            document.body.classList.remove('ldd-booting', 'ldd-auth-pending');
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

        const hasIntro = introStartedRun === currentRun;
        const intro = hasIntro ? introPromise : Promise.resolve(true);

        // If intro began, complete every phase even if resources finish early.
        // If readiness was already confirmed in start(), skip the intro entirely.
        await Promise.all([preparation, intro]);
        if (!isCurrent(currentRun)) return;

        if (!hasIntro) {
            dispatchReady(user);
            return;
        }

        revealApp(user, currentRun);
    }

    function start(user) {
        runId += 1;
        const id = runId;

        if (cancelIntroWait) cancelIntroWait();
        cancelIntroWait = null;
        clearLoginTransitionTimers();

        const overlay = get('ldd-auth-boot');
        const card = get('auth-container');
        const scrim = get('ldd-login-transition-scrim');
        if (card) card.classList.remove('ldd-login-flipping');
        if (scrim) scrim.classList.remove('is-active');
        document.body.classList.remove('ldd-boot-pending', 'ldd-booting', 'ldd-login-transitioning');
        document.body.classList.add('ldd-auth-pending');

        if (resourcesAlreadyReady(user)) {
            introStartedRun = null;
            loginTransitionStartedRun = null;
            introPromise = Promise.resolve(true);
            if (overlay) {
                overlay.classList.remove('is-running', 'is-greeting', 'is-finishing');
                overlay.setAttribute('aria-hidden', 'true');
            }
            return id;
        }

        introStartedRun = id;
        const shouldFlipLoginCard = isLoginCardVisible() && !!get('ldd-login-transition-scrim');
        loginTransitionStartedRun = shouldFlipLoginCard ? id : null;
        introPromise = playIntro(user, id, shouldFlipLoginCard);
        return id;
    }

    function isLoginTransitionPending(id) {
        return isCurrent(id) && loginTransitionStartedRun === id;
    }

    function cancel() {
        runId += 1;
        if (cancelIntroWait) cancelIntroWait();
        cancelIntroWait = null;
        clearLoginTransitionTimers();
        introStartedRun = null;
        loginTransitionStartedRun = null;
        introPromise = Promise.resolve(false);

        const overlay = get('ldd-auth-boot');
        const card = get('auth-container');
        const scrim = get('ldd-login-transition-scrim');
        if (card) card.classList.remove('ldd-login-flipping');
        if (scrim) scrim.classList.remove('is-active');
        document.body.classList.remove('ldd-boot-pending', 'ldd-booting', 'ldd-auth-pending', 'ldd-login-transitioning');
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
        cancel: cancel,
        isLoginTransitionPending: isLoginTransitionPending
    });
})();
