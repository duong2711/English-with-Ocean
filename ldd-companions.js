/* LDD English — bạn đồng hành ở trang chủ: Cú (mặc định) + Mèo, Ếch, Sói (mua ở Cửa hàng, 200 điểm).
   Mọi con dùng chung tên lớp SVG của con cú (.ldd-owl-*) nên tiến độ học, mắt mở dần,
   vẫy tay, nhảy mừng và hiệu ứng tương tác trong ldd-owl-friend.js hoạt động giống hệt. */
(function () {
    'use strict';
    if (window.LDDCompanions) return;

    var STORE = 'ldd_companion_v1';
    var AUTH_KEY = 'sb-ywqbaksmmtvwbojcgsdd-auth-token';

    var META = {
        owl:  { name: 'Oci',  label: 'bạn Oci' },
        cat:  { name: 'Mèo Mochi', label: 'bạn Mèo', item: 'companion-cat' },
        frog: { name: 'Ếch Bống',  label: 'bạn Ếch', item: 'companion-frog' },
        wolf: { name: 'Sói Luna',  label: 'bạn Sói', item: 'companion-wolf' }
    };

    // Lời thoại + động tác riêng của từng bạn (động tác dùng chung nằm trong ldd-owl-friend.js).
    var VOICE = {
        oci: {
            call: 'Oci', start: ['Mình học một chút nhé!', 'Oci đang đợi em đấy!', 'Cùng ôn từ mới nha!'],
            going: ['Em đang làm tốt lắm!', 'Oci cổ vũ em đây!', 'Cố thêm chút nữa thôi!'],
            done: ['Oci tự hào về em!', 'Hoàn thành hôm nay rồi!'],
            poke: ['Hihi, nhột quá!', 'Oci đây!', 'Chào em!', 'Đập tay nào!'],
            sleep: 'Zzz… Oci ngủ gật mất…', wake: 'Ơ, em quay lại rồi!', hello: 'Chào em, học cùng Oci nhé!', extra: []
        },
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
    var SHADOW = '<ellipse cx="68" cy="107" rx="37" ry="5" fill="#102d4e" opacity=".16"/>';
    var STARS = '<g class="ldd-owl-stars" fill="#ffe596"><path d="m17 23 3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z"/><path d="m117 6 2 5 6 1-4 4 1 6-5-3-5 3 1-6-4-4 6-1z"/><circle cx="126" cy="62" r="3"/><circle cx="11" cy="65" r="2.5"/></g>';
    var CHECK = '<g class="ldd-owl-check"><circle cx="107" cy="91" r="13" fill="#fff0ae" stroke="#19365a" stroke-width="2"/><path d="m101 91 4 4 7-9" fill="none" stroke="#19725d" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g>';
    var BOOK = '<g class="ldd-owl-book" stroke="#39478c" stroke-width="2" stroke-linejoin="round"><path d="M41 75q15-5 27 5 12-10 27-5v21q-15-4-27 5-12-9-27-5z" fill="#b792ff"/><path d="M68 80v21" fill="none"/></g>';
    var PENCIL = '<g class="ldd-owl-pencil"><path d="m83 92 15-25 5 3-15 25-6 4z" fill="#ffd47b" stroke="#19365a" stroke-width="1.5"/></g>';

    // Một cặp mắt có "mí" co giãn theo tiến độ, nhìn theo chuột, nhắm cười khi xong.
    function eyes(cfg) {
        var out = '<g class="ldd-owl-eye-opening">';
        cfg.xs.forEach(function (x, i) {
            out += '<g class="ldd-owl-eyes ldd-owl-eye-aperture">' +
                '<circle class="ldd-owl-eyewhite" cx="' + x + '" cy="' + cfg.cy + '" r="' + cfg.r + '" fill="#fffaf0"' + (cfg.rim ? ' stroke="' + cfg.rim + '" stroke-width="2"' : '') + '/>' +
                '<g class="ldd-owl-pupils">' + cfg.pupil(x + (i ? -2 : 2), cfg.cy) + '</g>' +
                (cfg.preview ? '' : '<g class="ldd-owl-happy" fill="none" stroke="#19365a" stroke-width="4.2" stroke-linecap="round">' +
                '<path d="M' + (x - 8) + ' ' + (cfg.cy + 3) + 'q8-13 16 0"/></g>') + '</g>';
        });
        return out + '</g>';
    }

    // Tay vẫy (hiện ở mốc 1/3/4) — dùng chung tên lớp .ldd-owl-wing.
    function paw(fill, stroke, tipX) {
        var x = tipX || 121;
        var d = 'M97 97Q' + x + ' 99 ' + x + ' 72';
        return '<g class="ldd-owl-wing"><path d="' + d + '" fill="none" stroke="' + stroke + '" stroke-width="14" stroke-linecap="round"/>' +
            '<path d="' + d + '" fill="none" stroke="' + fill + '" stroke-width="8.4" stroke-linecap="round"/>' +
            '<circle cx="' + x + '" cy="70" r="2.2" fill="#fff" opacity=".55"/></g>';
    }

    // ---------- MÈO ----------
    function cat(p) {
        var O = '#875b47', F = '#f4bd86', L = '#fff3e4';
        return '<g class="ldd-owl-body">' +
            '<g class="ldd-owl-tail"><path d="M92 98C126 104 134 76 120 62" fill="none" stroke="' + O + '" stroke-width="14" stroke-linecap="round"/>' +
            '<path d="M92 98C126 104 134 76 120 62" fill="none" stroke="' + F + '" stroke-width="8.5" stroke-linecap="round"/>' +
            '<path d="M123 70 117 60" stroke="#c9742f" stroke-width="8.5" stroke-linecap="round"/></g>' +
            '<ellipse cx="68" cy="89" rx="31" ry="21" fill="' + F + '" stroke="' + O + '" stroke-width="2.2"/>' +
            '<ellipse cx="68" cy="93" rx="19" ry="14" fill="' + L + '"/>' +
            '<ellipse cx="50" cy="104" rx="11" ry="6.5" fill="' + L + '" stroke="' + O + '" stroke-width="1.8"/><ellipse cx="86" cy="104" rx="11" ry="6.5" fill="' + L + '" stroke="' + O + '" stroke-width="1.8"/>' +
            '<path d="M44 106v-3M50 106v-3M56 106v-3M80 106v-3M86 106v-3M92 106v-3" stroke="' + O + '" stroke-width="1.4" stroke-linecap="round"/>' +
            '<path d="M27 46C21 22 23 6 30 6C41 7 53 15 60 24Z" fill="' + F + '" stroke="' + O + '" stroke-width="2.2" stroke-linejoin="round"/>' +
            '<path d="M109 46C115 22 113 6 106 6C95 7 83 15 76 24Z" fill="' + F + '" stroke="' + O + '" stroke-width="2.2" stroke-linejoin="round"/>' +
            '<path class="ldd-owl-ear" d="M33 37C31 23 32 15 35 14C41 15 47 19 52 24ZM103 37C105 23 104 15 101 14C95 15 89 19 84 24Z" fill="#ff9fb2"/>' +
            '<ellipse cx="68" cy="52" rx="44" ry="37" fill="' + F + '" stroke="' + O + '" stroke-width="2.2"/>' +
            '<path d="M68 17v11M57 19l3 9M79 19l-3 9" stroke="#c9742f" stroke-width="3.6" stroke-linecap="round" fill="none"/>' +
            '<path d="M25 52 33 53M26 62 34 60M111 52 103 53M110 62 102 60" stroke="#c9742f" stroke-width="3.2" stroke-linecap="round"/>' +
            '<ellipse cx="57" cy="68" rx="14" ry="10" fill="' + L + '"/><ellipse cx="79" cy="68" rx="14" ry="10" fill="' + L + '"/>' +
            '<ellipse cx="45" cy="28" rx="11" ry="4.5" fill="#fff" opacity=".28" transform="rotate(-24 45 28)"/>' +
            '<circle cx="35" cy="63" r="6" fill="#ff8aa0" opacity=".5"/><circle cx="101" cy="63" r="6" fill="#ff8aa0" opacity=".5"/>' +
            eyes({ preview: p, xs: [50, 86], cy: 48, r: 13.5, rim: O, pupil: function (cx, cy) {
                return '<circle cx="' + cx + '" cy="' + cy + '" r="10" fill="#4fc27d"/><circle cx="' + cx + '" cy="' + cy + '" r="10" fill="none" stroke="#2c8a56" stroke-width="1.6"/>' +
                    '<ellipse cx="' + cx + '" cy="' + cy + '" rx="3.6" ry="8" fill="#17304a"/><circle cx="' + (cx + 3.4) + '" cy="' + (cy - 4) + '" r="2.8" fill="#fff"/><circle cx="' + (cx - 3) + '" cy="' + (cy + 4) + '" r="1.4" fill="#fff"/>'; } }) +
            '<path d="M63.5 60h9l-4.5 5.2z" fill="#ff7f9b" stroke="' + O + '" stroke-width="1.6" stroke-linejoin="round"/>' +
            '<path d="M68 65.5v3M68 68.5q-5 5-10.5 1.2M68 68.5q5 5 10.5 1.2" fill="none" stroke="' + O + '" stroke-width="2" stroke-linecap="round"/>' +
            '<path d="M22 66 40 68M23 74 40 72M114 66 96 68M113 74 96 72" stroke="' + O + '" stroke-width="1.6" stroke-linecap="round" opacity=".85"/>' +
            '<path d="M47 82Q68 94 89 82" fill="none" stroke="#e4504d" stroke-width="5.5" stroke-linecap="round"/><circle cx="68" cy="91" r="4.6" fill="#ffd54a" stroke="#a9781a" stroke-width="1.5"/><path d="M66 91h4" stroke="#a9781a" stroke-width="1.2"/>' +
            (p ? '' : BOOK + paw(F, O) + PENCIL) + '</g>';
    }

    // ---------- ẾCH ----------
    function frog(p) {
        var O = '#427956', G = '#98d69a', D = '#72b77c';
        return '<g class="ldd-owl-body">' +
            '<path d="M24 98q-9 7 3 11h18q4-9-9-12zM112 98q9 7-3 11H91q-4-9 9-12z" fill="' + G + '" stroke="' + O + '" stroke-width="2.2" stroke-linejoin="round"/>' +
            '<path d="M30 105v3M36 106v3M42 106v3M106 105v3M100 106v3M94 106v3" stroke="' + O + '" stroke-width="1.4" stroke-linecap="round"/>' +
            '<circle cx="45" cy="34" r="20" fill="' + G + '" stroke="' + O + '" stroke-width="2.2"/><circle cx="91" cy="34" r="20" fill="' + G + '" stroke="' + O + '" stroke-width="2.2"/>' +
            '<ellipse cx="68" cy="70" rx="46" ry="35" fill="' + G + '" stroke="' + O + '" stroke-width="2.2"/>' +
            '<circle cx="45" cy="34" r="18.2" fill="' + G + '"/><circle cx="91" cy="34" r="18.2" fill="' + G + '"/>' +
            '<circle cx="64" cy="46" r="3.4" fill="' + D + '"/><circle cx="74" cy="43" r="2.6" fill="' + D + '"/><circle cx="68" cy="52" r="2" fill="' + D + '"/><circle cx="26" cy="64" r="4.2" fill="' + D + '"/><circle cx="110" cy="64" r="4.2" fill="' + D + '"/><circle cx="31" cy="76" r="2.6" fill="' + D + '"/><circle cx="105" cy="76" r="2.6" fill="' + D + '"/>' +
            '<ellipse cx="68" cy="86" rx="29" ry="19" fill="#eaffd2"/><path d="M52 90q16 6 32 0M55 96q13 4 26 0" fill="none" stroke="#b8e49a" stroke-width="2" stroke-linecap="round"/>' +
            '<ellipse cx="38" cy="22" rx="9" ry="4" fill="#fff" opacity=".35" transform="rotate(-25 38 22)"/>' +
            eyes({ preview: p, xs: [45, 91], cy: 34, r: 15, rim: O, pupil: function (cx, cy) {
                return '<circle cx="' + cx + '" cy="' + cy + '" r="9" fill="#17304a"/><circle cx="' + (cx + 3.4) + '" cy="' + (cy - 4) + '" r="3.2" fill="#fff"/><circle cx="' + (cx - 3.2) + '" cy="' + (cy + 4) + '" r="1.5" fill="#fff"/>'; } }) +
            '<circle cx="32" cy="68" r="6.5" fill="#ff8fa3" opacity=".75"/><circle cx="104" cy="68" r="6.5" fill="#ff8fa3" opacity=".75"/>' +
            '<circle cx="63.5" cy="58" r="1.6" fill="' + O + '"/><circle cx="72.5" cy="58" r="1.6" fill="' + O + '"/>' +
            '<path d="M42 66Q68 90 94 66" fill="none" stroke="' + O + '" stroke-width="3.2" stroke-linecap="round"/><path d="M42 66l-3-2M94 66l3-2" stroke="' + O + '" stroke-width="2.6" stroke-linecap="round"/>' +
            '<ellipse class="ldd-owl-puff" cx="68" cy="80" rx="13" ry="8" fill="#ffc2cf" opacity="0"/>' +
            (p ? '' : BOOK.replace('#b792ff', '#ffd47b') + paw(G, O, 125) + PENCIL) + '</g>';
    }

    // ---------- SÓI ----------
    function wolf(p) {
        var O = '#505b75', F = '#a6b4cc', DK = '#8595b3', L = '#f3f5fa';
        return '<g class="ldd-owl-body">' +
            '<g class="ldd-owl-tail"><path d="M92 100Q134 102 130 62Q124 82 100 84Z" fill="' + F + '" stroke="' + O + '" stroke-width="2.2" stroke-linejoin="round"/><path d="M128 72Q130 62 129 64Q124 80 112 86Q124 84 128 72Z" fill="' + L + '"/></g>' +
            '<ellipse cx="68" cy="90" rx="30" ry="20" fill="' + F + '" stroke="' + O + '" stroke-width="2.2"/>' +
            '<ellipse cx="68" cy="94" rx="18" ry="13" fill="' + L + '"/>' +
            '<ellipse cx="50" cy="104" rx="11" ry="6.5" fill="' + L + '" stroke="' + O + '" stroke-width="1.8"/><ellipse cx="86" cy="104" rx="11" ry="6.5" fill="' + L + '" stroke="' + O + '" stroke-width="1.8"/>' +
            '<path d="M80 98 82 109 93 106 91 96Z" fill="#e0555d" stroke="#7a2430" stroke-width="2.4" stroke-linejoin="round"/>' +
            '<path d="M30 46 21 5 59 24ZM106 46 115 5 77 24Z" fill="' + F + '" stroke="' + O + '" stroke-width="2.2" stroke-linejoin="round"/>' +
            '<path class="ldd-owl-ear" d="M33 36 28 15 49 25ZM103 36 108 15 87 25Z" fill="#e8a8bb"/>' +
            '<path d="M24 56C20 78 30 92 44 90L50 70ZM112 56C116 78 106 92 92 90L86 70Z" fill="' + L + '" stroke="' + O + '" stroke-width="2.2" stroke-linejoin="round"/>' +
            '<ellipse cx="68" cy="53" rx="44" ry="37" fill="' + F + '" stroke="' + O + '" stroke-width="2.2"/>' +
            '<path d="M24 62C24 82 40 92 54 88L50 70ZM112 62C112 82 96 92 82 88L86 70Z" fill="' + L + '"/>' +
            '<path d="M46 56Q68 48 90 56Q92 86 68 92Q44 86 46 56Z" fill="' + L + '"/>' +
            '<ellipse cx="68" cy="28" rx="20" ry="8" fill="' + DK + '"/>' +
            '<path d="M68 14c-4 4-4 9 0 13 4-4 4-9 0-13z" fill="#ffd87a" stroke="#b4842a" stroke-width="1.2"/>' +
            '<ellipse cx="44" cy="30" rx="9" ry="4" fill="#fff" opacity=".25" transform="rotate(-24 44 30)"/>' +
            '<path d="M37 37q7-4 13 0M99 37q-7-4-13 0" stroke="' + O + '" stroke-width="2.8" stroke-linecap="round"/>' +
            eyes({ preview: p, xs: [51, 85], cy: 50, r: 12.5, rim: O, pupil: function (cx, cy) {
                return '<circle cx="' + cx + '" cy="' + cy + '" r="9" fill="#f5b72f"/><circle cx="' + cx + '" cy="' + cy + '" r="9" fill="none" stroke="#c98a14" stroke-width="1.4"/>' +
                    '<circle cx="' + cx + '" cy="' + cy + '" r="4.6" fill="#17304a"/><circle cx="' + (cx + 3.2) + '" cy="' + (cy - 3.6) + '" r="2.5" fill="#fff"/><circle cx="' + (cx - 2.8) + '" cy="' + (cy + 3.4) + '" r="1.2" fill="#fff"/>'; } }) +
            '<ellipse cx="68" cy="68" rx="9" ry="6.5" fill="' + O + '"/><ellipse cx="65.5" cy="66" rx="2.8" ry="1.5" fill="#fff" opacity=".75"/>' +
            '<path d="M68 74v4M68 78q-6 5.5-12 0.5M68 78q6 5.5 12 0.5" fill="none" stroke="' + O + '" stroke-width="2.2" stroke-linecap="round"/>' +
            '<circle cx="39" cy="68" r="5.5" fill="#ff9aa8" opacity=".5"/><circle cx="97" cy="68" r="5.5" fill="#ff9aa8" opacity=".5"/>' +
            '<path d="M42 86Q68 100 94 86L96 95Q68 109 40 95Z" fill="#e0555d" stroke="#7a2430" stroke-width="2.4" stroke-linejoin="round"/><path d="M52 93q16 6 32 0" stroke="#fff" stroke-width="1.6" opacity=".45" fill="none" stroke-linecap="round"/>' +
            (p ? '' : BOOK + paw(F, O) + PENCIL) + '</g>';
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
    var previewKey = null;
    function readCache() {
        try {
            var c = JSON.parse(localStorage.getItem(STORE) || 'null');
            if (c && c.uid && c.uid === sessionUid() && META[c.key]) return c.key;
        } catch (_) {}
        return 'owl';
    }

    function persistedKey() {
        if (current === null) current = readCache();
        return current;
    }

    function currentKey() {
        return previewKey !== null ? previewKey : persistedKey();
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
        previewKey = null;
        current = key;
        try {
            if (key === 'owl' || !uid) localStorage.removeItem(STORE);
            else localStorage.setItem(STORE, JSON.stringify({ uid: uid, key: key }));
        } catch (_) {}
        if (changed) {
            swapDom();
            document.dispatchEvent(new CustomEvent('ldd:companion-changed', { detail: { key: key, preview: false } }));
        }
    }

    // Temporary preview is scoped to this page's memory, never localStorage.
    function previewCurrent(key) {
        if (!META[key]) key = 'owl';
        if (previewKey === key) return;
        previewKey = key;
        swapDom();
    }

    function clearPreview() {
        if (previewKey === null) return;
        previewKey = null;
        swapDom();
    }

    window.LDDCompanions = {
        META: META,
        voice: function (key) { return VOICE[key === 'owl' ? 'oci' : key] || VOICE.oci; },
        svg: svg,
        current: currentKey,
        setCurrent: setCurrent,
        previewCurrent: previewCurrent,
        clearPreview: clearPreview,
        swap: swapDom,
        keyForItem: function (itemId) {
            for (var k in META) if (META[k].item === itemId) return k;
            return null;
        }
    };
    document.dispatchEvent(new Event('ldd:friend-ready'));
})();
