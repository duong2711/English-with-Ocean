/* LDD English — immediate conditional authenticated boot.
   Decide synchronously at auth success: skip only when the app and theme
   are already ready; otherwise show the intro before revealing the app. */
(function () {
    'use strict';

    if (window.LDDAuthBoot) return;

    const INTRO_LOGO_PHASE_MS = 2100;
    const INTRO_GREETING_PHASE_MS = 1350;
    const LOGIN_FLIP_PHASE_MS = 760;
    const LOGIN_REDUCED_FLIP_PHASE_MS = 180;
    const LOGIN_LOGO_MOVE_MS = 760;
    const LOGIN_REDUCED_LOGO_MOVE_MS = 190;
    const RESOURCE_TIMEOUT_MS = 24000;
    const THEME_TIMEOUT_MS = 16000;
    const EXIT_MS = 520;

    let runId = 0;
    let introStartedRun = null;
    let loginTransitionStartedRun = null;
    let introPromise = Promise.resolve(true);
    let cancelIntroWait = null;
    let transitionCardAnimation = null;
    let transitionCardElement = null;
    let transitionCardOriginalStyles = null;
    const LOGIN_CARD_STYLE_PROPERTIES = [
        'position', 'left', 'top', 'width', 'height', 'maxWidth', 'maxHeight',
        'margin', 'padding', 'opacity', 'zIndex', 'pointerEvents',
        'transformOrigin', 'willChange', 'transition'
    ];

    function get(id) {
        return document.getElementById(id);
    }

    function restoreLoginCardTransition(hideCard) {
        if (transitionCardAnimation && typeof transitionCardAnimation.cancel === 'function') {
            try { transitionCardAnimation.cancel(); } catch (_) {}
        }
        transitionCardAnimation = null;

        const card = transitionCardElement || get('auth-container');
        if (card && card.style && transitionCardOriginalStyles) {
            LOGIN_CARD_STYLE_PROPERTIES.forEach(function (property) {
                card.style[property] = transitionCardOriginalStyles[property] || '';
            });
        }
        if (card && card.classList) {
            card.classList.remove('ldd-login-flipping', 'ldd-login-logo-ready', 'ldd-login-logo-finishing');
        }
        if (hideCard && card && card.style) card.style.display = 'none';

        transitionCardElement = null;
        transitionCardOriginalStyles = null;
    }

    function prefersReducedMotion() {
        return !!(window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function loginFlipDuration() {
        return prefersReducedMotion()
            ? LOGIN_REDUCED_FLIP_PHASE_MS
            : LOGIN_FLIP_PHASE_MS;
    }

    function loginLogoMoveDuration() {
        return prefersReducedMotion()
            ? LOGIN_REDUCED_LOGO_MOVE_MS
            : LOGIN_LOGO_MOVE_MS;
    }

    function nextAnimationFrame() {
        return new Promise(function (resolve) {
            const requestFrame = window.requestAnimationFrame || function (callback) {
                return window.setTimeout(callback, 16);
            };
            requestFrame(resolve);
        });
    }

    function showIntroOverlay(id) {
        if (!isCurrent(id)) return null;
        const overlay = get('ldd-auth-boot');
        const scrim = get('ldd-login-transition-scrim');
        const usesSharedBackdrop = !!(scrim && scrim.classList.contains('is-active'));
        document.body.classList.remove('ldd-login-transitioning');
        document.body.classList.add('ldd-booting');
        if (overlay) {
            overlay.classList.remove('is-greeting', 'is-finishing', 'is-running', 'is-login-logo', 'is-shared-backdrop');
            if (usesSharedBackdrop) overlay.classList.add('is-shared-backdrop');
            overlay.setAttribute('aria-hidden', 'false');
            overlay.setAttribute('aria-label', 'Đang chuẩn bị không gian học tập');
            void overlay.offsetWidth;
            overlay.classList.add('is-running');
        }
        return overlay;
    }

    async function animateLoginCardToLogo(id) {
        if (!isCurrent(id)) return false;

        const card = get('auth-container');
        if (!card) return !!showIntroOverlay(id);

        const overlay = showIntroOverlay(id);
        if (!overlay) return false;
        overlay.classList.add('is-login-logo');

        const targetMark = overlay.querySelector
            ? overlay.querySelector('.ldd-boot-mark')
            : null;
        if (!targetMark || typeof targetMark.getBoundingClientRect !== 'function' ||
            typeof card.getBoundingClientRect !== 'function') {
            card.classList.remove('ldd-login-flipping');
            card.classList.add('ldd-login-logo-ready');
            loginTransitionStartedRun = null;
            return true;
        }

        const from = card.getBoundingClientRect();
        const to = targetMark.getBoundingClientRect();
        if (!from || !to || !to.width || !to.height) {
            card.classList.remove('ldd-login-flipping');
            card.classList.add('ldd-login-logo-ready');
            loginTransitionStartedRun = null;
            return true;
        }

        transitionCardElement = card;
        transitionCardOriginalStyles = {};
        LOGIN_CARD_STYLE_PROPERTIES.forEach(function (property) {
            transitionCardOriginalStyles[property] = card.style[property] || '';
        });

        // Move the original login card itself. No cloned logo or extra DOM node is created.
        const scale = 0.955;
        const startWidth = from.width / scale;
        const startHeight = from.height / scale;
        const endWidth = to.width / scale;
        const endHeight = to.height / scale;
        const start = {
            left: from.left - ((1 - scale) * startWidth / 2),
            top: from.top - ((1 - scale) * startHeight / 2),
            width: startWidth,
            height: startHeight
        };
        const end = {
            left: to.left - ((1 - scale) * endWidth / 2),
            top: to.top - ((1 - scale) * endHeight / 2),
            width: endWidth,
            height: endHeight
        };
        const toCss = function (rect) {
            return {
                left: rect.left + 'px',
                top: rect.top + 'px',
                width: rect.width + 'px',
                height: rect.height + 'px'
            };
        };

        Object.assign(card.style, {
            position: 'fixed',
            left: start.left + 'px',
            top: start.top + 'px',
            width: start.width + 'px',
            height: start.height + 'px',
            maxWidth: 'none',
            maxHeight: 'none',
            margin: '0',
            padding: '0',
            opacity: '1',
            zIndex: '2147483647',
            pointerEvents: 'none',
            transformOrigin: 'center center',
            willChange: 'left, top, width, height, opacity'
        });
        card.classList.remove('ldd-login-flipping');
        card.classList.add('ldd-login-logo-ready');
        void card.offsetWidth;

        const duration = loginLogoMoveDuration();
        if (typeof card.animate === 'function') {
            transitionCardAnimation = card.animate([
                toCss(start),
                toCss(end)
            ], {
                duration: duration,
                easing: 'cubic-bezier(.16,1,.3,1)',
                fill: 'forwards'
            });
        } else {
            card.style.transition = 'left ' + duration + 'ms cubic-bezier(.16,1,.3,1), top ' + duration + 'ms cubic-bezier(.16,1,.3,1), width ' + duration + 'ms cubic-bezier(.16,1,.3,1), height ' + duration + 'ms cubic-bezier(.16,1,.3,1)';
            void card.offsetWidth;
            Object.assign(card.style, toCss(end));
        }

        const completed = await waitIntroPhase(duration);
        if (!completed || !isCurrent(id)) return false;

        Object.assign(card.style, toCss(end));
        if (transitionCardAnimation && typeof transitionCardAnimation.cancel === 'function') {
            try { transitionCardAnimation.cancel(); } catch (_) {}
        }
        transitionCardAnimation = null;
        card.style.transition = transitionCardOriginalStyles.transition || '';
        card.style.willChange = transitionCardOriginalStyles.willChange || '';
        loginTransitionStartedRun = null;
        return true;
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

        const flipped = !!shouldFlipLoginCard && beginLoginCardTransition(id);
        if (flipped) {
            const flipCompleted = await waitIntroPhase(loginFlipDuration());
            if (!flipCompleted || !isCurrent(id)) return false;
            await nextAnimationFrame();
            if (!isCurrent(id)) return false;
            const handoffCompleted = await animateLoginCardToLogo(id);
            if (!handoffCompleted || !isCurrent(id)) return false;
        } else {
            const loginCard = get('auth-container');
            if (loginCard) loginCard.style.display = 'none';
            if (!showIntroOverlay(id)) return false;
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
        const scrim = get('ldd-login-transition-scrim');
        if (scrim) scrim.classList.remove('is-active', 'is-finishing');
        if (overlay) {
            overlay.classList.remove('is-running', 'is-greeting', 'is-finishing', 'is-login-logo', 'is-shared-backdrop');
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
        const card = get('auth-container');

        if (inside) inside.classList.add('ldd-app-wake');
        if (header) header.classList.add('ldd-app-wake');

        if (overlay) {
            overlay.classList.add('is-finishing');
            overlay.setAttribute('aria-label', 'Đã sẵn sàng');
        }
        const scrim = get('ldd-login-transition-scrim');
        if (scrim && scrim.classList.contains('is-active')) {
            scrim.classList.add('is-finishing');
        }
        if (card && card.classList.contains('ldd-login-logo-ready')) {
            card.classList.add('ldd-login-logo-finishing');
        }

        // Match the complete CSS exit transition; never remove the intro mid-fade.
        window.setTimeout(function () {
            if (!isCurrent(id)) return;
            if (overlay) {
                overlay.classList.remove('is-running', 'is-greeting', 'is-finishing', 'is-login-logo', 'is-shared-backdrop');
                overlay.setAttribute('aria-hidden', 'true');
            }
            if (scrim) scrim.classList.remove('is-active', 'is-finishing');
            if (card && card.classList.contains('ldd-login-logo-ready')) restoreLoginCardTransition(true);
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
        restoreLoginCardTransition(false);

        const overlay = get('ldd-auth-boot');
        const card = get('auth-container');
        const scrim = get('ldd-login-transition-scrim');
        if (card) card.classList.remove('ldd-login-flipping');
        if (scrim) scrim.classList.remove('is-active', 'is-finishing');
        if (overlay) overlay.classList.remove('is-login-logo', 'is-shared-backdrop');
        document.body.classList.remove('ldd-boot-pending', 'ldd-booting', 'ldd-login-transitioning');
        document.body.classList.add('ldd-auth-pending');

        if (resourcesAlreadyReady(user)) {
            introStartedRun = null;
            loginTransitionStartedRun = null;
            introPromise = Promise.resolve(true);
            if (overlay) {
                overlay.classList.remove('is-running', 'is-greeting', 'is-finishing', 'is-login-logo', 'is-shared-backdrop');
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
        restoreLoginCardTransition(false);
        introStartedRun = null;
        loginTransitionStartedRun = null;
        introPromise = Promise.resolve(false);

        const overlay = get('ldd-auth-boot');
        const card = get('auth-container');
        const scrim = get('ldd-login-transition-scrim');
        if (card) card.classList.remove('ldd-login-flipping');
        if (scrim) scrim.classList.remove('is-active', 'is-finishing');
        if (overlay) overlay.classList.remove('is-login-logo', 'is-shared-backdrop');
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
