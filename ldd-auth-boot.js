/* LDD English — authenticated boot gate.
   The app is revealed only after every student tab bundle, the teacher bundle
   when applicable, and the signed-in account theme have finished loading. */
(function () {
    'use strict';

    if (window.LDDAuthBoot) return;

    const INTRO_LOGO_PHASE_MS = 2100;
    const INTRO_GREETING_PHASE_MS = 1350;
    const LOGIN_FLIP_PHASE_MS = 760;
    const LOGIN_REDUCED_FLIP_PHASE_MS = 180;
    const LOGIN_LOGO_FLIGHT_MS = 760;
    const LOGIN_REDUCED_LOGO_FLIGHT_MS = 190;
    const RESOURCE_TIMEOUT_MS = 90000;
    const THEME_TIMEOUT_MS = 30000;
    const STUDENT_RESOURCE_GROUPS = Object.freeze([
        'app', 'parent-shells', 'tu-vung', 'giai-tri', 'kiem-tra',
        'luyen-nghe', 'luyen-doc', 'luyen-viet', 'roadmap'
    ]);
    const TEACHER_EMAIL = 'lddbaiu@gmail.com';
    const TEACHER_USER_ID = 'b30200bf-9cb9-4d95-93c7-d710545946cd';
    const RESOURCE_LABELS = Object.freeze({
        'app': 'khung ứng dụng và tài khoản',
        'parent-shells': 'giao diện các khu vực học tập',
        'tu-vung': 'từ vựng và ngữ pháp',
        'giai-tri': 'phim ảnh và trò chơi',
        'kiem-tra': 'bài kiểm tra và chấm điểm',
        'luyen-nghe': 'chương trình luyện nghe',
        'luyen-doc': 'luyện đọc và tin tức',
        'luyen-viet': 'luyện viết và dữ liệu học tập',
        'roadmap': 'lộ trình và công cụ học tập',
        'teacher': 'công cụ quản lý giảng dạy'
    });
    const EXIT_MS = 520;

    let runId = 0;
    let introStartedRun = null;
    let loginTransitionStartedRun = null;
    let introPromise = Promise.resolve(true);
    let cancelIntroWait = null;
    let transitionFlightImage = null;
    let transitionFlightAnimation = null;
    const preparationCancelResolvers = new Map();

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

    function withTimeout(promise, ms, fallback, onTimeout, cancelPromise) {
        return new Promise(function (resolve) {
            let settled = false;
            const timer = window.setTimeout(function () {
                if (settled) return;
                if (typeof onTimeout === 'function') {
                    try { onTimeout(); } catch (_) {}
                }
                finish(fallback);
            }, ms);

            function finish(value) {
                if (settled) return;
                settled = true;
                window.clearTimeout(timer);
                resolve(value);
            }

            Promise.resolve(promise).then(finish, function () {
                finish(fallback);
            });
            if (cancelPromise) {
                Promise.resolve(cancelPromise).then(function (value) {
                    finish(value || { ok: false, cancelled: true });
                }, function () {
                    finish({ ok: false, cancelled: true });
                });
            }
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
        const overlay = get('ldd-auth-boot');
        if (overlay && overlay.classList.contains('is-greeting')) {
            let liveStatus = get('ldd-boot-live-status');
            if (!liveStatus) {
                liveStatus = document.createElement('div');
                liveStatus.id = 'ldd-boot-live-status';
                Object.assign(liveStatus.style, {
                    position: 'fixed',
                    left: '50%',
                    bottom: 'max(84px, calc(env(safe-area-inset-bottom) + 72px))',
                    width: 'min(88vw, 620px)',
                    transform: 'translateX(-50%)',
                    color: 'rgba(255,255,255,.78)',
                    textAlign: 'center',
                    font: '500 13px/1.45 system-ui, sans-serif',
                    letterSpacing: '.01em',
                    zIndex: '6',
                    pointerEvents: 'none'
                });
                overlay.appendChild(liveStatus);
            }
            liveStatus.textContent = message;
        }
    }

    function setProgress(value) {
        const doc = window.document || document;
        const bar = doc.querySelector('#ldd-auth-boot .ldd-boot-progress > span');
        if (!bar) return;
        const progress = Math.max(0, Math.min(100, Number(value) || 0)) / 100;
        bar.style.animation = 'none';
        bar.style.transformOrigin = 'left center';
        bar.style.transform = 'scaleX(' + progress + ')';
    }

    function isCurrent(id) {
        return id === runId;
    }

    function requiredResourceGroups(user) {
        const groups = STUDENT_RESOURCE_GROUPS.slice();
        const isTeacher = !!(
            user &&
            String(user.id || '') === TEACHER_USER_ID &&
            String(user.email || '').toLowerCase() === TEACHER_EMAIL
        );
        if (isTeacher) groups.push('teacher');
        return groups;
    }

    function removeBootRetryButton() {
        const button = get('ldd-boot-retry');
        if (button) button.remove();
    }

    function showBootFailure(id, message) {
        if (!isCurrent(id)) return;
        setStatus(message);
        const overlay = get('ldd-auth-boot');
        const center = overlay && overlay.querySelector('.ldd-boot-center');
        if (!center) return;
        let button = get('ldd-boot-retry');
        if (!button) {
            button = (window.document || document).createElement('button');
            button.id = 'ldd-boot-retry';
            button.type = 'button';
            button.textContent = 'Tải lại tài nguyên';
            button.setAttribute('aria-label', 'Tải lại các tài nguyên chưa tải được');
            Object.assign(button.style, {
                position: 'fixed',
                left: '50%',
                bottom: 'max(28px, env(safe-area-inset-bottom))',
                transform: 'translateX(-50%)',
                zIndex: '2147483647',
                padding: '12px 22px',
                border: '1px solid rgba(255,255,255,.24)',
                borderRadius: '999px',
                background: '#ffffff',
                color: '#111827',
                font: '600 14px/1.2 system-ui, sans-serif',
                boxShadow: '0 12px 36px rgba(0,0,0,.28)',
                cursor: 'pointer',
                pointerEvents: 'auto'
            });
            button.addEventListener('click', function () {
                button.disabled = true;
                button.textContent = 'Đang tải lại...';
                window.location.reload();
            });
            center.appendChild(button);
        }
        button.hidden = false;
        overlay.setAttribute('aria-label', 'Chưa thể vào hệ thống vì còn tài nguyên chưa sẵn sàng');
    }

    function resourcesAlreadyReady(user) {
        const userId = user && user.id;
        const lazy = window.LDDLazy;
        const shop = window.LDDRewardShop;
        if (!userId || !lazy || typeof lazy.isReady !== 'function' ||
            !shop || typeof shop.isThemeReadyFor !== 'function' ||
            shop.isThemeReadyFor(userId) !== true) return false;
        return requiredResourceGroups(user).every(function (name) {
            return lazy.isReady(name) === true;
        });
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
            overlay.classList.remove('is-running', 'is-greeting', 'is-finishing', 'is-logo-flight', 'is-logo-arrived', 'is-shared-backdrop');
            overlay.setAttribute('aria-hidden', 'true');
            removeBootRetryButton();
            const liveStatus = get('ldd-boot-live-status');
            if (liveStatus) liveStatus.remove();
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
            removeBootRetryButton();
            const liveStatus = get('ldd-boot-live-status');
            if (liveStatus) liveStatus.remove();
            if (scrim) scrim.classList.remove('is-active', 'is-finishing');
            document.body.classList.remove('ldd-booting', 'ldd-auth-pending');
            window.setTimeout(function () {
                if (inside) inside.classList.remove('ldd-app-wake');
                if (header) header.classList.remove('ldd-app-wake');
                if (footer) footer.classList.remove('ldd-app-wake');
            }, 650);
            document.dispatchEvent(new CustomEvent('ldd:auth-boot-complete', {
                detail: { userId: user && user.id || null }
            }));
        }, EXIT_MS);
    }

    async function finish(user, id) {
        const currentRun = id == null ? runId : id;
        if (!isCurrent(currentRun)) return;

        let resolvePreparationCancel = null;
        const preparationCancelled = new Promise(function (resolve) {
            resolvePreparationCancel = resolve;
        });
        preparationCancelResolvers.set(currentRun, resolvePreparationCancel);
        let preparationTimedOut = false;
        const preparation = (async function () {
            const lazy = window.LDDLazy;
            if (!lazy || typeof lazy.load !== 'function' || typeof lazy.isReady !== 'function') {
                return { ok: false, reason: 'loader-unavailable' };
            }

            const groups = requiredResourceGroups(user);
            setProgress(0);

            // Load in a deterministic order. Several feature bundles share globals;
            // sequential group loading preserves their dependency/initialization order.
            for (let index = 0; index < groups.length; index += 1) {
                if (!isCurrent(currentRun)) return { ok: false, cancelled: true };
                const name = groups[index];
                setStatus('Đang chuẩn bị ' + (index + 1) + '/' + groups.length + ': ' + (RESOURCE_LABELS[name] || 'tài nguyên học tập') + '...');
                let loaded = false;
                try {
                    loaded = await lazy.load(name);
                } catch (error) {
                    console.error('[LDD boot] resource group failed:', name, error);
                }
                if (!isCurrent(currentRun) || preparationTimedOut) return { ok: false, cancelled: true };
                if (loaded === false || lazy.isReady(name) !== true) {
                    return { ok: false, reason: 'resource-failed', group: name };
                }
                setProgress(((index + 1) / (groups.length + 1)) * 92);
            }

            setStatus('Đang áp dụng giao diện và trang phục của bạn...');
            const theme = await waitForTheme();
            if (!isCurrent(currentRun) || preparationTimedOut) return { ok: false, cancelled: true };
            if (!theme || theme.success !== true ||
                !window.LDDRewardShop ||
                typeof window.LDDRewardShop.isThemeReadyFor !== 'function' ||
                window.LDDRewardShop.isThemeReadyFor(user && user.id) !== true) {
                return { ok: false, reason: 'theme-not-ready', theme: theme || null };
            }

            setProgress(100);
            setStatus('Mọi tab đã sẵn sàng. Đang mở không gian học tập...');
            return { ok: true, groups: groups, theme: theme };
        })();

        const guardedPreparation = await withTimeout(preparation, RESOURCE_TIMEOUT_MS, {
            ok: false,
            reason: 'resource-timeout'
        }, function () {
            preparationTimedOut = true;
        }, preparationCancelled);
        preparationCancelResolvers.delete(currentRun);
        if (!isCurrent(currentRun) || (guardedPreparation && guardedPreparation.cancelled)) return;

        const hasIntro = introStartedRun === currentRun;
        const intro = hasIntro ? introPromise : Promise.resolve(true);

        // The visual intro and resource loading run in parallel. The app is
        // never revealed merely because a timer expired: every required group
        // and this user's theme must explicitly report ready.
        await intro;
        if (!isCurrent(currentRun)) return;

        if (!guardedPreparation || guardedPreparation.ok !== true) {
            const reason = guardedPreparation && guardedPreparation.reason;
            const failedGroup = guardedPreparation && guardedPreparation.group;
            let message = 'Chưa tải đủ tài nguyên để mở hệ thống. Vui lòng kiểm tra kết nối rồi tải lại.';
            if (reason === 'theme-not-ready') {
                message = 'Chưa áp dụng được giao diện tài khoản. Hệ thống chưa mở để tránh hiển thị sai theme.';
            } else if (reason === 'resource-failed') {
                message = 'Tải chưa thành công nhóm tài nguyên: ' + failedGroup + '. Hãy tải lại trước khi vào học.';
            } else if (reason === 'resource-timeout') {
                message = 'Tải tài nguyên mất quá lâu. Hệ thống vẫn đang khóa để tránh tab hoặc nút chưa hoạt động.';
            } else if (reason === 'loader-unavailable') {
                message = 'Bộ nạp tài nguyên chưa khởi tạo. Hệ thống vẫn khóa để tránh mở giao diện chưa hoàn chỉnh.';
            }
            showBootFailure(currentRun, message);
            return;
        }

        if (!hasIntro) {
            dispatchReady(user);
            return;
        }

        revealApp(user, currentRun);
    }

    function start(user) {
        const cancelPreviousPreparation = preparationCancelResolvers.get(runId);
        if (cancelPreviousPreparation) {
            preparationCancelResolvers.delete(runId);
            cancelPreviousPreparation({ ok: false, cancelled: true });
        }
        runId += 1;
        const id = runId;

        if (cancelIntroWait) cancelIntroWait();
        cancelIntroWait = null;
        removeLoginFlightImage();
        removeBootRetryButton();

        const overlay = get('ldd-auth-boot');
        const card = get('auth-container');
        const scrim = get('ldd-login-transition-scrim');
        if (card) card.classList.remove('ldd-login-flipping');
        if (scrim) scrim.classList.remove('is-active', 'is-finishing');
        if (overlay) overlay.classList.remove('is-logo-flight', 'is-logo-arrived', 'is-shared-backdrop');
        document.body.classList.remove('ldd-boot-pending', 'ldd-booting', 'ldd-login-transitioning');
        document.body.classList.add('ldd-auth-pending');

        if (resourcesAlreadyReady(user)) {
            introStartedRun = null;
            loginTransitionStartedRun = null;
            introPromise = Promise.resolve(true);
            if (overlay) {
                overlay.classList.remove('is-running', 'is-greeting', 'is-finishing', 'is-shared-backdrop');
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
        const cancelPreparation = preparationCancelResolvers.get(runId);
        if (cancelPreparation) {
            preparationCancelResolvers.delete(runId);
            cancelPreparation({ ok: false, cancelled: true });
        }
        runId += 1;
        if (cancelIntroWait) cancelIntroWait();
        cancelIntroWait = null;
        removeLoginFlightImage();
        removeBootRetryButton();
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
