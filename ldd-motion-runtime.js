/* LDD English — Motion.dev runtime
   Progressive enhancement for the existing static HTML/JavaScript site.
   No DOM structure, dimensions, navigation, scoring, or data logic is changed.
   Disable with ?ldd-motion=off or the system Reduce Motion preference.
*/
(function () {
    'use strict';

    const MOTION_MODULE_URL = 'https://cdn.jsdelivr.net/npm/motion@15.0.1/+esm';
    const BUTTON_SELECTOR = 'button, [role="button"][tabindex="0"]';
    const REVEAL_SELECTOR = [
        '.folder-card',
        '.news-sentence-card',
        '.thcs-translate-card',
        '.kid-topic-card',
        '.roadmap-day-card',
        '.ielts-compare-card',
        '.ielts-type-card',
        '.admin-contact-card',
        '.ldd-entertainment-root-card',
        '.loto-pick-card'
    ].join(',');

    const pressBound = new WeakSet();
    const revealBound = new WeakSet();
    let motionApi = null;
    let revealScanQueued = false;

    function isDisabled() {
        if (new URLSearchParams(window.location.search).get('ldd-motion') === 'off') {
            return true;
        }
        return !!(window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function isElement(node) {
        return !!node && node.nodeType === 1 && typeof node.matches === 'function';
    }

    function bindPress(element) {
        if (!isElement(element) || pressBound.has(element)) return;
        pressBound.add(element);

        motionApi.press(element, function (target) {
            if (target.disabled || target.getAttribute('aria-disabled') === 'true') {
                return;
            }

            const pressed = motionApi.animate(
                target,
                { opacity: 0.86 },
                { duration: 0.08, ease: 'easeOut' }
            );

            return function () {
                pressed.stop();
                const released = motionApi.animate(
                    target,
                    { opacity: 1 },
                    { duration: 0.16, ease: 'easeOut' }
                );

                released.then(function () {
                    if (target.isConnected) target.style.removeProperty('opacity');
                });
            };
        });
    }

    function bindReveal(element) {
        if (!isElement(element) || revealBound.has(element)) return;

        const rect = element.getBoundingClientRect();
        // Don't hide content already visible, or elements inside a hidden tab.
        // Hidden elements are checked again after a navigation/tab click.
        if (rect.width <= 0 || rect.height <= 0) return;

        revealBound.add(element);
        if (rect.top <= window.innerHeight) return;

        // Opacity-only entrance avoids affecting card dimensions or existing
        // CSS hover transforms used throughout the LDD interface.
        element.style.opacity = '0.72';

        motionApi.inView(element, function (visibleElement) {
            const animation = motionApi.animate(
                visibleElement,
                { opacity: [0.72, 1] },
                {
                    duration: 0.42,
                    ease: [0.22, 0.78, 0.24, 1]
                }
            );

            animation.then(function () {
                if (visibleElement.isConnected) {
                    visibleElement.style.removeProperty('opacity');
                }
            });
        }, { margin: '0px 0px -6% 0px' });
    }

    function scanTree(root) {
        if (!isElement(root)) return;

        if (root.matches(BUTTON_SELECTOR)) bindPress(root);
        if (root.matches(REVEAL_SELECTOR)) bindReveal(root);

        root.querySelectorAll(BUTTON_SELECTOR).forEach(bindPress);
        root.querySelectorAll(REVEAL_SELECTOR).forEach(bindReveal);
    }

    function scheduleRevealScan() {
        if (revealScanQueued) return;
        revealScanQueued = true;

        window.requestAnimationFrame(function () {
            revealScanQueued = false;
            if (!isDisabled() && document.body) {
                document.body.querySelectorAll(REVEAL_SELECTOR).forEach(bindReveal);
            }
        });
    }

    async function start() {
        if (isDisabled() || !document.body ||
            document.documentElement.dataset.lddMotionRuntime === 'ready') {
            return;
        }

        try {
            // Motion's official ESM distribution. A CDN failure simply leaves
            // the existing site and CSS animations untouched.
            motionApi = await import(MOTION_MODULE_URL);
        } catch (error) {
            console.warn('[LDD Motion] Motion.dev could not be loaded; existing UI is unchanged.', error);
            return;
        }

        if (isDisabled()) return;
        if (!motionApi || !motionApi.animate || !motionApi.inView || !motionApi.press) {
            console.warn('[LDD Motion] Required Motion APIs are unavailable; existing UI is unchanged.');
            return;
        }

        document.documentElement.dataset.lddMotionRuntime = 'ready';
        scanTree(document.body);

        // The site creates many learning cards and controls dynamically.
        // Observe additions only; do not watch class/style mutations or quiz frames.
        const observer = new MutationObserver(function (records) {
            records.forEach(function (record) {
                record.addedNodes.forEach(function (node) {
                    if (isElement(node)) scanTree(node);
                });
            });
        });
        observer.observe(document.body, { childList: true, subtree: true });

        // Re-check cards that were hidden in inactive tabs at first load.
        document.addEventListener('click', function (event) {
            const target = event.target && event.target.nodeType === 1
                ? event.target
                : event.target && event.target.parentElement;
            if (target && target.closest('#site-header, .roadmap-switcher-tabs, [role="tab"]')) {
                scheduleRevealScan();
            }
        }, true);
    }

    function onReady(callback) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', callback, { once: true });
        } else {
            callback();
        }
    }

    onReady(start);
})();
