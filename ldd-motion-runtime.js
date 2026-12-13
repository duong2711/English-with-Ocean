/* LDD English — Motion.dev runtime
   Progressive enhancement for the existing static HTML/JavaScript site.
   No DOM structure, dimensions, navigation, scoring, or data logic is changed.
   Disable with ?ldd-motion=off or the system Reduce Motion preference.
*/
(function () {
    'use strict';

    const MOTION_MODULE_URL = 'https://cdn.jsdelivr.net/npm/motion@15.0.1/+esm';
    const BUTTON_SELECTOR = 'button, [role="button"][tabindex="0"]';
    // Stable, non-layout animation targets across the whole learning platform.
    // Keep this list intentionally scoped: never animate every arbitrary div.
    const REVEAL_SELECTOR = [
        '.folder-card', '.news-sentence-card', '.thcs-translate-card',
        '.kid-topic-card', '.roadmap-day-card', '.ielts-compare-card',
        '.ielts-type-card', '.admin-contact-card', '.ldd-entertainment-root-card',
        '.loto-pick-card', '.grammar-folder-card', '.myvocab-item',
        '.ldd-stage-list', '.ldd-skill-summary', '.ldd-placement-option',
        '.ldd-exam-paper', '.ldd-exam-inline-sheet', '.ldd-exam-match-trigger',
        '.ldd-mlh7-section', '.ldd-mlh7-question', '.ldd-mlh7-source',
        '.ldd-film-cloze-card', '.ldd-film-segment', '.ldd-film-player',
        '.ldd-film-transcript', '.ldd-film-fullscreen-tools',
        '.flashcard', '.flashcard-container', '.flashcard-item',
        '.vocab-card', '.vocab-race-card', '.vocab-race-question',
        '.podcast-card', '.pod-line', '.listening-card', '.reading-card',
        '.writing-card', '.speaking-card', '.matching-question',
        '.test-question', '.question-card', '.quiz-question',
        '.ldd-comic-card', '.ldd-comic-page', '.about-linkbio-box',
        '.modal-content', '[role="dialog"]'
    ].join(',');

    const pressBound = new WeakSet();
    const revealBound = new WeakSet();
    const panelSelector = [
        '#inside > .main-tab-content', '.main-tab-content.active',
        '.ldd-exam-paper', '.ldd-exam-inline-sheet', '.ldd-mlh7-section',
        '.ldd-film-player', '.ldd-film-transcript', '.ldd-stage-list',
        '.ldd-vocab-hero', '.grammar-panel', '.ldd-skill-summary',
        '.ldd-placement-panel', '.ldd-flashcard-stage', '.flashcard-container',
        '.podcast-player', '.reading-panel', '.writing-panel',
        '.speaking-panel', '.modal-content', '[role="dialog"]'
    ].join(',');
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

    function animatePanel(element, fromClassChange) {
        if (!isElement(element) || !element.isConnected) return;
        const rect = element.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        // Opacity-only: preserve card flips, scroll position, matching hitboxes,
        // dimensions, focus, and the app's own transforms.
        const from = fromClassChange ? 0.86 : 0.72;
        const animation = motionApi.animate(
            element,
            { opacity: [from, 1] },
            {
                duration: fromClassChange ? 0.24 : 0.38,
                ease: [0.22, 0.78, 0.24, 1]
            }
        );
        animation.then(function () {
            if (element.isConnected) element.style.removeProperty('opacity');
        });
    }

    function scanTree(root) {
        if (!isElement(root)) return;

        if (root.matches(BUTTON_SELECTOR)) bindPress(root);
        if (root.matches(REVEAL_SELECTOR)) bindReveal(root);

        root.querySelectorAll(BUTTON_SELECTOR).forEach(bindPress);
        root.querySelectorAll(REVEAL_SELECTOR).forEach(bindReveal);

        if (root.matches(panelSelector)) animatePanel(root, false);
        root.querySelectorAll(panelSelector).forEach(function (panel) {
            animatePanel(panel, false);
        });
    }

    function animateChangedPanels(records) {
        records.forEach(function (record) {
            if (record.type !== 'attributes' || record.attributeName !== 'class') return;
            const target = record.target;
            if (!isElement(target) || !target.matches(panelSelector)) return;
            // Animate only newly activated/visible states; don't replay on
            // unrelated class toggles such as answer correctness or disabled.
            if (target.classList.contains('active') ||
                target.classList.contains('is-active') ||
                target.classList.contains('is-open') ||
                target.classList.contains('open') ||
                target.getAttribute('aria-hidden') === 'false') {
                animatePanel(target, true);
            }
        });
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
            animateChangedPanels(records);
        });
        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['class', 'aria-hidden']
        });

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
