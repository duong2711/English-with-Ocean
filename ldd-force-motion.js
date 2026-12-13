/* LDD English — luôn bật hiệu ứng, kể cả khi máy đã tắt "Animation effects".
   Vô hiệu các điều kiện prefers-reduced-motion trong CSS và matchMedia của web.
   Ai bị chóng mặt: mở web với ?ldd-motion=system để theo lại cài đặt của máy
   (được ghi nhớ trên trình duyệt đó); ?ldd-motion=full để bật lại.
   Muốn bỏ hẳn: xóa thẻ <script> của file này trong index.html. */
(function () {
    'use strict';

    var KEY = 'ldd-motion-mode';
    var param = new URLSearchParams(window.location.search).get('ldd-motion');
    var saved = null;
    try {
        if (param === 'system') window.localStorage.setItem(KEY, 'system');
        if (param === 'full') window.localStorage.removeItem(KEY);
        saved = window.localStorage.getItem(KEY);
    } catch (_) {}
    if (param === 'off' || param === 'system' || saved === 'system') return;

    var REDUCE = /\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/gi;
    var NO_PREFERENCE = /\(\s*prefers-reduced-motion\s*:\s*no-preference\s*\)/gi;

    function rewrite(query) {
        // (max-width: 0px) không bao giờ đúng, (min-width: 0px) luôn đúng.
        return String(query)
            .replace(REDUCE, '(max-width: 0px)')
            .replace(NO_PREFERENCE, '(min-width: 0px)');
    }

    if (window.matchMedia) {
        var nativeMatchMedia = window.matchMedia.bind(window);
        window.matchMedia = function (query) {
            return nativeMatchMedia(rewrite(query));
        };
    }

    function fixMedia(media) {
        if (media && media.mediaText.indexOf('prefers-reduced-motion') !== -1) {
            media.mediaText = rewrite(media.mediaText);
        }
    }

    function fixRules(rules) {
        Array.prototype.forEach.call(rules, function (rule) {
            fixMedia(rule.media);
            if (rule.styleSheet) fixSheet(rule.styleSheet);
            if (rule.cssRules) fixRules(rule.cssRules);
        });
    }

    function fixSheet(sheet) {
        if (!sheet) return;
        try {
            fixMedia(sheet.media);
            fixRules(sheet.cssRules);
        } catch (_) {
            // File CSS từ tên miền khác không cho đọc; bỏ qua.
        }
    }

    function fixAll() {
        Array.prototype.forEach.call(document.styleSheets, fixSheet);
    }

    // File CSS và thẻ <style> được thêm sau cũng phải xử lý.
    document.addEventListener('load', function (event) {
        var node = event.target;
        if (node && node.tagName === 'LINK') fixSheet(node.sheet);
    }, true);
    new MutationObserver(function (records) {
        records.forEach(function (record) {
            if (record.target.nodeName === 'STYLE') fixSheet(record.target.sheet);
            record.addedNodes.forEach(function (node) {
                if (node.nodeName === 'STYLE') fixSheet(node.sheet);
            });
        });
    }).observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', fixAll);
    window.addEventListener('load', fixAll);
    fixAll();
})();
