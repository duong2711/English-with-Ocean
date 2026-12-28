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
    const LOGIN_LOGO_FLIGHT_MS = 760;
    const LOGIN_REDUCED_LOGO_FLIGHT_MS = 190;
    const RESOURCE_TIMEOUT_MS = 24000;
    const THEME_TIMEOUT_MS = 16000;
    const EXIT_MS = 520;

    let runId = 0;
    let introStartedRun = null;
    let loginTransitionStartedRun = null;
    let introPromise = Promise.resolve(true);
    let cancelIntroWait = null;
    let transitionFlightImage = null;
    let transitionFlightAnimation = null;

    function get(id) {
        return document.getElementById(id);
    }

    function removeLoginFlightImage() {
        if (transitionFlightAnimation && typeof transitionFlightAnimation.cancel === 'function') {
            try { transitionFlightAnimation.cancel(); } catch (_) {}
        }
        transitionFlightAnimation = null;
        if (transitionFlightImage) {
            if (typeof transitionFlightImage.remove === 'function') {
                transitionFlightImage.remove();
            } else if (transitionFlightImage.parentNode) {
                transitionFlightImage.parentNode.removeChild(transitionFlightImage);
            }
        }
        transitionFlightImage = null;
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

    function loginLogoFlightDuration() {
        return prefersReducedMotion()
            ? LOGIN_REDUCED_LOGO_FLIGHT_MS
            : LOGIN_LOGO_FLIGHT_MS;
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
        // Enter booting before leaving login-transitioning so the dark canvas is continuous.
        document.body.classList.add('ldd-booting');
        document.body.classList.remove('ldd-login-transitioning');
        if (overlay) {
            overlay.classList.remove('is-greeting', 'is-finishing', 'is-running', 'is-logo-flight', 'is-logo-arrived', 'is-shared-backdrop');
            if (usesSharedBackdrop) overlay.classList.add('is-shared-backdrop');
            overlay.setAttribute('aria-hidden', 'false');
            overlay.setAttribute('aria-label', 'Đang chuẩn bị không gian học tập');
            void overlay.offsetWidth;
            overlay.classList.add('is-running');
        }
        return overlay;
    }

    async function animateLoginLogoHandoff(id) {
        if (!isCurrent(id)) return false;

        const card = get('auth-container');
        const sourceImage = card && card.querySelector
            ? card.querySelector('.ldd-login-flip-back img')
            : null;
        const overlay = showIntroOverlay(id);
        if (!overlay) return false;
        overlay.classList.add('is-logo-flight');

        const targetMark = overlay.querySelector
            ? overlay.querySelector('.ldd-boot-mark')
            : null;
        const targetImage = targetMark && targetMark.querySelector
            ? targetMark.querySelector('img')
            : null;

        if (!sourceImage || !targetImage || typeof sourceImage.getBoundingClientRect !== 'function' ||
            typeof targetImage.getBoundingClientRect !== 'function') {
            if (card) {
                card.classList.remove('ldd-login-flipping');
                card.style.display = 'none';
            }
            overlay.classList.remove('is-logo-flight');
            overlay.classList.add('is-logo-arrived');
            if (targetMark && targetMark.classList) targetMark.classList.add('is-logo-ready');
            loginTransitionStartedRun = null;
            return true;
        }

        const from = sourceImage.getBoundingClientRect();
        const to = targetImage.getBoundingClientRect();
        const flight = sourceImage.cloneNode(true);
        flight.id = 'ldd-login-flight-logo';
        flight.className = 'ldd-login-flight-logo';
        if (flight.setAttribute) {
            flight.setAttribute('aria-hidden', 'true');
            flight.setAttribute('alt', '');
        }
        if (flight.removeAttribute) {
            flight.removeAttribute('onload');
            flight.removeAttribute('onerror');
        }
        Object.assign(flight.style, {
            position: 'fixed',
            left: from.left + 'px',
            top: from.top + 'px',
            width: from.width + 'px',
            height: from.height + 'px',
            maxWidth: 'none',
            maxHeight: 'none',
            margin: '0',
            padding: '0',
            objectFit: 'contain',
            opacity: '1',
            pointerEvents: 'none',
            transformOrigin: '0 0',
            transform: 'translate3d(0px, 0px, 0) scale(1, 1)',
            willChange: 'transform'
        });
        document.body.appendChild(flight);
        transitionFlightImage = flight;

        const dx = to.left - from.left;
        const dy = to.top - from.top;
        const sx = from.width ? to.width / from.width : 1;
        const sy = from.height ? to.height / from.height : 1;
        const destinationTransform = 'translate3d(' + dx + 'px, ' + dy + 'px, 0) scale(' + sx + ', ' + sy + ')';
        const duration = loginLogoFlightDuration();

        if (typeof flight.animate === 'function') {
            transitionFlightAnimation = flight.animate([
                { transform: 'translate3d(0px, 0px, 0) scale(1, 1)' },
                { transform: destinationTransform }
            ], {
                duration: duration,
                easing: 'cubic-bezier(.16,1,.3,1)',
                fill: 'forwards'
            });
        } else {
            flight.style.transition = 'transform ' + duration + 'ms cubic-bezier(.16,1,.3,1)';
            void flight.offsetWidth;
            const requestFrame = window.requestAnimationFrame || function (callback) {
                return window.setTimeout(callback, 16);
            };
            requestFrame(function () {
                if (isCurrent(id)) flight.style.transform = destinationTransform;
            });
        }

        if (card) {
            card.classList.remove('ldd-login-flipping');
            card.style.display = 'none';
        }
        loginTransitionStartedRun = null;

        const completed = await waitIntroPhase(duration);
        if (!completed || !isCurrent(id)) {
            removeLoginFlightImage();
            return false;
        }

        removeLoginFlightImage();
        overlay.classList.remove('is-logo-flight');
        overlay.classList.add('is-logo-arrived');
        if (targetMark && targetMark.classList) targetMark.classList.add('is-logo-ready');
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
            lazy.isReady('roadmap') === true &&
            lazy.isReady('luyen-nghe') === true &&
            (!get('ldd-site-background-skin-layer') || lazy.isReady('backgrounds') === true) &&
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
            const handoffCompleted = await animateLoginLogoHandoff(id);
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
        return withTimeout(Promise.resolve().then(function () {
            return shop.whenThemeReady();
        }).then(function (theme) {
            // Only an equipped, visible background needs the web components
            // before reveal. Keep this wait inside the existing theme timeout.
            if (get('ldd-site-background-skin-layer') && window.LDDLazy?.load) {
                return window.LDDLazy.load('backgrounds').then(function () { return theme; });
            }
            return theme;
        }), THEME_TIMEOUT_MS, {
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
            overlay.classList.remove('is-running', 'is-greeting', 'is-finishing', 'is-logo-flight', 'is-logo-arrived', 'is-shared-backdrop');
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
        const footer = get('site-footer');

        if (inside) inside.classList.add('ldd-app-wake');
        if (header) header.classList.add('ldd-app-wake');
        if (footer) footer.classList.add('ldd-app-wake');

        if (overlay) {
            overlay.classList.add('is-finishing');
            overlay.setAttribute('aria-label', 'Đã sẵn sàng');
        }
        const scrim = get('ldd-login-transition-scrim');
        if (scrim && scrim.classList.contains('is-active')) {
            scrim.classList.add('is-finishing');
        }

        // Match the complete CSS exit transition; never remove the intro mid-fade.
        window.setTimeout(function () {
            if (!isCurrent(id)) return;
            if (overlay) {
                overlay.classList.remove('is-running', 'is-greeting', 'is-finishing', 'is-logo-flight', 'is-logo-arrived', 'is-shared-backdrop');
                overlay.setAttribute('aria-hidden', 'true');
            }
            if (scrim) scrim.classList.remove('is-active', 'is-finishing');
            document.body.classList.remove('ldd-booting', 'ldd-auth-pending');
            window.setTimeout(function () {
                if (!isCurrent(id)) return;
                if (inside) inside.classList.remove('ldd-app-wake');
                if (header) header.classList.remove('ldd-app-wake');
                if (footer) footer.classList.remove('ldd-app-wake');
            }, 650);
            document.dispatchEvent(new CustomEvent('ldd:auth-boot-complete', {
                detail: { userId: user && user.id || null }
            }));
        }, EXIT_MS);
    }

    // Coalesce duplicate completion calls for the same authenticated boot.
    // A new start/cancel increments runId, so it never reuses an older run.
    let finishingRun = null;
    let finishingPromise = null;

    function finish(user, id) {
        const currentRun = id == null ? runId : id;
        if (!isCurrent(currentRun)) return Promise.resolve();
        if (finishingRun === currentRun && finishingPromise) return finishingPromise;
        finishingRun = currentRun;
        finishingPromise = Promise.resolve().then(function () {
            return finishOnce(user, currentRun);
        });
        return finishingPromise;
    }

    // The five roadmap tabs ship as inert markup (ldd-tab-mount.js) so the login
    // page stays light; build them as soon as a session exists, before the app shows.
    function ensureRoadmapTabsMounted() {
        const mounter = window.LDDTabMount;
        if (mounter && typeof mounter.mountAll === 'function') {
            try { mounter.mountAll(); } catch (error) { console.error('[LDD boot] tab mount', error); }
        }
    }

    async function finishOnce(user, id) {
        const currentRun = id == null ? runId : id;
        if (!isCurrent(currentRun)) return;
        ensureRoadmapTabsMounted();

        // Only bypass preparation when all four groups and this user's theme
        // are confirmed ready, and no intro has started for this run.
        if (introStartedRun !== currentRun && resourcesAlreadyReady(user)) {
            dispatchReady(user);
            return;
        }

        const preparation = (async function () {
            setStatus('Đang nạp giao diện và khung các mục học tập...');

            const lazy = window.LDDLazy;
            let resourceResult = null;
            if (lazy && typeof lazy.load === 'function') {
                // The four skill tabs (Nghe/Noi/Doc/Viet) must already show their roadmap
                // hub on the first visit, so its script and the listening curriculum are
                // part of the intro instead of loading when a tab is opened.
                const groups = ['app', 'parent-shells', 'roadmap', 'luyen-nghe'];
                resourceResult = await withTimeout(
                    Promise.allSettled(groups.map(function (name) {
                        return Promise.resolve().then(function () {
                            return lazy.load(name);
                        });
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
        removeLoginFlightImage();

        const overlay = get('ldd-auth-boot');
        const card = get('auth-container');
        const scrim = get('ldd-login-transition-scrim');
        if (card) card.classList.remove('ldd-login-flipping');
        if (scrim) scrim.classList.remove('is-active', 'is-finishing');
        if (overlay) overlay.classList.remove('is-logo-flight', 'is-logo-arrived', 'is-shared-backdrop');
        document.body.classList.remove('ldd-boot-pending', 'ldd-booting', 'ldd-login-transitioning');
        document.body.classList.add('ldd-auth-pending');
        ['inside', 'site-header', 'site-footer'].forEach(function (name) {
            const element = get(name);
            if (element) element.classList.remove('ldd-app-wake');
        });

        if (resourcesAlreadyReady(user)) {
            ensureRoadmapTabsMounted();
            introStartedRun = null;
            loginTransitionStartedRun = null;
            introPromise = Promise.resolve(true);
            if (overlay) {
                overlay.classList.remove('is-running', 'is-greeting', 'is-finishing', 'is-shared-backdrop');
                overlay.setAttribute('aria-hidden', 'true');
            }
            return id;
        }

        // Let the intro's first frame start before the one-time tab build.
        window.setTimeout(ensureRoadmapTabsMounted, 0);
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
        removeLoginFlightImage();
        introStartedRun = null;
        loginTransitionStartedRun = null;
        introPromise = Promise.resolve(false);

        const overlay = get('ldd-auth-boot');
        const card = get('auth-container');
        const scrim = get('ldd-login-transition-scrim');
        if (card) card.classList.remove('ldd-login-flipping');
        if (scrim) scrim.classList.remove('is-active', 'is-finishing');
        if (overlay) overlay.classList.remove('is-logo-flight', 'is-logo-arrived', 'is-shared-backdrop');
        document.body.classList.remove('ldd-boot-pending', 'ldd-booting', 'ldd-auth-pending', 'ldd-login-transitioning');
        if (overlay) {
            overlay.classList.remove('is-running', 'is-greeting', 'is-finishing');
            overlay.setAttribute('aria-hidden', 'true');
        }
        const inside = get('inside');
        const header = get('site-header');
        const footer = get('site-footer');
        if (inside) inside.classList.remove('ldd-app-wake');
        if (header) header.classList.remove('ldd-app-wake');
        if (footer) footer.classList.remove('ldd-app-wake');
    }

    window.LDDAuthBoot = Object.freeze({
        start: start,
        finish: finish,
        cancel: cancel,
        isLoginTransitionPending: isLoginTransitionPending
    });
})();
