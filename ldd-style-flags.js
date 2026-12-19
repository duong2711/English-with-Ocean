/* LDD English — trạng thái giao diện không liên quan trò chơi.
   Chỉ quản lý hộp thoại giải trí và trạng thái ẩn tra từ trong bài kiểm tra. */
(function () {
    'use strict';
    if (window.LDDStyleFlags) return;

    var root = document.documentElement;
    var ENT_MODAL = 'dialog.ldd-comic-overlay[open], dialog.ldd-ent-upload-dialog[open]';
    var EXAM_NO_LOOKUP = '#tab-kiem-tra.active #ldd-school-exams-panel:not([hidden]) #ldd-mlh7-text';
    var queued = false;

    function set(name, on) {
        if (root.classList.contains(name) !== on) root.classList.toggle(name, on);
    }

    function sync() {
        queued = false;
        set('ldd-ent-modal-open', !!document.querySelector(ENT_MODAL));
        set('ldd-exam-lookup-off', !!document.querySelector(EXAM_NO_LOOKUP));
    }

    function queue() {
        if (queued) return;
        queued = true;
        window.requestAnimationFrame(sync);
    }

    function watchExamTab() {
        var tab = document.getElementById('tab-kiem-tra');
        if (!tab) return false;
        if (tab.dataset.lddNonGameFlags) return true;
        tab.dataset.lddNonGameFlags = '1';
        new MutationObserver(queue).observe(tab, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['class', 'hidden']
        });
        return true;
    }

    function watchEntertainmentTab() {
        var tab = document.getElementById('tab-giai-tri');
        if (!tab) return false;
        if (tab.dataset.lddNonGameFlags) return true;
        tab.dataset.lddNonGameFlags = '1';
        new MutationObserver(queue).observe(tab, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['open']
        });
        return true;
    }

    var tries = 0;
    function boot() {
        var ready = watchExamTab() && watchEntertainmentTab();
        queue();
        if (!ready && tries++ < 120) window.setTimeout(boot, 500);
    }

    if (typeof HTMLDialogElement !== 'undefined') {
        ['showModal', 'show', 'close'].forEach(function (name) {
            var original = HTMLDialogElement.prototype[name];
            if (typeof original !== 'function') return;
            HTMLDialogElement.prototype[name] = function () {
                var result = original.apply(this, arguments);
                queue();
                return result;
            };
        });
    }

    document.addEventListener('close', queue, true);
    document.addEventListener('cancel', queue, true);
    document.addEventListener('click', function () { window.setTimeout(queue, 60); }, true);
    window.addEventListener('resize', queue, { passive: true });

    window.LDDStyleFlags = { sync: sync };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
