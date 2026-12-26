/* LDD English — bạn cú ở trang chủ biết tương tác.
   Mắt nhìn theo chuột, chạm vào thì phản ứng, lâu lâu tự rủ học, vắng lâu thì ngủ gật.
   Chỉ thêm hiệu ứng lên con cú có sẵn; không đụng tiến độ học. Tắt: ?ldd-owl=off */
(function () {
    'use strict';
    if (new URLSearchParams(window.location.search).get('ldd-owl') === 'off') return;

    var OWL = '#tab-trang-chu .ldd-companion-owl';
    var SLEEP_AFTER = 75000;
    // Lời thoại theo từng bạn (Cú/Mèo/Ếch/Sói) lấy từ ldd-companions.js.
    function companionKey(owl) {
        return (owl && owl.getAttribute('data-companion')) || 'owl';
    }
    function voice(owl) {
        var api = window.LDDCompanions;
        return api && api.voice ? api.voice(companionKey(owl)) : FALLBACK_VOICE;
    }
    var FALLBACK_VOICE = {
        call: 'Cú',
        start: ['Mình bắt đầu một việc nhỏ nhé!'], going: ['Em đang làm tốt lắm!'], done: ['Xong hết rồi, giỏi quá!'],
        poke: ['Chào em!'], sleep: 'Zzz…', wake: 'Em quay lại rồi!', hello: 'Chào em, học cùng Cú nhé!', extra: []
    };

    var lastActive = Date.now();
    var asleep = false;
    var bubble = null;
    var bubbleTimer = 0;
    var idleTimer = 0;
    var lastLine = '';
    var greeted = false;

    function reduced() {
        return document.documentElement.classList.contains('ldd-effects-disabled') || !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function pick(list) {
        var line = list[Math.floor(Math.random() * list.length)];
        if (line === lastLine) line = list[(list.indexOf(line) + 1) % list.length];
        lastLine = line;
        return line;
    }

    function currentOwl() {
        return document.querySelector('#tab-trang-chu .ldd-study-companion .ldd-companion-owl') || document.querySelector(OWL);
    }

    // Dialogue is permitted only while the homepage tab is the visible active tab.
    function homeTabActive() {
        var home = document.getElementById('tab-trang-chu');
        return !!(home && home.classList.contains('active') && home.getClientRects().length);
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

    // Lời thoại chỉ gắn cạnh mascot trên trang chủ.
    function say(owl, text) {
        // The daily task card already contains a dedicated progress message.
        // A second floating dialogue bubble competes with the task title and CTA.
        // Keep mascot reactions/animations, but reserve speech bubbles for other
        // homepage mascot placements where there is no inline companion message.
        if (owl && owl.closest && owl.closest('.ldd-study-next-with-companion')) {
            hideBubble();
            return;
        }
        if (!homeTabActive() || !visible(owl)) {
            hideBubble();
            return;
        }
        hideBubble();
        bubble = document.createElement('div');
        bubble.className = 'ldd-owl-bubble';
        bubble.setAttribute('role', 'status');
        bubble.textContent = text;
        document.body.appendChild(bubble);
        var r = owl.getBoundingClientRect();
        var w = bubble.offsetWidth, h = bubble.offsetHeight;
        var center = r.left + r.width / 2;
        var left = Math.max(8, Math.min(center - w / 2, document.documentElement.clientWidth - w - 8));
        var below = r.top - h - 10 < 8;
        bubble.style.left = left + 'px';
        bubble.style.top = (below ? r.bottom + 8 : r.top - h - 6) + 'px';
        bubble.style.setProperty('--ldd-owl-tail', Math.max(14, Math.min(center - left, w - 14)) + 'px');
        bubble.classList.toggle('is-below', below);
        bubbleTimer = window.setTimeout(hideBubble, 3600);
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
        },
        // Động tác riêng: Mèo vẫy đuôi/ngoáy tai, Ếch phồng má/nhảy xa, Sói hú.
        tail: function (owl) {
            move(owl, '.ldd-owl-tail', [
                { transform: 'rotate(0deg)' }, { transform: 'rotate(16deg)' }, { transform: 'rotate(-12deg)' },
                { transform: 'rotate(14deg)' }, { transform: 'rotate(0deg)' }
            ], { duration: 520, iterations: 3, easing: 'ease-in-out' });
        },
        ears: function (owl) {
            move(owl, '.ldd-owl-ear', [
                { transform: 'translateY(0)' }, { transform: 'translateY(-3px) scale(1.12)' }, { transform: 'translateY(0)' }
            ], { duration: 260, iterations: 3, easing: 'ease-in-out' });
            ACTIONS.tilt(owl);
        },
        puff: function (owl) {
            var puff = owl.querySelector('.ldd-owl-puff');
            if (puff) {
                puff.style.opacity = '.9';
                window.setTimeout(function () { puff.style.opacity = ''; }, 1700);
                move(owl, '.ldd-owl-puff', [
                    { transform: 'scale(1)' }, { transform: 'scale(1.7,1.5)' }, { transform: 'scale(1)' }
                ], { duration: 420, iterations: 3, easing: 'ease-in-out' });
            }
            move(owl, '.ldd-owl-body', [
                { transform: 'scale(1,1)' }, { transform: 'scale(1.05,.95)' }, { transform: 'scale(1,1)' }
            ], { duration: 420, iterations: 3, easing: 'ease-in-out' });
        },
        leap: function (owl) {
            move(owl, '.ldd-owl-body', [
                { transform: 'translateY(0) scale(1,1)' }, { transform: 'translateY(3px) scale(1.1,.86)', offset: .2 },
                { transform: 'translateY(-18px) scale(.95,1.1)', offset: .55 }, { transform: 'translateY(0) scale(1.06,.94)', offset: .85 },
                { transform: 'translateY(0) scale(1,1)' }
            ], { duration: 900, easing: 'ease-in-out' });
        },
        howl: function (owl) {
            wideEyes(owl, 1800);
            move(owl, '.ldd-owl-body', [
                { transform: 'rotate(0deg) translateY(0)' }, { transform: 'rotate(-14deg) translateY(-4px) scale(1.04)', offset: .3 },
                { transform: 'rotate(-14deg) translateY(-4px) scale(1.04)', offset: .75 }, { transform: 'rotate(0deg) translateY(0)' }
            ], { duration: 1800, easing: 'ease-in-out' });
            flash(owl, '.ldd-owl-stars', 1800);
        }
    };
    var GENERIC = ['hop', 'wave', 'tilt', 'wiggle'];

    function act(owl, forced) {
        var v = voice(owl);
        var names = GENERIC.concat(v.extra || []);
        var name = forced || names[Math.floor(Math.random() * names.length)];
        ACTIONS[name](owl);
        return name;
    }

    function mood(owl) {
        var box = owl.closest('.ldd-study-companion');
        var level = box ? Number(box.dataset.milestone || 0) : 0;
        var v = voice(owl);
        return level >= 4 ? v.done : level > 0 ? v.going : v.start;
    }

    function poke(owl) {
        asleep = false;
        lastActive = Date.now();
        owl.classList.remove('is-asleep');
        wideEyes(owl, 2600);
        var did = act(owl);
        var v = voice(owl);
        var line = did === 'howl' ? 'Awooo~!' : did === 'puff' ? 'Ộp ộp!' : pick(Math.random() < .6 ? v.poke : mood(owl));
        say(owl, line);
        schedule();
    }

    // Lâu lâu (25–45 giây) cú tự làm một động tác, thỉnh thoảng nói một câu.
    function schedule() {
        window.clearTimeout(idleTimer);
        idleTimer = window.setTimeout(tick, 25000 + Math.random() * 20000);
    }

    function tick() {
        var owl = currentOwl();
        if (homeTabActive() && visible(owl) && !reduced()) {
            if (Date.now() - lastActive > SLEEP_AFTER) {
                if (!asleep) say(owl, voice(owl).sleep);
                asleep = true;
                owl.classList.add('is-asleep');
            } else {
                act(owl);
                if (Math.random() < .6) say(owl, pick(mood(owl)));
            }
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
        say(owl, voice(owl).wake);
    }

    var pointer = null;
    var looking = false;
    function look() {
        looking = false;
        if (!pointer || reduced() || !homeTabActive()) return;
        document.querySelectorAll(OWL).forEach(function (owl) {
            if (!visible(owl)) return;
            var r = owl.getBoundingClientRect();
            owl.followPortrait?.(pointer);
            var dx = pointer.x - (r.left + r.width / 2), dy = pointer.y - (r.top + r.height * .42);
            var distance = Math.hypot(dx, dy) || 1;
            var reach = Math.min(1, distance / 160);
            owl.querySelectorAll('.ldd-owl-pupils').forEach(function (pupil) {
                pupil.style.transform = 'translate(' + (dx / distance * 5 * reach).toFixed(2) + 'px,' +
                    (dy / distance * 3.5 * reach).toFixed(2) + 'px)';
            });
        });
    }

    function follow(event) {
        if (event.pointerType !== 'mouse') return;
        pointer = { x: event.clientX, y: event.clientY };
        wake();
        if (!looking) {
            looking = true;
            window.requestAnimationFrame(look);
        }
    }

    // Orthographic 3D renderer. Intersect each view ray with the rotated
    // ellipsoids, keep the nearest point and shade its surface normal.
    function portrait(frame, kind, skin, yaw, eyes, wave) {
        const { width, height, data } = frame;
        const depth = new Float32Array(width * height).fill(-Infinity);
        const scale = width / 136;
        const c = Math.cos(yaw), s = Math.sin(yaw);
        const accent = ({'pink-dream':0xd14b82,'nature-forest':0x188b70,'sky-paradise':0x157fcc,
            'cyber-night':0x5368de,'galaxy-explorer':0x9250ce})[skin] || 0x3155bd;
        const coat = ({cat:0xf5a358,frog:0x60c777,wolf:0x8195ab})[kind] || 0x698ce6;
        const cream = 0xfff2d8, black = 0x142547, gold = 0xffb135;
        function part(x,y,z,rx,ry,rz,color) {
            const cx=68+c*x+s*z, cz=c*z-s*x;
            const ix=1/(rx*rx), iy=1/(ry*ry), iz=1/(rz*rz);
            const A=s*s*ix+c*c*iz, B=c*s*(iz-ix), C=c*c*ix+s*s*iz;
            const span=Math.sqrt(rx*rx*c*c+rz*rz*s*s);
            const right=Math.min(width,Math.ceil((cx+span)*scale));
            const bottom=Math.min(height,Math.ceil((y+ry)*scale));
            for (let v=Math.max(0,Math.floor((y-ry)*scale));v<bottom;v++) {
                const dy=(v+.5)/scale-y;
                for(let u=Math.max(0,Math.floor((cx-span)*scale));u<right;u++) {
                    const dx=(u+.5)/scale-cx, b=B*dx;
                    const d=b*b-A*(C*dx*dx+dy*dy*iy-1);
                    if(d<0) continue;
                    const dz=(Math.sqrt(d)-b)/A;
                    const p=v*width+u;
                    if(cz+dz<=depth[p]) continue;
                    depth[p]=cz+dz;
                    const nx=C*dx+B*dz, ny=iy*dy, nz=A*dz+b;
                    const length=Math.sqrt(nx*nx+ny*ny+nz*nz);
                    const diffuse=Math.max(0,(-.44*nx-.55*ny+.71*nz)/length);
                    const shine=46*Math.pow(Math.max(0,(-.23*nx-.31*ny+.92*nz)/length),36);
                    const light=.52+.55*diffuse;
                    data[4*p]=(color>>16)*light+shine;
                    data[4*p+1]=((color>>8)&255)*light+shine;
                    data[4*p+2]=(color&255)*light+shine+7;
                    data[4*p+3]=255;
                }
            }
        }
        part(0,75,0,31,31,24,coat);
        part(0,79,16,23,23,12,cream);
        part(0,44,-4,44,40,21,black);
        part(0,47,1,42,37,32,coat);
        for(const side of [-1,1]) {
            const x=side*17;
            part(side*16,102,6,12,7,12,kind==='owl'?gold:coat);
            part(side*44,46,0,9,15,13,black);
            part(side*49,46,0,6,12,11,accent);
            part(side*34,side>0?78-wave*12:78,2,10,16,13,coat);
            const frog=kind==='frog';
            if(!frog) {
                for(let k=0;k<6;k++) part(side*(25+k*1.2),24-k*3,4,13-1.8*k,7,9-k,coat);
                part(side*28,18,10,5,6,4,kind==='cat'?0xffaf9d:cream);
            }
            const eyeY=frog?27:44;
            part(x,eyeY,23,17,17,11,kind==='wolf'?0x495670:cream);
            const opening=eyes*10;
            part(x,eyeY,33,8,opening,5,black);
            if(eyes>.35) part(x-2,eyeY-3*eyes,38,2.3,2.3,1,0xffffff);
            part(side*26,58,25,6,3,3,0xff9689);
            if(kind==='cat'||kind==='wolf') part(side*6,60,32,9,7,5,cream);
            // Open book, thick covers, pages and central binding.
            part(x,88,27,18,12,4,accent);
            part(x,82,28,16,8,3,cream);
            part(x,89,31,17,10,2.5,accent);
        }
        if(kind==='owl') part(0,57,36,6,7,6,gold);
        else if(kind==='frog') {
            for(let i=-9;i<=9;i++) part(i,55-i*i*.04,34,1.35,1.2,1,black);
        } else part(0,55,39,5,3.4,3,black);
        part(0,90,31,2.2,10,3,black);
        return frame;
    }

    function mountPortrait(owl) {
        if (!window.SVGForeignObjectElement) return;
        const canvas=document.createElement('canvas');
        canvas.width=272; canvas.height=232;
        const ctx=canvas.getContext('2d');
        if(!ctx) return;
        const host=document.createElementNS('http://www.w3.org/2000/svg','foreignObject');
        host.setAttribute('width','136'); host.setAttribute('height','116');
        host.setAttribute('pointer-events','none');
        canvas.style.cssText='display:block;width:136px;height:116px;pointer-events:none';
        host.append(canvas);
        const box=owl.closest('.ldd-study-companion');
        let yaw=0, wave=0, pending=false, prior='', observer, timer;
        let targetYaw=0;
        function draw() {
            pending=false;
            if (!owl.isConnected) { observer?.disconnect(); clearTimeout(timer); return; }
            const skin=document.body.dataset.lddWebSkin || '';
            const eyes=owl.classList.contains('is-asleep') ? .12 :
                Math.min(1, (parseFloat(box?.style.getPropertyValue('--ldd-owl-eye-radius')) || 50)/50);
            const key=[skin,yaw,wave,eyes].join('|');
            if(prior===key) return;
            ctx.putImageData(portrait(ctx.createImageData(canvas.width,canvas.height),
                companionKey(owl),skin,yaw,eyes,wave),0,0);
            prior=key;
        }
        function queue() {
            if (!pending) { pending=true; requestAnimationFrame(draw); }
        }
        draw();
        for(const child of owl.children) {
            if (!child.matches('defs,.ldd-owl-stars,.ldd-owl-check')) child.style.setProperty('visibility','hidden','important');
        }
        owl.insertBefore(host,owl.querySelector(':scope > .ldd-owl-stars,:scope > .ldd-owl-check'));
        observer=new MutationObserver(queue);
        observer.observe(owl,{attributes:true,attributeFilter:['class']});
        if(box) observer.observe(box,{attributes:true,attributeFilter:['style']});
        owl.followPortrait = point => {
            if (reduced() || !visible(owl)) return;
            const r = owl.getBoundingClientRect();
            if (!r.width) return;
            const dx = point.x - (r.left + r.width / 2);
            const next = Math.round(Math.max(-.65, Math.min(.65, dx / Math.max(120, r.width))) * 16) / 16;
            targetYaw = next;
            if (!wave && next !== yaw) { yaw = next; queue(); }
        };
        function greet(){
            if(reduced()) return;
            clearTimeout(timer);
            wave=1; yaw=-.24; queue();
            timer=setTimeout(()=>{wave=0;yaw=targetYaw;queue();},550);
        }
        owl.addEventListener('click',greet);
        owl.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ') greet();});
        owl.redrawPortrait=queue;
    }

    new MutationObserver(() => document.querySelectorAll(OWL).forEach(owl=>owl.redrawPortrait?.()))
        .observe(document.body,{attributes:true,attributeFilter:['data-ldd-web-skin']});

    function enhance(owl) {
        if (owl.dataset.owlFriend) return;
        owl.dataset.owlFriend = '1';
        mountPortrait(owl);
        owl.removeAttribute('aria-hidden');
        owl.setAttribute('role', 'button');
        owl.setAttribute('tabindex', '0');
        var meta = window.LDDCompanions && window.LDDCompanions.META && window.LDDCompanions.META[companionKey(owl)];
        owl.setAttribute('aria-label', 'Chơi với ' + (meta ? meta.label : 'bạn Cú'));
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
        document.querySelectorAll(OWL).forEach(enhance);
        if (!greeted && homeTabActive() && visible(owl)) {
            greeted = true;
            window.setTimeout(function () {
                var now = currentOwl();
                if (!homeTabActive() || !visible(now)) { greeted = false; return; }
                enhance(now);
                wideEyes(now, 2600);
                ACTIONS.wave(now);
                var hour = new Date().getHours();
                say(now, hour < 11 ? 'Chào buổi sáng em!' : hour < 18 ? voice(now).hello :
                    hour < 22 ? 'Chào buổi tối em!' : 'Khuya rồi, học nhẹ thôi nhé!');
            }, 1200);
        }
    }

    function queueScan() {
        if (queued) return;
        queued = true;
        window.requestAnimationFrame(scan);
    }

    function start() {
        function bindHomeTabGuard() {
            var home = document.getElementById('tab-trang-chu');
            if (!home || home.dataset.owlSpeechGuard === '1') return;
            home.dataset.owlSpeechGuard = '1';
            new MutationObserver(function () {
                if (!homeTabActive()) hideBubble();
            }).observe(home, { attributes: true, attributeFilter: ['class'] });
            if (!homeTabActive()) hideBubble();
        }

        bindHomeTabGuard();
        new MutationObserver(function () {
            bindHomeTabGuard();
            queueScan();
        }).observe(document.body, { childList: true, subtree: true });

        document.addEventListener('click', function () { wake(); queueScan(); }, true);
        document.addEventListener('keydown', wake, true);
        document.addEventListener('pointermove', follow, { passive: true });
        document.addEventListener('scroll', function () { hideBubble(); wake(); }, { passive: true, capture: true });
        window.addEventListener('resize', hideBubble);
        document.addEventListener('visibilitychange', function () { if (document.hidden) hideBubble(); });
        queueScan();
        schedule();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
})();
