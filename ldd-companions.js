/* LDD English — bạn đồng hành ở trang chủ: Cú (mặc định) + Mèo, Ếch, Sói (mua ở Cửa hàng, 200 điểm).
   Mọi con dùng chung tên lớp SVG của con cú (.ldd-owl-*) nên tiến độ học, mắt mở dần,
   vẫy tay, nhảy mừng và hiệu ứng tương tác trong ldd-owl-friend.js hoạt động giống hệt. */
(function () {
    'use strict';
    if (window.LDDCompanions) return;

    var STORE = 'ldd_companion_v1';
    var AUTH_KEY = 'sb-ywqbaksmmtvwbojcgsdd-auth-token';

    var META = {
        owl:  { name: 'Cú',   label: 'bạn Cú' },
        cat:  { name: 'Mèo Mochi', label: 'bạn Mèo', item: 'companion-cat' },
        frog: { name: 'Ếch Bống',  label: 'bạn Ếch', item: 'companion-frog' },
        wolf: { name: 'Sói Luna',  label: 'bạn Sói', item: 'companion-wolf' }
    };

    // Lời thoại + động tác riêng của từng bạn (động tác dùng chung nằm trong ldd-owl-friend.js).
    var VOICE = {
        owl: {
            call: 'Cú',
            start: ['Mình bắt đầu một việc nhỏ nhé!', 'Học 5 phút thôi cũng được nè!', 'Cú đang đợi em đấy!',
                'Đọc một bài báo ngắn không?', 'Ôn vài từ vựng cùng Cú nha!'],
            going: ['Em đang làm tốt lắm!', 'Cố thêm chút nữa thôi!', 'Cú cổ vũ em đây!', 'Uống ngụm nước rồi học tiếp nhé.'],
            done: ['Xong hết rồi, giỏi quá!', 'Cú tự hào về em!', 'Hôm nay em đỉnh thật!'],
            poke: ['Hihi, nhột quá!', 'Cú đây!', 'Chào em!', 'Đập tay nào!', 'Em gọi Cú hả?'],
            sleep: 'Zzz… Cú ngủ gật mất…', wake: 'Ơ, em quay lại rồi!', hello: 'Chào em, học cùng Cú nhé!',
            extra: []
        },
        cat: {
            call: 'Mochi',
            start: ['Meo! Mình học một chút nhé?', 'Mochi muốn nghe em đọc từ mới!', 'Một việc nhỏ thôi, meo~',
                'Đọc một bài báo ngắn cùng Mochi nha!', 'Ôn vài từ vựng rồi được nghỉ nè!'],
            going: ['Giỏi lắm, meo meo!', 'Cố thêm chút nữa thôi nha!', 'Mochi cổ vũ em đây!', 'Duỗi lưng một cái rồi học tiếp nhé.'],
            done: ['Xong hết rồi, giỏi quá, meo!', 'Mochi tự hào về em!', 'Hôm nay em đỉnh thật!'],
            poke: ['Meo! Nhột quá!', 'Mochi đây~', 'Gừ gừ… thích quá!', 'Đập tay nào!', 'Em gọi Mochi hả?'],
            sleep: 'Zzz… Mochi ngủ gật mất…', wake: 'Meo! Em quay lại rồi!', hello: 'Meo, chào em! Học cùng Mochi nhé!',
            extra: ['tail', 'ears']
        },
        frog: {
            call: 'Bống',
            start: ['Ộp ộp! Mình học một chút nhé?', 'Bống nhảy vào học cùng em nè!', 'Một việc nhỏ thôi, ộp!',
                'Đọc một bài báo ngắn cùng Bống nha!', 'Ôn vài từ vựng rồi nhảy tiếp nè!'],
            going: ['Em giỏi lắm, ộp ộp!', 'Cố thêm chút nữa thôi!', 'Bống cổ vũ em đây!', 'Uống ngụm nước rồi học tiếp nhé.'],
            done: ['Xong hết rồi, nhảy mừng thôi!', 'Bống tự hào về em!', 'Hôm nay em đỉnh thật!'],
            poke: ['Ộp! Nhột quá!', 'Bống đây~', 'Hihi, ộp ộp!', 'Đập tay nào!', 'Em gọi Bống hả?'],
            sleep: 'Zzz… Bống ngủ gật mất…', wake: 'Ộp! Em quay lại rồi!', hello: 'Ộp ộp, chào em! Học cùng Bống nhé!',
            extra: ['puff', 'leap']
        },
        wolf: {
            call: 'Luna',
            start: ['Gâu! Mình học một chút nhé?', 'Luna đã sẵn sàng rồi!', 'Một việc nhỏ thôi, em làm được!',
                'Đọc một bài báo ngắn cùng Luna nha!', 'Ôn vài từ vựng rồi cùng chạy tiếp!'],
            going: ['Em đang làm tốt lắm!', 'Cố thêm chút nữa thôi!', 'Luna cổ vũ em đây!', 'Nghỉ chút rồi mình chạy tiếp nhé.'],
            done: ['Xong hết rồi, hú lên nào!', 'Luna tự hào về em!', 'Hôm nay em đỉnh thật!'],
            poke: ['Gâu! Nhột quá!', 'Luna đây~', 'Hihi, vẫy đuôi nè!', 'Đập tay nào!', 'Em gọi Luna hả?'],
            sleep: 'Zzz… Luna ngủ gật mất…', wake: 'Gâu! Em quay lại rồi!', hello: 'Chào em, học cùng Luna nhé!',
            extra: ['tail', 'howl']
        }
    };

    function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

    // ---------- Phần dùng chung ----------
    var SHADOW = '<ellipse cx="68" cy="107" rx="37" ry="5" fill="#102d4e" opacity=".32"/>';
    var STARS = '<g class="ldd-owl-stars" fill="#ffe596"><path d="m17 23 3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z"/><path d="m117 6 2 5 6 1-4 4 1 6-5-3-5 3 1-6-4-4 6-1z"/><circle cx="126" cy="62" r="3"/><circle cx="11" cy="65" r="2.5"/></g>';
    var CHECK = '<g class="ldd-owl-check"><circle cx="107" cy="91" r="13" fill="#fff0ae" stroke="#19365a" stroke-width="2"/><path d="m101 91 4 4 7-9" fill="none" stroke="#19725d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>';
    var BOOK = '<g class="ldd-owl-book" stroke="#39478c" stroke-width="2" stroke-linejoin="round"><path d="M41 75q15-5 27 5 12-10 27-5v21q-15-4-27 5-12-9-27-5z" fill="#b792ff"/><path d="M68 80v21" fill="none"/></g>';
    var PENCIL = '<g class="ldd-owl-pencil"><path d="m83 92 15-25 5 3-15 25-6 4z" fill="#ffd47b" stroke="#19365a" stroke-width="1.5"/></g>';

    // Một cặp mắt có "mí" co giãn theo tiến độ, nhìn theo chuột, nhắm cười khi xong.
    function eyes(cfg) {
        var out = '<g class="ldd-owl-eye-opening">';
        cfg.xs.forEach(function (x, i) {
            out += '<g class="ldd-owl-eyes ldd-owl-eye-aperture">' +
                '<circle cx="' + x + '" cy="' + cfg.cy + '" r="' + cfg.r + '" fill="#fffaf0"' + (cfg.rim ? ' stroke="' + cfg.rim + '" stroke-width="2"' : '') + '/>' +
                '<g class="ldd-owl-pupils">' + cfg.pupil(x + (i ? -2 : 2), cfg.cy) + '</g>' +
                '<g class="ldd-owl-happy" fill="none" stroke="#19365a" stroke-width="3.5" stroke-linecap="round">' +
                '<path d="M' + (x - 6) + ' ' + (cfg.cy + 1) + 'q6-10 12 0"/></g></g>';
        });
        return out + '</g>';
    }

    // Tay vẫy (hiện ở mốc 1/3/4) — dùng chung tên lớp .ldd-owl-wing.
    function paw(fill, stroke, pad) {
        return '<path class="ldd-owl-wing" d="M99 62Q124 62 119 36Q116 27 110 37L99 50" fill="' + fill + '" stroke="' + stroke +
            '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
    }

    // ---------- MÈO ----------
    function cat(p) {
        var O = '#6b3a1a';
        var body = '<g class="ldd-owl-body">' +
            '<g class="ldd-owl-tail"><path d="M96 96C124 102 130 78 121 64" fill="none" stroke="' + O + '" stroke-width="13" stroke-linecap="round"/>' +
            '<path d="M96 96C124 102 130 78 121 64" fill="none" stroke="#f0a35a" stroke-width="7.5" stroke-linecap="round"/></g>' +
            '<path d="M33 36 29 5 57 23ZM103 36 107 5 79 23Z" fill="#f2a65a" stroke="' + O + '" stroke-width="3" stroke-linejoin="round"/>' +
            '<path class="ldd-owl-ear" d="M36 28 35 14 48 23ZM100 28 101 14 88 23Z" fill="#ff9fb2"/>' +
            '<ellipse cx="68" cy="65" rx="39" ry="42" fill="#f4b266" stroke="' + O + '" stroke-width="3"/>' +
            '<path d="M68 24v10M58 26l2 8M78 26l-2 8" stroke="#c9742f" stroke-width="3.5" stroke-linecap="round" fill="none"/>' +
            '<ellipse cx="68" cy="80" rx="25" ry="24" fill="#fff1dc"/>' +
            eyes({ xs: [52, 84], cy: 49, r: 15, pupil: function (cx, cy) {
                return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="9" ry="10" fill="#5bbd74"/><ellipse cx="' + cx + '" cy="' + cy +
                    '" rx="3" ry="7" fill="#19365a"/><circle cx="' + (cx + 2.5) + '" cy="' + (cy - 3) + '" r="2" fill="#fff"/>'; } }) +
            '<path d="M63 61h10l-5 5z" fill="#ff8fa3" stroke="' + O + '" stroke-width="1.5" stroke-linejoin="round"/>' +
            '<path d="M68 66v3M68 69q-5 5-10 1M68 69q5 5 10 1" fill="none" stroke="' + O + '" stroke-width="2" stroke-linecap="round"/>' +
            '<path d="M30 62 47 65M29 71 46 70M106 62 89 65M107 71 90 70" stroke="' + O + '" stroke-width="1.6" stroke-linecap="round"/>' +
            '<path d="M47 86Q68 97 89 86" fill="none" stroke="#e4504d" stroke-width="5" stroke-linecap="round"/><circle cx="68" cy="94" r="4.2" fill="#ffd54a" stroke="#a9781a" stroke-width="1.4"/>' +
            '<ellipse cx="51" cy="103" rx="11" ry="5.5" fill="#fff1dc" stroke="' + O + '" stroke-width="2"/><ellipse cx="85" cy="103" rx="11" ry="5.5" fill="#fff1dc" stroke="' + O + '" stroke-width="2"/>' +
            (p ? '' : BOOK + paw('#f4b266', O) + PENCIL) + '</g>';
        return body;
    }

    // ---------- ẾCH ----------
    function frog(p) {
        var O = '#2a6b3a';
        return '<g class="ldd-owl-body">' +
            '<circle cx="46" cy="36" r="19" fill="#6fcf6f" stroke="' + O + '" stroke-width="3"/><circle cx="90" cy="36" r="19" fill="#6fcf6f" stroke="' + O + '" stroke-width="3"/>' +
            '<ellipse cx="68" cy="71" rx="44" ry="35" fill="#6fcf6f" stroke="' + O + '" stroke-width="3"/>' +
            '<circle cx="46" cy="36" r="17" fill="#6fcf6f"/><circle cx="90" cy="36" r="17" fill="#6fcf6f"/>' +
            '<circle cx="27" cy="62" r="3.5" fill="#4fae58"/><circle cx="109" cy="62" r="3.5" fill="#4fae58"/><circle cx="68" cy="26" r="0" fill="#4fae58"/>' +
            '<ellipse cx="68" cy="88" rx="27" ry="17" fill="#e8ffd0"/>' +
            eyes({ xs: [46, 90], cy: 36, r: 14, rim: O, pupil: function (cx, cy) {
                return '<circle cx="' + cx + '" cy="' + cy + '" r="7.5" fill="#19365a"/><circle cx="' + (cx + 2.5) + '" cy="' + (cy - 3) + '" r="2.4" fill="#fff"/>'; } }) +
            '<circle cx="34" cy="68" r="5.5" fill="#ffb8a8" opacity=".9"/><circle cx="102" cy="68" r="5.5" fill="#ffb8a8" opacity=".9"/>' +
            '<circle cx="63" cy="57" r="1.5" fill="' + O + '"/><circle cx="73" cy="57" r="1.5" fill="' + O + '"/>' +
            '<path d="M45 66Q68 86 91 66" fill="none" stroke="' + O + '" stroke-width="3" stroke-linecap="round"/>' +
            '<ellipse class="ldd-owl-puff" cx="68" cy="84" rx="13" ry="8" fill="#ffd1dc" opacity=".0"/>' +
            '<path d="M30 102q-8 7 2 8h16q5-8-8-9zM106 102q8 7-2 8H88q-5-8 8-9z" fill="#6fcf6f" stroke="' + O + '" stroke-width="2.5" stroke-linejoin="round"/>' +
            (p ? '' : BOOK.replace('#b792ff', '#ffd47b') + paw('#6fcf6f', O) + PENCIL) + '</g>';
    }

    // ---------- SÓI ----------
    function wolf(p) {
        var O = '#2f3a55';
        return '<g class="ldd-owl-body">' +
            '<path class="ldd-owl-tail" d="M98 96Q132 96 128 64Q119 80 103 82Z" fill="#8f9bb3" stroke="' + O + '" stroke-width="3" stroke-linejoin="round"/>' +
            '<path d="M34 38 27 3 59 24ZM102 38 109 3 77 24Z" fill="#8f9bb3" stroke="' + O + '" stroke-width="3" stroke-linejoin="round"/>' +
            '<path class="ldd-owl-ear" d="M37 30 33 14 49 24ZM99 30 103 14 87 24Z" fill="#e3a9bb"/>' +
            '<ellipse cx="68" cy="65" rx="39" ry="42" fill="#8f9bb3" stroke="' + O + '" stroke-width="3"/>' +
            '<path d="M31 66Q22 80 36 90Q46 78 42 66ZM105 66Q114 80 100 90Q90 78 94 66Z" fill="#eef1f8"/>' +
            '<ellipse cx="68" cy="80" rx="26" ry="22" fill="#eef1f8"/>' +
            '<path d="M41 36l12 5M95 36l-12 5" stroke="' + O + '" stroke-width="3.5" stroke-linecap="round"/>' +
            eyes({ xs: [52, 84], cy: 50, r: 14, pupil: function (cx, cy) {
                return '<circle cx="' + cx + '" cy="' + cy + '" r="8.5" fill="#f2b632"/><circle cx="' + cx + '" cy="' + cy +
                    '" r="4.4" fill="#19365a"/><circle cx="' + (cx + 2.4) + '" cy="' + (cy - 3) + '" r="1.9" fill="#fff"/>'; } }) +
            '<ellipse cx="68" cy="70" rx="13" ry="10" fill="#fff"/><ellipse cx="68" cy="64" rx="6.5" ry="4.6" fill="' + O + '"/><ellipse cx="66" cy="62.6" rx="2" ry="1.2" fill="#fff" opacity=".8"/>' +
            '<path d="M68 68v5M68 73q-6 5-11 0M68 73q6 5 11 0" fill="none" stroke="' + O + '" stroke-width="2" stroke-linecap="round"/>' +
            '<path d="M41 88Q68 102 95 88L96 96Q68 110 40 96Z" fill="#e0555d" stroke="#7a2430" stroke-width="2.4" stroke-linejoin="round"/>' +
            '<path d="M82 99 88 111 97 106 92 96Z" fill="#e0555d" stroke="#7a2430" stroke-width="2.2" stroke-linejoin="round"/>' +
            '<ellipse cx="51" cy="103" rx="11" ry="5.5" fill="#eef1f8" stroke="' + O + '" stroke-width="2"/><ellipse cx="85" cy="103" rx="11" ry="5.5" fill="#eef1f8" stroke="' + O + '" stroke-width="2"/>' +
            (p ? '' : BOOK + paw('#8f9bb3', O) + PENCIL) + '</g>';
    }

    var BUILDERS = { cat: cat, frog: frog, wolf: wolf };

    function svg(key, opts) {
        opts = opts || {};
        if (key === 'owl' || !BUILDERS[key]) {
            return typeof window.LDDOwlSvg === 'function' ? window.LDDOwlSvg() : '';
        }
        var meta = META[key];
        var cls = opts.preview ? 'ldd-companion-preview-svg' : 'ldd-companion-owl';
        return '<svg class="' + cls + '" data-companion="' + key + '" viewBox="0 0 136 116" aria-' +
            (opts.preview ? 'label="' + esc(meta.name) + '" role="img"' : 'hidden="true"') + ' focusable="false">' +
            SHADOW + BUILDERS[key](!!opts.preview) + (opts.preview ? '' : STARS + CHECK) + '</svg>';
    }

    // ---------- Trạng thái đang trang bị ----------
    function sessionUid() {
        try {
            var raw = localStorage.getItem(AUTH_KEY);
            var s = raw && JSON.parse(raw);
            return (s && (s.user && s.user.id || s.currentSession && s.currentSession.user && s.currentSession.user.id)) || '';
        } catch (_) { return ''; }
    }

    var current = null;
    function readCache() {
        try {
            var c = JSON.parse(localStorage.getItem(STORE) || 'null');
            if (c && c.uid && c.uid === sessionUid() && META[c.key]) return c.key;
        } catch (_) {}
        return 'owl';
    }

    function currentKey() {
        if (current === null) current = readCache();
        return current;
    }

    // Thay mascot đang hiển thị mà không cần dựng lại cả trang chủ.
    function swapDom() {
        var key = currentKey();
        document.querySelectorAll('.ldd-study-companion').forEach(function (box) {
            var old = box.querySelector('.ldd-companion-owl');
            if (!old) return;
            var now = old.getAttribute('data-companion') || 'owl';
            if (now === key) return;
            var markup = svg(key);
            if (!markup) return;
            var tpl = document.createElement('template');
            tpl.innerHTML = markup.trim();
            var next = tpl.content.firstElementChild;
            if (next) old.replaceWith(next);
        });
    }

    function setCurrent(key, uid) {
        if (!META[key]) key = 'owl';
        var changed = key !== currentKey();
        current = key;
        try {
            if (key === 'owl' || !uid) localStorage.removeItem(STORE);
            else localStorage.setItem(STORE, JSON.stringify({ uid: uid, key: key }));
        } catch (_) {}
        if (changed) {
            swapDom();
            document.dispatchEvent(new CustomEvent('ldd:companion-changed', { detail: { key: key } }));
        }
    }

    window.LDDCompanions = {
        META: META,
        voice: function (key) { return VOICE[key] || VOICE.owl; },
        svg: svg,
        current: currentKey,
        setCurrent: setCurrent,
        swap: swapDom,
        keyForItem: function (itemId) {
            for (var k in META) if (META[k].item === itemId) return k;
            return null;
        }
    };
})();
