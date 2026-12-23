    // ===== CHỐNG GIAN LẬN: chuyển tab/thu nhỏ/thoát trang + chặn copy/
    // paste + chặn chuột phải + chặn mở DevTools/phím tắt chụp màn hình —
    // y hệt cơ chế đã có ở "Bài kiểm tra riêng". Vi phạm quá 3 lần thì tự
    // động nộp bài. (LƯU Ý: đây là biện pháp khả thi tốt nhất từ phía web,
    // không thể chặn tuyệt đối ở cấp hệ điều hành.)
    // Khác với "Bài kiểm tra riêng": KHÔNG khoá user-select toàn khung, vì
    // học viên cần bôi đen (highlight) được văn bản trong lúc làm bài —
    // chỉ chặn hành động copy/cut thực sự.
    // =====================================================================
    function iltRecordViolation(reason) {
        if (!iltAntiCheatActive || !currentSubmission) return;
        iltViolationCount++;
        iltPersistProgress();
        if (iltViolationCount >= 3) {
            violationBanner.style.display = 'block';
            violationBanner.textContent = '🚫 Bạn đã vi phạm lần thứ 3 (' + reason + '). Bài làm đã được TỰ ĐỘNG NỘP.';
            iltSubmitTest(true);
        } else {
            violationBanner.style.display = 'block';
            violationBanner.textContent = '⚠️ Cảnh báo vi phạm lần ' + iltViolationCount + '/3 (' + reason + '). Vi phạm lần thứ 3, bài sẽ tự động được nộp.';
        }
    }
    // [SỬA LỖI] Chỉ tính là vi phạm nếu bị ẩn đi >= ngưỡng thời gian tối thiểu,
    // tránh nộp bài oan vì mất focus tức thời (thông báo, popup xin quyền...).
    const ILT_HIDDEN_GRACE_MS = 1500;
    function iltOnVisibilityChange() {
        if (document.hidden) {
            iltHiddenSinceMs = Date.now();
        } else if (iltHiddenSinceMs !== null) {
            const hiddenDurationMs = Date.now() - iltHiddenSinceMs;
            let wasReload = false;
            try { wasReload = sessionStorage.getItem(ILT_RELOAD_FLAG_KEY) === '1'; } catch (e) {}
            iltHiddenSinceMs = null;
            if (!wasReload && hiddenDurationMs >= ILT_HIDDEN_GRACE_MS) iltRecordViolation('chuyển sang tab/cửa sổ khác');
            try { sessionStorage.removeItem(ILT_RELOAD_FLAG_KEY); } catch (e) {}
        }
    }
    function iltOnBeforeUnload() {
        try { sessionStorage.setItem(ILT_RELOAD_FLAG_KEY, '1'); } catch (e) {}
    }
    function iltOnCopyCut(e) {
        e.preventDefault();
        iltRecordViolation('cố gắng copy nội dung bài nghe');
    }
    function iltOnContextMenu(e) {
        e.preventDefault();
    }
    function iltOnKeyDown(e) {
        if (e.key === 'PrintScreen') { iltRecordViolation('cố gắng chụp màn hình'); }
        const blockedCombo = (e.key === 'F12') ||
            ((e.ctrlKey || e.metaKey) && e.shiftKey && ['I', 'J', 'C', 'i', 'j', 'c'].includes(e.key)) ||
            ((e.ctrlKey || e.metaKey) && ['u', 'U', 'p', 'P', 's', 'S'].includes(e.key));
        if (blockedCombo) { e.preventDefault(); iltRecordViolation('cố gắng dùng công cụ không được phép'); }
    }
    function iltOnKeyUp(e) {
        if (e.key === 'PrintScreen') { iltRecordViolation('cố gắng chụp màn hình'); }
    }
    function iltSetupAntiCheat() {
        if (iltAntiCheatActive) return;
        iltAntiCheatActive = true;
        iltHiddenSinceMs = null;
        document.addEventListener('visibilitychange', iltOnVisibilityChange);
        window.addEventListener('beforeunload', iltOnBeforeUnload);
        takeView.addEventListener('copy', iltOnCopyCut);
        takeView.addEventListener('cut', iltOnCopyCut);
        takeView.addEventListener('contextmenu', iltOnContextMenu);
        document.addEventListener('keydown', iltOnKeyDown);
        document.addEventListener('keyup', iltOnKeyUp);
        document.addEventListener('keydown', iltHandleHighlightUndoRedoKeydown);
    }
    function iltTeardownAntiCheat() {
        if (!iltAntiCheatActive) return;
        iltAntiCheatActive = false;
        document.removeEventListener('visibilitychange', iltOnVisibilityChange);
        window.removeEventListener('beforeunload', iltOnBeforeUnload);
        takeView.removeEventListener('copy', iltOnCopyCut);
        takeView.removeEventListener('cut', iltOnCopyCut);
        takeView.removeEventListener('contextmenu', iltOnContextMenu);
        document.removeEventListener('keydown', iltOnKeyDown);
        document.removeEventListener('keyup', iltOnKeyUp);
        document.removeEventListener('keydown', iltHandleHighlightUndoRedoKeydown);
        clearInterval(iltTestTimerInterval);
        iltTestTimerInterval = null;
        iltStopTts();
        if (iltAudioEl) { if (iltAudioEl._setAllowPause) iltAudioEl._setAllowPause(); try { iltAudioEl.pause(); } catch (e) {} }
    }

    // =====================================================================
    // ===== ĐỒNG HỒ ĐẾM GIỜ (thời gian do giảng viên đặt) =================
    // =====================================================================
    function iltStartTimer(durationMinutes, startedAtIso) {
        clearInterval(iltTestTimerInterval);
        if (!durationMinutes) { takeTimerEl.style.display = 'none'; return; }
        takeTimerEl.style.display = 'inline-block';
        const startedAtMs = startedAtIso ? new Date(startedAtIso).getTime() : Date.now();
        const totalSeconds = durationMinutes * 60;
        function tick() {
            const elapsed = Math.floor((Date.now() - startedAtMs) / 1000);
            const remaining = Math.max(0, totalSeconds - elapsed);
            const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
            const ss = String(remaining % 60).padStart(2, '0');
            takeTimerEl.textContent = '⏱️ ' + mm + ':' + ss;
            takeTimerEl.classList.toggle('ctest-timer-low', remaining <= 60);
            if (remaining <= 0) {
                clearInterval(iltTestTimerInterval);
                violationBanner.style.display = 'block';
                violationBanner.textContent = '⏰ Hết thời gian làm bài — bài làm đã được tự động nộp.';
                iltSubmitTest(true);
            }
        }
        tick();
        iltTestTimerInterval = setInterval(tick, 1000);
    }

    // =====================================================================
    // ===== PHÁT AUDIO ẨN — tự phát 1 lần, không cho tạm dừng/nghe lại ====
    // "Không hiện audio": dùng đối tượng Audio() thuần JS, KHÔNG gắn thẻ
    // <audio> nào lên giao diện nên học viên không thấy/điều khiển được.
    // =====================================================================

    // IELTS bài luyện mới dùng transcript tự biên soạn và TTS của trình duyệt.
    // Không phát lại khi đang thi; bài cũ vẫn sử dụng MP3 và cách phát ban đầu.
    let iltTtsSerial = 0;
    let iltTtsUtterance = null;
    function iltStopTts() {
        iltTtsSerial++;
        if (iltTtsUtterance && 'speechSynthesis' in window) {
            try { window.speechSynthesis.cancel(); } catch (_) {}
        }
        iltTtsUtterance = null;
    }
    function iltPrepareTtsPlayer(test, isPreview) {
        iltStopTts();
        takeAudioBar.innerHTML = '';
        takeAudioBar.style.display = 'block';
        const pieces = [];
        (test.parts || []).forEach((part, pi) => {
            pieces.push({ text: 'Part ' + (pi + 1) + '. Listen carefully.', voice: 0 });
            const box = document.createElement('div');
            box.innerHTML = part.transcript_html || '';
            const paragraphs = Array.from(box.querySelectorAll('p'));
            if (paragraphs.length) {
                paragraphs.forEach((p, i) => {
                    const speechText = (p.textContent || '').trim().replace(/\s+/g, ' ');
                    if (speechText) pieces.push({ text: speechText, voice: p.hasAttribute('data-voice') ? (Number(p.getAttribute('data-voice')) || 0) : i % 2 });
                });
            } else {
                const speechText = (box.textContent || '').trim().replace(/\s+/g, ' ');
                if (speechText) pieces.push({ text: speechText, voice: 0 });
            }
        });
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'grammar-admin-btn grammar-admin-btn-primary';
        button.textContent = isPreview ? '▶ Nghe thử bài này (giọng máy)' : '▶ Bắt đầu nghe (chỉ một lần)';
        const status = document.createElement('span');
        status.setAttribute('role', 'status');
        status.style.marginLeft = '10px';
        status.textContent = 'Giọng đọc tiếng Anh tự động · âm thanh không phải MP3 gốc của IELTS Online Tests';
        takeAudioBar.appendChild(button);
        takeAudioBar.appendChild(status);
        if (!('speechSynthesis' in window)) {
            button.disabled = true;
            status.textContent = 'Trình duyệt này không hỗ trợ giọng đọc. Hãy mở bằng Chrome hoặc Edge.';
            return;
        }
        let used = false;
        button.addEventListener('click', () => {
            if (used && !isPreview) return;
            iltStopTts();
            const serial = iltTtsSerial;
            const engine = window.speechSynthesis;
            const voices = engine.getVoices().filter(v => /^en([_-]|$)/i.test(v.lang || ''));
            voices.sort((a,b) => Number(/^en[-_]GB/i.test(b.lang)) - Number(/^en[-_]GB/i.test(a.lang)));
            const pos = isPreview ? 0 : Math.min(Math.max(0, Math.floor(iltAudioPosition)), pieces.length);
            used = true;
            button.disabled = !isPreview;
            status.textContent = 'Đang phát audio từ giọng đọc trình duyệt...';
            function next(i) {
                if (serial !== iltTtsSerial || currentMode === 'result') return;
                if (i >= pieces.length) {
                    status.textContent = 'Đã phát hết 4 Parts.';
                    iltTtsUtterance = null;
                    return;
                }
                const u = new SpeechSynthesisUtterance(pieces[i].text);
                u.lang = 'en-GB';
                u.rate = 0.88;
                u.pitch = pieces[i].voice ? 1.08 : 0.96;
                if (voices.length) u.voice = voices[pieces[i].voice % voices.length];
                u.onend = () => {
                    if (serial !== iltTtsSerial) return;
                    if (!isPreview) {
                        iltAudioPosition = i + 1;
                        iltScheduleProgressSave();
                    }
                    next(i + 1);
                };
                u.onerror = (err) => {
                    if (serial !== iltTtsSerial) return;
                    status.textContent = 'Không phát được giọng đọc (' + (err.error || 'unknown') + '). Kiểm tra âm lượng và thử lại trong Chrome/Edge.';
                    if (isPreview) button.disabled = false;
                };
                iltTtsUtterance = u;
                try { engine.speak(u); } catch (e) {
                    status.textContent = 'Lỗi giọng đọc: ' + e.message;
                    if (isPreview) button.disabled = false;
                }
            }
            next(pos);
        });
    }

    function iltStartAudioPlayback(rawUrl) {
        if (String(rawUrl || '').startsWith('tts:')) {
            iltPrepareTtsPlayer(currentTakeTest, false);
            return;
        }
        iltStopTts();
        if (iltAudioEl) { try { iltAudioEl.pause(); } catch (e) {} iltAudioEl = null; }
        if (!rawUrl) return;
        // [MỚI] Lấy Signed URL đã qua kiểm tra băng thông TRƯỚC khi dựng đối tượng Audio — vì
        // audio này tự phát ngay (preload='auto' + gọi load() ngay bên dưới) nên không thể chặn
        // lúc bấm Play như các nơi khác (lúc đó trình duyệt đã có thể tải link public rồi).
        resolvePlayableAudioUrl(rawUrl).then(url => {
            const audio = new Audio(url);
            audio.preload = 'auto';
            let allowPause = false; // chỉ bật true khi bài đã nộp / rời trang để việc dừng audio là hợp lệ
            audio.addEventListener('loadedmetadata', () => {
                if (iltAudioPosition > 0 && isFinite(audio.duration) && iltAudioPosition < audio.duration) {
                    try { audio.currentTime = iltAudioPosition; } catch (e) {}
                }
                audio.play().catch(() => { iltShowManualPlayFallback(audio); });
            });
            audio.addEventListener('timeupdate', () => { iltAudioPosition = audio.currentTime; });
            audio.addEventListener('pause', () => {
                // Không cho phép tạm dừng — nếu bị hệ thống/tai nghe ngắt giữa chừng thì tự phát tiếp ngay.
                if (!allowPause && !audio.ended) { audio.play().catch(() => {}); }
            });
            audio.addEventListener('ended', () => { allowPause = true; });
            audio._setAllowPause = () => { allowPause = true; };
            iltAudioEl = audio;
            audio.load();
        }).catch(err => {
            console.error('Lỗi khi lấy audio bài nghe IELTS:', err.message);
            alert(err.message || 'Không thể tải file audio bài nghe.');
        });
    }
    function iltShowManualPlayFallback(audio) {
        // Một vài trình duyệt vẫn chặn autoplay dù đã có thao tác bấm trước đó — hiện 1 nút
        // bấm để mở khoá phát audio (không tính là "nghe lại" vì audio chưa từng chạy được).
        violationBanner.style.display = 'block';
        violationBanner.innerHTML = '🔊 Trình duyệt đang chặn tự động phát âm thanh — ' +
            '<button type="button" id="ilt-manual-play-btn" class="grammar-admin-btn grammar-admin-btn-primary" style="margin-left:8px;">Bấm để bắt đầu nghe</button>';
        const btn = document.getElementById('ilt-manual-play-btn');
        if (btn) btn.addEventListener('click', () => {
            audio.play().then(() => {
                violationBanner.style.display = iltViolationCount > 0 ? 'block' : 'none';
                if (iltViolationCount > 0) violationBanner.textContent = '⚠️ Bạn đã vi phạm ' + iltViolationCount + '/3 lần trước đó trong bài này.';
            }).catch(() => {});
        });
    }

    // =====================================================================
    // ===== HỘP THOẠI "SẴN SÀNG LÀM BÀI CHƯA" =============================
    // =====================================================================
    function iltOpenReadyModal(test) {
        iltPendingStartTest = test;
        const mins = test.duration_minutes ? (test.duration_minutes + ' phút') : 'không giới hạn';
        readyModalText.textContent = 'Bài nghe "' + (test.title || '') + '" — thời gian làm bài: ' + mins + '.';
        readyModal.style.display = 'flex';
    }
    function iltCloseReadyModal() {
        readyModal.style.display = 'none';
        iltPendingStartTest = null;
    }
    if (readyCancelBtn) readyCancelBtn.addEventListener('click', iltCloseReadyModal);
    if (readyStartBtn) readyStartBtn.addEventListener('click', async () => {
        const test = iltPendingStartTest;
        if (!test) return;
        readyStartBtn.disabled = true;
        try {
            await iltStartRealTake(test);
        } finally {
            readyStartBtn.disabled = false;
            readyModal.style.display = 'none';
            iltPendingStartTest = null;
        }
    });

    // =====================================================================
    // ===== BẮT ĐẦU / TIẾP TỤC LÀM BÀI THẬT (có chống gian lận) ===========
    // =====================================================================
    async function iltStartRealTake(test) {
        currentTakeTest = test;
        currentMode = 'take';
        currentAnswers = {};
        currentHighlights = [];
        iltHighlightUndoStack = [];
        iltHighlightRedoStack = [];
        iltViolationCount = 0;
        iltAudioPosition = 0;
        currentSubmission = null;
        try {
            if (currentUserId) {
                const { data: existing } = await sb.from('ielts_listening_submissions')
                    .select('*').eq('test_id', test.id).eq('user_id', currentUserId).maybeSingle();
                if (!existing) {
                    const { data, error } = await sb.from('ielts_listening_submissions').insert({
                        test_id: test.id, user_id: currentUserId, user_email: currentEmail,
                        answers: {}, highlights: [], violation_count: 0, audio_position: 0,
                        status: 'in_progress', started_at: new Date().toISOString()
                    }).select().single();
                    if (error) throw error;
                    currentSubmission = data;
                } else if (existing.status === 'in_progress') {
                    currentSubmission = existing;
                    currentAnswers = existing.answers || {};
                    currentHighlights = existing.highlights || [];
                    iltViolationCount = existing.violation_count || 0;
                    iltAudioPosition = existing.audio_position || 0;
                } else {
                    // "Làm lại": ghi đè bằng 1 lượt làm mới, xoá sạch dữ liệu lần làm trước.
                    const { data, error } = await sb.from('ielts_listening_submissions').update({
                        answers: {}, highlights: [], violation_count: 0, audio_position: 0,
                        status: 'in_progress', started_at: new Date().toISOString(),
                        score: null, total: null, submitted_at: null
                    }).eq('id', existing.id).select().single();
                    if (error) throw error;
                    currentSubmission = data;
                }
            }
        } catch (err) {
            alert('Không thể mở bài nghe: ' + err.message);
            return;
        }

        takeTitleEl.textContent = '🎧 ' + (test.title || '');
        takeAudioBar.innerHTML = '';
        takeAudioBar.style.display = 'none'; // "Không hiện audio" khi làm bài thật
        takeBodyEl.innerHTML = '';
        const { el, total } = renderTestBody(test, 'take');
        takeBodyEl.appendChild(el);
        iltBuildPartNav();
        iltShowPart(0);
        if (answerSheetEl) answerSheetEl.style.display = '';
        if (answerSheetToggleBtn) answerSheetToggleBtn.style.display = '';
        iltBuildAnswerSheet(total);
        // Khôi phục lại các highlight đã lưu (nếu học viên lỡ tải lại trang giữa chừng).
        takeBodyEl.querySelectorAll('.ilt-render-part').forEach(partEl => {
            iltApplyHighlightsForPart(partEl, Number(partEl.dataset.partIdx));
        });
        takeBodyEl.removeEventListener('mouseup', iltHandleSelectionMouseUp);
        takeBodyEl.removeEventListener('touchend', iltHandleSelectionMouseUp);
        takeBodyEl.removeEventListener('click', iltHandleClickForHighlight);
        takeBodyEl.addEventListener('mouseup', iltHandleSelectionMouseUp);
        // [FIX iPhone] Bôi đen chọn chữ trên iOS Safari dùng cơ chế "tay cầm" (selection handles)
        // của hệ điều hành, không phát sinh sự kiện 'mouseup' đáng tin cậy như trên desktop —
        // nên phải lắng nghe thêm 'touchend' để lưu lại phần bôi đen khi học viên dùng tay chọn chữ.
        takeBodyEl.addEventListener('touchend', iltHandleSelectionMouseUp);
        takeBodyEl.addEventListener('click', iltHandleClickForHighlight);

        submitBtn.style.display = 'inline-block';
        violationBanner.style.display = iltViolationCount > 0 ? 'block' : 'none';
        if (iltViolationCount > 0) violationBanner.textContent = '⚠️ Bạn đã vi phạm ' + iltViolationCount + '/3 lần trước đó trong bài này.';
        showView('take');

        iltSetupAntiCheat();
        iltStartTimer(test.duration_minutes, currentSubmission ? currentSubmission.started_at : null);
        iltStartAudioPlayback(test.audio_url);
    }

    // =====================================================================
    // ===== DANH SÁCH BÀI NGHE ============================================
    // =====================================================================
    async function loadTests() {
        listContainer.innerHTML = '<p class="ctest-loading-msg">Đang tải danh sách bài nghe...</p>';
        try {
            const { data, error } = await sb.from('ielts_listening_tests').select('*').order('created_at', { ascending: false });
            if (error) throw error;
            myTestsCache = data || [];
            await renderList();
        } catch (err) {
            listContainer.innerHTML = '<p class="ctest-empty-msg">❌ Không tải được danh sách: ' + iltEscape(err.message) + '</p>';
        }
    }
    async function renderList() {
        adminBar.style.display = isTeacher ? 'flex' : 'none';
        if (!myTestsCache.length) {
            listContainer.innerHTML = '<p class="ctest-empty-msg">' + (isTeacher ? 'Chưa có bài nghe nào — bấm "➕ Tạo bài nghe mới" để bắt đầu.' : 'Hiện chưa có bài nghe IELTS nào.') + '</p>';
            return;
        }
        let mySubs = {};
        if (!isTeacher && currentUserId) {
            try {
                const ids = myTestsCache.map(t => t.id);
                const { data: subs } = await sb.from('ielts_listening_submissions').select('*').eq('user_id', currentUserId).in('test_id', ids);
                (subs || []).forEach(s => { mySubs[s.test_id] = s; });
            } catch (e) { /* bảng có thể chưa tồn tại — bỏ qua, vẫn hiển thị danh sách bình thường */ }
        }
        listContainer.innerHTML = '';
        myTestsCache.forEach(test => {
            const row = document.createElement('div');
            row.className = 'ctest-test-row';
            const total = countTotalQuestions(test);
            const sub = mySubs[test.id];
            const submitted = sub && sub.status !== 'in_progress';
            const inProgress = sub && sub.status === 'in_progress';
            row.innerHTML =
                '<div class="ctest-test-row-main">' +
                    '<div class="ctest-test-title">🎧 ' + iltEscape(test.title || '(Chưa đặt tên)') + '</div>' +
                    '<div class="ctest-test-meta">' + total + ' câu hỏi · 4 Parts' +
                        (submitted ? ' · Điểm gần nhất: ' + sub.score + '/' + sub.total : (inProgress ? ' · ⏸️ Đang làm dở' : '')) +
                    '</div>' +
                '</div>' +
                '<div class="ctest-test-row-actions"></div>';
            const actions = row.querySelector('.ctest-test-row-actions');
            if (isTeacher) {
                const editBtn = document.createElement('button');
                editBtn.className = 'grammar-admin-btn';
                editBtn.textContent = '✏️ Soạn bài';
                editBtn.addEventListener('click', (e) => { e.stopPropagation(); openEditorForTest(test); });
                actions.appendChild(editBtn);
            } else {
                const startBtn = document.createElement('button');
                startBtn.className = 'grammar-admin-btn grammar-admin-btn-primary';
                startBtn.textContent = inProgress ? '⏯️ Tiếp tục làm bài' : (submitted ? '🔁 Làm lại' : '▶️ Bắt đầu làm bài');
                startBtn.addEventListener('click', (e) => { e.stopPropagation(); openTakeView(test, 'take'); });
                actions.appendChild(startBtn);
                if (submitted) {
                    const resBtn = document.createElement('button');
                    resBtn.className = 'grammar-admin-btn';
                    resBtn.textContent = '📊 Kết quả gần nhất';
                    resBtn.addEventListener('click', (e) => { e.stopPropagation(); openResultView(test, sub); });
                    actions.appendChild(resBtn);
                }
            }
            row.addEventListener('click', () => { if (isTeacher) openEditorForTest(test); else openTakeView(test, 'take'); });
            listContainer.appendChild(row);
        });
    }

    // =====================================================================
    // ===== LÀM BÀI / XEM THỬ / NỘP BÀI ===================================
    // =====================================================================
    function openTakeView(test, mode) {
        if (mode === 'take') {
            // Bài nghe thật: hiện hộp thoại "sẵn sàng chưa" trước — chỉ khi bấm "Bắt đầu"
            // mới thật sự mở bài + tự phát audio + bật chống gian lận + đếm giờ.
            iltOpenReadyModal(test);
            return;
        }
        // 'preview' (giảng viên xem thử) — giữ đơn giản: không chống gian lận, không đếm
        // giờ, không Bảng câu trả lời, audio hiện bình thường để giảng viên kiểm tra nội dung.
        currentTakeTest = test;
        currentMode = mode;
        currentAnswers = {};
        currentHighlights = [];
        takeTitleEl.textContent = '👁️ Xem thử: ' + (test.title || '');
        takeAudioBar.innerHTML = '';
        takeAudioBar.style.display = '';
        if (String(test.audio_url || '').startsWith('tts:')) {
            iltPrepareTtsPlayer(test, true);
        } else if (test.audio_url) {
            iltStopTts();
            const audio = document.createElement('audio');
            audio.controls = true;
            audio.className = 'ilt-audio-preview ilt-take-audio';
            audio.src = test.audio_url;
            takeAudioBar.appendChild(audio);
        }
        takeBodyEl.innerHTML = '';
        const { el } = renderTestBody(test, 'preview');
        takeBodyEl.appendChild(el);
        iltBuildPartNav();
        iltShowPart(0);
        if (answerSheetEl) answerSheetEl.style.display = 'none';
        if (answerSheetToggleBtn) answerSheetToggleBtn.style.display = 'none';
        if (violationBanner) violationBanner.style.display = 'none';
        if (takeTimerEl) takeTimerEl.style.display = 'none';
        submitBtn.style.display = 'none';
        showView('take');
    }
    function computeScore(test, answers) {
        currentAnswers = answers;
        const { total, correctCount } = renderTestBody(test, 'result');
        return { total, correctCount };
    }
    async function iltSubmitTest(auto) {
        if (!currentTakeTest) return;
        iltStopTts();
        if (iltAudioEl) { if (iltAudioEl._setAllowPause) iltAudioEl._setAllowPause(); try { iltAudioEl.pause(); } catch (e) {} }
        clearTimeout(iltProgressSaveTimer);
        const answersSnapshot = Object.assign({}, currentAnswers);
        const highlightsSnapshot = currentHighlights.slice();
        const { total, correctCount } = computeScore(currentTakeTest, answersSnapshot);
        let savedOk = false;
        try {
            if (currentUserId) {
                const payload = {
                    answers: answersSnapshot, highlights: highlightsSnapshot,
                    violation_count: iltViolationCount, status: 'submitted',
                    score: correctCount, total: total, submitted_at: new Date().toISOString()
                };
                let data, error;
                if (currentSubmission) {
                    ({ data, error } = await sb.from('ielts_listening_submissions').update(payload).eq('id', currentSubmission.id).select().single());
                } else {
                    ({ data, error } = await sb.from('ielts_listening_submissions')
                        .upsert(Object.assign({ test_id: currentTakeTest.id, user_id: currentUserId, user_email: currentEmail }, payload), { onConflict: 'test_id,user_id' })
                        .select().single());
                }
                if (error) throw error;
                currentSubmission = data;
                savedOk = true;
            }
        } catch (err) {
            if (!auto) alert('Không lưu được kết quả (vẫn xem được điểm): ' + err.message);
        }
        iltTeardownAntiCheat();
        takeBodyEl.innerHTML = ''; // dọn cây DOM của phần làm bài để tránh trùng id với màn hình kết quả
        openResultView(currentTakeTest, currentSubmission || { answers: answersSnapshot, score: correctCount, total: total }, !savedOk);
    }
    if (submitBtn) {
        submitBtn.addEventListener('click', async () => {
            if (!currentTakeTest) return;
            if (!confirm('Nộp bài ngay bây giờ?')) return;
            await iltSubmitTest(false);
        });
    }
    // Bảng quy đổi điểm thô (raw score / 40 câu) sang Band điểm IELTS Listening
    // trên thang 9.0 — theo mức quy đổi phổ biến vẫn dùng trong các đề luyện thi
    // IELTS (chỉ mang tính tham khảo, không phải điểm số chính thức của IELTS).
    const ILT_BAND_TABLE = [
        [39, 9.0], [37, 8.5], [35, 8.0], [32, 7.5], [30, 7.0],
        [26, 6.5], [23, 6.0], [18, 5.5], [16, 5.0], [13, 4.5],
        [10, 4.0], [8, 3.5], [6, 3.0], [4, 2.5], [3, 2.0], [2, 1.5], [1, 1.0]
    ];
    function iltRawScoreToBand(rawOn40) {
        for (const [minRaw, band] of ILT_BAND_TABLE) { if (rawOn40 >= minRaw) return band; }
        return 0;
    }
    function openResultView(test, submissionLike, notSavedNote) {
        currentAnswers = submissionLike.answers || {};
        resultTitleEl.textContent = test.title || '';
        const { el, total, correctCount } = renderTestBody(test, 'result');
        const score = (submissionLike.score !== undefined) ? submissionLike.score : correctCount;
        const tot = (submissionLike.total !== undefined) ? submissionLike.total : total;
        // Quy điểm về thang 40 câu chuẩn IELTS trước khi tra Band (nếu đề không đủ 40 câu).
        const rawOn40 = (tot === 40) ? score : Math.round((score / (tot || 1)) * 40);
        const band = iltRawScoreToBand(rawOn40);
        resultScoreEl.innerHTML = '🎯 Điểm: ' + score + ' / ' + tot +
            '<div class="ilt-band-score">📊 Band điểm ước tính: <b>' + band.toFixed(1) + '</b> / 9.0' +
            (tot !== 40 ? ' <span class="ilt-note">(đã quy đổi tương đương thang 40 câu)</span>' : '') +
            '</div>' +
            '<div class="ilt-note">*Mức quy đổi Band điểm chỉ mang tính tham khảo theo thang phổ biến của IELTS Listening, không phải điểm số chính thức.</div>' +
            (notSavedNote ? '<div class="ilt-note">Đăng nhập để lưu lại điểm số của bạn cho lần sau.</div>' : '');
        resultBodyEl.innerHTML = '';
        resultBodyEl.appendChild(el);
        showView('result');
    }

    // =====================================================================
    // ===== CHUYỂN ĐỔI MÀN HÌNH / MỞ - ĐÓNG FOLDER ========================
    // =====================================================================
    function showView(name) {
        if (name !== 'take') iltStopTts();
        listView.style.display   = name === 'list'   ? 'block' : 'none';
        editorView.style.display = name === 'editor' ? 'block' : 'none';
        takeView.style.display   = name === 'take'   ? 'block' : 'none';
        resultView.style.display = name === 'result' ? 'block' : 'none';
        // Dọn cây DOM của phần làm bài khi rời khỏi màn hình "take" — tránh trùng id
        // ilt-q-N với màn hình kết quả (nội dung sẽ được dựng lại mới mỗi lần vào làm bài).
        if (name !== 'take' && takeBodyEl) takeBodyEl.innerHTML = '';
    }
    const ieltsSampleFolderCard = document.getElementById('ielts-sample-folder-card');
    const ieltsSamplePanel      = document.getElementById('ielts-sample-panel');
    const ieltsSampleBackBtn    = document.getElementById('ielts-sample-back-btn');

    // "đề minh họa IELTS" là thư mục cha — bấm vào để mở ra các dạng đề
    // minh hoạ bên trong (hiện có IELTS Listening Test).
    if (ieltsSampleFolderCard && ieltsSamplePanel) {
        ieltsSampleFolderCard.addEventListener('click', () => {
            kiemtraFolderGrid.style.display = 'none';
            ieltsSamplePanel.style.display = 'block';
        });
    }
    if (ieltsSampleBackBtn && ieltsSamplePanel) {
        ieltsSampleBackBtn.addEventListener('click', () => {
            ieltsSamplePanel.style.display = 'none';
            kiemtraFolderGrid.style.display = '';
        });
    }

    iltFolderCard.addEventListener('click', () => {
        if (ieltsSamplePanel) ieltsSamplePanel.style.display = 'none';
        iltPanel.style.display = 'block';
        showView('list');
        loadTests();
    });
    function backToFolders() {
        iltPanel.style.display = 'none';
        // Quay lại thư mục cha "đề minh họa IELTS" (không phải quay thẳng
        // ra danh sách thư mục gốc của tab Kiểm tra).
        if (ieltsSamplePanel) ieltsSamplePanel.style.display = 'block';
        else kiemtraFolderGrid.style.display = '';
    }
    const listBackBtn = document.getElementById('ilt-list-back-btn');
    if (listBackBtn) listBackBtn.addEventListener('click', backToFolders);
    const editorBackBtn = document.getElementById('ilt-editor-back-btn');
    if (editorBackBtn) editorBackBtn.addEventListener('click', () => { showView('list'); loadTests(); });
    const takeBackBtn = document.getElementById('ilt-take-back-btn');
    if (takeBackBtn) takeBackBtn.addEventListener('click', () => {
        if (currentMode === 'preview') { showView('editor'); return; }
        if (iltAntiCheatActive) {
            if (!confirm('Thoát khỏi bài đang làm? Tiến độ hiện tại đã được lưu, bạn có thể quay lại làm tiếp sau.')) return;
            iltTeardownAntiCheat();
        }
        showView('list'); loadTests();
    });
    const resultBackBtn = document.getElementById('ilt-result-back-btn');
    if (resultBackBtn) resultBackBtn.addEventListener('click', () => { showView('list'); loadTests(); });

    if (answerSheetToggleBtn && answerSheetEl) {
        answerSheetToggleBtn.addEventListener('click', () => { answerSheetEl.classList.toggle('is-open'); });
    }
    if (answerSheetCloseBtn && answerSheetEl) {
        answerSheetCloseBtn.addEventListener('click', () => { answerSheetEl.classList.remove('is-open'); });
    }

    // Chuyển sang mục khác trong ứng dụng (vd "Từ vựng", "Ngữ pháp"...) khi đang làm bài
    // nghe thật cũng được tính là "chuyển tab" theo đúng yêu cầu chống gian lận.
    document.querySelectorAll('.main-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (iltAntiCheatActive && btn.getAttribute('data-main-target') !== 'tab-kiem-tra') {
                iltRecordViolation('chuyển sang mục khác trong ứng dụng khi đang làm bài');
            }
        });
    });

})();
// ===== KẾT THÚC: TAB "KIỂM TRA" > "🎧 IELTS LISTENING TEST" =========

