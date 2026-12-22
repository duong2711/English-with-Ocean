/* LDD English — shared Tabler Outline icon system.
   Self-hosted SVG sprite; no runtime icon CDN or generated SVG paths. */
(function (window, document) {
    'use strict';
    if (window.LDDIcons) return;

    const names = new Set((
        'home book book-2 route headphones microphone pencil clipboard-check device-gamepad-2 movie ' +
        'user-circle calendar search shopping-bag coins trophy gift flame settings circle-check ' +
        'alert-circle circle-x lock lock-open arrow-left arrow-right x maximize menu-2 chevron-down ' +
        'user eye eye-off bell plus minus edit trash logout login help-circle info-circle clock volume-2 ' +
        'player-play player-pause check file-text calendar-event star medal award chart-bar send ' +
        'message-circle mail phone external-link download upload refresh filter dots dots-vertical loader-2 ' +
        'sparkles sun moon palette device-mobile device-desktop bookmark language abc list-check school ' +
        'history report brain folder folder-open calendar-check user-check user-x flag map map-pin globe ' +
        'alert-triangle info-square puzzle calculator link'
    ).split(/\s+/));

    const aliases = Object.freeze({
        platform: 'book-2',
        roadmap: 'route',
        skills: 'headphones',
        test: 'clipboard-check',
        game: 'device-gamepad-2',
        profile: 'user-circle',
        guide: 'help-circle',
        shop: 'shopping-bag',
        arrow: 'arrow-right',
        spark: 'sparkles',
        pen: 'pencil',
        grammar: 'abc',
        learning: 'school',
        back: 'arrow-left',
        close: 'x',
        play: 'player-play',
        pause: 'player-pause',
        success: 'circle-check',
        warning: 'alert-circle',
        error: 'circle-x'
    });

    const scriptUrl = document.currentScript && document.currentScript.src
        ? document.currentScript.src
        : window.location.origin + '/ldd-icons.js';
    const spriteUrl = new URL('assets/icons/tabler-sprite.svg', new URL('.', scriptUrl)).href;

    function resolveName(name) {
        const key = String(name || '').trim().toLowerCase();
        const resolved = aliases[key] || key;
        return names.has(resolved) ? resolved : '';
    }

    function escapeAttribute(value) {
        return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;')
            .replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function svg(name, options) {
        const iconName = resolveName(name);
        if (!iconName) return '';
        const opts = typeof options === 'string' ? { className: options } : (options || {});
        const extra = String(opts.className || '').split(/\s+/)
            .filter(token => /^[a-zA-Z_][a-zA-Z0-9_-]*$/.test(token)).join(' ');
        const className = ('ldd-icon ' + extra).trim();
        const href = escapeAttribute(spriteUrl + '#tabler-' + iconName);
        const label = opts.label
            ? ' role="img" aria-label="' + escapeAttribute(opts.label) + '"'
            : ' aria-hidden="true"';
        return '<svg class="' + className + '" viewBox="0 0 24 24" width="24" height="24"' +
            ' focusable="false"' + label + '><use href="' + href +
            '" xlink:href="' + href + '"></use></svg>';
    }

    function makeNode(name, options) {
        const markup = svg(name, options);
        if (!markup) return null;
        const template = document.createElement('template');
        template.innerHTML = markup;
        return template.content.firstElementChild;
    }

    function render(target, name, options) {
        if (!target) return target;
        const iconName = resolveName(name);
        if (!iconName) return target;

        // MutationObserver can revisit the same target after SVG insertion.
        // Do not replace an icon that is already rendered correctly, or the
        // observer will trigger itself forever.
        const current = target.firstElementChild;
        if (target.dataset.lddTablerIcon === iconName &&
            current && current.classList && current.classList.contains('ldd-icon')) {
            return target;
        }

        const node = makeNode(iconName, options);
        if (!node) return target;
        target.replaceChildren(node);
        target.dataset.lddTablerIcon = iconName;
        return target;
    }

    function stripKnownPrefixEmoji(target) {
        const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
        const nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        nodes.forEach(node => {
            node.nodeValue = String(node.nodeValue || '').replace(/^\s*[👤🔎🗓️📖✨⏻🛍️🎬📚🎞️]\s*/u, '');
        });
    }

    function prepend(target, name, className) {
        if (!target) return;
        const resolved = resolveName(name);
        if (!resolved) return;
        if (target.dataset.lddTablerPrefix === resolved) return;

        const existing = Array.from(target.children).find(child =>
            child.classList && child.classList.contains('ldd-icon-prefix'));
        if (existing) existing.remove();

        stripKnownPrefixEmoji(target);
        const node = makeNode(resolved, 'ldd-icon-prefix ' + (className || ''));
        if (!node) return;
        target.insertBefore(node, target.firstChild);
        target.dataset.lddTablerPrefix = resolved;
    }

    function each(root, selector, callback) {
        if (!root) return;
        if (root.nodeType === 1 && root.matches && root.matches(selector)) callback(root);
        if (root.querySelectorAll) root.querySelectorAll(selector).forEach(callback);
    }

    function decorate(root) {
        if (!root) return;
        const prefixRules = [
            ['#dropdown-nen-tang > .main-tab-dropdown-btn', 'platform'],
            ['#dropdown-chuyen-sau > .main-tab-dropdown-btn', 'roadmap'],
            ['#dropdown-luyen-ky-nang > .main-tab-dropdown-btn', 'skills'],
            ['#header-tabs-nav > .main-tab-btn[data-main-target="tab-kiem-tra"]', 'test'],
            ['#header-tabs-nav > .main-tab-btn[data-main-target="tab-giai-tri"]', 'movie'],
            ['#header-tabs-nav > .ldd-shop-nav-btn', 'shop'],
            ['#open-profile-btn', 'profile'],
            ['#teacher-impersonate-btn', 'user-check'],
            ['#account-menu .main-tab-btn[data-main-target="tab-lich-hoc"]', 'calendar'],
            ['#account-menu .main-tab-btn[data-main-target="tab-huong-dan"]', 'guide'],
            ['#ldd-effects-toggle', 'sparkles'],
            ['#logout-btn', 'logout']
        ];

        prefixRules.forEach(([selector, name]) => {
            each(root, selector, node => prepend(node, name, ''));
        });

        const replaceRules = [
            ['#tab-trang-chu .ldd-home-action[data-ldd-target="tab-tu-vung"] .ldd-home-action-icon', 'bookmark'],
            ['#tab-trang-chu .ldd-home-action[data-ldd-target="tab-ngu-phap"] .ldd-home-action-icon', 'grammar'],
            ['#tab-trang-chu .ldd-home-action[data-ldd-target="tab-giai-tri"] .ldd-home-action-icon', 'game'],
            ['#tab-trang-chu .ldd-home-action[data-ldd-target="tab-kiem-tra"] .ldd-home-action-icon', 'test'],
            ['#myvocab-folder-card .ldd-vocab-card-icon', 'bookmark'],
            ['#kid-folder-card .ldd-vocab-card-icon', 'brain'],
            ['#thcs-folder-card .ldd-vocab-card-icon', 'school'],
            ['#conj-folder-card .ldd-vocab-card-icon', 'language'],
            ['#news-folder-card .ldd-vocab-card-icon', 'file-text'],
            ['#podcast-folder-card .ldd-vocab-card-icon', 'headphones'],
            ['.folder-card[data-ldd-kind="vocab"] .ldd-folder-card-icon', 'abc'],
            ['.folder-card[data-ldd-kind="school"] .ldd-folder-card-icon', 'school'],
            ['.folder-card[data-ldd-kind="ielts"] .ldd-folder-card-icon', 'language'],
            ['.folder-card[data-ldd-kind="private"] .ldd-folder-card-icon', 'clipboard-check'],
            ['#huongdan-cachhoc-card .ldd-guide-card-icon', 'book-2'],
            ['#huongdan-chat-card .ldd-guide-card-icon', 'message-circle'],
            ['#huongdan-admin-card .ldd-guide-card-icon', 'phone'],
            ['#ldd-ent-movies-panel .ldd-ent-empty-icon', 'movie'],
            ['#tab-cua-hang .ldd-shop-search-icon', 'search'],
            ['#ldd-ent-comics-panel .ldd-ent-empty-icon', 'book'],
            ['#ldd-quick-lookup-trigger', 'search'],
            ['#site-header .header-tab-dropdown .dropdown-arrow', 'chevron-down'],
            ['#account-trigger .account-caret', 'chevron-down'],
            ['#ldd-shop-search-clear', 'x'],
            ['#ldd-tab-back span', 'arrow-left'],
            ['#ldd-tab-home span', 'home'],
            ['#ldd-tab-forward span', 'arrow-right'],
            ['#about-me-close-btn', 'close']
        ];
        replaceRules.forEach(([selector, name]) => {
            each(root, selector, node => render(node, name, ''));
        });

        each(root, '#ldd-ent-movies-panel .ldd-ent-panel-heading h3', node => prepend(node, 'movie', ''));
        each(root, '#ldd-ent-comics-panel .ldd-ent-panel-heading h3', node => prepend(node, 'book', ''));
    }

    function start() {
        decorate(document);
        if (!document.body || window.__LDDIconsObserver) return;
        const scopeSelector = [
            '#header-tabs-nav', '#account-menu', '#tab-trang-chu', '.folder-card',
            '[data-ldd-vocab-kind]', '#huongdan-cachhoc-card', '#huongdan-chat-card',
            '#huongdan-admin-card', '#ldd-ent-movies-panel', '#ldd-ent-comics-panel',
            '#tab-cua-hang'
        ].join(', ');

        const targetSelector = [
            '#dropdown-nen-tang > .main-tab-dropdown-btn',
            '#dropdown-chuyen-sau > .main-tab-dropdown-btn',
            '#dropdown-luyen-ky-nang > .main-tab-dropdown-btn',
            '#header-tabs-nav > .main-tab-btn[data-main-target="tab-kiem-tra"]',
            '#header-tabs-nav > .main-tab-btn[data-main-target="tab-giai-tri"]',
            '#header-tabs-nav > .ldd-shop-nav-btn',
            '#open-profile-btn', '#teacher-impersonate-btn',
            '#account-menu .main-tab-btn[data-main-target="tab-lich-hoc"]',
            '#account-menu .main-tab-btn[data-main-target="tab-huong-dan"]',
            '#ldd-effects-toggle', '#logout-btn',
            '#tab-trang-chu .ldd-home-action-icon',
            '#myvocab-folder-card .ldd-vocab-card-icon',
            '#kid-folder-card .ldd-vocab-card-icon',
            '#thcs-folder-card .ldd-vocab-card-icon',
            '#conj-folder-card .ldd-vocab-card-icon',
            '#news-folder-card .ldd-vocab-card-icon',
            '#podcast-folder-card .ldd-vocab-card-icon',
            '.folder-card .ldd-folder-card-icon',
            '#huongdan-cachhoc-card .ldd-guide-card-icon',
            '#huongdan-chat-card .ldd-guide-card-icon',
            '#huongdan-admin-card .ldd-guide-card-icon',
            '#ldd-ent-movies-panel .ldd-ent-empty-icon',
            '#ldd-ent-comics-panel .ldd-ent-empty-icon',
            '#tab-cua-hang .ldd-shop-search-icon',
            '#ldd-quick-lookup-trigger',
            '#site-header .header-tab-dropdown .dropdown-arrow',
            '#account-trigger .account-caret',
            '#ldd-shop-search-clear',
            '#ldd-tab-back span', '#ldd-tab-home span', '#ldd-tab-forward span',
            '#about-me-close-btn',
            '#ldd-ent-movies-panel .ldd-ent-panel-heading h3',
            '#ldd-ent-comics-panel .ldd-ent-panel-heading h3'
        ].join(', ');

        const pendingRoots = new Set();
        let decorateScheduled = false;

        function flushPendingDecorations() {
            decorateScheduled = false;
            const roots = Array.from(pendingRoots);
            pendingRoots.clear();
            roots.forEach(decorate);
        }

        const observer = new MutationObserver(mutations => {
            mutations.forEach(mutation => {
                mutation.addedNodes.forEach(node => {
                    if (!node || node.nodeType !== 1) return;

                    const scope = node.closest && node.closest(scopeSelector);
                    if (scope) {
                        pendingRoots.add(scope);
                        return;
                    }

                    if (node.matches && node.matches(targetSelector)) {
                        pendingRoots.add(node);
                    } else if (node.childElementCount && node.querySelector &&
                        node.querySelector(targetSelector)) {
                        pendingRoots.add(node);
                    }
                });
            });

            if (pendingRoots.size && !decorateScheduled) {
                decorateScheduled = true;
                window.requestAnimationFrame(flushPendingDecorations);
            }
        });
        window.__LDDIconsObserver = observer;
        observer.observe(document.body, { childList: true, subtree: true });
    }

    window.LDDIcons = Object.freeze({
        svg: svg,
        render: render,
        prepend: prepend,
        decorate: decorate,
        spriteUrl: spriteUrl
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start, { once: true });
    } else {
        start();
    }
})(window, document);
