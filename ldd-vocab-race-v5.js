/* =============================================================
   LDD ENGLISH — VOCAB RACE v5
   2–4 học viên · 20 lượt · 30 giây/lượt
   - Chọn làn -> LAO LÊN ĂN TỪ
   - Chướng ngại vật mỗi 5 giây
   - Giữa các vòng: hiển thị kết quả đồng bộ 1,2 giây rồi tiếp tục
   - Mặt đường chuyển động bằng requestAnimationFrame trên mọi thiết bị
   - Đồng hồ dùng thời gian server Supabase để tránh lệch PC/tablet/mobile
   ============================================================= */
(function () {
    'use strict';

    const SUPABASE_URL = 'https://ywqbaksmmtvwbojcgsdd.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl3cWJha3NtbXR2d2JvamNnc2RkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIxNjc3NTAsImV4cCI6MjA5Nzc0Mzc1MH0.vhgt7cB6w2elm-MXY57U_wJtYkJQHDFAEsJwAArOjhQ';
    const TEACHER_EMAIL = 'lddbaiu@gmail.com';
    const ROUND_MS = 30000;
    const PAUSE_MS = 1200;
    const OBSTACLE_SPAWN_MS = 5000;
    const OBSTACLE_WARNING_MS = 2000;
    const OBSTACLE_FALL_MS = 4000;
    const OBSTACLE_IMPACT_MS = 3200;
    const MAX_OBSTACLE_WAVE = 5;
    // Host xử lý các RPC "trọng tài" ngay lập tức. Nếu host mất mạng/đóng tab,
    // các máy còn lại lần lượt tiếp quản sau một khoảng grace nhỏ, không cần heartbeat.
    const REFEREE_FAILOVER_BASE_MS = 850;
    const REFEREE_FAILOVER_STEP_MS = 350;
    const PLAYER_COLORS = ['#4f6ef7', '#ef4444', '#10b981', '#f59e0b'];

    if (!window.supabase || !window.supabase.createClient) return;
    const raceSb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    // Shared client: lightweight UI extensions must not create another Auth/Realtime client.
    window.LDDVocabRaceAPI = Object.freeze({
        endRoomHost: roomId => raceSb.rpc('vocab_race_end_room_host', { p_room:roomId })
    });

    let session = null;
    let me = null;
    let room = null;
    let players = [];
    let roomChannel = null;
    let playerChannel = null;
    let tickHandle = null;
    let refreshTimer = null;
    let attachEpoch = 0;
    let roomReady = false;
    let playerReady = false;
    let playerEventVersion = 0;
    let playerEventJournal = [];
    let initialRoomReadComplete = false;
    let subscriptionCatchupDone = false;
    let roomLobbySafetyTimer = null;
    let roomStatusReadPending = false;
    let lastBroadcastCheckAt = 0;
    let pendingJoinNotice = false;
    let roomEventVersion = 0;
    let raceHiddenSince = 0;
    let lastRecoveryRefreshAt = 0;
    let timeoutPending = false;
    let advancePending = false;
    let claimPending = false;
    let charging = null;
    let roadAnimationStarted = false;
    let lastMotionFrameTs = 0;
    let motionRoadNodes = [];
    let motionTextureNodes = [];
    let motionLanes = [];
    let motionLaneGeometry = { start:138, end:450 };
    let motionGeometryDirty = true;
    let motionResizeObserver = null;
    const reduceRaceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let clockOffsetMs = 0;
    let clockSyncPending = false;
    let lastClockSyncAt = 0;
    let laneWriteRunning = false;
    let laneWriteTarget = null;
    let laneVisualTarget = null;
    let laneWriteRound = -1;
    let raceAudioCtx = null;
    let lastRaceSoundKey = '';
    const resolvedObstacleKeys = new Set();

    const $ = id => document.getElementById(id);
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const esc = v => String(v == null ? '' : v).replace(/[&<>'"]/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' }[ch]));
    const nowMs = () => Date.now() + clockOffsetMs;

    function ready(fn) {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
        else fn();
    }

    ready(async function () {
        ensureGameUI();
        bindEvents();
        startRoadAnimation();
        const { data } = await raceSb.auth.getSession();
        session = data && data.session;
        await syncIdentity();
        await syncServerClock(true);

        // Auth state is event-driven. Polling getSession() every 1.6s created thousands of
        // unnecessary Auth/database requests while a student simply kept the page open.
        // Event-driven recovery when devices reconnect; no background REST polling.
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) { raceHiddenSince = Date.now(); return; }
            if (raceHiddenSince && Date.now() - raceHiddenSince >= 5000) recoverRoomSnapshot();
            raceHiddenSince = 0;
        });
        window.addEventListener('online', recoverRoomSnapshot);

        raceSb.auth.onAuthStateChange((_event, nextSession) => {
            const oldId = session && session.user && session.user.id;
            const newId = nextSession && nextSession.user && nextSession.user.id;
            session = nextSession;
            if (oldId === newId) return;
            // Start session-dependent work only after Supabase finishes dispatching auth events.
            setTimeout(() => {
                Promise.resolve().then(async () => {
                    await syncIdentity();
                    if (newId) await syncServerClock(true);
                    else leaveLocalRoom();
                }).catch(() => {});
            }, 0);
        });
    });

    function recoverRoomSnapshot() {
        if (!room || room.status === 'finished' || Date.now() - lastRecoveryRefreshAt < 4000) return;
        lastRecoveryRefreshAt = Date.now();
        syncServerClock(true);
        refreshRoom(room.id).catch(() => {});
    }

    async function syncSession() {
        const { data } = await raceSb.auth.getSession();
        const next = data && data.session;
        const oldId = session && session.user && session.user.id;
        const newId = next && next.user && next.user.id;
        session = next;
        if (oldId !== newId) {
            await syncIdentity();
            if (newId) await syncServerClock(true);
            else leaveLocalRoom();
        }
    }

    async function syncIdentity() {
        if (!session || !session.user) { me = null; return; }
        const u = session.user;
        const display = (($('account-display-name') || {}).textContent || '').trim();
        me = {
            id: u.id,
            email: String(u.email || '').toLowerCase(),
            name: display && display !== 'Học viên'
                ? display
                : (u.user_metadata && (u.user_metadata.display_name || u.user_metadata.full_name || u.user_metadata.name))
                    || String(u.email || '').split('@')[0] || 'Học viên'
        };
    }

    async function syncServerClock(force) {
        if (!session || !session.user || clockSyncPending) return;
        if (!force && Date.now() - lastClockSyncAt < 60000) return;
        clockSyncPending = true;
        const t0 = Date.now();
        try {
            const { data, error } = await raceSb.rpc('vocab_race_server_time');
            const t1 = Date.now();
            if (!error && data) {
                const server = Date.parse(data);
                if (Number.isFinite(server)) clockOffsetMs = server - ((t0 + t1) / 2);
            }
            lastClockSyncAt = Date.now();
        } catch (_) {
            lastClockSyncAt = Date.now();
        } finally {
            clockSyncPending = false;
        }
    }

    function ensureGameUI() {
        const grid = $('entertainment-games-grid');
        if (!grid || $('vocab-race-folder-card')) return;

        const card = document.createElement('div');
        card.id = 'vocab-race-folder-card';
        card.className = 'folder-card vocab-race-folder-card';
        card.innerHTML = '<span class="vocab-race-card-icon" aria-hidden="true"></span><span><strong>Đua xe: Từ vựng / Ngữ pháp</strong><small>1–4 người · 20 câu · 30 giây/lượt</small></span>';
        grid.appendChild(card);

        const panel = document.createElement('section');
        panel.id = 'vocab-race-panel';
        panel.className = 'vocab-race-panel';
        panel.style.display = 'none';
        panel.innerHTML = `
            <div class="vocab-race-shell">
            <div class="grammar-panel-header vocab-race-panel-head">
                <button type="button" class="grammar-back-btn" id="vocab-race-back-btn">← Quay lại</button>
                <div class="vocab-race-head-copy"><h3>🏎️ Đua xe từ vựng</h3><p>Đổi làn để chọn đáp án, né chướng ngại vật và bấm <b>LAO LÊN ĂN TỪ</b>.</p></div>
                <button type="button" class="vocab-race-fullscreen-btn" id="vocab-race-fullscreen-btn" aria-label="Bật chế độ toàn màn hình" aria-pressed="false">⛶ <span>Toàn màn hình</span></button>
            </div>
            <div id="vocab-race-status" class="vocab-race-status"></div>
            <div id="vocab-race-entry" class="vocab-race-entry">
                <div class="vocab-race-entry-card"><span class="vocab-race-entry-icon">🏁</span><h4>Tạo phòng mới</h4><p>Chọn từ vựng hoặc ngữ pháp theo lớp. Chơi một mình hoặc đua với 2–4 người.</p><label class="vocab-race-topic-field"><span>Số người chơi</span><select id="vocab-race-participants"><option value="multi">👥 Chơi nhiều người (2–4)</option><option value="solo">👤 Chơi một mình</option></select></label><label class="vocab-race-topic-field"><span>Chủ đề từ vựng</span><select id="vocab-race-topic-select"><option value="">— Chọn chủ đề —</option></select></label><button type="button" id="vocab-race-create-btn" class="vocab-race-primary">Tạo phòng</button></div>
                <div class="vocab-race-entry-card"><span class="vocab-race-entry-icon">🔑</span><h4>Vào phòng</h4><p>Nhập mã 6 ký tự do chủ phòng gửi.</p><div class="vocab-race-code-row"><input id="vocab-race-code-input" maxlength="6" autocomplete="off" placeholder="VD: A1B2C3"><button type="button" id="vocab-race-join-btn">Vào</button></div></div>
            </div>
            <div id="vocab-race-lobby" class="vocab-race-lobby" style="display:none">
                <div class="vocab-race-lobby-top"><div><span class="vocab-race-kicker">Mã phòng</span><strong id="vocab-race-room-code" class="vocab-race-room-code">------</strong></div><button type="button" id="vocab-race-copy-code" class="vocab-race-secondary">Sao chép mã</button></div>
                <div id="vocab-race-roster" class="vocab-race-roster"></div>
                <div class="vocab-race-lobby-actions"><button type="button" id="vocab-race-leave-btn" class="vocab-race-secondary">Rời phòng</button><button type="button" id="vocab-race-start-btn" class="vocab-race-primary">Bắt đầu 20 lượt</button></div>
                <p id="vocab-race-lobby-hint" class="vocab-race-hint">Chơi một mình hoặc chờ 2–4 người tham gia.</p>
            </div>
            <div id="vocab-race-game" class="vocab-race-game" style="display:none">
                <div class="vocab-race-hud"><div class="vocab-race-round"><span>Lượt</span><strong id="vocab-race-round">1/20</strong></div><div class="vocab-race-meaning"><span>Nghĩa tiếng Việt</span><strong id="vocab-race-meaning">—</strong></div><div class="vocab-race-round-clock" id="vocab-race-round-clock">30.0s</div></div>
                <div id="vocab-race-event" class="vocab-race-event" aria-live="polite"></div>
                <div id="vocab-race-track" class="vocab-race-track"></div>
                <div class="vocab-race-controls">
                    <button type="button" id="vocab-race-left" class="vocab-race-steer" aria-label="Chuyển sang làn trái">←<span>TRÁI</span></button>
                    <div class="vocab-race-control-center"><strong id="vocab-race-own-lane">Làn 3</strong><button type="button" id="vocab-race-eat" class="vocab-race-eat-btn">⚡ LAO LÊN ĂN TỪ</button><small id="vocab-race-action-hint">← Chọn làn → rồi bấm ĂN TỪ</small></div>
                    <button type="button" id="vocab-race-right" class="vocab-race-steer" aria-label="Chuyển sang làn phải">→<span>PHẢI</span></button>
                </div>
                <div id="vocab-race-score-strip" class="vocab-race-score-strip"></div>
                <div id="vocab-race-pause-overlay" class="vocab-race-pause-overlay" aria-live="assertive" style="display:none">
                    <div class="vocab-race-pause-card">
                        <span class="vocab-race-pause-icon">⏱️</span>
                        <strong>HẾT THỜI GIAN!</strong>
                        <p>Vòng tiếp theo bắt đầu sau</p>
                        <b id="vocab-race-pause-count">6</b>
                        <small>giây</small>
                    </div>
                </div>
            </div>
            <div id="vocab-race-finish" class="vocab-race-finish" style="display:none"><div class="vocab-race-trophy">🏆</div><h3>Kết thúc 20 lượt</h3><p>Hạng 1 nhận <b>+20 điểm chăm chỉ</b>.</p><div id="vocab-race-ranking" class="vocab-race-ranking"></div><p id="vocab-race-autoreturn" class="vocab-race-autoreturn" aria-live="polite"></p><div class="vocab-race-finish-actions"><button type="button" id="vocab-race-replay-btn" class="vocab-race-primary">Chơi lại cùng phòng</button><button type="button" id="vocab-race-finish-leave" class="vocab-race-secondary">Rời phòng</button></div></div>
            </div>`;
        grid.insertAdjacentElement('afterend', panel);
        if (window.LDDGameGrammar) window.LDDGameGrammar.mount('race', 'vocab-race-topic-select');
    }

    function bindEvents() {
        const card = $('vocab-race-folder-card');
        if (!card) return;
        card.addEventListener('click', openPanel);
        $('vocab-race-back-btn').addEventListener('click', () => {
            if (isMultiPlaying() && !confirm('Thoát trò chơi? Bạn sẽ rời phòng; nếu trong phòng chỉ còn 1 người thì ván kết thúc.')) return;
            exitGame('button');
        });
        registerExit(0);
        $('vocab-race-fullscreen-btn').addEventListener('click', toggleRaceFullscreen);
        document.addEventListener('fullscreenchange', syncRaceFullscreenState);
        document.addEventListener('webkitfullscreenchange', syncRaceFullscreenState);
        window.addEventListener('resize', scheduleRaceFullscreenLayout, { passive:true });
        window.addEventListener('resize', () => { motionGeometryDirty = true; }, { passive:true });
        window.addEventListener('orientationchange', scheduleRaceFullscreenLayout, { passive:true });
        window.addEventListener('orientationchange', () => { motionGeometryDirty = true; }, { passive:true });
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', scheduleRaceFullscreenLayout, { passive:true });
        }
        $('vocab-race-create-btn').addEventListener('click', createRoom);
        $('vocab-race-join-btn').addEventListener('click', joinRoom);
        $('vocab-race-code-input').addEventListener('keydown', e => { if (e.key === 'Enter') joinRoom(); });
        $('vocab-race-code-input').addEventListener('input', e => { e.target.value = String(e.target.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); });
        $('vocab-race-copy-code').addEventListener('click', copyRoomCode);
        $('vocab-race-leave-btn').addEventListener('click', leaveRoom);
        $('vocab-race-finish-leave').addEventListener('click', leaveRoom);
        $('vocab-race-start-btn').addEventListener('click', startRoom);
        $('vocab-race-replay-btn').addEventListener('click', replayRoom);
        $('vocab-race-left').addEventListener('click', () => steer(-1));
        $('vocab-race-right').addEventListener('click', () => steer(1));
        $('vocab-race-eat').addEventListener('click', eatWord);
        $('vocab-race-panel').addEventListener('pointerdown', unlockRaceAudio, { passive:true });
        document.addEventListener('keydown', e => {
            const panel = racePanel();
            if (e.key === 'Escape' && panel && panel.classList.contains('is-race-fullscreen-fallback')) {
                e.preventDefault();
                exitRaceFullscreen();
                return;
            }
            if (!room || room.status !== 'playing' || isLifecyclePaused() || isRoundPaused() || !panel || panel.style.display === 'none') return;
            if (e.key === 'ArrowLeft') { e.preventDefault(); steer(-1); }
            if (e.key === 'ArrowRight') { e.preventDefault(); steer(1); }
            if ((e.key === ' ' || e.key === 'Enter') && (!document.activeElement || document.activeElement.tagName !== 'INPUT')) { e.preventDefault(); eatWord(); }
        });
    }

    function racePanel() { return $('vocab-race-panel'); }

    function nativeRaceFullscreenElement() {
        return document.fullscreenElement || document.webkitFullscreenElement || null;
    }

    function raceFullscreenActive() {
        const panel = racePanel();
        return !!(panel && (nativeRaceFullscreenElement() === panel || panel.classList.contains('is-race-fullscreen-fallback')));
    }

    let raceFullscreenLayoutRaf = 0;
    let autoFitRoomId = '';

    function scheduleRaceFullscreenLayout() {
        if (raceFullscreenLayoutRaf) cancelAnimationFrame(raceFullscreenLayoutRaf);
        raceFullscreenLayoutRaf = requestAnimationFrame(() => {
            raceFullscreenLayoutRaf = 0;
            updateRaceFullscreenLayout();
        });
    }

    function updateRaceFullscreenLayout() {
        const panel = racePanel();
        if (!panel || !raceFullscreenActive()) return;

        const visualH = window.visualViewport && Number(window.visualViewport.height)
            ? Number(window.visualViewport.height)
            : window.innerHeight;
        const visualW = window.visualViewport && Number(window.visualViewport.width)
            ? Number(window.visualViewport.width)
            : window.innerWidth;
        const panelH = Math.min(panel.clientHeight || visualH, visualH || panel.clientHeight || window.innerHeight);
        const panelW = Math.min(panel.clientWidth || visualW, visualW || panel.clientWidth || window.innerWidth);

        panel.style.setProperty('--race-fs-viewport-h', Math.max(1, panelH).toFixed(0) + 'px');
        panel.style.setProperty('--race-fs-viewport-w', Math.max(1, panelW).toFixed(0) + 'px');

        const game = $('vocab-race-game');
        if (!game || !room || room.status !== 'playing') return;

        const head = panel.querySelector('.vocab-race-panel-head');
        const styles = getComputedStyle(panel);
        const padTop = parseFloat(styles.paddingTop) || 0;
        const padBottom = parseFloat(styles.paddingBottom) || 0;
        const headH = head ? head.getBoundingClientRect().height : 0;
        const available = Math.max(250, panelH - headH - padTop - padBottom - 6);

        // CSS uses this one measured value as its grid height; the track receives
        // whatever space remains after HUD/event/controls/scores.
        panel.style.setProperty('--race-fs-game-height', available.toFixed(0) + 'px');
        panel.classList.toggle('is-race-short', panelH < 680);
        panel.classList.toggle('is-race-very-short', panelH < 540);
        panel.classList.toggle('is-race-narrow', panelW < 700);
        panel.classList.toggle('is-race-very-narrow', panelW < 430);
    }

    function syncRaceFullscreenState() {
        const panel = racePanel();
        if (!panel) return;
        const nativeActive = nativeRaceFullscreenElement() === panel;
        const fallbackActive = panel.classList.contains('is-race-fullscreen-fallback');
        const active = nativeActive || fallbackActive;
        panel.classList.toggle('is-race-fullscreen', active);

        const btn = $('vocab-race-fullscreen-btn');
        if (btn) {
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
            btn.setAttribute('aria-label', active ? 'Thoát chế độ toàn màn hình' : 'Bật chế độ toàn màn hình');
            btn.innerHTML = active ? '✕ <span>Thoát toàn màn hình</span>' : '⛶ <span>Toàn màn hình</span>';
        }

        document.documentElement.classList.toggle('vocab-race-page-fullscreen', active);
        document.body.classList.toggle('vocab-race-page-fullscreen', active);
        if (active) {
            scheduleRaceFullscreenLayout();
        } else {
            panel.style.removeProperty('--race-fs-game-height');
            panel.style.removeProperty('--race-fs-viewport-h');
            panel.style.removeProperty('--race-fs-viewport-w');
            panel.classList.remove('is-race-short','is-race-very-short','is-race-narrow','is-race-very-narrow');
        }
    }

    async function enterRaceFullscreen() {
        const panel = racePanel();
        if (!panel || raceFullscreenActive()) return;
        unlockRaceAudio();

        try {
            const request = panel.requestFullscreen || panel.webkitRequestFullscreen;
            if (request) {
                const result = request.call(panel);
                if (result && typeof result.then === 'function') await result;
            } else {
                panel.classList.add('is-race-fullscreen-fallback');
            }
        } catch (_) {
            panel.classList.add('is-race-fullscreen-fallback');
        }
        syncRaceFullscreenState();
    }

    async function exitRaceFullscreen() {
        const panel = racePanel();
        if (!panel) return;
        if (panel.classList.contains('is-race-fullscreen-fallback')) {
            panel.classList.remove('is-race-fullscreen-fallback');
        }

        try {
            if (nativeRaceFullscreenElement()) {
                const exit = document.exitFullscreen || document.webkitExitFullscreen;
                if (exit) {
                    const result = exit.call(document);
                    if (result && typeof result.then === 'function') await result;
                }
            }
        } catch (_) {}
        syncRaceFullscreenState();
    }

    async function toggleRaceFullscreen() {
        if (raceFullscreenActive()) await exitRaceFullscreen();
        else await enterRaceFullscreen();
    }

    async function openPanel() {
        await syncIdentity();
        const grid = $('entertainment-games-grid');
        if (grid) grid.style.display = 'none';
        $('vocab-race-panel').style.display = 'block';
        if (!me) { setStatus('Bạn cần đăng nhập để chơi.', 'error'); return; }
        if (me.email === TEACHER_EMAIL) { $('vocab-race-entry').style.display = 'none'; setStatus('Tài khoản giáo viên không tham gia phòng đua.', 'info'); return; }
        // Restoring a running game must not wait for the topic picker to finish.
        setStatus('Tạo phòng mới hoặc nhập mã phòng để tham gia.', 'neutral');
        const restore = restoreRoom();
        populateTopicSelect().catch(() => {});
        await restore;
        if (room && room.status === 'playing') startRoadAnimation();
        else scheduleLobbySafetyCheck();
    }

    function isSoloRoom(r) {
        return !!(r && r.questions && r.questions[0] && r.questions[0].play_mode === 'solo');
    }

    function isSoloPlaying() {
        return !!(room && me && room.status === 'playing' && isSoloRoom(room) && String(room.host_user_id) === String(me.id));
    }

    function isMultiPlaying() {
        return !!(room && me && room.status === 'playing' && !isSoloRoom(room) && myPlayer());
    }

    // Chơi đơn: xóa phiên chưa hoàn tất; nhiều người vẫn áp dụng quy tắc rời phòng cũ.
    async function exitGame(reason) {
        const panel = $('vocab-race-panel');
        const open = panel && panel.style.display !== 'none';
        if (isMultiPlaying()) {
            const id = room.id;
            try { await raceSb.rpc('vocab_race_leave_play', { p_room:id }); } catch (_) {}
            if (room && String(room.id) === String(id)) leaveLocalRoom();
            closePanel();
            return;
        }
        if (isSoloPlaying()) {
            const id = room.id;
            try {
                const { error } = await raceSb.rpc('vocab_race_abandon_solo', { p_room:id });
                if (error) console.warn('[Vocabulary race] Không thể hủy phiên chơi đơn:', error.message || error);
            } catch (e) {
                console.warn('[Vocabulary race] Không thể hủy phiên chơi đơn:', e && e.message || e);
            }
            if (room && String(room.id) === String(id)) leaveLocalRoom();
            closePanel();
            return;
        }
        if (open || reason === 'button') closePanel();
    }

    function registerExit(n) {
        if (window.LDDGameExit && window.LDDGameExit.register) {
            window.LDDGameExit.register({
                id:'race',
                panelId:'vocab-race-panel',
                active:() => !!(room && room.status === 'playing'),
                exit:reason => exitGame(reason),
                unload:() => {
                    if (isMultiPlaying()) window.LDDGameExit.beaconRpc('vocab_race_leave_play', { p_room:room.id });
                    else if (isSoloPlaying()) window.LDDGameExit.beaconRpc('vocab_race_abandon_solo', { p_room:room.id });
                }
            });
            return;
        }
        if (n < 40) setTimeout(() => registerExit(n + 1), 250);
    }

    let multiWatchTimer = null;
    function syncMultiWatch() {
        const want = isMultiPlaying();
        if (want && !multiWatchTimer) {
            multiWatchTimer = setInterval(() => {
                if (!isMultiPlaying() || document.hidden) return;
                refreshRoom(room.id);
            }, 4000);
        } else if (!want && multiWatchTimer) {
            clearInterval(multiWatchTimer);
            multiWatchTimer = null;
        }
    }

    function closePanel() {
        if (raceFullscreenActive()) exitRaceFullscreen();
        $('vocab-race-panel').style.display = 'none';
        clearTimeout(roomLobbySafetyTimer);
        roomLobbySafetyTimer = null;
        const grid = $('entertainment-games-grid');
        if (grid) grid.style.display = '';
    }

    function setStatus(text, type) {
        const el = $('vocab-race-status');
        if (!el) return;
        el.textContent = text || '';
        el.className = 'vocab-race-status ' + (type ? 'is-' + type : '');
        el.style.display = text ? '' : 'none';
    }

    function publishRoomState(r) {
        const state = r ? {
            id:r.id,
            code:r.code || '',
            status:r.status || '',
            host_user_id:r.host_user_id || null,
            me_user_id:me && me.id || null,
            round_index:Number(r.round_index || 0),
            last_result:r.last_result || {},
            topic_id:r.topic_id || '',
            topic_title:r.topic_title || '',
            lifecycle_state:r.lifecycle_state || 'active',
            lifecycle_paused_at:r.lifecycle_paused_at || null,
            lifecycle_deadline:r.lifecycle_deadline || null,
            lifecycle_confirm_deadline:r.lifecycle_confirm_deadline || null,
            lifecycle_reason:r.lifecycle_reason || null,
            multi:(r.questions && r.questions[0])
                ? r.questions[0].play_mode !== 'solo'
                : !!(window.LDDVocabRaceRoomState && window.LDDVocabRaceRoomState.id === r.id && window.LDDVocabRaceRoomState.multi)
        } : null;
        window.LDDVocabRaceRoomState = state;
        document.dispatchEvent(new CustomEvent('ldd:vocab-race-room', { detail:state }));
    }

    function shuffle(a) {
        a = a.slice();
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        return a;
    }

    async function raceTopics() {
        for (let i = 0; i < 30 && !(window.kidTopicsAPI && typeof window.kidTopicsAPI.getTopics === 'function'); i++) await sleep(120);
        if (!(window.kidTopicsAPI && typeof window.kidTopicsAPI.getTopics === 'function')) throw new Error('Không đọc được dữ liệu mục Vận dụng.');
        return window.kidTopicsAPI.getTopics() || [];
    }

    function validTopicWords(topic) {
        const map = new Map();
        (topic && topic.words || []).forEach(w => {
            const en = String((w && (w.en || w.word)) || '').trim();
            const vi = String((w && (w.vi || w.meaning)) || '').trim();
            if (en && vi && !map.has(en.toLowerCase())) map.set(en.toLowerCase(), { en, vi });
        });
        return Array.from(map.values());
    }

    async function populateTopicSelect() {
        const select = $('vocab-race-topic-select');
        if (!select || select.dataset.loaded === '1') return;
        try {
            const topics = await raceTopics();
            const previous = select.value;
            select.innerHTML = '<option value="">— Chọn chủ đề —</option>';
            topics.forEach(topic => {
                const count = validTopicWords(topic).length;
                const option = document.createElement('option');
                option.value = String(topic.id || '');
                option.textContent = String(topic.icon || '📚') + ' ' + String(topic.title || topic.id || 'Chủ đề') + ' (' + count + ' từ)';
                option.disabled = !option.value || count < 20;
                select.appendChild(option);
            });
            if (previous && Array.from(select.options).some(o => o.value === previous && !o.disabled)) select.value = previous;
            select.dataset.loaded = '1';
        } catch (e) {
            select.innerHTML = '<option value="">Không tải được chủ đề</option>';
            setStatus(translateError(e), 'error');
        }
    }

    async function buildQuestionBank(topicId) {
        const topics = await raceTopics();
        const topic = topics.find(t => String(t.id || '') === String(topicId || ''));
        if (!topic) throw new Error('Bạn cần chọn 1 chủ đề từ vựng trước khi tạo phòng.');
        const pool = validTopicWords(topic);
        if (pool.length < 20) throw new Error('Chủ đề "' + String(topic.title || topic.id) + '" chưa có đủ 20 từ hợp lệ.');
        const questions = shuffle(pool).slice(0, 20).map((word, i) => {
            const options = shuffle([word].concat(shuffle(pool.filter(x => x.en.toLowerCase() !== word.en.toLowerCase())).slice(0, 4)));
            return { no:i+1, vi:word.vi, answer:word.en, options:options.map(x => x.en), correct_index:options.findIndex(x => x.en === word.en) };
        });
        return { questions, topicId:String(topic.id || ''), topicTitle:String(topic.title || topic.id || 'Chủ đề') };
    }

    async function createRoom() {
        if (!me) await syncIdentity();
        if (!me || me.email === TEACHER_EMAIL) return;
        const grammarMode = !!(window.LDDGameGrammar && window.LDDGameGrammar.isGrammar('race'));
        const topicId = String(($('vocab-race-topic-select') || {}).value || '').trim();
        if (!grammarMode && !topicId) { setStatus('Hãy chọn 1 chủ đề từ mục Vận dụng trước khi tạo phòng.', 'error'); return; }
        const btn = $('vocab-race-create-btn'); btn.disabled = true;
        setStatus(grammarMode ? 'Đang soạn 20 câu ngữ pháp theo lớp...' : 'Đang lấy 20 từ trong chủ đề đã chọn...', 'info');
        try {
            const bank = grammarMode ? window.LDDGameGrammar.buildRace('race') : await buildQuestionBank(topicId);
            const solo = $('vocab-race-participants').value === 'solo';
            const questions = bank.questions.map((question,i)=>i===0 && solo ? Object.assign({},question,{play_mode:'solo'}) : question);
            const { data, error } = await raceSb.rpc('vocab_race_create_room_topic', {
                p_questions:questions,
                p_topic_id:bank.topicId,
                p_topic_title:bank.topicTitle,
                p_display_name:me.name
            });
            if (error) throw error;
            room = Array.isArray(data) ? data[0] : data;
            // The create RPC inserts the host as slot 1 in the same transaction.
            players = [{
                room_id:room.id,user_id:me.id,email:me.email,
                display_name:me.name,slot:1,score:0,wrong_count:0,
                total_activation_ms:0,lane:2,track_pos:0,answered_round:-1
            }];
            publishRoomState(room);
            render();
            await attachRoom(room.id);
            setStatus('Đã tạo phòng ' + room.code + ' · Chủ đề: ' + bank.topicTitle + '.', 'success');
        } catch (e) { setStatus(translateError(e), 'error'); }
        finally { btn.disabled = false; }
    }

    async function joinRoom() {
        if (!me) await syncIdentity();
        const code = String($('vocab-race-code-input').value || '').trim().toUpperCase();
        if (code.length !== 6) { setStatus('Mã phòng phải gồm 6 ký tự.', 'error'); return; }
        const btn = $('vocab-race-join-btn'); btn.disabled = true;
        try {
            const { data, error } = await raceSb.rpc('vocab_race_join_room', { p_code:code, p_display_name:me.name });
            if (error) throw error;
            room = Array.isArray(data) ? data[0] : data;
            players = [];
            publishRoomState(room);
            render();
            await attachRoom(room.id,true);
            // If the socket was already connected, the hint was sent there.
            // Otherwise SUBSCRIBED sends it once; no repeated broadcasts.
            if (pendingJoinNotice && roomReady) broadcastRaceHint('race-joined');
        } catch (e) { setStatus(translateError(e), 'error'); }
        finally { btn.disabled = false; }
    }

    async function restoreRoom() {
        if (!me || room) return;
        const { data } = await raceSb.from('vocab_race_players').select('room_id,joined_at').eq('user_id', me.id).order('joined_at', { ascending:false }).limit(4);
        for (const p of (data || [])) {
            const { data:r } = await raceSb.from('vocab_race_rooms').select('id,status').eq('id', p.room_id).maybeSingle();
            // Ván đã kết thúc thì không mở lại bảng điểm cũ: vào thẳng màn chuẩn bị chơi.
            if (r && ['lobby','playing'].includes(r.status)) { await attachRoom(r.id); return; }
        }
    }

    function broadcastRaceHint(event) {
        if (!room || !roomReady || !roomChannel) return;
        try {
            const sending = roomChannel.send({
                type:'broadcast', event, payload:{ room_id:room.id }
            });
            if (sending && typeof sending.catch === 'function') sending.catch(() => {});
        } catch (_) {}
        if (event === 'race-joined') pendingJoinNotice = false;
    }

    async function verifyRaceHint(type, payload, id) {
        if (!room || String(room.id) !== String(id) || !payload || String(payload.room_id) !== String(id)) return;
        if (Date.now() - lastBroadcastCheckAt < 850) return;
        if (type === 'race-started' && room.status !== 'lobby') return;
        if (type === 'race-joined' && room.status !== 'lobby') return;
        lastBroadcastCheckAt = Date.now();
        // Broadcast messages are untrusted hints, not game state. Verify in DB.
        if (type === 'race-started') {
            await checkRoomStatus(id);
        } else {
            await refreshPlayers(id);
        }
    }

    function scheduleLobbySafetyCheck() {
        clearTimeout(roomLobbySafetyTimer);
        roomLobbySafetyTimer = null;
        if (!room || room.status !== 'lobby') return;
        const panel = racePanel();
        if (!panel || panel.style.display === 'none') return;
        const id = room.id;
        const epoch = attachEpoch;
        // Rare missed Realtime events: a narrow REST check instead of 900ms polling.
        const delay = roomReady && playerReady ? 1500 : 1200;
        roomLobbySafetyTimer = setTimeout(async () => {
            if (epoch !== attachEpoch || !room || room.id !== id || room.status !== 'lobby') return;
            if (!document.hidden) {
                await checkRoomStatus(id);
                if (room && room.id === id && room.status === 'lobby') await refreshPlayers(id);
            }
            if (epoch === attachEpoch) scheduleLobbySafetyCheck();
        }, delay);
    }

    async function checkRoomStatus(id) {
        if (roomStatusReadPending || !room || String(room.id) !== String(id)) return;
        roomStatusReadPending = true;
        try {
            const {data,error} = await raceSb.from('vocab_race_rooms')
                .select('id,status,round_index,round_started_at,created_at')
                .eq('id',id).maybeSingle();
            if (error || !data || !room || String(room.id) !== String(id)) return;
            if (data.status !== room.status || Number(data.round_index) !== Number(room.round_index)) {
                // Realtime packet was missed. Existing questions remain in room cache.
                handleRoomRealtime({eventType:'UPDATE',new:data});
                if (room.status === 'playing' && (!players.length || !myPlayer())) refreshPlayers(id);
            }
        } catch (_) {} finally {
            roomStatusReadPending = false;
        }
    }

    async function refreshPlayers(id) {
        if (!room || String(room.id) !== String(id)) return;
        const epoch = attachEpoch;
        const before = playerEventVersion;
        const {data,error} = await raceSb.from('vocab_race_players')
            .select('*').eq('room_id',id).order('slot');
        if (error || epoch !== attachEpoch || !room || String(room.id) !== String(id)) return;
        let latest = data || [];
        if (playerEventVersion !== before) {
            for (const item of playerEventJournal.filter(x => x.version > before)) {
                latest = mergePlayerEvent(latest,item.payload);
            }
        }
        players = latest.sort((a,b) => Number(a.slot||0)-Number(b.slot||0));
        if (room.status === 'lobby') renderLobby();
        else if (room.status === 'playing') {
            syncAllCarsDom(false);
            renderScores();
            updateControls();
        }
    }

    function mergePlayerEvent(list, payload) {
        const data = payload && (payload.new && payload.new.user_id ? payload.new : payload.old);
        if (!data || !data.user_id) return list;
        const result = list.slice();
        const position = result.findIndex(p => String(p.user_id) === String(data.user_id));
        if (payload.eventType === 'DELETE') {
            if (position >= 0) result.splice(position,1);
        } else if (position >= 0) {
            result[position] = Object.assign({},result[position],data);
        } else {
            result.push(Object.assign({},data));
        }
        return result;
    }

    async function attachRoom(id, announceJoin) {
        unsubscribe();
        pendingJoinNotice = !!announceJoin;
        const epoch = ++attachEpoch;
        roomReady = false;
        playerReady = false;
        initialRoomReadComplete = false;
        subscriptionCatchupDone = false;
        lastBroadcastCheckAt = 0;
        playerEventVersion = 0;
        playerEventJournal = [];
        // Never block showing the new room on an extra server-clock RPC.
        syncServerClock(false);
        const handleStatus = (kind,status) => {
            if (epoch !== attachEpoch) return;
            const wasReady = kind === 'room' ? roomReady : playerReady;
            if (kind === 'room') roomReady = status === 'SUBSCRIBED';
            else playerReady = status === 'SUBSCRIBED';
            if (status === 'SUBSCRIBED') {
                if (kind === 'room' && pendingJoinNotice) broadcastRaceHint('race-joined');
                if (initialRoomReadComplete && roomReady && playerReady) {
                    // One catch-up query per initial connection or reconnection,
                    // not constant polling. Covers join/start during socket setup.
                    if (!subscriptionCatchupDone || !wasReady) {
                        subscriptionCatchupDone = true;
                        scheduleRefresh(300);
                    }
                }
            } else if (status === 'TIMED_OUT' || status === 'CHANNEL_ERROR' || status === 'CLOSED') {
                if (room && String(room.id) === String(id)) {
                    setStatus('Kết nối trận đấu gián đoạn. Đang đồng bộ lại…','info');
                    scheduleLobbySafetyCheck();
                }
            }
        };
        roomChannel = raceSb.channel('race-room-v7-' + id)
            .on('postgres_changes',{event:'*',schema:'public',table:'vocab_race_rooms',filter:'id=eq.' + id},payload => {
                if (epoch === attachEpoch) handleRoomRealtime(payload);
            })
            .on('broadcast',{event:'race-started'},ev => verifyRaceHint('race-started',ev.payload,id))
            .on('broadcast',{event:'race-joined'},ev => verifyRaceHint('race-joined',ev.payload,id))
            .subscribe(status => handleStatus('room',status));
        playerChannel = raceSb.channel('race-player-v7-' + id)
            .on('postgres_changes',{event:'*',schema:'public',table:'vocab_race_players',filter:'room_id=eq.' + id},payload => {
                if (epoch === attachEpoch) applyRealtimePlayer(payload);
            })
            .subscribe(status => handleStatus('players',status));
        if (!tickHandle) tickHandle = setInterval(tick,100);
        // Fetch immediately for responsive roster; a single catch-up after the
        // two subscriptions connect closes the subscribe-vs-snapshot race.
        await refreshRoom(id);
        if (epoch !== attachEpoch) return;
        initialRoomReadComplete = true;
        scheduleLobbySafetyCheck();
        if (roomReady && playerReady && !subscriptionCatchupDone) {
            subscriptionCatchupDone = true;
            scheduleRefresh(300);
        }
    }

    function scheduleRefreshIfUnchanged(version, delayMs) {
        if (roomEventVersion === version) scheduleRefresh(delayMs);
    }

    function scheduleRefresh(delayMs) {
        clearTimeout(refreshTimer);
        const wait = Math.max(300, Number(delayMs) || 1200);
        refreshTimer = setTimeout(() => room && refreshRoom(room.id), wait);
    }

    function ensureRaceAudio() {
        if (raceAudioCtx) return raceAudioCtx;
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        try { raceAudioCtx = new Ctx(); } catch (_) { raceAudioCtx = null; }
        return raceAudioCtx;
    }

    function unlockRaceAudio() {
        const ctx = ensureRaceAudio();
        if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    }

    function playRaceTone(kind) {
        const ctx = ensureRaceAudio();
        if (!ctx) return;
        if (ctx.state === 'suspended') {
            ctx.resume().then(() => playRaceTone(kind)).catch(() => {});
            return;
        }

        const now = ctx.currentTime;
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.0001, now);
        master.gain.exponentialRampToValueAtTime(0.16, now + 0.012);
        master.gain.exponentialRampToValueAtTime(0.0001, now + (kind === 'correct' ? 0.52 : 0.38));
        master.connect(ctx.destination);

        if (kind === 'correct') {
            [523.25, 659.25, 783.99].forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                const start = now + idx * 0.11;
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, start);
                gain.gain.setValueAtTime(0.0001, start);
                gain.gain.exponentialRampToValueAtTime(0.8, start + 0.012);
                gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.13);
                osc.connect(gain);
                gain.connect(master);
                osc.start(start);
                osc.stop(start + 0.15);
            });
        } else {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(190, now);
            osc.frequency.exponentialRampToValueAtTime(115, now + 0.3);
            gain.gain.setValueAtTime(0.65, now);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
            osc.connect(gain);
            gain.connect(master);
            osc.start(now);
            osc.stop(now + 0.34);
        }
    }

    function effectiveRoundResult(result) {
        result = result || {};
        if ((result.type === 'round_pause' || result.type === 'timeout_pause') && result.round_result) {
            return result.round_result;
        }
        return result;
    }

    function maybePlayResultSound(result) {
        const ev = effectiveRoundResult(result);
        if (!ev || (ev.type !== 'correct' && ev.type !== 'wrong')) return;
        const key = [
            room && room.id || '',
            ev.round == null ? '' : ev.round,
            ev.type || '',
            ev.at || '',
            ev.user_id || ev.winner_user_id || ''
        ].join(':');
        if (!key || key === lastRaceSoundKey) return;
        lastRaceSoundKey = key;
        playRaceTone(ev.type === 'correct' ? 'correct' : 'wrong');
    }

    function handleRoomRealtime(payload) {
        if (!payload) return;

        // DELETE is rare and may not include the full old row depending on replica identity.
        // Use one delayed fallback read only for that exceptional case.
        if (payload.eventType === 'DELETE' || !payload.new || !payload.new.id) {
            scheduleRefresh(600);
            return;
        }
        if (!room || String(payload.new.id) !== String(room.id)) return;

        // A matching realtime room payload already IS the fresh room snapshot. Consuming it
        // directly avoids SELECT room + SELECT players after every room change.
        clearTimeout(refreshTimer);
        refreshTimer = null;

        const oldRound = room && room.round_index;
        const oldStatus = room && room.status;
        room = Object.assign({}, room || {}, payload.new);
        roomEventVersion++;
        if (room.status === 'finished' || ['round_pause','timeout_pause'].includes(String((room.last_result || {}).type || ''))) {
            timeoutPending = false;
        }
        if (room.status === 'finished') advancePending = false;
        if (room.status !== 'lobby') {
            clearTimeout(roomLobbySafetyTimer);
            roomLobbySafetyTimer = null;
        }
        publishRoomState(room);

        if (room.last_result) maybePlayResultSound(room.last_result);

        const roundChanged = oldRound !== room.round_index;
        const statusChanged = oldStatus !== room.status;
        if (roundChanged) {
            claimPending = false;
            timeoutPending = false;
            advancePending = false;
            charging = null;
            laneWriteTarget = null;
            laneVisualTarget = null;
            laneWriteRound = Number(room.round_index);
            laneWriteRunning = false;
            lastRaceSoundKey = '';
        }

        if (roundChanged || statusChanged) {
            render();
        } else if (room.status === 'playing') {
            renderScores();
            renderEvent();
            updateControls();
            updatePauseOverlay();
        } else if (room.status === 'lobby') {
            renderLobby();
        } else if (room.status === 'finished') {
            renderFinish();
        }
    }

    function playerResultName(p) {
        return p ? shortName(p.display_name || p.email || ('Xe ' + (p.slot || ''))) : 'Một xe';
    }

    function collisionNotice(ev) {
        if (!ev || !ev.collision_victim) return '';
        const colliderId = ev.collider_user_id || ev.user_id || ev.winner_user_id || '';
        const collider = players.find(p => String(p.user_id) === String(colliderId));
        const victim = players.find(p => String(p.user_id) === String(ev.collision_victim));
        const colliderName = playerResultName(collider);
        const victimName = playerResultName(victim);
        return '🚗💥 ' + colliderName + ' tông ' + victimName + '! ' + victimName + ' bị -1 điểm chăm chỉ.';
    }

    function roundSummary() {
        const lr = room && room.last_result || {};
        const ev = effectiveRoundResult(lr);
        const result = { title:'KẾT QUẢ VÒNG', text:'Chuẩn bị vòng tiếp theo.', kind:'neutral' };

        if (ev.type === 'correct' || lr.reason === 'correct') {
            const winnerId = ev.winner_user_id || lr.winner_user_id;
            const winner = players.find(p => String(p.user_id) === String(winnerId || ''));
            result.title = '✅ ĂN ĐÚNG TỪ!';
            result.text = playerResultName(winner) + ' ăn đúng từ.';
            const collision = collisionNotice(ev);
            if (collision) result.text += ' ' + collision;
            result.kind = 'correct';
            return result;
        }

        if (ev.type === 'timeout' || lr.reason === 'timeout') {
            result.title = '⏱️ HẾT GIỜ!';
            result.text = 'Không xe nào ăn đúng từ trước khi hết giờ.';
            result.kind = 'timeout';
            return result;
        }

        const wrong = players.filter(p => String(p.round_outcome || '') === 'wrong');
        const obstacle = players.filter(p => String(p.round_outcome || '') === 'obstacle');
        const total = players.length;

        if (total && wrong.length === total) {
            result.title = '❌ TẤT CẢ ĂN SAI!';
            result.text = 'Tất cả xe đều ăn sai từ.';
            const collision = collisionNotice(ev);
            if (collision) result.text += ' ' + collision;
            result.kind = collision ? 'mixed' : 'wrong';
            return result;
        }

        if (total && obstacle.length === total) {
            result.title = '💥 TẤT CẢ BỊ LOẠI!';
            result.text = 'Tất cả xe đều bị chướng ngại vật loại.';
            result.kind = 'obstacle';
            return result;
        }

        if (wrong.length && obstacle.length && wrong.length + obstacle.length === total) {
            result.title = '⚠️ TẤT CẢ ĐÃ BỊ LOẠI!';
            if (total === 2 && wrong.length === 1 && obstacle.length === 1) {
                result.text = playerResultName(obstacle[0]) + ' bị chướng ngại vật loại · ' + playerResultName(wrong[0]) + ' ăn sai từ.';
            } else {
                const obstacleNames = obstacle.map(playerResultName).join(', ');
                const wrongNames = wrong.map(playerResultName).join(', ');
                result.text = obstacleNames + ' bị chướng ngại vật loại · ' + wrongNames + ' ăn sai từ.';
            }
            const collision = collisionNotice(ev);
            if (collision) result.text += ' ' + collision;
            result.kind = 'mixed';
            return result;
        }

        if (ev.type === 'obstacle_hit') {
            result.title = '💥 XE BỊ LOẠI!';
            const hitIds = Array.isArray(ev.hit_user_ids) ? ev.hit_user_ids : [ev.user_id].filter(Boolean);
            const hitNames = hitIds.map(id => playerResultName(players.find(p => String(p.user_id) === String(id)))).join(', ');
            result.text = (hitNames || 'Có xe') + ' bị chướng ngại vật loại.';
            result.kind = 'obstacle';
            return result;
        }

        if (ev.type === 'wrong') {
            const p = players.find(x => String(x.user_id) === String(ev.user_id || ''));
            result.title = '❌ ĂN SAI TỪ!';
            result.text = playerResultName(p) + ' ăn sai từ.';
            const collision = collisionNotice(ev);
            if (collision) result.text += ' ' + collision;
            result.kind = 'wrong';
            return result;
        }

        return result;
    }

    function applyRealtimePlayer(payload) {
        if (!payload) return;
        const user = (payload.new && payload.new.user_id) || (payload.old && payload.old.user_id);
        if (!user) {
            scheduleRefresh(650);
            return;
        }
        const roomId = (payload.new && payload.new.room_id) || (payload.old && payload.old.room_id);
        if (roomId && (!room || String(roomId) !== String(room.id))) return;

        playerEventVersion++;
        playerEventJournal.push({version:playerEventVersion,payload});
        // The journal only covers short in-flight snapshots; cap memory usage.
        if (playerEventJournal.length > 128) playerEventJournal.shift();

        const incoming = payload.new && payload.new.user_id ? Object.assign({},payload.new) : null;
        if (incoming && me && String(incoming.user_id) === String(me.id)
            && room && Number(laneWriteRound) === Number(room.round_index)
            && (laneWriteRunning || laneWriteTarget !== null) && laneVisualTarget !== null) {
            // Acknowledgements for older steering inputs cannot pull our car back.
            incoming.lane = laneVisualTarget;
        }
        const mergedPayload = incoming ? Object.assign({},payload,{new:incoming}) : payload;
        players = mergePlayerEvent(players,mergedPayload);
        players.sort((a,b) => Number(a.slot||0)-Number(b.slot||0));

        if (room && room.status === 'playing') {
            if (payload.eventType === 'DELETE') syncAllCarsDom(false);
            else if (incoming) syncCarDom(incoming,true);
            renderScores();
            updateControls();
        } else if (room && room.status === 'lobby') {
            renderLobby();
        }
    }

    async function refreshRoom(id) {
        if (!id) return;
        const epoch = attachEpoch;
        const startRoomVersion = roomEventVersion;
        const startPlayerVersion = playerEventVersion;
        // Question JSON is immutable during a race. Once loaded, avoid returning
        // all 20 questions on every reconnection or occasional catch-up.
        const needQuestions = !room || String(room.id) !== String(id) || !Array.isArray(room.questions);
        const stateColumns = 'id,code,host_user_id,status,round_index,round_started_at,collision_enabled,last_result,created_at,ended_at,topic_id,topic_title,lifecycle_state,lifecycle_paused_at,lifecycle_deadline,lifecycle_confirm_deadline,lifecycle_reason';
        const [rr,pp] = await Promise.all([
            raceSb.from('vocab_race_rooms').select(needQuestions ? '*' : stateColumns).eq('id',id).maybeSingle(),
            raceSb.from('vocab_race_players').select('*').eq('room_id',id).order('slot')
        ]);
        if (epoch !== attachEpoch) return;
        if (rr.error || pp.error) {
            setStatus('Đang đồng bộ dữ liệu phòng. Kiểm tra kết nối mạng nếu thông báo kéo dài.','info');
            return;
        }
        if (!rr.data) {
            // A successfully queried missing room really has been removed.
            if (room && String(room.id) === String(id)) leaveLocalRoom();
            return;
        }
        if (room && String(room.id) !== String(id)) return;
        const oldRound = room && room.round_index;
        const oldStatus = room && room.status;
        // Never overwrite a newer Realtime room state with a slower REST response.
        if (roomEventVersion === startRoomVersion) room = Object.assign({},room || {},rr.data);
        let freshPlayers = pp.data || [];
        if (playerEventVersion !== startPlayerVersion) {
            for (const item of playerEventJournal.filter(x => x.version > startPlayerVersion)) {
                freshPlayers = mergePlayerEvent(freshPlayers,item.payload);
            }
        }
        players = freshPlayers.sort((a,b) => Number(a.slot||0)-Number(b.slot||0));
        publishRoomState(room);

        const roundChanged = oldRound !== room.round_index;
        const statusChanged = oldStatus !== room.status;
        if (roundChanged) {
            claimPending = false;
            timeoutPending = false;
            advancePending = false;
            charging = null;
            laneWriteTarget = null;
            laneVisualTarget = null;
            laneWriteRound = Number(room.round_index);
            laneWriteRunning = false;
            lastRaceSoundKey = '';
        }
        const track = $('vocab-race-track');
        const trackReady = !!(track && track.querySelectorAll('.vocab-race-lane').length === 5);
        if (!roundChanged && !statusChanged && room.status === 'playing' && trackReady) {
            syncAllCarsDom(false);
            renderScores();
            renderEvent();
            updateControls();
            updatePauseOverlay();
        } else {
            render();
        }
        scheduleLobbySafetyCheck();
    }

    function unsubscribe() {
        attachEpoch++;
        clearTimeout(roomLobbySafetyTimer);
        roomLobbySafetyTimer = null;
        clearTimeout(refreshTimer);
        refreshTimer = null;
        [roomChannel,playerChannel].forEach(ch => {
            if (ch) try { raceSb.removeChannel(ch); } catch (_) {}
        });
        if (tickHandle) {
            clearInterval(tickHandle);
            tickHandle = null;
        }
        roomChannel = playerChannel = null;
        roomReady = playerReady = false;
        pendingJoinNotice = false;
        if (multiWatchTimer) { clearInterval(multiWatchTimer); multiWatchTimer = null; }
    }

    function myPlayer() { return players.find(p => me && String(p.user_id) === String(me.id)) || null; }
    function isRoomHost() { return !!(room && me && String(room.host_user_id) === String(me.id)); }

    function refereeFailoverDelayMs() {
        if (isRoomHost()) return 0;
        const mine = myPlayer();
        if (!mine) return Infinity;

        // Chỉ xếp hạng các máy dự phòng, không tính host. Máy có slot nhỏ hơn thử trước.
        const backups = players
            .filter(p => !room || String(p.user_id) !== String(room.host_user_id))
            .slice()
            .sort((a,b) => Number(a.slot || 99) - Number(b.slot || 99));
        const index = backups.findIndex(p => String(p.user_id) === String(mine.user_id));
        if (index < 0) return Infinity;
        return REFEREE_FAILOVER_BASE_MS + index * REFEREE_FAILOVER_STEP_MS;
    }

    function refereeMayActAt(dueAtMs) {
        if (!room || !me || !Number.isFinite(dueAtMs)) return false;
        if (isRoomHost()) return nowMs() >= dueAtMs;
        return nowMs() >= dueAtMs + refereeFailoverDelayMs();
    }

    function isEliminated(p) { return !!(p && room && Number(p.answered_round) === Number(room.round_index)); }
    function currentQuestion() { return (Array.isArray(room && room.questions) ? room.questions : [])[room ? room.round_index : 0] || null; }

    function isLifecyclePaused() {
        return !!(room && String(room.lifecycle_state || 'active') !== 'active');
    }

    function isRoundPaused() {
        const lr = room && room.last_result || {};
        const pauseType = lr.type === 'round_pause' || lr.type === 'timeout_pause';
        return !!(room && room.status === 'playing' && pauseType && Number(lr.round) === Number(room.round_index));
    }

    function pauseRemainingMs() {
        if (!isRoundPaused()) return 0;
        const until = Date.parse((room.last_result || {}).pause_until || '');
        return Number.isFinite(until) ? Math.max(0, until - nowMs()) : PAUSE_MS;
    }

    async function startRoom() {
        if (!room || room.status !== 'lobby') return;
        const button = $('vocab-race-start-btn');
        button.disabled = true;
        const version = roomEventVersion;
        const roomId = room.id;
        try {
            const {data,error} = await raceSb.rpc('vocab_race_start_room',{p_room:roomId});
            if (error) throw error;
            if (!room || String(room.id) !== String(roomId)) return;
            // The RPC result is an authoritative committed snapshot. Host changes
            // screen now, not after an eventually delivered WAL message.
            if (data && data.id) {
                handleRoomRealtime({eventType:'UPDATE',new:data});
            } else {
                scheduleRefresh(450);
            }
            broadcastRaceHint('race-started');
            scheduleRefreshIfUnchanged(version,1400);
        } catch (error) {
            setStatus(translateError(error),'error');
            scheduleRefresh(650);
        } finally {
            button.disabled = false;
        }
    }

    async function replayRoom() {
        if (!room || room.host_user_id !== (me && me.id)) return;
        const version = roomEventVersion;
        const { error } = await raceSb.rpc('vocab_race_reset_room', { p_room:room.id });
        if (error) setStatus(translateError(error), 'error');
        else scheduleRefreshIfUnchanged(version, 1400);
    }

    async function leaveRoom() {
        if (!room) return leaveLocalRoom();
        if (room.status === 'playing') { setStatus('Không thể rời phòng khi trận đang diễn ra.', 'error'); return; }
        const { error } = await raceSb.rpc('vocab_race_leave_room', { p_room:room.id });
        if (error) return setStatus(translateError(error), 'error');
        leaveLocalRoom();
    }

    function leaveLocalRoom() {
        stopAutoReturn();
        autoFitRoomId = '';
        if (racePanel() && racePanel().classList.contains('is-race-fullscreen-fallback')) { racePanel().classList.remove('is-race-fullscreen-fallback'); syncRaceFullscreenState(); }
        unsubscribe();
        room = null; players = []; claimPending = false; timeoutPending = false; advancePending = false; charging = null;
        publishRoomState(null);
        laneWriteTarget = null; laneVisualTarget = null; laneWriteRound = -1; laneWriteRunning = false; lastRaceSoundKey = '';
        resolvedObstacleKeys.clear();
        if ($('vocab-race-entry')) $('vocab-race-entry').style.display = me && me.email !== TEACHER_EMAIL ? 'grid' : 'none';
        if ($('vocab-race-lobby')) $('vocab-race-lobby').style.display = 'none';
        if ($('vocab-race-game')) $('vocab-race-game').style.display = 'none';
        if ($('vocab-race-finish')) $('vocab-race-finish').style.display = 'none';
    }

    function render() {
        if (!room) return;
        const panel = racePanel();
        if (panel) {
            panel.classList.toggle('is-race-playing', room.status === 'playing');
            panel.classList.toggle('is-grammar-mode', /^grammar:/.test(String(room.topic_id || '')));
        }
        const backBtn = $('vocab-race-back-btn');
        if (backBtn) backBtn.textContent = room.status === 'playing' ? '🚪 Thoát' : '← Quay lại';
        syncMultiWatch();
        $('vocab-race-entry').style.display = 'none';
        $('vocab-race-lobby').style.display = room.status === 'lobby' ? 'block' : 'none';
        $('vocab-race-game').style.display = room.status === 'playing' ? 'block' : 'none';
        $('vocab-race-finish').style.display = room.status === 'finished' ? 'block' : 'none';
        if (room.status !== 'finished') stopAutoReturn();
        // Đang đua: tự bật chế độ vừa màn hình (không cần quyền toàn màn hình của trình duyệt)
        // để đường đua và nút điều khiển luôn nằm gọn trong một màn hình.
        if (room.status === 'playing') {
            if (autoFitRoomId !== String(room.id) && panel && !raceFullscreenActive()) {
                autoFitRoomId = String(room.id);
                panel.classList.add('is-race-fullscreen-fallback');
                syncRaceFullscreenState();
            }
        } else if (panel && autoFitRoomId && panel.classList.contains('is-race-fullscreen-fallback') && !nativeRaceFullscreenElement()) {
            panel.classList.remove('is-race-fullscreen-fallback');
            syncRaceFullscreenState();
        }
        if (room.status === 'lobby') renderLobby();
        else if (room.status === 'playing') renderGame();
        else renderFinish();
        if (raceFullscreenActive()) scheduleRaceFullscreenLayout();
    }

    function renderLobby() {
        $('vocab-race-room-code').textContent = room.code;
        const host = room.host_user_id === (me && me.id);
        $('vocab-race-start-btn').style.display = host ? '' : 'none';
        // Do not lock the host out when the local roster is stale; the RPC validates 2–4.
        $('vocab-race-start-btn').disabled = false;
        const topicLabel = room.topic_title ? ('Chủ đề: ' + room.topic_title + ' · ') : '';
        const solo = !!(room.questions && room.questions[0] && room.questions[0].play_mode==='solo');
        $('vocab-race-start-btn').textContent=solo?'▶ Bắt đầu một mình':'Bắt đầu 20 lượt';
        const roomCount = players.length + '/' + (solo?1:4) + ' học viên';
        const lobbyState = solo ? 'Có thể bắt đầu ngay!' : players.length < 2 ? 'Đang chờ thêm người chơi…'
            : (host ? 'Đủ người, có thể bắt đầu!' : 'Đang chờ chủ phòng bắt đầu…');
        $('vocab-race-lobby-hint').textContent = topicLabel + roomCount + ' · ' + lobbyState;
        const out = $('vocab-race-roster'); out.innerHTML = '';
        for (let slot = 1; slot <= (solo?1:4); slot++) {
            const p = players.find(x => Number(x.slot) === slot);
            const el = document.createElement('div');
            el.className = 'vocab-race-roster-row' + (p && me && p.user_id === me.id ? ' is-me' : '');
            el.innerHTML = '<span class="vocab-race-roster-dot" style="--race-color:' + PLAYER_COLORS[slot-1] + '"></span><span><strong>' + (p ? esc(p.display_name || p.email || ('Học viên ' + slot)) : 'Chỗ trống') + '</strong><small>' + (p ? (p.user_id === room.host_user_id ? 'Chủ phòng' : 'Học viên ' + slot) : 'Đang chờ...') + '</small></span>' + (p && me && p.user_id === me.id ? '<b>Bạn</b>' : '');
            out.appendChild(el);
        }
    }

    function hideOthers() {
        const lr = room && room.last_result || {};
        return !!(me && String(lr.hide_user_id || '') === String(me.id) && Number(lr.hide_round) === Number(room.round_index));
    }

    function renderGame() {
        const status = $('vocab-race-status');
        if (status && status.textContent === 'Cần 2–4 học viên.') setStatus('', '');
        const q = currentQuestion();
        if (!q) return;
        $('vocab-race-round').textContent = (room.round_index + 1) + '/20';
        $('vocab-race-meaning').textContent = q.vi || '—';
        const meaningLabel = $('vocab-race-meaning').previousElementSibling;
        if (meaningLabel) meaningLabel.textContent = /^grammar:/.test(String(room.topic_id || '')) ? 'Sắp xếp câu đúng' : 'Nghĩa tiếng Việt';
        buildTrack(q);
        renderScores();
        renderEvent();
        updateControls();
        updateObstacleVisuals();
        updatePauseOverlay();
        startRoadAnimation();
    }

    function buildTrack(q) {
        const track = $('vocab-race-track');
        track.innerHTML = '';
        const stealth = hideOthers();
        for (let lane = 0; lane < 5; lane++) {
            const laneEl = document.createElement('div');
            laneEl.className = 'vocab-race-lane';
            laneEl.dataset.lane = lane;

            const option = document.createElement('button');
            option.type = 'button';
            option.className = 'vocab-race-option';
            option.textContent = (q.options || [])[lane] || '—';
            option.addEventListener('click', () => chooseLane(lane));

            const road = document.createElement('div');
            road.className = 'vocab-race-road';
            road.innerHTML = '<span class="vocab-race-road-flow"></span><span class="vocab-race-road-texture"></span>';

            const warning = document.createElement('div');
            warning.className = 'vocab-race-obstacle-warning';
            warning.innerHTML = '<span>⚠️</span><b>CHƯỚNG NGẠI VẬT<br><em>—</em></b>';

            const obstacle = document.createElement('div');
            obstacle.className = 'vocab-race-obstacle';
            obstacle.innerHTML = '<span>🚧</span>';

            laneEl.append(option, road, warning, obstacle);
            players.filter(p => Number(p.lane == null ? 2 : p.lane) === lane).forEach(p => {
                if (!stealth || (me && String(p.user_id) === String(me.id))) laneEl.appendChild(makeCar(p));
            });
            track.appendChild(laneEl);
        }


        // A new round creates a track once; animation holds references instead of
        // querying the whole DOM on each animation frame.
        motionRoadNodes = Array.from(track.querySelectorAll('.vocab-race-road-flow'));
        motionTextureNodes = Array.from(track.querySelectorAll('.vocab-race-road-texture'));
        motionLanes = Array.from(track.querySelectorAll('.vocab-race-lane'));
        for (const lane of motionLanes) {
            lane._raceWarning = lane.querySelector('.vocab-race-obstacle-warning');
            lane._raceWarningText = lane._raceWarning && lane._raceWarning.querySelector('em');
            lane._raceObstacle = lane.querySelector('.vocab-race-obstacle');
        }
        motionGeometryDirty = true;
        if (motionResizeObserver) motionResizeObserver.disconnect();
        if (typeof ResizeObserver !== 'undefined' && motionLanes[0]) {
            if (!motionResizeObserver) motionResizeObserver = new ResizeObserver(() => {
                motionGeometryDirty = true;
            });
            motionResizeObserver.observe(motionLanes[0]);
        }
    }

    function findRaceCar(userId) {
        const track = $('vocab-race-track');
        if (!track) return null;
        return Array.from(track.querySelectorAll('.vocab-race-car')).find(car =>
            String(car.dataset.user || '') === String(userId || '')
        ) || null;
    }

    function updateCarPresentation(car, p) {
        if (!car || !p) return;
        const mine = me && String(p.user_id) === String(me.id);
        const eliminated = isEliminated(p);
        car.className = 'vocab-race-car slot-' + p.slot
            + (mine ? ' is-me' : '')
            + (eliminated ? ' is-eliminated' : '')
            + (mine && charging && charging.round === room.round_index && nowMs() < charging.until ? ' is-charging' : '');
        car.style.setProperty('--race-color', PLAYER_COLORS[(Number(p.slot) || 1) - 1]);
        const timer = car.querySelector('.vocab-race-car-timer');
        if (timer) timer.textContent = eliminated ? 'LOẠI' : 'READY';
        const name = car.querySelector('.vocab-race-car-name');
        if (name) name.textContent = shortName(p.display_name || p.email || ('P' + p.slot));
    }

    function syncCarDom(p, animate) {
        if (!p || !room || room.status !== 'playing') return;
        const track = $('vocab-race-track');
        if (!track) return;

        const isMine = me && String(p.user_id) === String(me.id);
        if (hideOthers() && !isMine) {
            const hiddenCar = findRaceCar(p.user_id);
            if (hiddenCar) hiddenCar.remove();
            return;
        }

        const laneNo = Math.max(0, Math.min(4, Number(p.lane == null ? 2 : p.lane)));
        const targetLane = track.querySelector('.vocab-race-lane[data-lane="' + laneNo + '"]');
        if (!targetLane) return;

        let car = findRaceCar(p.user_id);
        if (!car) {
            car = makeCar(p);
            targetLane.appendChild(car);
            return;
        }

        updateCarPresentation(car, p);
        if (car.parentElement === targetLane) return;

        // Capture the exact on-screen position, including a lane animation that may
        // still be in progress. Then cancel that animation and continue from here.
        const before = car.getBoundingClientRect();
        if (car._lddLaneAnimation) {
            try { car._lddLaneAnimation.cancel(); } catch (_) {}
            car._lddLaneAnimation = null;
        }

        car.style.setProperty('transition', 'none', 'important');
        car.style.setProperty('transform', 'translateX(-50%)');
        targetLane.appendChild(car);

        if (!animate) {
            car.style.removeProperty('transition');
            car.style.removeProperty('transform');
            return;
        }

        const after = car.getBoundingClientRect();
        const dx = before.left - after.left;
        const dy = before.top - after.top;
        if (!Number.isFinite(dx) || !Number.isFinite(dy)) {
            car.style.removeProperty('transition');
            car.style.removeProperty('transform');
            return;
        }

        const startTransform = 'translate(calc(-50% + ' + dx.toFixed(2) + 'px), ' + dy.toFixed(2) + 'px)';
        if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) {
            car.style.removeProperty('transition');
            car.style.removeProperty('transform');
            return;
        }

        // Remote users' lane messages arrive with different network delays. Use
        // the server timestamp to shorten late animations so all clients converge
        // to the authoritative position instead of replaying stale movement.
        const serverEnteredAt = Date.parse(p.lane_entered_at || '');
        const lag = !isMine && Number.isFinite(serverEnteredAt)
            ? Math.max(0, nowMs() - serverEnteredAt) : 0;
        const moveDuration = Math.max(0, 240 - lag);
        if (moveDuration < 35) {
            car.style.removeProperty('transition');
            car.style.removeProperty('transform');
            return;
        }
        if (typeof car.animate === 'function') {
            const animation = car.animate(
                [
                    { transform: startTransform },
                    { transform: 'translateX(-50%)' }
                ],
                {
                    duration: moveDuration,
                    easing: 'cubic-bezier(.22,.61,.36,1)',
                    fill: 'none'
                }
            );
            car._lddLaneAnimation = animation;
            animation.onfinish = function () {
                if (car._lddLaneAnimation !== animation) return;
                car._lddLaneAnimation = null;
                car.style.removeProperty('transition');
                car.style.removeProperty('transform');
            };
            return;
        }

        // Fallback for old browsers without Web Animations API.
        car.style.setProperty('transform', startTransform, 'important');
        void car.offsetWidth;
        requestAnimationFrame(function () {
            car.style.setProperty('transition', 'transform ' + moveDuration + 'ms cubic-bezier(.22,.61,.36,1)', 'important');
            car.style.setProperty('transform', 'translateX(-50%)', 'important');
            setTimeout(function () {
                car.style.removeProperty('transition');
                car.style.removeProperty('transform');
            }, moveDuration + 30);
        });
    }

    function syncAllCarsDom(animate) {
        if (!room || room.status !== 'playing') return;
        players.forEach(p => syncCarDom(p, !!animate));

        const ids = new Set(players.map(p => String(p.user_id)));
        const track = $('vocab-race-track');
        if (track) {
            track.querySelectorAll('.vocab-race-car').forEach(car => {
                if (!ids.has(String(car.dataset.user || ''))) car.remove();
            });
        }
    }

    function makeCar(p) {
        const mine = me && String(p.user_id) === String(me.id);
        const eliminated = isEliminated(p);
        const car = document.createElement('div');
        car.dataset.user = p.user_id;
        car.className = 'vocab-race-car slot-' + p.slot + (mine ? ' is-me' : '') + (eliminated ? ' is-eliminated' : '') + (mine && charging && charging.round === room.round_index && nowMs() < charging.until ? ' is-charging' : '');
        car.style.setProperty('--race-color', PLAYER_COLORS[(Number(p.slot) || 1) - 1]);
        car.innerHTML = '<span class="vocab-race-car-timer">' + (eliminated ? 'LOẠI' : 'READY') + '</span><span class="vocab-race-car-body">🏎️</span><span class="vocab-race-car-name">' + esc(shortName(p.display_name || p.email || ('P' + p.slot))) + '</span>';
        return car;
    }

    function shortName(s) { s = String(s || ''); return s.length > 11 ? s.slice(0,10) + '…' : s; }

    function renderScores() {
        const host = $('vocab-race-score-strip'); host.innerHTML = '';
        players.slice().sort((a,b) => b.score-a.score || a.wrong_count-b.wrong_count || Number(a.total_activation_ms)-Number(b.total_activation_ms)).forEach((p,i) => {
            const el = document.createElement('div');
            el.className = 'vocab-race-mini-score' + (me && p.user_id === me.id ? ' is-me' : '') + (isEliminated(p) ? ' is-eliminated' : '');
            el.innerHTML = '<span style="--race-color:' + PLAYER_COLORS[(Number(p.slot)||1)-1] + '"></span><strong>#' + (i+1) + ' ' + esc(shortName(p.display_name || p.email)) + '</strong><b>' + p.score + 'đ</b><small>' + (isEliminated(p) ? 'Bị loại vòng này' : p.wrong_count + ' sai') + '</small>';
            host.appendChild(el);
        });
    }

    function renderEvent() {
        const box = $('vocab-race-event');
        if (!box) return;
        const lr = room.last_result || {};
        const ev = effectiveRoundResult(lr);
        let text = '🏁 Chọn làn đúng rồi bấm LAO LÊN ĂN TỪ.';
        let cls = '';

        if (isRoundPaused()) {
            const summary = roundSummary();
            text = summary.title + ' ' + summary.text;
            cls = summary.kind === 'correct' ? ' is-success'
                : summary.kind === 'obstacle' || summary.kind === 'mixed' ? ' is-danger'
                : ' is-warn';
        } else if (ev.type === 'correct') {
            const p = players.find(x => String(x.user_id) === String(ev.winner_user_id || ''));
            text = '✅ ' + playerResultName(p) + ' ăn đúng từ!';
            const collision = collisionNotice(ev);
            if (collision) text += ' ' + collision;
            cls = collision ? ' is-danger' : ' is-success';
        } else if (ev.type === 'wrong') {
            const p = players.find(x => String(x.user_id) === String(ev.user_id || ''));
            text = '❌ ' + playerResultName(p) + ' ăn sai từ, bị loại vòng này và -1 điểm chăm chỉ.';
            const collision = collisionNotice(ev);
            if (collision) text += ' ' + collision;
            cls = collision ? ' is-danger' : ' is-warn';
        } else if (ev.type === 'obstacle_hit') {
            const hitIds = Array.isArray(ev.hit_user_ids) ? ev.hit_user_ids : [ev.user_id].filter(Boolean);
            const names = hitIds.map(id => playerResultName(players.find(p => String(p.user_id) === String(id)))).join(', ');
            text = '💥 ' + (names || 'Có xe') + ' bị chướng ngại vật loại.';
            cls = ' is-danger';
        } else if (ev.type === 'finished') {
            text = '🏁 Trận đấu đã kết thúc.';
        }

        maybePlayResultSound(lr);
        box.textContent = text;
        box.className = 'vocab-race-event' + cls;
    }

    // Hết ván: hiện bảng xếp hạng vài giây rồi tự về màn chuẩn bị chơi (nút vẫn bấm được ngay).
    const AUTO_RETURN_SECONDS = 10;
    let returnTimer = null, returnEndsAt = 0;
    function stopAutoReturn() { if (returnTimer) { clearInterval(returnTimer); returnTimer = null; } }
    function startAutoReturn() {
        if (returnTimer) return;
        returnEndsAt = Date.now() + AUTO_RETURN_SECONDS * 1000;
        const tick = () => {
            const left = Math.ceil((returnEndsAt - Date.now()) / 1000);
            setText($('vocab-race-autoreturn'), 'Tự động quay lại màn chuẩn bị sau ' + Math.max(0, left) + ' giây');
            if (left <= 0) {
                stopAutoReturn();
                if (room && room.status === 'finished') {
                    if (raceFullscreenActive()) exitRaceFullscreen();
                    leaveLocalRoom();
                }
            }
        };
        tick();
        returnTimer = setInterval(tick, 500);
    }

    function renderFinish() {
        startAutoReturn();
        const solo = !!(room && room.questions && room.questions[0] && room.questions[0].play_mode==='solo');
        const note=$('vocab-race-finish')&&$('vocab-race-finish').querySelector('p');
        if(note)note.textContent=solo?'Luyện tập một mình: điểm theo từng câu, không cộng thưởng hạng nhất.':'Hạng 1 nhận +20 điểm chăm chỉ.';
        const ranking = room.last_result && Array.isArray(room.last_result.ranking)
            ? room.last_result.ranking
            : players.slice().sort((a,b) => b.score-a.score || a.wrong_count-b.wrong_count || Number(a.total_activation_ms)-Number(b.total_activation_ms));
        const host = $('vocab-race-ranking'); host.innerHTML = '';
        ranking.forEach((p,i) => {
            const el = document.createElement('div');
            el.className = 'vocab-race-rank-row rank-' + (i+1) + (me && String(p.user_id) === String(me.id) ? ' is-me' : '');
            el.innerHTML = '<span class="vocab-race-rank-no">' + (['🥇','🥈','🥉'][i] || '#'+(i+1)) + '</span><span><strong>' + esc(p.display_name || ('Học viên '+p.slot)) + '</strong><small>' + p.wrong_count + ' lần sai</small></span><b>' + p.score + ' điểm</b>';
            host.appendChild(el);
        });
        $('vocab-race-replay-btn').style.display = room.host_user_id === (me && me.id) ? '' : 'none';
    }

    async function flushLaneWriteQueue() {
        if (laneWriteRunning || !room) return;
        laneWriteRunning = true;
        const roomId = room.id;
        const roundAtStart = Number(room.round_index);

        try {
            while (
                room &&
                String(room.id) === String(roomId) &&
                Number(room.round_index) === roundAtStart &&
                !isLifecyclePaused() &&
                laneWriteTarget !== null
            ) {
                const laneToSend = Number(laneWriteTarget);
                laneWriteTarget = null;
                const { error } = await raceSb.rpc('vocab_race_set_lane', {
                    p_room: roomId,
                    p_lane: laneToSend,
                    p_round: roundAtStart
                });
                if (error) {
                    const msg = String(error.message || '');
                    if (!/already_answered|round_timeout|round_paused|game_not_playing|stale_round/i.test(msg)) {
                        setStatus(translateError(error), 'error');
                    }
                    break;
                }
            }
        } finally {
            laneWriteRunning = false;
            if (laneWriteTarget !== null && room && Number(room.round_index) === roundAtStart) {
                flushLaneWriteQueue();
            } else {
                laneVisualTarget = null;
            }
        }
    }

    async function chooseLane(lane) {
        const p = myPlayer();
        if (!p || !room || room.status !== 'playing' || isLifecyclePaused() || isRoundPaused() || isEliminated(p) || claimPending) return;
        lane = Math.max(0, Math.min(4, Number(lane)));
        const oldLane = p.lane == null ? 2 : Number(p.lane);
        if (lane === oldLane) return;

        // Move immediately for responsiveness. Network writes are serialized below,
        // so rapid left/right clicks cannot race and pull the car back to an old lane.
        p.lane = lane;
        laneWriteRound = Number(room.round_index);
        laneVisualTarget = lane;
        laneWriteTarget = lane;
        syncCarDom(p, true);
        updateControls();
        flushLaneWriteQueue();
    }

    async function steer(delta) {
        const p = myPlayer();
        if (!p || isLifecyclePaused() || isRoundPaused() || isEliminated(p) || claimPending) return;
        const cur = p.lane == null ? 2 : Number(p.lane);
        await chooseLane(Math.max(0, Math.min(4, cur + delta)));
    }

    // tick() chạy 10 lần/giây: chỉ ghi vào trang khi chữ thật sự đổi để không bắt trình
    // duyệt tính lại giao diện liên tục giữa ván.
    function setText(el, text) {
        if (el && el.textContent !== text) el.textContent = text;
    }

    function updateControls() {
        const p = myPlayer();
        if (!p) return;
        const lane = p.lane == null ? 2 : Number(p.lane);
        const eliminated = isEliminated(p);
        const paused = isLifecyclePaused() || isRoundPaused();
        setText($('vocab-race-own-lane'), 'Làn ' + (lane + 1));
        $('vocab-race-left').disabled = paused || eliminated || claimPending || lane <= 0;
        $('vocab-race-right').disabled = paused || eliminated || claimPending || lane >= 4;
        $('vocab-race-eat').disabled = paused || eliminated || claimPending;
        setText($('vocab-race-action-hint'), paused ? '⏱️ Vòng đang tạm dừng' : eliminated ? 'Bạn bị loại — chờ vòng sau' : claimPending ? '🚀 Đang lao lên...' : obstacleDangerText(lane) || '← Chọn làn → rồi bấm ĂN TỪ');
    }

    async function eatWord() {
        const p = myPlayer();
        if (!p || !room || room.status !== 'playing' || isLifecyclePaused() || isRoundPaused() || isEliminated(p) || claimPending) return;
        const lane = p.lane == null ? 2 : Number(p.lane);
        const roundAtCall = Number(room.round_index);
        claimPending = true;
        charging = { round:roundAtCall, lane, until:nowMs()+700 };
        updateControls();
        const car = document.querySelector('#vocab-race-track .vocab-race-car.is-me');
        if (car) car.classList.add('is-charging');
        // The old fixed 430ms sleep added lag to every answer. Wait only while
        // the latest steering write is actually in flight, so the server's
        // lane_changed guard still sees the correct lane.
        const pendingSince = Date.now();
        while ((laneWriteRunning || laneWriteTarget !== null)
            && Date.now() - pendingSince < 1800
            && room && Number(room.round_index) === roundAtCall) {
            await sleep(25);
        }
        if (!room || Number(room.round_index) !== roundAtCall || isRoundPaused()
            || laneWriteRunning || laneWriteTarget !== null) {
            claimPending = false;
            charging = null;
            if (car) car.classList.remove('is-charging');
            updateControls();
            if (room && Number(room.round_index) === roundAtCall && !isRoundPaused())
                setStatus('Chưa xác nhận được làn xe. Hãy thử lại.','info');
            return;
        }
        try {
            const {error} = await raceSb.rpc('vocab_race_claim_lane', {
                p_room:room.id,p_lane:lane,p_round:roundAtCall
            });
            if (error && !/already_answered|round_timeout|game_not_playing|stale_round/i.test(String(error.message||''))) {
                setStatus(translateError(error),'error');
            }
            // Valid claims push room/player changes over Realtime.
            if (error) scheduleRefresh(900);
        } catch (error) {
            setStatus(translateError(error),'error');
            scheduleRefresh(900);
        } finally {
            claimPending = false;
            charging = null;
            if (car) car.classList.remove('is-charging');
            updateControls();
        }
    }

    function baseSeed() {
        const n = parseInt(String(room && room.id || '').replace(/-/g, '').slice(0,8), 16);
        return Number.isFinite(n) ? n >>> 0 : 0;
    }

    function obstacleLanes(wave) {
        const seed = baseSeed();
        const round = Number(room && room.round_index || 0);
        const a = (seed + round * 7 + wave * 3) % 5;
        const offset = 1 + ((Math.floor(seed / 5) + round + wave) % 4);
        return [a, (a + offset) % 5];
    }

    function elapsedMs(atMs) {
        const t = Date.parse(room && room.round_started_at || '');
        return Number.isFinite(t) ? Math.max(0, (atMs == null ? nowMs() : atMs) - t) : 0;
    }

    function obstacleState(atMs) {
        if (isRoundPaused()) return { warning:null, falling:null };
        const elapsed = elapsedMs(atMs);
        let warning = null;
        let falling = null;
        for (let wave = 1; wave <= MAX_OBSTACLE_WAVE; wave++) {
            const spawn = wave * OBSTACLE_SPAWN_MS;
            if (elapsed >= spawn - OBSTACLE_WARNING_MS && elapsed < spawn) warning = { wave, lanes:obstacleLanes(wave), remaining:spawn-elapsed };
            if (elapsed >= spawn && elapsed < spawn + OBSTACLE_FALL_MS) falling = { wave, lanes:obstacleLanes(wave), progress:(elapsed-spawn)/OBSTACLE_FALL_MS };
        }
        return { warning, falling };
    }

    function obstacleDangerText(lane) {
        const s = obstacleState();
        if (s.falling && s.falling.lanes.includes(lane)) return '🚧 NGUY HIỂM: chướng ngại vật đang rơi ở làn này!';
        if (s.warning && s.warning.lanes.includes(lane)) return '⚠️ Làn này có chướng ngại vật sau ' + (s.warning.remaining/1000).toFixed(1) + 's';
        return '';
    }

    function measureMotionGeometry() {
        if (!motionGeometryDirty || !motionLanes[0]) return;
        motionGeometryDirty = false;
        const lane = motionLanes[0];
        const laneHeight = lane.clientHeight || 560;
        const style = getComputedStyle(lane);
        const configuredStart = parseFloat(style.getPropertyValue('--race-obstacle-start'));
        const configuredEndGap = parseFloat(style.getPropertyValue('--race-obstacle-end-gap'));
        const start = Number.isFinite(configuredStart)
            ? configuredStart : Math.min(138, Math.max(62, laneHeight * 0.18));
        const endGap = Number.isFinite(configuredEndGap)
            ? configuredEndGap : Math.min(95, Math.max(42, laneHeight * 0.12));
        motionLaneGeometry = {
            start,
            end: Math.max(start + 60, laneHeight - endGap)
        };
    }

    function updateObstacleVisuals(atMs) {
        if (!room || room.status !== 'playing' || !motionLanes.length) return;
        const s = obstacleState(atMs);
        measureMotionGeometry();
        const start = motionLaneGeometry.start;
        const distance = motionLaneGeometry.end - start;
        for (const el of motionLanes) {
            const lane = Number(el.dataset.lane);
            const warned = !!(s.warning && s.warning.lanes.includes(lane));
            const falling = !!(s.falling && s.falling.lanes.includes(lane));
            el.classList.toggle('is-obstacle-warning', warned);
            el.classList.toggle('is-obstacle-active', falling);
            const warn = el._raceWarning;
            const obs = el._raceObstacle;
            if (warn) {
                warn.classList.toggle('is-visible', warned);
                if (warned) {
                    const em = el._raceWarningText;
                    const next = (s.warning.remaining / 1000).toFixed(1) + 's';
                    if (em && em.textContent !== next) em.textContent = next;
                }
            }
            if (obs) {
                obs.classList.toggle('is-visible', falling);
                if (falling) {
                    // translate3d runs on the compositor; unlike top it does not
                    // re-layout the track. Progress depends only on server time.
                    const y = start + Math.min(1, Math.max(0, s.falling.progress)) * distance;
                    obs.style.setProperty('transform',
                        'translate3d(-50%, ' + y.toFixed(2) + 'px, 0)', 'important');
                }
            }
        }
    }

    async function resolveObstacleImpacts() {
        // Host is primary referee. Backups only act after a staggered grace period, so
        // normal play still sends one RPC while a disconnected host cannot freeze the game.
        if (!room || isLifecyclePaused() || isRoundPaused()) return;
        const elapsed = elapsedMs();
        const roundStarted = Date.parse(room.round_started_at || '');
        if (!Number.isFinite(roundStarted)) return;
        for (let wave = 1; wave <= MAX_OBSTACLE_WAVE; wave++) {
            const impactAt = roundStarted + wave * OBSTACLE_SPAWN_MS + OBSTACLE_IMPACT_MS;
            if (elapsed < wave * OBSTACLE_SPAWN_MS + OBSTACLE_IMPACT_MS) continue;
            if (!refereeMayActAt(impactAt)) continue;
            const key = room.id + ':' + room.round_index + ':' + wave;
            if (resolvedObstacleKeys.has(key)) continue;
            resolvedObstacleKeys.add(key);
            const { error } = await raceSb.rpc('vocab_race_resolve_obstacle', { p_room:room.id, p_round:Number(room.round_index), p_wave:wave });
            if (error && !/already_processed|game_not_playing|stale_round/i.test(String(error.message || ''))) {
                resolvedObstacleKeys.delete(key);
                setStatus(translateError(error), 'error');
            }
        }
    }

    function updatePauseOverlay() {
        const overlay = $('vocab-race-pause-overlay');
        const count = $('vocab-race-pause-count');
        if (!overlay || !count) return;
        if (!isRoundPaused()) {
            overlay.style.display = 'none';
            overlay.classList.remove('is-result-correct','is-result-wrong','is-result-obstacle','is-result-mixed','is-result-timeout');
            return;
        }

        overlay.style.display = 'grid';
        const summary = roundSummary();
        const title = overlay.querySelector('.vocab-race-pause-card > strong');
        const text = overlay.querySelector('.vocab-race-pause-card > p');
        setText(title, summary.title);
        setText(text, summary.text);
        for (const kind of ['correct','wrong','obstacle','mixed','timeout']) {
            overlay.classList.toggle('is-result-' + kind, summary.kind === kind);
        }

        const sec = Math.max(0, Math.ceil(pauseRemainingMs() / 1000));
        count.textContent = String(sec);
        maybePlayResultSound(room.last_result || {});
    }

    function tick() {
        if (!room || room.status !== 'playing') return;
        if (Date.now() - lastClockSyncAt > 120000) syncServerClock(false);

        if (isLifecyclePaused()) {
            const lifecycleClock = $('vocab-race-round-clock');
            if (lifecycleClock) {
                lifecycleClock.textContent = '⏸';
                lifecycleClock.classList.remove('is-danger');
            }
            updateControls();
            return;
        }

        if (isRoundPaused()) {
            const clock = $('vocab-race-round-clock');
            if (clock) { clock.textContent = '0.0s'; clock.classList.add('is-danger'); }
            updatePauseOverlay();
            updateControls();
            updateObstacleVisuals();
            if (pauseRemainingMs() <= 0) advanceAfterPause();
            return;
        }

        updatePauseOverlay();
        const start = Date.parse(room.round_started_at || '');
        if (!Number.isFinite(start)) return;
        const remain = Math.max(0, ROUND_MS - (nowMs() - start));
        const clock = $('vocab-race-round-clock');
        if (clock) {
            clock.textContent = (remain/1000).toFixed(1) + 's';
            clock.classList.toggle('is-danger', remain <= 5000);
        }
        updateControls();
        resolveObstacleImpacts();
        if (remain <= 0) resolveTimeout();
    }

    async function resolveTimeout() {
        if (timeoutPending || !room || isLifecyclePaused() || isRoundPaused()) return;
        const startedAt = Date.parse(room.round_started_at || '');
        if (!Number.isFinite(startedAt) || !refereeMayActAt(startedAt + ROUND_MS)) return;
        timeoutPending = true;
        const roomId = room.id;
        const version = roomEventVersion;
        const { data, error } = await raceSb.rpc('vocab_race_resolve_timeout', { p_room:roomId });
        timeoutPending = false;
        if (error && !/game_not_playing/i.test(String(error.message || ''))) setStatus(translateError(error), 'error');
        if (data && (data.type === 'round_pause' || data.type === 'timeout_pause') && room && room.id === roomId) room.last_result = data;
        if (room && room.id === roomId) scheduleRefreshIfUnchanged(version, 1400);
    }

    async function advanceAfterPause() {
        if (advancePending || !room || isLifecyclePaused() || !isRoundPaused()) return;
        const pauseUntil = Date.parse((room.last_result || {}).pause_until || '');
        if (!Number.isFinite(pauseUntil) || !refereeMayActAt(pauseUntil)) return;
        advancePending = true;
        const roomId = room.id;
        const roundAtCall = Number(room.round_index);
        const version = roomEventVersion;
        const { data, error } = await raceSb.rpc('vocab_race_advance_after_pause', { p_room:roomId, p_round:roundAtCall });
        if (error && !/game_not_playing|stale_round/i.test(String(error.message || ''))) setStatus(translateError(error), 'error');
        if (error || (data && data.type === 'too_early') || !room || room.id !== roomId || Number(room.round_index) !== roundAtCall) {
            advancePending = false;
            if (error) scheduleRefresh(1400);
            return;
        }
        if (data && (data.type === 'stale_round' || data.type === 'not_paused')) {
            // Another client already advanced or closed the pause: repair one snapshot.
            scheduleRefresh(400);
            setTimeout(() => {
                if (room && room.id === roomId && Number(room.round_index) === roundAtCall) advancePending = false;
            }, 1200);
            return;
        }
        // Hold the referee lock until the authoritative round-change event arrives.
        // Without this lock, a 100ms UI tick can issue the same RPC many times.
        scheduleRefreshIfUnchanged(version, 1400);
    }

    function startRoadAnimation() {
        if (roadAnimationStarted) return;
        roadAnimationStarted = true;
        lastMotionFrameTs = 0;

        function frame(ts) {
            if (!roadAnimationStarted) return;
            const panel = racePanel();
            const visible = !!(panel && panel.style.display !== 'none');
            if (!room || room.status !== 'playing' || !visible) {
                roadAnimationStarted = false;
                return;
            }
            if (!document.hidden && (lastMotionFrameTs === 0 || ts - lastMotionFrameTs >= 32)) {
                lastMotionFrameTs = ts;

                // Derive every visual frame from the same room clock rather than
                // local CSS animation start times (which differ across devices).
                let at = nowMs();
                if (isLifecyclePaused()) {
                    const pausedAt = Date.parse(room.lifecycle_paused_at || '');
                    if (Number.isFinite(pausedAt)) at = Math.min(at, pausedAt);
                } else if (isRoundPaused()) {
                    const pauseUntil = Date.parse((room.last_result || {}).pause_until || '');
                    if (Number.isFinite(pauseUntil)) at = Math.min(at, pauseUntil - PAUSE_MS);
                }
                const progress = elapsedMs(at);
                const road = reduceRaceMotion ? 0 : (progress * .030) % 96;
                const texture = reduceRaceMotion ? 0 : (progress * .007) % 36;
                const roadTransform = 'translate3d(-50%, ' + (road - 96).toFixed(2) + 'px, 0)';
                const textureTransform = 'translate3d(0, ' + (texture - 36).toFixed(2) + 'px, 0)';
                for (const el of motionRoadNodes) {
                    el.style.setProperty('transform', roadTransform, 'important');
                }
                for (const el of motionTextureNodes) {
                    el.style.setProperty('transform', textureTransform, 'important');
                }
                updateObstacleVisuals(at);
            }
            requestAnimationFrame(frame);
        }

        requestAnimationFrame(frame);
    }

    async function copyRoomCode() {
        if (!room) return;
        try { await navigator.clipboard.writeText(room.code); setStatus('Đã sao chép mã ' + room.code + '.', 'success'); }
        catch (_) { setStatus('Mã phòng: ' + room.code, 'info'); }
    }

    function translateError(err) {
        const raw = String((err && err.message) || err || '').toLowerCase();
        const map = {
            room_not_found:'Không tìm thấy phòng.', room_full:'Phòng đã đủ 4 người.', room_already_started:'Phòng đã bắt đầu.',
            need_2_to_4_players:'Cần 2–4 học viên.', host_only:'Chỉ chủ phòng được thao tác.', teacher_cannot_play:'Tài khoản giáo viên không tham gia.',
            topic_required:'Hãy chọn 1 chủ đề từ mục Vận dụng trước khi tạo phòng.', game_paused:'Trò chơi đang tạm dừng để chờ người chơi quay lại.',
            stale_round:'Vòng đã chuyển, hãy thử lại.', already_answered:'Bạn đã bị loại hoặc đã hành động vòng này.', round_timeout:'Vòng đã hết thời gian.',
            lane_changed:'Xe vừa đổi làn, hãy thử lại.', not_in_room:'Bạn không còn ở trong phòng này.'
        };
        for (const k in map) if (raw.includes(k)) return map[k];
        if (raw.includes('does not exist') || raw.includes('schema cache')) return 'Database Đua xe từ vựng chưa đúng phiên bản.';
        return (err && err.message) ? err.message : 'Có lỗi xảy ra.';
    }
})();