(function initIeltsReadingModule() {

    const iltFolderCard     = document.getElementById('ielts-reading-folder-card');
    const kiemtraFolderGrid = document.getElementById('kiemtra-folder-grid');
    const iltPanel          = document.getElementById('irt-panel');
    if (!iltFolderCard || !iltPanel) return;

    const listView   = document.getElementById('irt-list-view');
    const editorView = document.getElementById('irt-editor-view');
    const takeView   = document.getElementById('irt-take-view');
    const resultView = document.getElementById('irt-result-view');

    const listContainer = document.getElementById('irt-list-container');
    const adminBar       = document.getElementById('irt-admin-bar');
    const createBtn      = document.getElementById('irt-create-btn');

    const titleInput     = document.getElementById('irt-title-input');
    const summaryBar     = document.getElementById('irt-summary-bar');
    const partsContainer = document.getElementById('irt-parts-container');
    const saveStatusEl   = document.getElementById('irt-save-status');
    const previewBtn     = document.getElementById('irt-preview-btn');
    const publishBtn     = document.getElementById('irt-publish-btn');
    const deleteBtn      = document.getElementById('irt-delete-btn');

    const durationInput = document.getElementById('irt-duration-input');

    const takeTitleEl  = document.getElementById('irt-take-title');
    const takeBodyEl   = document.getElementById('irt-take-body');
    const submitBtn    = document.getElementById('irt-submit-btn');
    const takeTimerEl     = document.getElementById('irt-take-timer');
    const violationBanner = document.getElementById('irt-violation-banner');
    const partNavEl       = document.getElementById('irt-part-nav');
    const answerSheetEl   = document.getElementById('irt-answer-sheet');
    const answerSheetGrid = document.getElementById('irt-answer-sheet-grid');
    const answerSheetToggleBtn = document.getElementById('irt-answer-sheet-toggle');
    const answerSheetCloseBtn  = document.getElementById('irt-answer-sheet-close');
    const focusToggleBtn       = document.getElementById('irt-focus-toggle-btn'); // [MỚI] nút bật/tắt chế độ tập trung

    const readyModal     = document.getElementById('irt-ready-modal');
    const readyModalText = document.getElementById('irt-ready-modal-text');
    const readyCancelBtn = document.getElementById('irt-ready-cancel-btn');
    const readyStartBtn  = document.getElementById('irt-ready-start-btn');

    const resultTitleEl = document.getElementById('irt-result-title');
    const resultScoreEl = document.getElementById('irt-result-score');
    const resultBodyEl  = document.getElementById('irt-result-body');

    let currentEditingTestId = null;
    let myTestsCache         = [];
    let currentAnswers       = {};
    let currentMode          = 'take'; // 'take' | 'preview' | 'result'
    let currentTakeTest      = null;
    let iltFocusMode         = true; // [MỚI] chế độ tập trung — mặc định BẬT khi vào làm bài thật

    // [MỚI] state phục vụ: làm bài thật có chống gian lận (chuyển tab/chuyển trang) +
    // đếm giờ + lưu tiến độ dở dang (giữ nguyên khi tải lại trang) + bôi đen (highlight)
    let currentHighlights     = [];   // [{id, partIdx, blockKey, startOffset, endOffset}] — lưu tới khi nộp bài
    let iltHighlightUndoStack = [];   // [{type:'add'|'remove', highlight}] — phục vụ Ctrl+Z
    let iltHighlightRedoStack = [];   // phục vụ Ctrl+Y (hoặc Ctrl+Shift+Z)
    let currentSubmission     = null; // dòng ielts_reading_submissions đang làm dở / vừa nộp
    let currentPartIdx        = 0;    // Passage đang hiển thị (0-2)
    let iltAntiCheatActive    = false;
    let iltHiddenSinceMs      = null;
    let iltViolationCount     = 0;
    let iltTestTimerInterval  = null;
    let iltProgressSaveTimer  = null;
    let iltPendingStartTest   = null; // bài đang chờ xác nhận ở hộp thoại "sẵn sàng chưa"
    const IRT_RELOAD_FLAG_KEY = 'irt_reloading_flag';

    const PART_LABELS = ['PASSAGE 1', 'PASSAGE 2', 'PASSAGE 3'];

    // =========================== TIỆN ÍCH CHUNG ===========================
    function iltUid(prefix) { return (prefix || 'x') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8); }
    function iltEscape(str) { const d = document.createElement('div'); d.textContent = String(str == null ? '' : str); return d.innerHTML; }
    function iltNormalize(s) { return String(s || '').trim().toLowerCase().replace(/\s+/g, ' '); }

    // Trình soạn thảo mini dùng chung cho mọi ô nhập văn bản có định dạng
    // (đoạn văn, hướng dẫn, câu hỏi trắc nghiệm...). Bôi đen rồi bấm U (gạch
    // chân) để tạo "chỗ trống" — có thể gõ nhiều đáp án đúng cách nhau bằng
    // dấu "|" trước khi bôi đen (vd: colour|color) để chấp nhận nhiều cách viết.
    function iltCreateRichEditor(initialHtml, placeholder, hint, small) {
        const wrap = document.createElement('div');
        wrap.className = 'ctest-rich-wrap';
        wrap.innerHTML =
            '<div class="ctest-rich-toolbar">' +
                '<button type="button" class="ctest-rich-btn" data-cmd="bold" title="In đậm"><b>B</b></button>' +
                '<button type="button" class="ctest-rich-btn" data-cmd="underline" title="Gạch chân = tạo chỗ trống"><u>U</u></button>' +
                '<button type="button" class="ctest-rich-btn" data-cmd="italic" title="In nghiêng"><i>I</i></button>' +
                (hint ? '<span class="ctest-rich-hint">' + hint + '</span>' : '') +
            '</div>' +
            '<div class="ctest-rich-editable' + (small ? ' ctest-rich-small' : '') + '" contenteditable="true" data-placeholder="' + iltEscape(placeholder || '') + '"></div>';
        const editable = wrap.querySelector('.ctest-rich-editable');
        editable.innerHTML = initialHtml || '';
        wrap.querySelectorAll('.ctest-rich-btn').forEach(btn => {
            btn.addEventListener('mousedown', e => e.preventDefault());
            btn.addEventListener('click', () => {
                editable.focus();
                document.execCommand(btn.dataset.cmd, false, null);
                editable.dispatchEvent(new Event('input', { bubbles: true }));
            });
        });
        return wrap;
    }
    function iltRichHtml(wrap) {
        const ed = wrap && wrap.querySelector ? wrap.querySelector('.ctest-rich-editable') : null;
        return ed ? ed.innerHTML.trim() : '';
    }

    // [SỬA LỖI] Trước đây chỉ tìm thẻ <u> thật (querySelectorAll('u')). Vấn đề: khi giảng viên
    // bấm CẢ "In đậm" (B) LẪN "Gạch chân" (U) cho cùng 1 từ, một số trình duyệt (đặc biệt
    // Safari trên iPhone/iPad/Mac) không lồng gọn <u> bên trong <b> như Chrome/Edge, mà tạo ra
    // 1 phần tử có "text-decoration: underline" trong thuộc tính style thay vì thẻ <u> — khiến
    // querySelectorAll('u') không tìm thấy từ đó. Hàm này tìm CẢ 2 kiểu: thẻ <u> thật lẫn phần
    // tử có text-decoration:underline trong style, và loại các phần tử lồng bên trong 1 phần tử
    // gạch chân khác để không đếm trùng 1 chỗ trống nhiều lần.
    function iltIsUnderlineEl(el) {
        if (!el || el.nodeType !== 1) return false;
        if (el.tagName.toLowerCase() === 'u') return true;
        const style = el.getAttribute('style') || '';
        return /text-decoration[^;"]*underline/i.test(style);
    }
    function iltFindUnderlineEls(container) {
        const all = Array.from(container.querySelectorAll('*')).filter(iltIsUnderlineEl);
        return all.filter(el => !all.some(other => other !== el && other.contains(el)));
    }

    // Đếm nhanh số chỗ trống (gạch chân) trong 1 đoạn HTML nguồn — dùng để
    // hiển thị số câu ước tính ngay trong khung soạn.
    function iltCountBlanksInHtml(html) {
        const d = document.createElement('div');
        d.innerHTML = html || '';
        return iltFindUnderlineEls(d).length;
    }

    // Tách các phần tử gạch chân trong 1 đoạn HTML thành các "chỗ trống" — mỗi chỗ
    // trống có thể chấp nhận NHIỀU đáp án đúng, phân cách bằng dấu "|".
    function iltParseBlanks(html) {
        const container = document.createElement('div');
        container.innerHTML = html || '';
        const blanks = [];
        iltFindUnderlineEls(container).forEach((elm) => {
            const raw = elm.textContent.trim();
            const accepted = raw.split('|').map(s => s.trim()).filter(Boolean);
            const marker = document.createElement('span');
            marker.className = 'irt-blank-slot';
            marker.setAttribute('data-blank-idx', String(blanks.length));
            blanks.push({ accepted: accepted.length ? accepted : [raw], display: raw });
            elm.replaceWith(marker);
        });
        return { displayHtml: container.innerHTML, blanks };
    }

    // Trường chèn hình: dán URL hoặc tải ảnh trực tiếp lên Supabase Storage.
    function iltImageField(initialUrl) {
        const wrap = document.createElement('div');
        wrap.className = 'ctest-image-field irt-image-field';
        wrap.innerHTML =
            '<label class="news-quiz-edit-label">Hình minh hoạ (tuỳ chọn)</label>' +
            '<div class="irt-image-row">' +
                '<input type="text" class="news-edit-input ctest-image-url-input" placeholder="Dán link ảnh, hoặc tải ảnh lên ở nút bên cạnh...">' +
                '<label class="grammar-admin-btn irt-upload-btn">📤 Tải ảnh lên<input type="file" accept="image/*" class="irt-image-file-input" style="display:none;"></label>' +
            '</div>' +
            '<span class="irt-upload-status"></span>' +
            '<img class="ctest-image-preview" style="display:none;">';
        const input    = wrap.querySelector('.ctest-image-url-input');
        const preview  = wrap.querySelector('.ctest-image-preview');
        const fileIn   = wrap.querySelector('.irt-image-file-input');
        const statusEl = wrap.querySelector('.irt-upload-status');
        input.value = initialUrl || '';
        function refreshPreview() {
            const url = input.value.trim();
            if (url) { preview.src = url; preview.style.display = 'block'; }
            else { preview.style.display = 'none'; }
        }
        input.addEventListener('input', refreshPreview);
        input.addEventListener('input', () => wrap.dispatchEvent(new Event('ctest-changed', { bubbles: true })));
        fileIn.addEventListener('change', async () => {
            const file = fileIn.files && fileIn.files[0];
            if (!file) return;
            if (file.size > 5 * 1024 * 1024) { alert('Ảnh tối đa 5MB.'); fileIn.value = ''; return; }
            statusEl.textContent = 'Đang tải ảnh lên...';
            try {
                const path = (currentEmail || 'gv').split('@')[0] + '/' + Date.now() + '_' + file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
                const { error: upErr } = await sb.storage.from(IRT_IMAGE_BUCKET).upload(path, file, { cacheControl: '3600', upsert: false });
                if (upErr) throw upErr;
                const ref = SUPABASE_URL.split('://')[1].split('.')[0];
                input.value = `https://${ref}.supabase.co/storage/v1/object/public/${IRT_IMAGE_BUCKET}/${path}`;
                refreshPreview();
                statusEl.textContent = '✅ Đã tải ảnh lên.';
                wrap.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
            } catch (err) {
                statusEl.textContent = '❌ Tải ảnh thất bại: ' + err.message;
            }
            fileIn.value = '';
        });
        refreshPreview();
        return wrap;
    }
    function iltImageUrl(wrap) {
        const input = wrap && wrap.querySelector ? wrap.querySelector('.ctest-image-url-input') : null;
        return input ? input.value.trim() : '';
    }

    // =====================================================================
    // ===== KHUNG SOẠN TỪNG LOẠI KHỐI NỘI DUNG (giảng viên) ===============
    // =====================================================================
    function iltBlockShell(type, label) {
        const el = document.createElement('div');
        el.className = 'irt-block irt-block-' + type;
        el.dataset.blockType = type;
        el.dataset.blockId = iltUid('blk');
        el.innerHTML =
            '<div class="irt-block-header">' +
                '<span class="irt-block-label">' + label + '</span>' +
                '<span class="irt-block-actions">' +
                    '<button type="button" class="irt-block-move-btn" data-dir="up" title="Chuyển lên">↑</button>' +
                    '<button type="button" class="irt-block-move-btn" data-dir="down" title="Chuyển xuống">↓</button>' +
                    '<button type="button" class="irt-block-remove-btn" title="Xoá khối này">🗑️</button>' +
                '</span>' +
            '</div>';
        return el;
    }
    function wireBlockChrome(el, body) {
        body.classList.add('irt-block-body');
        el.appendChild(body);
        el.querySelector('.irt-block-remove-btn').addEventListener('click', () => {
            if (!confirm('Xoá khối nội dung này?')) return;
            const list = el.parentElement;
            el.remove();
            list.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        el.querySelectorAll('.irt-block-move-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const dir = btn.dataset.dir;
                if (dir === 'up' && el.previousElementSibling) el.parentElement.insertBefore(el, el.previousElementSibling);
                else if (dir === 'down' && el.nextElementSibling) el.parentElement.insertBefore(el.nextElementSibling, el);
                el.parentElement.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
            });
        });
        return el;
    }

    // ---- Khối: Đoạn văn (điền từ) / Đóng khung ----
    function buildParagraphBlock(data, framed) {
        const el = iltBlockShell(framed ? 'framed' : 'paragraph', framed ? '📦 Đoạn văn đóng khung' : '📝 Đoạn văn (điền từ)');
        const body = document.createElement('div');
        const editor = iltCreateRichEditor(
            data.html || '',
            'Nhập đoạn văn... Bôi đen từ/cụm từ cần ẩn rồi bấm U (gạch chân) để biến thành chỗ trống.',
            'Bôi đen rồi bấm <u>U</u> (gạch chân) để tạo chỗ trống. Có thể gõ nhiều đáp án đúng, cách nhau bằng "|".'
        );
        editor.classList.add('irt-paragraph-editor');
        body.appendChild(editor);
        const countEl = document.createElement('div');
        countEl.className = 'irt-block-count-hint';
        body.appendChild(countEl);
        function refreshCount() {
            const n = iltCountBlanksInHtml(iltRichHtml(editor));
            countEl.textContent = n ? ('→ ' + n + ' chỗ trống trong đoạn này') : '→ đoạn văn này chưa có chỗ trống nào (chỉ là nội dung hiển thị)';
        }
        editor.addEventListener('input', refreshCount);
        refreshCount();
        return wireBlockChrome(el, body);
    }
    function collectParagraphBlock(el, framed) {
        return { id: el.dataset.blockId, type: framed ? 'framed' : 'paragraph', html: iltRichHtml(el.querySelector('.irt-paragraph-editor')) };
    }

    // ---- Khối: Bảng — tiện ích dùng chung để GHÉP Ô (merge cells) --------
    // Thuật toán "occupancy grid" chuẩn: duyệt các <tr>/<td> thật trong DOM,
    // suy ra vị trí (hàng, cột) thật của từng ô kể cả khi đã có ô bị ghép
    // (colspan/rowspan) từ trước — dùng để kiểm tra vùng chọn có phải là
    // 1 hình chữ nhật liền khối hay không, và để dựng lại bảng sau khi ghép/bỏ ghép.
    function iltTableOccupancy(tableEl) {
        const rows = Array.from(tableEl.querySelectorAll(':scope > tr'));
        const grid = [];
        const cellPos = new Map();
        rows.forEach((tr, rIdx) => {
            if (!grid[rIdx]) grid[rIdx] = [];
            let colPtr = 0;
            Array.from(tr.children).forEach(td => {
                while (grid[rIdx][colPtr]) colPtr++;
                const rowspan = td.rowSpan || 1;
                const colspan = td.colSpan || 1;
                for (let rr = 0; rr < rowspan; rr++) {
                    if (!grid[rIdx + rr]) grid[rIdx + rr] = [];
                    for (let cc = 0; cc < colspan; cc++) grid[rIdx + rr][colPtr + cc] = td;
                }
                cellPos.set(td, { row: rIdx, col: colPtr, rowspan, colspan });
                colPtr += colspan;
            });
        });
        const numRows = grid.length;
        let numCols = 0;
        grid.forEach(r => { numCols = Math.max(numCols, r.length); });
        return { grid, cellPos, numRows, numCols };
    }
    function iltRebuildTable(tableEl, grid, cellPos, numRows, numCols, makeCellFn) {
        tableEl.innerHTML = '';
        for (let r = 0; r < numRows; r++) {
            const tr = document.createElement('tr');
            for (let c = 0; c < numCols; c++) {
                const td = grid[r] && grid[r][c];
                if (!td) continue;
                const pos = cellPos.get(td);
                if (!pos || pos.row !== r || pos.col !== c) continue; // chỉ vẽ tại đúng ô góc trên-trái
                const cellDiv = td.querySelector('.irt-table-cell');
                const newTd = makeCellFn(cellDiv ? cellDiv.innerHTML : '');
                if (pos.colspan > 1) newTd.colSpan = pos.colspan;
                if (pos.rowspan > 1) newTd.rowSpan = pos.rowspan;
                tr.appendChild(newTd);
            }
            tableEl.appendChild(tr);
        }
    }
    function iltRefreshMergeUI(tableEl, onUnmerge) {
        Array.from(tableEl.querySelectorAll(':scope > tr > td')).forEach(td => {
            const isMerged = (td.colSpan > 1 || td.rowSpan > 1);
            td.classList.toggle('irt-cell-merged', isMerged);
            let btn = td.querySelector('.irt-unmerge-btn');
            if (isMerged && !btn) {
                btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'irt-unmerge-btn';
                btn.title = 'Bỏ ghép ô này';
                btn.textContent = '✂️';
                btn.addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); });
                btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); onUnmerge(td); });
                td.appendChild(btn);
            } else if (!isMerged && btn) {
                btn.remove();
            }
        });
    }
    function iltMergeSelectedCells(tableEl, makeCellFn) {
        const selected = Array.from(tableEl.querySelectorAll('td.irt-cell-selected'));
        if (selected.length < 2) { alert('Giữ phím Ctrl (⌘ trên Mac) rồi bấm chọn ít nhất 2 ô cần ghép, sau đó bấm "Ghép ô".'); return; }
        const { grid, cellPos, numRows, numCols } = iltTableOccupancy(tableEl);
        let minR = Infinity, maxR = -Infinity, minC = Infinity, maxC = -Infinity;
        selected.forEach(td => {
            const p = cellPos.get(td);
            if (!p) return;
            minR = Math.min(minR, p.row); maxR = Math.max(maxR, p.row + p.rowspan - 1);
            minC = Math.min(minC, p.col); maxC = Math.max(maxC, p.col + p.colspan - 1);
        });
        const selectedSet = new Set(selected);
        for (let r = minR; r <= maxR; r++) {
            for (let c = minC; c <= maxC; c++) {
                const td = grid[r] && grid[r][c];
                if (!td || !selectedSet.has(td)) { alert('Vùng chọn phải tạo thành 1 khối hình chữ nhật liền nhau thì mới ghép được.'); return; }
            }
        }
        const uniqueTds = Array.from(selectedSet).sort((a, b) => {
            const pa = cellPos.get(a), pb = cellPos.get(b);
            return (pa.row - pb.row) || (pa.col - pb.col);
        });
        const master = uniqueTds[0];
        const combinedHtml = uniqueTds
            .map(td => { const cd = td.querySelector('.irt-table-cell'); return cd ? cd.innerHTML.trim() : ''; })
            .filter(Boolean)
            .join('<br>');
        const masterCellDiv = master.querySelector('.irt-table-cell');
        if (masterCellDiv) masterCellDiv.innerHTML = combinedHtml;
        const newCellPos = new Map(cellPos);
        newCellPos.set(master, { row: minR, col: minC, rowspan: maxR - minR + 1, colspan: maxC - minC + 1 });
        uniqueTds.slice(1).forEach(td => newCellPos.delete(td));
        const newGrid = [];
        for (let r = 0; r < numRows; r++) {
            newGrid[r] = [];
            for (let c = 0; c < numCols; c++) {
                newGrid[r][c] = (r >= minR && r <= maxR && c >= minC && c <= maxC) ? master : (grid[r] ? grid[r][c] : null);
            }
        }
        iltRebuildTable(tableEl, newGrid, newCellPos, numRows, numCols, makeCellFn);
    }
    function iltUnmergeCell(tableEl, td, makeCellFn) {
        const { grid, cellPos, numRows, numCols } = iltTableOccupancy(tableEl);
        const p = cellPos.get(td);
        if (!p || (p.rowspan <= 1 && p.colspan <= 1)) return;
        const newCellPos = new Map(cellPos);
        newCellPos.set(td, { row: p.row, col: p.col, rowspan: 1, colspan: 1 });
        const newGrid = [];
        for (let r = 0; r < numRows; r++) newGrid[r] = (grid[r] || []).slice();
        for (let r = p.row; r < p.row + p.rowspan; r++) {
            for (let c = p.col; c < p.col + p.colspan; c++) {
                if (r === p.row && c === p.col) continue;
                const emptyTd = makeCellFn('');
                newGrid[r][c] = emptyTd;
                newCellPos.set(emptyTd, { row: r, col: c, rowspan: 1, colspan: 1 });
            }
        }
        iltRebuildTable(tableEl, newGrid, newCellPos, numRows, numCols, makeCellFn);
    }

    // ---- Khối: Bảng ----
    function buildTableBlock(data) {
        const el = iltBlockShell('table', '📊 Bảng');
        const body = document.createElement('div');
        body.classList.add('irt-table-block-body');

        const toolbar = document.createElement('div');
        toolbar.className = 'ctest-rich-toolbar irt-table-toolbar';
        toolbar.innerHTML =
            '<button type="button" class="ctest-rich-btn" data-cmd="bold" title="In đậm"><b>B</b></button>' +
            '<button type="button" class="ctest-rich-btn" data-cmd="underline" title="Gạch chân = tạo chỗ trống"><u>U</u></button>' +
            '<button type="button" class="ctest-rich-btn" data-cmd="italic" title="In nghiêng"><i>I</i></button>' +
            '<span class="ctest-rich-hint">Bấm vào 1 ô rồi bôi đen từ cần ẩn, bấm <u>U</u> (gạch chân) để tạo chỗ trống trong ô đó. Giữ <b>Ctrl</b> (⌘ trên Mac) rồi bấm chọn nhiều ô liền khối để ghép lại; bấm ✂️ trên ô đã ghép để tách ra lại.</span>';
        body.appendChild(toolbar);

        let lastFocusedCell = null;
        toolbar.querySelectorAll('.ctest-rich-btn').forEach(btn => {
            btn.addEventListener('mousedown', e => e.preventDefault());
            btn.addEventListener('click', () => {
                if (!lastFocusedCell) return;
                lastFocusedCell.focus();
                document.execCommand(btn.dataset.cmd, false, null);
                lastFocusedCell.dispatchEvent(new Event('input', { bubbles: true }));
            });
        });

        const tableWrap = document.createElement('div');
        tableWrap.className = 'irt-table-editor-wrap';
        const table = document.createElement('table');
        table.className = 'irt-table-editor';
        tableWrap.appendChild(table);
        body.appendChild(tableWrap);

        function makeCell(html) {
            const td = document.createElement('td');
            const cell = document.createElement('div');
            cell.className = 'irt-table-cell';
            cell.contentEditable = 'true';
            cell.innerHTML = html || '';
            cell.addEventListener('focus', () => { lastFocusedCell = cell; });
            td.appendChild(cell);
            return td;
        }
        function currentColCount() {
            const occ = iltTableOccupancy(table);
            return occ.numCols || 2;
        }
        function addRow(cellsHtml) {
            const tr = document.createElement('tr');
            const cols = cellsHtml || new Array(currentColCount()).fill('');
            cols.forEach(h => tr.appendChild(makeCell(h)));
            table.appendChild(tr);
            refreshMerge();
        }
        // Giữ Ctrl/Cmd rồi bấm vào 1 ô để CHỌN (không vào chế độ gõ chữ) — dùng để chọn nhiều ô cần ghép.
        table.addEventListener('mousedown', (e) => {
            if (!(e.ctrlKey || e.metaKey)) return;
            const cellDiv = e.target.closest('.irt-table-cell');
            if (!cellDiv) return;
            e.preventDefault();
            const td = cellDiv.closest('td');
            if (td) td.classList.toggle('irt-cell-selected');
        });
        function refreshMerge() {
            iltRefreshMergeUI(table, (td) => {
                iltUnmergeCell(table, td, makeCell);
                refreshMerge();
                body.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
            });
        }
        function loadInitialRows(rows) {
            table.innerHTML = '';
            rows.forEach(rowArr => {
                const tr = document.createElement('tr');
                rowArr.forEach(c => {
                    const isObj = c && typeof c === 'object';
                    const td = makeCell(isObj ? c.html : c);
                    if (isObj && c.colspan > 1) td.colSpan = c.colspan;
                    if (isObj && c.rowspan > 1) td.rowSpan = c.rowspan;
                    tr.appendChild(td);
                });
                table.appendChild(tr);
            });
        }
        const initRows = (data.rows && data.rows.length) ? data.rows : [['', ''], ['', '']];
        loadInitialRows(initRows);
        refreshMerge();

        const ctrlRow = document.createElement('div');
        ctrlRow.className = 'irt-table-controls';
        ctrlRow.innerHTML =
            '<button type="button" class="ctest-add-row-btn" data-act="add-row">+ Thêm dòng</button>' +
            '<button type="button" class="ctest-add-row-btn" data-act="add-col">+ Thêm cột</button>' +
            '<button type="button" class="ctest-add-row-btn" data-act="del-row">- Xoá dòng cuối</button>' +
            '<button type="button" class="ctest-add-row-btn" data-act="del-col">- Xoá cột cuối</button>' +
            '<button type="button" class="ctest-add-row-btn irt-merge-btn" data-act="merge">🔀 Ghép ô đã chọn</button>';
        body.appendChild(ctrlRow);
        ctrlRow.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-act]');
            if (!btn) return;
            const act = btn.dataset.act;
            if (act === 'add-row') { addRow(); }
            else if (act === 'add-col') { Array.from(table.querySelectorAll(':scope > tr')).forEach(tr => tr.appendChild(makeCell(''))); refreshMerge(); }
            else if (act === 'del-row') {
                const occ = iltTableOccupancy(table);
                if (occ.numRows <= 1) return;
                const lastRow = occ.numRows - 1;
                let blocked = false;
                occ.cellPos.forEach(pos => { if (pos.rowspan > 1 && pos.row < lastRow && pos.row + pos.rowspan - 1 >= lastRow) blocked = true; });
                if (blocked) { alert('Không thể xoá dòng cuối vì có ô đã ghép trải xuống dòng này. Hãy bấm ✂️ để bỏ ghép ô đó trước.'); return; }
                if (table.children.length > 1) table.lastElementChild.remove();
                refreshMerge();
            }
            else if (act === 'del-col') {
                const occ = iltTableOccupancy(table);
                if (occ.numCols <= 1) return;
                const lastCol = occ.numCols - 1;
                let blocked = false;
                occ.cellPos.forEach(pos => { if (pos.colspan > 1 && pos.col < lastCol && pos.col + pos.colspan - 1 >= lastCol) blocked = true; });
                if (blocked) { alert('Không thể xoá cột cuối vì có ô đã ghép trải qua cột này. Hãy bấm ✂️ để bỏ ghép ô đó trước.'); return; }
                Array.from(table.querySelectorAll(':scope > tr')).forEach(tr => { if (tr.lastElementChild) tr.lastElementChild.remove(); });
                refreshMerge();
            }
            else if (act === 'merge') {
                iltMergeSelectedCells(table, makeCell);
                refreshMerge();
            }
            body.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });

        return wireBlockChrome(el, body);
    }
    function collectTableBlock(el) {
        const rows = Array.from(el.querySelectorAll('.irt-table-editor > tr')).map(tr =>
            Array.from(tr.children).map(td => {
                const cellDiv = td.querySelector('.irt-table-cell');
                const html = cellDiv ? cellDiv.innerHTML.trim() : '';
                const colspan = td.colSpan > 1 ? td.colSpan : 1;
                const rowspan = td.rowSpan > 1 ? td.rowSpan : 1;
                return (colspan > 1 || rowspan > 1) ? { html, colspan, rowspan } : html;
            })
        );
        return { id: el.dataset.blockId, type: 'table', rows };
    }

    // ---- Khối: Hình ảnh ----
    function buildImageBlock(data) {
        const el = iltBlockShell('image', '🖼️ Hình ảnh');
        const body = document.createElement('div');
        body.appendChild(iltImageField(data.url));
        const capInput = document.createElement('input');
        capInput.type = 'text';
        capInput.className = 'news-edit-input irt-image-caption-input';
        capInput.placeholder = 'Chú thích ảnh (tuỳ chọn)';
        capInput.value = data.caption || '';
        body.appendChild(capInput);
        return wireBlockChrome(el, body);
    }
    function collectImageBlock(el) {
        return {
            id: el.dataset.blockId, type: 'image',
            url: iltImageUrl(el.querySelector('.irt-image-field')),
            caption: el.querySelector('.irt-image-caption-input').value.trim()
        };
    }

    // ---- Khối: Trắc nghiệm ----
    function iltOptionsEditor(options, correctIndex) {
        const box = document.createElement('div');
        box.className = 'ctest-options-editor';
        const groupName = iltUid('opt');
        const opts = (options && options.length ? options : ['', '']);
        opts.forEach((text, i) => box.appendChild(optionRow(text, i === correctIndex)));
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'ctest-add-option-btn';
        addBtn.textContent = '+ Thêm đáp án';
        addBtn.addEventListener('click', () => {
            box.insertBefore(optionRow('', false), addBtn);
            box.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        box.appendChild(addBtn);
        return box;

        function optionRow(text, isCorrect) {
            const row = document.createElement('div');
            row.className = 'ctest-option-row';
            const radio = document.createElement('input');
            radio.type = 'radio';
            radio.name = groupName;
            radio.className = 'ctest-option-correct-radio';
            radio.checked = !!isCorrect;
            const richWrap = iltCreateRichEditor(text, 'Nhập đáp án...', '', true);
            const rm = document.createElement('button');
            rm.type = 'button';
            rm.className = 'ctest-row-remove-btn';
            rm.textContent = '✕';
            rm.addEventListener('click', () => {
                if (box.querySelectorAll('.ctest-option-row').length <= 2) { alert('Cần ít nhất 2 đáp án.'); return; }
                row.remove();
                box.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
            });
            row.appendChild(radio); row.appendChild(richWrap); row.appendChild(rm);
            return row;
        }
    }
    function iltCollectOptions(box) {
        const rows = Array.from(box.querySelectorAll(':scope > .ctest-option-row'));
        const options = rows.map(r => iltRichHtml(r.querySelector('.ctest-rich-wrap')));
        let correct = -1;
        rows.forEach((r, i) => { if (r.querySelector('.ctest-option-correct-radio').checked) correct = i; });
        return { options, correct };
    }

    // ---- Khối: Trắc nghiệm NHIỀU đáp án (ô vuông ✔️, chọn từ 2 đáp án đúng
    // trở lên) — dùng cho dạng "Choose TWO/THREE letters" của IELTS Reading.
    // Khác MCQ thường (1 đáp án, ô tròn): ở đây giảng viên tick ✔️ vào NHIỀU
    // ô đúng, số đáp án đúng đã tick = số câu hỏi (số thứ tự) mà khối này
    // chiếm, học viên phải tick đúng số lượng đó khi làm bài.
    function iltOptionsEditorMulti(options, correctIndices) {
        const box = document.createElement('div');
        box.className = 'ctest-options-editor';
        const opts = (options && options.length ? options : ['', '', '']);
        const correctSet = new Set(correctIndices || []);
        opts.forEach((text, i) => box.appendChild(optionRow(text, correctSet.has(i))));
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'ctest-add-option-btn';
        addBtn.textContent = '+ Thêm đáp án';
        addBtn.addEventListener('click', () => {
            box.insertBefore(optionRow('', false), addBtn);
            box.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        box.appendChild(addBtn);
        return box;

        function optionRow(text, isCorrect) {
            const row = document.createElement('div');
            row.className = 'ctest-option-row';
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.className = 'ctest-option-correct-checkbox';
            checkbox.checked = !!isCorrect;
            checkbox.addEventListener('change', () => box.dispatchEvent(new Event('ctest-changed', { bubbles: true })));
            const richWrap = iltCreateRichEditor(text, 'Nhập đáp án...', '', true);
            const rm = document.createElement('button');
            rm.type = 'button';
            rm.className = 'ctest-row-remove-btn';
            rm.textContent = '✕';
            rm.addEventListener('click', () => {
                if (box.querySelectorAll('.ctest-option-row').length <= 3) { alert('Cần ít nhất 3 đáp án (để có phương án nhiễu).'); return; }
                row.remove();
                box.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
            });
            row.appendChild(checkbox); row.appendChild(richWrap); row.appendChild(rm);
            return row;
        }
    }
    function iltCollectOptionsMulti(box) {
        const rows = Array.from(box.querySelectorAll(':scope > .ctest-option-row'));
        const options = rows.map(r => iltRichHtml(r.querySelector('.ctest-rich-wrap')));
        const correct = [];
        rows.forEach((r, i) => { if (r.querySelector('.ctest-option-correct-checkbox').checked) correct.push(i); });
        return { options, correct };
    }
    function buildMcqMultiBlock(data) {
        const el = iltBlockShell('mcq_multi', '☑️ Trắc nghiệm nhiều đáp án');
        const body = document.createElement('div');
        const promptWrap = iltCreateRichEditor(data.prompt_html || '', 'Nhập câu hỏi (VD: Theo bài đọc, HAI ý nào sau đây đúng?)...', '');
        promptWrap.classList.add('irt-mcq-prompt-editor');
        body.appendChild(promptWrap);
        body.appendChild(iltImageField(data.image_url));

        const hint = document.createElement('div');
        hint.className = 'irt-block-count-hint';
        hint.textContent = '✔️ Tick vào ô trước các đáp án ĐÚNG (từ 2 đáp án trở lên) — số ô đã tick chính là số câu hỏi mà khối này chiếm, học viên sẽ phải chọn đúng bằng số đó khi làm bài.';
        body.appendChild(hint);

        const optionsBox = iltOptionsEditorMulti(data.options, data.correct);
        body.appendChild(optionsBox);

        return wireBlockChrome(el, body);
    }
    function collectMcqMultiBlock(el) {
        const { options, correct } = iltCollectOptionsMulti(el.querySelector('.irt-block-body > .ctest-options-editor'));
        return {
            id: el.dataset.blockId, type: 'mcq_multi',
            prompt_html: iltRichHtml(el.querySelector('.irt-mcq-prompt-editor')),
            image_url: iltImageUrl(el.querySelector('.irt-image-field')),
            options, correct
        };
    }
    function buildMcqBlock(data) {
        const el = iltBlockShell('mcq', '✅ Câu trắc nghiệm');
        const body = document.createElement('div');
        const promptWrap = iltCreateRichEditor(data.prompt_html || '', 'Nhập câu hỏi trắc nghiệm...', '');
        promptWrap.classList.add('irt-mcq-prompt-editor');
        body.appendChild(promptWrap);
        body.appendChild(iltImageField(data.image_url));

        // Điền nhanh cho 2 dạng rất hay gặp trong IELTS Reading: True/False/Not Given
        // và Yes/No/Not Given — bấm là thay ngay 3 đáp án, khỏi gõ tay.
        const presetBar = document.createElement('div');
        presetBar.className = 'irt-mcq-preset-bar';
        presetBar.innerHTML =
            '<button type="button" class="grammar-admin-btn irt-preset-btn" data-preset="tfng">🔤 Điền nhanh: True / False / Not Given</button>' +
            '<button type="button" class="grammar-admin-btn irt-preset-btn" data-preset="ynng">🔤 Điền nhanh: Yes / No / Not Given</button>';
        body.appendChild(presetBar);

        let optionsBox = iltOptionsEditor(data.options, data.correct);
        body.appendChild(optionsBox);

        presetBar.addEventListener('click', (e) => {
            const btn = e.target.closest('.irt-preset-btn');
            if (!btn) return;
            const preset = btn.dataset.preset === 'tfng' ? ['True', 'False', 'Not Given'] : ['Yes', 'No', 'Not Given'];
            const fresh = iltOptionsEditor(preset, -1);
            optionsBox.replaceWith(fresh);
            optionsBox = fresh;
            body.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });

        return wireBlockChrome(el, body);
    }
    function collectMcqBlock(el) {
        const { options, correct } = iltCollectOptions(el.querySelector('.irt-block-body > .ctest-options-editor'));
        return {
            id: el.dataset.blockId, type: 'mcq',
            prompt_html: iltRichHtml(el.querySelector('.irt-mcq-prompt-editor')),
            image_url: iltImageUrl(el.querySelector('.irt-image-field')),
            options, correct
        };
    }

    // ---- Khối: Nối / Ghép (Matching) — dùng cho Matching Heading / Feature /
    // Information / Ending: có 1 ngân hàng đáp án dùng chung, mỗi câu hỏi
    // chọn 1 mục trong ngân hàng (giống hệt cách làm bài thi thật). ----
    function buildMatchingBankRow(key, text) {
        const row = document.createElement('div');
        row.className = 'irt-matching-bank-row';
        row.innerHTML =
            '<input type="text" class="news-edit-input irt-matching-bank-key" placeholder="A / i...">' +
            '<input type="text" class="news-edit-input irt-matching-bank-text" placeholder="Nội dung lựa chọn...">' +
            '<button type="button" class="ctest-row-remove-btn" title="Xoá dòng">✕</button>';
        row.querySelector('.irt-matching-bank-key').value = key || '';
        row.querySelector('.irt-matching-bank-text').value = text || '';
        row.querySelector('.ctest-row-remove-btn').addEventListener('click', () => {
            const list = row.parentElement;
            // Giảng viên có thể xoá hết để ngân hàng đáp án trống nếu chưa cần dùng.
            row.remove();
            list.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        return row;
    }
    function buildMatchingQuestionRow(promptHtml, correct) {
        const row = document.createElement('div');
        row.className = 'irt-matching-question-row';
        const promptWrap = iltCreateRichEditor(promptHtml || '', 'Nội dung câu hỏi (VD: Đoạn văn B / Statement 1...)', '', true);
        promptWrap.classList.add('irt-matching-question-prompt');
        const correctInput = document.createElement('input');
        correctInput.type = 'text';
        correctInput.className = 'news-edit-input irt-matching-question-correct';
        correctInput.placeholder = 'Đáp án đúng (VD: A)';
        correctInput.value = correct || '';
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'ctest-row-remove-btn';
        rm.textContent = '✕';
        rm.addEventListener('click', () => {
            const list = row.parentElement;
            if (list.querySelectorAll(':scope > .irt-matching-question-row').length <= 1) { alert('Cần ít nhất 1 câu hỏi.'); return; }
            row.remove();
            list.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        row.appendChild(promptWrap); row.appendChild(correctInput); row.appendChild(rm);
        return row;
    }
    function buildMatchingBlock(data) {
        const el = iltBlockShell('matching', '🔗 Nối / Ghép (Matching)');
        const body = document.createElement('div');

        const bankLabel = document.createElement('label');
        bankLabel.className = 'news-quiz-edit-label';
        bankLabel.textContent = 'Ngân hàng đáp án dùng chung (VD Matching Heading dùng i, ii, iii...; Feature/Information/Ending dùng A, B, C...) — có thể để trống';
        body.appendChild(bankLabel);

        const bankList = document.createElement('div');
        bankList.className = 'irt-matching-bank-list';
        const bank = (data.bank && data.bank.length) ? data.bank : [{ key: 'A', text: '' }, { key: 'B', text: '' }];
        bank.forEach(b => bankList.appendChild(buildMatchingBankRow(b.key, b.text)));
        body.appendChild(bankList);

        const addBankBtn = document.createElement('button');
        addBankBtn.type = 'button';
        addBankBtn.className = 'ctest-add-row-btn';
        addBankBtn.textContent = '+ Thêm lựa chọn vào ngân hàng';
        addBankBtn.addEventListener('click', () => {
            bankList.appendChild(buildMatchingBankRow('', ''));
            bankList.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        body.appendChild(addBankBtn);

        const qLabel = document.createElement('label');
        qLabel.className = 'news-quiz-edit-label';
        qLabel.style.marginTop = '14px';
        qLabel.textContent = 'Danh sách câu hỏi (mỗi câu chọn 1 đáp án đúng từ ngân hàng ở trên)';
        body.appendChild(qLabel);

        const qList = document.createElement('div');
        qList.className = 'irt-matching-questions-list';
        const questions = (data.questions && data.questions.length) ? data.questions : [{ prompt_html: '', correct: '' }];
        questions.forEach(q => qList.appendChild(buildMatchingQuestionRow(q.prompt_html, q.correct)));
        body.appendChild(qList);

        const addQBtn = document.createElement('button');
        addQBtn.type = 'button';
        addQBtn.className = 'ctest-add-row-btn';
        addQBtn.textContent = '+ Thêm câu hỏi';
        addQBtn.addEventListener('click', () => {
            qList.appendChild(buildMatchingQuestionRow('', ''));
            qList.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        body.appendChild(addQBtn);

        return wireBlockChrome(el, body);
    }
    function collectMatchingBlock(el) {
        const bank = Array.from(el.querySelectorAll('.irt-matching-bank-row')).map(row => ({
            key: row.querySelector('.irt-matching-bank-key').value.trim(),
            text: row.querySelector('.irt-matching-bank-text').value.trim()
        })).filter(b => b.key);
        const questions = Array.from(el.querySelectorAll('.irt-matching-question-row')).map(row => ({
            prompt_html: iltRichHtml(row.querySelector('.irt-matching-question-prompt')),
            correct: row.querySelector('.irt-matching-question-correct').value.trim()
        }));
        return { id: el.dataset.blockId, type: 'matching', bank, questions };
    }

    const ILT_BLOCK_BUILDERS = {
        paragraph: (d) => buildParagraphBlock(d, false),
        framed:    (d) => buildParagraphBlock(d, true),
        table:     buildTableBlock,
        image:     buildImageBlock,
        mcq:       buildMcqBlock,
        mcq_multi: buildMcqMultiBlock,
        matching:  buildMatchingBlock
    };
    const ILT_BLOCK_COLLECTORS = {
        paragraph: (el) => collectParagraphBlock(el, false),
        framed:    (el) => collectParagraphBlock(el, true),
        table:     collectTableBlock,
        image:     collectImageBlock,
        mcq:       collectMcqBlock,
        mcq_multi: collectMcqMultiBlock,
        matching:  collectMatchingBlock
    };
    function buildBlock(type, data) {
        const fn = ILT_BLOCK_BUILDERS[type];
        return fn ? fn(data || {}) : null;
    }
    function collectBlock(el) {
        const fn = ILT_BLOCK_COLLECTORS[el.dataset.blockType];
        return fn ? fn(el) : null;
    }

    // =====================================================================
    // ===== KHUNG SOẠN PHẦN NHỎ (section) & PART ==========================
    // =====================================================================
    function buildSectionEditor(section) {
        const wrap = document.createElement('div');
        wrap.className = 'irt-section-editor';
        wrap.dataset.sectionId = section.id || iltUid('sec');

        const headerRow = document.createElement('div');
        headerRow.className = 'irt-section-header-row';
        headerRow.innerHTML =
            '<input type="text" class="news-edit-input irt-section-heading-input" placeholder="Tiêu đề phần nhỏ (tuỳ chọn) — VD: Questions 21-25, hoặc Booking Form">' +
            '<button type="button" class="ctest-section-remove-btn irt-section-remove-btn" title="Xoá phần nhỏ này">🗑️</button>';
        headerRow.querySelector('.irt-section-heading-input').value = section.heading || '';
        wrap.appendChild(headerRow);

        const instrEditor = iltCreateRichEditor(section.instruction_html || '', 'Hướng dẫn làm bài (tuỳ chọn) — VD: Write NO MORE THAN TWO WORDS AND/OR A NUMBER.', '', true);
        instrEditor.classList.add('irt-section-instruction-editor');
        wrap.appendChild(instrEditor);

        const blocksList = document.createElement('div');
        blocksList.className = 'irt-blocks-list';
        (section.blocks || []).forEach(b => { const nb = buildBlock(b.type, b); if (nb) blocksList.appendChild(nb); });
        wrap.appendChild(blocksList);

        const addBar = document.createElement('div');
        addBar.className = 'irt-add-block-bar';
        addBar.innerHTML =
            '<button type="button" class="ctest-type-btn" data-type="paragraph">📝 Đoạn văn (điền từ)</button>' +
            '<button type="button" class="ctest-type-btn" data-type="framed">📦 Đóng khung</button>' +
            '<button type="button" class="ctest-type-btn" data-type="table">📊 Bảng</button>' +
            '<button type="button" class="ctest-type-btn" data-type="image">🖼️ Hình ảnh</button>' +
            '<button type="button" class="ctest-type-btn" data-type="mcq">✅ Trắc nghiệm</button>' +
            '<button type="button" class="ctest-type-btn" data-type="mcq_multi">☑️ Trắc nghiệm nhiều đáp án</button>' +
            '<button type="button" class="ctest-type-btn" data-type="matching">🔗 Nối/Ghép (Matching)</button>';
        addBar.addEventListener('click', (e) => {
            const btn = e.target.closest('.ctest-type-btn');
            if (!btn) return;
            const nb = buildBlock(btn.dataset.type, {});
            if (nb) blocksList.appendChild(nb);
            blocksList.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        wrap.appendChild(addBar);

        wrap.querySelector('.irt-section-remove-btn').addEventListener('click', () => {
            const list = wrap.parentElement;
            if (list.querySelectorAll(':scope > .irt-section-editor').length <= 1) { alert('Mỗi Part cần ít nhất 1 phần.'); return; }
            if (!confirm('Xoá phần nhỏ này (kèm toàn bộ nội dung bên trong)?')) return;
            wrap.remove();
            list.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });

        return wrap;
    }
    function collectSectionEditor(wrap) {
        const blocksList = wrap.querySelector(':scope > .irt-blocks-list');
        const blocks = Array.from(blocksList.children).map(collectBlock).filter(Boolean);
        return {
            id: wrap.dataset.sectionId,
            heading: wrap.querySelector('.irt-section-heading-input').value.trim(),
            instruction_html: iltRichHtml(wrap.querySelector('.irt-section-instruction-editor')),
            blocks
        };
    }

    function buildPartEditor(part, idx) {
        const wrap = document.createElement('div');
        wrap.className = 'irt-part-editor';
        wrap.dataset.partIdx = String(idx);

        const header = document.createElement('div');
        header.className = 'irt-part-editor-header';
        header.innerHTML = '<h4>' + PART_LABELS[idx] + '</h4><span class="irt-part-count-badge"></span>';
        wrap.appendChild(header);

        // Đoạn văn đọc (passage) + hình minh hoạ (nếu có) — nội dung chính học viên sẽ đọc.
        const passageWrap = document.createElement('div');
        passageWrap.className = 'irt-passage-editor-wrap';
        const passageLabel = document.createElement('label');
        passageLabel.className = 'news-quiz-edit-label';
        passageLabel.textContent = '📖 Đoạn văn đọc của ' + PART_LABELS[idx];
        passageWrap.appendChild(passageLabel);
        const passageEditor = iltCreateRichEditor(
            part.passage_html || '',
            'Dán / nhập đoạn văn đọc... (có thể đánh dấu đoạn A, B, C... ngay trong bài để dùng cho câu hỏi Matching Heading/Information)',
            '', false
        );
        passageEditor.classList.add('irt-part-passage-editor');
        passageWrap.appendChild(passageEditor);
        const passageImageField = iltImageField(part.passage_image_url || '');
        passageImageField.classList.add('irt-passage-image-field');
        passageWrap.appendChild(passageImageField);
        wrap.appendChild(passageWrap);

        const sectionsList = document.createElement('div');
        sectionsList.className = 'irt-sections-list';
        (part.sections && part.sections.length ? part.sections : [{ id: iltUid('sec'), heading: '', instruction_html: '', blocks: [] }])
            .forEach(sec => sectionsList.appendChild(buildSectionEditor(sec)));
        wrap.appendChild(sectionsList);

        const addSecBtn = document.createElement('button');
        addSecBtn.type = 'button';
        addSecBtn.className = 'ctest-add-row-btn irt-add-section-btn';
        addSecBtn.textContent = '+ Thêm phần nhỏ trong Passage này';
        addSecBtn.addEventListener('click', () => {
            sectionsList.appendChild(buildSectionEditor({ id: iltUid('sec'), heading: '', instruction_html: '', blocks: [] }));
            sectionsList.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        wrap.appendChild(addSecBtn);

        return wrap;
    }
    function collectPartEditor(wrap, idx) {
        const sectionsList = wrap.querySelector(':scope > .irt-sections-list');
        const sections = Array.from(sectionsList.children).map(collectSectionEditor);
        return {
            part_number: idx + 1,
            passage_html: iltRichHtml(wrap.querySelector('.irt-part-passage-editor')),
            passage_image_url: iltImageUrl(wrap.querySelector('.irt-passage-image-field')),
            sections
        };
    }

    function emptyPart(n) { return { part_number: n, passage_html: '', passage_image_url: '', sections: [{ id: iltUid('sec'), heading: '', instruction_html: '', blocks: [] }] }; }

    function renderPartsEditor(parts) {
        partsContainer.innerHTML = '';
        const list = (parts && parts.length === 3) ? parts : [1, 2, 3].map(emptyPart);
        list.forEach((p, i) => partsContainer.appendChild(buildPartEditor(p, i)));
        refreshSummary();
    }
    function collectAllParts() {
        return Array.from(partsContainer.querySelectorAll(':scope > .irt-part-editor')).map(collectPartEditor);
    }

    function countBlockQuestionsLive(el) {
        const type = el.dataset.blockType;
        if (type === 'mcq') return 1;
        if (type === 'mcq_multi') return el.querySelectorAll('.ctest-option-correct-checkbox:checked').length;
        if (type === 'matching') return el.querySelectorAll('.irt-matching-question-row').length;
        if (type === 'paragraph' || type === 'framed') return iltCountBlanksInHtml(iltRichHtml(el.querySelector('.irt-paragraph-editor')));
        if (type === 'table') {
            let n = 0;
            el.querySelectorAll('.irt-table-cell').forEach(c => { n += iltCountBlanksInHtml(c.innerHTML); });
            return n;
        }
        return 0;
    }
    function refreshSummary() {
        let total = 0;
        Array.from(partsContainer.querySelectorAll(':scope > .irt-part-editor')).forEach(partEl => {
            let count = 0;
            partEl.querySelectorAll('.irt-blocks-list > .irt-block').forEach(b => { count += countBlockQuestionsLive(b); });
            total += count;
            const badge = partEl.querySelector('.irt-part-count-badge');
            if (badge) {
                badge.textContent = count + ' câu';
                badge.className = 'irt-part-count-badge' + (count >= 12 && count <= 14 ? ' irt-count-ok' : ' irt-count-warn');
            }
        });
        if (summaryBar) {
            summaryBar.innerHTML = '🔢 Tổng số câu hỏi hiện tại: <b>' + total + '</b> / 40' +
                (total === 40
                    ? ' <span class="irt-count-ok">✅ Đủ 40 câu, đúng chuẩn IELTS</span>'
                    : ' <span class="irt-count-warn">(đề IELTS Reading thật có đúng 40 câu chia cho 3 Passage — bạn có thể canh cho khớp, hoặc để khác nếu chỉ luyện tập riêng lẻ)</span>');
        }
    }
    if (partsContainer) {
        partsContainer.addEventListener('input', refreshSummary);
        partsContainer.addEventListener('ctest-changed', refreshSummary);
    }

    // =====================================================================
    // ===== TẢI / LƯU / XUẤT BẢN BÀI ĐỌC (giảng viên) ======================
    // =====================================================================
    let autosaveTimer = null;

    function collectEditorPayload() {
        return {
            title: titleInput.value.trim(),
            duration_minutes: (durationInput && durationInput.value) ? Number(durationInput.value) : null,
            parts: collectAllParts()
        };
    }
    function countTotalQuestions(test) {
        return (test.parts || []).reduce((sum, p) => sum + (p.sections || []).reduce((s2, sec) =>
            s2 + (sec.blocks || []).reduce((s3, b) => {
                if (b.type === 'mcq') return s3 + 1;
                if (b.type === 'mcq_multi') return s3 + (b.correct || []).length;
                if (b.type === 'matching') return s3 + (b.questions || []).length;
                if (b.type === 'paragraph' || b.type === 'framed') return s3 + iltParseBlanks(b.html).blanks.length;
                if (b.type === 'table') return s3 + (b.rows || []).reduce((s4, row) => s4 + row.reduce((s5, cell) => s5 + iltParseBlanks(cell && typeof cell === 'object' ? cell.html : cell).blanks.length, 0), 0);
                return s3;
            }, 0), 0), 0);
    }
    function scheduleAutosave() {
        if (!currentEditingTestId) return;
        saveStatusEl.textContent = 'Đang gõ...';
        clearTimeout(autosaveTimer);
        autosaveTimer = setTimeout(async () => {
            try {
                const payload = collectEditorPayload();
                const { error } = await sb.from('ielts_reading_tests').update(payload).eq('id', currentEditingTestId);
                if (error) throw error;
                saveStatusEl.textContent = '💾 Đã lưu lúc ' + new Date().toLocaleTimeString('vi-VN');
                const cached = myTestsCache.find(t => t.id === currentEditingTestId);
                if (cached) Object.assign(cached, payload);
            } catch (err) {
                saveStatusEl.textContent = '❌ Lưu thất bại: ' + err.message;
            }
        }, 800);
    }
    if (partsContainer) {
        partsContainer.addEventListener('input', scheduleAutosave);
        partsContainer.addEventListener('change', scheduleAutosave);
        partsContainer.addEventListener('ctest-changed', scheduleAutosave);
    }
    if (titleInput) titleInput.addEventListener('input', scheduleAutosave);

    async function createNewTest() {
        try {
            const payload = { title: 'Bài đọc IELTS mới', duration_minutes: null, created_by: currentEmail, parts: [1, 2, 3].map(emptyPart) };
            const { data, error } = await sb.from('ielts_reading_tests').insert(payload).select().single();
            if (error) throw error;
            myTestsCache.unshift(data);
            openEditorForTest(data);
        } catch (err) {
            alert('Không thể tạo bài đọc mới: ' + err.message);
        }
    }
    if (createBtn) createBtn.addEventListener('click', createNewTest);

    function openEditorForTest(row) {
        currentEditingTestId = row.id;
        titleInput.value = row.title || '';
        if (durationInput) durationInput.value = row.duration_minutes || '';
        renderPartsEditor(row.parts);
        deleteBtn.style.display = 'inline-block';
        saveStatusEl.textContent = '';
        showView('editor');
    }

    if (publishBtn) {
        publishBtn.addEventListener('click', async () => {
            if (!currentEditingTestId) return;
            clearTimeout(autosaveTimer);
            const payload = collectEditorPayload();
            if (!payload.title) { alert('Hãy nhập tiêu đề bài đọc.'); return; }
            try {
                const { error } = await sb.from('ielts_reading_tests').update(payload).eq('id', currentEditingTestId);
                if (error) throw error;
                const cached = myTestsCache.find(t => t.id === currentEditingTestId);
                if (cached) Object.assign(cached, payload);
                saveStatusEl.textContent = '✅ Đã lưu bài đọc (' + countTotalQuestions(payload) + ' câu hỏi).';
            } catch (err) {
                alert('Lưu thất bại: ' + err.message);
            }
        });
    }
    if (deleteBtn) {
        deleteBtn.addEventListener('click', async () => {
            if (!currentEditingTestId) return;
            if (!confirm('Xoá vĩnh viễn bài đọc này (kèm mọi bài nộp của học viên)?')) return;
            try {
                const { error } = await sb.from('ielts_reading_tests').delete().eq('id', currentEditingTestId);
                if (error) throw error;
                myTestsCache = myTestsCache.filter(t => t.id !== currentEditingTestId);
                currentEditingTestId = null;
                showView('list');
                loadTests();
            } catch (err) {
                alert('Xoá thất bại: ' + err.message);
            }
        });
    }
    if (previewBtn) {
        previewBtn.addEventListener('click', () => {
            const payload = collectEditorPayload();
            openTakeView({ id: currentEditingTestId, title: payload.title, parts: payload.parts }, 'preview');
        });
    }

    // =====================================================================
    // ===== KHUNG HIỂN THỊ DÙNG CHUNG: xem thử / làm bài / xem kết quả ====
    // Số thứ tự câu hỏi (chỗ trống + trắc nghiệm + nối/ghép) được đánh 1 LẦN,
    // đi qua toàn bộ nội dung theo đúng thứ tự xuất hiện trên trang
    // (Passage 1→3, trên xuống dưới, trái sang phải trong bảng) — luôn khớp
    // với cách trình bày thật của đề IELTS Reading.
    // =====================================================================
    function makeBlankNode(accepted, display, keyBase, mode) {
        const span = document.createElement('span');
        span.className = 'irt-numbered irt-blank';
        const badge = document.createElement('span');
        badge.className = 'irt-num-badge';
        span.appendChild(badge);
        span.appendChild(document.createTextNode('.\u00A0'));
        if (mode === 'result') {
            const given = currentAnswers[keyBase] || '';
            const ok = accepted.some(a => iltNormalize(a) === iltNormalize(given));
            span.dataset.isCorrect = ok ? '1' : '0';
            const out = document.createElement('span');
            out.className = 'irt-blank-result ' + (ok ? 'irt-ok' : 'irt-wrong');
            out.textContent = ok ? (given || display) : (given ? given : '(bỏ trống)') + ' → ' + accepted.join(' / ');
            span.appendChild(out);
        } else {
            const input = document.createElement('input');
            input.type = 'text';
            input.className = 'irt-blank-input';
            input.autocomplete = 'off';
            input.autocapitalize = 'off';
            input.spellcheck = false;
            input.disabled = (mode === 'preview');
            input.value = currentAnswers[keyBase] || '';
            input.addEventListener('input', () => { currentAnswers[keyBase] = input.value; iltNotifyAnswerChanged(span); });
            span.appendChild(input);
        }
        return span;
    }

    function renderParagraphBlockView(block, pIdx, secId, mode) {
        const wrap = document.createElement('div');
        wrap.className = 'irt-view-paragraph' + (block.type === 'framed' ? ' irt-view-framed' : '');
        wrap.dataset.hlBlock = pIdx + '_' + secId + '_' + block.id;
        const { displayHtml, blanks } = iltParseBlanks(block.html || '');
        wrap.innerHTML = displayHtml;
        wrap.querySelectorAll('.irt-blank-slot').forEach(slot => {
            const idx = Number(slot.getAttribute('data-blank-idx'));
            const b = blanks[idx];
            const keyBase = pIdx + ':' + secId + ':' + block.id + ':' + idx;
            slot.replaceWith(makeBlankNode(b.accepted, b.display, keyBase, mode));
        });
        return wrap;
    }
    function renderTableBlockView(block, pIdx, secId, mode) {
        const wrap = document.createElement('div');
        wrap.className = 'irt-view-table-wrap';
        const table = document.createElement('table');
        table.className = 'irt-view-table';
        (block.rows || []).forEach((row, rIdx) => {
            const tr = document.createElement('tr');
            row.forEach((cell, cIdx) => {
                const isObj = cell && typeof cell === 'object';
                const cellHtml = isObj ? cell.html : cell;
                const td = document.createElement('td');
                if (isObj && cell.colspan > 1) td.colSpan = cell.colspan;
                if (isObj && cell.rowspan > 1) td.rowSpan = cell.rowspan;
                td.dataset.hlBlock = pIdx + '_' + secId + '_' + block.id + '_c' + rIdx + '_' + cIdx;
                const { displayHtml, blanks } = iltParseBlanks(cellHtml || '');
                td.innerHTML = displayHtml;
                td.querySelectorAll('.irt-blank-slot').forEach(slot => {
                    const idx = Number(slot.getAttribute('data-blank-idx'));
                    const b = blanks[idx];
                    const keyBase = pIdx + ':' + secId + ':' + block.id + ':cell' + rIdx + '_' + cIdx + ':' + idx;
                    slot.replaceWith(makeBlankNode(b.accepted, b.display, keyBase, mode));
                });
                tr.appendChild(td);
            });
            table.appendChild(tr);
        });
        wrap.appendChild(table);
        return wrap;
    }
    function renderImageBlockView(block) {
        const wrap = document.createElement('div');
        wrap.className = 'irt-view-image-wrap';
        if (block.url) {
            const img = document.createElement('img');
            img.src = block.url;
            img.className = 'irt-view-image';
            wrap.appendChild(img);
        }
        if (block.caption) {
            const cap = document.createElement('div');
            cap.className = 'irt-view-image-caption';
            cap.textContent = block.caption;
            wrap.appendChild(cap);
        }
        return wrap;
    }
    function renderMcqBlockView(block, pIdx, secId, mode) {
        const wrap = document.createElement('div');
        wrap.className = 'irt-numbered irt-view-mcq';
        wrap.dataset.hlBlock = pIdx + '_' + secId + '_' + block.id;
        const head = document.createElement('div');
        head.className = 'irt-mcq-head';
        const badge = document.createElement('span');
        badge.className = 'irt-num-badge';
        head.appendChild(badge);
        head.appendChild(document.createTextNode('.\u00A0'));
        const promptEl = document.createElement('span');
        promptEl.className = 'irt-mcq-prompt';
        promptEl.innerHTML = block.prompt_html || '';
        head.appendChild(promptEl);
        wrap.appendChild(head);
        if (block.image_url) {
            const img = document.createElement('img');
            img.src = block.image_url;
            img.className = 'irt-view-image irt-mcq-image';
            wrap.appendChild(img);
        }
        const keyBase = pIdx + ':' + secId + ':' + block.id;
        const optWrap = document.createElement('div');
        optWrap.className = 'irt-mcq-options';
        (block.options || []).forEach((opt, i) => {
            const label = document.createElement('label');
            label.className = 'irt-mcq-option';
            if (mode === 'result') {
                const given = currentAnswers[keyBase];
                if (i === block.correct) label.classList.add('irt-ok');
                else if (given === i) label.classList.add('irt-wrong');
            }
            const radio = document.createElement('input');
            radio.type = 'radio';
            radio.name = 'mcq_' + keyBase;
            radio.disabled = (mode !== 'take');
            radio.checked = (currentAnswers[keyBase] === i);
            radio.addEventListener('change', () => { currentAnswers[keyBase] = i; iltNotifyAnswerChanged(wrap); });
            label.appendChild(radio);
            const letterEl = document.createElement('span');
            letterEl.className = 'irt-mcq-option-letter';
            letterEl.textContent = String.fromCharCode(65 + i) + '. ';
            label.appendChild(letterEl);
            const optContent = document.createElement('span');
            optContent.innerHTML = opt;
            label.appendChild(optContent);
            optWrap.appendChild(label);
        });
        wrap.appendChild(optWrap);
        if (mode === 'result') wrap.dataset.isCorrect = (currentAnswers[keyBase] === block.correct) ? '1' : '0';
        return wrap;
    }

    // ---- Trắc nghiệm NHIỀU đáp án (ô vuông ✔️) — "Choose TWO/THREE letters".
    // Một khối này chiếm NHIỀU số thứ tự câu hỏi cùng lúc (bằng số đáp án
    // đúng đã cấu hình), nên mỗi số thứ tự có 1 "mốc đánh số" nhỏ riêng
    // (irt-mcq-multi-num) — giống hệt cách mỗi chỗ trống điền từ có 1 mốc
    // riêng — dù về mặt hiển thị chỉ có 1 khối ô vuông dùng chung.
    function renderMcqMultiBlockView(block, pIdx, secId, mode) {
        const wrap = document.createElement('div');
        wrap.className = 'irt-view-mcq irt-view-mcq-multi';
        wrap.dataset.hlBlock = pIdx + '_' + secId + '_' + block.id;
        const keyBase = pIdx + ':' + secId + ':' + block.id;
        const need = (block.correct && block.correct.length) ? block.correct.length : 2;

        const head = document.createElement('div');
        head.className = 'irt-mcq-head';
        const badgeGroup = document.createElement('span');
        badgeGroup.className = 'irt-mcq-multi-badges';
        for (let i = 0; i < need; i++) {
            if (i > 0) badgeGroup.appendChild(document.createTextNode(', '));
            const numEl = document.createElement('span');
            numEl.className = 'irt-numbered irt-mcq-multi-num';
            numEl.dataset.groupKey = keyBase;
            numEl.dataset.slotIdx = String(i);
            const badge = document.createElement('span');
            badge.className = 'irt-num-badge';
            numEl.appendChild(badge);
            badgeGroup.appendChild(numEl);
        }
        head.appendChild(badgeGroup);
        head.appendChild(document.createTextNode('.\u00A0'));
        const promptEl = document.createElement('span');
        promptEl.className = 'irt-mcq-prompt';
        promptEl.innerHTML = block.prompt_html || '';
        head.appendChild(promptEl);
        wrap.appendChild(head);

        const hint = document.createElement('div');
        hint.className = 'irt-mcq-multi-hint';
        hint.textContent = '☑️ Chọn đúng ' + need + ' đáp án.';
        wrap.appendChild(hint);

        if (block.image_url) {
            const img = document.createElement('img');
            img.src = block.image_url;
            img.className = 'irt-view-image irt-mcq-image';
            wrap.appendChild(img);
        }

        // Đáp án học viên đã chọn được lưu chung 1 mảng chỉ số (index) cho cả khối.
        let selected = Array.isArray(currentAnswers[keyBase]) ? currentAnswers[keyBase] : [];
        currentAnswers[keyBase] = selected;

        function refreshAnsweredUI() {
            wrap.querySelectorAll('.irt-mcq-multi-num').forEach(numEl => {
                const qn = numEl.dataset.qnum;
                if (qn && answerSheetGrid) {
                    const btn = answerSheetGrid.querySelector('.irt-answer-sheet-item[data-qnum="' + qn + '"]');
                    if (btn) btn.classList.toggle('is-answered', iltIsQuestionAnswered(Number(qn)));
                }
            });
            iltScheduleProgressSave();
        }

        const optWrap = document.createElement('div');
        optWrap.className = 'irt-mcq-options';
        (block.options || []).forEach((opt, i) => {
            const label = document.createElement('label');
            label.className = 'irt-mcq-option';
            const isCorrectOpt = (block.correct || []).includes(i);
            if (mode === 'result') {
                if (isCorrectOpt) label.classList.add('irt-ok');
                else if (selected.includes(i)) label.classList.add('irt-wrong');
            }
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.disabled = (mode !== 'take');
            checkbox.checked = selected.includes(i);
            checkbox.addEventListener('change', () => {
                if (checkbox.checked) {
                    if (selected.length >= need) { checkbox.checked = false; return; } // đã đủ số đáp án cần chọn
                    selected.push(i);
                } else {
                    const idx = selected.indexOf(i);
                    if (idx !== -1) selected.splice(idx, 1);
                }
                refreshAnsweredUI();
            });
            label.appendChild(checkbox);
            const letterEl = document.createElement('span');
            letterEl.className = 'irt-mcq-option-letter';
            letterEl.textContent = String.fromCharCode(65 + i) + '. ';
            label.appendChild(letterEl);
            const optContent = document.createElement('span');
            optContent.innerHTML = opt;
            label.appendChild(optContent);
            optWrap.appendChild(label);
        });
        wrap.appendChild(optWrap);

        if (mode === 'result') {
            // Chấm điểm từng phần: mỗi đáp án đúng học viên đã chọn = 1 số thứ tự đúng,
            // không phụ thuộc thứ tự chọn — giống cách chấm thật của IELTS Reading.
            const correctSelectedCount = selected.filter(i => (block.correct || []).includes(i)).length;
            wrap.querySelectorAll('.irt-mcq-multi-num').forEach((numEl, idx) => {
                numEl.dataset.isCorrect = (idx < correctSelectedCount) ? '1' : '0';
            });
        }
        return wrap;
    }

    function renderMatchingBlockView(block, pIdx, secId, mode) {
        const wrap = document.createElement('div');
        wrap.className = 'irt-view-matching';

        const bankBox = document.createElement('div');
        bankBox.className = 'irt-view-matching-bank';
        bankBox.dataset.hlBlock = pIdx + '_' + secId + '_' + block.id + '_bank';
        const bankTitle = document.createElement('div');
        bankTitle.className = 'irt-view-matching-bank-title';
        bankTitle.textContent = 'Ngân hàng đáp án:';
        bankBox.appendChild(bankTitle);
        (block.bank || []).forEach(b => {
            const item = document.createElement('div');
            item.className = 'irt-view-matching-bank-item';
            item.innerHTML = '<b>' + iltEscape(b.key) + '.</b> ' + iltEscape(b.text);
            bankBox.appendChild(item);
        });
        wrap.appendChild(bankBox);
        const matchingHint = document.createElement('div');
        matchingHint.className = 'ldd-exam-match-hint';
        matchingHint.textContent = 'Nhấp 1 lần vào ô câu hỏi để chọn; nhấp 2 lần để mở các đáp án.';
        wrap.appendChild(matchingHint);

        (block.questions || []).forEach((q, qIdx) => {
            const keyBase = pIdx + ':' + secId + ':' + block.id + ':' + qIdx;
            const row = document.createElement('div');
            row.className = 'irt-numbered irt-view-matching-question';
            const badge = document.createElement('span');
            badge.className = 'irt-num-badge';
            row.appendChild(badge);
            row.appendChild(document.createTextNode('.\u00A0'));
            const promptSpan = document.createElement('span');
            promptSpan.dataset.hlBlock = pIdx + '_' + secId + '_' + block.id + '_q' + qIdx;
            promptSpan.innerHTML = q.prompt_html || '';
            row.appendChild(promptSpan);

            if (mode === 'result') {
                const given = currentAnswers[keyBase] || '';
                const isCorrect = !!(given && q.correct && iltNormalize(given) === iltNormalize(q.correct));
                row.dataset.isCorrect = isCorrect ? '1' : '0';
                const answerSpan = document.createElement('span');
                answerSpan.className = 'irt-view-matching-answer-key';
                answerSpan.textContent = isCorrect
                    ? ((given || '(bỏ trống)') + ' ✅')
                    : ((given ? given : '(bỏ trống)') + ' ❌ (Đáp án đúng: ' + q.correct + ')');
                row.appendChild(answerSpan);
            } else {
                const matchingOptions = (block.bank || []).map(b => ({
                    value: b.key,
                    label: b.key + '. ' + b.text
                }));
                if (window.LDDExamMatching && typeof window.LDDExamMatching.createPicker === 'function') {
                    const picker = window.LDDExamMatching.createPicker({
                        value: currentAnswers[keyBase] || '',
                        options: matchingOptions,
                        placeholder: '— Chọn đáp án —',
                        disabled: (mode === 'preview'),
                        ariaLabel: 'Câu ' + (qIdx + 1) + ' trong phần Matching',
                        onChange: value => {
                            currentAnswers[keyBase] = value;
                            iltNotifyAnswerChanged(row);
                        }
                    });
                    row.appendChild(picker.element);
                } else {
                    // Fallback for older cached pages; the shared picker is loaded
                    // before the exam modules on the current site.
                    const select = document.createElement('select');
                    const blankOpt = document.createElement('option');
                    blankOpt.value = ''; blankOpt.textContent = '— Chọn —';
                    select.appendChild(blankOpt);
                    (block.bank || []).forEach(b => {
                        const opt = document.createElement('option');
                        opt.value = b.key; opt.textContent = b.key;
                        select.appendChild(opt);
                    });
                    select.value = currentAnswers[keyBase] || '';
                    select.disabled = (mode === 'preview');
                    select.addEventListener('change', () => { currentAnswers[keyBase] = select.value; iltNotifyAnswerChanged(row); });
                    row.appendChild(select);
                }
            }
            wrap.appendChild(row);
        });
        return wrap;
    }
    function renderBlockView(block, pIdx, secId, mode) {
        if (block.type === 'paragraph' || block.type === 'framed') return renderParagraphBlockView(block, pIdx, secId, mode);
        if (block.type === 'table') return renderTableBlockView(block, pIdx, secId, mode);
        if (block.type === 'image') return renderImageBlockView(block);
        if (block.type === 'mcq') return renderMcqBlockView(block, pIdx, secId, mode);
        if (block.type === 'mcq_multi') return renderMcqMultiBlockView(block, pIdx, secId, mode);
        if (block.type === 'matching') return renderMatchingBlockView(block, pIdx, secId, mode);
        return document.createElement('div');
    }

    function renderTestBody(test, mode) {
        const root = document.createElement('div');
        root.className = 'irt-render-root';
        (test.parts || []).forEach((part, pIdx) => {
            const partEl = document.createElement('div');
            partEl.className = 'irt-render-part';
            partEl.dataset.partIdx = pIdx;
            const h = document.createElement('div');
            h.className = 'irt-render-part-title';
            h.textContent = PART_LABELS[pIdx] || ('PASSAGE ' + (pIdx + 1));
            partEl.appendChild(h);

            // [MỚI] Bố cục chia đôi khi làm bài: tablet trở lên = passage bên trái /
            // câu hỏi bên phải (cuộn riêng từng bên); dưới tablet = passage trên /
            // câu hỏi dưới (xem @media trong .irt-render-split ở CSS).
            const splitEl = document.createElement('div');
            splitEl.className = 'irt-render-split';

            const passageCol = document.createElement('div');
            passageCol.className = 'irt-render-passage-col';

            // Đoạn văn đọc (passage) + hình minh hoạ (nếu có).
            if (part.passage_html || part.passage_image_url) {
                const passageEl = document.createElement('div');
                passageEl.className = 'irt-render-passage';
                if (part.passage_image_url) {
                    const img = document.createElement('img');
                    img.src = part.passage_image_url;
                    img.className = 'irt-render-passage-image';
                    passageEl.appendChild(img);
                }
                if (part.passage_html) {
                    const textEl = document.createElement('div');
                    textEl.className = 'irt-render-passage-text';
                    textEl.dataset.hlBlock = pIdx + '_passage';
                    textEl.innerHTML = part.passage_html;
                    passageEl.appendChild(textEl);
                }
                passageCol.appendChild(passageEl);
            }
            splitEl.appendChild(passageCol);

            const questionsCol = document.createElement('div');
            questionsCol.className = 'irt-render-questions-col';
            (part.sections || []).forEach(sec => {
                const secEl = document.createElement('div');
                secEl.className = 'irt-render-section';
                if (sec.heading) {
                    const hh = document.createElement('div');
                    hh.className = 'irt-render-section-heading';
                    hh.textContent = sec.heading;
                    secEl.appendChild(hh);
                }
                if (sec.instruction_html) {
                    const inst = document.createElement('div');
                    inst.className = 'irt-render-section-instruction';
                    inst.innerHTML = sec.instruction_html;
                    secEl.appendChild(inst);
                }
                (sec.blocks || []).forEach(block => { secEl.appendChild(renderBlockView(block, pIdx, sec.id, mode)); });
                questionsCol.appendChild(secEl);
            });
            splitEl.appendChild(questionsCol);

            partEl.appendChild(splitEl);
            root.appendChild(partEl);
        });

        // ---- Đánh số toàn bộ, đi theo đúng thứ tự tài liệu (document order) ----
        const numbered = Array.from(root.querySelectorAll('.irt-numbered'));
        let correctCount = 0;
        numbered.forEach((elm, i) => {
            const num = i + 1;
            const badge = elm.querySelector('.irt-num-badge');
            if (badge) badge.textContent = num;
            // [MỚI] gắn số câu + Part sở hữu để Bảng câu trả lời điều hướng đúng chỗ.
            elm.dataset.qnum = num;
            elm.id = 'irt-q-' + num;
            const ownerPart = elm.closest('.irt-render-part');
            if (ownerPart) elm.dataset.partIdx = ownerPart.dataset.partIdx;
            if (mode === 'result' && elm.dataset.isCorrect === '1') correctCount++;
        });
        return { el: root, total: numbered.length, correctCount };
    }

    // =====================================================================
    // ===== BÔI ĐEN (HIGHLIGHT) VĂN BẢN LÚC LÀM BÀI =======================
    // Toạ độ lưu theo (blockKey, startOffset, endOffset) tính trên CHỮ THÔ
    // của khối đó (đi qua mọi text node theo thứ tự tài liệu) — không phụ
    // thuộc cấu trúc DOM cụ thể nên không bị lệch dù đã có sẵn highlight
    // khác trong cùng khối. Bấm chọn chữ mới = tạo highlight; bấm lại vào
    // chữ đã bôi đen = xoá highlight đó. Lưu xuống CSDL cho tới khi nộp bài
    // (không mất khi tải lại trang giữa chừng).
    // =====================================================================
    function iltTextOffset(root, node, offset) {
        let total = 0;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
        let cur;
        while ((cur = walker.nextNode())) {
            if (cur === node) return total + offset;
            total += cur.nodeValue.length;
        }
        return total;
    }
    function iltFindPositionByOffset(root, target) {
        let total = 0;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
        let cur, last = null;
        while ((cur = walker.nextNode())) {
            const len = cur.nodeValue.length;
            if (target <= total + len) return { node: cur, offset: target - total };
            total += len;
            last = cur;
        }
        return last ? { node: last, offset: last.nodeValue.length } : null;
    }
    function iltWrapRangeInMark(range, id) {
        const mark = document.createElement('mark');
        mark.className = 'irt-highlight';
        mark.dataset.hlId = id;
        try {
            range.surroundContents(mark);
        } catch (e) {
            // Vùng chọn cắt ngang nhiều node (vd. xen giữa 2 thẻ) — gộp nội dung lại rồi bọc chung.
            const frag = range.extractContents();
            mark.appendChild(frag);
            range.insertNode(mark);
        }
    }
    function iltUnwrapMark(mark) {
        const parent = mark.parentNode;
        if (!parent) return;
        while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
        parent.removeChild(mark);
        parent.normalize();
    }
    function iltApplyHighlightsForPart(partEl, pIdx) {
        currentHighlights.filter(h => h.partIdx === pIdx).forEach(h => {
            const blockRoot = partEl.querySelector('[data-hl-block="' + h.blockKey + '"]');
            if (!blockRoot) return;
            const start = iltFindPositionByOffset(blockRoot, h.startOffset);
            const end = iltFindPositionByOffset(blockRoot, h.endOffset);
            if (!start || !end) return;
            try {
                const range = document.createRange();
                range.setStart(start.node, start.offset);
                range.setEnd(end.node, end.offset);
                if (range.collapsed) return;
                iltWrapRangeInMark(range, h.id);
            } catch (e) { /* bỏ qua 1 highlight lỗi, không chặn hiển thị cả bài */ }
        });
    }
    function iltHandleSelectionMouseUp() {
        const root = takeBodyEl;
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
        const range = sel.getRangeAt(0);
        if (range.collapsed || !root.contains(range.commonAncestorContainer)) return;
        let blockRoot = range.commonAncestorContainer;
        if (blockRoot.nodeType === 3) blockRoot = blockRoot.parentElement;
        blockRoot = blockRoot && blockRoot.closest('[data-hl-block]');
        if (!blockRoot || !root.contains(blockRoot)) { sel.removeAllRanges(); return; }
        // Chỉ cho bôi đen trong phạm vi 1 khối (không cho kéo xuyên nhiều đoạn/ô khác nhau).
        const startEl = range.startContainer.nodeType === 3 ? range.startContainer.parentElement : range.startContainer;
        const endEl = range.endContainer.nodeType === 3 ? range.endContainer.parentElement : range.endContainer;
        if (!blockRoot.contains(startEl) || !blockRoot.contains(endEl)) { sel.removeAllRanges(); return; }
        const startOffset = iltTextOffset(blockRoot, range.startContainer, range.startOffset);
        const endOffset = iltTextOffset(blockRoot, range.endContainer, range.endOffset);
        if (endOffset <= startOffset) { sel.removeAllRanges(); return; }
        const id = iltUid('hl');
        try { iltWrapRangeInMark(range, id); } catch (e) { sel.removeAllRanges(); return; }
        const newHl = { id, partIdx: currentPartIdx, blockKey: blockRoot.dataset.hlBlock, startOffset, endOffset };
        currentHighlights.push(newHl);
        iltHighlightUndoStack.push({ type: 'add', highlight: newHl });
        iltHighlightRedoStack = [];
        sel.removeAllRanges();
        iltScheduleProgressSave();
    }
    function iltHandleClickForHighlight(e) {
        const mark = e.target.closest && e.target.closest('mark.irt-highlight');
        if (!mark) return;
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed) return; // đang kéo chọn chữ khác, không phải bấm để xoá
        const id = mark.dataset.hlId;
        const removedHl = currentHighlights.find(h => h.id === id);
        iltUnwrapMark(mark);
        currentHighlights = currentHighlights.filter(h => h.id !== id);
        if (removedHl) {
            iltHighlightUndoStack.push({ type: 'remove', highlight: removedHl });
            iltHighlightRedoStack = [];
        }
        iltScheduleProgressSave();
    }

    // ---- Undo (Ctrl+Z) / Redo (Ctrl+Y hoặc Ctrl+Shift+Z) cho thao tác bôi đen ----
    function iltFindHighlightBlockRoot(blockKey) {
        return takeBodyEl ? takeBodyEl.querySelector('[data-hl-block="' + blockKey + '"]') : null;
    }
    function iltInsertHighlightMark(h) {
        const blockRoot = iltFindHighlightBlockRoot(h.blockKey);
        if (!blockRoot) return false;
        const start = iltFindPositionByOffset(blockRoot, h.startOffset);
        const end = iltFindPositionByOffset(blockRoot, h.endOffset);
        if (!start || !end) return false;
        try {
            const range = document.createRange();
            range.setStart(start.node, start.offset);
            range.setEnd(end.node, end.offset);
            if (range.collapsed) return false;
            iltWrapRangeInMark(range, h.id);
            return true;
        } catch (e) { return false; }
    }
    function iltRemoveHighlightMark(id) {
        const mark = takeBodyEl ? takeBodyEl.querySelector('mark.irt-highlight[data-hl-id="' + id + '"]') : null;
        if (mark) iltUnwrapMark(mark);
    }
    function iltGoToHighlightPart(partIdx) {
        // Nhảy sang đúng Passage chứa highlight đang undo/redo để học viên thấy ngay kết quả.
        if (partIdx !== currentPartIdx) iltShowPart(partIdx);
    }
    function iltApplyHighlightAction(action, forward) {
        // forward=true: thực hiện lại y hệt thao tác gốc (dùng khi redo).
        // forward=false: thực hiện thao tác ngược lại (dùng khi undo).
        const doAdd = (action.type === 'add') === forward;
        iltGoToHighlightPart(action.highlight.partIdx);
        if (doAdd) {
            if (!currentHighlights.some(h => h.id === action.highlight.id)) currentHighlights.push(action.highlight);
            iltInsertHighlightMark(action.highlight);
        } else {
            currentHighlights = currentHighlights.filter(h => h.id !== action.highlight.id);
            iltRemoveHighlightMark(action.highlight.id);
        }
    }
    function iltUndoHighlight() {
        if (!iltHighlightUndoStack.length) return;
        const action = iltHighlightUndoStack.pop();
        iltApplyHighlightAction(action, false);
        iltHighlightRedoStack.push(action);
        iltScheduleProgressSave();
    }
    function iltRedoHighlight() {
        if (!iltHighlightRedoStack.length) return;
        const action = iltHighlightRedoStack.pop();
        iltApplyHighlightAction(action, true);
        iltHighlightUndoStack.push(action);
        iltScheduleProgressSave();
    }
    function iltHandleHighlightUndoRedoKeydown(e) {
        if (currentMode !== 'take') return;
        if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
        const ae = document.activeElement;
        const tag = ae && ae.tagName;
        const isEditableFocus = tag === 'INPUT' || tag === 'TEXTAREA' || (ae && ae.isContentEditable);
        if (isEditableFocus) return; // để trình duyệt tự xử lý undo/redo khi đang gõ trong ô nhập liệu
        const key = e.key.toLowerCase();
        if (key === 'z' && !e.shiftKey) {
            e.preventDefault();
            iltUndoHighlight();
        } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
            e.preventDefault();
            iltRedoHighlight();
        }
    }

    // =====================================================================
    // ===== ĐIỀU HƯỚNG PASSAGE 1-3 (mỗi Passage 1 "trang" riêng) ===========
    // =====================================================================
    function iltBuildPartNav() {
        if (!partNavEl) return;
        partNavEl.innerHTML = '';
        PART_LABELS.forEach((label, i) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'irt-part-nav-btn';
            btn.textContent = label;
            btn.addEventListener('click', () => iltShowPart(i));
            partNavEl.appendChild(btn);
        });
    }
    function iltShowPart(idx) {
        currentPartIdx = idx;
        if (takeBodyEl) {
            takeBodyEl.querySelectorAll('.irt-render-part').forEach(el => {
                // [MỚI] 'flex' thay vì 'block' — .irt-render-part giờ là 1 khung flex-column
                // (xem CSS .irt-render-part + #irt-take-view.irt-focus-active .irt-render-part)
                // để 2 khung con (passage/câu hỏi) bên trong co giãn lấp đầy chiều cao còn lại
                // và tự cuộn riêng thay vì cuộn cả .irt-take-main.
                const isActive = Number(el.dataset.partIdx) === idx;
                el.style.display = isActive ? 'flex' : 'none';
                if (isActive) {
                    // Cuộn về đầu cả 2 khung (passage + câu hỏi) mỗi khi đổi Passage.
                    const pCol = el.querySelector('.irt-render-passage-col');
                    const qCol = el.querySelector('.irt-render-questions-col');
                    if (pCol) pCol.scrollTop = 0;
                    if (qCol) qCol.scrollTop = 0;
                }
            });
        }
        if (partNavEl) {
            Array.from(partNavEl.children).forEach((btn, i) => btn.classList.toggle('active', i === idx));
        }
    }

    // =====================================================================
    // ===== BẢNG THEO DÕI CÂU TRẢ LỜI (answer sheet) — cố định 1 bên =====
    // =====================================================================
    function iltIsQuestionAnswered(qnum) {
        const elm = document.getElementById('irt-q-' + qnum);
        if (!elm) return false;
        if (elm.classList.contains('irt-blank')) {
            const input = elm.querySelector('.irt-blank-input');
            return !!(input && input.value && input.value.trim());
        }
        if (elm.classList.contains('irt-view-mcq')) {
            return elm.querySelector('input[type=radio]:checked') != null;
        }
        if (elm.classList.contains('irt-view-matching-question')) {
            const select = elm.querySelector('select');
            return !!(select && select.value);
        }
        if (elm.classList.contains('irt-mcq-multi-num')) {
            const selected = currentAnswers[elm.dataset.groupKey];
            return Array.isArray(selected) && selected.length > Number(elm.dataset.slotIdx || 0);
        }
        return false;
    }
    function iltBuildAnswerSheet(total) {
        if (!answerSheetGrid) return;
        answerSheetGrid.innerHTML = '';
        for (let n = 1; n <= total; n++) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'irt-answer-sheet-item';
            btn.textContent = String(n);
            btn.dataset.qnum = String(n);
            btn.addEventListener('click', () => iltJumpToQuestion(n));
            answerSheetGrid.appendChild(btn);
        }
        iltRefreshAnswerSheet();
    }
    function iltRefreshAnswerSheet() {
        if (!answerSheetGrid) return;
        Array.from(answerSheetGrid.children).forEach(btn => {
            btn.classList.toggle('is-answered', iltIsQuestionAnswered(Number(btn.dataset.qnum)));
        });
    }
    function iltJumpToQuestion(qnum) {
        const elm = document.getElementById('irt-q-' + qnum);
        if (!elm) return;
        iltShowPart(Number(elm.dataset.partIdx || 0));
        requestAnimationFrame(() => {
            elm.scrollIntoView({ behavior: 'smooth', block: 'center' });
            elm.classList.add('irt-jump-flash');
            setTimeout(() => elm.classList.remove('irt-jump-flash'), 1200);
        });
        if (answerSheetEl) answerSheetEl.classList.remove('is-open'); // đóng lại khung đáp án trên di động sau khi bấm
        if (answerSheetToggleBtn) answerSheetToggleBtn.classList.remove('is-hidden'); // [MỚI] hiện lại nút 📝 Đáp án
    }
    function iltNotifyAnswerChanged(elm) {
        const qn = elm && elm.dataset ? elm.dataset.qnum : null;
        if (qn && answerSheetGrid) {
            const btn = answerSheetGrid.querySelector('.irt-answer-sheet-item[data-qnum="' + qn + '"]');
            if (btn) btn.classList.toggle('is-answered', iltIsQuestionAnswered(Number(qn)));
        }
        iltScheduleProgressSave();
    }

    // =====================================================================
    // ===== LƯU TIẾN ĐỘ DỞ DANG (đáp án + số lần vi phạm) =================
    // Lưu xuống Supabase để nếu học viên lỡ tải lại trang / thoát giữa
    // chừng, có thể "Tiếp tục làm bài" đúng chỗ (không mất gì đã làm).
    // =====================================================================
    function iltScheduleProgressSave() {
        if (!currentSubmission) return;
        clearTimeout(iltProgressSaveTimer);
        iltProgressSaveTimer = setTimeout(iltPersistProgress, 600);
    }
    async function iltPersistProgress() {
        if (!currentSubmission) return;
        try {
            await sb.from('ielts_reading_submissions').update({
                answers: currentAnswers,
                highlights: currentHighlights,
                violation_count: iltViolationCount
            }).eq('id', currentSubmission.id);
        } catch (err) { /* im lặng — sẽ thử lưu lại ở lần thay đổi tiếp theo */ }
    }

    // =====================================================================
    // ===== CHỐNG GIAN LẬN: phát hiện chuyển tab / thu nhỏ / chuyển sang mục
    // khác trong ứng dụng khi đang làm bài — cảnh cáo ngay, quá 3 lần thì
    // TỰ ĐỘNG NỘP BÀI. (LƯU Ý: đây là biện pháp khả thi tốt nhất từ phía
    // web, không thể chặn tuyệt đối ở cấp hệ điều hành.)
    // =====================================================================
    function iltRecordViolation(reason) {
        if (!iltAntiCheatActive || !currentSubmission) return;
        iltViolationCount++;
        iltPersistProgress();
        if (iltViolationCount >= 3) {
            violationBanner.style.display = 'block';
            violationBanner.textContent = '🚫 Bạn đã vi phạm lần thứ 3 (' + reason + '). Bài làm đã được TỰ ĐỘNG NỘP.';
            iltSubmitTest(true);
        } else {
            violationBanner.style.display = 'block';
            violationBanner.textContent = '⚠️ Cảnh báo vi phạm lần ' + iltViolationCount + '/3 (' + reason + '). Vi phạm lần thứ 3, bài sẽ tự động được nộp.';
        }
    }
    // [SỬA LỖI] Chỉ tính là vi phạm nếu bị ẩn đi >= ngưỡng thời gian tối thiểu,
    // tránh nộp bài oan vì mất focus tức thời (thông báo, popup xin quyền...).
    // Module này không có kiểm tra copy/phím tắt nào khác — visibilitychange là
    // nguồn vi phạm DUY NHẤT, nên đây là nơi dễ bị nộp oan nhất trong 3 module.
    const IRT_HIDDEN_GRACE_MS = 1500;
    function iltOnVisibilityChange() {
        if (document.hidden) {
            iltHiddenSinceMs = Date.now();
        } else if (iltHiddenSinceMs !== null) {
            const hiddenDurationMs = Date.now() - iltHiddenSinceMs;
            let wasReload = false;
            try { wasReload = sessionStorage.getItem(IRT_RELOAD_FLAG_KEY) === '1'; } catch (e) {}
            iltHiddenSinceMs = null;
            if (!wasReload && hiddenDurationMs >= IRT_HIDDEN_GRACE_MS) iltRecordViolation('chuyển sang tab/cửa sổ khác');
            try { sessionStorage.removeItem(IRT_RELOAD_FLAG_KEY); } catch (e) {}
        }
    }
    function iltOnBeforeUnload() {
        try { sessionStorage.setItem(IRT_RELOAD_FLAG_KEY, '1'); } catch (e) {}
    }
    function iltSetupAntiCheat() {
        if (iltAntiCheatActive) return;
        iltAntiCheatActive = true;
        iltHiddenSinceMs = null;
        document.addEventListener('visibilitychange', iltOnVisibilityChange);
        window.addEventListener('beforeunload', iltOnBeforeUnload);
        document.addEventListener('keydown', iltHandleHighlightUndoRedoKeydown);
    }
    function iltTeardownAntiCheat() {
        if (!iltAntiCheatActive) return;
        iltAntiCheatActive = false;
        document.removeEventListener('visibilitychange', iltOnVisibilityChange);
        window.removeEventListener('beforeunload', iltOnBeforeUnload);
        document.removeEventListener('keydown', iltHandleHighlightUndoRedoKeydown);
        clearInterval(iltTestTimerInterval);
        iltTestTimerInterval = null;
    }

    // =====================================================================
    // ===== ĐỒNG HỒ ĐẾM GIỜ (thời gian do giảng viên đặt) =================
    // =====================================================================
    function iltStartTimer(durationMinutes, startedAtIso) {
        clearInterval(iltTestTimerInterval);
        if (!durationMinutes) { takeTimerEl.style.display = 'none'; return; }
        takeTimerEl.style.display = 'inline-block';
        const startedAtMs = startedAtIso ? new Date(startedAtIso).getTime() : Date.now();
        const totalSeconds = durationMinutes * 60;
        function tick() {
            const elapsed = Math.floor((Date.now() - startedAtMs) / 1000);
            const remaining = Math.max(0, totalSeconds - elapsed);
            const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
            const ss = String(remaining % 60).padStart(2, '0');
            takeTimerEl.textContent = '⏱️ ' + mm + ':' + ss;
            takeTimerEl.classList.toggle('ctest-timer-low', remaining <= 60);
            if (remaining <= 0) {
                clearInterval(iltTestTimerInterval);
                violationBanner.style.display = 'block';
                violationBanner.textContent = '⏰ Hết thời gian làm bài — bài làm đã được tự động nộp.';
                iltSubmitTest(true);
            }
        }
        tick();
        iltTestTimerInterval = setInterval(tick, 1000);
    }

    // =====================================================================
    // ===== HỘP THOẠI "SẴN SÀNG LÀM BÀI CHƯA" =============================
    // =====================================================================
    function iltOpenReadyModal(test) {
        iltPendingStartTest = test;
        const mins = test.duration_minutes ? (test.duration_minutes + ' phút') : 'không giới hạn';
        readyModalText.textContent = 'Bài đọc "' + (test.title || '') + '" — thời gian làm bài: ' + mins + '.';
        readyModal.style.display = 'flex';
    }
    function iltCloseReadyModal() {
        readyModal.style.display = 'none';
        iltPendingStartTest = null;
    }
    if (readyCancelBtn) readyCancelBtn.addEventListener('click', iltCloseReadyModal);
    if (readyStartBtn) readyStartBtn.addEventListener('click', async () => {
        const test = iltPendingStartTest;
        if (!test) return;
        readyStartBtn.disabled = true;
        try {
            await iltStartRealTake(test);
        } finally {
            readyStartBtn.disabled = false;
            readyModal.style.display = 'none';
            iltPendingStartTest = null;
        }
    });

    // =====================================================================
    // ===== BẮT ĐẦU / TIẾP TỤC LÀM BÀI THẬT (có chống gian lận) ===========
    // =====================================================================
    async function iltStartRealTake(test) {
        currentTakeTest = test;
        currentMode = 'take';
        currentAnswers = {};
        currentHighlights = [];
        iltHighlightUndoStack = [];
        iltHighlightRedoStack = [];
        iltViolationCount = 0;
        currentSubmission = null;
        try {
            if (currentUserId) {
                const { data: existing } = await sb.from('ielts_reading_submissions')
                    .select('*').eq('test_id', test.id).eq('user_id', currentUserId).maybeSingle();
                if (!existing) {
                    const { data, error } = await sb.from('ielts_reading_submissions').insert({
                        test_id: test.id, user_id: currentUserId, user_email: currentEmail,
                        answers: {}, highlights: [], violation_count: 0,
                        status: 'in_progress', started_at: new Date().toISOString()
                    }).select().single();
                    if (error) throw error;
                    currentSubmission = data;
                } else if (existing.status === 'in_progress') {
                    currentSubmission = existing;
                    currentAnswers = existing.answers || {};
                    currentHighlights = existing.highlights || [];
                    iltViolationCount = existing.violation_count || 0;
                } else {
                    // "Làm lại": ghi đè bằng 1 lượt làm mới, xoá sạch dữ liệu lần làm trước.
                    const { data, error } = await sb.from('ielts_reading_submissions').update({
                        answers: {}, highlights: [], violation_count: 0,
                        status: 'in_progress', started_at: new Date().toISOString(),
                        score: null, total: null, submitted_at: null
                    }).eq('id', existing.id).select().single();
                    if (error) throw error;
                    currentSubmission = data;
                }
            }
        } catch (err) {
            alert('Không thể mở bài đọc: ' + err.message);
            return;
        }

        takeTitleEl.textContent = '📖 ' + (test.title || '');
        takeBodyEl.innerHTML = '';
        const { el, total } = renderTestBody(test, 'take');
        takeBodyEl.appendChild(el);
        iltBuildPartNav();
        iltShowPart(0);
        // [MỚI] Reset lại trạng thái mở/ẩn của Bảng câu trả lời + nút nổi 📝 Đáp án mỗi
        // khi bắt đầu 1 bài mới — tránh trường hợp thoát dở dang lúc bảng đang mở rồi
        // vào bài khác thì bảng/nút bị kẹt sai trạng thái từ lần trước.
        if (answerSheetEl) { answerSheetEl.style.display = ''; answerSheetEl.classList.remove('is-open'); }
        if (answerSheetToggleBtn) { answerSheetToggleBtn.style.display = ''; answerSheetToggleBtn.classList.remove('is-hidden'); }
        iltBuildAnswerSheet(total);
        // Khôi phục lại các highlight đã lưu (nếu học viên lỡ tải lại trang giữa chừng).
        takeBodyEl.querySelectorAll('.irt-render-part').forEach(partEl => {
            iltApplyHighlightsForPart(partEl, Number(partEl.dataset.partIdx));
        });
        takeBodyEl.removeEventListener('mouseup', iltHandleSelectionMouseUp);
        takeBodyEl.removeEventListener('touchend', iltHandleSelectionMouseUp);
        takeBodyEl.removeEventListener('click', iltHandleClickForHighlight);
        takeBodyEl.addEventListener('mouseup', iltHandleSelectionMouseUp);
        // [FIX iPhone] Bôi đen chọn chữ trên iOS Safari dùng cơ chế "tay cầm" (selection handles)
        // của hệ điều hành, không phát sinh sự kiện 'mouseup' đáng tin cậy như trên desktop —
        // nên phải lắng nghe thêm 'touchend' để lưu lại phần bôi đen khi học viên dùng tay chọn chữ.
        takeBodyEl.addEventListener('touchend', iltHandleSelectionMouseUp);
        takeBodyEl.addEventListener('click', iltHandleClickForHighlight);

        submitBtn.style.display = 'inline-block';
        violationBanner.style.display = iltViolationCount > 0 ? 'block' : 'none';
        if (iltViolationCount > 0) violationBanner.textContent = '⚠️ Bạn đã vi phạm ' + iltViolationCount + '/3 lần trước đó trong bài này.';
        showView('take');
        // [MỚI] Mặc định mở bài đọc thật ở chế độ tập trung (focus mode) — học viên
        // có thể bấm nút ⛶ trong Bảng câu trả lời để thoát ra bất cứ lúc nào.
        iltSetFocusMode(true);

        iltSetupAntiCheat();
        iltStartTimer(test.duration_minutes, currentSubmission ? currentSubmission.started_at : null);
    }

    // =====================================================================
    // ===== DANH SÁCH BÀI ĐỌC ==============================================
    // =====================================================================
    async function loadTests() {
        listContainer.innerHTML = '<p class="ctest-loading-msg">Đang tải danh sách bài đọc...</p>';
        try {
            const { data, error } = await sb.from('ielts_reading_tests').select('*').order('created_at', { ascending: false });
            if (error) throw error;
            myTestsCache = data || [];
            await renderList();
        } catch (err) {
            listContainer.innerHTML = '<p class="ctest-empty-msg">❌ Không tải được danh sách: ' + iltEscape(err.message) + '</p>';
        }
    }
    async function renderList() {
        adminBar.style.display = isTeacher ? 'flex' : 'none';
        if (!myTestsCache.length) {
            listContainer.innerHTML = '<p class="ctest-empty-msg">' + (isTeacher ? 'Chưa có bài đọc nào — bấm "➕ Tạo bài đọc mới" để bắt đầu.' : 'Hiện chưa có bài đọc IELTS nào.') + '</p>';
            return;
        }
        let mySubs = {};
        if (!isTeacher && currentUserId) {
            try {
                const ids = myTestsCache.map(t => t.id);
                const { data: subs } = await sb.from('ielts_reading_submissions').select('*').eq('user_id', currentUserId).in('test_id', ids);
                (subs || []).forEach(s => { mySubs[s.test_id] = s; });
            } catch (e) { /* bảng có thể chưa tồn tại — bỏ qua, vẫn hiển thị danh sách bình thường */ }
        }
        listContainer.innerHTML = '';
        myTestsCache.forEach(test => {
            const row = document.createElement('div');
            row.className = 'ctest-test-row';
            const total = countTotalQuestions(test);
            const sub = mySubs[test.id];
            const submitted = sub && sub.status !== 'in_progress';
            const inProgress = sub && sub.status === 'in_progress';
            row.innerHTML =
                '<div class="ctest-test-row-main">' +
                    '<div class="ctest-test-title">📖 ' + iltEscape(test.title || '(Chưa đặt tên)') + '</div>' +
                    '<div class="ctest-test-meta">' + total + ' câu hỏi · 3 Passage' +
                        (submitted ? ' · Điểm gần nhất: ' + sub.score + '/' + sub.total : (inProgress ? ' · ⏸️ Đang làm dở' : '')) +
                    '</div>' +
                '</div>' +
                '<div class="ctest-test-row-actions"></div>';
            const actions = row.querySelector('.ctest-test-row-actions');
            if (isTeacher) {
                const editBtn = document.createElement('button');
                editBtn.className = 'grammar-admin-btn';
                editBtn.textContent = '✏️ Soạn bài';
                editBtn.addEventListener('click', (e) => { e.stopPropagation(); openEditorForTest(test); });
                actions.appendChild(editBtn);
            } else {
                const startBtn = document.createElement('button');
                startBtn.className = 'grammar-admin-btn grammar-admin-btn-primary';
                startBtn.textContent = inProgress ? '⏯️ Tiếp tục làm bài' : (submitted ? '🔁 Làm lại' : '▶️ Bắt đầu làm bài');
                startBtn.addEventListener('click', (e) => { e.stopPropagation(); openTakeView(test, 'take'); });
                actions.appendChild(startBtn);
                if (submitted) {
                    const resBtn = document.createElement('button');
                    resBtn.className = 'grammar-admin-btn';
                    resBtn.textContent = '📊 Kết quả gần nhất';
                    resBtn.addEventListener('click', (e) => { e.stopPropagation(); openResultView(test, sub); });
                    actions.appendChild(resBtn);
                }
            }
            row.addEventListener('click', () => { if (isTeacher) openEditorForTest(test); else openTakeView(test, 'take'); });
            listContainer.appendChild(row);
        });
    }

    // =====================================================================
    // ===== LÀM BÀI / XEM THỬ / NỘP BÀI ===================================
    // =====================================================================
    function openTakeView(test, mode) {
        if (mode === 'take') {
            // Bài đọc thật: hiện hộp thoại "sẵn sàng chưa" trước — chỉ khi bấm "Bắt đầu"
            // mới thật sự mở bài + bắt đầu đếm giờ + bật chống gian lận.
            iltOpenReadyModal(test);
            return;
        }
        // 'preview' (giảng viên xem thử) — giữ đơn giản: không chống gian lận, không đếm
        // giờ, không Bảng câu trả lời, để giảng viên tập trung kiểm tra nội dung.
        currentTakeTest = test;
        currentMode = mode;
        currentAnswers = {};
        takeTitleEl.textContent = '👁️ Xem thử: ' + (test.title || '');
        takeBodyEl.innerHTML = '';
        const { el } = renderTestBody(test, 'preview');
        takeBodyEl.appendChild(el);
        iltBuildPartNav();
        iltShowPart(0);
        if (answerSheetEl) answerSheetEl.style.display = 'none';
        if (answerSheetToggleBtn) answerSheetToggleBtn.style.display = 'none';
        if (violationBanner) violationBanner.style.display = 'none';
        if (takeTimerEl) takeTimerEl.style.display = 'none';
        submitBtn.style.display = 'none';
        showView('take');
        // [MỚI] Xem thử không cần chế độ tập trung (không có Bảng câu trả lời).
        iltSetFocusMode(false);
    }
    function computeScore(test, answers) {
        currentAnswers = answers;
        const { total, correctCount } = renderTestBody(test, 'result');
        return { total, correctCount };
    }
    async function iltSubmitTest(auto) {
        if (!currentTakeTest) return;
        clearTimeout(iltProgressSaveTimer);
        const answersSnapshot = Object.assign({}, currentAnswers);
        const highlightsSnapshot = currentHighlights.slice();
        const { total, correctCount } = computeScore(currentTakeTest, answersSnapshot);
        let savedOk = false;
        try {
            if (currentUserId) {
                const payload = {
                    answers: answersSnapshot,
                    highlights: highlightsSnapshot,
                    violation_count: iltViolationCount, status: 'submitted',
                    score: correctCount, total: total, submitted_at: new Date().toISOString()
                };
                let data, error;
                if (currentSubmission) {
                    ({ data, error } = await sb.from('ielts_reading_submissions').update(payload).eq('id', currentSubmission.id).select().single());
                } else {
                    ({ data, error } = await sb.from('ielts_reading_submissions')
                        .upsert(Object.assign({ test_id: currentTakeTest.id, user_id: currentUserId, user_email: currentEmail }, payload), { onConflict: 'test_id,user_id' })
                        .select().single());
                }
                if (error) throw error;
                currentSubmission = data;
                savedOk = true;
            }
        } catch (err) {
            if (!auto) alert('Không lưu được kết quả (vẫn xem được điểm): ' + err.message);
        }
        iltTeardownAntiCheat();
        takeBodyEl.innerHTML = ''; // dọn cây DOM của phần làm bài để tránh trùng id với màn hình kết quả
        openResultView(currentTakeTest, currentSubmission || { answers: answersSnapshot, score: correctCount, total: total }, !savedOk);
    }
    if (submitBtn) {
        submitBtn.addEventListener('click', async () => {
            if (!currentTakeTest) return;
            if (!confirm('Nộp bài ngay bây giờ?')) return;
            await iltSubmitTest(false);
        });
    }
    // Bảng quy đổi điểm thô (raw score / 40 câu) sang Band điểm IELTS Reading
    // trên thang 9.0 — theo mức quy đổi phổ biến vẫn dùng trong các đề luyện thi
    // IELTS (chỉ mang tính tham khảo, không phải điểm số chính thức của IELTS).
    const ILT_BAND_TABLE = [
        [39, 9.0], [37, 8.5], [35, 8.0], [32, 7.5], [30, 7.0],
        [26, 6.5], [23, 6.0], [18, 5.5], [16, 5.0], [13, 4.5],
        [10, 4.0], [8, 3.5], [6, 3.0], [4, 2.5], [3, 2.0], [2, 1.5], [1, 1.0]
    ];
    function iltRawScoreToBand(rawOn40) {
        for (const [minRaw, band] of ILT_BAND_TABLE) { if (rawOn40 >= minRaw) return band; }
        return 0;
    }
    function openResultView(test, submissionLike, notSavedNote) {
        currentAnswers = submissionLike.answers || {};
        resultTitleEl.textContent = test.title || '';
        const { el, total, correctCount } = renderTestBody(test, 'result');
        const score = (submissionLike.score !== undefined) ? submissionLike.score : correctCount;
        const tot = (submissionLike.total !== undefined) ? submissionLike.total : total;
        // Quy điểm về thang 40 câu chuẩn IELTS trước khi tra Band (nếu đề không đủ 40 câu).
        const rawOn40 = (tot === 40) ? score : Math.round((score / (tot || 1)) * 40);
        const band = iltRawScoreToBand(rawOn40);
        resultScoreEl.innerHTML = '🎯 Điểm: ' + score + ' / ' + tot +
            '<div class="irt-band-score">📊 Band điểm ước tính: <b>' + band.toFixed(1) + '</b> / 9.0' +
            (tot !== 40 ? ' <span class="irt-note">(đã quy đổi tương đương thang 40 câu)</span>' : '') +
            '</div>' +
            '<div class="irt-note">*Mức quy đổi Band điểm chỉ mang tính tham khảo theo thang phổ biến của IELTS Reading, không phải điểm số chính thức.</div>' +
            (notSavedNote ? '<div class="irt-note">Đăng nhập để lưu lại điểm số của bạn cho lần sau.</div>' : '');
        resultBodyEl.innerHTML = '';
        resultBodyEl.appendChild(el);
        showView('result');
    }

    // =====================================================================
    // ===== [MỚI] CHẾ ĐỘ TẬP TRUNG (FOCUS MODE) khi làm bài đọc thật ======
    // Mặc định BẬT ngay khi mở bài (xem iltStartRealTake) — chỉ còn phần
    // đọc bài/trả lời câu hỏi (irt-render-root bên trong .irt-take-main) +
    // Bảng câu trả lời (.irt-answer-sheet, đã gộp chung đồng hồ + nút Nộp
    // bài) gộp lại chiếm trọn 100% màn hình. Học viên bấm nút ⛶ để thoát
    // ra giao diện bình thường (hiện lại header "← Quay lại" + tiêu đề),
    // và có thể bấm lại để bật lại focus bất cứ lúc nào.
    // =====================================================================
    function iltSetFocusMode(active) {
        iltFocusMode = active;
        if (takeView) takeView.classList.toggle('irt-focus-active', active);
        document.body.classList.toggle('irt-focus-body-lock', active);
        if (focusToggleBtn) {
            focusToggleBtn.textContent = active ? '✕' : '⛶';
            focusToggleBtn.title = active ? 'Thoát chế độ tập trung' : 'Bật chế độ tập trung (toàn màn hình)';
            focusToggleBtn.classList.toggle('is-active', active);
        }
    }
    if (focusToggleBtn) {
        focusToggleBtn.addEventListener('click', () => iltSetFocusMode(!iltFocusMode));
    }

    // =====================================================================
    // ===== CHUYỂN ĐỔI MÀN HÌNH / MỞ - ĐÓNG FOLDER ========================
    // =====================================================================
    function showView(name) {
        listView.style.display   = name === 'list'   ? 'block' : 'none';
        editorView.style.display = name === 'editor' ? 'block' : 'none';
        takeView.style.display   = name === 'take'   ? 'block' : 'none';
        resultView.style.display = name === 'result' ? 'block' : 'none';
        // [MỚI] rời khỏi màn hình "take" thì luôn tắt chế độ tập trung (focus mode)
        // để lần sau quay lại danh sách/khung soạn bài không còn bị full-screen dở dang.
        if (name !== 'take') iltSetFocusMode(false);
        // Dọn cây DOM của phần làm bài khi rời khỏi màn hình "take" — tránh trùng id
        // irt-q-N với màn hình kết quả (nội dung sẽ được dựng lại mới mỗi lần vào làm bài).
        if (name !== 'take' && takeBodyEl) takeBodyEl.innerHTML = '';
    }
    const ieltsSampleFolderCard = document.getElementById('ielts-sample-folder-card');
    const ieltsSamplePanel      = document.getElementById('ielts-sample-panel');
    const ieltsSampleBackBtn    = document.getElementById('ielts-sample-back-btn');

    // "đề minh họa IELTS" là thư mục cha — bấm vào để mở ra các dạng đề
    // minh hoạ bên trong (Listening, Reading...).
    if (ieltsSampleFolderCard && ieltsSamplePanel) {
        ieltsSampleFolderCard.addEventListener('click', () => {
            kiemtraFolderGrid.style.display = 'none';
            ieltsSamplePanel.style.display = 'block';
        });
    }
    if (ieltsSampleBackBtn && ieltsSamplePanel) {
        ieltsSampleBackBtn.addEventListener('click', () => {
            ieltsSamplePanel.style.display = 'none';
            kiemtraFolderGrid.style.display = '';
        });
    }

    iltFolderCard.addEventListener('click', () => {
        if (ieltsSamplePanel) ieltsSamplePanel.style.display = 'none';
        iltPanel.style.display = 'block';
        showView('list');
        loadTests();
    });
    function backToFolders() {
        iltPanel.style.display = 'none';
        // Quay lại thư mục cha "đề minh họa IELTS" (không phải quay thẳng
        // ra danh sách thư mục gốc của tab Kiểm tra).
        if (ieltsSamplePanel) ieltsSamplePanel.style.display = 'block';
        else kiemtraFolderGrid.style.display = '';
    }
    const listBackBtn = document.getElementById('irt-list-back-btn');
    if (listBackBtn) listBackBtn.addEventListener('click', backToFolders);
    const editorBackBtn = document.getElementById('irt-editor-back-btn');
    if (editorBackBtn) editorBackBtn.addEventListener('click', () => { showView('list'); loadTests(); });
    const takeBackBtn = document.getElementById('irt-take-back-btn');
    if (takeBackBtn) takeBackBtn.addEventListener('click', () => {
        if (currentMode === 'preview') { showView('editor'); return; }
        if (iltAntiCheatActive) {
            if (!confirm('Thoát khỏi bài đang làm? Tiến độ hiện tại đã được lưu, bạn có thể quay lại làm tiếp sau.')) return;
            iltTeardownAntiCheat();
        }
        showView('list'); loadTests();
    });
    const resultBackBtn = document.getElementById('irt-result-back-btn');
    if (resultBackBtn) resultBackBtn.addEventListener('click', () => { showView('list'); loadTests(); });

    if (answerSheetToggleBtn && answerSheetEl) {
        answerSheetToggleBtn.addEventListener('click', () => {
            answerSheetEl.classList.toggle('is-open');
            // [MỚI] Ẩn luôn nút nổi 📝 Đáp án trong lúc khung đáp án đang mở, tránh nó
            // đè lên nút Nộp bài/legend bên trong khung (2 thứ này chồng nhau ở cùng
            // vùng góc dưới màn hình khi khung đáp án trượt lên).
            answerSheetToggleBtn.classList.toggle('is-hidden', answerSheetEl.classList.contains('is-open'));
        });
    }
    if (answerSheetCloseBtn && answerSheetEl) {
        answerSheetCloseBtn.addEventListener('click', () => {
            answerSheetEl.classList.remove('is-open');
            if (answerSheetToggleBtn) answerSheetToggleBtn.classList.remove('is-hidden');
        });
    }

    // Chuyển sang mục khác trong ứng dụng (vd "Từ vựng", "Ngữ pháp"...) khi đang làm bài
    // đọc thật cũng được tính là "chuyển trang" theo đúng yêu cầu chống gian lận.
    document.querySelectorAll('.main-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (iltAntiCheatActive && btn.getAttribute('data-main-target') !== 'tab-kiem-tra') {
                iltRecordViolation('chuyển sang mục khác trong ứng dụng khi đang làm bài');
            }
        });
    });

})();
// ===== KẾT THÚC: TAB "KIỂM TRA" > "📖 IELTS READING TEST" ===========



// ===================================================================
