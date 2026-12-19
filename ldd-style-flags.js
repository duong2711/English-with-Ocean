/* LDD English — cờ trạng thái trên <html> thay cho các luật CSS dạng body:has(...).
   body:has(...) buộc trình duyệt dò lại toàn bộ cây DOM (hàng chục nghìn phần tử)
   mỗi lần có thay đổi nhỏ, làm giật khi chuyển tab / mở cửa hàng / chơi game.
   Ở đây chỉ theo dõi đúng vài phần tử cần thiết rồi bật/tắt class tương ứng. */
(function () {
    'use strict';
    if (window.LDDStyleFlags) return;

    var root = document.documentElement;
    var GAME_LIVE = [
        '#shooter-panel.is-shooter-mobile-playing',
        '#shooter-panel.is-shooter-fullscreen-fallback',
        '#ldd-cloud-panel.is-cloud-playing',
        '#tab-giai-tri #loto-panel.is-loto-playing',
        '#vocab-race-panel.is-race-fullscreen'
    ].join(',');
    // Determine setup visibility from computed layout instead of matching
    // brittle inline-style strings such as [style*="display: block"].
    var GAME_SETUP_PANELS = [
        '#shooter-panel:not(.is-shooter-kbd-short)',
        '#vocab-race-panel',
        '#tab-giai-tri #loto-panel',
        '#ldd-cloud-panel'
    ];
    var ENT_MODAL = 'dialog.ldd-comic-overlay[open], dialog.ldd-ent-upload-dialog[open]';
    var EXAM_NO_LOOKUP = '#tab-kiem-tra.active #ldd-school-exams-panel:not([hidden]) #ldd-mlh7-text';

    var queued = false;
    function set(name, on) {
        if (root.classList.contains(name) !== on) root.classList.toggle(name, on);
    }

    function isActuallyVisible(el) {
        if (!el || !el.isConnected) return false;
        var style = window.getComputedStyle(el);
        return style.display !== 'none' && style.visibility !== 'hidden' && el.getClientRects().length > 0;
    }

    // Keep fixed game overlays below the actual visible navigation, including
    // the extra mobile tab row and responsive header-height changes.
    function updateGameHeaderOffset() {
        var header = document.getElementById('site-header');
        var offset = 0;
        if (header && isActuallyVisible(header)) {
            var rect = header.getBoundingClientRect();
            offset = Math.max(0, Math.ceil(rect.bottom));
        }
        var value = offset + 'px';
        if (root.style.getPropertyValue('--ldd-game-header-offset') !== value) {
            root.style.setProperty('--ldd-game-header-offset', value);
        }
    }

    function sync() {
        queued = false;
        set('ldd-game-live', !!document.querySelector(GAME_LIVE));
        set('ldd-game-setup', GAME_SETUP_PANELS.some(function (selector) {
            return isActuallyVisible(document.querySelector(selector));
        }));
        updateGameHeaderOffset();
        set('ldd-ent-modal-open', !!document.querySelector(ENT_MODAL));
        set('ldd-exam-lookup-off', !!document.querySelector(EXAM_NO_LOOKUP));
    }

    function queue() {
        if (queued) return;
        queued = true;
        window.requestAnimationFrame(sync);
    }

    // Phần tử theo dõi: chỉ quan sát thuộc tính của chính nó, không quan sát cả cây.
    var WATCH = ['shooter-panel', 'ldd-cloud-panel', 'loto-panel', 'vocab-race-panel', 'tab-kiem-tra', 'tab-giai-tri', 'site-header'];
    var watched = {};
    var attrObserver = new MutationObserver(queue);
    var headerResizeObserver = null;
    function attach() {
        var missing = 0;
        WATCH.forEach(function (id) {
            if (watched[id]) return;
            var el = document.getElementById(id);
            if (!el) { missing++; return; }
            watched[id] = true;
            attrObserver.observe(el, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
        });
        return missing;
    }

    // Phòng thi: bảng đề được dựng động bên trong #tab-kiem-tra.
    function watchExamTab() {
        var tab = document.getElementById('tab-kiem-tra');
        if (!tab || tab.dataset.lddStyleFlags) return;
        tab.dataset.lddStyleFlags = '1';
        new MutationObserver(queue).observe(tab, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    }

    var tries = 0;
    function boot() {
        var missing = attach();
        watchExamTab();
        var header = document.getElementById('site-header');
        if (header && !headerResizeObserver && typeof ResizeObserver !== 'undefined') {
            headerResizeObserver = new ResizeObserver(queue);
            headerResizeObserver.observe(header);
        }
        queue();
        if (missing && tries++ < 120) setTimeout(boot, 500);
    }

    // Hộp thoại <dialog>: bắt mở/đóng qua prototype để không phải quan sát DOM.
    ['showModal', 'show', 'close'].forEach(function (name) {
        var original = HTMLDialogElement.prototype[name];
        if (typeof original !== 'function') return;
        HTMLDialogElement.prototype[name] = function () {
            var result = original.apply(this, arguments);
            queue();
            return result;
        };
    });
    document.addEventListener('close', queue, true);
    document.addEventListener('cancel', queue, true);
    document.addEventListener('click', function () { window.setTimeout(queue, 60); }, true);
    window.addEventListener('resize', queue, { passive: true });
    window.addEventListener('orientationchange', queue, { passive: true });

    window.LDDStyleFlags = { sync: sync };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
