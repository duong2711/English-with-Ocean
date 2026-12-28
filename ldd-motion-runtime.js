/* LDD English — Motion.dev runtime
   Progressive enhancement for the existing static HTML/JavaScript site.
   No DOM structure, dimensions, navigation, scoring, or data logic is changed.
   Disable with ?ldd-motion=off or the system Reduce Motion preference.
*/
(function () {
    'use strict';

    const MOTION_MODULE_URL = 'https://cdn.jsdelivr.net/npm/motion@15.0.2/+esm';
    const BUTTON_SELECTOR = [
        'button', '[role="button"][tabindex="0"]',
        '.folder-card[tabindex]', '.kid-flashcard',
        '.ldd-exam-match-trigger', '.ctest-take-option-label',
        '.irt-mcq-option', '.ilt-mcq-option',
        '.ldd-home-action', '.ldd-shop-card'
    ].join(',');
    // Stable, non-layout animation targets across the whole learning platform.
    // Keep this list intentionally scoped: never animate every arbitrary div.
    const REVEAL_SELECTOR = [
        // Home, dashboard, navigation and reward shop
        '.ldd-home-dashboard', '.ldd-home-tools', '.ldd-home-side',
        '.ldd-home-live-card', '.ldd-home-action', '.ldd-home-stat',
        '.ldd-home-leaderboard', '.ldd-today-shell', '.ldd-shop-card',
        '.ldd-shop-category', '.ldd-shop-item', '.ldd-shop-panel',
        '.folder-card', '.news-card', '.news-sentence-card',
        '.news-article-panel', '.thcs-translate-card', '.kid-topic-card',
        '.grammar-folder-card', '.grammar-panel',
        '.school-vocab-card', '.ldd-vocab-card', '.kid-flashcard',
        '.kid-flash-search-item', '.kid-topic-card',
        // Study roadmaps and all four skills
        '.roadmap-day-card', '.ielts-compare-card', '.ielts-type-card',
        '.ldd-stage-card', '.ldd-stage-lab', '.ldd-lab-card',
        '.ldd-focus-panel', '.ldd-stage-list', '.ldd-skill-summary',
        '.ldd-placement-option', '.ldd-reading-passage',
        '.ldd-reading-question', '.ldd-writing-brief',
        '.ldd-writing-prompts', '.ldd-listening-bank',
        '.ldd-listening-lesson', '.ldd-listening-exercise',
        '.ldd-speaking-card', '.listening-card', '.reading-card',
        '.writing-card', '.speaking-card',
        // Tests, exam sheets, matching and question blocks
        '.ldd-exam-paper', '.ldd-exam-sheet', '.ldd-exam-inline-sheet',
        '.ldd-exam-match-trigger', '.ldd-mlh7-section',
        '.ldd-mlh7-question', '.ldd-mlh7-source',
        '.ctest-take-qblock', '.ctest-take-option-label',
        '.irt-view-mcq', '.ilt-view-mcq',
        '.test-question', '.question-card', '.quiz-question',
        '.matching-question',
        '.irt-view-matching-question', '.irt-mcq-option',
        '.ilt-mcq-option', '.ldd-mlh7-match-choices',
        '.matching-question', '.test-question', '.question-card',
        '.quiz-question', '.test-section',
        // Film, transcript, podcast, comic and entertainment
        '.ldd-film-cloze-card', '.ldd-film-segment',
        '.ldd-film-player', '.ldd-film-transcript',
        '.flashcard', '.flashcard-container', '.flashcard-item',
        '.ldd-film-fullscreen-tools', '.ldd-wimpy-reader',
        '.ldd-wimpy-cloze-option', '.ldd-comic-card',
        '.ldd-comic-page', '.podcast-card', '.ldd-podcast-card',
        '.ldd-podcast-video-box', '.pod-line', '.podcast-player',
        '.vocab-race-card', '.vocab-race-question',
        '.ldd-cloud-box', '.ldd-cloud-lobby', '.ldd-cloud-person',
        '.ldd-cloud-score', '.ldd-cloud-result',
        '.loto-setup-screen', '.loto-player-block', '.loto-end-screen',
        '.ldd-entertainment-root-card', '.loto-pick-card',
        // Teacher tools, profile and dialogs
        '.admin-contact-card', '.ldd-whisper-admin-panel',
        '.ldd-teacher-tools-panel', '.ldd-account-panel',
        '.about-linkbio-box', '.about-linkbio-shell',
        '.profile-modal-box', '.modal-content', '[role="dialog"]'
    ].join(',');

    // Hover only stable card-like surfaces. Motion filters emulated touch hover,
    // so phones do not get a sticky hover state. Individual transforms compose
    // with the site's existing CSS transforms and never change document flow.
    const HOVER_SELECTOR = [
        '.ldd-home-stat',
        '.news-card', '.news-sentence-card', '.thcs-translate-card',
        '.kid-topic-card', '.grammar-folder-card',
        '.school-vocab-card', '.ldd-vocab-card', '.kid-flash-search-item',
        '.roadmap-day-card', '.ielts-compare-card', '.ielts-type-card',
        '.ldd-stage-card', '.ldd-lab-card', '.ldd-focus-panel',
        '.ldd-skill-summary', '.ldd-reading-passage', '.ldd-reading-question',
        '.ldd-writing-brief', '.ldd-listening-lesson', '.ldd-listening-exercise',
        '.ldd-speaking-card', '.listening-card', '.reading-card',
        '.writing-card', '.speaking-card', '.ldd-film-cloze-card',
        '.podcast-card', '.ldd-podcast-card', '.ldd-comic-card',
        '.ldd-cloud-box', '.ldd-entertainment-root-card', '.loto-pick-card'
    ].join(',');

    const pressBound = new WeakSet();
    const hoverBound = new WeakSet();
    const revealBound = new WeakSet();
    const panelSelector = [
        '#inside > .main-tab-content', '.main-tab-content.active',
        '.ldd-exam-paper', '.ldd-exam-sheet', '.ldd-exam-inline-sheet',
        '.ldd-mlh7-section', '.ldd-mlh7-question', '.ctest-take-qblock',
        '.irt-view-mcq', '.ilt-view-mcq', '.irt-view-matching-question',
        '.ldd-film-player', '.ldd-film-transcript', '.ldd-film-segment',
        '.ldd-stage-list', '.ldd-skill-roadmap', '.ldd-vocab-hero',
        '.grammar-panel', '.ldd-skill-summary', '.ldd-placement-panel',
        '.ldd-flashcard-stage', '.flashcard-container', '.kid-flashcard',
        '.podcast-player', '.ldd-podcast-card',
        '.reading-panel', '.writing-panel', '.speaking-panel',
        '.about-me-modal', '.about-linkbio-shell', '.profile-modal-box',
        '.modal-content', '[role="dialog"]'
    ].join(',');
    let motionApi = null;
    let revealScanQueued = false;

    function isDisabled() {
        if (document.documentElement.classList.contains('ldd-effects-disabled')) return true;
        if (new URLSearchParams(window.location.search).get('ldd-motion') === 'off') {
            return true;
        }
        return !!(window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function isElement(node) {
        return !!node && node.nodeType === 1 && typeof node.matches === 'function';
    }

    // Remember the site's own inline value once per element. Overlapping
    // animations share it, and only the newest one may restore it, so Motion
    // never leaves an element dimmed or overrides the site's CSS afterwards.
    const opacityState = new WeakMap();
    const hoverRun = new WeakMap();

    function holdOpacity(element) {
        let state = opacityState.get(element);
        if (!state) {
            state = { original: element.style.opacity, run: 0 };
            opacityState.set(element, state);
        }
        state.run += 1;
        return state;
    }

    function restoreInline(element, property, value) {
        // Motion commits its final keyframe on a later frame; clear after it.
        window.requestAnimationFrame(function () {
            window.requestAnimationFrame(function () {
                if (value) element.style.setProperty(property, value);
                else element.style.removeProperty(property);
            });
        });
    }

    function animateOpacity(element, keyframes, options) {
        const state = holdOpacity(element);
        const run = state.run;
        const playback = motionApi.animate(element, { opacity: keyframes }, options);
        playback.then(function () {
            if (state.run !== run) return;
            window.requestAnimationFrame(function () {
                if (state.run !== run) return;
                opacityState.delete(element);
                restoreInline(element, 'opacity', state.original);
            });
        });
        return playback;
    }

    function bindPress(element) {
        if (!isElement(element) || pressBound.has(element)) return;
        pressBound.add(element);

        motionApi.press(element, function (target) {
            if (isDisabled() || target.disabled || target.getAttribute('aria-disabled') === 'true') {
                return;
            }

            animateOpacity(target, 0.86, { duration: 0.08, ease: 'easeOut' });

            return function () {
                animateOpacity(target, 1, { duration: 0.16, ease: 'easeOut' });
            };
        });
    }

    function bindHover(element) {
        if (!isElement(element) || hoverBound.has(element)) return;
        hoverBound.add(element);

        motionApi.hover(element, function (target) {
            if (isDisabled() || target.matches(':disabled, [aria-disabled="true"]')) return;

            hoverRun.set(target, (hoverRun.get(target) || 0) + 1);
            motionApi.animate(target, { scale: 1.012, y: -2 }, {
                type: 'spring', stiffness: 420, damping: 30
            });

            return function () {
                const run = hoverRun.get(target);
                motionApi.animate(target, { scale: 1, y: 0 }, {
                    type: 'spring', stiffness: 420, damping: 32
                }).then(function () {
                    // Hand transform back to the stylesheet (:hover / :active).
                    if (hoverRun.get(target) === run) restoreInline(target, 'transform', '');
                });
            };
        });
    }

    function bindReveal(element, isDynamic, knownRect) {
        if (isDisabled() || !isElement(element) || revealBound.has(element)) return;

        // knownRect: measured in one batch by scanTrees so adding many cards
        // does not alternate style writes and layout reads (layout thrashing).
        const rect = knownRect || element.getBoundingClientRect();
        // Don't hide content already visible, or elements inside a hidden tab.
        // Hidden elements are checked again after a navigation/tab click.
        if (rect.width <= 0 || rect.height <= 0) return;

        revealBound.add(element);

        // Newly mounted cards animate immediately when already visible.
        // Initial viewport content is left untouched to avoid first-paint flicker.
        if (isDynamic && rect.top < window.innerHeight && rect.bottom > 0) {
            animateOpacity(element, [0.82, 1], {
                duration: 0.34,
                ease: [0.22, 0.78, 0.24, 1]
            });
            return;
        }
        if (rect.top <= window.innerHeight) return;

        // Opacity-only entrance avoids affecting card dimensions or existing
        // CSS hover transforms used throughout the LDD interface.
        holdOpacity(element);
        element.style.opacity = '0.72';

        motionApi.inView(element, function (visibleElement) {
            animateOpacity(visibleElement, [0.72, 1], {
                duration: 0.42,
                ease: [0.22, 0.78, 0.24, 1]
            });
        }, { margin: '0px 0px -6% 0px' });
    }

    function animatePanel(element, fromClassChange, knownRect) {
        if (isDisabled() || !isElement(element) || !element.isConnected) return;
        const rect = knownRect || element.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        // Opacity-only: preserve card flips, scroll position, matching hitboxes,
        // dimensions, focus, and the app's own transforms.
        const from = fromClassChange ? 0.86 : 0.72;
        animateOpacity(element, [from, 1], {
            duration: fromClassChange ? 0.24 : 0.38,
            ease: [0.22, 0.78, 0.24, 1]
        });
    }

    function scanTrees(roots, isDynamic) {
        if (isDisabled()) return;
        const reveals = [];
        const panels = [];
        for (const root of roots) {
            if (root.matches(BUTTON_SELECTOR)) bindPress(root);
            if (root.matches(HOVER_SELECTOR)) bindHover(root);
            root.querySelectorAll(BUTTON_SELECTOR).forEach(bindPress);
            root.querySelectorAll(HOVER_SELECTOR).forEach(bindHover);
            if (root.matches(REVEAL_SELECTOR)) reveals.push(root);
            root.querySelectorAll(REVEAL_SELECTOR).forEach(function (element) { reveals.push(element); });
            if (root.matches(panelSelector)) panels.push(root);
            root.querySelectorAll(panelSelector).forEach(function (panel) { panels.push(panel); });
        }

        // Measure all sibling branches together before the first opacity write.
        const revealRects = reveals.map(function (element) {
            return revealBound.has(element) ? null : element.getBoundingClientRect();
        });
        const panelRects = panels.map(function (panel) {
            return panel.isConnected ? panel.getBoundingClientRect() : null;
        });

        reveals.forEach(function (element, index) {
            if (revealRects[index]) bindReveal(element, !!isDynamic, revealRects[index]);
        });
        panels.forEach(function (panel, index) {
            if (panelRects[index]) animatePanel(panel, false, panelRects[index]);
        });
    }

    function animateSelectedState(target) {
        if (isDisabled() || !isElement(target) || !target.isConnected) return;
        const selected = target.matches(
            '.kid-flashcard.flipped, .ldd-exam-match-trigger[aria-selected="true"],' +
            '.ctest-take-option-label.is-selected, .ctest-take-option-label:has(input:checked),' +
            '.irt-mcq-option.is-selected, .irt-mcq-option:has(input:checked),' +
            '.ilt-mcq-option.is-selected, .ilt-mcq-option:has(input:checked),' +
            '.ldd-mlh7-options .is-selected, [aria-pressed="true"], [aria-selected="true"]'
        );
        if (!selected) return;

        // A tiny scale pulse is applied only to the outer flashcard shell;
        // its inner rotateY flip stays owned by the existing card CSS.
        if (target.matches('.kid-flashcard')) {
            motionApi.animate(target, { scale: [0.975, 1] }, {
                type: 'spring', stiffness: 420, damping: 22
            }).then(function () {
                restoreInline(target, 'transform', '');
            });
            return;
        }

        // Answer controls receive a short opacity pulse without moving their
        // hit area or changing one-click/double-click event handling.
        animateOpacity(target, [0.78, 1], {
            duration: 0.2, ease: 'easeOut'
        });
    }

    function animateChangedPanels(records) {
        if (isDisabled()) return;
        let shouldRescan = false;
        records.forEach(function (record) {
            if (record.type !== 'attributes') return;
            const target = record.target;
            if (!isElement(target)) return;

            if (record.attributeName === 'class') {
                if (target.matches(panelSelector) &&
                    (target.classList.contains('active') ||
                     target.classList.contains('is-active') ||
                     target.classList.contains('is-open') ||
                     target.classList.contains('open'))) {
                    animatePanel(target, true);
                    shouldRescan = true;
                }
                if (target.matches('#site-header, .main-tab-btn, .roadmap-switcher-tabs, [role="tab"]')) {
                    shouldRescan = true;
                }
                if (target.matches('.kid-flashcard, .ldd-exam-match-trigger, .ctest-take-option-label, .irt-mcq-option, .ilt-mcq-option, .ldd-mlh7-options label')) {
                    animateSelectedState(target);
                }
            }

            if (record.attributeName === 'aria-hidden' &&
                target.matches(panelSelector) &&
                target.getAttribute('aria-hidden') === 'false') {
                animatePanel(target, true);
                shouldRescan = true;
            }

            if (record.attributeName === 'aria-selected' ||
                record.attributeName === 'aria-pressed') {
                animateSelectedState(target);
            }
        });

        // A panel may become measurable only after its parent tab changes.
        if (shouldRescan) scheduleRevealScan();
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
        if (!motionApi || !motionApi.animate || !motionApi.inView || !motionApi.press || !motionApi.hover) {
            console.warn('[LDD Motion] Required Motion APIs are unavailable; existing UI is unchanged.');
            return;
        }

        document.documentElement.dataset.lddMotionRuntime = 'ready';
        scanTrees([document.body]);

        // The site creates many learning cards and controls dynamically.
        // Scan only newly attached branches; handle panel state changes separately.
        const observer = new MutationObserver(function (records) {
            const added = new Set();
            for (const record of records) {
                if (record.type !== 'childList') continue;
                for (const node of record.addedNodes) {
                    if (isElement(node) && node.isConnected) added.add(node);
                }
            }
            if (added.size) {
                const roots = Array.from(added).filter(function (node) {
                    for (let parent = node.parentElement; parent; parent = parent.parentElement) {
                        if (added.has(parent)) return false;
                    }
                    return true;
                });
                scanTrees(roots, true);
            }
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
            if (target && target.closest(
                '#site-header, .roadmap-switcher-tabs, [role="tab"],' +
                '.main-tab-btn, .account-menu, .header-tab-dropdown'
            )) {
                scheduleRevealScan();
            }
        }, true);

        // Open state transitions are observed without intercepting click,
        // submit, keyboard, Matching or navigation handlers.
        document.addEventListener('change', function (event) {
            const target = event.target;
            if (!isElement(target)) return;
            const label = target.closest('.ctest-take-option-label, .irt-mcq-option, .ilt-mcq-option');
            if (label) animateSelectedState(label);
        }, true);
    }

    // If Motion was skipped because effects were off at initial page load,
    // start it when the learner turns the preference back on. If it is already
    // active, bind any controls that may have been added while it was disabled.
    document.addEventListener('ldd:effects-preference-changed', function (event) {
        if (!event.detail || event.detail.enabled !== true) return;
        if (document.documentElement.dataset.lddMotionRuntime === 'ready' && document.body) {
            document.body.querySelectorAll(BUTTON_SELECTOR).forEach(bindPress);
            document.body.querySelectorAll(HOVER_SELECTOR).forEach(bindHover);
        } else {
            void start();
        }
    });

    function onReady(callback) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', callback, { once: true });
        } else {
            callback();
        }
    }

    onReady(start);
})();
