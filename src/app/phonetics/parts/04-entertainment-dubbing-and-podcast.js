    // ===== TRÒ CHƠI LÔ TÔ (2 NGƯỜI CHƠI) — dùng Supabase Realtime =====
    // =====================================================================
    (function initLotoGame() {
        const lotoFolderCard = document.getElementById('loto-folder-card');
        if (!lotoFolderCard) return;

        const entertainmentGrid = document.getElementById('entertainment-games-grid');
        const lotoPanel         = document.getElementById('loto-panel');
        const lotoBackBtn       = document.getElementById('loto-back-btn');
        const rosterLine        = document.getElementById('loto-roster-line');

        const setupScreen = document.getElementById('loto-setup-screen');
        const tableScreen = document.getElementById('loto-table-screen');
        const endScreen    = document.getElementById('loto-end-screen');

        const pickBtnP1    = document.getElementById('loto-pick-btn-player1');
        const pickBtnP2    = document.getElementById('loto-pick-btn-player2');
        const unpickBtnP1  = document.getElementById('loto-unpick-btn-player1');
        const unpickBtnP2  = document.getElementById('loto-unpick-btn-player2');
        const pickStatusP1 = document.getElementById('loto-pick-status-player1');
        const pickStatusP2 = document.getElementById('loto-pick-status-player2');
        const pickCardP1   = document.getElementById('loto-pick-card-player1');
        const pickCardP2   = document.getElementById('loto-pick-card-player2');
        const adminToggleInput = document.getElementById('loto-admin-toggle-input');
        const adminStatus      = document.getElementById('loto-admin-status');

        const startBox          = document.getElementById('loto-start-box');
        const timerCustomSetup  = document.getElementById('loto-timer-custom-setup');
        const startGameBtn      = document.getElementById('loto-start-game-btn');

        const adminZone     = document.getElementById('loto-admin-zone');
        const strikeDisplay = document.getElementById('loto-strike-display');
        const randomRow      = document.getElementById('loto-random-row');
        const randomBtn      = document.getElementById('loto-random-btn');
        const answerRow      = document.getElementById('loto-answer-row');
        const pendingNumberEl= document.getElementById('loto-pending-number');
        const answerInput   = document.getElementById('loto-answer-input');
        const callSubmitBtn = document.getElementById('loto-call-submit-btn');
        const answerFeedback= document.getElementById('loto-answer-feedback');
        const timerCustom   = document.getElementById('loto-timer-custom');
        const timerSaveBtn  = document.getElementById('loto-timer-save-btn');

        const currentResultEl = document.getElementById('loto-current-result');
        const timerDisplayEl  = document.getElementById('loto-timer-display');

        const blockP1 = document.getElementById('loto-block-player1');
        const blockP2 = document.getElementById('loto-block-player2');
        const badgeP1 = document.getElementById('loto-badge-player1');
        const badgeP2 = document.getElementById('loto-badge-player2');
        const sheetP1 = document.getElementById('loto-sheet-player1');
        const sheetP2 = document.getElementById('loto-sheet-player2');

        const logEl        = document.getElementById('loto-log');
        const endMessageEl = document.getElementById('loto-end-message');
        const restartBtn   = document.getElementById('loto-restart-btn');
        const resetBtn     = document.getElementById('loto-reset-btn');

        const LOTO_BOT_ADMIN_ID = '00000000-0000-4000-8000-000000000001';
        const LOTO_BOT_P1_ID    = '00000000-0000-4000-8000-000000000002';
        const LOTO_BOT_P2_ID    = '00000000-0000-4000-8000-000000000003';

        let lotoState = null;
        let lotoChannel = null;
        let countdownInterval = null;
        let timeoutFired = false;
        let lotoBotAdminTimer = null;
        let lotoBotPlayerTimer = null;
        let lotoBotPlayerCallKey = '';
        let lotoAutoResetTimer = null;
        let lotoAutoResetTick = null;
        let lotoAutoResetEndsAt = 0;

        function escapeHtml(str) {
            const div = document.createElement('div');
            div.textContent = (str === null || str === undefined) ? '' : String(str);
            return div.innerHTML;
        }

        function translateLotoError(error) {
            const msg = (error && error.message) || '';
            const map = {
                role_taken: 'Vị trí này đã có người chọn rồi.',
                game_already_started: 'Ván chơi đã bắt đầu, không thể đổi vai trò lúc này.',
                missing_roles: 'Cần có ít nhất 1 người thật ở vị trí Người chơi 1 hoặc Người chơi 2.',
                need_human_player: 'Phải có ít nhất 1 người thật làm Người chơi 1 hoặc Người chơi 2. Không thể để người thật chỉ làm trọng tài rồi cho 2 máy chơi.',
                one_role_only: 'Mỗi tài khoản chỉ được chọn 1 vị trí. Hãy hủy vị trí hiện tại trước nếu muốn đổi vai trò.',
                not_participant: 'Bạn cần tham gia với vai trò người chơi hoặc trọng tài trước.',
                only_admin_can_start: 'Hãy chọn ít nhất một vị trí người chơi; các vị trí còn trống sẽ do máy đảm nhiệm.',
                already_playing: 'Ván chơi đang diễn ra.',
                not_admin: 'Chỉ trọng tài mới có thể thực hiện thao tác này.',
                not_playing: 'Trò chơi chưa bắt đầu hoặc đã kết thúc.',
                call_in_progress: 'Đang có một lượt gọi số khác chưa kết thúc, hãy đợi.',
                empty_word: 'Vui lòng nhập chữ tiếng Anh.',
                already_called: 'Số này đã được gọi rồi, hãy nhập số khác.',
                no_number_drawn: 'Hãy bấm "🎲 Random số" trước để bốc số, rồi mới gõ chữ.',
                number_already_drawn: 'Đã có số đang chờ gõ chữ, hãy hoàn thành lượt này trước.',
                no_numbers_left: 'Đã gọi hết 25 số, không còn số nào để bốc.',
                already_answered: 'Bạn đã chọn ô rồi, hãy chờ kết quả lượt này.',
                not_owner: 'Bạn không có quyền chọn ô của người chơi này.',
                no_active_call: 'Hiện chưa có số nào được công bố.',
                only_admin_can_reset: 'Chỉ trọng tài hiện tại mới có thể reset.',
                cannot_release_while_playing: 'Không thể đổi vai trò khi ván chơi đang diễn ra.',
                game_paused: 'Trò chơi đang tạm dừng để chờ người chơi quay lại.',
                not_your_role: 'Đây không phải vai trò của bạn.'
            };
            for (const key in map) {
                if (msg.includes(key)) return map[key];
            }
            return 'Có lỗi xảy ra (' + msg + '). Bạn đã chạy file loto_schema.sql trong Supabase SQL Editor chưa?';
        }

        function lotoLifecyclePaused() {
            return !!(lotoState && String(lotoState.lifecycle_state || 'active') !== 'active');
        }

        function publishLotoState(state) {
            const next = state || null;
            window.LDDLotoState = next;
            document.dispatchEvent(new CustomEvent('ldd:loto-state', { detail: next }));
        }

        // ---------------- MỞ / ĐÓNG PANEL ----------------
        function showPanel() {
            entertainmentGrid.style.display = 'none';
            lotoPanel.style.display = 'block';
            loadAndSubscribe();
        }
        function hidePanel() {
            lotoPanel.classList.remove('is-loto-playing');
            lotoPanel.style.display = 'none';
            entertainmentGrid.style.display = '';
            if (lotoChannel) { sb.removeChannel(lotoChannel); lotoChannel = null; }
            stopCountdown();
            stopLotoBotTimers();
            stopLotoAutoReset();
        }
        // ---------------- THOÁT TRÒ CHƠI ----------------
        function lotoHumanIds(s) {
            const bots = [LOTO_BOT_ADMIN_ID, LOTO_BOT_P1_ID, LOTO_BOT_P2_ID];
            const ids = [s && s.admin_id, s && s.player1_id, s && s.player2_id].filter(id => id && bots.indexOf(id) < 0);
            return ids.filter((id, i) => ids.indexOf(id) === i);
        }
        function lotoMyRole() {
            if (!lotoState || !currentUserId) return '';
            if (lotoState.admin_id === currentUserId) return 'admin';
            if (lotoState.player1_id === currentUserId) return 'player1';
            if (lotoState.player2_id === currentUserId) return 'player2';
            return '';
        }
        function lotoPanelOpen() { return lotoPanel.style.display !== 'none' && lotoPanel.style.display !== ''; }
        function isLotoMultiPlaying() {
            return !!(lotoState && lotoState.status === 'playing' && lotoMyRole() && lotoHumanIds(lotoState).length >= 2);
        }
        function lotoExitRpc() {
            // Trả về [tên RPC, tham số] cho thao tác rời phòng phù hợp với trạng thái hiện tại.
            if (!lotoState || !currentUserId) return null;
            if (isLotoMultiPlaying()) return ['loto_leave_play', { p_user_id: currentUserId }];
            if (lotoState.status === 'lobby' && lotoMyRole()) return ['loto_release_role', { p_role: lotoMyRole(), p_user_id: currentUserId }];
            return null;
        }
        async function exitLotoGame() {
            const call = lotoExitRpc();
            hidePanel();
            if (!call) return;
            try { await sb.rpc(call[0], call[1]); } catch (_) {}
        }
        lotoFolderCard.addEventListener('click', showPanel);
        lotoBackBtn.addEventListener('click', () => {
            if (isLotoMultiPlaying() && !confirm('Thoát trò chơi? Bạn sẽ rời ván; nếu chỉ còn 1 người thật thì ván kết thúc.')) return;
            exitLotoGame();
        });
        logoutBtn.addEventListener('click', hidePanel);
        (function registerLotoExit(n) {
            if (window.LDDGameExit && window.LDDGameExit.register) {
                window.LDDGameExit.register({
                    id: 'loto',
                    panelId: 'loto-panel',
                    active: () => lotoPanelOpen() && !!lotoExitRpc(),
                    exit: () => exitLotoGame(),
                    unload: () => {
                        const call = lotoExitRpc();
                        if (call) window.LDDGameExit.beaconRpc(call[0], call[1]);
                    }
                });
                return;
            }
            if (n < 40) setTimeout(() => registerLotoExit(n + 1), 250);
        })(0);

        async function loadAndSubscribe() {
            rosterLine.textContent = 'Đang tải dữ liệu ván chơi...';
            const { data, error } = await sb.from('loto_game').select('*').eq('id', 1).single();
            if (error) {
                rosterLine.textContent = '⚠️ Không tải được dữ liệu (' + error.message + '). Bạn đã chạy file loto_schema.sql trong Supabase SQL Editor chưa?';
                return;
            }
            lotoState = data;
            render();

            if (lotoChannel) sb.removeChannel(lotoChannel);
            lotoChannel = sb
                .channel('loto-game-channel')
                .on('postgres_changes', { event: '*', schema: 'public', table: 'loto_game', filter: 'id=eq.1' }, payload => {
                    if (payload.new) {
                        lotoState = payload.new;
                        render();
                    }
                })
                .subscribe();
        }

        // ---------------- CHỌN / HỦY VAI TRÒ ----------------
        [pickBtnP1, pickBtnP2].forEach(btn => {
            btn.addEventListener('click', async () => {
                const role = btn.getAttribute('data-role');
                btn.disabled = true;
                const { data, error } = await sb.rpc('loto_claim_role', { p_role: role, p_user_id: currentUserId, p_email: currentEmail });
                if (error) { alert(translateLotoError(error)); btn.disabled = false; return; }
                lotoState = data; render();
            });
        });
        [unpickBtnP1, unpickBtnP2].forEach(btn => {
            btn.addEventListener('click', async () => {
                const role = btn.getAttribute('data-role');
                const { data, error } = await sb.rpc('loto_release_role', { p_role: role, p_user_id: currentUserId });
                if (error) { alert(translateLotoError(error)); return; }
                lotoState = data; render();
            });
        });
        adminToggleInput.addEventListener('change', async () => {
            const checked = adminToggleInput.checked;
            if (checked) {
                const { data, error } = await sb.rpc('loto_claim_role', { p_role: 'admin', p_user_id: currentUserId, p_email: currentEmail });
                if (error) { alert(translateLotoError(error)); adminToggleInput.checked = false; return; }
                lotoState = data; render();
            } else {
                const { data, error } = await sb.rpc('loto_release_role', { p_role: 'admin', p_user_id: currentUserId });
                if (error) { alert(translateLotoError(error)); adminToggleInput.checked = true; return; }
                lotoState = data; render();
            }
        });

        // ---------------- BẮT ĐẦU / CHƠI LẠI / RESET ----------------
        startGameBtn.addEventListener('click', async () => {
            const secs = Math.max(3, parseInt(timerCustomSetup.value, 10) || 15);
            startGameBtn.disabled = true;
            const { data, error } = await sb.rpc('loto_start_game', { p_user_id: currentUserId, p_timer_seconds: secs });
            startGameBtn.disabled = false;
            if (error) { alert(translateLotoError(error)); return; }
            lotoState = data; render();
        });
        restartBtn.addEventListener('click', async () => {
            const secs = (lotoState && lotoState.timer_seconds) || 15;
            const { data, error } = await sb.rpc('loto_start_game', { p_user_id: currentUserId, p_timer_seconds: secs });
            if (error) { alert(translateLotoError(error)); return; }
            lotoState = data; render();
        });
        resetBtn.addEventListener('click', async () => {
            if (!confirm('Reset toàn bộ trò chơi và bỏ chọn tất cả vai trò (Trọng tài, Người chơi 1, Người chơi 2)?')) return;
            const { data, error } = await sb.rpc('loto_reset_full', { p_user_id: currentUserId });
            if (error) { alert(translateLotoError(error)); return; }
            lotoState = data; render();
        });
        timerSaveBtn.addEventListener('click', async () => {
            const secs = Math.max(3, parseInt(timerCustom.value, 10) || 15);
            const { data, error } = await sb.rpc('loto_set_timer_seconds', { p_seconds: secs, p_user_id: currentUserId });
            if (error) { alert(translateLotoError(error)); return; }
            lotoState = data; render();
            answerFeedback.textContent = '✅ Đã lưu thời gian ' + secs + 's cho lượt gọi tiếp theo.';
            answerFeedback.className = 'loto-answer-feedback success';
        });

        // ---------------- TRỌNG TÀI BỐC SỐ NGẪU NHIÊN ----------------
        async function drawRandomNumber() {
            randomBtn.disabled = true;
            const { data, error } = await sb.rpc('loto_random_number', { p_user_id: currentUserId });
            randomBtn.disabled = false;
            if (error) { alert(translateLotoError(error)); return; }
            lotoState = data;
            answerFeedback.textContent = '';
            answerFeedback.className = 'loto-answer-feedback';
            render();
            answerInput.focus();
        }
        randomBtn.addEventListener('click', drawRandomNumber);

        // ---------------- TRỌNG TÀI GỌI SỐ ----------------
        async function submitCall() {
            const word = answerInput.value.trim();
            if (!word) return;
            const prevWarn = lotoState.warning_count;
            callSubmitBtn.disabled = true;
            const { data, error } = await sb.rpc('loto_submit_call', { p_word: word, p_user_id: currentUserId });
            callSubmitBtn.disabled = false;
            if (error) {
                answerFeedback.textContent = translateLotoError(error);
                answerFeedback.className = 'loto-answer-feedback error';
                return;
            }
            lotoState = data;
            answerInput.value = '';
            if (data.warning_count > prevWarn) {
                const lastWarn = (data.warning_log || []).slice(-1)[0] || 'Số không hợp lệ';
                answerFeedback.textContent = '⚠️ ' + lastWarn + ' — Nhắc nhở ' + data.warning_count + '/3';
                answerFeedback.className = 'loto-answer-feedback error';
            } else {
                answerFeedback.textContent = '✅ Đã công bố: "' + word + '"';
                answerFeedback.className = 'loto-answer-feedback success';
            }
            render();
        }
        callSubmitBtn.addEventListener('click', submitCall);
        answerInput.addEventListener('keydown', e => { if (e.key === 'Enter') submitCall(); });

        // ---------------- NGƯỜI CHƠI CHỌN Ô ----------------
        function hasAnsweredThisRound(playerKey) {
            if (!lotoState.current_call) return false;
            const ans = playerKey === 'player1' ? lotoState.current_call.p1_answer : lotoState.current_call.p2_answer;
            return ans !== null && ans !== undefined;
        }

        async function submitAnswer(playerKey, number, cellEl) {
            cellEl.classList.add('disabled');
            const { data, error } = await sb.rpc('loto_submit_answer', { p_player: playerKey, p_number: number, p_user_id: currentUserId });
            if (error) {
                const fresh = await sb.from('loto_game').select('*').eq('id', 1).single();
                if (fresh.data) lotoState = fresh.data;
                render();
                return;
            }
            lotoState = data;
            render();
        }

        function buildSheetGrid(container, sheetArray, playerKey, isMine) {
            container.innerHTML = '';
            (sheetArray || []).forEach(num => {
                const cell = document.createElement('div');
                cell.className = 'loto-cell';
                cell.textContent = num;

                const status = (lotoState.cell_status || {})[num];
                if (status === 'green1' && playerKey === 'player1') cell.classList.add('marked');
                if (status === 'green2' && playerKey === 'player2') cell.classList.add('marked');
                if (status === 'gray') cell.classList.add('gray');

                const interactive = isMine && lotoState.status === 'playing' && !lotoLifecyclePaused() && !!lotoState.current_call &&
                    !status && !hasAnsweredThisRound(playerKey);

                if (!interactive) {
                    cell.classList.add('disabled');
                } else {
                    cell.addEventListener('click', () => submitAnswer(playerKey, num, cell));
                }
                container.appendChild(cell);
            });
        }

        // ---------------- ĐỒNG HỒ ĐẾM NGƯỢC ----------------
        function stopCountdown() {
            if (countdownInterval) { clearInterval(countdownInterval); countdownInterval = null; }
        }
        function startOrSyncCountdown(cc) {
            stopCountdown();
            timeoutFired = false;
            if (lotoLifecyclePaused()) {
                timerDisplayEl.textContent = '⏸';
                timerDisplayEl.classList.remove('warning', 'danger');
                return;
            }
            function tick() {
                if (lotoLifecyclePaused()) {
                    timerDisplayEl.textContent = '⏸';
                    timerDisplayEl.classList.remove('warning', 'danger');
                    stopCountdown();
                    return;
                }
                const remaining = cc.duration_seconds - (Date.now() / 1000 - cc.started_at);
                if (remaining <= 0) {
                    timerDisplayEl.textContent = '0';
                    timerDisplayEl.classList.add('danger');
                    if (!timeoutFired && !lotoLifecyclePaused()) {
                        timeoutFired = true;
                        sb.rpc('loto_resolve_timeout').then(({ data, error }) => {
                            if (!error && data) { lotoState = data; render(); }
                        });
                    }
                    stopCountdown();
                    return;
                }
                const r = Math.ceil(remaining);
                timerDisplayEl.textContent = r;
                timerDisplayEl.classList.toggle('warning', r <= 7 && r > 3);
                timerDisplayEl.classList.toggle('danger', r <= 3);
            }
            tick();
            countdownInterval = setInterval(tick, 200);
        }

        function renderCurrentCall() {
            const cc = lotoState.current_call;
            if (!cc) {
                const calledCount = (lotoState.called_numbers || []).length;
                currentResultEl.textContent = calledCount
                    ? 'Đang chờ trọng tài gọi số tiếp theo... (' + calledCount + '/25 đã gọi)'
                    : 'Đang chờ trọng tài gọi số đầu tiên...';
                timerDisplayEl.textContent = '--';
                timerDisplayEl.classList.remove('warning', 'danger');
                stopCountdown();
                return;
            }
            currentResultEl.innerHTML = 'Đáp án: <strong>' + escapeHtml(cc.word) + '</strong>' +
                (lotoLifecyclePaused() ? ' · ⏸ đang tạm dừng' : '');
            startOrSyncCountdown(cc);
        }

        // ---------------- VẼ GIAO DIỆN ----------------
        function updatePickCard(cardEl, statusEl, pickBtn, unpickBtn, ownerId, ownerEmail, isMine) {
            if (ownerId) {
                cardEl.classList.add('taken');
                cardEl.classList.toggle('mine', isMine);
                statusEl.textContent = isMine ? 'Đây là bạn ✅' : ('Đã chọn: ' + ownerEmail);
                pickBtn.style.display = 'none';
                unpickBtn.style.display = (isMine && lotoState.status !== 'playing') ? 'inline-block' : 'none';
            } else {
                cardEl.classList.remove('taken', 'mine');
                statusEl.textContent = lotoState.status === 'lobby' ? 'Trống — máy sẽ thay thế nếu cần' : 'Chưa có ai chọn';
                pickBtn.style.display = (lotoState.status !== 'playing') ? 'inline-block' : 'none';
                pickBtn.disabled = false;
                unpickBtn.style.display = 'none';
            }
        }

        function isLotoBotId(id) {
            return id === LOTO_BOT_ADMIN_ID || id === LOTO_BOT_P1_ID || id === LOTO_BOT_P2_ID;
        }

        function lotoPlayerLabel(playerKey) {
            const isBot = playerKey === 'player1'
                ? lotoState && lotoState.player1_id === LOTO_BOT_P1_ID
                : lotoState && lotoState.player2_id === LOTO_BOT_P2_ID;
            if (isBot) return playerKey === 'player1' ? '🤖 Máy 1' : '🤖 Máy 2';
            return playerKey === 'player1' ? 'Người chơi 1' : 'Người chơi 2';
        }

        function badgeFor(playerKey, isMine) {
            let html = '';
            const playerId = playerKey === 'player1' ? lotoState.player1_id : lotoState.player2_id;
            if (isLotoBotId(playerId)) html += '<span class="loto-player-badge">🤖 Máy</span> ';
            if (isMine) html += '<span class="loto-player-badge badge-me">Bạn</span> ';
            if (lotoState.winner === playerKey) html += '<span class="loto-player-badge badge-win">Thắng</span>';
            else if (lotoState.winner && lotoState.winner !== playerKey && lotoState.winner !== 'admin_disqualified' && lotoState.winner !== 'draw') {
                html += '<span class="loto-player-badge badge-lose">Thua</span>';
            }
            return html;
        }

        function renderBoards(isP1, isP2) {
            badgeP1.innerHTML = badgeFor('player1', isP1);
            badgeP2.innerHTML = badgeFor('player2', isP2);
            blockP1.classList.toggle('my-sheet', isP1);
            blockP2.classList.toggle('my-sheet', isP2);
            blockP1.classList.toggle('winner', lotoState.winner === 'player1');
            blockP1.classList.toggle('loser', lotoState.winner === 'player2');
            blockP2.classList.toggle('winner', lotoState.winner === 'player2');
            blockP2.classList.toggle('loser', lotoState.winner === 'player1');

            buildSheetGrid(sheetP1, lotoState.sheet1, 'player1', isP1);
            buildSheetGrid(sheetP2, lotoState.sheet2, 'player2', isP2);
        }

        function renderLog() {
            let html = '<div style="font-weight:700;margin-bottom:4px;">📜 Lịch sử gọi số</div>';
            const calledEntries = (lotoState.called_numbers || []).map(num => {
                const st = (lotoState.cell_status || {})[num];
                let text, cls = '';
                if (st === 'green1') { text = 'Số ' + num + ' → 🟦 ' + lotoPlayerLabel('player1') + ' đúng & nhanh nhất'; cls = 'log-win'; }
                else if (st === 'green2') { text = 'Số ' + num + ' → 🟥 ' + lotoPlayerLabel('player2') + ' đúng & nhanh nhất'; cls = 'log-win'; }
                else if (st === 'gray') { text = 'Số ' + num + ' → không ai chọn đúng kịp lúc'; }
                else { text = 'Số ' + num + ' → đang chờ kết quả...'; }
                return '<div class="loto-log-entry ' + cls + '">' + escapeHtml(text) + '</div>';
            });
            html += calledEntries.length ? calledEntries.join('') : '<div class="loto-log-entry">Chưa có lượt gọi nào.</div>';

            if ((lotoState.warning_log || []).length) {
                html += '<div style="font-weight:700;margin:8px 0 4px;">⚠️ Cảnh báo trọng tài</div>';
                html += lotoState.warning_log.map(w => '<div class="loto-log-entry log-admin-err">' + escapeHtml(w) + '</div>').join('');
            }
            logEl.innerHTML = html;
            logEl.scrollTop = logEl.scrollHeight;
        }

        function lotoEndBaseMessage() {
            if (lotoState.winner === 'player1') return '🏆 ' + lotoPlayerLabel('player1') + ' chiến thắng! ' + (lotoState.win_reason || '');
            if (lotoState.winner === 'player2') return '🏆 ' + lotoPlayerLabel('player2') + ' chiến thắng! ' + (lotoState.win_reason || '');
            if (lotoState.winner === 'draw') return '🤝 Hòa! ' + (lotoState.win_reason || '');
            if (lotoState.winner === 'admin_disqualified') return '🚫 Trọng tài đã thua cuộc! ' + (lotoState.win_reason || '');
            return 'Ván chơi đã kết thúc.';
        }

        function renderEndScreen() {
            let msg = lotoEndBaseMessage();
            if (lotoAutoResetEndsAt > Date.now()) {
                const sec = Math.max(1, Math.ceil((lotoAutoResetEndsAt - Date.now()) / 1000));
                msg += ' · Tự động reset sau ' + sec + ' giây.';
            } else {
                msg += ' · Đang tự động reset...';
            }
            endMessageEl.textContent = msg;
        }

        function stopLotoAutoReset() {
            if (lotoAutoResetTimer) {
                clearTimeout(lotoAutoResetTimer);
                lotoAutoResetTimer = null;
            }
            if (lotoAutoResetTick) {
                clearInterval(lotoAutoResetTick);
                lotoAutoResetTick = null;
            }
            lotoAutoResetEndsAt = 0;
        }

        function isLotoAutoResetOwner(isAdmin, isP1, isP2) {
            if (!lotoState) return false;
            const adminIsHuman = !!(lotoState.admin_id && lotoState.admin_id !== LOTO_BOT_ADMIN_ID);
            if (adminIsHuman) return isAdmin;

            const p1IsHuman = !!(lotoState.player1_id && lotoState.player1_id !== LOTO_BOT_P1_ID);
            if (p1IsHuman) return isP1;

            const p2IsHuman = !!(lotoState.player2_id && lotoState.player2_id !== LOTO_BOT_P2_ID);
            return p2IsHuman && isP2;
        }

        function scheduleLotoAutoReset(isAdmin, isP1, isP2) {
            if (!lotoState || lotoState.status !== 'finished') {
                stopLotoAutoReset();
                return;
            }
            if (!isLotoAutoResetOwner(isAdmin, isP1, isP2)) return;
            if (lotoAutoResetTimer) return;

            lotoAutoResetEndsAt = Date.now() + 5000;
            renderEndScreen();

            lotoAutoResetTick = setInterval(() => {
                if (!lotoState || lotoState.status !== 'finished') {
                    stopLotoAutoReset();
                    return;
                }
                renderEndScreen();
            }, 250);

            lotoAutoResetTimer = setTimeout(async () => {
                lotoAutoResetTimer = null;
                if (lotoAutoResetTick) {
                    clearInterval(lotoAutoResetTick);
                    lotoAutoResetTick = null;
                }
                if (!lotoState || lotoState.status !== 'finished') {
                    lotoAutoResetEndsAt = 0;
                    return;
                }

                const { data, error } = await sb.rpc('loto_reset_full', { p_user_id: currentUserId });
                lotoAutoResetEndsAt = 0;
                if (!error && data) {
                    lotoState = data;
                    render();
                } else if (error) {
                    console.warn('[Loto] Auto reset failed:', error.message || error);
                }
            }, 5000);
        }

        function stopLotoBotTimers() {
            if (lotoBotAdminTimer) {
                clearTimeout(lotoBotAdminTimer);
                lotoBotAdminTimer = null;
            }
            if (lotoBotPlayerTimer) {
                clearTimeout(lotoBotPlayerTimer);
                lotoBotPlayerTimer = null;
            }
            lotoBotPlayerCallKey = '';
        }

        function scheduleLotoBots(isAdmin, isP1, isP2) {
            if (!lotoState || lotoState.status !== 'playing' || lotoLifecyclePaused()) {
                stopLotoBotTimers();
                return;
            }

            const humanParticipant = isAdmin || isP1 || isP2;
            if (!humanParticipant) return;

            const adminIsBot = lotoState.admin_id === LOTO_BOT_ADMIN_ID;
            const cc = lotoState.current_call;

            if (adminIsBot && !cc && lotoState.pending_number == null && !lotoBotAdminTimer) {
                lotoBotAdminTimer = setTimeout(async () => {
                    lotoBotAdminTimer = null;
                    const { data, error } = await sb.rpc('loto_bot_call_next', { p_user_id: currentUserId });
                    if (!error && data) {
                        lotoState = data;
                        render();
                    } else if (error) {
                        console.warn('[Loto bot] Không thể gọi số:', error.message || error);
                    }
                }, 1100);
            } else if ((!adminIsBot || cc || lotoState.pending_number != null) && lotoBotAdminTimer) {
                clearTimeout(lotoBotAdminTimer);
                lotoBotAdminTimer = null;
            }

            if (!cc) {
                if (lotoBotPlayerTimer) {
                    clearTimeout(lotoBotPlayerTimer);
                    lotoBotPlayerTimer = null;
                }
                lotoBotPlayerCallKey = '';
                return;
            }

            let botPlayer = null;
            let answer = null;
            let due = null;
            if (lotoState.player1_id === LOTO_BOT_P1_ID) {
                botPlayer = 'player1';
                answer = cc.p1_answer;
                due = Number(cc.bot1_due || 0);
            } else if (lotoState.player2_id === LOTO_BOT_P2_ID) {
                botPlayer = 'player2';
                answer = cc.p2_answer;
                due = Number(cc.bot2_due || 0);
            }

            if (!botPlayer || answer != null) {
                if (lotoBotPlayerTimer) {
                    clearTimeout(lotoBotPlayerTimer);
                    lotoBotPlayerTimer = null;
                }
                lotoBotPlayerCallKey = '';
                return;
            }

            const callKey = String(cc.started_at || '') + ':' + String(cc.number || '') + ':' + botPlayer;
            if (lotoBotPlayerCallKey === callKey) return;

            if (lotoBotPlayerTimer) clearTimeout(lotoBotPlayerTimer);
            lotoBotPlayerCallKey = callKey;

            const fallbackDue = Number(cc.started_at || (Date.now()/1000)) + 4;
            const fireAt = Number.isFinite(due) && due > 0 ? due : fallbackDue;
            const waitMs = Math.max(120, Math.ceil((fireAt - Date.now()/1000) * 1000) + 80);

            lotoBotPlayerTimer = setTimeout(async () => {
                lotoBotPlayerTimer = null;
                const { data, error } = await sb.rpc('loto_bot_answer', {
                    p_player: botPlayer,
                    p_user_id: currentUserId
                });
                if (!error && data) {
                    lotoState = data;
                    render();
                } else if (error) {
                    console.warn('[Loto bot] Không thể trả lời:', error.message || error);
                }
            }, waitMs);
        }

        function render() {
            if (!lotoState) return;
            publishLotoState(lotoState);
            // Đang chơi: bàn chơi chiếm cả màn hình để vừa mọi cỡ máy mà không phải cuộn.
            lotoPanel.classList.toggle('is-loto-playing', lotoState.status === 'playing' || lotoState.status === 'finished');
            lotoBackBtn.textContent = lotoState.status === 'playing' ? '🚪 Thoát' : '← Quay lại';
            const isAdmin = lotoState.admin_id === currentUserId;
            const isP1 = lotoState.player1_id === currentUserId;
            const isP2 = lotoState.player2_id === currentUserId;

            // Chỉ hiện phần trước dấu @ để không lộ địa chỉ email đầy đủ của người chơi khác.
            const shortName = (email) => email ? String(email).split('@')[0] : 'chưa có';
            rosterLine.textContent =
                '🎙️ Trọng tài: ' + shortName(lotoState.admin_email) +
                '   |   🟦 Người chơi 1: ' + shortName(lotoState.player1_email) +
                '   |   🟥 Người chơi 2: ' + shortName(lotoState.player2_email);

            updatePickCard(pickCardP1, pickStatusP1, pickBtnP1, unpickBtnP1, lotoState.player1_id, lotoState.player1_email, isP1);
            updatePickCard(pickCardP2, pickStatusP2, pickBtnP2, unpickBtnP2, lotoState.player2_id, lotoState.player2_email, isP2);

            const myRoleCount = Number(isAdmin) + Number(isP1) + Number(isP2);
            const hasMyRole = myRoleCount > 0;

            // One account = one role. Other empty player slots stay visible but disabled
            // until the user releases the role they currently own.
            if (lotoState.status === 'lobby' && hasMyRole) {
                if (!isP1 && !lotoState.player1_id) {
                    pickBtnP1.disabled = true;
                    pickBtnP1.title = 'Bạn đã chọn một vị trí khác';
                    pickStatusP1.textContent = 'Trống — bạn đã chọn vị trí khác';
                }
                if (!isP2 && !lotoState.player2_id) {
                    pickBtnP2.disabled = true;
                    pickBtnP2.title = 'Bạn đã chọn một vị trí khác';
                    pickStatusP2.textContent = 'Trống — bạn đã chọn vị trí khác';
                }
            } else {
                pickBtnP1.title = '';
                pickBtnP2.title = '';
            }

            if (lotoState.admin_id && lotoState.admin_id !== currentUserId) {
                adminToggleInput.checked = false;
                adminToggleInput.disabled = true;
                adminStatus.textContent = 'Trọng tài: ' + lotoState.admin_email;
            } else if (lotoState.admin_id === currentUserId) {
                adminToggleInput.checked = true;
                adminToggleInput.disabled = (lotoState.status === 'playing');
                adminStatus.textContent = 'Bạn là trọng tài ✅';
            } else {
                adminToggleInput.checked = false;
                adminToggleInput.disabled = (lotoState.status === 'playing') || isP1 || isP2;
                if (lotoState.status === 'lobby' && (isP1 || isP2)) {
                    adminStatus.textContent = 'Trống — bạn đã chọn vị trí người chơi';
                } else {
                    adminStatus.textContent = lotoState.status === 'lobby'
                        ? 'Trống — máy sẽ làm trọng tài nếu cần'
                        : 'Chưa có ai làm trọng tài';
                }
            }

            const humanP1 = !!(lotoState.player1_id && lotoState.player1_id !== LOTO_BOT_P1_ID);
            const humanP2 = !!(lotoState.player2_id && lotoState.player2_id !== LOTO_BOT_P2_ID);
            const hasHumanPlayer = humanP1 || humanP2;
            const canStart = isAdmin || isP1 || isP2;
            const validSingleRole = myRoleCount <= 1;
            startBox.style.display = (lotoState.status === 'lobby' && canStart && hasHumanPlayer && validSingleRole) ? 'flex' : 'none';

            if (lotoState.status === 'lobby' && myRoleCount > 1) {
                rosterLine.textContent += '   |   ⚠️ Tài khoản của bạn đang giữ nhiều vị trí từ dữ liệu cũ — hãy hủy bớt, chỉ giữ 1 vị trí.';
            }

            setupScreen.style.display = (lotoState.status === 'lobby') ? 'flex' : 'none';
            tableScreen.style.display = (lotoState.status === 'playing' || lotoState.status === 'finished') ? 'flex' : 'none';
            endScreen.style.display = (lotoState.status === 'finished') ? 'flex' : 'none';
            resetBtn.style.display = (isAdmin || isP1 || isP2) ? 'block' : 'none';

            restartBtn.style.display = lotoState.status === 'finished' ? 'none' : '';
            if (lotoState.status === 'finished') {
                scheduleLotoAutoReset(isAdmin, isP1, isP2);
                renderEndScreen();
            } else {
                stopLotoAutoReset();
            }

            if (lotoState.status === 'playing' || lotoState.status === 'finished') {
                adminZone.style.display = (isAdmin && lotoState.status === 'playing') ? 'flex' : 'none';
                if (isAdmin) {
                    strikeDisplay.textContent = 'Nhắc nhở: ' + lotoState.warning_count + '/3';
                    strikeDisplay.classList.toggle('danger', lotoState.warning_count >= 2);
                    timerCustom.value = lotoState.timer_seconds;
                    const callActive = !!lotoState.current_call;
                    const hasPending = lotoState.pending_number !== null && lotoState.pending_number !== undefined;

                    randomRow.style.display = (!callActive && !hasPending) ? 'flex' : 'none';
                    randomBtn.disabled = callActive || hasPending || lotoLifecyclePaused();

                    answerRow.style.display = (!callActive && hasPending && !lotoLifecyclePaused()) ? 'flex' : 'none';
                    if (hasPending) {
                        pendingNumberEl.textContent = '🎯 Số vừa random: ' + lotoState.pending_number;
                    }

                    answerInput.disabled = callActive || lotoLifecyclePaused();
                    callSubmitBtn.disabled = callActive || lotoLifecyclePaused();
                }
                renderCurrentCall();
                renderBoards(isP1, isP2);
                renderLog();
                scheduleLotoBots(isAdmin, isP1, isP2);
            } else {
                stopCountdown();
                stopLotoBotTimers();
            }

            restartBtn.disabled = !(isAdmin || isP1 || isP2);
        }

    })();
    // ===== KẾT THÚC TRÒ CHƠI LÔ TÔ =====

    // =====================================================================
    // ===== LỒNG TIẾNG (tab Giải trí) =====
    // Bảng Supabase "dubbing_content" (1 dòng, id = 1) lưu link YouTube +
    // kịch bản thoại kèm mốc thời gian. Xem file SQL "dubbing_content_setup.sql".
    // Chỉ tài khoản trong TEACHER_EMAILS (lddbaiu@gmail.com) mới được sửa
    // link video / kịch bản — quyền này được chặn ở CẢ giao diện lẫn RLS.
    // =====================================================================
    (function initDubbingFeature() {
        const dubFolderCard = document.getElementById('dub-folder-card');
        if (!dubFolderCard) return;

        const entertainmentGrid = document.getElementById('entertainment-folder-grid');
        const dubPanel      = document.getElementById('dub-panel');
        const dubBackBtn     = document.getElementById('dub-back-btn');

        const dubStoryListView  = document.getElementById('dub-story-list-view');
        const dubStoryAdminBar  = document.getElementById('dub-story-admin-bar');
        const dubAddStoryBtn    = document.getElementById('dub-add-story-btn');
        const dubStoryGrid      = document.getElementById('dub-story-grid');
        const dubDetailView     = document.getElementById('dub-detail-view');
        const dubDetailBackBtn  = document.getElementById('dub-detail-back-btn');
        const dubDetailTitleEl  = document.getElementById('dub-detail-title');
        const dubDeleteStoryBtn = document.getElementById('dub-delete-story-btn');

        const adminBar        = document.getElementById('dub-admin-bar');
        const videoInput      = document.getElementById('dub-admin-video-input');
        const videoSaveBtn    = document.getElementById('dub-admin-video-save-btn');
        const adminYtStatus   = document.getElementById('dub-admin-yt-status');
        const adminRowsEl     = document.getElementById('dub-admin-rows');
        const addRowBtn       = document.getElementById('dub-admin-add-row-btn');
        const scriptStatusEl  = document.getElementById('dub-admin-script-status');
        const importInput     = document.getElementById('dub-admin-import-input');
        const importBtn       = document.getElementById('dub-admin-import-btn');
        const importStatus    = document.getElementById('dub-admin-import-status');

        const videoWrapEl   = document.querySelector('#dub-panel .dub-video-wrapper');
        const emptyMsg       = document.getElementById('dub-empty-msg');
        const startScreen    = document.getElementById('dub-start-screen');
        const startBtn        = document.getElementById('dub-start-btn');
        const resumeInfoEl    = document.getElementById('dub-resume-info');
        const resumeCountEl   = document.getElementById('dub-resume-count');
        const resumeRestartBtn = document.getElementById('dub-resume-restart-btn');

        const sessionEl      = document.getElementById('dub-session');
        const tallyDot        = document.getElementById('dub-tally-dot');
        const tallyText       = document.getElementById('dub-tally-text');
        const progressFill    = document.getElementById('dub-progress-fill');
        const dubIdxEl        = document.getElementById('dub-idx');
        const dubCurrentTextEl = document.getElementById('dub-current-text');
        const dubCurrentTranslationEl = document.getElementById('dub-current-translation');
        const phaseLabel      = document.getElementById('dub-phase-label');
        const phaseFill       = document.getElementById('dub-phase-fill');
        const phaseCountdown  = document.getElementById('dub-phase-countdown');
        const replayBtn       = document.getElementById('dub-replay-btn');
        const recordBtn       = document.getElementById('dub-record-btn');
        const recordLabel     = document.getElementById('dub-record-label');
        const reviewBox       = document.getElementById('dub-review-box');
        const reviewAudio     = document.getElementById('dub-review-audio');
        const retryBtn        = document.getElementById('dub-retry-btn');
        const confirmBtn      = document.getElementById('dub-confirm-btn');
        const recList         = document.getElementById('dub-rec-list');

        const finishScreen   = document.getElementById('dub-finish-screen');
        const finishCount     = document.getElementById('dub-finish-count');
        const previewOfferEl  = document.getElementById('dub-preview-offer');
        const previewYesBtn   = document.getElementById('dub-preview-yes-btn');
        const previewSkipBtn  = document.getElementById('dub-preview-skip-btn');
        const previewPlayingEl = document.getElementById('dub-preview-playing');
        const previewStopBtn  = document.getElementById('dub-preview-stop-btn');
        const finishChoiceEl  = document.getElementById('dub-finish-choice');
        const choiceSaveBtn   = document.getElementById('dub-choice-save-btn');
        const choiceDiscardBtn = document.getElementById('dub-choice-discard-btn');
        const saveOptionsEl  = document.getElementById('dub-save-options');
        const exportAudioBtn  = document.getElementById('dub-export-audio-btn');
        const exportVideoBtn  = document.getElementById('dub-export-video-btn');
        const exportStatus    = document.getElementById('dub-export-status');


        let dubVideoUrl = '';
        let dubContentId = 1; // id của dòng "dubbing_content" đang mở — dùng làm 1 phần khoá lưu tiến trình dở dang
        let DUB_STORIES = []; // danh sách tất cả câu chuyện lồng tiếng (mỗi câu chuyện = 1 dòng dubbing_content)
        let dubScript = []; // [{ time: seconds, text: '...' }, ...]
        let dubPlayer = null;
        let dubVideoElReady = false;
        let dubResumeFromIndex = 0; // số câu đã có bản ghi dở dang từ lần trước (0 = không có gì để tiếp tục)
        let dubResumeBlobs = []; // các blob đã lưu tương ứng, tải sẵn khi mở panel để bấm "Bắt đầu" là dùng ngay

        let dubIndex = 0;
        let dubStage = 'idle'; // 'idle' | 'preview' | 'recording'
        let dubRecordings = [];
        let dubMediaStream = null;
        let dubMediaRecorder = null;
        let dubRecordedChunks = [];
        let dubRecordedMime = ''; // [FIX iPhone] định dạng thật mà mediaRecorder đã ghi
        let dubSessionToken = 0; // tăng lên mỗi lần bắt đầu/kết thúc phiên để huỷ các bước đang hẹn giờ dở dang
        let dubPhaseTimer = null;      // setTimeout kết thúc phase hiện tại (preview hoặc recording)
        let dubPhaseTickTimer = null;  // setInterval cập nhật đồng hồ đếm ngược trên giao diện
        let dubReplayRequested = false;
        let dubPreviewCtx = null;
        let dubPreviewTimer = null;
        let adminSaveTimer = null;

        function escapeHtmlDub(str) {
            return String(str == null ? '' : str).replace(/[&<>"']/g, ch => ({
                '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
            }[ch]));
        }

        function parseTimeInput(str) {
            str = String(str || '').trim();
            if (str.includes(':')) {
                const parts = str.split(':').map(Number);
                if (parts.some(isNaN)) return 0;
                if (parts.length === 2) return parts[0] * 60 + parts[1];
                if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
            }
            const n = parseFloat(str);
            return isNaN(n) ? 0 : n;
        }
        function formatTimeShort(t) {
            // Làm tròn về giây nguyên TRƯỚC khi tách phút/giây, tránh trường hợp
            // 119.6s bị hiển thị sai thành "01:60" thay vì "02:00".
            t = Math.max(0, Math.round(Number(t) || 0));
            const m = Math.floor(t / 60);
            const s = t % 60;
            return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
        }

        // ---------------- SUPABASE: TẢI / LƯU NỘI DUNG ----------------
        // ---------------- DANH SÁCH CÂU CHUYỆN (nhiều dòng "dubbing_content") ----------------
        async function loadDubStoriesFromDB() {
            const { data, error } = await sb.from('dubbing_content').select('*').order('id', { ascending: true });
            if (error) throw error;
            DUB_STORIES = data || [];
        }

        // Tạo 1 câu chuyện mới (rỗng, sẵn sàng để giảng viên nhập link video + kịch bản)
        async function createDubStoryDB() {
            const payload = { title: 'Câu chuyện mới (bấm vào tiêu đề để đổi tên)', video_url: '', script: [], created_by: currentEmail };
            const { data, error } = await sb.from('dubbing_content').insert(payload).select().single();
            if (error) throw error;
            return data;
        }

        async function deleteDubStoryDB(id) {
            const { error } = await sb.from('dubbing_content').delete().eq('id', id);
            if (error) throw error;
        }

        async function saveDubbingContent() {
            dubScript.sort((a, b) => a.time - b.time);
            try {
                const { error } = await sb.from('dubbing_content').update({
                    video_url: dubVideoUrl,
                    script: dubScript,
                    updated_at: new Date().toISOString(),
                    updated_by: currentEmail
                }).eq('id', dubContentId);
                if (error) throw error;
                return true;
            } catch (err) {
                console.error('Lỗi khi lưu nội dung lồng tiếng:', err.message);
                return false;
            }
        }

        function scheduleAdminSave() {
            scriptStatusEl.textContent = 'Đang gõ...';
            clearTimeout(adminSaveTimer);
            adminSaveTimer = setTimeout(async () => {
                scriptStatusEl.textContent = 'Đang lưu...';
                const ok = await saveDubbingContent();
                scriptStatusEl.textContent = ok ? '💾 Đã lưu kịch bản.' : '❌ Lưu thất bại, thử lại.';
            }, 800);
        }

        // ---------------- KHUNG QUẢN TRỊ (GIẢNG VIÊN) ----------------
        function renderAdminRows() {
            adminRowsEl.innerHTML = '';
            dubScript.forEach((row, i) => {
                const div = document.createElement('div');
                div.className = 'dub-admin-row';
                div.dataset.i = i;
                div.innerHTML =
                    '<div class="dub-admin-row-main">' +
                        '<input type="text" class="dub-admin-row-time" data-field="time" value="' + formatTimeShort(row.time) + '">' +
                        '<input type="text" class="dub-admin-row-text" data-field="text" placeholder="Câu thoại..." value="' + escapeHtmlDub(row.text) + '">' +
                        '<button type="button" class="dub-admin-row-getcur" title="Lấy giờ hiện tại từ video">⏱</button>' +
                        '<button type="button" class="dub-admin-row-del" title="Xoá dòng">🗑</button>' +
                    '</div>' +
                    '<input type="text" class="dub-admin-row-translation" data-field="translation" placeholder="Bản dịch tiếng Việt của câu này..." value="' + escapeHtmlDub(row.translation || '') + '">';
                adminRowsEl.appendChild(div);
            });
        }

        adminRowsEl.addEventListener('input', (e) => {
            const rowDiv = e.target.closest('.dub-admin-row');
            if (!rowDiv) return;
            const i = Number(rowDiv.dataset.i);
            const field = e.target.dataset.field;
            if (field === 'time') dubScript[i].time = parseTimeInput(e.target.value);
            else if (field === 'text') dubScript[i].text = e.target.value;
            else if (field === 'translation') dubScript[i].translation = e.target.value;
            scheduleAdminSave();
        });

        adminRowsEl.addEventListener('click', (e) => {
            const rowDiv = e.target.closest('.dub-admin-row');
            if (!rowDiv) return;
            const i = Number(rowDiv.dataset.i);
            if (e.target.classList.contains('dub-admin-row-del')) {
                dubScript.splice(i, 1);
                renderAdminRows();
                scheduleAdminSave();
            } else if (e.target.classList.contains('dub-admin-row-getcur')) {
                if (dubPlayer && typeof dubPlayer.getCurrentTime === 'function') {
                    dubScript[i].time = dubPlayer.getCurrentTime();
                    renderAdminRows();
                    scheduleAdminSave();
                }
            }
        });

        addRowBtn.addEventListener('click', () => {
            const lastTime = dubScript.length ? dubScript[dubScript.length - 1].time + 3 : 0;
            dubScript.push({ time: lastTime, text: '', translation: '' });
            renderAdminRows();
            scheduleAdminSave();
        });

        // Phân tích transcript dạng "HH:MM:SS.mmm Câu thoại" (mỗi dòng 1 mốc thời gian),
        // đúng định dạng tactiq.io / nhiều công cụ xuất phụ đề khác xuất ra.
        // Dòng bắt đầu bằng "#" (dòng chú thích tiêu đề của tactiq) bị bỏ qua.
        // Dòng không có mốc thời gian sẽ được nối vào câu thoại của dòng ngay trước đó.
        function parseTranscriptText(raw) {
            const lines = String(raw || '').split(/\r?\n/);
            const timeLineRe = /^(\d{1,2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?\s+(.+)$/;
            const entries = [];
            let current = null;
            for (const rawLine of lines) {
                const line = rawLine.trim();
                if (!line || line.startsWith('#')) continue;
                const m = line.match(timeLineRe);
                if (m) {
                    const h = Number(m[1]), mi = Number(m[2]), s = Number(m[3]), ms = Number(m[4] || 0);
                    const time = h * 3600 + mi * 60 + s + ms / 1000;
                    current = { time: time, text: m[5].trim(), translation: '' };
                    entries.push(current);
                } else if (current) {
                    current.text = (current.text + ' ' + line).trim();
                }
            }
            return entries;
        }

        importBtn.addEventListener('click', async () => {
            const entries = parseTranscriptText(importInput.value);
            if (entries.length === 0) {
                importStatus.textContent = '❌ Không tìm thấy dòng nào có mốc thời gian hợp lệ (dạng 00:00:04.656 ...).';
                return;
            }
            if (dubScript.length > 0) {
                const proceed = confirm('Thao tác này sẽ THAY THẾ toàn bộ ' + dubScript.length + ' dòng thoại hiện có bằng ' + entries.length + ' dòng vừa nhập. Tiếp tục?');
                if (!proceed) return;
            }
            dubScript = entries;
            renderAdminRows();
            importStatus.textContent = 'Đang lưu...';
            const ok = await saveDubbingContent();
            importStatus.textContent = ok ? ('💾 Đã nhập và lưu ' + entries.length + ' dòng thoại. Bạn có thể xoá/sửa lại từng dòng bên dưới.') : '❌ Lưu thất bại, thử lại.';
            if (ok) importInput.value = '';
        });

        videoSaveBtn.addEventListener('click', async () => {
            const url = videoInput.value.trim();
            if (!url) { adminYtStatus.textContent = '❌ Hãy dán link video trước.'; return; }
            videoSaveBtn.disabled = true;
            adminYtStatus.textContent = 'Đang lưu...';
            try {
                dubVideoUrl = url;
                const ok = await saveDubbingContent();
                if (!ok) { adminYtStatus.textContent = '❌ Lưu thất bại, thử lại.'; return; }

                adminYtStatus.textContent = 'Đang tải video xem thử...';
                videoWrapEl.style.display = 'block';
                emptyMsg.style.display = 'none';
                await ensurePlayer(dubVideoUrl);
                startScreen.style.display = dubScript.length ? 'block' : 'none';
                adminYtStatus.textContent = '💾 Đã lưu link video.';
            } catch (err) {
                adminYtStatus.textContent = '❌ Không tải được video từ link này: ' + err.message;
            } finally {
                videoSaveBtn.disabled = false;
            }
        });

        // ---------------- TRÌNH PHÁT VIDEO (thẻ <video> gốc, không còn qua YouTube) ----------------
        function getDubVideoAdapter() {
            if (dubPlayer) return dubPlayer;
            const videoEl = document.getElementById('dub-player');
            dubPlayer = {
                el: videoEl,
                seekTo(t) { try { videoEl.currentTime = t; } catch (e) { /* bỏ qua */ } },
                playVideo() { videoEl.play().catch(() => { /* bỏ qua lỗi autoplay */ }); },
                pauseVideo() { videoEl.pause(); },
                getCurrentTime() { return videoEl.currentTime || 0; },
                getDuration() { return videoEl.duration || 0; },
                mute() { videoEl.muted = true; },
                unMute() { videoEl.muted = false; }
            };
            return dubPlayer;
        }

        async function ensurePlayer(url) {
            const adapter = getDubVideoAdapter();
            return new Promise((resolve) => {
                function onReady() {
                    adapter.el.removeEventListener('loadedmetadata', onReady);
                    resolve();
                }
                adapter.el.addEventListener('loadedmetadata', onReady, { once: true });
                adapter.el.src = url;
                adapter.el.load();
            });
        }

        // ---------------- MỞ / ĐÓNG PANEL ----------------
        let currentDubStory = null;

        async function renderDubStoryGrid() {
            dubStoryAdminBar.style.display = isTeacher ? 'flex' : 'none';
            dubStoryGrid.innerHTML = '<p class="grammar-loading-msg">Đang tải danh sách câu chuyện...</p>';
            try {
                await loadDubStoriesFromDB();
            } catch (err) {
                dubStoryGrid.innerHTML = '<p class="grammar-empty-msg">Lỗi tải danh sách: ' + escapeHtmlDub(err.message) + '</p>';
                return;
            }
            dubStoryGrid.innerHTML = '';
            if (DUB_STORIES.length === 0) {
                dubStoryGrid.innerHTML = '<p class="grammar-empty-msg">' +
                    (isTeacher ? 'Chưa có câu chuyện nào — bấm "Thêm câu chuyện mới" để bắt đầu.' : 'Giảng viên chưa thêm câu chuyện lồng tiếng nào.') +
                    '</p>';
                return;
            }
            DUB_STORIES.forEach(story => {
                const card = document.createElement('div');
                card.className = 'folder-card dub-story-card';
                card.dataset.storyId = story.id;
                card.innerHTML = '📖 ' + escapeHtmlDub(story.title || 'Câu chuyện chưa đặt tên') +
                    (isTeacher ? '<button type="button" class="grammar-card-delete-btn" data-story-id="' + story.id + '" title="Xoá câu chuyện này">🗑️</button>' : '');
                card.addEventListener('click', (e) => {
                    if (e.target.closest('.grammar-card-delete-btn')) return; // nút xoá xử lý riêng
                    openDubStory(story);
                });
                dubStoryGrid.appendChild(card);
            });
        }

        // Quay lại danh sách câu chuyện (từ màn hình chi tiết 1 câu chuyện)
        function showDubStoryList() {
            teardownDubSession();
            dubDetailView.classList.remove('dub-detail-open');
            dubStoryListView.style.display = 'block';
            currentDubStory = null;
            renderDubStoryGrid();
        }

        // Mở 1 câu chuyện cụ thể → hiển thị màn hình chi tiết, đổ dữ liệu của đúng câu chuyện đó
        async function openDubStory(story) {
            currentDubStory = story;
            dubContentId = story.id;
            dubVideoUrl = story.video_url || '';
            dubScript = Array.isArray(story.script)
                ? story.script.map(r => ({ time: Number(r.time) || 0, text: String(r.text || ''), translation: String(r.translation || '') }))
                : [];
            dubScript.sort((a, b) => a.time - b.time);

            dubStoryListView.style.display = 'none';
            dubDetailView.classList.add('dub-detail-open');
            dubDetailTitleEl.textContent = story.title || 'Câu chuyện chưa đặt tên';
            dubDetailTitleEl.contentEditable = isTeacher ? 'true' : 'false';
            dubDetailTitleEl.classList.toggle('grammar-editable', isTeacher);
            dubDeleteStoryBtn.style.display = isTeacher ? 'inline-block' : 'none';

            emptyMsg.style.display = 'none';
            startScreen.style.display = 'none';
            sessionEl.style.display = 'none';
            finishScreen.style.display = 'none';
            saveOptionsEl.style.display = 'none';
            videoWrapEl.style.display = 'none';

            if (window.vocabTap && window.vocabTap.ensureLoaded) {
                try { await window.vocabTap.ensureLoaded(); } catch (e) { console.error('Lỗi khi tải từ vựng cá nhân:', e.message); }
            }

            if (isTeacher) {
                adminBar.style.display = 'block';
                adminYtStatus.textContent = dubVideoUrl ? '📹 Đang dùng 1 video đã tải lên.' : 'Chưa có video nào.';
                renderAdminRows();
            } else {
                adminBar.style.display = 'none';
            }

            const hasContent = !!dubVideoUrl && dubScript.length > 0;

            if (dubVideoUrl) {
                videoWrapEl.style.display = 'block';
                await ensurePlayer(dubVideoUrl);
            }

            if (hasContent) {
                startScreen.style.display = 'block';
                dubResumeBlobs = await loadSavedDubProgress();
                dubResumeFromIndex = dubResumeBlobs.length;
                if (dubResumeFromIndex > 0) {
                    resumeCountEl.textContent = String(dubResumeFromIndex);
                    resumeInfoEl.style.display = 'block';
                    startBtn.textContent = '▶️ Tiếp tục lồng tiếng (từ câu ' + (dubResumeFromIndex + 1) + ')';
                } else {
                    resumeInfoEl.style.display = 'none';
                    startBtn.textContent = '🎬 Bắt đầu lồng tiếng';
                }
            } else {
                emptyMsg.style.display = 'block';
            }
        }

        function cancelPhaseTimers() {
            if (dubPhaseTimer) { clearTimeout(dubPhaseTimer); dubPhaseTimer = null; }
            if (dubPhaseTickTimer) { clearInterval(dubPhaseTickTimer); dubPhaseTickTimer = null; }
        }

        function teardownDubSession() {
            dubSessionToken++; // huỷ mọi phase (nghe/ghi) đang hẹn giờ dở dang của phiên cũ
            cancelPhaseTimers();
            if (dubPreviewTimer) { clearTimeout(dubPreviewTimer); dubPreviewTimer = null; }
            if (dubPreviewCtx) { try { dubPreviewCtx.close(); } catch (e) { /* bỏ qua */ } dubPreviewCtx = null; }
            if (dubMediaRecorder && dubMediaRecorder.state === 'recording') {
                try { dubMediaRecorder.stop(); } catch (e) { /* bỏ qua */ }
            }
            if (dubMediaStream) { dubMediaStream.getTracks().forEach(t => t.stop()); dubMediaStream = null; }
            if (dubPlayer && typeof dubPlayer.pauseVideo === 'function') {
                try { dubPlayer.pauseVideo(); dubPlayer.unMute(); } catch (e) { /* bỏ qua */ }
            }
            dubStage = 'idle';
        }

        function showPanel() {
            entertainmentGrid.style.display = 'none';
            dubPanel.classList.add('dub-panel-open');
            dubDetailView.classList.remove('dub-detail-open');
            dubStoryListView.style.display = 'block';
            renderDubStoryGrid();
        }
        function hidePanel() {
            dubPanel.classList.remove('dub-panel-open');
            entertainmentGrid.style.display = '';
            teardownDubSession();
        }
        dubFolderCard.addEventListener('click', showPanel);
        dubBackBtn.addEventListener('click', hidePanel);
        logoutBtn.addEventListener('click', hidePanel);

        dubDetailBackBtn.addEventListener('click', showDubStoryList);

        // Thêm câu chuyện mới — tạo 1 dòng rỗng trên Supabase rồi mở luôn để giảng viên nhập liệu
        dubAddStoryBtn.addEventListener('click', async () => {
            if (!isTeacher) return;
            dubAddStoryBtn.disabled = true;
            const oldLabel = dubAddStoryBtn.textContent;
            dubAddStoryBtn.textContent = 'Đang tạo...';
            try {
                const newStory = await createDubStoryDB();
                DUB_STORIES.push(newStory);
                openDubStory(newStory);
            } catch (err) {
                alert('Tạo câu chuyện mới thất bại: ' + err.message);
            } finally {
                dubAddStoryBtn.disabled = false;
                dubAddStoryBtn.textContent = oldLabel;
            }
        });

        // Xoá câu chuyện ngay trên thẻ (trong danh sách) — chỉ giảng viên thấy nút này
        dubStoryGrid.addEventListener('click', async (e) => {
            const btn = e.target.closest('.grammar-card-delete-btn');
            if (!btn || !isTeacher) return;
            const storyId = btn.dataset.storyId;
            const story = DUB_STORIES.find(s => String(s.id) === String(storyId));
            if (!confirm('Xoá câu chuyện "' + (story ? story.title : '') + '"? Hành động này không thể hoàn tác.')) return;
            btn.disabled = true;
            try {
                await deleteDubStoryDB(storyId);
                await renderDubStoryGrid();
            } catch (err) {
                alert('Xoá câu chuyện thất bại: ' + err.message);
                btn.disabled = false;
            }
        });

        // Xoá câu chuyện ngay trong màn hình chi tiết đang mở
        dubDeleteStoryBtn.addEventListener('click', async () => {
            if (!isTeacher || !currentDubStory) return;
            if (!confirm('Xoá câu chuyện "' + (currentDubStory.title || '') + '"? Hành động này không thể hoàn tác.')) return;
            dubDeleteStoryBtn.disabled = true;
            try {
                await deleteDubStoryDB(currentDubStory.id);
                showDubStoryList();
            } catch (err) {
                alert('Xoá câu chuyện thất bại: ' + err.message);
                dubDeleteStoryBtn.disabled = false;
            }
        });

        // Đổi tên câu chuyện — giảng viên gõ trực tiếp vào tiêu đề, tự lưu sau khi ngừng gõ
        let dubTitleSaveTimer = null;
        dubDetailTitleEl.addEventListener('input', () => {
            if (!isTeacher || !currentDubStory) return;
            clearTimeout(dubTitleSaveTimer);
            dubTitleSaveTimer = setTimeout(async () => {
                const newTitle = dubDetailTitleEl.textContent.trim();
                try {
                    const { error } = await sb.from('dubbing_content')
                        .update({ title: newTitle, updated_at: new Date().toISOString(), updated_by: currentEmail })
                        .eq('id', currentDubStory.id);
                    if (error) throw error;
                    currentDubStory.title = newTitle;
                    const cached = DUB_STORIES.find(s => String(s.id) === String(currentDubStory.id));
                    if (cached) cached.title = newTitle;
                } catch (err) {
                    console.error('Lỗi khi lưu tiêu đề câu chuyện:', err.message);
                }
            }, 800);
        });

        // ---------------- LƯU TIẾN TRÌNH GHI ÂM DỞ DANG (IndexedDB) ----------------
        // Mỗi khi học viên bấm "Xác nhận" ở 1 câu, bản ghi âm câu đó được lưu tạm vào
        // IndexedDB của trình duyệt (không dùng localStorage vì localStorage chỉ lưu được
        // chuỗi ký tự, dung lượng rất nhỏ — không hợp để lưu file âm thanh nhị phân).
        // Nhờ vậy nếu học viên lỡ tải lại trang (F5) hoặc đóng tab giữa chừng, lần sau mở
        // lại panel lồng tiếng sẽ tự phát hiện và cho tiếp tục đúng từ câu còn dang dở,
        // không phải ghi lại từ đầu. Lưu riêng theo từng tài khoản (currentEmail) + đúng
        // nội dung lồng tiếng hiện tại (dubContentId), để không lẫn giữa các học viên dùng
        // chung máy hoặc khi giảng viên đổi sang video/kịch bản khác.
        const DUB_PROGRESS_DB_NAME = 'dub_progress_db';
        const DUB_PROGRESS_STORE = 'recordings';

        function openDubProgressDB() {
            return new Promise((resolve, reject) => {
                if (!window.indexedDB) { reject(new Error('Trình duyệt không hỗ trợ IndexedDB')); return; }
                const req = indexedDB.open(DUB_PROGRESS_DB_NAME, 1);
                req.onupgradeneeded = () => {
                    const db = req.result;
                    if (!db.objectStoreNames.contains(DUB_PROGRESS_STORE)) db.createObjectStore(DUB_PROGRESS_STORE);
                };
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => reject(req.error);
            });
        }
        function dubProgressKeyPrefix() {
            return (currentEmail || 'khach') + '::' + dubContentId + '::';
        }
        // Lưu 1 câu vừa xác nhận — cố ý KHÔNG chặn (không await) ở nơi gọi, để không làm
        // chậm việc chuyển sang câu kế tiếp; nếu lưu lỗi (chế độ ẩn danh, trình duyệt cũ...)
        // thì bỏ qua trong im lặng, không ảnh hưởng tới luồng ghi âm chính đang chạy.
        async function saveDubRecordingProgress(index, blob) {
            try {
                const db = await openDubProgressDB();
                await new Promise((resolve, reject) => {
                    const tx = db.transaction(DUB_PROGRESS_STORE, 'readwrite');
                    tx.objectStore(DUB_PROGRESS_STORE).put(blob, dubProgressKeyPrefix() + index);
                    tx.oncomplete = resolve;
                    tx.onerror = () => reject(tx.error);
                });
                db.close();
            } catch (e) { /* bỏ qua */ }
        }
        // Đọc lại các bản ghi đã lưu, LIÊN TỤC từ câu 0 trở đi, dừng ngay khi gặp câu chưa có
        // (đúng với cách ghi âm luôn tuần tự từng câu, không nhảy cóc).
        async function loadSavedDubProgress() {
            try {
                const db = await openDubProgressDB();
                const prefix = dubProgressKeyPrefix();
                const result = [];
                for (let i = 0; i < dubScript.length; i++) {
                    const blob = await new Promise((resolve, reject) => {
                        const tx = db.transaction(DUB_PROGRESS_STORE, 'readonly');
                        const req = tx.objectStore(DUB_PROGRESS_STORE).get(prefix + i);
                        req.onsuccess = () => resolve(req.result || null);
                        req.onerror = () => reject(req.error);
                    });
                    if (!blob) break;
                    result.push(blob);
                }
                db.close();
                return result;
            } catch (e) { return []; }
        }
        async function clearSavedDubProgress() {
            try {
                const db = await openDubProgressDB();
                const prefix = dubProgressKeyPrefix();
                await new Promise((resolve, reject) => {
                    const tx = db.transaction(DUB_PROGRESS_STORE, 'readwrite');
                    const store = tx.objectStore(DUB_PROGRESS_STORE);
                    const req = store.getAllKeys();
                    req.onsuccess = () => { req.result.filter(k => String(k).startsWith(prefix)).forEach(k => store.delete(k)); };
                    tx.oncomplete = resolve;
                    tx.onerror = () => reject(tx.error);
                });
                db.close();
            } catch (e) { /* bỏ qua */ }
        }

        // ---------------- BUỔI LỒNG TIẾNG (HỌC VIÊN) ----------------
        // Luồng cho mỗi câu thoại i:
        //   1) Video TỰ ĐỘNG phát đúng đoạn thoại gốc của CÂU ĐÓ (khớp hình + khớp chữ hiển thị)
        //      để học viên nghe & bắt chước — không cần bấm gì để bắt đầu bước này.
        //   2) Sau khi phát xong, hệ thống DỪNG lại và CHỜ — học viên tự bấm "Bắt đầu ghi âm"
        //      khi nào sẵn sàng, không tự động ghi âm.
        //   3) Khi đã bấm, ghi âm chạy đúng khoảng thời gian tính sẵn rồi TỰ ĐỘNG dừng — học
        //      viên không có cách nào tự kết thúc ghi âm sớm hơn hay trễ hơn.
        //   4) Nghe lại bản ghi, rồi hoặc "Ghi âm lại" (thu lại từ đầu) hoặc "Xác nhận, tiếp tục".
        //   5) Chỉ khi xác nhận, hệ thống mới chuyển sang câu kế tiếp — quay lại bước 1.
        function setTally(cls, text) {
            tallyDot.className = 'dub-tally-dot' + (cls ? ' ' + cls : '');
            tallyText.textContent = text;
        }

        function renderDubCurrent() {
            dubIdxEl.textContent = 'DÒNG ' + Math.min(dubIndex + 1, dubScript.length) + '/' + dubScript.length;
            const row = dubScript[dubIndex];
            if (row) {
                const wrapFn = (window.vocabTap && window.vocabTap.wrap) ? window.vocabTap.wrap : escapeHtmlDub;
                dubCurrentTextEl.innerHTML = wrapFn(row.text);
                dubCurrentTextEl.dataset.vocabContext = row.text;
                dubCurrentTextEl.dataset.vocabSource = 'Buổi lồng tiếng';
                dubCurrentTranslationEl.textContent = row.translation || '';
                dubCurrentTranslationEl.style.display = row.translation ? 'block' : 'none';
            } else {
                dubCurrentTextEl.textContent = '—';
                dubCurrentTranslationEl.style.display = 'none';
            }
            progressFill.style.width = (dubIndex / dubScript.length * 100) + '%';
        }

        // Chạm/bấm vào 1 từ tiếng Anh trong câu thoại đang hiển thị -> tra nghĩa bằng AI +
        // tự lưu vào "Từ vựng của tôi", dùng lại đúng 1 bộ máy đang chạy ở mục Tin ngắn /
        // THCS-THPT (window.vocabTap), tránh viết trùng logic.
        dubCurrentTextEl.addEventListener('click', (e) => {
            const wordEl = e.target.closest('.tappable-word');
            if (!wordEl) return;
            if (window.vocabTap && window.vocabTap.handleTap) window.vocabTap.handleTap(wordEl);
        });

        // Khoảng thời gian của câu i = từ mốc giờ câu i tới mốc giờ câu (i+1) — đây là khoảng
        // video THỰC SỰ đang nói câu i, dùng chung cho cả lúc PHÁT THOẠI GỐC lẫn lúc GHI ÂM,
        // để học viên luôn có đủ thời gian đọc hết câu (không phải khoảng thời gian TRƯỚC câu
        // đó, vốn có thể rất ngắn — ví dụ câu đầu tiên chỉ có 0.328s nếu tính kiểu cũ).
        function computeLineSlot(i) {
            const thisTime = dubScript[i].time;
            const nextTime = (i + 1 < dubScript.length) ? dubScript[i + 1].time : (thisTime + 4);
            return { start: thisTime, duration: Math.max(0.6, nextTime - thisTime) };
        }

        // Chạy đồng hồ đếm ngược trên giao diện (thanh tiến trình + số giây còn lại), gọi
        // onDone() đúng lúc hết giờ. Dùng chung cho cả phase "nghe thoại gốc" lẫn "ghi âm".
        function runCountdown(durationSec, fillClass, onDone) {
            const startedAt = Date.now();
            const totalMs = durationSec * 1000;
            phaseFill.className = 'dub-phase-fill' + (fillClass ? ' ' + fillClass : '');
            phaseFill.style.width = '100%';
            phaseCountdown.textContent = durationSec.toFixed(1) + 's';

            cancelPhaseTimers();
            dubPhaseTickTimer = setInterval(() => {
                const remainMs = Math.max(0, totalMs - (Date.now() - startedAt));
                phaseFill.style.width = (remainMs / totalMs * 100) + '%';
                phaseCountdown.textContent = (remainMs / 1000).toFixed(1) + 's';
            }, 100);
            dubPhaseTimer = setTimeout(() => {
                cancelPhaseTimers();
                onDone();
            }, totalMs);
        }

        // Bước 1 (tự động): phát đúng đoạn thoại gốc của câu i, khớp với chữ đang hiển thị.
        // Bấm "Nghe lại" trong lúc đang phát sẽ được ghi nhận, phát thêm 1 lượt sau khi lượt
        // hiện tại kết thúc. Phát xong (không còn yêu cầu nghe lại) thì DỪNG và chờ ở bước 2,
        // tuyệt đối không tự chuyển sang ghi âm.
        function runPreviewPhase(i, token) {
            return new Promise((resolve) => {
                if (token !== dubSessionToken) { resolve(); return; }
                const slot = computeLineSlot(i);
                dubStage = 'preview';
                dubReplayRequested = false;
                setTally('standby', 'ĐANG NGHE THOẠI GỐC');
                phaseLabel.textContent = '🔈 Đang phát thoại gốc — nghe để bắt chước…';
                replayBtn.style.display = 'inline-block';
                replayBtn.disabled = false;
                recordBtn.style.display = 'none';
                reviewBox.style.display = 'none';
                try { dubPlayer.seekTo(slot.start, true); dubPlayer.playVideo(); } catch (e) { /* bỏ qua */ }

                runCountdown(slot.duration, '', () => {
                    if (token !== dubSessionToken) { resolve(); return; }
                    try { dubPlayer.pauseVideo(); } catch (e) { /* bỏ qua */ }
                    if (dubReplayRequested) {
                        dubReplayRequested = false;
                        runPreviewPhase(i, token).then(resolve);
                    } else {
                        resolve();
                    }
                });
            });
        }

        // Bước 2: dừng hẳn, hiện nút "Bắt đầu ghi âm" và CHỜ học viên bấm — không có gì tự
        // động xảy ra ở bước này.
        function showReadyToRecord(i, token) {
            if (token !== dubSessionToken) return;
            dubStage = 'ready';
            setTally('standby', 'SẴN SÀNG GHI ÂM');
            phaseLabel.textContent = 'Sẵn sàng — bấm nút bên dưới khi bạn muốn bắt đầu đọc câu này.';
            phaseFill.className = 'dub-phase-fill';
            phaseFill.style.width = '0%';
            phaseCountdown.textContent = '';
            replayBtn.style.display = 'inline-block';
            replayBtn.disabled = false;
            recordBtn.style.display = 'flex';
            recordBtn.disabled = false;
            recordBtn.className = 'dub-record-btn idle';
            recordLabel.textContent = '🎙️ Bắt đầu ghi âm';
            reviewBox.style.display = 'none';
        }

        // Nghe lại thoại gốc của câu hiện tại — dùng được ở bước 2 (trước khi ghi) và bước 4
        // (đang xem lại bản ghi), KHÔNG dùng được trong lúc đang ghi âm.
        function replayOriginalForCurrentLine() {
            if (dubIndex >= dubScript.length || !dubPlayer) return;
            const slot = computeLineSlot(dubIndex);
            const myToken = dubSessionToken;
            replayBtn.disabled = true;
            try { dubPlayer.seekTo(slot.start, true); dubPlayer.playVideo(); } catch (e) { /* bỏ qua */ }
            setTimeout(() => {
                if (myToken !== dubSessionToken) return;
                try { dubPlayer.pauseVideo(); } catch (e) { /* bỏ qua */ }
                replayBtn.disabled = false;
            }, slot.duration * 1000);
        }
        replayBtn.addEventListener('click', () => {
            if (dubStage === 'preview') {
                dubReplayRequested = true;
                phaseLabel.textContent = '🔈 Sẽ phát lại đoạn này sau khi phát xong lượt hiện tại…';
            } else if (dubStage === 'ready' || dubStage === 'review') {
                replayOriginalForCurrentLine();
            }
        });

        // Bước 3: CHỈ chạy khi học viên bấm nút — ghi âm đúng khoảng thời gian tính sẵn rồi
        // TỰ ĐỘNG dừng, học viên không có cách nào tự kết thúc sớm hay kéo dài.
        function startTimedRecording(i, token) {
            if (token !== dubSessionToken) return;
            const slot = computeLineSlot(i);
            dubStage = 'recording';
            setTally('rec', 'ĐANG GHI ÂM');
            phaseLabel.textContent = '🎙️ Đang ghi âm — đọc câu thoại này…';
            replayBtn.style.display = 'none';
            recordBtn.style.display = 'none';
            reviewBox.style.display = 'none';

            dubRecordedChunks = [];
            const dubChosenMime = pickSupportedAudioMime();
            dubMediaRecorder = dubChosenMime ? new MediaRecorder(dubMediaStream, { mimeType: dubChosenMime }) : new MediaRecorder(dubMediaStream);
            dubMediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) dubRecordedChunks.push(e.data); };
            dubMediaRecorder.onstop = () => {
                if (token !== dubSessionToken) return;
                // Dùng ĐÚNG định dạng mediaRecorder thực sự đã ghi — trên iPhone sẽ là audio/mp4,
                // không phải audio/webm, gán sai sẽ khiến phát lại (reviewAudio) báo lỗi.
                dubRecordedMime = dubMediaRecorder.mimeType || dubChosenMime || 'audio/webm';
                const blob = new Blob(dubRecordedChunks, { type: dubRecordedMime });
                const url = URL.createObjectURL(blob);
                if (dubRecordings[i] && dubRecordings[i].url) URL.revokeObjectURL(dubRecordings[i].url);
                dubRecordings[i] = { blob, url };
                showReviewState(i, token);
            };
            dubMediaRecorder.start();

            runCountdown(slot.duration, 'rec', () => {
                // Tuyệt đối không để học viên tự kết thúc ghi âm — chỉ bộ đếm giờ này được
                // phép gọi stop(). onstop() ở trên sẽ tự chuyển sang bước 4 sau khi lưu xong.
                if (dubMediaRecorder && dubMediaRecorder.state === 'recording') {
                    try { dubMediaRecorder.stop(); } catch (e) { /* bỏ qua */ }
                }
            });
        }
        recordBtn.addEventListener('click', () => {
            if (dubStage !== 'ready') return; // chỉ bấm được khi đang ở bước chờ
            startTimedRecording(dubIndex, dubSessionToken);
        });

        // Bước 4: nghe lại bản vừa ghi, rồi chọn ghi âm lại (thu 1 lượt mới, cũng tự canh giờ
        // và tự dừng y hệt) hoặc xác nhận để mới được đi tiếp sang câu kế.
        function showReviewState(i, token) {
            if (token !== dubSessionToken) return;
            dubStage = 'review';
            setTally('standby', 'NGHE LẠI & XÁC NHẬN');
            phaseLabel.textContent = 'Nghe lại bản ghi vừa rồi, rồi xác nhận hoặc ghi âm lại.';
            phaseFill.className = 'dub-phase-fill';
            phaseFill.style.width = '0%';
            phaseCountdown.textContent = '';
            replayBtn.style.display = 'inline-block';
            replayBtn.disabled = false;
            recordBtn.style.display = 'none';
            reviewBox.style.display = 'block';
            reviewAudio.src = dubRecordings[i].url;
        }
        // Dựng sẵn nội dung bên trong 1 dòng của danh sách "đã ghi âm" — dùng chung cho lúc
        // vừa xác nhận, lúc khôi phục sau khi tải lại trang, và lúc ghi âm lại 1 câu cũ.
        // Câu thoại được bọc để tra từ (giống mục Dịch câu/Câu chuyện), kèm bản dịch tiếng
        // Việt nếu giảng viên đã nhập, và 1 nút để quay lại ghi âm lại đúng câu này.
        function buildRecListItemHtml(i) {
            const row = dubScript[i];
            const rec = dubRecordings[i];
            const wrapFn = (window.vocabTap && window.vocabTap.wrap) ? window.vocabTap.wrap : escapeHtmlDub;
            return '<span class="dub-rec-time">' + formatTimeShort(row.time) + '</span>' +
                '<span class="dub-rec-text" data-vocab-context="' + escapeHtmlDub(row.text) + '" data-vocab-source="Buổi lồng tiếng">' + wrapFn(row.text) + '</span>' +
                (row.translation ? '<span class="dub-rec-translation">' + escapeHtmlDub(row.translation) + '</span>' : '') +
                '<audio controls src="' + rec.url + '"></audio>' +
                '<button type="button" class="dub-rec-redo-btn" data-redo-i="' + i + '" title="Ghi âm lại câu này">🔁</button>';
        }

        // Học viên bấm nút 🔁 trên 1 câu ĐÃ XÁC NHẬN trước đó (vì chưa hài lòng) -> quay lại
        // đúng câu đó: phát lại thoại gốc rồi chờ ghi âm mới, y hệt luồng bình thường.
        function goRedoLine(i) {
            cancelPhaseTimers();
            dubSessionToken++;
            const token = dubSessionToken;
            dubIndex = i;
            reviewBox.style.display = 'none';
            renderDubCurrent();
            runPreviewPhase(i, token).then(() => showReadyToRecord(i, token));
        }
        recList.addEventListener('click', (e) => {
            const wordEl = e.target.closest('.tappable-word');
            if (wordEl) { if (window.vocabTap && window.vocabTap.handleTap) window.vocabTap.handleTap(wordEl); return; }
            const redoBtn = e.target.closest('.dub-rec-redo-btn');
            if (!redoBtn) return;
            if (dubStage === 'recording') { alert('Đang ghi âm câu hiện tại — đợi ghi xong rồi mới quay lại sửa câu khác nhé.'); return; }
            goRedoLine(Number(redoBtn.dataset.redoI));
        });

        retryBtn.addEventListener('click', () => {
            if (dubStage !== 'review') return;
            if (dubRecordings[dubIndex] && dubRecordings[dubIndex].url) {
                URL.revokeObjectURL(dubRecordings[dubIndex].url);
                dubRecordings[dubIndex] = null;
            }
            startTimedRecording(dubIndex, dubSessionToken); // bấm "ghi âm lại" CHÍNH LÀ hành động chủ động của học viên
        });

        // Bước 5: CHỈ khi xác nhận mới chốt bản ghi. Nếu đây là câu ĐÃ TỪNG xác nhận trước đó
        // (học viên vừa bấm 🔁 quay lại sửa), cập nhật đúng dòng cũ trong danh sách thay vì
        // thêm dòng mới, rồi tiếp tục ở câu TIẾP THEO CHƯA GHI (không nhảy lùi về ngay sau
        // câu vừa sửa, vì các câu ở giữa có thể đã ghi xong từ trước rồi).
        confirmBtn.addEventListener('click', () => {
            if (dubStage !== 'review' || !dubRecordings[dubIndex]) return;
            const i = dubIndex;

            let li = recList.querySelector('.dub-rec-item[data-i="' + i + '"]');
            if (!li) {
                li = document.createElement('li');
                li.className = 'dub-rec-item';
                li.dataset.i = i;
                recList.prepend(li);
            }
            li.innerHTML = buildRecListItemHtml(i);
            saveDubRecordingProgress(i, dubRecordings[i].blob); // lưu tạm để giữ tiến trình nếu lỡ tải lại trang — không chờ xong mới đi tiếp

            let next = -1;
            for (let k = 0; k < dubScript.length; k++) { if (!dubRecordings[k]) { next = k; break; } }

            const token = dubSessionToken;
            if (next === -1) {
                dubIndex = dubScript.length;
                renderDubCurrent();
                finishDubbingSession();
            } else {
                dubIndex = next;
                renderDubCurrent();
                runPreviewPhase(next, token).then(() => showReadyToRecord(next, token));
            }
        });

        resumeRestartBtn.addEventListener('click', async () => {
            if (!confirm('Xoá toàn bộ ' + dubResumeFromIndex + ' câu đã ghi âm dở dang và bắt đầu lại từ câu đầu tiên?')) return;
            await clearSavedDubProgress();
            dubResumeFromIndex = 0;
            dubResumeBlobs = [];
            resumeInfoEl.style.display = 'none';
            startBtn.textContent = '🎬 Bắt đầu lồng tiếng';
        });

        startBtn.addEventListener('click', async () => {
            if (startBtn.disabled) return; // chặn bấm dồn dập trong lúc chờ cấp quyền micro
            startBtn.disabled = true;
            try {
                dubMediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
            } catch (err) {
                alert('Không lấy được quyền microphone: ' + err.message + '\nHãy cho phép truy cập micro rồi thử lại.');
                startBtn.disabled = false;
                return;
            }
            startBtn.disabled = false;
            startScreen.style.display = 'none';
            sessionEl.style.display = 'block';
            dubRecordings = new Array(dubScript.length).fill(null);
            recList.innerHTML = '';

            // Khôi phục các câu đã ghi âm dở dang từ lần trước (nếu có) — dựng lại đúng danh
            // sách bên phải + đặt dubIndex ngay sau câu cuối đã lưu, để tiếp tục đúng chỗ.
            for (let i = 0; i < dubResumeBlobs.length; i++) {
                const blob = dubResumeBlobs[i];
                const url = URL.createObjectURL(blob);
                dubRecordings[i] = { blob, url };
                const li = document.createElement('li');
                li.className = 'dub-rec-item';
                li.dataset.i = i;
                li.innerHTML = buildRecListItemHtml(i);
                recList.prepend(li);
            }
            dubIndex = dubResumeFromIndex;

            renderDubCurrent();
            dubSessionToken++;
            const token = dubSessionToken;
            if (dubIndex < dubScript.length) {
                runPreviewPhase(dubIndex, token).then(() => showReadyToRecord(dubIndex, token));
            } else {
                // Lần trước đã ghi đủ hết các câu (ví dụ tải lại trang ngay trước khi lưu/xuất
                // file) — vào thẳng màn hình kết thúc thay vì chạy tiếp phần ghi âm không còn.
                finishDubbingSession();
            }
        });

        function finishDubbingSession() {
            cancelPhaseTimers();
            if (dubMediaStream) { dubMediaStream.getTracks().forEach(t => t.stop()); dubMediaStream = null; }
            setTally('done', 'HOÀN THÀNH');
            sessionEl.style.display = 'none';
            finishCount.textContent = dubScript.length + '/' + dubScript.length + ' dòng';
            previewOfferEl.style.display = 'block';
            previewPlayingEl.style.display = 'none';
            finishChoiceEl.style.display = 'none';
            saveOptionsEl.style.display = 'none';
            finishScreen.style.display = 'block';
        }

        // ---------------- XEM THỬ VIDEO ĐÃ LỒNG TIẾNG (trước khi lưu) ----------------
        async function playDubPreview() {
            try {
                const AC = window.AudioContext || window.webkitAudioContext;
                dubPreviewCtx = new AC();
                dubPlayer.mute();
                dubPlayer.seekTo(0, true);
                dubPlayer.playVideo();
                const startTime = dubPreviewCtx.currentTime;
                for (let i = 0; i < dubRecordings.length; i++) {
                    if (!dubRecordings[i]) continue;
                    const arrBuf = await dubRecordings[i].blob.arrayBuffer();
                    const audioBuf = await dubPreviewCtx.decodeAudioData(arrBuf);
                    const src = dubPreviewCtx.createBufferSource();
                    src.buffer = audioBuf;
                    src.connect(dubPreviewCtx.destination);
                    src.start(startTime + Math.max(0, dubScript[i].time));
                }
                const duration = dubPlayer.getDuration() || 10;
                dubPreviewTimer = setTimeout(() => stopDubPreview(), (duration + 1) * 1000);
            } catch (err) {
                exportStatus.textContent = 'Không phát được video xem thử: ' + err.message;
                stopDubPreview();
            }
        }
        function stopDubPreview() {
            if (dubPreviewTimer) { clearTimeout(dubPreviewTimer); dubPreviewTimer = null; }
            if (dubPlayer) { try { dubPlayer.pauseVideo(); dubPlayer.unMute(); } catch (e) { /* bỏ qua */ } }
            if (dubPreviewCtx) { try { dubPreviewCtx.close(); } catch (e) { /* bỏ qua */ } dubPreviewCtx = null; }
            previewPlayingEl.style.display = 'none';
            finishChoiceEl.style.display = 'block';
        }
        previewYesBtn.addEventListener('click', () => {
            previewOfferEl.style.display = 'none';
            previewPlayingEl.style.display = 'block';
            playDubPreview();
        });
        previewSkipBtn.addEventListener('click', () => {
            previewOfferEl.style.display = 'none';
            finishChoiceEl.style.display = 'block';
        });
        previewStopBtn.addEventListener('click', stopDubPreview);

        // ---------------- MÀN HÌNH KẾT THÚC: LƯU / KHÔNG LƯU ----------------
        function releaseDubRecordings() {
            dubRecordings.forEach(r => { if (r && r.url) URL.revokeObjectURL(r.url); });
            dubRecordings = [];
            recList.innerHTML = '';
            clearSavedDubProgress();
            dubResumeFromIndex = 0;
            dubResumeBlobs = [];
        }

        // Dùng chung cho cả 3 trường hợp kết thúc buổi lồng tiếng: bấm "Xoá" (không lưu),
        // xuất xong file âm thanh, hoặc xuất xong video hoàn chỉnh — tất cả đều quay lại
        // đúng màn hình ban đầu "Bắt đầu lồng tiếng" thay vì kẹt lại ở màn hình kết thúc.
        function returnToDubStartScreen() {
            releaseDubRecordings();
            finishScreen.style.display = 'none';
            saveOptionsEl.style.display = 'none';
            if (dubPlayer) { try { dubPlayer.seekTo(0, true); dubPlayer.pauseVideo(); } catch (e) { /* bỏ qua */ } }
            if (currentDubStory) openDubStory(currentDubStory);
        }

        choiceSaveBtn.addEventListener('click', () => {
            saveOptionsEl.style.display = 'block';
        });

        choiceDiscardBtn.addEventListener('click', () => {
            if (!confirm('Xoá toàn bộ bản ghi âm vừa lồng tiếng và không lưu về máy?')) return;
            returnToDubStartScreen();
        });

        // ---------------- XUẤT FILE ----------------
        function writeStringDub(view, offset, str) { for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i)); }
        function floatTo16BitPCMDub(view, offset, input) {
            for (let i = 0; i < input.length; i++, offset += 2) {
                const s = Math.max(-1, Math.min(1, input[i]));
                view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
            }
        }
        function interleaveDub(a, b) {
            const len = a.length + b.length;
            const out = new Float32Array(len);
            let idx = 0, i = 0;
            while (idx < len) { out[idx++] = a[i]; out[idx++] = b[i]; i++; }
            return out;
        }
        function encodeWAVDub(audioBuffer) {
            const numChannels = audioBuffer.numberOfChannels;
            const sampleRate = audioBuffer.sampleRate;
            const samples = numChannels === 2
                ? interleaveDub(audioBuffer.getChannelData(0), audioBuffer.getChannelData(1))
                : audioBuffer.getChannelData(0);
            const bytesPerSample = 2;
            const blockAlign = numChannels * bytesPerSample;
            const buffer = new ArrayBuffer(44 + samples.length * bytesPerSample);
            const view = new DataView(buffer);
            writeStringDub(view, 0, 'RIFF');
            view.setUint32(4, 36 + samples.length * bytesPerSample, true);
            writeStringDub(view, 8, 'WAVE');
            writeStringDub(view, 12, 'fmt ');
            view.setUint32(16, 16, true);
            view.setUint16(20, 1, true);
            view.setUint16(22, numChannels, true);
            view.setUint32(24, sampleRate, true);
            view.setUint32(28, sampleRate * blockAlign, true);
            view.setUint16(32, blockAlign, true);
            view.setUint16(34, 16, true);
            writeStringDub(view, 36, 'data');
            view.setUint32(40, samples.length * bytesPerSample, true);
            floatTo16BitPCMDub(view, 44, samples);
            return new Blob([view], { type: 'audio/wav' });
        }
        function downloadDubBlob(blob, filename) {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = filename;
            document.body.appendChild(a); a.click(); a.remove();
        }

        // Dựng 1 file WAV duy nhất chứa toàn bộ giọng lồng tiếng, mỗi đoạn đặt đúng vị trí thời
        // gian khớp với video — dùng chung cho cả nút "tải audio" lẫn nút "ghép video hoàn chỉnh".
        async function buildDubbedAudioWav() {
            const AC = window.AudioContext || window.webkitAudioContext;
            const decodeCtx = new AC();
            const times = dubScript.map(r => r.time);
            const duration = Math.max(dubPlayer.getDuration() || 0, ...times, 0);
            const sampleRate = 44100;
            const offline = new OfflineAudioContext(2, Math.ceil((duration + 2) * sampleRate), sampleRate);
            for (let i = 0; i < dubRecordings.length; i++) {
                if (!dubRecordings[i]) continue;
                const arrBuf = await dubRecordings[i].blob.arrayBuffer();
                const audioBuf = await decodeCtx.decodeAudioData(arrBuf);
                const src = offline.createBufferSource();
                src.buffer = audioBuf;
                src.connect(offline.destination);
                src.start(Math.max(0, dubScript[i].time));
            }
            const rendered = await offline.startRendering();
            return encodeWAVDub(rendered);
        }

        exportAudioBtn.addEventListener('click', async () => {
            exportStatus.textContent = 'Đang ghép âm thanh…';
            try {
                const wav = await buildDubbedAudioWav();
                downloadDubBlob(wav, 'long-tieng.wav');
                exportStatus.textContent = 'Đã tải file âm thanh lồng tiếng. Đang quay về màn hình bắt đầu…';
                setTimeout(returnToDubStartScreen, 1800);
            } catch (err) {
                exportStatus.textContent = 'Lỗi khi ghép âm thanh: ' + err.message;
            }
        });

        // ---------------- GHÉP THÀNH 1 FILE VIDEO HOÀN CHỈNH (ffmpeg.wasm) ----------------
        // Chỉ khả thi vì video giờ là file thật do giảng viên tải lên (không còn là YouTube),
        // nên có thể lấy đúng byte gốc để xử lý ngay trong trình duyệt, không cần server riêng.
        // Dùng bản ffmpeg.wasm ĐƠN LUỒNG (không cần header COOP/COEP đặc biệt từ server) —
        // vẫn đủ nhanh vì chỉ thay track âm thanh (giữ nguyên hình ảnh gốc bằng "-c:v copy",
        // không encode lại video nên không tốn nhiều CPU).
        let dubFfmpegInstance = null;
        let dubFfmpegLoadPromise = null;

        // Tự tải rồi biến thành blob: URL, NHƯNG có báo tiến độ % thật (khác hàm toBlobURL có
        // sẵn của @ffmpeg/util — hàm đó tải xong mới trả về 1 lần, không cho biết đang tải tới
        // đâu). Nhờ vậy nếu bị đứng, ta biết chính xác là đứng ở đâu: 0% ngay từ đầu (mạng/CDN
        // chặn hẳn) hay đang tăng dần rồi kẹt giữa chừng (mạng quá chậm/rớt giữa chừng).
        async function fetchToBlobURLWithProgress(url, mimeType, onProgress) {
            const resp = await fetch(url);
            if (!resp.ok) throw new Error('Không tải được ' + url + ' (mã lỗi ' + resp.status + ')');
            const total = Number(resp.headers.get('Content-Length')) || 0;
            if (!resp.body || !total) {
                const blob = await resp.blob();
                return URL.createObjectURL(new Blob([blob], { type: mimeType }));
            }
            const reader = resp.body.getReader();
            const chunks = [];
            let received = 0;
            for (;;) {
                const { done, value } = await reader.read();
                if (done) break;
                chunks.push(value);
                received += value.length;
                onProgress(received, total);
            }
            return URL.createObjectURL(new Blob(chunks, { type: mimeType }));
        }

        async function fetchText(url) {
            const resp = await fetch(url);
            if (!resp.ok) throw new Error('Không tải được ' + url + ' (mã lỗi ' + resp.status + ')');
            return resp.text();
        }
        function blobUrlFromText(text, mimeType) {
            return URL.createObjectURL(new Blob([text], { type: mimeType }));
        }

        function loadDubFfmpeg(onStatus) {
            if (dubFfmpegInstance) return Promise.resolve(dubFfmpegInstance);
            if (dubFfmpegLoadPromise) return dubFfmpegLoadPromise;
            dubFfmpegLoadPromise = (async () => {
                let timeoutId;
                try {
                    onStatus('Đang tải công cụ ghép video (bước 1/4: worker.js)…');
                    const ffmpegBase = 'https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm';
                    const { FFmpeg } = await import(ffmpegBase + '/index.js');
                    const ffmpeg = new FFmpeg();

                    // classWorkerURL: worker riêng của thư viện @ffmpeg/ffmpeg (khác ffmpeg-core).
                    // Trình duyệt chặn "new Worker(url)" nếu url khác origin, nên phải tải về
                    // rồi biến thành blob: URL (cùng origin) trước khi đưa cho FFmpeg dùng.
                    //
                    // QUAN TRỌNG (nguyên nhân treo ở bước 4): worker.js tự "import" thêm 2 file
                    // nhỏ CÙNG THƯ MỤC là "./const.js" và "./errors.js". Nếu chỉ biến mỗi
                    // worker.js thành blob mà bỏ qua 2 file này, khi worker chạy sẽ không tìm
                    // thấy 2 đường dẫn tương đối đó nữa (blob: không có "thư mục" thật để tính
                    // đường dẫn tương đối) — worker lỗi ngầm ngay từ đầu, chưa kịp lắng nghe tin
                    // nhắn nào, khiến ffmpeg.load() treo vô thời hạn không báo lỗi gì. Cách sửa:
                    // tải riêng const.js/errors.js thành blob, rồi thay 2 đường dẫn tương đối
                    // trong nội dung worker.js bằng đúng 2 blob URL đó trước khi biến worker.js
                    // thành blob.
                    const [constJsText, errorsJsText, workerJsText] = await Promise.all([
                        fetchText(ffmpegBase + '/const.js'),
                        fetchText(ffmpegBase + '/errors.js'),
                        fetchText(ffmpegBase + '/worker.js')
                    ]);
                    const constBlobUrl = blobUrlFromText(constJsText, 'text/javascript');
                    const errorsBlobUrl = blobUrlFromText(errorsJsText, 'text/javascript');
                    const patchedWorkerText = workerJsText
                        .replace('"./const.js"', JSON.stringify(constBlobUrl))
                        .replace('"./errors.js"', JSON.stringify(errorsBlobUrl));
                    const workerBlobUrl = blobUrlFromText(patchedWorkerText, 'text/javascript');

                    // QUAN TRỌNG: phải dùng bản "esm" của ffmpeg-core, KHÔNG phải "umd" — vì gói
                    // @ffmpeg/ffmpeg ở trên đang được nạp theo kiểu esm (import()). Lệch định dạng
                    // (nạp esm nhưng core lại là umd) từng khiến ffmpeg.load() treo vô thời hạn.
                    const coreBase = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm';
                    onStatus('Đang tải công cụ ghép video (bước 2/4: ffmpeg-core.js)…');
                    const coreJsBlobUrl = await fetchToBlobURLWithProgress(coreBase + '/ffmpeg-core.js', 'text/javascript', () => {});

                    onStatus('Đang tải công cụ ghép video (bước 3/4: ffmpeg-core.wasm, ~30MB — phần nặng nhất)… 0%');
                    const wasmBlobUrl = await fetchToBlobURLWithProgress(coreBase + '/ffmpeg-core.wasm', 'application/wasm', (received, total) => {
                        const pct = Math.round(received / total * 100);
                        onStatus('Đang tải công cụ ghép video (bước 3/4: ffmpeg-core.wasm)… ' + pct + '% (' + (received / 1024 / 1024).toFixed(1) + 'MB / ' + (total / 1024 / 1024).toFixed(1) + 'MB)');
                    });

                    onStatus('Đang tải công cụ ghép video (bước 4/4: khởi tạo FFmpeg)…');
                    const loadPromise = ffmpeg.load({
                        classWorkerURL: workerBlobUrl,
                        coreURL: coreJsBlobUrl,
                        wasmURL: wasmBlobUrl
                    });
                    // An toàn: nếu quá 2 phút mà bước khởi tạo cuối vẫn chưa xong (worker con lỗi
                    // âm thầm bên trong), báo lỗi rõ ràng thay vì để màn hình đứng im mãi mãi.
                    const timeoutPromise = new Promise((_, reject) => {
                        timeoutId = setTimeout(() => reject(new Error('Khởi tạo FFmpeg quá lâu (hơn 2 phút) sau khi đã tải xong file — có thể trình duyệt này không tương thích. Thử lại bằng Chrome/Edge bản mới.')), 120000);
                    });
                    await Promise.race([loadPromise, timeoutPromise]);
                    dubFfmpegInstance = ffmpeg;
                    return ffmpeg;
                } finally {
                    clearTimeout(timeoutId);
                }
            })();
            dubFfmpegLoadPromise.catch(() => { dubFfmpegLoadPromise = null; }); // lỗi/treo thì lần bấm sau được thử tải lại từ đầu, không kẹt mãi
            return dubFfmpegLoadPromise;
        }

        exportVideoBtn.addEventListener('click', async () => {
            exportVideoBtn.disabled = true;
            try {
                const ffmpeg = await loadDubFfmpeg((msg) => { exportStatus.textContent = msg; });

                exportStatus.textContent = 'Đang chuẩn bị âm thanh lồng tiếng…';
                const wavBlob = await buildDubbedAudioWav();

                exportStatus.textContent = 'Đang tải file video gốc…';
                const videoResp = await fetch(dubVideoUrl);
                if (!videoResp.ok) throw new Error('Không tải được video gốc (mã lỗi ' + videoResp.status + ')');
                const videoBuf = new Uint8Array(await videoResp.arrayBuffer());
                const wavBuf = new Uint8Array(await wavBlob.arrayBuffer());

                await ffmpeg.writeFile('input.mp4', videoBuf);
                await ffmpeg.writeFile('dub.wav', wavBuf);

                exportStatus.textContent = 'Đang ghép video — vui lòng chờ, đừng đóng tab này…';
                await ffmpeg.exec(['-i', 'input.mp4', '-i', 'dub.wav', '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-shortest', 'output.mp4']);

                const outData = await ffmpeg.readFile('output.mp4');
                downloadDubBlob(new Blob([outData.buffer], { type: 'video/mp4' }), 'long-tieng-video.mp4');
                exportStatus.textContent = 'Đã tải video hoàn chỉnh — hình gốc + giọng lồng tiếng. Đang quay về màn hình bắt đầu…';

                try { await ffmpeg.deleteFile('input.mp4'); await ffmpeg.deleteFile('dub.wav'); await ffmpeg.deleteFile('output.mp4'); }
                catch (e) { /* bỏ qua, chỉ là dọn bộ nhớ ảo tạm */ }
                setTimeout(returnToDubStartScreen, 1800);
            } catch (err) {
                exportStatus.textContent = 'Không ghép được video: ' + err.message + '. Nếu lỗi liên quan tới tải file video gốc, có thể do bucket B2 chưa bật CORS — liên hệ giảng viên để kiểm tra.';
            } finally {
                exportVideoBtn.disabled = false;
            }
        });

    })();
    // ===== KẾT THÚC LỒNG TIẾNG =====

    // =====================================================================
    // ===== BẮT ĐẦU: PODCAST — HỌC TỪ VỰNG BẰNG DICTATION QUA PODCAST =====
    // (mục "Từ vựng" > 🎧 Podcast)
    // Bảng Supabase "podcast_content" (nhiều dòng) lưu tên, link audio MP3 (Backblaze) +
    // danh sách đoạn script (mỗi đoạn: text tiếng Anh, thời điểm bắt đầu trong audio, bản
    // dịch tiếng Việt, câu hỏi trắc nghiệm tuỳ chọn). Xem file SQL "podcast_content_setup.sql".
    // Bảng "podcast_fill_progress" lưu MỖI Ô TRỐNG đã điền ĐÚNG của MỖI học viên (theo
    // từng giai đoạn 1/2) — dùng để: (1) mở khoá lần lượt từng đoạn + Giai đoạn 2,
    // (2) cộng điểm chăm chỉ (1đ/từ đúng ở Giai đoạn 1, 2đ/từ đúng ở Giai đoạn 2) trong
    // renderProfileAchievements() ở phía trên file này.
    // Mỗi đoạn LUÔN có đúng 5 chỗ trống (từ khoá) — nếu đoạn quá ngắn thì ít hơn. Học viên
    // phải điền đúng hết đoạn hiện tại mới được sang đoạn kế tiếp (trừ giảng viên xem thử —
    // giảng viên luôn được đi tự do, không bị khoá, theo đúng quy ước "giảng viên bỏ qua
    // khoá nội dung" đang áp dụng cho các mục khác trong app).
    // Nếu đoạn có nhập "Thời điểm bắt đầu" (mm:ss), audio sẽ tự phát đúng đoạn đó rồi tự
    // dừng khi hết đoạn (tới mốc thời gian của đoạn kế tiếp, hoặc hết bài với đoạn cuối) —
    // học viên bấm nút "🔁 Nghe lại đoạn này" để nghe lại bất cứ lúc nào.
    // Chỉ tài khoản trong TEACHER_EMAILS mới được thêm/sửa/xoá nội dung — quyền này
    // chặn ở CẢ giao diện lẫn RLS trên Supabase.
    // =====================================================================
    (function initPodcastFeature() {
        const podcastFolderCard = document.getElementById('podcast-folder-card');
        if (!podcastFolderCard) return;

        const vocabFolderGrid = document.getElementById('vocab-folder-grid');
        const podcastPanel    = document.getElementById('podcast-panel');
        const podcastBackBtn  = document.getElementById('podcast-back-btn');

        const listView      = document.getElementById('podcast-list-view');
        const listAdminBar  = document.getElementById('podcast-list-admin-bar');
        const addBtn        = document.getElementById('podcast-add-btn');
        const grid          = document.getElementById('podcast-grid');

        const detailView     = document.getElementById('podcast-detail-view');
        const detailBackBtn  = document.getElementById('podcast-detail-back-btn');
        const detailTitleEl  = document.getElementById('podcast-detail-title');
        const deleteBtn      = document.getElementById('podcast-delete-btn');

        const adminBar          = document.getElementById('podcast-admin-bar');
        const adminTitleInput   = document.getElementById('podcast-admin-title-input');
        const adminTitleSaveBtn = document.getElementById('podcast-admin-title-save-btn');
        const adminAudioInput   = document.getElementById('podcast-admin-audio-input');
        const adminAudioSaveBtn = document.getElementById('podcast-admin-audio-save-btn');
        const adminAudioStatus  = document.getElementById('podcast-admin-audio-status');
        const adminVideoInput   = document.getElementById('podcast-admin-video-input');
        const adminVideoSaveBtn = document.getElementById('podcast-admin-video-save-btn');
        const adminVideoStatus  = document.getElementById('podcast-admin-video-status');
        const adminResourceInput   = document.getElementById('podcast-admin-resource-input');
        const adminResourceSaveBtn = document.getElementById('podcast-admin-resource-save-btn');
        const adminResourceStatus  = document.getElementById('podcast-admin-resource-status');
        const importEnInput     = document.getElementById('podcast-admin-import-en');
        const importViInput     = document.getElementById('podcast-admin-import-vi');
        const importBtn         = document.getElementById('podcast-admin-import-btn');
        const importStatus      = document.getElementById('podcast-admin-import-status');
        const adminPhrasesInput   = document.getElementById('podcast-admin-phrases-input');
        const adminPhrasesSaveBtn = document.getElementById('podcast-admin-phrases-save-btn');
        const adminPhrasesStatus  = document.getElementById('podcast-admin-phrases-status');
        const segmentsAdminEl   = document.getElementById('podcast-admin-segments');
        const addSegmentBtn     = document.getElementById('podcast-admin-add-segment-btn');
        const segmentsStatus    = document.getElementById('podcast-admin-segments-status');

        const emptyMsg    = document.getElementById('podcast-empty-msg');
        const studentView = document.getElementById('podcast-student-view');

        const audioBoxEl   = document.getElementById('podcast-audio-box');
        const resourceLinkEl = document.getElementById('podcast-resource-link');
        const audioEl      = document.getElementById('podcast-player');
        const playSegBtn   = document.getElementById('podcast-play-seg-btn');
        const audioHintEl  = document.getElementById('podcast-audio-hint');

        const stage1Btn    = document.getElementById('podcast-stage1-btn');
        const stage2Btn    = document.getElementById('podcast-stage2-btn');
        const stageHint    = document.getElementById('podcast-stage-hint');
        const progressFill = document.getElementById('podcast-progress-fill');
        const progressText = document.getElementById('podcast-progress-text');
        const segPrevBtn   = document.getElementById('podcast-seg-prev');
        const segNextBtn   = document.getElementById('podcast-seg-next');
        const segIdxEl     = document.getElementById('podcast-seg-idx');
        const sentenceEl   = document.getElementById('podcast-sentence');
        const wordboxEl    = document.getElementById('podcast-wordbox');
        const checkBtn     = document.getElementById('podcast-check-btn');
        const feedbackEl         = document.getElementById('podcast-feedback');
        const quizBox         = document.getElementById('podcast-quiz-box');
        const quizQuestionEl  = document.getElementById('podcast-quiz-question');
        const quizOptionsEl   = document.getElementById('podcast-quiz-options');
        const quizFeedbackEl  = document.getElementById('podcast-quiz-feedback');

        // [MỚI] Panel "Luyện tập dịch cụm từ" — hiện sau khi hoàn thành toàn bộ podcast, CHỈ khi
        // giảng viên có nhập danh sách cụm từ khuyết tùy chỉnh (currentPodcast.customPhrases).
        const phrasePracticeEl      = document.getElementById('podcast-phrase-practice');
        const phraseIntroEl         = document.getElementById('podcast-phrase-intro');
        const phraseStartBtn        = document.getElementById('podcast-phrase-start-btn');
        const phraseIntroStatus     = document.getElementById('podcast-phrase-intro-status');
        const phraseQuizEl          = document.getElementById('podcast-phrase-quiz');
        const phraseProgressFill    = document.getElementById('podcast-phrase-progress-fill');
        const phraseProgressText    = document.getElementById('podcast-phrase-progress-text');
        const phraseViEl            = document.getElementById('podcast-phrase-vi');
        const phraseTargetHintEl    = document.getElementById('podcast-phrase-target-hint');
        const phraseAnswerInput     = document.getElementById('podcast-phrase-answer-input');
        const phraseCheckBtn        = document.getElementById('podcast-phrase-check-btn');
        const phraseFeedbackEl      = document.getElementById('podcast-phrase-feedback');
        const phraseNextBtn         = document.getElementById('podcast-phrase-next-btn');
        const phraseResultEl        = document.getElementById('podcast-phrase-result');
        const phraseResultText      = document.getElementById('podcast-phrase-result-text');
        const phraseRestartBtn      = document.getElementById('podcast-phrase-restart-btn');

        if (!podcastPanel || !detailView || !vocabFolderGrid) return;


        // [SỬA] Đổi từ cách khuyết theo TỈ LỆ số từ/dòng sang khuyết CỐ ĐỊNH đúng
        // BLANKS_PER_SEGMENT (4) từ cho MỖI "đoạn script" (đơn vị hiển thị gồm
        // LINES_PER_DISPLAY_SEGMENT dòng gộp lại) — chọn trên TOÀN BỘ các từ trong cả đoạn (nhiều
        // dòng), không còn chọn riêng từng dòng. Ưu tiên các từ vựng "hay"/khó hơn (coi như gần
        // mức B1 trở lên — xấp xỉ bằng độ dài từ, vì không có kho dữ liệu CEFR thật) và LOẠI HẲN
        // (không bao giờ khuyết) các từ quá dễ/thông dụng nằm trong POD_EASY_WORDS bên dưới (đại
        // từ nhân xưng, mạo từ, giới từ, liên từ, trợ động từ, vài trăm động từ/tính từ cơ bản
        // nhất...) — xem podPickChunkBlanks() và POD_EASY_WORDS bên dưới.
        const BLANKS_PER_SEGMENT = 4;
        const LINES_PER_DISPLAY_SEGMENT = 6; // gộp TỐI ĐA 6 câu/dòng thành 1 "đoạn transcript" cho học viên
        // [MỚI] Chốt đoạn SỚM HƠN (dù chưa đủ 6 câu) nếu tổng số từ trong đoạn đã vượt ngưỡng này —
        // để tránh trường hợp gặp câu tường thuật/trình bày rất dài, gộp đủ 6 câu sẽ ra 1 đoạn quá
        // dài khiến học viên nản. Một câu tự nó đã dài hơn ngưỡng vẫn được giữ nguyên làm 1 đoạn
        // riêng (không cắt ngang giữa câu) — xem podGroupIntoChunks() bên dưới.
        const WORDS_PER_SEGMENT_SOFT_CAP = 80;

        let PODCASTS = [];
        let currentPodcast = null;
        // [SỬA] currentSegments giờ là danh sách các "đoạn script" hiển thị cho học viên — mỗi
        // phần tử { index, lines }; "lines" là các dòng gốc đã xử lý sẵn { index, parts, blanks,
        // en, vi, quiz, startRaw }, index của dòng CHÍNH LÀ vị trí dòng đó trong toàn bộ script
        // (dùng làm khoá ổn định để lưu tiến độ điền đúng, không đổi khi cách gộp đoạn thay đổi).
        let currentSegments = [];
        let currentSegIndex = 0;
        let currentChunkQuiz = null; // câu hỏi trắc nghiệm (nếu có) của đoạn script đang hiện
        let currentStage = 1;       // 1 hoặc 2
        let stage1AllDone = false;  // toàn bộ ô trống Giai đoạn 1 của TOÀN BỘ podcast đang mở đã đúng hết chưa
        let progressRows = [];      // các dòng podcast_fill_progress của học viên cho podcast đang mở
        let selectedChipEl = null;  // chip đang được chọn (Giai đoạn 1), chờ bấm vào 1 ô trống để đặt
        let podBusy = false;        // chặn bấm "Kiểm tra" nhiều lần liên tiếp
        let podSegEndSec = null;    // mốc giây audio sẽ tự dừng (đoạn đang phát) — null = không tự dừng

        function escapeHtmlPod(str) {
            return String(str == null ? '' : str).replace(/[&<>"']/g, ch => ({
                '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
            }[ch]));
        }

        // ---- Âm thanh phản hồi đúng/sai (tự tạo bằng WebAudio, không cần file mp3 riêng) ----
        function podPlayTone(freq, delay, dur, type, vol) {
            try {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return;
                const ctx = podPlayTone._ctx || (podPlayTone._ctx = new AC());
                const osc = ctx.createOscillator(); const gain = ctx.createGain();
                osc.type = type || 'sine'; osc.frequency.value = freq;
                osc.connect(gain); gain.connect(ctx.destination);
                const t0 = ctx.currentTime + (delay || 0);
                gain.gain.setValueAtTime(0, t0);
                gain.gain.linearRampToValueAtTime(vol || 0.2, t0 + 0.02);
                gain.gain.linearRampToValueAtTime(0, t0 + (dur || 0.2));
                osc.start(t0); osc.stop(t0 + (dur || 0.2) + 0.02);
            } catch (e) { /* bỏ qua nếu trình duyệt không hỗ trợ WebAudio */ }
        }
        function podPlayCorrect() { podPlayTone(523.25, 0, 0.16, 'sine', 0.22); podPlayTone(659.25, 0.12, 0.16, 'sine', 0.22); podPlayTone(783.99, 0.24, 0.22, 'sine', 0.22); }
        function podPlayWrong()   { podPlayTone(180, 0, 0.18, 'square', 0.16); podPlayTone(140, 0.15, 0.22, 'square', 0.16); }

        // ---- Chuẩn hoá 1 từ để so sánh đáp án (bỏ dấu câu, hoa/thường) ----
        function podNormWord(s) {
            return String(s || '').toLowerCase().replace(/[^a-z0-9']/g, '');
        }

        // ---- Đổi "mm:ss" / "h:mm:ss" -> tổng số giây. Trả về null nếu rỗng/không hợp lệ. ----
        function podParseTimeToSec(str) {
            if (str == null || String(str).trim() === '') return null;
            const parts = String(str).trim().split(':').map(s => Number(s));
            if (parts.some(n => isNaN(n))) return null;
            if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
            if (parts.length === 2) return parts[0] * 60 + parts[1];
            if (parts.length === 1) return parts[0];
            return null;
        }
        // ---- Đổi ngược số giây -> "mm:ss" (hoặc "h:mm:ss" nếu >= 1 giờ), để hiển thị gợi ý ----
        function podFormatSec(sec) {
            if (sec == null || !isFinite(sec)) return '';
            sec = Math.max(0, Math.round(sec));
            const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
            const mm = String(m).padStart(2, '0'), ss = String(s).padStart(2, '0');
            return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
        }

        // ---- Số ngẫu nhiên "có thể lặp lại" (seeded) từ 1 chuỗi bất kỳ — để vị trí các ô
        // trống của 1 đoạn KHÔNG đổi mỗi lần render lại (giữ nguyên giữa Giai đoạn 1 và
        // Giai đoạn 2 — đúng yêu cầu "vẫn là các từ cũ" — và giữa các lần mở lại đoạn này). ----
        function podSeedFromString(str) {
            let h = 1779033703 ^ str.length;
            for (let i = 0; i < str.length; i++) {
                h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
                h = (h << 13) | (h >>> 19);
            }
            return function () {
                h = Math.imul(h ^ (h >>> 16), 2246822507);
                h = Math.imul(h ^ (h >>> 13), 3266489909);
                h ^= h >>> 16;
                return (h >>> 0) / 4294967296;
            };
        }

        // ---- Danh sách các từ QUÁ DỄ/THÔNG DỤNG (đại từ nhân xưng, mạo từ, giới từ, liên từ,
        // trợ động từ + vài trăm động từ/tính từ/trạng từ cơ bản nhất, xấp xỉ trình độ A1-A2) —
        // KHÔNG BAO GIỜ chọn các từ này làm chỗ trống, dù đúng vị trí ngẫu nhiên, vì học viên
        // hầu như ai cũng đã biết, khuyết vào không có tác dụng luyện từ vựng. Dùng Set để tra
        // nhanh, so khớp không phân biệt hoa/thường (xem podIsEasyWord() bên dưới). ----
        const POD_EASY_WORDS = new Set([
            // đại từ nhân xưng/sở hữu/phản thân
            'i','me','my','mine','myself','you','your','yours','yourself','yourselves',
            'he','him','his','himself','she','her','hers','herself','it','its','itself',
            'we','us','our','ours','ourselves','they','them','their','theirs','themselves',
            'this','that','these','those','who','whom','whose','which','what',
            // mạo từ, liên từ, giới từ cơ bản
            'a','an','the','and','but','or','nor','so','yet','because','although','though',
            'while','if','unless','since','than','as','in','on','at','to','for','of','with',
            'from','by','about','into','onto','over','under','above','below','between','among',
            'through','during','after','before','until','without','within','along','across',
            'behind','beside','near','off','out','up','down','around','not','no','yes',
            // trợ động từ/động từ khuyết thiếu
            'be','am','is','are','was','were','been','being','do','does','did','done',
            'have','has','had','having','will','would','shall','should','can','could','may','might','must',
            // vài trăm động từ cơ bản nhất (A1-A2)
            'go','goes','went','gone','going','get','gets','got','gotten','getting',
            'make','makes','made','making','come','comes','came','coming',
            'say','says','said','saying','see','sees','saw','seen','seeing',
            'know','knows','knew','known','knowing','want','wants','wanted','wanting',
            'look','looks','looked','looking','use','uses','used','using',
            'find','finds','found','finding','give','gives','gave','given','giving',
            'tell','tells','told','telling','ask','asks','asked','asking',
            'work','works','worked','working','seem','seems','seemed','seeming',
            'feel','feels','felt','feeling','try','tries','tried','trying',
            'leave','leaves','left','leaving','call','calls','called','calling',
            'put','puts','putting','mean','means','meant','meaning',
            'keep','keeps','kept','keeping','let','lets','letting',
            'begin','begins','began','begun','beginning','help','helps','helped','helping',
            'show','shows','showed','shown','showing','hear','hears','heard','hearing',
            'play','plays','played','playing','run','runs','ran','running',
            'move','moves','moved','moving','live','lives','lived','living',
            'bring','brings','brought','bringing','happen','happens','happened','happening',
            'write','writes','wrote','written','writing','sit','sits','sat','sitting',
            'stand','stands','stood','standing','lose','loses','lost','losing',
            'pay','pays','paid','paying','meet','meets','met','meeting',
            'set','sets','setting','learn','learns','learned','learnt','learning',
            'change','changes','changed','changing','lead','leads','led','leading',
            'watch','watches','watched','watching','follow','follows','followed','following',
            'stop','stops','stopped','stopping','speak','speaks','spoke','spoken','speaking',
            'read','reads','reading','add','adds','added','adding',
            'spend','spends','spent','spending','grow','grows','grew','grown','growing',
            'open','opens','opened','opening','walk','walks','walked','walking',
            'win','wins','won','winning','offer','offers','offered','offering',
            'remember','remembers','remembered','remembering','love','loves','loved','loving',
            'appear','appears','appeared','appearing','buy','buys','bought','buying',
            'wait','waits','waited','waiting','serve','serves','served','serving',
            'send','sends','sent','sending','expect','expects','expected','expecting',
            'build','builds','built','building','stay','stays','stayed','staying',
            'fall','falls','fell','fallen','falling','cut','cuts','cutting',
            'reach','reaches','reached','reaching','kill','kills','killed','killing',
            'remain','remains','remained','remaining','turn','turns','turned','turning',
            'start','starts','started','starting','need','needs','needed','needing',
            'like','likes','liked','liking','eat','eats','ate','eaten','eating',
            'drink','drinks','drank','drunk','drinking','sleep','sleeps','slept','sleeping',
            'talk','talks','talked','talking','walk',
            // vài chục tính từ/trạng từ/số từ cơ bản nhất
            'good','bad','big','small','new','old','first','last','long','great','little',
            'own','other','right','high','different','large','next','early','young','important',
            'few','same','able','also','just','now','then','here','there','very','really',
            'only','even','back','well','still','more','most','much','many','some','any','all',
            'one','two','three','four','five','six','seven','eight','nine','ten','today','tomorrow','yesterday'
        ]);
        function podIsEasyWord(core) {
            return POD_EASY_WORDS.has(String(core || '').toLowerCase());
        }

        // (dòng quá ngắn/không có từ hợp lệ vẫn hiển thị bình thường làm ngữ cảnh, không sao vì
        // các dòng sẽ được gộp lại ở podGroupIntoChunks rồi mới chọn từ khuyết CHO CẢ ĐOẠN — xem
        // podPickChunkBlanks() bên dưới). ----
        function podTokenizeLine(text) {
            const rawTokens = String(text || '').split(/(\s+)/);
            const parts = rawTokens.map(tok => {
                if (!tok || /^\s+$/.test(tok)) return { text: tok, isWord: false };
                const m = tok.match(/^([^a-zA-Z']*)([a-zA-Z][a-zA-Z'-]*)([^a-zA-Z']*)$/);
                if (!m) return { text: tok, isWord: false };
                return { isWord: true, lead: m[1], core: m[2], trail: m[3] };
            });
            return parts;
        }

        // [SỬA] Đổi tên podPrepareSegments -> podPrepareLines: mỗi phần tử trả về ứng với ĐÚNG 1
        // dòng do giảng viên nhập (có "vi"/"startRaw"/"quiz" riêng của dòng đó). Đây chưa phải là
        // đơn vị hiển thị cho học viên — xem podGroupIntoChunks() bên dưới để gộp thành đoạn script.
        // [SỬA] "blanks" giờ CHƯA được chọn ở bước này (mảng rỗng tạm thời) — việc chọn từ khuyết
        // chuyển sang chọn theo CẢ ĐOẠN SCRIPT sau khi gộp dòng, xem podGroupIntoChunks() +
        // podPickChunkBlanks() bên dưới.
        function podPrepareLines(rawSegments) {
            return (rawSegments || []).map((seg, i) => {
                const storedProgressIndex = Number(seg.progress_index);
                const progressIndex = Number.isSafeInteger(storedProgressIndex) && storedProgressIndex >= 0
                    ? storedProgressIndex
                    : i;
                return {
                    index: progressIndex,
                    en: seg.en || '',
                    vi: seg.vi || '',
                    speaker: seg.speaker || '', // [MỚI] tên người nói (tuỳ chọn) — chỉ hiển thị, không bị khuyết
                    startRaw: seg.start || '', // "mm:ss" do giảng viên nhập — dùng để đồng bộ audio
                    quiz: (seg.quiz && seg.quiz.question && Array.isArray(seg.quiz.options)) ? seg.quiz : null,
                    parts: podTokenizeLine(seg.en || ''),
                    blanks: []
                };
            });
        }

        // [SỬA] Gộp các "dòng" (câu) liên tiếp lại thành từng "đoạn transcript" hiển thị cho học
        // viên: gộp TỐI ĐA LINES_PER_DISPLAY_SEGMENT (6) câu, NHƯNG chốt đoạn SỚM HƠN nếu tổng số
        // từ đã vượt WORDS_PER_SEGMENT_SOFT_CAP (80) — dù chưa đủ 6 câu — để tránh đoạn quá dài khi
        // gặp câu tường thuật/trình bày dài. Một câu tự nó đã dài hơn ngưỡng vẫn được giữ nguyên
        // vẹn làm 1 đoạn riêng (không bao giờ cắt ngang giữa câu). Đoạn cuối cùng của cả script có
        // thể có ít hơn 6 câu nếu tổng số câu không chia hết. Sau khi chốt xong từng đoạn, chọn
        // LUÔN từ khuyết cho CẢ ĐOẠN đó (podPickChunkBlanks) — xem hàm đó bên dưới.
        function podGroupIntoChunks(lines) {
            const chunks = [];
            const list = lines || [];
            let current = [];
            let wordCount = 0;

            function closeCurrentChunk() {
                if (!current.length) return;
                const chunk = { index: chunks.length, lines: current };
                // [MỚI] Nếu giáo viên có nhập danh sách cụm từ khuyết tùy chỉnh cho podcast này,
                // dùng HẲN cơ chế đó (khuyết đúng cụm từ + hiện nghĩa) thay vì khuyết ngẫu nhiên.
                if (currentPodcast && currentPodcast.customPhrases && currentPodcast.customPhrases.length) {
                    podPickChunkCustomBlanks(chunk);
                } else {
                    podPickChunkBlanks(chunk);
                }
                chunks.push(chunk);
                current = [];
                wordCount = 0;
            }

            list.forEach(line => {
                const lineWordCount = line.parts.filter(p => p.isWord).length;
                const wouldOverflowLineCap = current.length >= LINES_PER_DISPLAY_SEGMENT;
                const wouldOverflowWordCap = current.length > 0 && (wordCount + lineWordCount) > WORDS_PER_SEGMENT_SOFT_CAP;
                if (wouldOverflowLineCap || wouldOverflowWordCap) closeCurrentChunk();
                current.push(line);
                wordCount += lineWordCount;
            });
            closeCurrentChunk();

            return chunks;
        }

        // Shared exact Stage 1 target for card and dashboard progress indicators.
        // Uses the same grouping and blank selection as the live lesson, including custom phrases.
        window.LDDPodcastProgressTools = {
            expectedStage1BlankCount: function (pod) {
                const previousPodcast = currentPodcast;
                const normalized = Object.assign({}, pod || {});
                normalized.customPhrases = Array.isArray(normalized.custom_phrases)
                    ? normalized.custom_phrases
                    : (Array.isArray(normalized.customPhrases) ? normalized.customPhrases : []);
                currentPodcast = normalized;
                try {
                    const lines = podPrepareLines(Array.isArray(normalized.segments) ? normalized.segments : []);
                    const chunks = podGroupIntoChunks(lines);
                    return chunks.reduce(function (total, chunk) {
                        return total + (chunk.lines || []).reduce(function (count, line) {
                            return count + (Array.isArray(line.blanks) ? line.blanks.length : 0);
                        }, 0);
                    }, 0);
                } catch (error) {
                    console.warn('Không thể tính số ô Podcast cần hoàn thành:', error);
                    return 0;
                } finally {
                    currentPodcast = previousPodcast;
                }
            }
        };
        // Chỉ bài What Do You Do on Weekends? (ID 16) áp dụng quy tắc đúng 4 ô cho mọi đoạn.
        // Giữ nguyên ngưỡng cũ cho các podcast đã có tiến độ, tránh thay đổi tọa độ ô đã lưu.
        const MAX_BLANKS_PER_SEGMENT = 12;
        function podBlanksTargetForChunk(totalWords) {
            if (Number(currentPodcast && currentPodcast.id) === 16) return BLANKS_PER_SEGMENT;
            if (totalWords <= WORDS_PER_SEGMENT_SOFT_CAP) return BLANKS_PER_SEGMENT;
            const scaled = Math.round(totalWords / 20);
            return Math.min(MAX_BLANKS_PER_SEGMENT, Math.max(BLANKS_PER_SEGMENT, scaled));
        }

        // Thêm các ô từ đơn còn thiếu sau khi đã ưu tiên cụm từ mục tiêu.
        // Chọn có trọng số và seed theo nội dung đoạn để vị trí ô ổn định giữa các lần mở.
        // Khi hết từ vựng khó, tiếp tục lấy từ thông dụng rồi đến từ ngắn để vẫn đủ 4 ô.
        function podAppendRandomWordBlanks(lines, slotsNeeded, seedText) {
            if (slotsNeeded <= 0) return 0;
            const candidates = [];
            (lines || []).forEach((line, lineListI) => {
                (line.parts || []).forEach((p, pi) => {
                    if (!p.isWord) return;
                    const covered = (line.blanks || []).some(b => {
                        const end = b.partEnd != null ? b.partEnd : b.partIndex;
                        return pi >= b.partIndex && pi <= end;
                    });
                    if (covered) return;
                    candidates.push({
                        lineListI,
                        partIndex: pi,
                        core: p.core,
                        easy: podIsEasyWord(p.core),
                        short: p.core.length < 3
                    });
                });
            });
            if (!candidates.length) return 0;

            const hardPool = candidates.filter(c => !c.easy && !c.short);
            const easyPool = candidates.filter(c => c.easy && !c.short);
            const shortPool = candidates.filter(c => c.short);
            const rand = podSeedFromString(String(seedText || '') + '|podcast-four-blanks');
            const picks = [];

            function takeWeighted(pool) {
                const remaining = pool.slice();
                while (picks.length < slotsNeeded && remaining.length) {
                    let totalWeight = 0;
                    for (const c of remaining) totalWeight += Math.max(1, c.core.length);
                    let threshold = rand() * totalWeight;
                    let chosenI = remaining.length - 1;
                    for (let i = 0; i < remaining.length; i++) {
                        threshold -= Math.max(1, remaining[i].core.length);
                        if (threshold <= 0) { chosenI = i; break; }
                    }
                    picks.push(remaining[chosenI]);
                    remaining.splice(chosenI, 1);
                }
            }

            takeWeighted(hardPool);
            takeWeighted(easyPool);
            takeWeighted(shortPool);

            picks
                .sort((a, b) => (a.lineListI - b.lineListI) || (a.partIndex - b.partIndex))
                .forEach(c => {
                    lines[c.lineListI].blanks.push({ partIndex: c.partIndex, answer: c.core });
                });
            return picks.length;
        }

        // Chọn từ khuyết ngẫu nhiên theo cơ chế lịch sử cho các podcast không có cụm từ tùy chỉnh.
        // Giữ nguyên seed, trọng số và cách dự phòng để không làm lệch tiến độ đã lưu của bài cũ.
        function podPickChunkBlanks(chunk) {
            const lines = chunk.lines || [];
            lines.forEach(line => { line.blanks = []; });

            const candidates = [];
            let totalWords = 0;
            lines.forEach((line, lineListI) => {
                line.parts.forEach((p, pi) => {
                    if (!p.isWord) return;
                    totalWords++;
                    if (p.core.length < 3) return;
                    candidates.push({ lineListI, partIndex: pi, core: p.core, easy: podIsEasyWord(p.core) });
                });
            });
            if (!candidates.length) return;

            const hardPool = candidates.filter(c => !c.easy);
            const pool = hardPool.length ? hardPool : candidates;
            const wantBlanks = Math.min(pool.length, podBlanksTargetForChunk(totalWords));

            const seedText = lines.map(l => l.en).join(' \n ');
            const rand = podSeedFromString(seedText);
            const weightOf = c => c.core.length;
            const remaining = pool.slice();
            const picks = [];
            while (picks.length < wantBlanks && remaining.length) {
                let totalWeight = 0;
                for (const c of remaining) totalWeight += weightOf(c);
                let threshold = rand() * totalWeight;
                let chosenI = remaining.length - 1;
                for (let i = 0; i < remaining.length; i++) {
                    threshold -= weightOf(remaining[i]);
                    if (threshold <= 0) { chosenI = i; break; }
                }
                picks.push(remaining[chosenI]);
                remaining.splice(chosenI, 1);
            }

            picks
                .sort((a, b) => (a.lineListI - b.lineListI) || (a.partIndex - b.partIndex))
                .forEach(c => { lines[c.lineListI].blanks.push({ partIndex: c.partIndex, answer: c.core }); });
        }

        // [MỚI] Tìm 1 CỤM TỪ (có thể nhiều từ) trong "parts" (đã tách theo podTokenizeLine) của
        // 1 dòng — so khớp TỪNG TỪ, không phân biệt hoa/thường, khớp Y HỆT (không xử lý chia
        // thì/số nhiều, giáo viên cần gõ đúng dạng xuất hiện trong transcript). Trả về
        // {partStart, partEnd} (chỉ số "part" ĐẦU và CUỐI của cụm, bao gồm cả 2 đầu) hoặc null
        // nếu không tìm thấy.
        function podFindPhraseSpanInParts(parts, phrase) {
            const phraseWords = String(phrase || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
            if (!phraseWords.length) return null;
            const wordIdxList = [];
            const normWords = [];
            parts.forEach((p, i) => {
                if (p.isWord) { wordIdxList.push(i); normWords.push(p.core.toLowerCase()); }
            });
            for (let start = 0; start <= normWords.length - phraseWords.length; start++) {
                let ok = true;
                for (let j = 0; j < phraseWords.length; j++) {
                    if (normWords[start + j] !== phraseWords[j]) { ok = false; break; }
                }
                if (ok) {
                    return { partStart: wordIdxList[start], partEnd: wordIdxList[start + phraseWords.length - 1] };
                }
            }
            return null;
        }

        // Ưu tiên các cụm từ do giáo viên chọn, sau đó bổ sung từ đơn cho đủ đúng 4 ô.
        // Mỗi cụm từ nhiều tiếng vẫn chỉ tính là MỘT ô; không để cụm vượt số ô của đoạn.
        function podPickChunkCustomBlanks(chunk) {
            const lines = chunk.lines || [];
            lines.forEach(line => { line.blanks = []; });

            // Giữ nguyên cơ chế của các podcast cũ đã có tiến độ: chỉ khuyết cụm từ giáo viên chọn.
            if (Number(currentPodcast && currentPodcast.id) !== 16) {
                (currentPodcast.customPhrases || []).forEach(cp => {
                    lines.forEach(line => {
                        const span = podFindPhraseSpanInParts(line.parts, cp.phrase);
                        if (!span) return;
                        const overlaps = line.blanks.some(b => {
                            const end = b.partEnd != null ? b.partEnd : b.partIndex;
                            return !(span.partEnd < b.partIndex || span.partStart > end);
                        });
                        if (overlaps) return;
                        const answer = line.parts.slice(span.partStart, span.partEnd + 1)
                            .map((x, i, arr) => {
                                if (!x.isWord) return x.text;
                                let t = x.core;
                                if (i > 0) t = x.lead + t;
                                if (i < arr.length - 1) t = t + x.trail;
                                return t;
                            }).join('');
                        line.blanks.push({ partIndex: span.partStart, partEnd: span.partEnd, answer, meaning: cp.meaning });
                    });
                });
                lines.forEach(line => line.blanks.sort((a, b) => a.partIndex - b.partIndex));
                return;
            }

            const totalWords = lines.reduce((sum, line) =>
                sum + line.parts.filter(p => p.isWord).length, 0);
            const target = podBlanksTargetForChunk(totalWords);
            let selectedPhraseCount = 0;

            for (const cp of (currentPodcast.customPhrases || [])) {
                if (selectedPhraseCount >= target) break;
                for (const line of lines) {
                    if (selectedPhraseCount >= target) break;
                    const span = podFindPhraseSpanInParts(line.parts, cp.phrase);
                    if (!span) continue;
                    const overlaps = line.blanks.some(b => {
                        const end = b.partEnd != null ? b.partEnd : b.partIndex;
                        return !(span.partEnd < b.partIndex || span.partStart > end);
                    });
                    if (overlaps) continue;

                    const answer = line.parts.slice(span.partStart, span.partEnd + 1)
                        .map((x, i, arr) => {
                            if (!x.isWord) return x.text;
                            let t = x.core;
                            if (i > 0) t = x.lead + t;
                            if (i < arr.length - 1) t = t + x.trail;
                            return t;
                        }).join('');
                    line.blanks.push({
                        partIndex: span.partStart,
                        partEnd: span.partEnd,
                        answer,
                        meaning: cp.meaning
                    });
                    selectedPhraseCount++;
                }
            }

            const seedText = lines.map(l => l.en).join(' \n ');
            podAppendRandomWordBlanks(lines, target - selectedPhraseCount, seedText);
            lines.forEach(line => line.blanks.sort((a, b) => a.partIndex - b.partIndex));
        }

        // Parse only supported YouTube URL formats; do not accept arbitrary iframe hosts.
        function parsePodcastYoutubeId(value) {
            try {
                const url = new URL(String(value || '').trim());
                const host = url.hostname.toLowerCase().replace(/^www\./, '');
                let id = '';
                if (host === 'youtu.be') {
                    id = url.pathname.split('/').filter(Boolean)[0] || '';
                } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
                    id = url.searchParams.get('v') || '';
                    if (!id) {
                        const match = url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{11})(?:\/|$)/);
                        if (match) id = match[1];
                    }
                }
                return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : '';
            } catch (_) { return ''; }
        }

        // YouTube remains a source reference for the teacher-authored lesson.
        // Students use the same native MP3 player as every existing LDD podcast.
        function renderPodcastResourceLink(podcast) {
            const resourceUrl = String((podcast && podcast.resource_url) || '').trim();
            let safeResourceUrl = '';
            try {
                const parsed = new URL(resourceUrl);
                if (parsed.protocol === 'https:') safeResourceUrl = parsed.href;
            } catch (_) {}

            if (resourceLinkEl) {
                resourceLinkEl.style.display = safeResourceUrl ? '' : 'none';
                if (safeResourceUrl) resourceLinkEl.href = safeResourceUrl;
                else resourceLinkEl.removeAttribute('href');
            }
        }

        // ================= SUPABASE: TẢI / LƯU / XOÁ NỘI DUNG =================
        async function loadPodcastsFromDB() {
            const { data, error } = await sb.from('podcast_content').select('*').order('id', { ascending: true });
            if (error) throw error;
            PODCASTS = data || [];
        }
        async function createPodcastDB() {
            const payload = { title: 'Podcast mới (bấm vào tiêu đề để đổi tên)', audio_url: '', segments: [], created_by: currentEmail };
            const { data, error } = await sb.from('podcast_content').insert(payload).select().single();
            if (error) throw error;
            return data;
        }
        async function deletePodcastDB(id) {
            const { error } = await sb.from('podcast_content').delete().eq('id', id);
            if (error) throw error;
        }
        async function savePodcastContent() {
            if (!currentPodcast) return false;
            try {
                const { error } = await sb.from('podcast_content').update({
                    title: currentPodcast.title,
                    audio_url: currentPodcast.audio_url,
                    segments: currentPodcast.segments,
                    custom_phrases: currentPodcast.customPhrases || [], // [MỚI] danh sách cụm từ khuyết tùy chỉnh
                    video_url: currentPodcast.video_url || null,
                    resource_url: currentPodcast.resource_url || null
                }).eq('id', currentPodcast.id);
                if (error) throw error;
                return true;
            } catch (err) {
                console.error('Lỗi khi lưu nội dung podcast:', err.message);
                return false;
            }
        }

        // ================= DANH SÁCH PODCAST =================
        async function renderPodcastGrid() {
            grid.innerHTML = Array.from({ length: 4 }, () =>
                '<div class="ldd-podcast-card-skeleton" aria-hidden="true">' +
                    '<div class="ldd-skeleton-art ldd-skeleton"></div>' +
                    '<div class="ldd-skeleton-line is-title ldd-skeleton"></div>' +
                    '<div class="ldd-skeleton-line is-meta ldd-skeleton"></div>' +
                '</div>'
            ).join('');
            try {
                await loadPodcastsFromDB();
            } catch (err) {
                grid.innerHTML = '<p class="grammar-empty-msg">Lỗi tải danh sách: ' + escapeHtmlPod(err.message) + '</p>';
                return;
            }
            grid.innerHTML = '';
            if (!PODCASTS.length) {
                grid.innerHTML = '<p class="grammar-empty-msg">' +
                    (isTeacher ? 'Chưa có podcast nào — bấm "➕ Thêm podcast mới" ở trên để tạo.' : 'Giảng viên chưa thêm podcast nào.') +
                    '</p>';
                return;
            }
            PODCASTS.forEach((p, index) => {
                const card = document.createElement('div');
                card.className = 'folder-card ldd-podcast-card';
                card.dataset.id = String(p.id);
                card.dataset.artTheme = String(index % 5);
                card.setAttribute('role', 'button');
                card.tabIndex = 0;
                card.setAttribute('aria-label', 'Mở podcast ' + String(p.title || 'Podcast'));

                const segCount = Array.isArray(p.segments) ? p.segments.length : 0;
                const art = document.createElement('div');
                art.className = 'ldd-podcast-art';
                art.setAttribute('aria-hidden', 'true');

                const artTop = document.createElement('div');
                artTop.className = 'ldd-podcast-art-top';
                const brand = document.createElement('span');
                brand.className = 'ldd-podcast-art-brand';
                brand.textContent = 'LDD ENGLISH';
                const format = document.createElement('span');
                format.className = 'ldd-podcast-art-format';
                format.textContent = 'PODCAST';
                artTop.append(brand, format);

                const visual = document.createElement('div');
                visual.className = 'ldd-podcast-art-visual';
                const disc = document.createElement('span');
                disc.className = 'ldd-podcast-art-disc';
                disc.textContent = '♫';
                const waveform = document.createElement('span');
                waveform.className = 'ldd-podcast-waveform';
                const waveHeights = [24, 42, 64, 38, 82, 54, 96, 48, 72, 34, 60, 88, 44, 68, 28];
                waveHeights.forEach(height => {
                    const bar = document.createElement('i');
                    bar.style.setProperty('--wave-height', height + '%');
                    waveform.appendChild(bar);
                });
                visual.append(disc, waveform);

                const artFooter = document.createElement('div');
                artFooter.className = 'ldd-podcast-art-footer';
                artFooter.textContent = 'LISTEN  ·  LEARN  ·  GROW';
                art.append(artTop, visual, artFooter);

                const copy = document.createElement('div');
                copy.className = 'ldd-podcast-card-copy';
                const title = document.createElement('strong');
                title.className = 'ldd-podcast-card-title';
                title.textContent = String(p.title || 'Podcast');
                const meta = document.createElement('small');
                meta.className = 'ldd-podcast-card-meta';
                meta.textContent = segCount
                    ? segCount + ' đoạn nghe  ·  Luyện nghe & dictation'
                    : 'Luyện nghe & dictation';
                copy.append(title, meta);

                card.append(art, copy);
                card.addEventListener('click', () => openPodcast(p));
                card.addEventListener('keydown', event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        openPodcast(p);
                    }
                });
                grid.appendChild(card);
            });
        }

        function showListView() {
            listView.style.display = '';
            detailView.style.display = 'none';
            currentPodcast = null;
            podStopAudio();
        }

        podcastFolderCard.addEventListener('click', async () => {
            vocabFolderGrid.style.display = 'none';
            podcastPanel.style.display = 'block';
            listAdminBar.style.display = isTeacher ? '' : 'none';
            showListView();
            await renderPodcastGrid();
        });
        podcastBackBtn.addEventListener('click', () => {
            podStopAudio();
            podcastPanel.style.display = 'none';
            vocabFolderGrid.style.display = '';
        });
        detailBackBtn.addEventListener('click', () => {
            showListView();
            renderPodcastGrid();
        });

        addBtn.addEventListener('click', async () => {
            if (!isTeacher) return;
            addBtn.disabled = true;
            try {
                const created = await createPodcastDB();
                await openPodcast(created);
            } catch (err) {
                alert('Không tạo được podcast mới: ' + err.message);
            } finally {
                addBtn.disabled = false;
            }
        });

        deleteBtn.addEventListener('click', async () => {
            if (!isTeacher || !currentPodcast) return;
            if (!confirm('Xoá hẳn podcast "' + currentPodcast.title + '"? Không thể hoàn tác.')) return;
            try {
                await deletePodcastDB(currentPodcast.id);
                showListView();
                await renderPodcastGrid();
            } catch (err) {
                alert('Xoá thất bại: ' + err.message);
            }
        });

// ================= MỞ 1 PODCAST =================
        async function openPodcast(p) {
            currentPodcast = p;

            // [MỚI] Chuẩn hoá danh sách cụm từ khuyết tùy chỉnh — nếu cột "custom_phrases" chưa
            // tồn tại trên Supabase (chưa chạy file SQL setup) thì p.custom_phrases sẽ là
            // undefined, coi như mảng rỗng (dùng cơ chế khuyết ngẫu nhiên mặc định, không lỗi).
            currentPodcast.customPhrases = Array.isArray(p.custom_phrases) ? p.custom_phrases : [];
            detailTitleEl.textContent = p.title;
            listView.style.display = 'none';
            detailView.style.display = '';
            deleteBtn.style.display = isTeacher ? '' : 'none';
            adminBar.style.display = isTeacher ? '' : 'none';
            // [MỚI] Mở podcast MỚI thì luôn reset panel "Luyện tập dịch cụm từ" về trạng thái ẩn
            // ban đầu (tránh còn hiện trạng thái luyện tập dở của podcast đã xem trước đó).
            phrasePracticeEl.style.display = 'none';
            phraseQuizEl.style.display = 'none';
            phraseResultEl.style.display = 'none';
            phraseIntroEl.style.display = 'block';
            phraseIntroStatus.textContent = '';

            if (isTeacher) {
                adminTitleInput.value = p.title || '';
                adminAudioInput.value = p.audio_url || '';
                adminVideoInput.value = p.video_url || '';
                adminResourceInput.value = p.resource_url || '';
                adminPhrasesInput.value = currentPodcast.customPhrases.map(cp => cp.phrase + ' = ' + cp.meaning).join('\n');
                renderAdminSegments();
            }

            renderPodcastResourceLink(p);
            podStopAudio();
            if (p.audio_url) {
                audioEl.src = p.audio_url;
                audioEl.load();
            } else {
                audioEl.removeAttribute('src');
            }

            const hasSegments = Array.isArray(p.segments) && p.segments.length > 0;
            emptyMsg.textContent = hasSegments
                ? ''
                : 'Giảng viên chưa cập nhật nội dung podcast cho phần này.';
            emptyMsg.style.display = hasSegments ? 'none' : 'block';
            studentView.style.display = hasSegments ? '' : 'none';
            if (!hasSegments) return;

            currentSegments = podGroupIntoChunks(podPrepareLines(p.segments));
            currentSegIndex = 0;
            currentStage = 1;
            selectedChipEl = null;
            await loadProgressForPodcast();
            renderStageButtons();
            if (stage1AllDone && !isTeacher && currentUserId) {
                const completedKeys = new Set(progressRows.filter(r => Number(r.stage) === 1)
                    .map(r => String(r.segment_index) + ':' + String(r.blank_index)));
                document.dispatchEvent(new CustomEvent('ldd:podcast-stage1-completed', {
                    detail: {
                        podcastId: String(currentPodcast.id),
                        userId: String(currentUserId),
                        expectedBlankCount: podTotalBlanksAllSegments(),
                        completedBlankCount: completedKeys.size
                    }
                }));
            }
            renderSegment();

            // Audio is not generated here; the native player only uses p.audio_url.

        }

        // ================= TIẾN ĐỘ (điểm chăm chỉ) =================
        // Bảng "podcast_fill_progress": mỗi dòng = 1 Ô TRỐNG đã điền ĐÚNG của 1 học viên, ở
        // 1 giai đoạn cụ thể (1 hoặc 2). Ghi qua upsert (khoá duy nhất user_id+podcast_id+
        // segment_index+blank_index+stage) nên điền đúng lại lần nữa KHÔNG cộng điểm thêm
        // (idempotent) — đúng tinh thần "1 điểm chăm chỉ / mỗi từ đúng", không phải mỗi lượt bấm.
        async function loadProgressForPodcast() {
            progressRows = [];
            if (!currentUserId || !currentPodcast) { recomputeStage1Done(); return; }
            try {
                const { data, error } = await sb.from('podcast_fill_progress')
                    .select('segment_index, blank_index, stage')
                    .eq('user_id', currentUserId)
                    .eq('podcast_id', currentPodcast.id);
                if (error) throw error;
                progressRows = data || [];
            } catch (err) {
                console.error('Lỗi khi tải tiến độ podcast (có thể do bảng "podcast_fill_progress" chưa được tạo):', err.message);
            }
            recomputeStage1Done();
        }

        function isBlankDone(segIndex, blankIndex, stage) {
            return progressRows.some(r => r.segment_index === segIndex && r.blank_index === blankIndex && r.stage === stage);
        }

        function podTotalBlanksAllSegments() {
            return currentSegments.reduce((sum, c) => sum + c.lines.reduce((s, l) => s + l.blanks.length, 0), 0);
        }

        function recomputeStage1Done() {
            const totalBlanks = podTotalBlanksAllSegments();
            if (!totalBlanks) { stage1AllDone = false; return; }
            const completed = new Set();
            progressRows.forEach(r => {
                if (Number(r.stage) === 1) {
                    completed.add(String(r.segment_index) + ':' + String(r.blank_index));
                }
            });
            stage1AllDone = completed.size >= totalBlanks;
        }

        // Trả về true nếu đây là lần ĐẦU TIÊN ô này được ghi đúng (mới thực sự cộng điểm).
        async function markBlankDone(segIndex, blankIndex, stage) {
            if (isBlankDone(segIndex, blankIndex, stage)) return false;
            const savedRow = { segment_index: segIndex, blank_index: blankIndex, stage };
            if (!currentUserId || isTeacher) {
                progressRows.push(savedRow);
                recomputeStage1Done();
                return true; // Xem thử / phiên chưa đăng nhập
            }
            try {
                const { error } = await sb.from('podcast_fill_progress').upsert({
                    user_id: currentUserId,
                    podcast_id: currentPodcast.id,
                    segment_index: segIndex,
                    blank_index: blankIndex,
                    stage: stage,
                    created_at: new Date().toISOString()
                }, { onConflict: 'user_id,podcast_id,segment_index,blank_index,stage' });
                if (error) throw error;
                // Only committed server progress may unlock the next stage.
                progressRows.push(savedRow);
                recomputeStage1Done();
                if (Number(stage) === 1 && stage1AllDone && currentPodcast && currentUserId) {
                    const completedKeys = new Set(progressRows.filter(r => Number(r.stage) === 1)
                        .map(r => String(r.segment_index) + ':' + String(r.blank_index)));
                    document.dispatchEvent(new CustomEvent('ldd:podcast-stage1-completed', {
                        detail: {
                            podcastId: String(currentPodcast.id),
                            userId: String(currentUserId),
                            expectedBlankCount: podTotalBlanksAllSegments(),
                            completedBlankCount: completedKeys.size
                        }
                    }));
                }
                return true;
            } catch (err) {
                console.error('Lỗi khi lưu tiến độ podcast:', err.message);
                if (window.vocabTap && window.vocabTap.toast) {
                    window.vocabTap.toast('⚠️ Chưa lưu được câu trả lời Podcast. Hãy kiểm tra kết nối rồi thử lại.', 'info');
                }
                return false;
            }
        }

        // [SỬA] "seg" giờ là 1 đoạn script (gồm nhiều dòng) — coi là điền xong khi TẤT CẢ chỗ
        // trống của TẤT CẢ các dòng bên trong đều đã đúng (mỗi dòng dùng đúng chỉ số ổn định
        // "line.index" của nó để tra/lưu tiến độ, không phụ thuộc cách gộp đoạn).
        function podChunkBlankCount(chunk) {
            return (chunk && Array.isArray(chunk.lines) ? chunk.lines : []).reduce((total, line) => {
                return total + (Array.isArray(line.blanks) ? line.blanks.length : 0);
            }, 0);
        }

        // A blank-free chunk is readable/listenable content, not a completed exercise.
        // Keep that distinction separate from navigation so learners can still move on.
        function podChunkAllBlanksDone(chunk, stage) {
            const blankCount = podChunkBlankCount(chunk);
            return blankCount > 0 && chunk.lines.every(line =>
                line.blanks.every((b, bi) => isBlankDone(line.index, bi, stage))
            );
        }

        function podChunkCanAdvance(chunk, stage) {
            return podChunkBlankCount(chunk) === 0 || podChunkAllBlanksDone(chunk, stage);
        }

        // ================= GIAI ĐOẠN 1 / 2 =================
        function renderStageButtons() {
            stage1Btn.classList.toggle('active', currentStage === 1);
            stage2Btn.classList.toggle('active', currentStage === 2);
            stage2Btn.classList.toggle('pod-stage-locked', !stage1AllDone && !isTeacher);
            stage2Btn.innerHTML = (stage1AllDone || isTeacher)
                ? 'Giai đoạn 2<br><small>Tự điền (ẩn box)</small>'
                : 'Giai đoạn 2 🔒<br><small>Tự điền (ẩn box)</small>';
            stageHint.style.display = (stage1AllDone || isTeacher) ? 'none' : '';
        }
        stage1Btn.addEventListener('click', () => {
            if (currentStage === 1) return;
            currentStage = 1;
            selectedChipEl = null;
            renderStageButtons();
            renderSegment();
        });
        stage2Btn.addEventListener('click', () => {
            if (!stage1AllDone && !isTeacher) {
                if (window.vocabTap && window.vocabTap.toast) {
                    window.vocabTap.toast('🔒 Hoàn thành đúng hết Giai đoạn 1 để mở khoá Giai đoạn 2 nhé!', 'info');
                }
                return;
            }
            if (currentStage === 2) return;
            currentStage = 2;
            selectedChipEl = null;
            renderStageButtons();
            renderSegment();
        });

        // ================= PHÁT AUDIO ĐÚNG ĐOẠN + TỰ DỪNG =================
        function podStopAudio() {
            podSegEndSec = null;
            try { audioEl.pause(); } catch (e) {}
        }
        // Thời điểm bắt đầu của 1 đoạn script = thời điểm bắt đầu của DÒNG ĐẦU TIÊN bên trong nó
        // có nhập "Thời điểm bắt đầu" (thường là dòng đầu tiên của đoạn, vì admin nhập giờ cho
        // từng dòng riêng).
        function podChunkStartSec(chunk) {
            for (const line of chunk.lines) {
                const t = podParseTimeToSec(line.startRaw);
                if (t != null) return t;
            }
            return null;
        }
        // Tìm mốc giây audio sẽ dừng lại: mốc bắt đầu của DÒNG đầu tiên (ở các đoạn script kế
        // tiếp) GẦN NHẤT có nhập thời gian (bỏ qua các dòng ở giữa chưa nhập); nếu không còn
        // đoạn/dòng nào có thời gian phía sau, dừng ở hết bài (audio.duration), hoặc không tự
        // dừng nếu chưa rõ thời lượng bài. Nhờ vậy audio LUÔN tự dừng đúng ranh giới 1 "đoạn
        // script" (dù đoạn đó gồm 1 hay nhiều dòng gộp lại), rồi chờ học viên bấm "Đoạn sau" mới
        // phát tiếp — đúng yêu cầu "nói xong 1 đoạn thì tự động dừng".
        function podGetSegEndSec(fromChunkIndex) {
            const dur = audioEl.duration;
            const hasDur = isFinite(dur) && dur > 0;
            for (let ci = fromChunkIndex + 1; ci < currentSegments.length; ci++) {
                for (const line of currentSegments[ci].lines) {
                    const t = podParseTimeToSec(line.startRaw);
                    if (t != null) {
                        // [MỚI] Phát thêm 4 giây SAU mốc bắt đầu của đoạn kế tiếp rồi mới dừng
                        // (thay vì dừng đột ngột ngay khi vừa hết dòng transcript cuối của đoạn
                        // hiện tại) — giới hạn không vượt quá tổng thời lượng audio nếu đã biết.
                        const withBuffer = t + 4;
                        return hasDur ? Math.min(withBuffer, dur) : withBuffer;
                    }
                }
            }
            return hasDur ? dur : null;
        }
        function podPlayCurrentSegment() {
            if (!currentPodcast || !currentPodcast.audio_url) return;
            const chunk = currentSegments[currentSegIndex];
            const startSec = podChunkStartSec(chunk);
            if (startSec == null) return;
            podSegEndSec = podGetSegEndSec(currentSegIndex);
            try {
                audioEl.currentTime = startSec;
                const p = audioEl.play();
                if (p && p.catch) p.catch(() => { /* trình duyệt chặn autoplay -> học viên tự bấm nút để phát */ });
            } catch (e) { /* bỏ qua nếu audio chưa sẵn sàng */ }
        }
        audioEl.addEventListener('timeupdate', () => {
            if (podSegEndSec != null && audioEl.currentTime >= podSegEndSec - 0.05) {
                audioEl.pause();
                podSegEndSec = null;
            }
        });
        // Nút "🔁 Nghe lại đoạn này" — phát lại TỪ ĐẦU đoạn script đang hiện (dùng lại đúng logic
        // podPlayCurrentSegment ở trên nên vẫn tự dừng đúng cuối đoạn).
        playSegBtn.addEventListener('click', () => podPlayCurrentSegment());

        function updateAudioBox() {
            const hasAudio = !!(currentPodcast && String(currentPodcast.audio_url || '').trim());
            audioBoxEl.style.display = hasAudio ? '' : 'none';
            if (!hasAudio) return;
            const chunk = currentSegments[currentSegIndex];
            const startSec = podChunkStartSec(chunk);
            playSegBtn.disabled = (startSec == null);
            audioHintEl.textContent = (startSec == null)
                ? 'Đoạn này chưa có "Thời điểm bắt đầu" — giảng viên cần nhập ở khung quản trị để đồng bộ audio.'
                : '';
        }

        // ================= HIỂN THỊ 1 ĐOẠN SCRIPT (gồm 1 hoặc nhiều dòng) =================
        function podDoneBlanksForStage(stage) {
            return progressRows.filter(r => r.stage === stage).length;
        }
        function renderProgressBar() {
            const total = podTotalBlanksAllSegments();
            const done = podDoneBlanksForStage(currentStage);
            const pct = total ? Math.round((done / total) * 100) : 0;
            progressFill.style.width = pct + '%';
            progressText.textContent = done + '/' + total + ' ô trống đúng (Giai đoạn ' + currentStage + ')';
        }

        // Dựng HTML cho 1 DÒNG bên trong đoạn script hiện tại — "lineI" là vị trí của dòng đó
        // TRONG đoạn script đang hiện (0, 1, 2...), dùng để gắn vào data-line-i của mỗi ô trống
        // (để lúc chấm điểm/đặt-rút từ biết ô đó thuộc dòng nào). "line.index" (khác với lineI)
        // là chỉ số ổn định của dòng trong toàn bộ script, dùng để lưu/tra tiến độ.
        function podBuildLineHtml(line, lineI, stage) {
            const wrapFn = (window.vocabTap && window.vocabTap.wrap) ? window.vocabTap.wrap : escapeHtmlPod;
            const blankByPart = {};
            line.blanks.forEach((b, bi) => { blankByPart[b.partIndex] = bi; });

            let html = '';
            let pi = 0;
            while (pi < line.parts.length) {
                const p = line.parts[pi];
                if (!p.isWord) { html += escapeHtmlPod(p.text); pi++; continue; }
                if (blankByPart.hasOwnProperty(pi)) {
                    const bi = blankByPart[pi];
                    const b = line.blanks[bi];
                    // [MỚI] "partEnd" chỉ có ở chỗ trống CỤM TỪ TÙY CHỈNH (nhiều "part" gộp lại) —
                    // chỗ trống ngẫu nhiên (1 từ) như cũ không có "partEnd", coi như partEnd = pi.
                    const partEnd = (b.partEnd != null) ? b.partEnd : pi;
                    const done = isBlankDone(line.index, bi, stage);
                    const firstPart = line.parts[pi];
                    const lastPart = line.parts[partEnd];
                    const answer = b.answer; // đã ghép sẵn đúng nguyên văn từ podPickChunkBlanks/podPickChunkCustomBlanks
                    // [MỚI] Nghĩa tiếng Việt gợi ý (chỉ có ở chỗ trống cụm từ tùy chỉnh) — LUÔN hiện
                    // cạnh ô trống, kể cả TRƯỚC khi điền đúng, vì đây là gợi ý giúp học viên biết
                    // cần nghe/điền cụm nào (khác với chỗ trống ngẫu nhiên — không có gợi ý nghĩa).
                    const meaningHint = b.meaning ? ` <span class="pod-blank-meaning">(${escapeHtmlPod(b.meaning)})</span>` : '';

                    html += escapeHtmlPod(firstPart.lead);
                    if (done) {
                        // [MỚI] Từ khuyết ĐÃ điền đúng (kết quả đã hiện ra) thì cho bấm vào tra
                        // nghĩa như từ thường (dùng lại wrapFn/window.vocabTap ở trên) — từ khuyết
                        // CHƯA điền/CHƯA chấm đúng thì không bọc tappable-word, nên không tra được.
                        html += `<span class="pod-blank pod-blank-correct" data-line-i="${lineI}" data-blank-i="${bi}">${wrapFn(answer)}</span>`;
                    } else if (stage === 1) {
                        html += `<span class="pod-blank" data-line-i="${lineI}" data-blank-i="${bi}" data-answer="${escapeHtmlPod(answer)}">＿＿＿</span>${meaningHint}`;
                    } else {
                        const widthCh = Math.max(answer.length + 2, 4);
                        html += `<input type="text" class="pod-blank-input" data-line-i="${lineI}" data-blank-i="${bi}" data-answer="${escapeHtmlPod(answer)}" style="width:${widthCh}ch" autocomplete="off" autocapitalize="off" spellcheck="false">${meaningHint}`;
                    }
                    html += escapeHtmlPod(lastPart.trail);
                    pi = partEnd + 1;
                } else {
                    html += wrapFn(p.lead + p.core + p.trail);
                    pi++;
                }
            }
            return html.replace(/\n/g, '<br>');
        }

        function renderSegment() {
            podBusy = false;
            selectedChipEl = null;
            currentChunkQuiz = null;
            podStopAudio();
            const chunk = currentSegments[currentSegIndex];
            segIdxEl.textContent = 'Đoạn ' + (currentSegIndex + 1) + '/' + currentSegments.length;
            segPrevBtn.disabled = currentSegIndex === 0;
            const hasBlanks = podChunkBlankCount(chunk) > 0;
            segNextBtn.disabled = !(isTeacher || podChunkCanAdvance(chunk, currentStage)) || currentSegIndex === currentSegments.length - 1;
            checkBtn.style.display = hasBlanks ? '' : 'none';
            renderProgressBar();
            updateAudioBox();

            feedbackEl.className = 'pod-feedback';
            feedbackEl.innerHTML = '';
            if (!hasBlanks) {
                feedbackEl.textContent = 'ℹ️ Đoạn này không có cụm từ mục tiêu cần điền. Hãy nghe và đọc nội dung, sau đó chuyển sang đoạn tiếp theo.';
            }
            quizBox.style.display = 'none';
            quizFeedbackEl.innerHTML = '';

            // [MỚI] Hiện LẦN LƯỢT từng dòng gốc bên trong đoạn script này; cuối mỗi dòng có kí
            // hiệu 🇻🇳 riêng — bấm vào sẽ xổ xuống ĐÚNG bản dịch tiếng Việt của dòng đó (không
            // còn 1 nút dịch chung cho cả đoạn như trước).
            sentenceEl.innerHTML = chunk.lines.map((line, lineI) => {
                const lineHtml = podBuildLineHtml(line, lineI, currentStage);
                const viText = (line.vi && line.vi.trim()) ? line.vi : '(Chưa có bản dịch cho dòng này)';
                const speakerHtml = (line.speaker && line.speaker.trim())
                    ? `<span class="pod-line-speaker">${escapeHtmlPod(line.speaker.trim())}:</span> `
                    : '';
                return `
                <div class="pod-script-line">
                    <span class="pod-line-text">${speakerHtml}${lineHtml}</span><button type="button" class="pod-line-vi-toggle" data-line-i="${lineI}" title="Xem bản dịch dòng này">🇻🇳</button>
                    <div class="pod-line-vi" data-line-i="${lineI}" style="display:none;">${escapeHtmlPod(viText)}</div>
                </div>`;
            }).join('');
            sentenceEl.dataset.vocabContext = chunk.lines.map(l => l.en).join(' ');
            sentenceEl.dataset.vocabSource = currentPodcast ? ('Podcast: ' + currentPodcast.title) : '';

            if (currentStage === 1) {
                wordboxEl.style.display = '';
                const remainingWords = [];
                chunk.lines.forEach(line => {
                    line.blanks.forEach((b, bi) => {
                        if (!isBlankDone(line.index, bi, currentStage)) remainingWords.push(b.answer.trim());
                    });
                });
                const shuffled = remainingWords.slice().sort(() => Math.random() - 0.5);
                wordboxEl.innerHTML = !hasBlanks
                    ? '<span class="pod-wordbox-empty">ℹ️ Đoạn này không có ô trống để điền.</span>'
                    : (shuffled.length
                        ? shuffled.map(w => `<button type="button" class="pod-chip">${escapeHtmlPod(w)}</button>`).join('')
                        : '<span class="pod-wordbox-empty">✅ Đã điền đúng hết ô trống trong đoạn này!</span>');
            } else {
                wordboxEl.style.display = 'none';
                wordboxEl.innerHTML = '';
                const firstInput = sentenceEl.querySelector('.pod-blank-input');
                if (firstInput) firstInput.focus();
            }

            maybeShowQuiz();
        }

        // Chỉ hiện câu hỏi trắc nghiệm của DÒNG ĐẦU TIÊN (trong đoạn script hiện tại) có gắn
        // câu hỏi — hầu hết trường hợp mỗi đoạn chỉ có tối đa 1 câu hỏi nên không cần xếp nhiều.
        function maybeShowQuiz() {
            const chunk = currentSegments[currentSegIndex];
            const quiz = chunk.lines.map(l => l.quiz).find(Boolean);
            currentChunkQuiz = quiz || null;
            if (!currentChunkQuiz) return;
            if (!podChunkCanAdvance(chunk, currentStage)) return;
            quizBox.style.display = '';
            quizQuestionEl.textContent = currentChunkQuiz.question;
            quizOptionsEl.innerHTML = currentChunkQuiz.options.map((opt, oi) =>
                `<button type="button" class="pod-quiz-opt" data-oi="${oi}">${escapeHtmlPod(opt)}</button>`
            ).join('');
        }

        quizOptionsEl.addEventListener('click', (e) => {
            const btn = e.target.closest('.pod-quiz-opt');
            if (!btn || !currentChunkQuiz) return;
            const oi = Number(btn.dataset.oi);
            const isCorrect = oi === Number(currentChunkQuiz.correct);
            quizOptionsEl.querySelectorAll('.pod-quiz-opt').forEach(b => b.disabled = true);
            btn.classList.add(isCorrect ? 'is-correct' : 'is-wrong');
            if (!isCorrect) {
                const correctBtn = quizOptionsEl.querySelector('[data-oi="' + currentChunkQuiz.correct + '"]');
                if (correctBtn) correctBtn.classList.add('is-correct');
            }
            isCorrect ? podPlayCorrect() : podPlayWrong();
            quizFeedbackEl.textContent = isCorrect ? '✅ Chính xác!' : '❌ Chưa đúng — đáp án đúng đã được tô xanh.';
            quizFeedbackEl.className = 'pod-quiz-feedback ' + (isCorrect ? 'is-correct' : 'is-wrong');
        });

        // ----- Chạm vào 1 từ (ngoài chỗ trống) để tra nghĩa + phát âm, dùng lại đúng 1 bộ
        // máy đang chạy ở "Tin ngắn"/THCS-THPT (window.vocabTap) — KHÔNG viết trùng logic.
        // Giai đoạn 1: bấm 1 từ trong box để CHỌN, rồi bấm vào 1 ô trống bất kỳ để đặt từ đó
        // vào (học viên phải tự đoán đúng ô — đây mới là phần luyện tập). Bấm lại vào 1 ô đã
        // đặt (nhưng chưa chấm đúng) để rút từ đó về lại hộp, sửa nếu đặt nhầm. -----
        sentenceEl.addEventListener('click', (e) => {
            // [MỚI] Kí hiệu 🇻🇳 ở cuối MỖI DÒNG — bấm vào để xổ xuống/thu lại đúng bản dịch
            // tiếng Việt của dòng đó (không liên quan chỗ trống nên hoạt động ở cả 2 giai đoạn).
            const viToggleBtn = e.target.closest('.pod-line-vi-toggle');
            if (viToggleBtn) {
                const li = viToggleBtn.dataset.lineI;
                const viBox = sentenceEl.querySelector('.pod-line-vi[data-line-i="' + li + '"]');
                if (viBox) {
                    const showing = viBox.style.display !== 'none';
                    viBox.style.display = showing ? 'none' : '';
                    viToggleBtn.classList.toggle('is-active', !showing);
                }
                return;
            }

            const wordEl = e.target.closest('.tappable-word');
            if (wordEl) {
                if (window.vocabTap && window.vocabTap.handleTap) window.vocabTap.handleTap(wordEl);
                return;
            }
            if (currentStage !== 1) return;

            const emptySlot = e.target.closest('.pod-blank:not(.pod-blank-filled)');
            if (emptySlot && selectedChipEl) {
                emptySlot.textContent = selectedChipEl.textContent;
                emptySlot.classList.add('pod-blank-filled');
                selectedChipEl.remove();
                selectedChipEl = null;
                if (!wordboxEl.querySelector('.pod-chip')) {
                    wordboxEl.innerHTML = '<span class="pod-wordbox-empty">Đã đặt hết từ — bấm "✔️ Kiểm tra" để chấm điểm.</span>';
                }
                return;
            }

            const filledSlot = e.target.closest('.pod-blank-filled:not(.pod-blank-correct)');
            if (filledSlot) {
                const word = filledSlot.textContent;
                filledSlot.textContent = '＿＿＿';
                filledSlot.classList.remove('pod-blank-filled', 'pod-blank-wrong');
                const emptyMsgChip = wordboxEl.querySelector('.pod-wordbox-empty');
                if (emptyMsgChip) emptyMsgChip.remove();
                const chip = document.createElement('button');
                chip.type = 'button';
                chip.className = 'pod-chip';
                chip.textContent = word;
                wordboxEl.appendChild(chip);
            }
        });

        wordboxEl.addEventListener('click', (e) => {
            const chip = e.target.closest('.pod-chip');
            if (!chip) return;
            if (selectedChipEl === chip) {
                chip.classList.remove('pod-chip-selected');
                selectedChipEl = null;
                return;
            }
            if (selectedChipEl) selectedChipEl.classList.remove('pod-chip-selected');
            selectedChipEl = chip;
            chip.classList.add('pod-chip-selected');
        });

        // Giai đoạn 2: bấm Enter ngay trong 1 ô để chấm luôn, khỏi phải với chuột tới nút
        sentenceEl.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && e.target.classList.contains('pod-blank-input')) {
                e.preventDefault();
                checkBtn.click();
            }
        });

        // ================= KIỂM TRA =================
        checkBtn.addEventListener('click', async () => {
            if (podBusy) return;
            podBusy = true;
            const chunk = currentSegments[currentSegIndex];
            let anyWrong = false, anyChecked = false, earnedAny = false;
            // [MỚI] Dùng lại đúng 1 bộ máy tra nghĩa (window.vocabTap) để bọc từ khuyết VỪA chấm
            // đúng thành "tappable-word" — chỉ áp dụng SAU khi hiện kết quả (đúng), như quy tắc
            // đang dùng cho các từ thường khác trong câu (xem podBuildLineHtml ở trên).
            const wrapFn = (window.vocabTap && window.vocabTap.wrap) ? window.vocabTap.wrap : escapeHtmlPod;

            if (currentStage === 1) {
                const slots = sentenceEl.querySelectorAll('.pod-blank:not(.pod-blank-correct)');
                for (const slot of slots) {
                    if (!slot.classList.contains('pod-blank-filled')) { anyWrong = true; continue; }
                    anyChecked = true;
                    const line = chunk.lines[Number(slot.dataset.lineI)];
                    const bi = Number(slot.dataset.blankI);
                    const expected = podNormWord(slot.dataset.answer);
                    const given = podNormWord(slot.textContent);
                    if (given === expected) {
                        const saved = await markBlankDone(line.index, bi, 1);
                        if (saved) {
                            slot.classList.add('pod-blank-correct');
                            slot.classList.remove('pod-blank-wrong');
                            slot.innerHTML = wrapFn(slot.textContent); // cho bấm tra nghĩa từ vừa điền đúng
                            earnedAny = true;
                        } else {
                            slot.classList.add('pod-blank-wrong');
                            anyWrong = true;
                        }
                    } else {
                        slot.classList.add('pod-blank-wrong');
                        anyWrong = true;
                    }
                }
            } else {
                const inputs = sentenceEl.querySelectorAll('.pod-blank-input');
                for (const input of inputs) {
                    anyChecked = true;
                    const lineI = input.dataset.lineI;
                    const line = chunk.lines[Number(lineI)];
                    const bi = Number(input.dataset.blankI);
                    const expected = podNormWord(input.dataset.answer);
                    const given = podNormWord(input.value);
                    if (given && given === expected) {
                        const saved = await markBlankDone(line.index, bi, 2);
                        if (saved) {
                            const span = document.createElement('span');
                            span.className = 'pod-blank pod-blank-correct';
                            span.dataset.lineI = lineI;
                            span.dataset.blankI = String(bi);
                            span.innerHTML = wrapFn(input.value.trim()); // cho bấm tra nghĩa từ vừa điền đúng
                            input.replaceWith(span);
                            earnedAny = true;
                        } else {
                            input.classList.add('pod-blank-wrong');
                            anyWrong = true;
                        }
                    } else {
                        input.classList.add('pod-blank-wrong');
                        anyWrong = true;
                    }
                }
            }

            podBusy = false;
            if (!anyChecked) return; // chưa điền gì cả, không có gì để chấm

            renderProgressBar();
            renderStageButtons(); // [Giai đoạn 1] có thể vừa đủ điều kiện mở khoá Giai đoạn 2
            const nowDone = podChunkAllBlanksDone(chunk, currentStage);
            segNextBtn.disabled = !(isTeacher || podChunkCanAdvance(chunk, currentStage)) || currentSegIndex === currentSegments.length - 1;

            if (anyWrong) {
                podPlayWrong();
                feedbackEl.className = 'pod-feedback is-wrong';
                feedbackEl.textContent = '❌ Còn ô sai hoặc chưa điền — ô màu đỏ cần sửa lại rồi bấm "Kiểm tra" lần nữa.';
            } else {
                podPlayCorrect();
                feedbackEl.className = 'pod-feedback is-correct';
                const isWholePodcastDone = nowDone && currentSegIndex === currentSegments.length - 1;
                feedbackEl.textContent = nowDone && currentSegIndex < currentSegments.length - 1
                    ? '✅ Đúng hết đoạn này! Bấm "Đoạn sau ›" để tiếp tục.'
                    : '✅ Đúng hết ô trống trong đoạn này!';
                maybeShowQuiz();
                // [MỚI] Vừa hoàn thành ĐÚNG HẾT toàn bộ podcast (đoạn cuối cùng) — nếu giảng viên
                // có nhập danh sách cụm từ khuyết tùy chỉnh cho bài này, hiện panel "Luyện tập
                // dịch cụm từ" bên dưới (AI tự ra đề + tự chấm).
                if (isWholePodcastDone && currentPodcast.customPhrases && currentPodcast.customPhrases.length) {
                    phrasePracticeEl.style.display = 'block';
                }
            }
            if (earnedAny) renderProfileAchievements(); // cập nhật ngay điểm chăm chỉ, không cần đợi mở hồ sơ
        });

        // ================= [MỚI] LUYỆN TẬP DỊCH CỤM TỪ (sau khi hoàn thành podcast) =================
        // AI tự ra đề (1 câu tiếng Việt/cụm từ, dựa theo nghĩa giáo viên cho) + tự chấm bản dịch
        // tiếng Anh của học viên — dùng lại đúng 1 hạ tầng gọi AI (window.aiHelper.callAIJSON)
        // đã có sẵn ở khu "Tin ngắn", giống hệt cách khu "Viết lại câu" (wr1) đang làm.
        let podPhraseState = null; // { items: [{phrase, meaning, vi}], index, correctCount }

        // Kiểm tra 1 cụm từ (có thể nhiều từ) có xuất hiện trong câu trả lời không — chấp nhận
        // biến thể chia thì/số ít số nhiều CƠ BẢN cho từng từ trong cụm (giống wrKeywordPresent).
        function podPhraseKeywordPresent(answer, phrase) {
            const words = String(phrase || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
            if (!words.length) return true;
            const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const patterns = words.map(w => {
                if (w.length > 2 && /[^aeiou]y$/.test(w)) return esc(w.slice(0, -1)) + '(?:y|ies)';
                // [MỚI] Từ tận cùng bằng "e" câm (make, write, take...) khi thêm "-ing"/"-ed" sẽ
                // BỎ chữ "e" đó (making/writing, không phải makeing/writeing) — chấp nhận CẢ 2
                // dạng (có/không bỏ "e") để không bỏ sót các cách chia thường gặp.
                if (w.length > 2 && /[^aeiou]e$/.test(w) && !/ee$/.test(w)) {
                    return esc(w.slice(0, -1)) + '(?:e?s|e?d|ing)?';
                }
                return esc(w) + '(?:e?s|ing|ed|d)?';
            });
            try {
                const re = new RegExp('\\b' + patterns.join('\\s+') + '\\b', 'i');
                return re.test(String(answer || ''));
            } catch (e) { return false; }
        }

        async function podStartPhrasePractice() {
            if (phraseStartBtn.disabled) return;
            const phrases = currentPodcast.customPhrases || [];
            if (!phrases.length) return;
            if (!window.aiHelper || typeof window.aiHelper.callAIJSON !== 'function') {
                phraseIntroStatus.textContent = '❌ Chưa sẵn sàng module AI dùng chung — thử tải lại trang.';
                return;
            }
            phraseStartBtn.disabled = true;
            phraseIntroStatus.textContent = 'AI đang soạn câu luyện tập...';
            try {
                const listText = phrases.map((cp, i) => (i + 1) + '. ' + cp.phrase + ' = ' + cp.meaning).join('\n');
                const prompt = 'Bạn là giáo viên tiếng Anh cho học viên Việt Nam mới bắt đầu học. '
                    + 'Hãy đặt ra đúng ' + phrases.length + ' câu tiếng Việt, MỖI CÂU tương ứng với ĐÚNG 1 cụm tiếng Anh cho trước theo thứ tự dưới đây, sao cho khi học viên dịch câu tiếng Việt đó sang tiếng Anh, bản dịch tự nhiên NHẤT sẽ cần dùng đúng cụm tiếng Anh đó. '
                    + 'YÊU CẦU CÂU ĐƠN GIẢN NHẤT CÓ THỂ (ngắn gọn, từ vựng cơ bản, cấu trúc ngữ pháp đơn giản), phù hợp học viên mới bắt đầu học tiếng Anh.\n'
                    + 'Danh sách cụm từ (cụm tiếng Anh = nghĩa tiếng Việt):\n' + listText + '\n'
                    + 'Chỉ trả lời bằng JSON hợp lệ, không thêm chữ nào khác, đúng định dạng: '
                    + '{"items": [{"vi": "câu tiếng Việt đơn giản số 1"}, {"vi": "câu tiếng Việt đơn giản số 2"}]} '
                    + '(ví dụ mẫu cho 2 câu — thực tế phải trả về ĐÚNG ' + phrases.length + ' phần tử trong mảng "items", GIỮ ĐÚNG THỨ TỰ như danh sách cụm từ ở trên).';
                const result = await window.aiHelper.callAIJSON(prompt);
                const items = (result && Array.isArray(result.items)) ? result.items : [];
                if (items.length !== phrases.length) throw new Error('AI trả về không đúng số câu (' + items.length + '/' + phrases.length + ').');
                podPhraseState = {
                    items: phrases.map((cp, i) => ({ phrase: cp.phrase, meaning: cp.meaning, vi: String(items[i].vi || '').trim() })),
                    index: 0,
                    correctCount: 0
                };
                phraseIntroStatus.textContent = '';
                phraseIntroEl.style.display = 'none';
                phraseResultEl.style.display = 'none';
                phraseQuizEl.style.display = 'block';
                podShowPhraseQuestion();
            } catch (e) {
                phraseIntroStatus.textContent = '❌ Không tạo được đề luyện tập (lỗi AI: ' + e.message + ') — thử lại sau.';
            } finally {
                phraseStartBtn.disabled = false;
            }
        }

        function podShowPhraseQuestion() {
            const st = podPhraseState;
            const it = st.items[st.index];
            phraseProgressText.textContent = 'Câu ' + (st.index + 1) + '/' + st.items.length;
            phraseProgressFill.style.width = Math.round((st.index / st.items.length) * 100) + '%';
            phraseViEl.textContent = it.vi;
            phraseTargetHintEl.textContent = 'Gợi ý: cần dùng cụm "' + it.phrase + '" (' + it.meaning + ')';
            phraseAnswerInput.value = '';
            phraseAnswerInput.disabled = false;
            phraseFeedbackEl.innerHTML = '';
            phraseFeedbackEl.className = '';
            phraseNextBtn.style.display = 'none';
            phraseCheckBtn.disabled = false;
            setTimeout(() => phraseAnswerInput.focus(), 0);
        }

        async function podCheckPhraseAnswer() {
            const st = podPhraseState;
            if (!st || phraseCheckBtn.disabled) return;
            const mine = phraseAnswerInput.value.trim();
            if (!mine) { phraseAnswerInput.focus(); return; }
            const it = st.items[st.index];

            phraseCheckBtn.disabled = true;
            phraseAnswerInput.disabled = true;
            phraseFeedbackEl.className = '';
            phraseFeedbackEl.innerHTML = '<div class="wr-loading">AI đang chấm bài của bạn...</div>';

            const hasKeyword = podPhraseKeywordPresent(mine, it.phrase);
            let aiResult = null;
            try {
                const esc = s => String(s).replace(/"/g, '\\"');
                const prompt = 'Bạn là giáo viên tiếng Anh cho học viên Việt Nam mới bắt đầu, đang chấm bài dịch Việt-Anh. '
                    + 'Câu tiếng Việt gốc: "' + esc(it.vi) + '". '
                    + 'Cụm tiếng Anh BẮT BUỘC phải xuất hiện trong câu trả lời (nghĩa: "' + esc(it.meaning) + '"): "' + esc(it.phrase) + '". '
                    + 'Câu trả lời của học viên: "' + esc(mine) + '". '
                    + 'Hãy chấm LINH HOẠT theo các nguyên tắc sau: (1) chỉ cần đúng nghĩa cơ bản của câu gốc, không cần dịch từng chữ; (2) ngữ pháp/cấu trúc câu cơ bản đúng; (3) có dùng đúng cụm bắt buộc ở trên (chấp nhận biến thể chia thì/số ít số nhiều của cụm); (4) TUYỆT ĐỐI KHÔNG trừ điểm vì thiếu/sai dấu câu (dấu chấm, phẩy, viết hoa đầu câu...); (5) TUYỆT ĐỐI KHÔNG trừ điểm vì viết tắt hay viết đầy đủ (ví dụ "don\'t" và "do not", "it\'s" và "it is" coi như hoàn toàn tương đương, không phải lỗi). '
                    + 'Chỉ trả lời bằng JSON hợp lệ, không thêm chữ nào khác, đúng định dạng: '
                    + '{"correct": true hoặc false, "comment": "1-2 câu nhận xét ngắn gọn, khích lệ, bằng tiếng Việt — khen chỗ đã đúng, chỉ rõ lỗi cụ thể nếu có kèm gợi ý sửa"}';
                aiResult = await window.aiHelper.callAIJSON(prompt);
            } catch (e) {
                console.warn('Lỗi AI chấm luyện tập cụm từ podcast (vẫn chấm theo từ khoá):', e.message);
            }

            const aiSaysWrong = aiResult && aiResult.correct === false;
            const isCorrect = hasKeyword && !aiSaysWrong;
            if (isCorrect) st.correctCount++;

            let commentHtml;
            if (aiResult && aiResult.comment) {
                commentHtml = escapeHtmlPod(aiResult.comment);
            } else if (!hasKeyword) {
                commentHtml = 'Câu trả lời của bạn chưa dùng cụm bắt buộc: <b>' + escapeHtmlPod(it.phrase) + '</b>.';
            } else {
                commentHtml = 'Không kết nối được AI để nhận xét chi tiết — đã dùng đúng cụm bắt buộc.';
            }

            phraseFeedbackEl.className = isCorrect ? 'pod-feedback is-correct' : 'pod-feedback is-wrong';
            phraseFeedbackEl.innerHTML = '<div>' + (isCorrect ? '✅ Tốt!' : '🤔 Xem lại nhé') + '</div>'
                + '<div style="margin-top:6px;">' + commentHtml + '</div>';
            phraseNextBtn.style.display = 'inline-block';
            phraseNextBtn.textContent = (st.index + 1 < st.items.length) ? 'Câu tiếp theo →' : 'Xem kết quả →';
        }

        function podNextPhraseQuestion() {
            podPhraseState.index++;
            if (podPhraseState.index >= podPhraseState.items.length) {
                podShowPhraseResult();
            } else {
                podShowPhraseQuestion();
            }
        }

        function podShowPhraseResult() {
            phraseQuizEl.style.display = 'none';
            phraseResultEl.style.display = 'block';
            const st = podPhraseState;
            phraseResultText.textContent = '🎉 Bạn đã dịch đúng ' + st.correctCount + '/' + st.items.length + ' cụm từ!';
        }

        phraseStartBtn.addEventListener('click', podStartPhrasePractice);
        phraseCheckBtn.addEventListener('click', podCheckPhraseAnswer);
        phraseNextBtn.addEventListener('click', podNextPhraseQuestion);
        phraseRestartBtn.addEventListener('click', () => {
            phraseResultEl.style.display = 'none';
            phraseIntroEl.style.display = 'block';
            phraseIntroStatus.textContent = '';
        });
        phraseAnswerInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); podCheckPhraseAnswer(); }
        });

        // [XOÁ] Nút "🇻🇳 Xem bản dịch" chung cho cả đoạn đã được thay bằng kí hiệu 🇻🇳 riêng ở
        // cuối MỖI DÒNG (xem sentenceEl click listener ở trên + phần render trong renderSegment).

        // Đoạn trước: luôn cho phép quay lại xem/nghe lại đoạn đã hoàn thành. Đoạn sau: CHỈ
        // mở khi đoạn hiện tại đã điền đúng hết (trừ giảng viên xem thử) — đúng yêu cầu
        // "điền xong thì mới qua đoạn script tiếp theo". Bấm "Đoạn sau" cũng tự phát audio
        // đoạn kế tiếp luôn (đây là hành động bấm trực tiếp của học viên nên trình duyệt cho
        // phép tự phát), đúng yêu cầu "tới khi nào học viên bấm tiếp theo thì mới phát tiếp".
        segPrevBtn.addEventListener('click', () => {
            if (currentSegIndex > 0) { currentSegIndex--; renderSegment(); }
        });
        segNextBtn.addEventListener('click', () => {
            if (segNextBtn.disabled) return;
            if (currentSegIndex < currentSegments.length - 1) {
                currentSegIndex++;
                renderSegment();
                podPlayCurrentSegment();
            }
        });

        // ================= KHUNG QUẢN TRỊ (GIẢNG VIÊN) =================
        let podAdminSaveTimer = null;
        function scheduleAdminSave(statusEl) {
            statusEl.textContent = 'Đang gõ...';
            clearTimeout(podAdminSaveTimer);
            podAdminSaveTimer = setTimeout(async () => {
                statusEl.textContent = 'Đang lưu...';
                const ok = await savePodcastContent();
                statusEl.textContent = ok ? '💾 Đã lưu.' : '❌ Lưu thất bại, thử lại.';
            }, 800);
        }

        adminTitleSaveBtn.addEventListener('click', async () => {
            const t = adminTitleInput.value.trim();
            if (!t) return;
            currentPodcast.title = t;
            detailTitleEl.textContent = t;
            const ok = await savePodcastContent();
            if (ok) { const p = PODCASTS.find(x => x.id === currentPodcast.id); if (p) p.title = t; }
        });

        adminAudioSaveBtn.addEventListener('click', async () => {
            const url = adminAudioInput.value.trim();
            currentPodcast.audio_url = url;
            adminAudioStatus.textContent = 'Đang lưu...';
            const ok = await savePodcastContent();
            adminAudioStatus.textContent = ok ? '💾 Đã lưu link audio.' : '❌ Lưu thất bại, thử lại.';
            if (ok) {
                podStopAudio();
                if (url) {
                    audioEl.src = url;
                    audioEl.load();
                } else {
                    audioEl.removeAttribute('src');
                }
                const listRow = PODCASTS.find(row => Number(row.id) === Number(currentPodcast.id));
                if (listRow) listRow.audio_url = url;
                if (studentView.style.display !== 'none') updateAudioBox();
            }
        });

        if (adminVideoSaveBtn) adminVideoSaveBtn.addEventListener('click', async () => {
            const url = adminVideoInput.value.trim();
            if (url && !parsePodcastYoutubeId(url)) {
                adminVideoStatus.textContent = '❌ Link YouTube chưa hợp lệ. Hãy dán link youtube.com hoặc youtu.be.';
                return;
            }
            currentPodcast.video_url = url || null;
            adminVideoStatus.textContent = 'Đang lưu...';
            const ok = await savePodcastContent();
            adminVideoStatus.textContent = ok ? '💾 Đã lưu nguồn YouTube.' : '❌ Lưu thất bại, thử lại.';
            if (ok) {
                const row = PODCASTS.find(x => x.id === currentPodcast.id);
                if (row) row.video_url = currentPodcast.video_url;
                renderPodcastResourceLink(currentPodcast);
            }
        });

        // Save an optional companion resource over HTTPS only.
        if (adminResourceSaveBtn) adminResourceSaveBtn.addEventListener('click', async () => {
            const url = adminResourceInput.value.trim();
            if (url) {
                let valid = false;
                try { valid = new URL(url).protocol === 'https:'; } catch (_) {}
                if (!valid) {
                    adminResourceStatus.textContent = '❌ Vui lòng nhập đường dẫn HTTPS hợp lệ.';
                    return;
                }
            }
            currentPodcast.resource_url = url || null;
            adminResourceStatus.textContent = 'Đang lưu...';
            const ok = await savePodcastContent();
            adminResourceStatus.textContent = ok ? '💾 Đã lưu tài liệu.' : '❌ Lưu thất bại, thử lại.';
            if (ok) {
                const row = PODCASTS.find(x => x.id === currentPodcast.id);
                if (row) row.resource_url = currentPodcast.resource_url;
                renderPodcastResourceLink(currentPodcast);
            }
        });

        // [MỚI] Lưu danh sách cụm từ khuyết tùy chỉnh — mỗi dòng "cụm tiếng Anh = nghĩa tiếng
        // Việt". Sau khi lưu, DỰNG LẠI toàn bộ currentSegments (podGroupIntoChunks sẽ tự chuyển
        // sang cơ chế khuyết theo danh sách này thay vì ngẫu nhiên — xem podPickChunkBlanks).
        adminPhrasesSaveBtn.addEventListener('click', async () => {
            const lines = adminPhrasesInput.value.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
            const parsed = [];
            const badLines = [];
            lines.forEach(line => {
                const idx = line.indexOf('=');
                if (idx < 0) { badLines.push(line); return; }
                const phrase = line.slice(0, idx).trim();
                const meaning = line.slice(idx + 1).trim();
                if (!phrase || !meaning) { badLines.push(line); return; }
                parsed.push({ phrase, meaning });
            });
            if (badLines.length) {
                adminPhrasesStatus.textContent = '❌ Sai định dạng ở dòng: "' + badLines[0] + '" — mỗi dòng phải có dạng "cụm tiếng Anh = nghĩa tiếng Việt".';
                return;
            }
            currentPodcast.customPhrases = parsed;
            adminPhrasesStatus.textContent = 'Đang lưu...';
            const ok = await savePodcastContent();
            if (!ok) { adminPhrasesStatus.textContent = '❌ Lưu thất bại, thử lại.'; return; }
            adminPhrasesStatus.textContent = parsed.length
                ? `💾 Đã lưu ${parsed.length} cụm từ — các đoạn transcript giờ sẽ khuyết đúng các cụm này thay vì khuyết ngẫu nhiên.`
                : '💾 Đã xoá danh sách cụm từ — quay lại dùng cơ chế khuyết ngẫu nhiên mặc định.';
            // Dựng lại toàn bộ đoạn/chỗ trống ngay lập tức theo danh sách vừa lưu, không cần tải lại trang.
            if (currentPodcast.segments && currentPodcast.segments.length) {
                currentSegments = podGroupIntoChunks(podPrepareLines(currentPodcast.segments));
                currentSegIndex = Math.min(currentSegIndex, currentSegments.length - 1);
                if (studentView.style.display !== 'none') renderSegment();
            }
        });

        // Tách văn bản dài thành từng đoạn theo dòng trống (1 dòng trống trở lên)
        function splitParagraphs(raw) {
            return String(raw || '').split(/\n\s*\n+/).map(s => s.trim()).filter(Boolean);
        }

        // [MỚI] Tách bản dịch tiếng Việt thành từng CÂU, hỗ trợ CẢ 2 kiểu định dạng giáo viên hay
        // dán vào: (1) mỗi câu cách nhau bằng 1 dòng TRỐNG (như hướng dẫn cũ), HOẶC (2) mỗi câu 1
        // DÒNG liên tục, KHÔNG có dòng trống ở giữa (giống hệt kiểu transcript tiếng Anh — mỗi
        // dòng 1 câu, không cách dòng) — vì bản dịch tiếng Việt thực tế thường được dán y hệt
        // định dạng dòng của transcript gốc, không có dòng trống xen giữa các câu. Ưu tiên tách
        // theo dòng trống trước (nếu ra được từ 2 đoạn trở lên là đúng định dạng đó); nếu không có
        // dòng trống nào (chỉ ra 1 khối) thì tự động chuyển sang tách theo TỪNG DÒNG.
        function splitViSentences(raw) {
            const byBlankLine = splitParagraphs(raw);
            if (byBlankLine.length > 1) return byBlankLine;
            const byLine = String(raw || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
            return byLine.length ? byLine : byBlankLine;
        }

        // [SỬA] Tách transcript theo mốc thời gian ĐẦY ĐỦ dạng "giờ:phút:giây.mili" đứng đầu MỖI
        // DÒNG (đúng định dạng tactiq.io / YouTube xuất ra), mỗi dòng = 1 câu. Có thể kèm tên
        // người nói ngay sau mốc thời gian, trước dấu hai chấm — VD: "00:00:00.000 Georgie:
        // Hello, I'm Georgie." (phần "Tên:" là TUỲ CHỌN). Dòng không có mốc thời gian sẽ được
        // nối tiếp vào câu của dòng ngay trước đó (VD: 1 câu bị xuống dòng trong lúc xuất transcript).
        // Nếu không dán dòng nào có mốc thời gian hợp lệ -> coi như không đồng bộ audio, tách theo
        // dòng trống như cũ (để tương thích ngược với script không có mốc thời gian).
        function parsePodcastTranscript(raw) {
            const text = String(raw || '').trim();
            if (!text) return [];
            const lines = text.split(/\r?\n/);
            const timeLineRe = /^(\d{1,2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?\s+(?:([^:\n]{1,40}):\s+)?(.+)$/;
            const entries = [];
            let current = null;
            for (const rawLine of lines) {
                const line = rawLine.trim();
                if (!line || line.startsWith('#')) continue;
                const m = line.match(timeLineRe);
                if (m) {
                    const h = Number(m[1]), mi = Number(m[2]), s = Number(m[3]);
                    current = { start: podFormatSec(h * 3600 + mi * 60 + s), speaker: (m[5] || '').trim(), en: (m[6] || '').trim() };
                    entries.push(current);
                } else if (current) {
                    current.en = (current.en + ' ' + line).trim();
                }
            }
            if (entries.length) return entries;
            // Không có mốc thời gian nào -> tách theo dòng trống, không có audio đồng bộ/tên người nói.
            return splitParagraphs(text).map(en => ({ en, start: '', speaker: '' }));
        }

        importBtn.addEventListener('click', async () => {
            const enSegs = parsePodcastTranscript(importEnInput.value);

            // [GIỮ NGUYÊN LUỒNG CŨ] Có dán transcript tiếng Anh -> thay thế toàn bộ danh sách
            // dòng như trước, kèm bản dịch tiếng Việt tương ứng (nếu có dán).
            if (enSegs.length) {
                const viParas = splitViSentences(importViInput.value);
                if (currentPodcast.segments && currentPodcast.segments.length) {
                    const proceed = confirm('Thao tác này sẽ THAY THẾ toàn bộ ' + currentPodcast.segments.length + ' dòng hiện có bằng ' + enSegs.length + ' dòng vừa nhập. Tiếp tục?');
                    if (!proceed) return;
                }
                currentPodcast.segments = enSegs.map((s, i) => ({ en: s.en, start: s.start || '', speaker: s.speaker || '', vi: viParas[i] || '', quiz: null }));
                renderAdminSegments();
                importStatus.textContent = 'Đang lưu...';
                const ok = await savePodcastContent();
                importStatus.textContent = ok ? ('💾 Đã nhập và lưu ' + enSegs.length + ' dòng.') : '❌ Lưu thất bại, thử lại.';
                if (ok) { importEnInput.value = ''; importViInput.value = ''; }
                return;
            }

            // [MỚI] Để trống ô tiếng Anh (không cần yêu cầu phải có transcript tiếng Anh) và chỉ
            // dán bản dịch tiếng Việt -> PHÂN BỔ (gán) từng đoạn dịch, ĐÚNG THEO THỨ TỰ, vào các
            // dòng ĐÃ CÓ SẴN trong danh sách (không thay thế en/mốc thời gian/câu hỏi của các
            // dòng đó) — tiện cho việc dịch/dán bản dịch sau mà không cần dán lại nguyên transcript
            // tiếng Anh mỗi lần.
            const viRaw = importViInput.value;
            if (viRaw.trim()) {
                const segs = currentPodcast.segments || [];
                if (!segs.length) {
                    importStatus.textContent = '❌ Chưa có dòng nào để gán bản dịch — hãy nhập transcript tiếng Anh ở ô trên trước (ít nhất 1 lần) rồi mới dán riêng bản dịch tiếng Việt sau.';
                    return;
                }
                const viParas = splitViSentences(viRaw);
                const n = Math.min(viParas.length, segs.length);
                for (let i = 0; i < n; i++) segs[i].vi = viParas[i];
                renderAdminSegments();
                importStatus.textContent = 'Đang lưu...';
                const ok = await savePodcastContent();
                if (!ok) { importStatus.textContent = '❌ Lưu thất bại, thử lại.'; return; }
                importStatus.textContent = (viParas.length === segs.length)
                    ? ('💾 Đã phân bổ bản dịch cho ' + n + ' dòng.')
                    : ('⚠️ Đã lưu, nhưng số đoạn dịch (' + viParas.length + ') không khớp số dòng hiện có (' + segs.length + '). Đã phân bổ theo thứ tự cho ' + n + ' dòng đầu — hãy kiểm tra/sửa lại các dòng còn thiếu ở khung "Danh sách các dòng" bên dưới.');
                importViInput.value = '';
                return;
            }

            importStatus.textContent = '❌ Chưa dán transcript tiếng Anh hoặc bản dịch tiếng Việt.';
        });

        // [SỬA] Mỗi "khối" ở đây là 1 DÒNG gốc (có "en"/"vi"/"start"/"quiz" riêng). Khi học viên
        // luyện tập, nhiều dòng liên tiếp sẽ được tự động GỘP lại thành 1 "đoạn script" hiển thị
        // (xem podGroupIntoChunks) — vì vậy nhãn ở khung quản trị dùng chữ "Dòng" để phân biệt
        // với "Đoạn" (đơn vị hiển thị cho học viên).
        function renderAdminSegments() {
            const segs = currentPodcast.segments || [];
            segmentsAdminEl.innerHTML = segs.map((seg, i) => {
                const q = seg.quiz || {};
                const opts = Array.isArray(q.options) ? q.options : ['', '', '', ''];
                return `
                <div class="pod-admin-segment" data-i="${i}">
                    <div class="pod-admin-segment-head">
                        <b>Dòng ${i + 1}</b>
                        <button type="button" class="dub-admin-row-del" data-act="del-seg" title="Xoá dòng">🗑</button>
                    </div>
                    <div class="pod-admin-seg-meta">
                        <label for="pod-seg-start-${i}">⏱ Thời điểm bắt đầu (mm:ss)</label>
                        <input type="text" id="pod-seg-start-${i}" class="news-edit-input pod-admin-seg-start" data-field="start" placeholder="00:00" value="${escapeHtmlPod(seg.start || '')}">
                        <label for="pod-seg-speaker-${i}">🗣 Tên người nói (tuỳ chọn)</label>
                        <input type="text" id="pod-seg-speaker-${i}" class="news-edit-input pod-admin-seg-speaker" data-field="speaker" placeholder="VD: Georgie" value="${escapeHtmlPod(seg.speaker || '')}">
                    </div>
                    <textarea class="news-edit-input dub-admin-import-textarea pod-admin-seg-en" data-field="en" placeholder="Script tiếng Anh của dòng này...">${escapeHtmlPod(seg.en || '')}</textarea>
                    <textarea class="news-edit-input dub-admin-import-textarea pod-admin-seg-vi" data-field="vi" placeholder="Bản dịch tiếng Việt của dòng này...">${escapeHtmlPod(seg.vi || '')}</textarea>
                    <details class="pod-admin-quiz">
                        <summary>✏️ Câu hỏi trắc nghiệm (tuỳ chọn)</summary>
                        <input type="text" class="news-edit-input" data-field="quiz-q" placeholder="Câu hỏi..." value="${escapeHtmlPod(q.question || '')}">
                        ${[0, 1, 2, 3].map(oi => `
                            <div class="pod-admin-quiz-opt-row">
                                <input type="radio" name="pod-quiz-correct-${i}" data-field="quiz-correct" value="${oi}" ${Number(q.correct) === oi ? 'checked' : ''}>
                                <input type="text" class="news-edit-input" data-field="quiz-opt" data-oi="${oi}" placeholder="Đáp án ${oi + 1}" value="${escapeHtmlPod(opts[oi] || '')}">
                            </div>
                        `).join('')}
                    </details>
                </div>`;
            }).join('') || '<p class="grammar-empty-msg">Chưa có dòng nào — dùng khung "Nhập nhanh script" ở trên hoặc bấm "+ Thêm dòng".</p>';
        }

        addSegmentBtn.addEventListener('click', async () => {
            currentPodcast.segments = currentPodcast.segments || [];
            currentPodcast.segments.push({ en: '', vi: '', start: '', speaker: '', quiz: null });
            renderAdminSegments();
            await savePodcastContent();
        });

        segmentsAdminEl.addEventListener('click', async (e) => {
            if (e.target.dataset.act === 'del-seg') {
                const i = Number(e.target.closest('.pod-admin-segment').dataset.i);
                if (!confirm('Xoá dòng ' + (i + 1) + '?')) return;
                currentPodcast.segments.splice(i, 1);
                renderAdminSegments();
                await savePodcastContent();
            }
        });

        segmentsAdminEl.addEventListener('input', (e) => {
            const row = e.target.closest('.pod-admin-segment');
            if (!row) return;
            const i = Number(row.dataset.i);
            const seg = currentPodcast.segments[i];
            const field = e.target.dataset.field;
            if (field === 'en') seg.en = e.target.value;
            else if (field === 'vi') seg.vi = e.target.value;
            else if (field === 'start') seg.start = e.target.value.trim();
            else if (field === 'speaker') seg.speaker = e.target.value.trim();
            else if (field === 'quiz-q') { seg.quiz = seg.quiz || { options: ['', '', '', ''], correct: 0 }; seg.quiz.question = e.target.value; }
            else if (field === 'quiz-opt') {
                seg.quiz = seg.quiz || { options: ['', '', '', ''], correct: 0 };
                seg.quiz.options = seg.quiz.options || ['', '', '', ''];
                seg.quiz.options[Number(e.target.dataset.oi)] = e.target.value;
            }
            scheduleAdminSave(segmentsStatus);
        });
        segmentsAdminEl.addEventListener('change', (e) => {
            if (e.target.dataset.field !== 'quiz-correct') return;
            const row = e.target.closest('.pod-admin-segment');
            const i = Number(row.dataset.i);
            const seg = currentPodcast.segments[i];
            seg.quiz = seg.quiz || { options: ['', '', '', ''], correct: 0 };
            seg.quiz.correct = Number(e.target.value);
            scheduleAdminSave(segmentsStatus);
        });

    })();
    // ===== KẾT THÚC PODCAST =====

    // ===================================================================
