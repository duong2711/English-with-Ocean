/* LDD English — thoát trò chơi dùng chung
   Mỗi trò đăng ký 1 mục: { id, panelId, active(), exit(reason), unload() }.
   - Chuyển sang tab khác của web (hoặc panel bị ẩn)  -> exit('tab')
   - Đóng web / tải lại / rời trang                    -> unload()  (fetch keepalive)
   - Đăng xuất                                         -> unload()  (gửi trước khi hủy phiên)
   Chơi đơn: exit/unload không đổi gì trên máy chủ, tiến độ được giữ.
   Chơi nhiều người: gọi RPC rời phòng, máy chủ tự quyết định tiếp tục hay kết thúc ván. */
(function () {
    'use strict';
    if (window.LDDGameExit) return;

    const SUPABASE_URL = 'https://ywqbaksmmtvwbojcgsdd.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl3cWJha3NtbXR2d2JvamNnc2RkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIxNjc3NTAsImV4cCI6MjA5Nzc0Mzc1MH0.vhgt7cB6w2elm-MXY57U_wJtYkJQHDFAEsJwAArOjhQ';
    const games = new Map();

    function accessToken() {
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (!/^sb-.+-auth-token$/.test(key)) continue;
                const data = JSON.parse(localStorage.getItem(key) || 'null');
                const token = data && (data.access_token || (data.currentSession && data.currentSession.access_token));
                if (token) return token;
            }
        } catch (_) {}
        return '';
    }

    // Gửi RPC mà không cần chờ: vẫn chạy được khi trang đang đóng.
    function beaconRpc(fn, args) {
        const token = accessToken();
        if (!token || !fn) return;
        try {
            fetch(SUPABASE_URL + '/rest/v1/rpc/' + fn, {
                method: 'POST',
                keepalive: true,
                headers: {
                    'Content-Type': 'application/json',
                    apikey: SUPABASE_ANON_KEY,
                    Authorization: 'Bearer ' + token
                },
                body: JSON.stringify(args || {})
            }).catch(() => {});
        } catch (_) {}
    }

    function register(def) {
        if (!def || !def.id) return;
        games.set(def.id, Object.assign({ leaving: false, hiddenTicks: 0 }, def));
    }

    function isActive(def) {
        try { return !!(def.active && def.active()); } catch (_) { return false; }
    }

    async function exitOne(def, reason) {
        if (!isActive(def) || def.leaving) return;
        def.leaving = true;
        try { await def.exit(reason); } catch (e) { console.warn('[Game exit]', def.id, e && e.message || e); }
        finally { def.leaving = false; }
    }

    function exitAll(reason) { games.forEach(def => { exitOne(def, reason); }); }

    function unloadAll() {
        games.forEach(def => {
            if (!isActive(def)) return;
            try { def.unload && def.unload(); } catch (_) {}
        });
    }

    // Đóng web, tải lại, rời trang.
    window.addEventListener('pagehide', unloadAll, { capture: true });

    document.addEventListener('click', function (event) {
        const target = event.target && event.target.closest ? event.target : null;
        if (!target) return;
        // Đăng xuất: gửi tín hiệu rời phòng khi phiên còn hiệu lực.
        if (target.closest('#logout-btn, [data-action="logout"]')) { unloadAll(); return; }
        // Chuyển sang tab khác của web.
        const nav = target.closest('[data-main-target]');
        if (nav && nav.getAttribute('data-main-target') !== 'tab-giai-tri') exitAll('tab');
    }, true);

    // Chuyển tab bằng cách khác (không qua click): panel game bị ẩn khi đang chơi nhiều người.
    setInterval(function () {
        if (document.hidden) return;
        games.forEach(def => {
            if (!isActive(def) || def.leaving) { def.hiddenTicks = 0; return; }
            const panel = document.getElementById(def.panelId);
            const visible = !!(panel && panel.isConnected && panel.getClientRects().length > 0);
            def.hiddenTicks = visible ? 0 : def.hiddenTicks + 1;
            if (def.hiddenTicks >= 2) { def.hiddenTicks = 0; exitOne(def, 'hidden'); }
        });
    }, 1000);

    window.LDDGameExit = { version: '1.0', register, beaconRpc, exitAll, unloadAll };
})();
