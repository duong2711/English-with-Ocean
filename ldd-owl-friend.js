/* LDD English — bạn cú ở trang chủ biết tương tác.
   Mắt nhìn theo chuột, chạm vào thì phản ứng, lâu lâu tự rủ học, vắng lâu thì ngủ gật.
   Chỉ thêm hiệu ứng lên con cú có sẵn; không đụng tiến độ học. Tắt: ?ldd-owl=off */
(function () {
    'use strict';
    if (new URLSearchParams(window.location.search).get('ldd-owl') === 'off') return;

    var OWL = '#tab-trang-chu .ldd-companion-owl';
    var SLEEP_AFTER = 75000;
    var LINES = {
        start: ['Mình bắt đầu một việc nhỏ nhé!', 'Học 5 phút thôi cũng được nè!', 'Cú đang đợi em đấy!',
            'Đọc một bài báo ngắn không?', 'Ôn vài từ vựng cùng Cú nha!'],
        going: ['Em đang làm tốt lắm!', 'Cố thêm chút nữa thôi!', 'Cú cổ vũ em đây!', 'Uống ngụm nước rồi học tiếp nhé.'],
        done: ['Xong hết rồi, giỏi quá!', 'Cú tự hào về em!', 'Hôm nay em đỉnh thật!'],
        poke: ['Hihi, nhột quá!', 'Cú đây!', 'Chào em!', 'Đập tay nào!', 'Em gọi Cú hả?']
    };

    var lastActive = Date.now();
    var asleep = false;
    var bubble = null;
    var bubbleTimer = 0;
    var idleTimer = 0;
    var lastLine = '';
    var greeted = false;

    function reduced() {
        return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function pick(list) {
        var line = list[Math.floor(Math.random() * list.length)];
        if (line === lastLine) line = list[(list.indexOf(line) + 1) % list.length];
        lastLine = line;
        return line;
    }

    function currentOwl() {
        return document.querySelector(OWL);
    }

    function currentActiveTab() {
        return document.querySelector('.main-tab-content.active');
    }

    function isHomeActive() {
        var tab = currentActiveTab();
        return !!(tab && tab.id === 'tab-trang-chu' && tab.getClientRects().length);
    }

    // Chỉ diễn khi học viên thật sự nhìn thấy cú (không bị che, không ở tab khác).
    function visible(owl) {
        if (!owl || document.hidden) return false;
        var r = owl.getBoundingClientRect();
        if (!r.width || !r.height) return false;
        var x = r.left + r.width / 2, y = r.top + r.height / 2;
        if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) return false;
        var top = document.elementFromPoint(x, y);
        return !!top && (top === owl || owl.contains(top) || top.contains(owl));
    }

    function hideBubble() {
        window.clearTimeout(bubbleTimer);
        if (bubble) bubble.remove();
        bubble = null;
    }

    // Trên trang chủ, lời thoại bám theo mascot. Ở các trang/bài test khác,
    // dùng bong bóng cố định ở góc màn hình để không biến mất khi tab chủ bị ẩn.
    function say(owl, text) {
        hideBubble();
        bubble = document.createElement('div');
        var homeVisible = visible(owl);
        bubble.className = 'ldd-owl-bubble' + (homeVisible ? '' : ' is-global');
        bubble.setAttribute('role', 'status');
        bubble.textContent = homeVisible ? text : '🦉 Cú: ' + text;
        document.body.appendChild(bubble);

        if (homeVisible) {
            var r = owl.getBoundingClientRect();
            var w = bubble.offsetWidth, h = bubble.offsetHeight;
            var center = r.left + r.width / 2;
            var left = Math.max(8, Math.min(center - w / 2, document.documentElement.clientWidth - w - 8));
            var below = r.top - h - 10 < 8;
            bubble.style.left = left + 'px';
            bubble.style.top = (below ? r.bottom + 8 : r.top - h - 6) + 'px';
            bubble.style.setProperty('--ldd-owl-tail', Math.max(14, Math.min(center - left, w - 14)) + 'px');
            bubble.classList.toggle('is-below', below);
        }
        bubbleTimer = window.setTimeout(hideBubble, homeVisible ? 3600 : 7000);
    }

    function move(owl, selector, frames, options) {
        var node = selector ? owl.querySelector(selector) : owl;
        if (node && node.animate && !reduced()) node.animate(frames, options);
    }

    // Hiện tạm một chi tiết vốn đang ẩn (cánh vẫy, mắt cười).
    function flash(owl, selector, ms) {
        owl.querySelectorAll(selector).forEach(function (node) {
            node.style.display = 'inline';
            window.setTimeout(function () { node.style.display = ''; }, ms);
        });
    }

    // Mở to mắt một lúc rồi trả lại độ mở theo tiến độ học.
    function wideEyes(owl, ms) {
        var box = owl.closest('.ldd-study-companion');
        if (!box) return;
        if (box.dataset.owlEyes === undefined) {
            box.dataset.owlEyes = box.style.getPropertyValue('--ldd-owl-eye-radius');
        }
        box.style.setProperty('--ldd-owl-eye-radius', '50%');
        window.clearTimeout(box.lddEyeTimer);
        box.lddEyeTimer = window.setTimeout(function () {
            box.style.setProperty('--ldd-owl-eye-radius', box.dataset.owlEyes);
            delete box.dataset.owlEyes;
        }, ms);
    }

    var ACTIONS = {
        hop: function (owl) {
            move(owl, '.ldd-owl-body', [
                { transform: 'translateY(0) scale(1,1)' }, { transform: 'translateY(2px) scale(1.06,.92)' },
                { transform: 'translateY(-10px) scale(.97,1.05)' }, { transform: 'translateY(0) scale(1,1)' }
            ], { duration: 620, easing: 'ease-in-out', iterations: 2 });
        },
        wave: function (owl) {
            flash(owl, '.ldd-owl-wing', 2000);
            move(owl, '.ldd-owl-wing', [
                { transform: 'rotate(0deg)' }, { transform: 'rotate(-24deg)' }, { transform: 'rotate(0deg)' }
            ], { duration: 500, iterations: 4, easing: 'ease-in-out' });
        },
        tilt: function (owl) {
            move(owl, '.ldd-owl-body', [
                { transform: 'rotate(0deg)' }, { transform: 'rotate(-9deg)', offset: .3 },
                { transform: 'rotate(-9deg)', offset: .65 }, { transform: 'rotate(0deg)' }
            ], { duration: 1500, easing: 'ease-in-out' });
        },
        wiggle: function (owl) {
            move(owl, null, [
                { transform: 'rotate(0deg)' }, { transform: 'rotate(-7deg)' }, { transform: 'rotate(7deg)' },
                { transform: 'rotate(-4deg)' }, { transform: 'rotate(0deg)' }
            ], { duration: 650, easing: 'ease-in-out' });
        }
    };

    function act(owl) {
        var names = Object.keys(ACTIONS);
        ACTIONS[names[Math.floor(Math.random() * names.length)]](owl);
    }

    function mood(owl) {
        var box = owl.closest('.ldd-study-companion');
        var level = box ? Number(box.dataset.milestone || 0) : 0;
        return level >= 4 ? LINES.done : level > 0 ? LINES.going : LINES.start;
    }

    function poke(owl) {
        asleep = false;
        lastActive = Date.now();
        owl.classList.remove('is-asleep');
        wideEyes(owl, 2600);
        act(owl);
        say(owl, pick(Math.random() < .6 ? LINES.poke : mood(owl)));
        schedule();
    }

    // Lâu lâu (25–45 giây) cú tự làm một động tác, thỉnh thoảng nói một câu.
    function schedule() {
        window.clearTimeout(idleTimer);
        idleTimer = window.setTimeout(tick, 25000 + Math.random() * 20000);
    }

    function tick() {
        var owl = currentOwl();
        if (visible(owl) && !reduced()) {
            if (Date.now() - lastActive > SLEEP_AFTER) {
                if (!asleep) say(owl, 'Zzz… Cú ngủ gật mất…');
                asleep = true;
                owl.classList.add('is-asleep');
            } else {
                act(owl);
                if (Math.random() < .6) say(owl, pick(mood(owl)));
            }
        } else if (!document.hidden && currentActiveTab() && !isHomeActive() && Math.random() < .6) {
            // Mascot vẫn trò chuyện khi học viên đang ở Ngữ pháp, Từ vựng,
            // Kiểm tra, IELTS hoặc các trang học khác; không chạy animation ở nền.
            say(null, pick(owl ? mood(owl) : LINES.start));
        }
        schedule();
    }

    function wake() {
        lastActive = Date.now();
        if (!asleep) return;
        asleep = false;
        var owl = currentOwl();
        if (!owl) return;
        owl.classList.remove('is-asleep');
        if (!visible(owl)) return;
        wideEyes(owl, 2600);
        ACTIONS.hop(owl);
        say(owl, 'Ơ, em quay lại rồi!');
    }

    var pointer = null;
    var looking = false;
    function look() {
        looking = false;
        var owl = currentOwl();
        if (!owl || !pointer || reduced()) return;
        var r = owl.getBoundingClientRect();
        if (!r.width) return;
        var dx = pointer.x - (r.left + r.width / 2), dy = pointer.y - (r.top + r.height * .42);
        var distance = Math.hypot(dx, dy) || 1;
        var reach = Math.min(1, distance / 160);
        owl.querySelectorAll('.ldd-owl-pupils').forEach(function (pupil) {
            pupil.style.transform = 'translate(' + (dx / distance * 5 * reach).toFixed(2) + 'px,' +
                (dy / distance * 3.5 * reach).toFixed(2) + 'px)';
        });
    }

    function follow(event) {
        pointer = { x: event.clientX, y: event.clientY };
        wake();
        if (!looking) {
            looking = true;
            window.requestAnimationFrame(look);
        }
    }

    function enhance(owl) {
        if (owl.dataset.owlFriend) return;
        owl.dataset.owlFriend = '1';
        owl.removeAttribute('aria-hidden');
        owl.setAttribute('role', 'button');
        owl.setAttribute('tabindex', '0');
        owl.setAttribute('aria-label', 'Chơi với bạn Cú');
        owl.addEventListener('click', function () { poke(owl); });
        owl.addEventListener('pointerenter', function (event) {
            if (event.pointerType === 'mouse') { wideEyes(owl, 1800); ACTIONS.wiggle(owl); }
        });
        owl.addEventListener('keydown', function (event) {
            if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); poke(owl); }
        });
    }

    // Trang chủ vẽ lại con cú nhiều lần, nên phải gắn lại cho bản mới.
    var queued = false;
    function scan() {
        queued = false;
        var owl = currentOwl();
        if (!owl) return;
        enhance(owl);
        if (!greeted && visible(owl)) {
            greeted = true;
            window.setTimeout(function () {
                var now = currentOwl();
                if (!visible(now)) { greeted = false; return; }
                enhance(now);
                wideEyes(now, 2600);
                ACTIONS.wave(now);
                var hour = new Date().getHours();
                say(now, hour < 11 ? 'Chào buổi sáng em!' : hour < 18 ? 'Chào em, học cùng Cú nhé!' :
                    hour < 22 ? 'Chào buổi tối em!' : 'Khuya rồi, học nhẹ thôi nhé!');
            }, 1200);
        }
    }

    function queueScan() {
        if (queued) return;
        queued = true;
        window.requestAnimationFrame(scan);
    }

    var lastActiveTabId = '';
    var tabSpeechQueued = false;
    var tabClassObserver = new MutationObserver(queueActiveTabSpeech);

    function observeTabPanels() {
        document.querySelectorAll('.main-tab-content').forEach(function (panel) {
            if (panel.dataset.lddOwlSpeechObserved === '1') return;
            panel.dataset.lddOwlSpeechObserved = '1';
            tabClassObserver.observe(panel, { attributes: true, attributeFilter: ['class'] });
        });
    }

    function queueActiveTabSpeech() {
        if (tabSpeechQueued) return;
        tabSpeechQueued = true;
        window.requestAnimationFrame(function () {
            tabSpeechQueued = false;
            var tab = currentActiveTab();
            if (!tab || !tab.id || tab.id === lastActiveTabId) return;
            lastActiveTabId = tab.id;
            if (document.hidden) return;

            var owl = currentOwl();
            if (tab.id === 'tab-trang-chu' && visible(owl)) {
                say(owl, pick(mood(owl)));
            } else {
                say(null, pick(owl ? mood(owl) : LINES.start));
            }
        });
    }

    function start() {
        new MutationObserver(function () {
            observeTabPanels();
            queueScan();
        }).observe(document.body, { childList: true, subtree: true });
        observeTabPanels();
        document.addEventListener('click', function () { wake(); queueScan(); }, true);
        document.addEventListener('keydown', wake, true);
        document.addEventListener('pointermove', follow, { passive: true });
        document.addEventListener('scroll', function () {
            // Chỉ ẩn bubble neo cạnh mascot ở trang chủ; bubble toàn cục không bị
            // xoá khi học viên cuộn nội dung của các trang khác.
            if (bubble && !bubble.classList.contains('is-global')) hideBubble();
            wake();
        }, { passive: true, capture: true });
        window.addEventListener('resize', function () {
            if (bubble && !bubble.classList.contains('is-global')) hideBubble();
        });
        document.addEventListener('visibilitychange', function () {
            if (document.hidden) hideBubble();
            else queueActiveTabSpeech();
        });
        queueScan();
        queueActiveTabSpeech();
        schedule();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
})();
