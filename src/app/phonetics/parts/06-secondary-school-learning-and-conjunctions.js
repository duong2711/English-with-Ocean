    // ===== BẮT ĐẦU: "THCS/THPT" — LỚP 6 (flashcard / dịch câu / câu chuyện / trò chơi) =====
    // ===================================================================
    (() => {
        const thcsFolderCard = document.getElementById('thcs-folder-card');
        if (!thcsFolderCard) return;

        // Ánh xạ khối lớp -> bộ dữ liệu unit tương ứng (mỗi khối lớp có 1 file <lớp>-data.js riêng,
        // khai báo biến toàn cục GRADE<N>_UNITS). Dùng typeof vì các file dữ liệu khai báo bằng "const"
        // (const/let ở top-level không gắn vào window, nên phải kiểm tra bằng typeof thay vì window[...]).
        function thcsGetGradeUnits(gradeNum) {
            switch (gradeNum) {
                case 1: return (typeof GRADE1_UNITS !== 'undefined') ? GRADE1_UNITS : null;
                case 2: return (typeof GRADE2_UNITS !== 'undefined') ? GRADE2_UNITS : null;
                case 3: return (typeof GRADE3_UNITS !== 'undefined') ? GRADE3_UNITS : null;
                case 5: return (typeof GRADE5_UNITS !== 'undefined') ? GRADE5_UNITS : null;
                case 4: return (typeof GRADE4_UNITS !== 'undefined') ? GRADE4_UNITS : null;
                case 6: return (typeof GRADE6_UNITS !== 'undefined') ? GRADE6_UNITS : null;
                case 7: return (typeof GRADE7_UNITS !== 'undefined') ? GRADE7_UNITS : null;
                case 8: return (typeof GRADE8_UNITS !== 'undefined') ? GRADE8_UNITS : null;
                case 9: return (typeof GRADE9_UNITS !== 'undefined') ? GRADE9_UNITS : null;
                case 10: return (typeof GRADE10_UNITS !== 'undefined') ? GRADE10_UNITS : null;
                case 11: return (typeof GRADE11_UNITS !== 'undefined') ? GRADE11_UNITS : null;
                case 12: return (typeof GRADE12_UNITS !== 'undefined') ? GRADE12_UNITS : null;
                default: return null;
            }
        }
        if (!thcsGetGradeUnits(6)) return;

        const vocabFolderGrid   = document.getElementById('vocab-folder-grid');
        const thcsPanel         = document.getElementById('thcs-panel');
        const thcsBackBtn       = document.getElementById('thcs-back-btn');
        const thcsGradeGrid     = document.getElementById('thcs-grade-grid');

        const thcsGrade6Panel   = document.getElementById('thcs-grade6-panel');
        const thcsGrade6BackBtn = document.getElementById('thcs-grade6-back-btn');
        const thcsGradePanelTitle = document.getElementById('thcs-grade-panel-title');
        const thcsUnitGrid      = document.getElementById('thcs-unit-grid');

        const thcsUnitPanel     = document.getElementById('thcs-unit-panel');
        const thcsUnitBackBtn   = document.getElementById('thcs-unit-back-btn');
        const thcsUnitTitle     = document.getElementById('thcs-unit-title');
        const thcsSubtabs       = document.getElementById('thcs-subtabs');

        let currentUnit = null;
        let currentGradeUnits = null;
        let currentGradeNum = null;

        // Restore the exact vocabulary folder / grade / Unit / activity after reload.
        // Stored per account: one student's location never opens in another account.
        const thcsLocationPrefix = 'ldd_vocab_thcs_location_v1:';
        let thcsRestoringLocation = false;
        let thcsLocationRestoredUser = null;
        function thcsLocationKey() {
            return currentUserId ? thcsLocationPrefix + currentUserId : null;
        }
        function thcsReadLocation() {
            const key = thcsLocationKey();
            if (!key) return null;
            try {
                const value = JSON.parse(localStorage.getItem(key) || 'null');
                if (!value || !['grades', 'units', 'unit', 'folders'].includes(value.view)) return null;
                return value;
            } catch (_) { return null; }
        }
        function thcsSaveLocation(view, sub = '') {
            if (thcsRestoringLocation) return;
            const key = thcsLocationKey();
            if (!key) return;
            const activity = ['flashcard','translate','story','game'].includes(sub) ? sub : 'flashcard';
            const input = document.getElementById('thcs-translate-blank-input');
            const translating = view === 'unit' && activity === 'translate';
            const value = {
                view, grade: view === 'folders' || view === 'grades' ? null : currentGradeNum,
                unitId: view === 'unit' && currentUnit ? currentUnit.id : null,
                sub: translating ? 'translate' : (view === 'unit' ? activity : null),
                translateIndex: translating ? trIndex : 0,
                step: translating && thcsSpeechWaiting ? 'speaking' : 'write',
                draft: translating && !thcsSpeechWaiting && input ? String(input.value || '').slice(0, 200) : ''
            };
            try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
        }
        async function thcsRestoreLocation() {
            if (!currentUserId || thcsLocationRestoredUser === currentUserId ||
                !document.getElementById('tab-tu-vung')?.classList.contains('active')) return;
            thcsLocationRestoredUser = currentUserId;
            const saved = thcsReadLocation();
            if (!saved || saved.view === 'folders') return;
            thcsRestoringLocation = true;
            let invalidUnit = false;
            try {
                thcsFolderCard.click();
                if (saved.view === 'grades') return;
                const grade = Number(saved.grade);
                const units = thcsGetGradeUnits(grade);
                if (!units || !Number.isInteger(grade) || grade < 1 || grade > 12) return;
                currentGradeNum = grade;
                currentGradeUnits = units;
                if (thcsGradePanelTitle)
                    thcsGradePanelTitle.textContent = '📁 Lớp ' + grade + ' (Global Success)';
                thcsPanel.style.display = 'none';
                thcsGrade6Panel.style.display = 'block';
                await renderUnitGrid(); // Respect the student's current unlock permissions.
                if (saved.view !== 'unit') return;
                const unit = units.find(item => item.id === saved.unitId);
                const unitIndex = unit ? units.indexOf(unit) : -1;
                if (!unit || !thcsIsUnitUnlocked(grade, units, unitIndex)) {
                    invalidUnit = true;
                    return;
                }
                await openUnit(unit, { restoring: true });
                const sub = ['flashcard','translate','story','game'].includes(saved.sub) ? saved.sub : 'flashcard';
                const activity = thcsSubtabs.querySelector('.kid-subtab-btn[data-sub="' + sub + '"]');
                if (activity) activity.click();
                if (sub === 'translate' && trWords.length) {
                    const index = Number(saved.translateIndex);
                    trIndex = Number.isInteger(index) && index >= 0 && index < trWords.length ? index : 0;
                    thcsRenderTranslate();
                    const input = document.getElementById('thcs-translate-blank-input');
                    if (input && typeof saved.draft === 'string') input.value = saved.draft.slice(0, 200);
                    // Recording is never resumed automatically. A completed written answer
                    // can return to step 2, but the learner must start the microphone again.
                    if (saved.step === 'speaking') {
                        thcsTranslateBusy = true;
                        thcsBeginSentenceOrSkipForQuota(trWords[trIndex].trAnswer || trWords[trIndex].ex || '');
                    }
                }
            } catch (error) {
                console.warn('[Dịch câu] Không thể khôi phục vị trí học:', error);
            } finally {
                thcsRestoringLocation = false;
                if (invalidUnit) thcsSaveLocation('units');
            }
        }
        window.addEventListener('ldd-main-tab-ready', () => {
            thcsRestoreLocation().catch(err => console.warn('[Dịch câu] Khôi phục vị trí:', err));
        });
        setTimeout(() => { thcsRestoreLocation().catch(() => {}); }, 0);


        // ===================================================================
        // ----- TIẾN ĐỘ HOÀN THÀNH UNIT (lưu trên Supabase, bảng "thcs_unit_progress") -----
        // Một Unit được coi là HOÀN THÀNH khi học viên đã:
        //   1) Xem qua hết toàn bộ Flashcard của Unit đó, VÀ
        //   2) Làm đúng hết tất cả các câu ở mục "Dịch câu" theo đúng thứ tự (không sai câu nào), VÀ
        //   3) Mở hết toàn bộ các khung ở mục "Câu chuyện" (điền đúng từ khóa để mở hết ảnh).
        // Khi hoàn thành 1 Unit: folder Unit đó chuyển nền sang xanh lá, và Unit kế tiếp
        // được mở khóa. Mặc định chỉ Unit 1 của mỗi khối lớp được mở khóa sẵn.
        // (Xem file "thcs_progress_setup.sql" đi kèm để tạo bảng trên Supabase — cần bổ sung
        // thêm cột "story_done boolean default false" vào bảng "thcs_unit_progress" nếu bảng
        // đã được tạo từ trước khi có điều kiện thứ 3 này.)
        // ===================================================================
        // [MỚI] ĐIỂM THƯỞNG "LÀM LẠI": giống hệt cơ chế bên "Cho bé" — xem
        // KID_TOPIC_REDO_BONUS_POINTS. Khi 1 Unit đã từng hoàn thành nhưng bị admin bỏ đánh
        // dấu (giữ 5 giây vào thẻ Unit -> nhập mật khẩu) để bắt học lại, rồi học viên hoàn
        // thành lại TOÀN BỘ Unit đó lần nữa, thì được cộng thêm số điểm chăm chỉ này.
        const THCS_UNIT_REDO_BONUS_POINTS = 5;

        // [MỚI] CƠ CHẾ TỰ ĐỘNG BỎ HOÀN THÀNH THEO THỜI GIAN — giống hệt bên "Cho bé" (xem
        // kidGetAutoExpireDays):
        //   - Hoàn thành LẦN 1        -> 7  ngày sau TỰ ĐỘNG mất hoàn thành, bắt học lại
        //   - Hoàn thành LẦN 2 (làm lại) -> 14 ngày sau TỰ ĐỘNG mất hoàn thành
        //   - Hoàn thành LẦN 3 trở đi -> GIỮ VĨNH VIỄN, không bao giờ tự mất nữa
        // Kiểm tra ở PHÍA TRÌNH DUYỆT mỗi khi tải tiến độ (thcsEnsureProgressLoaded) — không cần
        // cài thêm gì trên Supabase (không dùng pg_cron/Edge Function).
        function thcsGetAutoExpireDays(timesCompleted) {
            const count = Number(timesCompleted || 0);
            if (count === 1) return 7;
            if (count === 2) return 14;
            return null; // >= 3 lần hoàn thành: vĩnh viễn, không tự mất nữa
        }

        // [MỚI] Rà soát các Unit THCS/THPT thuộc đúng khối lớp được gán cho học viên, tự
        // động bỏ đánh dấu những Unit đã "hết hạn ôn tập". Gọi ngay sau khi thcsProgressMap được
        // tải xong (xem thcsEnsureProgressLoaded). Dùng thẳng thcsSaveProgress() vì hàm đó nhận
        // gradeNum/unitId tường minh (không như bên "Cho bé"), nên an toàn khi gọi cho bất kỳ
        // Unit nào, kể cả Unit đang KHÔNG mở.
        async function thcsCheckAndExpireCompletions() {
            if (isTeacher) return;
            let assignedGrade = null;
            try {
                assignedGrade = window.LDDStudentGrade && Number(window.LDDStudentGrade.getGrade());
            } catch (e) {}
            if (!Number.isInteger(assignedGrade) || assignedGrade < 6 || assignedGrade > 12) return;
            const now = Date.now();
            const expiredTitles = [];
            const units = thcsGetGradeUnits(assignedGrade);
            if (!units) return;
            for (const unit of units) {
                const progress = thcsGetProgress(assignedGrade, unit.id);
                if (!progress.completed) continue; // chưa hoàn thành -> bỏ qua
                const timesCompleted = progress.times_completed || 0;
                const expireDays = thcsGetAutoExpireDays(timesCompleted);
                if (expireDays == null) continue; // hoàn thành >=3 lần -> vĩnh viễn
                if (!progress.completed_at) continue; // hoàn thành từ TRƯỚC khi có tính năng này -> bỏ qua an toàn
                const completedAtMs = new Date(progress.completed_at).getTime();
                if (isNaN(completedAtMs) || now < completedAtMs + expireDays * 24 * 60 * 60 * 1000) continue; // chưa hết hạn
                const reset = await thcsSaveProgress(assignedGrade, unit.id, { flashcard_done: false, translate_done: false, story_done: false, completed_at: null });
                if (!reset) continue;
                if (currentUnit && currentUnit.id === unit.id && currentGradeNum === assignedGrade) {
                    thcsUpdateSubtabIndicators(unit);
                }
                expiredTitles.push(`Unit ${unit.number}`);
            }
            if (expiredTitles.length && window.vocabTap && window.vocabTap.toast) {
                const shown = expiredTitles.slice(0, 3).join(', ') + (expiredTitles.length > 3 ? ` và ${expiredTitles.length - 3} Unit khác` : '');
                window.vocabTap.toast(`⏰ Đã quá hạn ôn tập, tự động bỏ đánh dấu hoàn thành: ${shown}. Hãy học lại nhé!`, 'info');
            }
        }
        let thcsProgressMap = {};             // "grade::unitId" -> {flashcard_done, translate_done, story_done, completed}
        let thcsProgressLoadedForUser = null; // userId đã tải xong — tránh gọi Supabase lặp lại

        function thcsProgressKey(gradeNum, unitId) {
            return gradeNum + '::' + unitId;
        }

        async function thcsLoadProgress() {
            if (!currentUserId) { thcsProgressMap = {}; return; }
            try {
                const { data, error } = await sb
                    .from('thcs_unit_progress')
                    .select('grade, unit_id, flashcard_done, translate_done, story_done, completed, times_completed, completed_at')
                    .eq('user_id', currentUserId);
                if (error) throw error;
                thcsProgressMap = {};
                // [SỬA LỖI] Nếu bảng "thcs_unit_progress" lỡ thiếu ràng buộc UNIQUE trên
                // (user_id, grade, unit_id), lệnh upsert() ở thcsSaveProgress() bên dưới sẽ âm
                // thầm chèn (insert) THÊM một dòng mới thay vì cập nhật đúng dòng cũ mỗi khi lưu
                // — mỗi lần hoàn thành 1 mục (Flashcard/Dịch câu/Câu chuyện) tạo ra 1 dòng riêng,
                // dòng nào cũng chỉ có ĐÚNG 1 cờ true, các cờ còn lại false. Trước đây code này
                // dùng forEach ghi đè trực tiếp (dòng trả về SAU CÙNG từ Supabase thắng), nên tiến
                // độ Flashcard/Dịch câu bị "biến mất" ngay khi có dòng khác (vd: Câu chuyện) ghi
                // đè sau — dù bản chất là do dữ liệu bị nhân bản chứ không phải người dùng làm lại
                // từ đầu. Gộp (OR) tất cả các dòng trùng key lại để không mất cờ đã hoàn thành.
                (data || []).forEach(row => {
                    const key = thcsProgressKey(row.grade, row.unit_id);
                    const existing = thcsProgressMap[key];
                    thcsProgressMap[key] = existing ? {
                        grade: row.grade,
                        unit_id: row.unit_id,
                        flashcard_done: !!(existing.flashcard_done || row.flashcard_done),
                        translate_done: !!(existing.translate_done || row.translate_done),
                        story_done: !!(existing.story_done || row.story_done),
                        completed: !!(existing.completed || row.completed),
                        // [MỚI] Lấy giá trị LỚN HƠN giữa các dòng trùng (phòng trường hợp bảng
                        // thiếu UNIQUE constraint như mô tả ở trên), để không bị mất lượt đã đếm.
                        times_completed: Math.max(existing.times_completed || 0, row.times_completed || 0),
                        completed_at: existing.completed_at || row.completed_at || null // [MỚI]
                    } : Object.assign({ times_completed: 0, completed_at: null }, row);
                });
                // Vẫn còn nhiều dòng trùng (user_id, grade, unit_id) cho cùng 1 Unit -> bảng chắc
                // chắn đang thiếu ràng buộc UNIQUE cần thiết để onConflict hoạt động đúng. Báo rõ
                // ra console để dễ phát hiện, kèm gợi ý câu lệnh SQL cần chạy trên Supabase.
                const seenKeys = {};
                let duplicateFound = false;
                (data || []).forEach(row => {
                    const key = thcsProgressKey(row.grade, row.unit_id);
                    if (seenKeys[key]) duplicateFound = true;
                    seenKeys[key] = true;
                });
                if (duplicateFound) {
                    console.error(
                        '[thcs_unit_progress] Phát hiện nhiều dòng trùng (user_id, grade, unit_id) cho cùng 1 Unit — ' +
                        'bảng đang thiếu ràng buộc UNIQUE nên upsert() không gộp được, khiến tiến độ Flashcard/Dịch câu ' +
                        'có vẻ như bị "reset". Hãy chạy trên Supabase SQL editor: ' +
                        'ALTER TABLE thcs_unit_progress ADD CONSTRAINT thcs_unit_progress_unique UNIQUE (user_id, grade, unit_id); ' +
                        '(và trước đó dọn các dòng trùng bằng cách gộp thủ công hoặc xoá dòng thừa).'
                    );
                }
            } catch (err) {
                console.error('Lỗi khi tải tiến độ Unit (THCS/THPT):', err.message);
                thcsProgressMap = {};
            }
        }

        // Chỉ tải lại khi đổi tài khoản, để không gọi Supabase mỗi lần mở 1 Unit
        async function thcsEnsureProgressLoaded() {
            if (!currentUserId) { thcsProgressMap = {}; thcsProgressLoadedForUser = null; return; }
            if (thcsProgressLoadedForUser === currentUserId) return;
            await thcsLoadProgress();
            thcsProgressLoadedForUser = currentUserId;
            await thcsCheckAndExpireCompletions(); // [MỚI] tự động bỏ hoàn thành các Unit đã hết hạn ôn tập
        }

        function thcsGetProgress(gradeNum, unitId) {
            return thcsProgressMap[thcsProgressKey(gradeNum, unitId)] || { flashcard_done: false, translate_done: false, story_done: false, completed: false, times_completed: 0, completed_at: null };
        }

        // Lưu (upsert) tiến độ của 1 Unit — patch chỉ chứa các cờ cần cập nhật.
        // Trả về bản ghi tiến độ đầy đủ sau khi gộp (đã tính lại completed).
        // options.countCompletion chỉ được bật cho 3 luồng học thật. Khi patch này làm
        // Unit chuyển từ chưa xong -> hoàn thành, counter và completed_at được gộp vào
        // CÙNG MỘT lệnh upsert. Như vậy không thể lưu completed=true nhưng bỏ sót counter
        // nếu trang bị đóng giữa hai request. Luồng Admin không bật option này.
        async function thcsSaveProgress(gradeNum, unitId, patch, options) {
            if (!gradeNum || !unitId) return null;
            const key = thcsProgressKey(gradeNum, unitId);
            const existing = thcsProgressMap[key] || { flashcard_done: false, translate_done: false, story_done: false, completed: false, times_completed: 0, completed_at: null };
            const resettingStory = patch.flashcard_done === false && patch.translate_done === false && patch.story_done === false;
            if (resettingStory && currentUserId) {
                try {
                    const { error } = await sb.from('thcs_story_frame_progress')
                        .update({ completed: false, updated_at: new Date().toISOString() })
                        .eq('user_id', currentUserId).eq('grade', gradeNum).eq('unit_id', unitId);
                    if (error) throw error;
                } catch (err) {
                    console.error('Chưa reset được câu chuyện; giữ Unit để thử lại:', err.message);
                    return null;
                }
            }
            const merged = Object.assign({}, existing, patch);
            merged.completed = !!(merged.flashcard_done && merged.translate_done && merged.story_done);
            merged.just_completed = false;
            if (options && options.countCompletion && !existing.completed && merged.completed) {
                const previousCount = Number(existing.times_completed || 0);
                merged.times_completed = (Number.isFinite(previousCount) ? previousCount : 0) + 1;
                merged.completed_at = new Date().toISOString();
                merged.just_completed = true;
            }
            thcsProgressMap[key] = merged; // cập nhật cache ngay để UI phản hồi tức thì

            if (!currentUserId) return merged; // chưa đăng nhập: chỉ giữ tạm trong phiên này

            try {
                const payload = {
                    user_id: currentUserId,
                    grade: gradeNum,
                    unit_id: unitId,
                    flashcard_done: merged.flashcard_done,
                    translate_done: merged.translate_done,
                    story_done: merged.story_done,
                    completed: merged.completed,
                    times_completed: merged.times_completed || 0,
                    completed_at: merged.completed_at || null, // [MỚI] mốc thời gian hoàn thành, dùng để tự động hết hạn
                    updated_at: new Date().toISOString()
                };
                const { error } = await sb
                    .from('thcs_unit_progress')
                    .upsert(payload, { onConflict: 'user_id,grade,unit_id' });
                if (error) {
                    if (resettingStory) { thcsProgressMap[key] = existing; return null; }
                    console.error('Lỗi khi lưu tiến độ Unit (THCS/THPT — kiểm tra RLS/UNIQUE constraint trên bảng thcs_unit_progress):', error);
                    // [MỚI] In thêm dạng JSON chữ thuần (dễ copy trong Console hơn object thu gọn).
                    try { console.error('Chi tiết lỗi (copy dòng này gửi để debug):', JSON.stringify({ message: error.message, code: error.code, details: error.details, hint: error.hint }, null, 2)); } catch (e2) {}
                    // [SỬA LỖI] Trước đây lỗi này chỉ nằm im trong console — người học không hề
                    // biết tiến độ KHÔNG được lưu, nên tưởng nhầm là "tự nhiên bị reset" ở lần
                    // mở lại sau. Báo trực tiếp cho người học biết ngay khi lưu thất bại.
                    if (window.vocabTap && window.vocabTap.toast) {
                        window.vocabTap.toast('⚠️ Lưu tiến độ thất bại (lỗi kết nối/máy chủ). Tiến độ có thể mất khi tải lại trang, hãy thử lại.', 'info');
                    }
                }
            } catch (err) {
                if (resettingStory) { thcsProgressMap[key] = existing; return null; }
                console.error('Lỗi ngoại lệ khi lưu tiến độ Unit (THCS/THPT):', err.message);
                try { console.error('Chi tiết lỗi ngoại lệ (copy dòng này gửi để debug):', JSON.stringify({ message: err.message, name: err.name, stack: err.stack }, null, 2)); } catch (e2) {}
                if (window.vocabTap && window.vocabTap.toast) {
                    window.vocabTap.toast('⚠️ Lưu tiến độ thất bại (lỗi kết nối/máy chủ). Tiến độ có thể mất khi tải lại trang, hãy thử lại.', 'info');
                }
            }
            if (resettingStory) {
                thcsClearFrameProgress(gradeNum, unitId);
                if (currentUnit && currentUnit.id === unitId && currentGradeNum === gradeNum) await thcsInitStory(currentUnit);
                document.dispatchEvent(new CustomEvent('ldd:today-refresh'));
            }
            return merged;
        }

        // Unit đầu tiên (index 0) của mỗi khối lớp luôn mở khóa; các Unit sau chỉ mở khóa
        // khi Unit ngay trước đó đã hoàn thành.
        function thcsIsUnitUnlocked(gradeNum, units, idx) {
            if (isTeacher) return true; // giảng viên luôn mở khóa hết tất cả Unit để tiện xem/soạn nội dung
            if (idx <= 0) return true;
            const prevUnit = units[idx - 1];
            if (!prevUnit) return true;
            return !!thcsGetProgress(gradeNum, prevUnit.id).completed;
        }

        function thcsNotifyUnitCompleted() {
            if (window.vocabTap && window.vocabTap.toast) {
                window.vocabTap.toast('🎉 Chúc mừng! Bạn đã hoàn thành Unit này. Unit tiếp theo đã được mở khóa.', 'success');
            }
        }

        function thcsNotifyRedoCompleted(merged) {
            if (merged && merged.just_completed && Number(merged.times_completed || 0) > 1 && window.vocabTap && window.vocabTap.toast) {
                window.vocabTap.toast(`🔥 Bạn đã hoàn thành lại Unit đã từng bị mất hoàn thành! +${THCS_UNIT_REDO_BONUS_POINTS} điểm chăm chỉ thưởng.`, 'success');
            }
        }

        // ldd-thcs-vocab-reset.js can reset a Unit while this page is already open. Invalidate
        // the in-memory cache immediately; otherwise the UI can keep the old three "done" flags
        // and the next completion will never advance times_completed.
        document.addEventListener('ldd:thcs-vocab-reset', async (event) => {
            const resetUnits = event.detail && event.detail.units;
            if (resetUnits) resetUnits.forEach(row => thcsClearFrameProgress(row.grade, row.unitId));
            else thcsFrameProgressMap = {};
            thcsProgressLoadedForUser = null;
            await thcsEnsureProgressLoaded();
            if (currentGradeNum && currentGradeUnits && thcsGrade6Panel.style.display !== 'none') {
                await renderUnitGrid();
            }
            if (currentUnit && thcsUnitPanel.style.display !== 'none') {
                thcsUpdateSubtabIndicators(currentUnit);
                if (!resetUnits || resetUnits.some(row => row.grade === currentGradeNum && row.unitId === currentUnit.id)) {
                    await thcsInitStory(currentUnit);
                }
            }
        });
        function thcsNotifyLoginToSave() {
            if (window.vocabTap && window.vocabTap.toast) {
                window.vocabTap.toast('⚠️ Đăng nhập để lưu tiến độ hoàn thành Unit của bạn.', 'info');
            }
        }

        // Tô nền xanh lá (class "phase-completed", dùng chung CSS với phần "Cho bé") cho từng
        // nút subtab (Flashcard / Dịch câu / Câu chuyện) ngay khi phần đó được hoàn thành —
        // không cần đợi hoàn thành cả Unit mới thấy dấu hiệu trực quan.
        function thcsUpdateSubtabIndicators(unit) {
            if (!thcsSubtabs || !unit) return;
            const progress = thcsGetProgress(currentGradeNum, unit.id);
            const doneMap = {
                flashcard: progress.flashcard_done,
                translate: progress.translate_done,
                story: progress.story_done
            };
            Object.keys(doneMap).forEach(sub => {
                const btn = thcsSubtabs.querySelector(`[data-sub="${sub}"]`);
                if (btn) btn.classList.toggle('phase-completed', !!doneMap[sub]);
            });
        }

        // ---------- Tiện ích dùng chung ----------
        function thcsEscAttr(s) {
            return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
        }
        function thcsEscHtml(s) {
            return String(s == null ? '' : s)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }
        function thcsImgErrorAttr(term) {
            // Tái dùng cơ chế tự tìm ảnh dự phòng (Pixabay) đã có sẵn ở phần "Cho bé"
            return `onerror="window.kidHandleImgError(this, '${thcsEscAttr(term)}')"`;
        }
        function thcsShuffle(arr) { return [...arr].sort(() => 0.5 - Math.random()); }

        function thcsSpeak(text) {
            if (!text) return;
            phoneticsSpeak(text, 0.9);
        }

        // ----- Âm thanh hiệu ứng (tự tạo bằng Web Audio API, không cần file mp3) -----
        let thcsSfxCtx = null;
        function getThcsSfxCtx() {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            if (!thcsSfxCtx) thcsSfxCtx = new AC();
            if (thcsSfxCtx.state === 'suspended') thcsSfxCtx.resume();
            return thcsSfxCtx;
        }
        function thcsPlayTone(freq, startTime, duration, type, peakGain) {
            const ctx = getThcsSfxCtx();
            if (!ctx) return;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type || 'sine';
            osc.frequency.setValueAtTime(freq, ctx.currentTime + startTime);
            gain.gain.setValueAtTime(0.0001, ctx.currentTime + startTime);
            gain.gain.linearRampToValueAtTime(peakGain || 0.22, ctx.currentTime + startTime + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startTime + duration);
            osc.connect(gain).connect(ctx.destination);
            osc.start(ctx.currentTime + startTime);
            osc.stop(ctx.currentTime + startTime + duration + 0.05);
        }
        function thcsPlayCorrectSound() {
            thcsPlayTone(523.25, 0,    0.16, 'sine', 0.22);
            thcsPlayTone(659.25, 0.12, 0.16, 'sine', 0.22);
            thcsPlayTone(783.99, 0.24, 0.22, 'sine', 0.22);
        }
        function thcsPlayWrongSound() {
            thcsPlayTone(180, 0,    0.18, 'square', 0.16);
            thcsPlayTone(140, 0.15, 0.22, 'square', 0.16);
        }
        function thcsPlayVillainLaugh() {
            const notes = [146.83, 130.81, 116.54, 98.00, 87.31];
            notes.forEach((freq, i) => thcsPlayTone(freq, i * 0.16, 0.24, 'sawtooth', 0.16));
        }

        // ---------- Bước 1: Danh sách khối lớp (1 -> 12) ----------
        function renderGradeGrid() {
            thcsGradeGrid.innerHTML = '';
            for (let g = 1; g <= 12; g++) {
                const gradeUnits = thcsGetGradeUnits(g);
                const isReady = !!gradeUnits;
                const card = document.createElement('div');
                card.className = 'kid-topic-card thcs-grade-card' + (isReady ? '' : ' locked');
                card.innerHTML = `
                    <span class="kid-icon">${isReady ? '📘' : '🔒'}</span>
                    <div class="kid-title">Lớp ${g}</div>
                    <div class="kid-count">${isReady ? (gradeUnits.length + ' unit') : 'Sắp ra mắt'}</div>
                `;
                if (isReady) {
                    card.addEventListener('click', () => {
                        currentGradeUnits = gradeUnits;
                        currentGradeNum = g;
                        if (thcsGradePanelTitle) thcsGradePanelTitle.textContent = `📁 Lớp ${g} (Global Success)`;
                        thcsPanel.style.display = 'none';
                        thcsGrade6Panel.style.display = 'block';
                        thcsSaveLocation('units');
                        renderUnitGrid();
                    });
                } else {
                    card.title = 'Khối lớp này sẽ được cập nhật sau nhé!';
                }
                thcsGradeGrid.appendChild(card);
            }
        }

        thcsFolderCard.addEventListener('click', () => {
            vocabFolderGrid.style.display = 'none';
            thcsPanel.style.display = 'block';
            thcsGrade6Panel.style.display = 'none';
            thcsUnitPanel.style.display = 'none';
            thcsSaveLocation('grades');
            renderGradeGrid();
        });

        thcsBackBtn.addEventListener('click', () => {
            thcsPanel.style.display = 'none';
            vocabFolderGrid.style.display = '';
            thcsSaveLocation('folders');
        });

        thcsGrade6BackBtn.addEventListener('click', () => {
            thcsGrade6Panel.style.display = 'none';
            thcsPanel.style.display = 'block';
            thcsSaveLocation('grades');
        });

        // [MỚI] Giữ chuột/chạm 5 giây vào thẻ Unit để giáo viên bật/tắt trạng thái hoàn thành,
        // dùng để giao lại 1 Unit — giống hệt cơ chế kidAttachAdminHoldToggle bên "Cho bé".
        function thcsAttachAdminHoldToggle(el, onTrigger) {
            const THCS_ADMIN_HOLD_MS = 5000;
            let holdTimer = null;
            const startHold = () => {
                if (holdTimer) clearTimeout(holdTimer);
                const holdEpoch = lddAdminHoldEpoch;
                holdTimer = setTimeout(() => {
                    holdTimer = null;
                    if (holdEpoch !== lddAdminHoldEpoch || document.hidden || !document.hasFocus()) return;
                    onTrigger();
                }, THCS_ADMIN_HOLD_MS);
            };
            const cancelHold = () => {
                if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
            };
            el.addEventListener('mousedown', startHold);
            el.addEventListener('mouseup', cancelHold);
            el.addEventListener('mouseleave', cancelHold);
            el.addEventListener('touchstart', startHold, { passive: true });
            el.addEventListener('touchend', cancelHold);
            el.addEventListener('touchcancel', cancelHold);
        }

        // [MỚI] Bật/tắt trạng thái hoàn thành 1 Unit (chỉ tài khoản giáo viên) — giống hệt
        // kidAdminToggleTopicCompletion bên "Cho bé". LƯU Ý: nhánh "đánh dấu hoàn thành" ở đây
        // KHÔNG cộng điểm thưởng làm lại (times_completed không tăng) — counter chỉ tăng
        // khi chính học viên hoàn thành đủ 3 phần qua luồng countCompletion, tránh admin
        // vô tình cộng nhầm điểm cho học viên.
        async function thcsAdminToggleUnitCompletion(gradeNum, unit) {
            if (!currentUserId) {
                alert('Vui lòng đăng nhập trước khi dùng chức năng này!');
                return;
            }
            if (!requireTeacherAccess()) return;

            const isCompletedNow = !!thcsGetProgress(gradeNum, unit.id).completed;
            // Đánh dấu hoàn thành -> bật cả 3 cờ. Bỏ hoàn thành -> tắt cả 3, bắt học lại từ đầu.
            // (times_completed KHÔNG nằm trong patch này nên luôn được giữ nguyên — xem
            // thcsSaveProgress.)
            const patch = isCompletedNow
                ? { flashcard_done: false, translate_done: false, story_done: false }
                : { flashcard_done: true, translate_done: true, story_done: true };

            await thcsSaveProgress(gradeNum, unit.id, patch);
            renderUnitGrid();

            // Nếu đúng Unit này đang mở sẵn -> cập nhật lại chỉ báo các tab con cho khớp
            if (currentUnit && currentUnit.id === unit.id && currentGradeNum === gradeNum) {
                thcsUpdateSubtabIndicators(unit);
            }

            alert(isCompletedNow
                ? `⬜ Đã BỎ đánh dấu hoàn thành Unit ${unit.number}: "${unit.titleVi}".`
                : `✅ Đã đánh dấu HOÀN THÀNH Unit ${unit.number}: "${unit.titleVi}".`);
        }

        // ---------- Bước 2: Danh sách Unit của khối lớp đang chọn ----------
        async function renderUnitGrid() {
            await thcsEnsureProgressLoaded();
            thcsUnitGrid.innerHTML = '';
            (currentGradeUnits || []).forEach((unit, idx) => {
                const progress = thcsGetProgress(currentGradeNum, unit.id);
                const unlocked = thcsIsUnitUnlocked(currentGradeNum, currentGradeUnits, idx);
                const card = document.createElement('div');
                card.className = 'kid-topic-card thcs-unit-card' +
                    (progress.completed ? ' completed' : '') +
                    (!unlocked ? ' locked' : '');
                card.innerHTML = `
                    <span class="kid-icon">${unlocked ? unit.icon : '🔒'}</span>
                    <div class="kid-title">Unit ${unit.number}: ${unit.titleVi}</div>
                    <div class="kid-count">${progress.completed ? '✅ Đã hoàn thành' : (unlocked ? unit.words.length + ' từ vựng' : 'Hoàn thành Unit trước để mở khóa')}</div>
                `;
                if (unlocked) {
                    card.addEventListener('click', () => openUnit(unit));
                } else {
                    card.title = 'Hoàn thành Unit trước đó để mở khóa Unit này!';
                }
                thcsAttachAdminHoldToggle(card, () => thcsAdminToggleUnitCompletion(currentGradeNum, unit)); // [MỚI]
                thcsUnitGrid.appendChild(card);
            });
        }

        thcsUnitBackBtn.addEventListener('click', () => {
            thcsPauseGame();
            thcsResetTranslateIfMidProgress(); // rời cả Unit giữa chừng khi đang dịch câu -> làm lại từ đầu
            thcsUnitPanel.style.display = 'none';
            thcsGrade6Panel.style.display = 'block';
            thcsSaveLocation('units');
            renderUnitGrid(); // làm mới trạng thái khóa/hoàn thành sau khi có thể vừa hoàn thành 1 Unit
        });

        // ---------- Mở 1 Unit ----------
        async function openUnit(unit, { restoring = false } = {}) {
            // Lớp bảo vệ: phòng trường hợp bị gọi trực tiếp dù Unit đang bị khóa
            const idx = (currentGradeUnits || []).indexOf(unit);
            if (idx > 0 && !thcsIsUnitUnlocked(currentGradeNum, currentGradeUnits, idx)) {
                if (window.vocabTap && window.vocabTap.toast) {
                    window.vocabTap.toast('🔒 Bạn cần hoàn thành Unit trước đó để mở khóa Unit này!', 'info');
                }
                return;
            }

            currentUnit = unit;
            thcsFlashSeenSet = new Set();
            thcsGrade6Panel.style.display = 'none';
            thcsUnitPanel.style.display = 'block';
            thcsUnitTitle.textContent = `${unit.icon} Unit ${unit.number}: ${unit.title}`;
            thcsSaveLocation('unit', 'flashcard');

            thcsSubtabs.querySelectorAll('.kid-subtab-btn').forEach(b => b.classList.remove('active'));
            thcsSubtabs.querySelector('[data-sub="flashcard"]').classList.add('active');
            thcsUnitPanel.querySelectorAll('.kid-sub-content').forEach(el => el.style.display = 'none');
            document.getElementById('thcs-sub-flashcard').style.display = 'block';

            // [SỬA LỖI] Đọc từ đầu tiên NGAY LẬP TỨC, đồng bộ trong lúc xử lý cú bấm của người
            // dùng — không được đặt sau "await" bên dưới. Một số trình duyệt (đặc biệt
            // Safari/iOS) chỉ cho phép speechSynthesis.speak() chạy khi nó được gọi trực tiếp,
            // không có khoảng trễ (kể cả 1 "await") kể từ thao tác bấm của người dùng; nếu
            // không, lệnh đọc sẽ bị trình duyệt âm thầm bỏ qua (không lỗi, không có tiếng).
            if (unit.words && unit.words[0]) {
                if (!restoring) thcsSpeak(unit.words[0].en);
                thcsSkipNextAutoSpeak = true;
            }

            await thcsEnsureProgressLoaded();
            thcsUpdateSubtabIndicators(unit);
            if (window.vocabTap && window.vocabTap.ensureLoaded) {
                try { await window.vocabTap.ensureLoaded(); } catch (e) { console.error('Lỗi khi tải từ vựng cá nhân:', e.message); }
            }

            thcsInitFlashcards(unit);
            thcsInitTranslate(unit);
            thcsInitStory(unit);
            thcsInitGame(unit);
        }

        // Bắt sự kiện chạm vào 1 từ tiếng Anh (tra nghĩa + tự lưu vào "Từ vựng của tôi")
        // trong toàn bộ khung của Unit — dùng chung cho cả mục Dịch câu và Câu chuyện.
        thcsUnitPanel.addEventListener('click', (e) => {
            const wordEl = e.target.closest('.tappable-word');
            if (!wordEl) return;
            if (window.vocabTap && window.vocabTap.handleTap) window.vocabTap.handleTap(wordEl);
        });

        // Entertainment comics catalog opens the canonical learning story.
        // It reads teacher-overridden Supabase frames through thcsInitStory(),
        // respects Unit unlock rules, and doesn't duplicate story data or fetches.
        window.LDDStoryNavigation = {
            async openChapter(grade, unitId) {
                const gradeNum = Number(grade);
                const gradeUnits = thcsGetGradeUnits(gradeNum);
                const unit = gradeUnits && gradeUnits.find(item => item.id === unitId);
                if (!unit) return { ok: false, reason: 'not-found' };
                const vocabTab = document.querySelector('#header-tabs-nav [data-main-target="tab-tu-vung"]');
                if (vocabTab) vocabTab.click();
                thcsFolderCard.click();
                currentGradeUnits = gradeUnits;
                currentGradeNum = gradeNum;
                if (thcsGradePanelTitle) thcsGradePanelTitle.textContent = '📁 Lớp ' + gradeNum + ' (Global Success)';
                thcsPanel.style.display = 'none';
                thcsGrade6Panel.style.display = 'block';
                await renderUnitGrid();
                const index = gradeUnits.indexOf(unit);
                if (!thcsIsUnitUnlocked(gradeNum, gradeUnits, index)) {
                    return { ok: false, reason: 'locked' };
                }
                await openUnit(unit);
                const storyTab = thcsSubtabs.querySelector('[data-sub="story"]');
                if (storyTab) storyTab.click();
                return { ok: true };
            }
        };

        thcsSubtabs.addEventListener('click', (e) => {
            const btn = e.target.closest('.kid-subtab-btn');
            if (!btn) return;
            if (btn.dataset.sub !== 'game') thcsPauseGame();

            // Đang ở subtab "Dịch câu" mà chuyển sang subtab khác -> làm dở thì phải làm lại từ đầu
            const prevActiveBtn = thcsSubtabs.querySelector('.kid-subtab-btn.active');
            const prevSub = prevActiveBtn ? prevActiveBtn.dataset.sub : null;
            if (prevSub === 'translate' && btn.dataset.sub !== 'translate') {
                thcsResetTranslateIfMidProgress();
            }

            thcsSubtabs.querySelectorAll('.kid-subtab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            thcsUnitPanel.querySelectorAll('.kid-sub-content').forEach(el => el.style.display = 'none');
            document.getElementById('thcs-sub-' + btn.dataset.sub).style.display = 'block';
            thcsSaveLocation('unit', btn.dataset.sub);
        });

        // ---------- 1. FLASHCARD ----------
        const thcsFlashcard  = document.getElementById('thcs-flashcard');
        const thcsFlashFront = document.getElementById('thcs-flash-front');
        const thcsFlashBack  = document.getElementById('thcs-flash-back');
        const thcsFlashProg  = document.getElementById('thcs-flash-progress');
        const thcsFlashPrev  = document.getElementById('thcs-flash-prev');
        const thcsFlashNext  = document.getElementById('thcs-flash-next');
        const thcsFlashFlip  = document.getElementById('thcs-flash-flip');

        let flashWords = [];
        let flashIndex = 0;
        // [SỬA] Các chỉ số thẻ đã XEM QUA trong lượt mở Unit hiện tại — đây là điều kiện để
        // ghi nhận "flashcard_done": xem hết toàn bộ thẻ là tính hoàn thành, không bắt buộc
        // phải đọc đúng phát âm từng từ (xem thcsHandleFlashcardMaybeComplete bên dưới).
        let thcsFlashSeenSet = new Set();
        // [SỬA LỖI] Đánh dấu để thcsRenderFlashcard() bỏ qua việc đọc lại từ đầu tiên khi vừa
        // mở Unit, vì từ đó đã được đọc ĐỒNG BỘ ngay trong lúc bấm (xem openUnit bên dưới).
        let thcsSkipNextAutoSpeak = false;
        // [MỚI] CHẤM PHÁT ÂM TỰ ĐỘNG trên Flashcard: chỉ số các thẻ đã đọc ĐÚNG phát âm trong
        // lượt mở Unit hiện tại (reset mỗi khi mở lại Unit — xem thcsInitFlashcards). Chỉ dùng
        // để hiển thị "✅ đọc đúng rồi" trên UI, KHÔNG còn là điều kiện bắt buộc để ghi nhận
        // "flashcard_done" nữa (xem thcsFlashSeenSet ở trên — giờ chỉ cần xem hết là tính xong).
        let thcsFlashPronouncedSet = new Set();
        // Nếu trình duyệt từ chối quyền micro / không có micro -> không thể ép đọc được nữa,
        // tự động bỏ chặn để học viên không bị kẹt không qua được thẻ.
        let thcsFlashMicBlocked = false;
        // [MỚI] Đếm số lần thử (sai hoặc lỗi) trên MỖI thẻ — quá nhiều lần vẫn không được (kể
        // cả do lỗi mạng chập chờn, không phải lỗi học viên) thì tự động bỏ chặn cho thẻ đó.
        let thcsFlashAttemptCount = 0;
        const KF_MAX_ATTEMPTS = 4; // (khai báo riêng cho scope THCS — Kid module có bản riêng)

        thcsFlashFront.addEventListener('click', (e) => {
            const btn = e.target.closest('.kf-speak-btn');
            if (!btn) return;
            e.stopPropagation();
            thcsSpeak(btn.dataset.speak);
        });

        function thcsInitFlashcards(unit) {
            flashIndex = 0;
            flashWords = unit.words;
            // [MỚI] Mỗi lần mở lại (hoặc mở mới) 1 Unit, phải đọc lại phát âm từ đầu.
            thcsFlashPronouncedSet = new Set();
            thcsFlashMicBlocked = false;
            thcsRenderFlashcard();
        }

        function thcsRenderFlashcard() {
            const w = flashWords[flashIndex];
            thcsFlashcard.classList.remove('flipped');
            // [MỚI] Dừng phiên nghe micro cũ (nếu có) mỗi khi đổi sang thẻ khác.
            if (window.pronounceGate) window.pronounceGate.stop();
            thcsFlashFront.innerHTML = `
                <div class="kf-img-wrap">
                    <img src="${w.img}" class="kf-img kf-anim-img" alt="${w.en}" ${thcsImgErrorAttr(w.en)}>
                    <span class="kf-sparkle kf-sparkle-1">✨</span>
                    <span class="kf-sparkle kf-sparkle-2">✨</span>
                </div>
                <div class="kf-word-row kf-anim-word">
                    <span class="kf-word">${w.en}</span>
                    <button type="button" class="kf-speak-btn kf-anim-speak" data-speak="${w.en}" aria-label="Phát âm từ ${w.en}" title="Nghe phát âm">🔊</button>
                </div>
                <div class="kf-ipa kf-anim-ipa">${w.ipa}</div>
            `;
            thcsFlashBack.innerHTML = `<div class="kf-vi">${w.vi}</div><div class="kf-ex">"${w.ex}"</div>${w.trVi ? `<div class="kf-ex-vi">${w.trVi}</div>` : ''}`;
            thcsFlashProg.textContent = `Thẻ ${flashIndex + 1} / ${flashWords.length}`;
            // [SỬA LỖI] Bỏ qua nếu từ này vừa được đọc đồng bộ ngay lúc mở Unit (xem openUnit),
            // tránh đọc lặp 2 lần liên tiếp cho đúng 1 từ.
            if (thcsSkipNextAutoSpeak) {
                thcsSkipNextAutoSpeak = false;
            } else {
                thcsSpeak(w.en);
            }

            const nextWord = flashWords[(flashIndex + 1) % flashWords.length];
            if (nextWord && nextWord.img) { const pre = new Image(); pre.src = nextWord.img; }

            thcsFlashSeenSet.add(flashIndex);
            thcsFlashAttemptCount = 0; // [MỚI] mỗi thẻ mới -> tính lại từ đầu số lần thử
            thcsUpdatePronounceUI(); // [MỚI] cập nhật nút micro + trạng thái đọc đúng/sai cho thẻ này
            thcsHandleFlashcardMaybeComplete(); // [SỬA] xem hết thẻ (kể cả nhờ bỏ qua lỗi mic) -> tính hoàn thành
        }

        // ===== [MỚI] CHẤM PHÁT ÂM TỰ ĐỘNG (đọc to từ vựng) trên Flashcard THCS/THPT =====
        const thcsFlashMicBtn = document.getElementById('thcs-flash-mic-btn');
        const thcsFlashPronounceStatus = document.getElementById('thcs-flash-pronounce-status');

        function thcsUpdatePronounceUI() {
            if (!thcsFlashMicBtn || !thcsFlashPronounceStatus) return;
            const done = thcsFlashPronouncedSet.has(flashIndex);
            thcsFlashMicBtn.classList.remove('kf-mic-listening');
            thcsFlashMicBtn.classList.toggle('kf-mic-done', done);
            thcsFlashMicBtn.disabled = false;
            const label = thcsFlashMicBtn.querySelector('.kf-mic-label');
            if (!window.pronounceGate || !window.pronounceGate.supported) {
                thcsFlashMicBtn.style.display = 'none';
                thcsFlashPronounceStatus.textContent = '⚠️ Trình duyệt này chưa hỗ trợ chấm phát âm tự động — hãy dùng Chrome hoặc Edge để luyện đọc.';
                thcsFlashPronounceStatus.className = 'kf-pronounce-status kf-pronounce-unsupported';
                return;
            }
            // [MỚI] Đã gặp lỗi không tự khắc phục được (mất mạng/bị từ chối quyền mic/không có
            // mic) trong lượt mở Unit này -> ẩn nút micro, bỏ hẳn yêu cầu đọc cho các thẻ còn
            // lại (không chỉ thẻ đang gặp lỗi), tránh học viên cứ bị nhắc lại mãi.
            if (thcsFlashMicBlocked) {
                thcsFlashMicBtn.style.display = 'none';
                thcsFlashPronounceStatus.textContent = 'ℹ️ Không thể chấm phát âm lúc này — đã bỏ qua yêu cầu đọc cho Unit này.';
                thcsFlashPronounceStatus.className = 'kf-pronounce-status';
                return;
            }
            thcsFlashMicBtn.style.display = '';
            if (done) {
                if (label) label.textContent = 'Đã đọc đúng ✓ (đọc lại)';
                thcsFlashPronounceStatus.textContent = '✅ Phát âm đúng rồi!';
                thcsFlashPronounceStatus.className = 'kf-pronounce-status kf-pronounce-correct';
            } else {
                if (label) label.textContent = '🎤 Đọc to từ này';
                thcsFlashPronounceStatus.textContent = 'Bấm micro và đọc to từ tiếng Anh để qua thẻ tiếp theo.';
                thcsFlashPronounceStatus.className = 'kf-pronounce-status';
            }
        }

        // [SỬA] Được gọi khi học viên đã XEM QUA HẾT toàn bộ thẻ trong Unit hiện tại ít nhất 1
        // lần — đọc đúng phát âm hay không không quan trọng, xem hết là ghi nhận "flashcard_done"
        // (nếu bị lỗi mic/không đọc được thì đã tự động bỏ chặn ở thcsCanAdvanceFlashcard rồi).
        function thcsHandleFlashcardMaybeComplete() {
            if (flashWords.length === 0 || thcsFlashSeenSet.size < flashWords.length) return;
            thcsHandleFlashcardsCompleted();
        }

        if (thcsFlashMicBtn) {
            thcsFlashMicBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (!window.pronounceGate || !window.pronounceGate.supported) return;
                const w = flashWords[flashIndex];
                if (!w) return;
                thcsFlashMicBtn.classList.add('kf-mic-listening');
                thcsFlashMicBtn.disabled = true;
                thcsFlashPronounceStatus.textContent = '🔴 Đang nghe... hãy đọc to "' + w.en + '"';
                thcsFlashPronounceStatus.className = 'kf-pronounce-status kf-pronounce-listening';
                window.pronounceGate.listen(w.en, {
                    onMatch: () => {
                        thcsFlashPronouncedSet.add(flashIndex);
                        thcsFlashAttemptCount = 0;
                        thcsUpdatePronounceUI();
                        thcsHandleFlashcardMaybeComplete();
                    },
                    onMismatch: (heard) => {
                        thcsFlashAttemptCount++;
                        if (thcsFlashAttemptCount >= KF_MAX_ATTEMPTS) {
                            thcsFlashMicBlocked = true;
                            thcsFlashPronounceStatus.textContent = '👍 Bạn đã thử nhiều lần, tạm bỏ qua yêu cầu đọc đúng để không bị kẹt — cứ bấm "Sau" để tiếp tục nhé!';
                            thcsFlashPronounceStatus.className = 'kf-pronounce-status';
                        } else {
                            thcsFlashPronounceStatus.textContent = heard
                                ? '❌ Chưa đúng (nghe được: "' + heard + '"), thử lại nhé!'
                                : '❌ Chưa đúng, thử lại nhé!';
                            thcsFlashPronounceStatus.className = 'kf-pronounce-status kf-pronounce-wrong';
                        }
                    },
                    onError: (code) => {
                        let msg = '⚠️ Có lỗi khi nhận dạng giọng nói, hãy bấm micro và thử lại.';
                        if (code === 'no-speech') msg = '🔇 Chưa nghe thấy gì — hãy bấm micro rồi đọc to, rõ hơn nhé!';
                        // [SỬA LỖI] Mất mạng / trình duyệt không hỗ trợ -> học viên không có cách
                        // nào tự khắc phục được, bỏ chặn NGAY (không bắt thử nhiều lần vô ích).
                        else if (code === 'network') { thcsFlashMicBlocked = true; }
                        else if (code === 'denied') { thcsFlashMicBlocked = true; }
                        else if (code === 'no-mic') { thcsFlashMicBlocked = true; }
                        else if (code === 'unsupported') { thcsFlashMicBlocked = true; }
                        if (thcsFlashMicBlocked) {
                            msg = 'ℹ️ Không thể chấm phát âm lúc này — đã bỏ qua yêu cầu, cứ bấm "Sau" để tiếp tục.';
                            thcsFlashPronounceStatus.textContent = msg;
                            thcsFlashPronounceStatus.className = 'kf-pronounce-status';
                            return;
                        }
                        thcsFlashAttemptCount++;
                        if (thcsFlashAttemptCount >= KF_MAX_ATTEMPTS) {
                            thcsFlashMicBlocked = true;
                            thcsFlashPronounceStatus.textContent = '👍 Bạn đã thử nhiều lần, tạm bỏ qua yêu cầu đọc đúng để không bị kẹt — cứ bấm "Sau" để tiếp tục nhé!';
                            thcsFlashPronounceStatus.className = 'kf-pronounce-status';
                            return;
                        }
                        thcsFlashPronounceStatus.textContent = msg;
                        thcsFlashPronounceStatus.className = 'kf-pronounce-status kf-pronounce-wrong';
                    },
                    onEnd: () => {
                        thcsFlashMicBtn.classList.remove('kf-mic-listening');
                        thcsFlashMicBtn.disabled = false;
                    }
                });
            });
        }

        // Có được phép sang thẻ tiếp theo không: đã đọc đúng thẻ hiện tại, HOẶC trình duyệt
        // không hỗ trợ/không có micro/bị từ chối quyền (không thể ép được nữa -> bỏ chặn).
        function thcsCanAdvanceFlashcard() {
            if (!window.pronounceGate || !window.pronounceGate.supported) return true;
            if (thcsFlashMicBlocked) return true;
            return thcsFlashPronouncedSet.has(flashIndex);
        }

        // Được gọi khi học viên đã xem qua hết toàn bộ Flashcard của Unit hiện tại ít nhất 1 lần
        async function thcsHandleFlashcardsCompleted() {
            if (!currentUnit) return;
            const already = thcsGetProgress(currentGradeNum, currentUnit.id).flashcard_done;
            if (already) return; // đã ghi nhận rồi, không cần lưu lại
            const merged = await thcsSaveProgress(currentGradeNum, currentUnit.id, { flashcard_done: true }, { countCompletion: true });
            thcsUpdateSubtabIndicators(currentUnit);
            if (merged && merged.completed) {
                thcsNotifyUnitCompleted();
                thcsNotifyRedoCompleted(merged);
            } else if (!currentUserId) {
                thcsNotifyLoginToSave();
            }
        }

        thcsFlashFlip.addEventListener('click', () => thcsFlashcard.classList.toggle('flipped'));
        thcsFlashcard.addEventListener('click', () => thcsFlashcard.classList.toggle('flipped'));
        thcsFlashPrev.addEventListener('click', () => {
            flashIndex = (flashIndex - 1 + flashWords.length) % flashWords.length;
            thcsRenderFlashcard();
        });
        thcsFlashNext.addEventListener('click', () => {
            if (!thcsCanAdvanceFlashcard()) {
                thcsFlashPronounceStatus.textContent = '🎙️ Hãy đọc đúng từ này trước khi qua thẻ tiếp theo.';
                thcsFlashPronounceStatus.className = 'kf-pronounce-status kf-pronounce-wrong';
                if (window.vocabTap && window.vocabTap.toast) window.vocabTap.toast('🎙️ Hãy đọc đúng từ hiện tại trước khi sang thẻ tiếp theo nhé!', 'info');
                return;
            }
            flashIndex = (flashIndex + 1) % flashWords.length;
            thcsRenderFlashcard();
        });

        // ---------- 2. DỊCH CÂU (Việt -> Anh) — điền từ khóa còn thiếu vào câu có sẵn ----------
        const thcsTrProg      = document.getElementById('thcs-translate-progress');
        const thcsTrVi        = document.getElementById('thcs-translate-vi');
        const thcsTrSentence  = document.getElementById('thcs-translate-sentence');
        const thcsTrCheckBtn  = document.getElementById('thcs-translate-check-btn');
        const thcsTrRestartBtn= document.getElementById('thcs-translate-restart-btn');
        const thcsTrActions   = thcsTrCheckBtn?.closest('.thcs-translate-actions');
        const thcsTrFeedback  = document.getElementById('thcs-translate-feedback');
        function thcsShowTranslateActions(visible) {
            if (thcsTrActions) thcsTrActions.style.display = visible ? '' : 'none';
        }

        let trWords = [];
        let trIndex = 0;
        let thcsTranslateBusy = false; // Chỉ mở khóa sau khi hoàn thành bước đọc câu
        let thcsSpeechWaiting = false;
        let thcsSpeechListening = false;
        let thcsSpeechToken = 0;
        let thcsSpeechRecorder = null;
        let thcsActiveSentenceSpeech = null;
        let thcsSpeechStream = null;
        let thcsSpeechTimer = null;
        let thcsSpeechVADCleanup = null;

        function thcsStopSentenceStep() {
            thcsSpeechToken++;
            thcsSpeechWaiting = false;
            if (thcsActiveSentenceSpeech) {
                try { thcsActiveSentenceSpeech.abort(); } catch (_) {}
                thcsActiveSentenceSpeech = null;
            }
            thcsSpeechListening = false;
            if (thcsSpeechTimer) clearTimeout(thcsSpeechTimer);
            thcsSpeechTimer = null;
            if (thcsSpeechVADCleanup) thcsSpeechVADCleanup();
            if (typeof phoneticsStop === 'function') phoneticsStop();
            if (thcsSpeechRecorder && thcsSpeechRecorder.state !== 'inactive') {
                try { thcsSpeechRecorder.stop(); } catch (_) {}
            }
            thcsSpeechRecorder = null;
            if (thcsSpeechStream) {
                thcsSpeechStream.getTracks().forEach(track => track.stop());
                thcsSpeechStream = null;
            }
            const panel = document.getElementById('thcs-translate-speaking');
            if (panel) panel.remove();
            thcsTrCheckBtn.disabled = false;
            thcsShowTranslateActions(true);
        }

        // Word-level edit distance: chấm toàn bộ câu, không thể vượt ngưỡng bằng cách chỉ đọc 1 từ.
        function thcsSentenceReadScore(expected, transcript) {
            const tokenize = text => String(text || '').toLowerCase().normalize('NFKD')
                .replace(/[^a-z0-9\s]/g, ' ').trim().split(/\s+/).filter(Boolean);
            const target = tokenize(expected);
            const heard = tokenize(transcript);
            if (!target.length || !heard.length) return 0;
            let prev = Array.from({ length: heard.length + 1 }, (_, i) => i);
            for (let i = 1; i <= target.length; i++) {
                const row = [i];
                for (let j = 1; j <= heard.length; j++) {
                    row[j] = Math.min(
                        prev[j] + 1,
                        row[j - 1] + 1,
                        prev[j - 1] + (target[i - 1] === heard[j - 1] ? 0 : 1)
                    );
                }
                prev = row;
            }
            return Math.max(0, Math.round((1 - prev[heard.length] / Math.max(target.length, heard.length)) * 100));
        }



        // Dịch câu: qua bài chỉ khi TẤT CẢ từ được nhận diện đúng và đúng thứ tự.
        // Chuẩn hóa các cách viết tắt tương đương, không bỏ qua từ sai/thiếu/thừa.
        function thcsSentenceGateWords(value) {
            const normalized = String(value || '').toLowerCase().normalize('NFKC')
                .replace(/[’‘]/g, "'")
                .replace(/\bcan't\b/g, 'can not')
                .replace(/\bcannot\b/g, 'can not')
                .replace(/\bwon't\b/g, 'will not')
                .replace(/n't\b/g, ' not')
                .replace(/\bi'm\b/g, 'i am')
                .replace(/\b(you|we|they)'re\b/g, '$1 are')
                .replace(/\b(he|she|it|that|there|what|who)'s\b/g, '$1 is')
                .replace(/\b(i|you|we|they)'ve\b/g, '$1 have')
                .replace(/\b(i|you|he|she|we|they|it)'ll\b/g, '$1 will')
                .replace(/[^a-z0-9]+/g, ' ').trim();
            return normalized ? normalized.split(/\s+/) : [];
        }

        function thcsSentenceIsFullyCorrect(expected, transcript, score, details, source) {
            const target = thcsSentenceGateWords(expected);
            const heard = thcsSentenceGateWords(transcript);
            if (!target.length || target.length !== heard.length) return false;
            if (!target.every((word, i) => word === heard[i])) return false;
            // Azure must report all expected words in order, with no weak/missing/extra words.
            return Number.isFinite(score) && score === 100 &&
                !!details && Number(details.total) === target.length &&
                Number(details.correct) === target.length &&
                Number(details.heard) === target.length &&
                ['missing', 'wrong', 'extra'].every(key =>
                    Array.isArray(details[key]) && details[key].length === 0);
        }

        // Voice Activity Detection: silence after speech, not a fixed-length timer.
        function thcsSentenceRecordingPolicy(wordCount) {
            const n = Math.max(1, Number(wordCount) || 1);
            return {
                silenceMs: n >= 10 ? 1900 : (n >= 5 ? 1600 : 1400),
                noSpeechMs: 7000,
                maxMs: Math.min(25000, Math.max(9000, n * 1100 + 4500))
            };
        }
        function thcsSentenceRecordingStopReason(state, now, policy) {
            if (now - state.startedAt >= policy.maxMs) return 'max-duration';
            if (!state.hasSpeech && now - state.startedAt >= policy.noSpeechMs) return 'no-speech';
            if (state.hasSpeech && now - state.lastVoiceAt >= policy.silenceMs) return 'finished';
            return null;
        }

        // Azure accepts mono PCM WAV at 16 kHz; browser recordings vary by device.
        function thcsEncodeSentenceWav(audio) {
            if (!audio || !Number.isFinite(audio.duration) || audio.duration < 0.35 || audio.duration > 25)
                throw new Error('Hãy đọc trọn câu trong tối đa 25 giây.');
            const rate = 16000, length = Math.floor(audio.duration * rate);
            const buffer = new ArrayBuffer(44 + length * 2), view = new DataView(buffer);
            const text = (at, value) => { for (let i = 0; i < value.length; i++) view.setUint8(at + i, value.charCodeAt(i)); };
            text(0, 'RIFF'); view.setUint32(4, buffer.byteLength - 8, true); text(8, 'WAVE');
            text(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
            view.setUint16(22, 1, true); view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true);
            view.setUint16(32, 2, true); view.setUint16(34, 16, true); text(36, 'data');
            view.setUint32(40, length * 2, true);
            const channels = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i));
            for (let i = 0; i < length; i++) {
                const at = i * audio.sampleRate / rate, lo = Math.floor(at), fraction = at - lo;
                let sample = 0;
                for (const channel of channels) {
                    const a = channel[Math.min(lo, channel.length - 1)] || 0;
                    const b = channel[Math.min(lo + 1, channel.length - 1)] || 0;
                    sample += a + (b - a) * fraction;
                }
                sample = Math.max(-1, Math.min(1, sample / channels.length));
                view.setInt16(44 + i * 2, Math.round(sample * (sample < 0 ? 32768 : 32767)), true);
            }
            return new Blob([buffer], { type: 'audio/wav' });
        }


        // Monthly Azure quota bypass (reset at the next UTC calendar month).
        // Temporary Azure 429 throttling is rechecked after five minutes.
        const thcsAzureQuotaStorageKey = 'ldd_sentence_azure_skip_until_v1';
        let thcsAzureQuotaSkipUntil = 0;
        let thcsAzureQuotaCheckedAt = 0;
        let thcsAzureQuotaLastKnownExhausted = false;
        function thcsAzureQuotaSkipActive() {
            let saved = 0;
            try { saved = Number(window.localStorage?.getItem(thcsAzureQuotaStorageKey) || 0); } catch (_) {}
            const until = Math.max(thcsAzureQuotaSkipUntil, Number.isFinite(saved) ? saved : 0);
            if (until > Date.now()) return true;
            thcsAzureQuotaSkipUntil = 0;
            if (thcsAzureQuotaLastKnownExhausted) {
                thcsAzureQuotaLastKnownExhausted = false;
                thcsAzureQuotaCheckedAt = 0;
            }
            return false;
        }
        function thcsMarkAzureQuotaSkipped(code, resetsAt) {
            const now = Date.now(), today = new Date(now);
            const nextMonth = Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1);
            const resetDate = Date.parse(resetsAt || '');
            const monthUntil = Number.isFinite(resetDate) && resetDate > now ? resetDate : nextMonth;
            const until = code === 'AZURE_RATE_LIMIT' ? now + 5 * 60 * 1000 : monthUntil;
            thcsAzureQuotaSkipUntil = until;
            thcsAzureQuotaCheckedAt = now;
            thcsAzureQuotaLastKnownExhausted = true;
            try { window.localStorage?.setItem(thcsAzureQuotaStorageKey, String(until)); } catch (_) {}
        }
        async function thcsAzureQuotaExhausted() {
            if (thcsAzureQuotaSkipActive()) return true;
            if (thcsAzureQuotaCheckedAt && Date.now() - thcsAzureQuotaCheckedAt < 45000)
                return thcsAzureQuotaLastKnownExhausted;
            // Shared quota check: one authenticated GET for all students, cached for 45s.
            // If the check itself fails, Azure still gets its normal chance to grade.
            try {
                const sessionResult = await sb.auth.getSession();
                const session = sessionResult.data && sessionResult.data.session;
                if (!session) return false;
                const response = await fetch(SUPABASE_URL + '/functions/v1/azure-pronounce-sentence?view=availability', {
                    method:'GET', signal:AbortSignal.timeout(6500),
                    headers:{'Authorization':'Bearer ' + session.access_token, 'apikey':SUPABASE_ANON_KEY}
                });
                if (!response.ok) return false;
                const info = await response.json().catch(() => null);
                if (!info || typeof info.quota_exhausted !== 'boolean') return false;
                thcsAzureQuotaCheckedAt = Date.now();
                thcsAzureQuotaLastKnownExhausted = info.quota_exhausted;
                if (info.quota_exhausted) thcsMarkAzureQuotaSkipped('AZURE_LOCAL_MONTHLY_LIMIT', info.resets_at);
                return info.quota_exhausted;
            } catch (_) { return false; }
        }

        // Danh sách từ Whisper đã bị báo cáo sai. Cache theo từ trong 60 giây;
        // mọi học viên vẫn dùng chung bảng whisper_word_exclusions trên Supabase.
        const thcsReportedWhisperWordCache = new Map();
        function thcsNormalizeReportedWhisperWord(word) {
            return String(word || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
        }
        async function thcsIsReportedWhisperWord(word) {
            const norm = thcsNormalizeReportedWhisperWord(word);
            if (!norm) return false;
            const cached = thcsReportedWhisperWordCache.get(norm);
            if (cached && Date.now() - cached.checkedAt < 60000) return true;
            const { data, error } = await sb.from('whisper_word_exclusions')
                .select('word_norm').eq('word_norm', norm).eq('active', true).maybeSingle();
            if (error) {
                throw Object.assign(new Error('Không tải được danh sách từ đã báo cáo. Hãy thử lại, từ này chưa bị gửi qua Whisper.'), {
                    code: 'REPORTED_WORD_LIST_UNAVAILABLE'
                });
            }
            const reported = !!data;
            if (reported) thcsReportedWhisperWordCache.set(norm, { reported: true, checkedAt: Date.now() });
            else thcsReportedWhisperWordCache.delete(norm); // không cache âm tính để nhận báo cáo mới từ học viên khác ngay lượt kế tiếp
            return reported;
        }
        function thcsMarkReportedWhisperWord(word) {
            const norm = thcsNormalizeReportedWhisperWord(word);
            if (norm) thcsReportedWhisperWordCache.set(norm, { reported: true, checkedAt: Date.now() });
        }

        async function thcsScoreSentenceAudio(blob, word, session, wordRetry = false, decodedAudio = null, onStage = () => {}, forceAzureWordRetry = false) {
            const headers = { 'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + session.access_token, 'apikey': SUPABASE_ANON_KEY };

            // Mặc định, các lượt sửa từng từ dùng Whisper. Nhưng từ nằm trong
            // danh sách báo cáo phải đi thẳng Azure, tuyệt đối không gọi Whisper nữa.
            if (wordRetry) {
                const reported = await thcsIsReportedWhisperWord(word);
                if (reported || forceAzureWordRetry) {
                    onStage('⏳ Từ này đã được báo cáo — Azure đang chấm phát âm…');
                    let upload;
                    if (decodedAudio) upload = thcsEncodeSentenceWav(decodedAudio);
                    else {
                        const AudioCtor = window.AudioContext || window.webkitAudioContext;
                        if (!AudioCtor) throw new Error('Thiết bị chưa hỗ trợ xử lý ghi âm cho Azure.');
                        const context = new AudioCtor();
                        try { upload = thcsEncodeSentenceWav(await context.decodeAudioData(await blob.arrayBuffer())); }
                        finally { await context.close().catch(() => {}); }
                    }
                    const bytes = new Uint8Array(await upload.arrayBuffer());
                    let binary = '';
                    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
                    const response = await fetch(SUPABASE_URL + '/functions/v1/azure-pronounce-sentence', {
                        method: 'POST', headers, signal: AbortSignal.timeout(30000),
                        body: JSON.stringify({ mode: 'word', word, audio: btoa(binary), mimeType: upload.type })
                    });
                    const data = await response.json().catch(() => ({}));
                    if (!response.ok || data.error || data.code) {
                        const messages = {
                            AZURE_NOT_CONFIGURED: 'Azure chưa sẵn sàng. Vui lòng thử lại sau.',
                            AZURE_LOCAL_MONTHLY_LIMIT: 'Hết hạn mức chấm phát âm Azure tháng này.',
                            AZURE_RATE_LIMIT: 'Dịch vụ Azure đang bận. Hãy đợi một chút rồi đọc lại.',
                            UNCERTAIN_SPEECH: 'Azure chưa nghe rõ từ này. Hãy đọc lại gần micro hơn.'
                        };
                        throw Object.assign(new Error(messages[data.code] || data.error || 'Azure chưa chấm được từ này. Hãy thử lại.'), {
                            code: data.code || 'AZURE_WORD_ERROR'
                        });
                    }
                    if (data.scoring !== 'azure-pronunciation-assessment-word-v1' ||
                        !data.transcript || !Number.isFinite(Number(data.score))) {
                        throw new Error('Azure chưa trả về kết quả chấm một từ hợp lệ. Hãy thử lại.');
                    }
                    const expectedWords = thcsSentenceGateWords(word);
                    const spokenTokens = String(data.transcript || '').trim().split(/\s+/).filter(Boolean);
                    data.accepted = expectedWords.length === 1 && spokenTokens.length === 1 && data.accepted === true;
                    return { data, source: 'azure' };
                }

                const originalBytes = new Uint8Array(await blob.arrayBuffer());
                let originalBinary = '';
                for (let i = 0; i < originalBytes.length; i += 8192) originalBinary += String.fromCharCode(...originalBytes.subarray(i, i + 8192));
                onStage('⏳ Whisper đang nhận diện từ…');
                const recognition = await fetch(SUPABASE_URL + '/functions/v1/cloudflare-pronounce-score', {
                    method: 'POST', headers, signal: AbortSignal.timeout(30000),
                    body: JSON.stringify({ mode: 'word', retry_word: true, word, audio: btoa(originalBinary), mimeType: blob.type })
                });
                const recognized = await recognition.json().catch(() => ({}));
                if (!recognition.ok || recognized.scoring !== 'asr-word-match-v5' ||
                    !recognized.transcript || !Number.isFinite(Number(recognized.score)))
                    throw new Error(recognized.error || 'Whisper chưa nhận diện được từ. Hãy đọc lại.');
                const expectedWords = thcsSentenceGateWords(word);
                const spokenTokens = String(recognized.transcript || '').trim().split(/\s+/).filter(Boolean);
                recognized.accepted = expectedWords.length === 1 && spokenTokens.length === 1 &&
                    recognized.accepted === true;
                return { data: recognized, source: 'whisper' };
            }

            // Full sentence: send straight to Azure, without a Whisper preflight.
            const azureUrl = SUPABASE_URL + '/functions/v1/azure-pronounce-sentence';
            // Azure is activated: the scoring response itself reports configuration/errors.
            // Reuse the audio decoded for local silence validation instead of decoding twice.
            onStage('⏳ Azure đang chấm phát âm chi tiết…');
            let upload;
            if (decodedAudio) upload = thcsEncodeSentenceWav(decodedAudio);
            else {
                const AudioCtor = window.AudioContext || window.webkitAudioContext;
                if (!AudioCtor) throw new Error('Thiết bị chưa hỗ trợ xử lý ghi âm.');
                const context = new AudioCtor();
                try { upload = thcsEncodeSentenceWav(await context.decodeAudioData(await blob.arrayBuffer())); }
                finally { await context.close().catch(() => {}); }
            }
            const bytes = new Uint8Array(await upload.arrayBuffer());
            let binary = '';
            for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
            const response = await fetch(azureUrl, {
                method: 'POST', headers, signal: AbortSignal.timeout(30000),
                body: JSON.stringify({ mode: 'sentence', word, audio: btoa(binary), mimeType: upload.type })
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok || data.error || data.code) {
                const messages = {
                    AZURE_NOT_CONFIGURED: 'Azure chưa sẵn sàng. Vui lòng thử lại sau.',
                    AZURE_LOCAL_MONTHLY_LIMIT: 'Hết hạn mức chấm phát âm Azure tháng này.',
                    AZURE_RATE_LIMIT: 'Dịch vụ đang bận. Hãy đợi một chút rồi đọc lại.',
                    UNCERTAIN_SPEECH: 'Chưa nghe rõ cả câu. Hãy đọc lại gần micro hơn.'
                };
                const err = new Error(messages[data.code] || data.error || 'Chưa chấm được phát âm. Hãy thử lại.');
                err.code = data.code || 'AZURE_ERROR';
                throw err;
            }
            const scoring = 'azure-pronunciation-assessment-v1';
            if (!data.transcript || data.scoring !== scoring || !Number.isFinite(Number(data.score)))
                throw new Error('Dịch vụ chưa trả kết quả chấm hợp lệ. Hãy thử lại.');
            if (data.accepted !== true) data.score = Math.min(99, Number(data.score));
            return { data, source: 'azure' };
        }

        function thcsSentenceRepairWords(reference, assessment) {
            const details = assessment.word_feedback || {};
            const grades = Array.isArray(assessment.word_scores) ? assessment.word_scores : [];
            const problems = [...(details.missing || []), ...(details.wrong || []),
                ...grades.filter(w => w.score < 80 || (w.error_type && w.error_type !== 'None')).map(w => w.word)];
            // When only the overall score failed, practise the lowest-scoring word.
            if (!problems.length && grades.length) problems.push([...grades].sort((a,b) => a.score-b.score)[0].word);
            const targets = reference.match(/[A-Za-z0-9]+(?:['’][A-Za-z]+)*/g) || [];
            return [...new Set(targets.filter(word => problems.some(problem =>
                thcsSentenceGateWords(word).some(w => thcsSentenceGateWords(problem).includes(w)))))];
        }


        // Pronunciation is optional while the Azure allowance is exhausted.
        function thcsSkipSentenceSpeakingForQuota() {
            const token = thcsSpeechToken;
            thcsSpeechWaiting = false;
            thcsSpeechListening = false;
            const panel = document.getElementById('thcs-translate-speaking');
            if (panel) panel.remove();
            thcsTrCheckBtn.disabled = true;
            thcsShowTranslateActions(false);
            thcsTrFeedback.className = 'thcs-translate-feedback is-correct';
            thcsTrFeedback.textContent =
                '✅ Điền đúng! Azure tạm hết hạn mức, bỏ qua chấm phát âm và chuyển câu tiếp theo.';
            if (thcsSpeechTimer) clearTimeout(thcsSpeechTimer);
            thcsSpeechTimer = setTimeout(() => {
                if (token !== thcsSpeechToken) return;
                thcsTranslateBusy = false;
                thcsAdvanceTranslate();
            }, 900);
        }
        function thcsBeginSentenceOrSkipForQuota(fullAnswer) {
            const token = thcsSpeechToken;
            const index = trIndex;
            if (thcsAzureQuotaSkipActive()) {
                thcsSkipSentenceSpeakingForQuota();
                return;
            }
            thcsAzureQuotaExhausted().then(exhausted => {
                if (token !== thcsSpeechToken || index !== trIndex || !thcsTranslateBusy) return;
                if (exhausted) thcsSkipSentenceSpeakingForQuota();
                else thcsStartSentenceSpeaking(fullAnswer);
            }).catch(() => {
                if (token === thcsSpeechToken && index === trIndex && thcsTranslateBusy)
                    thcsStartSentenceSpeaking(fullAnswer);
            });
        }

        function thcsStartSentenceSpeaking(fullAnswer) {
            thcsSpeechWaiting = true;
            const token = ++thcsSpeechToken;
            thcsTrCheckBtn.disabled = true;
            thcsShowTranslateActions(false);
            thcsSaveLocation('unit', 'translate');
            const input = document.getElementById('thcs-translate-blank-input');
            if (input) input.style.display = 'none';
            thcsTrSentence.innerHTML = (window.vocabTap && window.vocabTap.wrap)
                ? window.vocabTap.wrap(fullAnswer) : thcsEscHtml(fullAnswer);
            thcsTrFeedback.className = 'thcs-translate-feedback is-correct';
            thcsTrFeedback.textContent = '✅ Điền đúng! Hãy nghe câu mẫu, sau đó đọc lại cả câu để qua bài.';

            const panel = document.createElement('div');
            panel.id = 'thcs-translate-speaking';
            panel.className = 'thcs-translate-speaking';
            panel.innerHTML = '<div class="thcs-translate-speaking-title">Bước 2/2 · Nghe và đọc cả câu</div>' +
                '<div class="thcs-translate-speaking-actions">' +
                '<button type="button" class="kid-btn" id="thcs-translate-replay">🔊 Nghe lại</button>' +
                '<button type="button" class="kid-btn kid-btn-primary" id="thcs-translate-mic" disabled>🎤 Đọc cả câu</button></div>' +
                '<p id="thcs-translate-speech-status" class="thcs-translate-speech-status" role="status" aria-live="polite"></p>';
            thcsTrSentence.insertAdjacentElement('afterend', panel);
            const replay = panel.querySelector('#thcs-translate-replay');
            const mic = panel.querySelector('#thcs-translate-mic');
            const status = panel.querySelector('#thcs-translate-speech-status');
            const reportButton = document.createElement('button');
            reportButton.type = 'button';
            reportButton.className = 'thcs-translate-report-word-btn';
            reportButton.textContent = '⚠️ Báo cáo chấm sai · chuyển từ sang Azure';
            reportButton.hidden = true;
            panel.appendChild(reportButton);

            let heardReady = false;
            let retryWords = [], correctedWords = [], repairing = false;
            const failedWordRetryAttempts = new Map();
            const azureRoutedRetryWords = new Set();
            const retryWordKey = word => thcsSentenceGateWords(word)[0] || thcsNormalize(word);
            const targetText = () => repairing && retryWords.length ? retryWords[0] : fullAnswer;
            const retryLabel = () => repairing ? '🎤 Đọc lại: ' + targetText() : '🎤 Đọc lại cả câu';
            function showRepair(whisperHeard = '') {
                mic.disabled = false; replay.disabled = false; heardReady = true;
                mic.textContent = retryLabel();
                replay.textContent = '🔊 Nghe từ: ' + targetText();
                const key = retryWordKey(targetText());
                const failedAttempts = failedWordRetryAttempts.get(key) || 0;
                const isAzureRouted = azureRoutedRetryWords.has(key);
                reportButton.hidden = !repairing || failedAttempts < 2 || isAzureRouted;
                reportButton.disabled = false;
                reportButton.textContent = '⚠️ Báo cáo "' + targetText() + '" · chuyển sang Azure';
                const heardNote = whisperHeard
                    ? ' Whisper nhận diện: “' + String(whisperHeard).slice(0, 90) + '”.'
                    : '';
                const routeNote = isAzureRouted ? ' Từ này đang được Azure chấm thay Whisper.' : '';
                setStatus('🔁 Chỉ đọc từ “' + targetText() + '”. Còn cần sửa: ' + retryWords.join(', ') +
                    (correctedWords.length ? '. Đã sửa đúng: ' + correctedWords.join(', ') : '') +
                    '.' + heardNote + routeNote, 'retry');
            }
            function completeReading() {
                mic.disabled = true; replay.disabled = true;
                reportButton.hidden = true;
                thcsPlayCorrectSound();
                setStatus('✅ Đã đọc đạt tất cả các từ — chuyển câu tiếp theo…', 'pass');
                thcsSpeechTimer = setTimeout(() => {
                    if (token !== thcsSpeechToken) return;
                    thcsTranslateBusy = false; thcsAdvanceTranslate();
                }, 1000);
            }

            function setStatus(message, type) {
                status.textContent = message;
                status.className = 'thcs-translate-speech-status' + (type ? ' is-' + type : '');
            }
            reportButton.addEventListener('click', async () => {
                const word = targetText();
                const key = retryWordKey(word);
                if (!repairing || token !== thcsSpeechToken || (failedWordRetryAttempts.get(key) || 0) < 2 ||
                    azureRoutedRetryWords.has(key)) return;
                reportButton.disabled = true;
                try {
                    const { error } = await sb.rpc('report_whisper_word', { p_word: word });
                    if (error) throw error;
                    // Cập nhật cache trong phiên hiện tại; các phiên khác đọc cùng danh sách từ Supabase.
                    // Lượt sửa kế tiếp sẽ gọi Azure trực tiếp, không đi qua Whisper.
                    azureRoutedRetryWords.add(key);
                    thcsMarkReportedWhisperWord(word);
                    reportButton.hidden = true;
                    mic.disabled = false;
                    replay.disabled = false;
                    heardReady = true;
                    mic.textContent = retryLabel();
                    replay.textContent = '🔊 Nghe từ: ' + word;
                    setStatus('☁️ Đã báo cáo "' + word + '" và chuyển sang Azure. Nhấn "Đọc lại" để Azure chấm từ này.', 'retry');
                } catch (error) {
                    reportButton.disabled = false;
                    setStatus('⚠️ Chưa chuyển được "' + word + '" sang Azure: ' +
                        (error && error.message || 'Lỗi kết nối. Hãy thử lại.'), 'warning');
                }
            });
            function playSample() {
                if (token !== thcsSpeechToken || thcsSpeechListening) return;
                heardReady = false;
                mic.disabled = true;
                replay.disabled = true;
                setStatus(repairing ? '🔊 Đang nghe từ: ' + targetText() : '🔊 Đang nghe câu tiếng Anh mẫu…');
                let finished = false;
                const finish = () => {
                    if (finished || token !== thcsSpeechToken) return;
                    finished = true;
                    heardReady = true;
                    mic.disabled = false;
                    replay.disabled = false;
                    if (repairing) showRepair();
                    else setStatus('🎤 Đến lượt em: nhấn micro và đọc cả câu.');
                };
                if (!('speechSynthesis' in window)) {
                    replay.disabled = true;
                    finish();
                    setStatus('⚠️ Thiết bị không phát được giọng mẫu. Hãy dùng trình duyệt hỗ trợ âm thanh.', 'warning');
                    return;
                }
                phoneticsSpeak(targetText(), 0.9, finish);
                // Một vài thiết bị không gọi onend; tránh khóa micro vĩnh viễn.
                setTimeout(finish, Math.max(4500, Math.min(17000, fullAnswer.split(/\s+/).length * 800 + 2600)));
            }

            function finishTranscript(transcript, serverScore, wordFeedback, source, assessment) {
                if (token !== thcsSpeechToken || !thcsSpeechWaiting) return;
                thcsSpeechListening = false;
                mic.disabled = false;
                mic.textContent = retryLabel();
                replay.disabled = false;
                if (repairing) {
                    const key = retryWordKey(targetText());
                    if (source === 'azure') azureRoutedRetryWords.add(key);
                    if ((source === 'whisper' || source === 'azure') && assessment?.accepted === true) {
                        correctedWords.push(retryWords.shift());
                        if (!retryWords.length) { completeReading(); return; }
                    } else if (source === 'whisper') {
                        failedWordRetryAttempts.set(key, (failedWordRetryAttempts.get(key) || 0) + 1);
                    }
                    showRepair(source === 'whisper' && assessment?.accepted !== true ? transcript : '');
                    return;
                }
                // Azure grades full sentences directly; Whisper checks only failed words.
                const numericScore = Number(serverScore);
                const score = serverScore != null && Number.isFinite(numericScore)
                    ? Math.min(100, Math.max(0, Math.round(numericScore)))
                    : thcsSentenceReadScore(fullAnswer, transcript);
                const label = source === 'azure' ? 'Azure Speech' : (source === 'browser' ? 'Nhận diện dự phòng' : 'Whisper');
                const details = wordFeedback && typeof wordFeedback === 'object' ? wordFeedback : null;
                const detailParts = [];
                if (details) {
                    if (Array.isArray(details.missing) && details.missing.length) detailParts.push('thiếu: ' + details.missing.slice(0, 5).join(', '));
                    if (Array.isArray(details.wrong) && details.wrong.length) detailParts.push('chưa đúng: ' + details.wrong.slice(0, 5).join(', '));
                    if (Array.isArray(details.extra) && details.extra.length) detailParts.push('thừa: ' + details.extra.slice(0, 5).join(', '));
                }
                const fullyCorrect = thcsSentenceIsFullyCorrect(fullAnswer, transcript, score, details, source);
                // Với cách viết tắt hợp lệ, browser có thể nhận đúng mọi từ dù điểm
                // so chuỗi thô thấp hơn; hiển thị 100% tương ứng với luật qua câu.
                const displayedScore = fullyCorrect ? 100 : score;
                if (fullyCorrect) {
                    completeReading();
                } else {
                    retryWords = thcsSentenceRepairWords(fullAnswer, assessment || { word_feedback: details });
                    if (retryWords.length) {
                        repairing = true;
                        showRepair();
                        return;
                    }
                    setStatus('🔁 ' + label + ': ' + score + '% — cần đúng 100% từng từ mới được qua. ' +
                        (detailParts.length ? detailParts.join('; ') + '. ' : '') +
                        'Hãy nghe lại và đọc đủ cả câu.', 'retry');
                }
            }


            // Check clear silence / short clips locally before calling Azure or Whisper.
            // If local decoding is unavailable, let the server validate the submitted audio.
            async function validateSentenceAudio(blob) {
                if (blob.size < 1200) throw new Error('Không ghi nhận được giọng nói. Hãy đọc lại.');
                const AudioCtor = window.AudioContext || window.webkitAudioContext;
                if (!AudioCtor) return;
                let context;
                try { context = new AudioCtor(); } catch (_) { return; }
                try {
                    let audio;
                    try { audio = await context.decodeAudioData((await blob.arrayBuffer()).slice(0)); }
                    catch (_) { return; }
                    if (!audio || audio.duration < Math.max(repairing ? 0.2 : 0.45, Math.min(2, targetText().split(/\s+/).length * 0.12))) {
                        throw new Error('Ghi âm quá ngắn so với cả câu. Hãy đọc trọn câu.');
                    }
                    const channel = audio.getChannelData(0);
                    let peak = 0, loudFrames = 0, rmsPeak = 0;
                    const size = Math.max(80, Math.round(audio.sampleRate * 0.02));
                    for (let i = 0; i < channel.length; i += size) {
                        let sum = 0, count = 0;
                        for (let j = i; j < Math.min(i + size, channel.length); j += 2) {
                            const v = Math.abs(channel[j]); peak = Math.max(peak, v);
                            sum += v * v; count++;
                        }
                        const rms = Math.sqrt(sum / Math.max(1, count));
                        rmsPeak = Math.max(rmsPeak, rms);
                        if (rms > 0.007) loudFrames++;
                    }
                    if (peak < 0.02 || rmsPeak < 0.0045 || loudFrames * 0.02 < 0.16) {
                        throw new Error('Chưa nghe rõ tiếng nói. Hãy đến gần micro và đọc lại.');
                    }
                    return audio;
                } finally {
                    try { await context.close(); } catch (_) {}
                }
            }

            async function listenPronunciationRecording() {
                // Record once; Azure grades sentences, Whisper recognizes word retries.
                let stream;
                try {
                    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
                        throw new Error('Trình duyệt chưa hỗ trợ ghi âm để chấm phát âm. Hãy dùng Chrome, Edge hoặc Safari phiên bản mới.');
                    }
                    stream = await navigator.mediaDevices.getUserMedia({
                        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
                    });
                    if (token !== thcsSpeechToken) { stream.getTracks().forEach(t => t.stop()); return; }
                    thcsSpeechStream = stream;
                    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
                        .find(type => MediaRecorder.isTypeSupported(type)) || '';
                    const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
                    thcsSpeechRecorder = recorder;
                    const wordCount = Math.max(1, targetText().trim().split(/\s+/).filter(Boolean).length);
                    const policy = thcsSentenceRecordingPolicy(wordCount);
                    const voiceState = { startedAt: Date.now(), hasSpeech: false, lastVoiceAt: 0 };
                    let context = null, source = null, analyser = null, silentGain = null, vadInterval = null;
                    let consecutiveVoicedFrames = 0, baseline = 0.004, stopping = false, stopReason = '';
                    const chunks = [];

                    function cleanupVAD() {
                        if (vadInterval) clearInterval(vadInterval);
                        vadInterval = null;
                        for (const node of [source, analyser, silentGain]) {
                            if (node) { try { node.disconnect(); } catch (_) {} }
                        }
                        source = analyser = silentGain = null;
                        if (context) { try { context.close(); } catch (_) {} context = null; }
                        if (thcsSpeechVADCleanup === cleanupVAD) thcsSpeechVADCleanup = null;
                    }
                    thcsSpeechVADCleanup = cleanupVAD;

                    function stopRecordingAutomatically(reason) {
                        if (stopping || recorder.state === 'inactive') return;
                        stopping = true;
                        stopReason = reason;
                        cleanupVAD();
                        if (thcsSpeechTimer) clearTimeout(thcsSpeechTimer);
                        thcsSpeechTimer = null;
                        mic.disabled = true;
                        mic.textContent = '⏳ Đang xử lý…';
                        setStatus(reason === 'no-speech'
                            ? '⚠️ Chưa nghe thấy giọng đọc. Đang kết thúc lượt ghi…'
                            : '✅ Đã nhận khoảng lặng cuối câu, đang chấm phát âm…');
                        try { recorder.stop(); } catch (_) {}
                    }

                    function startAutomaticSilenceDetection() {
                        const AC = window.AudioContext || window.webkitAudioContext;
                        if (!AC) return; // Fall back to maximum-duration auto stop.
                        try {
                            context = new AC();
                            analyser = context.createAnalyser();
                            analyser.fftSize = 2048;
                            source = context.createMediaStreamSource(stream);
                            silentGain = context.createGain();
                            silentGain.gain.value = 0; // Keep graph running without playing mic audio.
                            source.connect(analyser);
                            analyser.connect(silentGain);
                            silentGain.connect(context.destination);
                            if (context.state === 'suspended') context.resume().catch(() => {});
                            const data = new Uint8Array(analyser.fftSize);
                            vadInterval = setInterval(() => {
                                if (token !== thcsSpeechToken || recorder.state !== 'recording') {
                                    cleanupVAD();
                                    return;
                                }
                                if (!context || context.state !== 'running') return;
                                analyser.getByteTimeDomainData(data);
                                let squares = 0;
                                for (let i = 0; i < data.length; i++) {
                                    const x = (data[i] - 128) / 128;
                                    squares += x * x;
                                }
                                const rms = Math.sqrt(squares / data.length);
                                const now = Date.now();
                                const threshold = Math.max(0.013, baseline * 2.5);
                                if (rms > threshold) {
                                    consecutiveVoicedFrames++;
                                    if (consecutiveVoicedFrames >= 2) {
                                        voiceState.hasSpeech = true;
                                        voiceState.lastVoiceAt = now;
                                    }
                                } else {
                                    consecutiveVoicedFrames = 0;
                                    if (!voiceState.hasSpeech && rms < 0.018) {
                                        baseline = baseline * 0.95 + rms * 0.05;
                                    }
                                }
                                const reason = thcsSentenceRecordingStopReason(voiceState, now, policy);
                                if (reason) stopRecordingAutomatically(reason);
                            }, 80);
                        } catch (error) {
                            cleanupVAD();
                            console.warn('[Dịch câu] Phát hiện khoảng lặng không khả dụng:', error);
                        }
                    }

                    recorder.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
                    recorder.onstop = async () => {
                        cleanupVAD();
                        if (thcsSpeechTimer) clearTimeout(thcsSpeechTimer);
                        thcsSpeechTimer = null;
                        stream.getTracks().forEach(t => t.stop());
                        if (thcsSpeechStream === stream) thcsSpeechStream = null;
                        if (thcsSpeechRecorder === recorder) thcsSpeechRecorder = null;
                        if (token !== thcsSpeechToken) return;
                        if (stopReason === 'no-speech') {
                            thcsSpeechListening = false;
                            mic.disabled = false;
                            replay.disabled = false;
                            mic.textContent = retryLabel();
                            setStatus('⚠️ Chưa nghe thấy giọng đọc. Hãy nói gần micro và thử lại.', 'warning');
                            return;
                        }
                        try {
                            setStatus(repairing ? '⏳ Đang chấm từ: ' + targetText() : '⏳ Đang chấm phần đọc cả câu…');
                            const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
                            const [decodedAudio, sessionResult] = await Promise.all([validateSentenceAudio(blob), sb.auth.getSession()]);
                            const session = sessionResult.data && sessionResult.data.session;
                            if (!session) throw new Error('Vui lòng đăng nhập lại để chấm phát âm.');
                            const forceAzureWordRetry = repairing &&
                                (failedWordRetryAttempts.get(retryWordKey(targetText())) || 0) >= 2;
                            const { data, source } = await thcsScoreSentenceAudio(
                                blob, targetText(), session, repairing, decodedAudio,
                                message => { if (token === thcsSpeechToken) setStatus(message); },
                                forceAzureWordRetry
                            );
                            if (token !== thcsSpeechToken) return;
                            finishTranscript(data.transcript, data.score, data.word_feedback, source, data);
                        } catch (error) {
                            if (token !== thcsSpeechToken) return;
                            // A genuine quota limit skips pronunciation; unrelated failures do not.
                            if (!repairing && ['AZURE_LOCAL_MONTHLY_LIMIT', 'AZURE_RATE_LIMIT', 'AZURE_QUOTA_EXHAUSTED'].includes(error?.code)) {
                                thcsMarkAzureQuotaSkipped(error.code);
                                thcsSkipSentenceSpeakingForQuota();
                                return;
                            }
                            thcsSpeechListening = false;
                            mic.disabled = false;
                            replay.disabled = false;
                            mic.textContent = retryLabel();
                            setStatus('⚠️ ' + (error.message || 'Chưa chấm được giọng nói. Hãy thử lại.'), 'warning');
                        }
                    };
                    recorder.start();
                    startAutomaticSilenceDetection();
                    mic.disabled = true;
                    mic.textContent = '🔴 Đang nghe…';
                    setStatus('🔴 ' + (repairing ? 'Chỉ đọc từ “' + targetText() + '”.' : 'Hãy đọc cả câu.') + ' Micro tự dừng khi em đọc xong.');
                    thcsSpeechTimer = setTimeout(
                        () => stopRecordingAutomatically('max-duration'), policy.maxMs
                    );
                } catch (error) {
                    if (stream) stream.getTracks().forEach(t => t.stop());
                    if (token !== thcsSpeechToken) return;
                    thcsSpeechListening = false;
                    mic.disabled = false;
                    replay.disabled = false;
                    setStatus('⚠️ ' + (error.message || 'Không thể dùng micro.'), 'warning');
                }
            }

            replay.addEventListener('click', playSample);
            mic.addEventListener('click', () => {
                if (token !== thcsSpeechToken || !heardReady) return;
                // Không cần bấm dừng: VAD tự kết thúc ghi âm khi học viên đọc xong.
                if (thcsSpeechListening) return;
                if (thcsAzureQuotaSkipActive()) {
                    thcsSkipSentenceSpeakingForQuota();
                    return;
                }
                thcsSpeechListening = true;
                mic.disabled = true;
                replay.disabled = true;
                setStatus(repairing ? '🎤 Hãy đọc từ: ' + targetText() : '🎤 Đang lắng nghe — hãy đọc trọn câu tiếng Anh.');
                listenPronunciationRecording();
            });
            // Chỉ bắt đầu phát sau khi điền đúng, không chuyển câu tự động.
            playSample();
        }

        function thcsInitTranslate(unit) {
            trIndex = 0;
            trWords = unit.words;
            thcsTranslateBusy = false;
            thcsRenderTranslate();
        }

        // Nếu học viên đang làm dở phần Dịch câu (đã qua khỏi câu đầu tiên nhưng chưa làm
        // xong hết) mà chuyển sang subtab khác (Flashcard/Câu chuyện/Trò chơi), chuyển Unit
        // khác, hoặc chuyển sang tab chính khác của trang — coi như bỏ dở giữa chừng, phải
        // làm lại từ câu đầu tiên (giống hệt như khi trả lời sai 1 câu), kèm thông báo cho
        // học viên biết vì sao tiến độ bị đặt lại.
        function thcsResetTranslateIfMidProgress(reason) {
            if ((trIndex <= 0 && !thcsSpeechWaiting) || !trWords.length) return;
            // Hộp xin quyền micro có thể làm cửa sổ mất focus; không coi đó là rời bài.
            if (reason === 'window-blur' && thcsSpeechListening && !document.hidden) return;
            thcsStopSentenceStep();
            trIndex = 0;
            thcsTranslateBusy = false;
            thcsRenderTranslate();
            if (window.vocabTap && window.vocabTap.toast) {
                window.vocabTap.toast('↩️ Bạn đã rời khỏi phần Dịch câu giữa chừng nên phải làm lại từ câu đầu tiên.', 'info');
            }
        }
        // [SỬA LỖI] Hàm này được khai báo private bên trong IIFE của module THCS/THPT, nên các
        // đoạn code nằm NGOÀI IIFE này (vd: listener bắt "đổi tab trình duyệt"/"đổi cửa sổ" đặt
        // ở phần đầu file, xem gần dòng document.addEventListener('visibilitychange'...) và
        // window.addEventListener('blur'...)) không thể nhìn thấy/gọi được hàm — dù có kiểm tra
        // "typeof thcsResetTranslateIfMidProgress === 'function'" thì vẫn luôn ra false một
        // cách âm thầm (không báo lỗi gì), nên tính năng reset khi mở tab/cửa sổ khác bị vô
        // hiệu hoàn toàn dù code trông như đã viết đúng. Gắn ra window để dùng chung được.
        window.thcsResetTranslateIfMidProgress = thcsResetTranslateIfMidProgress;

        function thcsNormalize(s) {
            return String(s || '')
                .toLowerCase()
                .replace(/['".,!?;:]/g, '')
                .replace(/\s+/g, ' ')
                .trim();
        }

        function thcsEscapeRegex(s) {
            return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        }

        // Tìm vị trí của "từ khóa" (trKey) trong câu đầy đủ (trAnswer) để tạo chỗ trống.
        // 1) Thử khớp chính xác (không phân biệt hoa/thường), phải đúng ranh giới từ.
        // 2) Nếu không có, thử khớp linh hoạt: cho phép số ít/số nhiều, thì của động từ
        //    (vd: từ khóa "outdoor activity" vẫn khớp với "outdoor activities" trong câu).
        // Trả về {start, end} theo chỉ số ký tự trong câu gốc, hoặc null nếu không tìm thấy.
        function thcsFindKeySpan(answer, key) {
            const ans = String(answer || '');
            const k = String(key || '').trim();
            if (!k) return null;
            const lowerAns = ans.toLowerCase();
            const lowerKey = k.toLowerCase();

            const idx = lowerAns.indexOf(lowerKey);
            if (idx !== -1) {
                const end = idx + lowerKey.length;
                const beforeOk = idx === 0 || !/[a-zA-Z]/.test(lowerAns[idx - 1]);
                const afterOk = end === lowerAns.length || !/[a-zA-Z]/.test(lowerAns[end]);
                if (beforeOk && afterOk) return { start: idx, end };
            }

            const words = lowerKey.split(/\s+/).filter(Boolean);
            const wordPatterns = words.map(w => {
                if (w.length > 2 && /[^aeiou]y$/.test(w)) {
                    return thcsEscapeRegex(w.slice(0, -1)) + '(?:y|ies)';
                }
                return thcsEscapeRegex(w) + '(?:e?s|ing|ed|d)?';
            });
            try {
                const re = new RegExp('\\b' + wordPatterns.join('\\s+') + '\\b', 'i');
                const m = ans.match(re);
                if (m) return { start: m.index, end: m.index + m[0].length };
            } catch (e) { /* bỏ qua nếu regex lỗi */ }

            return null;
        }

        function thcsRenderTranslate() {
            thcsStopSentenceStep();
            thcsTranslateBusy = false;
            const w = trWords[trIndex];
            if (!w) return;
            thcsTrProg.textContent = `Câu ${trIndex + 1} / ${trWords.length}`;
            thcsTrVi.textContent = w.trVi || w.vi;
            thcsTrFeedback.className = 'thcs-translate-feedback';
            thcsTrFeedback.innerHTML = '';

            const fullAnswer = w.trAnswer || w.ex || '';
            const span = thcsFindKeySpan(fullAnswer, w.trKey || w.en);
            const wrapFn = (window.vocabTap && window.vocabTap.wrap) ? window.vocabTap.wrap : (s => thcsEscHtml(s));
            const sourceLabel = (currentGradeNum && currentUnit) ? `Lớp ${currentGradeNum} - Unit ${currentUnit.number}: ${currentUnit.titleVi}` : '';

            if (span) {
                const before = fullAnswer.slice(0, span.start);
                const answerPart = fullAnswer.slice(span.start, span.end);
                const after = fullAnswer.slice(span.end);
                const widthCh = Math.max(answerPart.length + 2, 4);
                thcsTrSentence.innerHTML = wrapFn(before) +
                    `<input type="text" id="thcs-translate-blank-input" class="thcs-translate-blank-input" style="width:${widthCh}ch" autocomplete="off" autocapitalize="off" spellcheck="false">` +
                    wrapFn(after);
                thcsTrSentence.dataset.expectedAnswer = answerPart;
            } else {
                // Dữ liệu thiếu từ khóa khớp với câu — hiện cả câu (không tạo được chỗ trống)
                thcsTrSentence.innerHTML = wrapFn(fullAnswer);
                thcsTrSentence.dataset.expectedAnswer = '';
            }
            thcsTrSentence.dataset.vocabContext = fullAnswer;
            thcsTrSentence.dataset.vocabSource = sourceLabel;
            if (thcsSubtabs.querySelector('.kid-subtab-btn.active')?.dataset.sub === 'translate')
                thcsSaveLocation('unit', 'translate');

            const blankInput = document.getElementById('thcs-translate-blank-input');
            if (blankInput) {
                blankInput.addEventListener('input', () => thcsSaveLocation('unit', 'translate'));
                blankInput.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') { e.preventDefault(); thcsCheckAnswer(); }
                });
                blankInput.focus();
            }
        }

        function thcsCheckAnswer() {
            if (thcsTranslateBusy) return;
            const expected = thcsTrSentence.dataset.expectedAnswer || '';

            if (!expected) {
                // Không tạo được chỗ trống cho câu này (thiếu dữ liệu trKey khớp) — bỏ qua, sang câu tiếp
                thcsAdvanceTranslate();
                return;
            }

            const blankInput = document.getElementById('thcs-translate-blank-input');
            if (!blankInput) return;
            const userAns = thcsNormalize(blankInput.value);
            if (!userAns) { blankInput.focus(); return; }
            const correctAns = thcsNormalize(expected);

            thcsTranslateBusy = true;
            blankInput.disabled = true;

            if (userAns === correctAns) {
                thcsPlayCorrectSound();
                thcsShowTranslateActions(false);
                thcsBeginSentenceOrSkipForQuota(trWords[trIndex].trAnswer || trWords[trIndex].ex || '');
            } else {
                thcsPlayWrongSound();
                blankInput.classList.add('is-wrong');
                thcsTrFeedback.className = 'thcs-translate-feedback is-wrong';
                thcsTrFeedback.innerHTML = `❌ Chưa đúng chỗ trống này. Đáp án đúng: <span class="tf-answer"><b>${thcsEscHtml(expected)}</b></span><br>Bạn sẽ làm lại từ câu đầu tiên nhé!`;
                setTimeout(() => {
                    thcsTranslateBusy = false;
                    trIndex = 0;
                    thcsRenderTranslate();
                }, 2000);
            }
        }

        // Chuyển sang câu tiếp theo; nếu vừa xong câu cuối cùng thì coi như đã hoàn thành
        // đúng hết tất cả các câu dịch theo thứ tự -> ghi nhận tiến độ + kiểm tra hoàn thành Unit.
        function thcsAdvanceTranslate() {
            if (trIndex >= trWords.length - 1) {
                thcsHandleTranslateCompleted();
                trIndex = 0; // cho phép luyện lại thoải mái, không ảnh hưởng tiến độ đã lưu
                thcsRenderTranslate();
                return;
            }
            trIndex += 1;
            thcsRenderTranslate();
        }

        async function thcsHandleTranslateCompleted() {
            if (!currentUnit) return;
            const merged = await thcsSaveProgress(currentGradeNum, currentUnit.id, { translate_done: true }, { countCompletion: true });
            thcsUpdateSubtabIndicators(currentUnit);
            if (merged && merged.completed) {
                thcsNotifyUnitCompleted();
                thcsNotifyRedoCompleted(merged);
            } else if (!currentUserId) {
                thcsNotifyLoginToSave();
            }
        }

        thcsTrCheckBtn.addEventListener('click', thcsCheckAnswer);
        thcsTrRestartBtn.addEventListener('click', () => {
            if (thcsTranslateBusy) return;
            thcsStopSentenceStep();
            trIndex = 0;
            thcsRenderTranslate();
        });

        // ---------- 3. CÂU CHUYỆN: tối đa 4 khung ảnh 16:9 + câu điền từ khóa ----------
        // Nội dung (ảnh + đoạn văn có từ khóa in đậm) do tài khoản lddbaiu@gmail.com
        // biên soạn và lưu chung trên Supabase (bảng "thcs_story_frames") — mọi học viên
        // đều thấy cùng 1 nội dung. Tiến độ MỞ từng khung ảnh thì lưu RIÊNG cho từng học
        // viên (bảng "thcs_story_frame_progress"). Xem file "thcs_story_frames_setup.sql".
        const thcsStoryFramesEl       = document.getElementById('thcs-story-frames');
        const thcsStoryEditorEl       = document.getElementById('thcs-story-editor');
        const thcsStoryEditorFramesEl = document.getElementById('thcs-story-editor-frames');
        const thcsStoryEditorSaveAllBtn    = document.getElementById('thcs-story-editor-save-all-btn');
        const thcsStoryEditorSaveAllStatus = document.getElementById('thcs-story-editor-save-all-status');

        // Unit đang mở + dữ liệu khung truyện đã tải (dùng bởi nút "Lưu tất cả khung truyện" gộp chung)
        let thcsStoryEditorUnit       = null;
        let thcsStoryEditorFramesData = [];

        // ----- CRUD nội dung khung truyện (chỉ giảng viên được ghi, chặn cả UI lẫn RLS) -----
        async function loadStoryFrames(gradeNum, unitId) {
            try {
                const { data, error } = await sb
                    .from('thcs_story_frames')
                    .select('*')
                    .eq('grade', gradeNum)
                    .eq('unit_id', unitId)
                    .order('frame_index', { ascending: true });
                if (error) throw error;
                if (data && data.length) return data;
            } catch (err) {
                console.error('Lỗi khi tải khung truyện:', err.message);
            }
            // [MỚI] Supabase chưa có khung truyện nào cho unit này (hoặc bị lỗi mạng) -> dùng bản
            // nháp có sẵn trong file dữ liệu (thuộc tính "storyFrames" của từng unit trong file
            // grade<N>-data.js) làm nội dung mặc định ban đầu, để học viên có bài ngay mà không cần
            // đợi giảng viên soạn thủ công. Giảng viên vẫn có thể ghi đè bất kỳ khung nào qua khung
            // soạn thảo bên dưới — một khi đã lưu qua Supabase, bản ghi đó sẽ được ưu tiên hơn bản
            // nháp tĩnh này ở các lần tải sau (vì nhánh Supabase ở trên trả về sớm khi có dữ liệu).
            return thcsStaticStoryFrames(gradeNum, unitId);
        }

        // Lấy bản nháp "storyFrames" tĩnh (viết sẵn trong grade<N>-data.js) của 1 unit, chuyển về
        // đúng cấu trúc mà phần hiển thị/soạn thảo bên dưới đang mong đợi (giống 1 dòng trong bảng
        // Supabase "thcs_story_frames"), kèm cờ is_static_draft để nơi khác biết đây là bản nháp.
        function thcsStaticStoryFrames(gradeNum, unitId) {
            const units = thcsGetGradeUnits(gradeNum);
            const unit = units && units.find(u => u.id === unitId);
            if (!unit || !Array.isArray(unit.storyFrames)) return [];
            return unit.storyFrames.map((f, i) => ({
                frame_index: i + 1,
                image_url: f.image_url || '',
                content_html: f.content_html || '',
                keywords: Array.isArray(f.keywords) ? f.keywords : [],
                is_static_draft: true
            }));
        }

        async function saveStoryFrame(gradeNum, unitId, frameIndex, fields) {
            const payload = Object.assign({
                grade: gradeNum,
                unit_id: unitId,
                frame_index: frameIndex,
                updated_by: currentEmail,
                updated_at: new Date().toISOString()
            }, fields);
            const { data, error } = await sb
                .from('thcs_story_frames')
                .upsert(payload, { onConflict: 'grade,unit_id,frame_index' })
                .select()
                .single();
            if (error) throw error;
            return data;
        }

        async function deleteStoryFrame(gradeNum, unitId, frameIndex) {
            const { error } = await sb
                .from('thcs_story_frames')
                .delete()
                .eq('grade', gradeNum)
                .eq('unit_id', unitId)
                .eq('frame_index', frameIndex);
            if (error) throw error;
        }

        // ----- Tiến độ MỞ khung ảnh của từng học viên -----
        let thcsFrameProgressMap = {}; // "grade::unitId::frameIndex" -> true/false
        let thcsCurrentStoryFrameIndexes = []; // frame_index của tất cả khung truyện thuộc Unit đang mở

        function thcsFrameProgressKey(gradeNum, unitId, frameIndex) {
            return gradeNum + '::' + unitId + '::' + frameIndex;
        }

        function thcsClearFrameProgress(gradeNum, unitId) {
            const prefix = gradeNum + '::' + unitId + '::';
            Object.keys(thcsFrameProgressMap).forEach(key => { if (key.startsWith(prefix)) delete thcsFrameProgressMap[key]; });
        }

        async function thcsLoadFrameProgress(gradeNum, unitId) {
            if (!currentUserId) return;
            try {
                const { data, error } = await sb
                    .from('thcs_story_frame_progress')
                    .select('frame_index, completed')
                    .eq('user_id', currentUserId)
                    .eq('grade', gradeNum)
                    .eq('unit_id', unitId);
                if (error) throw error;
                thcsClearFrameProgress(gradeNum, unitId);
                (data || []).forEach(row => {
                    thcsFrameProgressMap[thcsFrameProgressKey(gradeNum, unitId, row.frame_index)] = !!row.completed;
                });
            } catch (err) {
                console.error('Lỗi khi tải tiến độ khung truyện:', err.message);
            }
        }

        function thcsIsFrameUnlocked(gradeNum, unitId, frameIndex) {
            return !!thcsFrameProgressMap[thcsFrameProgressKey(gradeNum, unitId, frameIndex)];
        }

        async function thcsSaveFrameProgress(gradeNum, unitId, frameIndex) {
            thcsFrameProgressMap[thcsFrameProgressKey(gradeNum, unitId, frameIndex)] = true;
            if (!currentUserId) return;
            try {
                const payload = {
                    user_id: currentUserId,
                    grade: gradeNum,
                    unit_id: unitId,
                    frame_index: frameIndex,
                    completed: true,
                    updated_at: new Date().toISOString()
                };
                const { error } = await sb
                    .from('thcs_story_frame_progress')
                    .upsert(payload, { onConflict: 'user_id,grade,unit_id,frame_index' });
                if (error) console.error('Lỗi khi lưu tiến độ khung truyện:', error);
            } catch (err) {
                console.error('Lỗi ngoại lệ khi lưu tiến độ khung truyện:', err.message);
            }
        }

        // ----- Tiện ích xử lý nội dung HTML của 1 khung truyện -----
        function thcsExtractKeywordsFromHtml(html) {
            const tmp = document.createElement('div');
            tmp.innerHTML = html || '';
            return Array.from(tmp.querySelectorAll('b, strong'))
                .map(el => el.textContent.trim())
                .filter(Boolean);
        }

        function thcsPlainTextFromHtml(html) {
            const tmp = document.createElement('div');
            tmp.innerHTML = html || '';
            return (tmp.textContent || '').replace(/\s+/g, ' ').trim();
        }

        // Dựng lại đoạn văn cho HỌC VIÊN: từ khóa (chữ in đậm) -> ô trống + nghĩa tiếng Việt gợi ý;
        // phần chữ còn lại vẫn được bọc "tappable-word" để chạm tra nghĩa như bình thường.
        function thcsBuildStoryBlankHtml(contentHtml, keywordsMeta) {
            const tmp = document.createElement('div');
            tmp.innerHTML = contentHtml || '';
            const wrapFn = (window.vocabTap && window.vocabTap.wrap) ? window.vocabTap.wrap : (s => thcsEscHtml(s));
            let keyIdx = 0;
            let out = '';

            function walk(node) {
                if (node.nodeType === Node.TEXT_NODE) {
                    out += wrapFn(node.textContent);
                    return;
                }
                if (node.nodeType !== Node.ELEMENT_NODE) return;
                const tag = node.tagName.toLowerCase();
                if (tag === 'b' || tag === 'strong') {
                    const meta = keywordsMeta[keyIdx] || {};
                    const answer = (meta.key || node.textContent || '').trim();
                    const meaningVi = meta.meaningVi || '';
                    keyIdx += 1;
                    const widthCh = Math.max(answer.length + 2, 3);
                    out += `<span class="thcs-story-blank-wrap">` +
                        `<input type="text" class="thcs-story-blank-input" data-answer="${thcsEscAttr(answer)}" style="width:${widthCh}ch" autocomplete="off" autocapitalize="off" spellcheck="false">` +
                        (meaningVi ? `<span class="thcs-story-blank-hint">(${thcsEscHtml(meaningVi)})</span>` : '') +
                        `</span>`;
                } else if (tag === 'br') {
                    out += '<br>';
                } else {
                    Array.from(node.childNodes).forEach(walk);
                    if (tag === 'div' || tag === 'p') out += '<br>';
                }
            }
            Array.from(tmp.childNodes).forEach(walk);
            return out;
        }

        // ----- Hiển thị lưới khung truyện cho HỌC VIÊN (và cả giảng viên, để xem trước) -----
        function thcsRenderStoryFramesGrid(unit, frames) {
            if (!frames.length) {
                thcsStoryFramesEl.innerHTML = '<p class="kid-hint">Unit này chưa có khung truyện nào. Giảng viên sẽ sớm cập nhật nhé!</p>';
                return;
            }
            thcsStoryFramesEl.innerHTML = '';
            frames.forEach(frame => {
                const unlocked = thcsIsFrameUnlocked(currentGradeNum, unit.id, frame.frame_index);
                const keywordsMeta = Array.isArray(frame.keywords) ? frame.keywords : [];
                const blankHtml = thcsBuildStoryBlankHtml(frame.content_html, keywordsMeta);
                const sourceLabel = `Lớp ${currentGradeNum} - Unit ${unit.number}: ${unit.titleVi} (câu chuyện - khung ${frame.frame_index})`;

                const card = document.createElement('div');
                card.className = 'thcs-story-frame-card' + (unlocked ? ' unlocked' : '');
                card.dataset.frameIndex = frame.frame_index;
                const hasImg = !!(frame.image_url && frame.image_url.trim());
                const imgHtml = hasImg
                    ? `<img src="${thcsEscAttr(frame.image_url)}" class="thcs-story-frame-img" alt="Khung truyện ${frame.frame_index}">`
                    : `<div class="thcs-story-frame-img thcs-story-frame-img-placeholder">🖼️<span>Ảnh đang được cập nhật</span></div>`;
                card.innerHTML = `
                    <div class="thcs-story-frame-img-wrap">
                        ${imgHtml}
                        <div class="thcs-story-frame-overlay">
                            <span class="thcs-story-frame-lock">🔒</span>
                            <span>Điền đúng câu bên dưới để mở ảnh</span>
                        </div>
                    </div>
                    <div class="thcs-story-frame-text" data-vocab-context="${thcsEscAttr(thcsPlainTextFromHtml(frame.content_html))}" data-vocab-source="${thcsEscAttr(sourceLabel)}">${blankHtml}</div>
                    <div class="thcs-story-frame-actions">
                        <button type="button" class="kid-btn kid-btn-primary thcs-story-frame-check-btn">✔️ Kiểm tra</button>
                    </div>
                    <div class="thcs-story-frame-feedback"></div>
                `;
                if (unlocked) {
                    card.querySelectorAll('.thcs-story-blank-input').forEach(inp => {
                        inp.value = inp.dataset.answer;
                        inp.disabled = true;
                        inp.classList.add('is-correct');
                    });
                    const checkBtn = card.querySelector('.thcs-story-frame-check-btn');
                    if (checkBtn) checkBtn.style.display = 'none';
                }
                thcsStoryFramesEl.appendChild(card);
            });
        }

        function thcsCheckStoryFrame(card) {
            const frameIndex = Number(card.dataset.frameIndex);
            const inputs = Array.from(card.querySelectorAll('.thcs-story-blank-input'));
            if (!inputs.length) return;
            let allCorrect = true;
            inputs.forEach(inp => {
                if (inp.disabled) return; // đã đúng từ trước
                const ok = thcsNormalize(inp.value) === thcsNormalize(inp.dataset.answer);
                inp.classList.remove('is-correct', 'is-wrong');
                inp.classList.add(ok ? 'is-correct' : 'is-wrong');
                if (ok) inp.disabled = true;
                else allCorrect = false;
            });
            const feedback = card.querySelector('.thcs-story-frame-feedback');
            if (allCorrect) {
                thcsPlayCorrectSound();
                card.classList.add('unlocked');
                const checkBtn = card.querySelector('.thcs-story-frame-check-btn');
                if (checkBtn) checkBtn.style.display = 'none';
                if (feedback) { feedback.className = 'thcs-story-frame-feedback is-correct'; feedback.innerHTML = '✅ Chính xác! Ảnh đã được mở.'; }
                thcsSaveFrameProgress(currentGradeNum, currentUnit.id, frameIndex);
                thcsCheckStoryAllFramesCompleted(); // vừa mở xong 1 khung -> kiểm tra xem đã mở hết cả Unit chưa
            } else {
                thcsPlayWrongSound();
                if (feedback) { feedback.className = 'thcs-story-frame-feedback is-wrong'; feedback.innerHTML = '❌ Còn chỗ trống chưa đúng (đang tô đỏ), thử lại nhé!'; }
            }
        }

        // Được gọi khi học viên vừa mở đúng 1 khung truyện, và cả khi mới mở lại tab Câu chuyện
        // (để ghi nhận cho những học viên đã mở hết khung từ trước). Nếu Unit hoàn toàn chưa có
        // khung truyện nào (giảng viên chưa soạn), coi như điều kiện này tạm được miễn để không
        // chặn học viên hoàn thành Unit.
        async function thcsCheckStoryAllFramesCompleted() {
            if (!currentUnit) return;
            if (!thcsCurrentStoryFrameIndexes.length) {
                await thcsHandleStoryCompleted();
                return;
            }
            const allUnlocked = thcsCurrentStoryFrameIndexes.every(
                idx => thcsIsFrameUnlocked(currentGradeNum, currentUnit.id, idx)
            );
            if (allUnlocked) await thcsHandleStoryCompleted();
        }

        async function thcsHandleStoryCompleted() {
            if (!currentUnit) return;
            const already = thcsGetProgress(currentGradeNum, currentUnit.id).story_done;
            if (already) return; // đã ghi nhận rồi, không cần lưu lại
            const merged = await thcsSaveProgress(currentGradeNum, currentUnit.id, { story_done: true }, { countCompletion: true });
            thcsUpdateSubtabIndicators(currentUnit);
            if (merged && merged.completed) {
                thcsNotifyUnitCompleted();
                thcsNotifyRedoCompleted(merged);
            } else if (!currentUserId) {
                thcsNotifyLoginToSave();
            }
        }

        thcsStoryFramesEl.addEventListener('click', (e) => {
            const btn = e.target.closest('.thcs-story-frame-check-btn');
            if (!btn) return;
            const card = btn.closest('.thcs-story-frame-card');
            if (card) thcsCheckStoryFrame(card);
        });
        thcsStoryFramesEl.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter') return;
            const inp = e.target.closest('.thcs-story-blank-input');
            if (!inp) return;
            e.preventDefault();
            const card = inp.closest('.thcs-story-frame-card');
            if (card) thcsCheckStoryFrame(card);
        });

        // ----- Khung soạn thảo (CHỈ giảng viên) -----
        function thcsRenderKeywordInputs(card, contentEl, existingKeywords) {
            const keywordsWrap = card.querySelector('.thcs-story-editor-keywords');
            const existingMap = {};
            (existingKeywords || []).forEach(k => { existingMap[String(k.key || '').toLowerCase()] = k.meaningVi || ''; });

            function rebuild() {
                const typedMap = {};
                keywordsWrap.querySelectorAll('.thcs-story-editor-keyword-row').forEach(row => {
                    const key = row.dataset.key;
                    const input = row.querySelector('input');
                    if (key && input) typedMap[key.toLowerCase()] = input.value;
                });

                const keys = thcsExtractKeywordsFromHtml(contentEl.innerHTML);
                keywordsWrap.innerHTML = '';
                if (!keys.length) {
                    keywordsWrap.innerHTML = '<p class="thcs-story-editor-keyword-empty">Chưa có từ khóa nào được in đậm.</p>';
                    return;
                }
                keys.forEach(key => {
                    const lower = key.toLowerCase();
                    const meaning = (lower in typedMap) ? typedMap[lower] : (existingMap[lower] || '');
                    const row = document.createElement('div');
                    row.className = 'thcs-story-editor-keyword-row';
                    row.dataset.key = key;
                    row.innerHTML = `
                        <span class="thcs-story-editor-keyword-label"><b>${thcsEscHtml(key)}</b> →</span>
                        <input type="text" class="thcs-story-editor-keyword-input" placeholder="Nghĩa tiếng Việt cho từ khóa này...">
                    `;
                    row.querySelector('input').value = meaning;
                    keywordsWrap.appendChild(row);
                });
            }

            rebuild();
            contentEl.addEventListener('input', rebuild);
        }

        function thcsRenderStoryEditor(unit, frames) {
            if (!isTeacher) { thcsStoryEditorEl.style.display = 'none'; return; }
            thcsStoryEditorEl.style.display = 'block';
            thcsStoryEditorFramesEl.innerHTML = '';
            if (thcsStoryEditorSaveAllStatus) thcsStoryEditorSaveAllStatus.textContent = '';

            const frameByIndex = {};
            frames.forEach(f => { frameByIndex[f.frame_index] = f; });

            // Ghi nhớ unit + dữ liệu khung hiện tại để nút "Lưu tất cả khung truyện" (gộp chung,
            // đăng ký sự kiện 1 lần bên dưới) luôn thao tác đúng trên Unit đang mở.
            thcsStoryEditorUnit = unit;
            thcsStoryEditorFramesData = frames;

            for (let i = 1; i <= 4; i++) {
                const frame = frameByIndex[i] || null;
                const card = document.createElement('div');
                card.className = 'thcs-story-editor-card';
                card.dataset.frameIndex = i;
                card.innerHTML = `
                    <h5 class="thcs-story-editor-card-title">Khung ${i}</h5>
                    <div class="thcs-story-editor-image-row">
                        <input type="text" class="thcs-story-editor-image-input" placeholder="Dán link ảnh 16:9 (.jpg/.png)..." value="${frame ? thcsEscAttr(frame.image_url) : ''}">
                        <img class="thcs-story-editor-preview" src="${frame ? thcsEscAttr(frame.image_url) : ''}" style="${frame && frame.image_url ? '' : 'display:none;'}">
                    </div>
                    <div class="thcs-story-editor-toolbar">
                        <button type="button" class="thcs-story-editor-bold-btn" title="In đậm phần đang chọn"><strong>B</strong> In đậm</button>
                        <span>Bôi đen từ khóa rồi bấm nút này để đánh dấu từ khóa</span>
                    </div>
                    <div class="thcs-story-editor-content news-editable" contenteditable="true" data-placeholder="Nhập đoạn văn tiếng Anh, bôi đen từ khóa rồi bấm 'In đậm'...">${frame ? frame.content_html : ''}</div>
                    <div class="thcs-story-editor-keywords"></div>
                    <div class="thcs-story-editor-actions">
                        ${frame ? `<button type="button" class="kid-btn thcs-story-editor-delete-btn">🗑️ Xóa Khung ${i}</button>` : ''}
                        <span class="thcs-story-editor-status"></span>
                    </div>
                `;
                thcsStoryEditorFramesEl.appendChild(card);

                const contentEl = card.querySelector('.thcs-story-editor-content');
                const imageInput = card.querySelector('.thcs-story-editor-image-input');
                const preview = card.querySelector('.thcs-story-editor-preview');

                thcsRenderKeywordInputs(card, contentEl, frame ? frame.keywords : []);

                imageInput.addEventListener('input', () => {
                    const url = imageInput.value.trim();
                    if (url) { preview.src = url; preview.style.display = ''; }
                    else { preview.style.display = 'none'; }
                });

                card.querySelector('.thcs-story-editor-bold-btn').addEventListener('click', (e) => {
                    e.preventDefault();
                    contentEl.focus();
                    document.execCommand('bold');
                    contentEl.dispatchEvent(new Event('input'));
                });

                const deleteBtn = card.querySelector('.thcs-story-editor-delete-btn');
                if (deleteBtn) {
                    deleteBtn.addEventListener('click', async () => {
                        if (!confirm(`Xóa Khung ${i}? Học viên sẽ không còn thấy khung này nữa.`)) return;
                        try {
                            await deleteStoryFrame(currentGradeNum, unit.id, i);
                            await thcsInitStory(unit);
                        } catch (err) {
                            alert('Xóa thất bại: ' + err.message);
                        }
                    });
                }
            }
        }

        // ----- Nút "Lưu tất cả khung truyện" (gộp chung, đăng ký sự kiện đúng 1 lần) -----
        // Với mỗi khung trong 4 khung: nếu có link ảnh thì lưu ảnh, nếu có đoạn văn thì lưu đoạn
        // văn (+ từ khóa), nếu có cả hai thì lưu cả hai — khung nào không nhập gì (và trước đó
        // cũng chưa có dữ liệu) thì bỏ qua, không tạo bản ghi rỗng. Trường nào bỏ trống trên 1
        // khung đã có sẵn dữ liệu thì vẫn giữ nguyên giá trị cũ (không bị xóa mất).
        if (thcsStoryEditorSaveAllBtn) {
            thcsStoryEditorSaveAllBtn.addEventListener('click', async () => {
                const unit = thcsStoryEditorUnit;
                if (!unit) return;

                const frameByIndex = {};
                (thcsStoryEditorFramesData || []).forEach(f => { frameByIndex[f.frame_index] = f; });

                const cards = Array.from(thcsStoryEditorFramesEl.querySelectorAll('.thcs-story-editor-card'));
                thcsStoryEditorSaveAllBtn.disabled = true;
                thcsStoryEditorSaveAllStatus.textContent = 'Đang lưu...';

                let savedCount = 0;
                const errorMsgs = [];

                for (const card of cards) {
                    const i = Number(card.dataset.frameIndex);
                    const frame = frameByIndex[i] || null;
                    const statusEl = card.querySelector('.thcs-story-editor-status');
                    const contentEl = card.querySelector('.thcs-story-editor-content');
                    const imageInput = card.querySelector('.thcs-story-editor-image-input');

                    const imageUrl = imageInput.value.trim();
                    const contentHtml = contentEl.innerHTML.trim();

                    // Khung này chưa từng có dữ liệu và cũng không nhập gì mới -> bỏ qua hoàn toàn.
                    if (!imageUrl && !contentHtml && !frame) {
                        if (statusEl) statusEl.textContent = '';
                        continue;
                    }
                    // Không có gì mới để cập nhật so với dữ liệu đã lưu -> không cần gọi lại API.
                    if (!imageUrl && !contentHtml) {
                        if (statusEl) statusEl.textContent = '';
                        continue;
                    }

                    const fields = {
                        // Có ảnh mới thì lưu ảnh mới; không thì giữ nguyên ảnh cũ (nếu có).
                        image_url: imageUrl || (frame ? frame.image_url : '')
                    };

                    if (contentHtml) {
                        // Có nội dung mới thì lưu nội dung mới kèm từ khóa vừa nhập.
                        const keywords = Array.from(card.querySelectorAll('.thcs-story-editor-keyword-row')).map(row => ({
                            key: row.dataset.key,
                            meaningVi: row.querySelector('input').value.trim()
                        }));
                        const missing = keywords.find(k => !k.meaningVi);
                        if (missing && !confirm(`Khung ${i}: từ khóa "${missing.key}" chưa có nghĩa tiếng Việt. Vẫn lưu?`)) {
                            if (statusEl) statusEl.textContent = '⏭️ Đã bỏ qua.';
                            continue;
                        }
                        fields.content_html = contentHtml;
                        fields.keywords = keywords;
                    } else if (frame) {
                        // Không nhập nội dung mới nhưng khung đã có sẵn nội dung -> giữ nguyên.
                        fields.content_html = frame.content_html;
                        fields.keywords = Array.isArray(frame.keywords) ? frame.keywords : [];
                    } else {
                        fields.content_html = '';
                        fields.keywords = [];
                    }
                    fields.created_by = frame ? frame.created_by : currentEmail;

                    if (statusEl) statusEl.textContent = 'Đang lưu...';
                    try {
                        await saveStoryFrame(currentGradeNum, unit.id, i, fields);
                        if (statusEl) statusEl.textContent = '💾 Đã lưu.';
                        savedCount++;
                    } catch (err) {
                        if (statusEl) statusEl.textContent = '❌ Lỗi: ' + err.message;
                        errorMsgs.push(`Khung ${i}: ${err.message}`);
                    }
                }

                thcsStoryEditorSaveAllBtn.disabled = false;
                thcsStoryEditorSaveAllStatus.textContent = errorMsgs.length
                    ? `⚠️ Đã lưu ${savedCount} khung, có lỗi — ${errorMsgs.join('; ')}`
                    : (savedCount ? `✅ Đã lưu ${savedCount} khung truyện.` : 'Không có khung nào có nội dung mới để lưu.');

                await thcsInitStory(unit); // tải + vẽ lại cả 2 phía (học viên + soạn thảo)
            });
        }

        // ----- Khởi tạo tab Câu chuyện khi mở 1 Unit -----
        async function thcsInitStory(unit) {
            thcsStoryFramesEl.innerHTML = '<p class="kid-hint">Đang tải khung truyện...</p>';
            thcsStoryEditorEl.style.display = 'none';

            const frames = await loadStoryFrames(currentGradeNum, unit.id);
            thcsFrameProgressMap = {};
            await thcsLoadFrameProgress(currentGradeNum, unit.id);
            thcsCurrentStoryFrameIndexes = frames.map(f => f.frame_index);

            thcsRenderStoryFramesGrid(unit, frames);
            thcsRenderStoryEditor(unit, frames);

            thcsCheckStoryAllFramesCompleted(); // ghi nhận hoàn thành nếu học viên đã mở hết khung từ trước
        }

        // ---------- 4. TRÒ CHƠI HỨNG TỪ ----------
        const thcsGameStartBtn   = document.getElementById('thcs-game-start');
        const thcsGamePauseBtn   = document.getElementById('thcs-game-pause');
        const thcsGameRestartBtn = document.getElementById('thcs-game-restart');
        const thcsGameArea       = document.getElementById('thcs-game-area');
        const thcsGameStatus     = document.getElementById('thcs-game-status');
        const thcsGameSpeedInput = document.getElementById('thcs-game-speed');
        const thcsGameOverlay    = document.getElementById('thcs-game-overlay');
        const thcsGameRedline    = document.getElementById('thcs-game-redline');
        const thcsGameResultPanel= document.getElementById('thcs-game-result-panel');
        const thcsGameKeyword    = document.getElementById('thcs-game-keyword');

        let thcsGameFullWords = [];
        let thcsGameWordsPool = [];
        let thcsCurrentTurn   = 0;
        let thcsIsDeathMode   = false;
        let thcsGameRunId     = 0;
        let thcsGameLoopInterval = null;
        let thcsTurnTimer     = null;
        let thcsGameStatus2   = 'idle'; // tránh trùng tên với biến DOM thcsGameStatus (span hiển thị)
        let thcsTurnHistory   = [];

        function thcsCreatePausableTimeout(callback, delay) {
            let remaining = delay;
            let startedAt = Date.now();
            let timerId = setTimeout(callback, remaining);
            let paused = false;
            return {
                pause() {
                    if (paused || !timerId) return;
                    clearTimeout(timerId);
                    timerId = null;
                    remaining -= (Date.now() - startedAt);
                    if (remaining < 0) remaining = 0;
                    paused = true;
                },
                resume() {
                    if (!paused) return;
                    paused = false;
                    startedAt = Date.now();
                    timerId = setTimeout(callback, remaining);
                },
                cancel() {
                    if (timerId) clearTimeout(timerId);
                    timerId = null;
                }
            };
        }

        function thcsClearGameTimers() {
            if (thcsGameLoopInterval) { clearInterval(thcsGameLoopInterval); thcsGameLoopInterval = null; }
            if (thcsTurnTimer) { thcsTurnTimer.cancel(); thcsTurnTimer = null; }
        }

        function thcsResetGameVisuals() {
            document.querySelectorAll('#thcs-game-area .kid-game-block, #thcs-game-area .hell-eyes-decor').forEach(el => el.remove());
            thcsGameArea.classList.remove('death-mode', 'game-paused');
            thcsGameOverlay.style.display = 'none';
            thcsGameOverlay.innerHTML = '';
            if (thcsGameResultPanel) { thcsGameResultPanel.style.display = 'none'; thcsGameResultPanel.innerHTML = ''; }
            if (thcsGameKeyword) {
                thcsGameKeyword.textContent = '';
                thcsGameKeyword.classList.remove('kid-game-keyword-hidden');
            }
            thcsGameSpeedInput.disabled = false;
            if ('speechSynthesis' in window) window.speechSynthesis.cancel();
        }

        function thcsResetGameState(autoStart) {
            thcsGameRunId++;
            thcsClearGameTimers();
            thcsResetGameVisuals();
            const poolSize = Math.min(20, thcsGameFullWords.length);
            thcsGameWordsPool = thcsShuffle(thcsGameFullWords).slice(0, poolSize);
            thcsCurrentTurn = 0;
            thcsIsDeathMode = false;
            thcsTurnHistory = [];
            thcsGameStatus2 = 'idle';
            thcsGameStatus.textContent = `Lượt: 0/${thcsGameWordsPool.length} | Chế độ: Thường`;
            if (thcsGamePauseBtn) {
                thcsGamePauseBtn.disabled = true;
                thcsGamePauseBtn.textContent = '⏸ Dừng lại';
                thcsGamePauseBtn.classList.remove('is-paused');
            }
            if (autoStart) {
                thcsGameStatus2 = 'running';
                if (thcsGameStartBtn) thcsGameStartBtn.disabled = true;
                if (thcsGamePauseBtn) thcsGamePauseBtn.disabled = false;
                thcsPlayTurn(thcsGameRunId);
            } else {
                if (thcsGameStartBtn) thcsGameStartBtn.disabled = false;
            }
        }

        function thcsInitGame(unit) {
            thcsGameFullWords = unit.words;
            thcsResetGameState(false);
        }

        function thcsStartGame() { thcsResetGameState(true); }
        function thcsRestartGame() { thcsResetGameState(false); }

        if (thcsGameStartBtn) thcsGameStartBtn.addEventListener('click', thcsStartGame);
        if (thcsGameRestartBtn) thcsGameRestartBtn.addEventListener('click', thcsRestartGame);

        function thcsPauseGame() {
            if (thcsGameStatus2 !== 'running') return;
            thcsGameStatus2 = 'paused';
            document.querySelectorAll('#thcs-game-area .kid-game-block').forEach(b => { b.style.animationPlayState = 'paused'; });
            if (thcsTurnTimer) thcsTurnTimer.pause();
            if ('speechSynthesis' in window) { try { window.speechSynthesis.pause(); } catch (e) {} }
            thcsGameArea.classList.add('game-paused');
            if (thcsGamePauseBtn) {
                thcsGamePauseBtn.disabled = false;
                thcsGamePauseBtn.textContent = '▶ Tiếp tục';
                thcsGamePauseBtn.classList.add('is-paused');
            }
        }

        function thcsResumeGame() {
            if (thcsGameStatus2 !== 'paused') return;
            thcsGameStatus2 = 'running';
            document.querySelectorAll('#thcs-game-area .kid-game-block').forEach(b => { b.style.animationPlayState = 'running'; });
            if (thcsTurnTimer) thcsTurnTimer.resume();
            if ('speechSynthesis' in window) { try { window.speechSynthesis.resume(); } catch (e) {} }
            thcsGameArea.classList.remove('game-paused');
            if (thcsGamePauseBtn) {
                thcsGamePauseBtn.textContent = '⏸ Dừng lại';
                thcsGamePauseBtn.classList.remove('is-paused');
            }
        }

        if (thcsGamePauseBtn) {
            thcsGamePauseBtn.addEventListener('click', () => {
                if (thcsGameStatus2 === 'running') thcsPauseGame();
                else if (thcsGameStatus2 === 'paused') thcsResumeGame();
            });
        }

        function thcsPlayTurn(runId) {
            if (runId !== thcsGameRunId) return;
            const total = thcsGameWordsPool.length;
            if (thcsCurrentTurn >= total) { thcsFinishGame(runId); return; }

            thcsCurrentTurn++;
            const deathStart = Math.floor(total / 2) + 1; // nửa sau của lượt chơi là chế độ Tử Thần
            const enteringDeathMode = (thcsCurrentTurn === deathStart);
            thcsIsDeathMode = thcsCurrentTurn >= deathStart;
            thcsGameStatus.textContent = `Lượt: ${thcsCurrentTurn}/${total} | Chế độ: ${thcsIsDeathMode ? 'TỬ THẦN 💀' : 'Thường'}`;
            thcsGameArea.classList.toggle('death-mode', thcsIsDeathMode);
            thcsGameSpeedInput.disabled = thcsIsDeathMode;

            if (enteringDeathMode) {
                thcsGameArea.insertAdjacentHTML('beforeend', '<div class="hell-eyes-decor"><span class="hell-eye"><span class="hell-pupil"></span></span><span class="hell-eye"><span class="hell-pupil"></span></span></div>');
                thcsGameOverlay.innerHTML = "🔥 MODE TỬ THẦN BẮT ĐẦU 🔥<br><span style='font-size:18px; color:#fff;'>Nghe kỹ và bấm thật nhanh!<br><small>Chạm để bắt đầu ngay</small></span>";
                thcsGameOverlay.style.display = "flex";
                thcsPlayVillainLaugh();
                // Chờ 4 giây (trước là 8), chạm vào màn hình thông báo để vào ngay.
                const beginDeathTurn = () => {
                    if (runId !== thcsGameRunId) return;
                    thcsGameOverlay.onclick = null;
                    thcsGameOverlay.style.display = "none";
                    thcsSpawnFallingWords(runId);
                };
                thcsTurnTimer = thcsCreatePausableTimeout(beginDeathTurn, 4000);
                thcsGameOverlay.onclick = () => {
                    if (runId !== thcsGameRunId || thcsGameStatus2 !== 'running') return;
                    thcsTurnTimer.cancel();
                    beginDeathTurn();
                };
            } else {
                thcsSpawnFallingWords(runId);
            }
        }

        function thcsSpawnFallingWords(runId) {
            thcsGameArea.querySelectorAll('.kid-game-block').forEach(b => b.remove());

            const correctWord = thcsGameWordsPool[thcsCurrentTurn - 1];
            const distractPool = thcsGameFullWords.filter(w => w !== correctWord);
            const wrongWords = thcsShuffle(distractPool).slice(0, Math.min(2, distractPool.length));
            const options = thcsShuffle([correctWord, ...wrongWords]);

            thcsSpeak(correctWord.en);

            if (thcsGameKeyword) {
                if (thcsIsDeathMode) {
                    thcsGameKeyword.textContent = '🔒 Bí mật — chỉ nghe và đoán!';
                    thcsGameKeyword.classList.add('kid-game-keyword-hidden');
                } else {
                    thcsGameKeyword.textContent = `🎯 Từ khóa: ${correctWord.en}`;
                    thcsGameKeyword.classList.remove('kid-game-keyword-hidden');
                }
            }

            let baseSpeed = parseFloat(thcsGameSpeedInput.value);
            if (isNaN(baseSpeed) || baseSpeed < 3) baseSpeed = 6;

            function recordTurnResult(isCorrect) {
                thcsTurnHistory.push({
                    turn: thcsCurrentTurn,
                    mode: thcsIsDeathMode ? 'death' : 'normal',
                    word: correctWord.en,
                    correct: isCorrect
                });
            }

            const blocks = [];
            options.forEach((opt, index) => {
                const block = document.createElement('div');
                block.className = 'kid-game-block';
                block.textContent = opt.en;
                const spacing = options.length > 1 ? (70 / (options.length - 1)) : 0;
                block.style.left = `${15 + index * (spacing || 30)}%`;

                const fallSeconds = thcsIsDeathMode
                    ? 4                                                               // Tử Thần: cố định 4 giây (đồng bộ với phần "Cho bé")
                    : Math.min(12, Math.max(3, baseSpeed + (Math.random() * 2 - 1)));
                block.style.animationDuration = fallSeconds.toFixed(2) + 's';

                thcsGameArea.appendChild(block);
                blocks.push({ el: block, opt });

                block.addEventListener('click', () => {
                    if (runId !== thcsGameRunId || thcsGameStatus2 === 'paused' || block.style.pointerEvents === 'none') return;
                    freezeBlocks();

                    const isCorrect = (opt === correctWord);
                    if (isCorrect) {
                        block.style.backgroundColor = '#2fb56d';
                        block.style.color = '#fff';
                        thcsPlayCorrectSound();
                    } else {
                        block.style.backgroundColor = '#ff5d5d';
                        block.style.color = '#fff';
                        thcsPlayWrongSound();
                        if (thcsIsDeathMode) thcsPlayVillainLaugh();
                    }
                    if (!isCorrect) revealAnswer();
                    recordTurnResult(isCorrect);
                    thcsEndTurn(runId, isCorrect);
                });
            });

            thcsGameLoopInterval = setInterval(() => {
                if (runId !== thcsGameRunId) { clearInterval(thcsGameLoopInterval); return; }
                if (thcsGameStatus2 === 'paused') return;

                const lineRect = thcsGameRedline.getBoundingClientRect();
                const passed = blocks.some(b => b.el.style.pointerEvents !== 'none' && b.el.getBoundingClientRect().bottom >= lineRect.top);

                if (passed) {
                    freezeBlocks();
                    thcsPlayWrongSound();
                    if (thcsIsDeathMode) thcsPlayVillainLaugh();
                    revealAnswer();
                    recordTurnResult(false);
                    thcsEndTurn(runId, false);
                }
            }, 50);

            // Chọn sai hoặc hết giờ: tô xanh đáp án đúng để học được ngay.
            function revealAnswer() {
                const right = blocks.find(b => b.opt === correctWord);
                if (!right) return;
                right.el.style.backgroundColor = '#2fb56d';
                right.el.style.borderColor = '#2fb56d';
                right.el.style.color = '#fff';
            }

            function freezeBlocks() {
                clearInterval(thcsGameLoopInterval);
                blocks.forEach(b => {
                    const frozenTop = getComputedStyle(b.el).top;
                    b.el.style.animation = 'none';
                    b.el.style.top = frozenTop;
                    b.el.style.pointerEvents = 'none';
                });
            }
        }

        function thcsEndTurn(runId, wasCorrect) {
            thcsTurnTimer = thcsCreatePausableTimeout(() => {
                if (runId !== thcsGameRunId) return;
                thcsPlayTurn(runId);
            }, wasCorrect ? 1100 : 1800); // đúng thì qua nhanh, sai thì đủ thời gian xem đáp án
        }

        function thcsFinishGame(runId) {
            if (runId !== thcsGameRunId) return;
            thcsGameStatus2 = 'finished';
            thcsClearGameTimers();
            thcsGameArea.classList.remove('game-paused', 'death-mode');
            document.querySelectorAll('#thcs-game-area .hell-eyes-decor').forEach(el => el.remove());
            if (thcsGameStartBtn) thcsGameStartBtn.disabled = false;
            if (thcsGamePauseBtn) {
                thcsGamePauseBtn.disabled = true;
                thcsGamePauseBtn.textContent = '⏸ Dừng lại';
                thcsGamePauseBtn.classList.remove('is-paused');
            }
            thcsGameSpeedInput.disabled = false;
            thcsRenderResultPanel();
        }

        function thcsRenderResultPanel() {
            if (!thcsGameResultPanel) return;
            const correctCount = thcsTurnHistory.filter(h => h.correct).length;
            const total = thcsTurnHistory.length;

            const rows = thcsTurnHistory.map(h => {
                const modeLabel = h.mode === 'death' ? 'Tử Thần 💀' : 'Thường';
                const keywordCell = h.mode === 'death' ? '🔒 Ẩn' : thcsEscAttr(h.word);
                const resultCell = h.correct ? '✅ Đúng' : '❌ Sai';
                const rowClass = h.correct ? 'kid-result-row-correct' : 'kid-result-row-wrong';
                return `<tr class="${rowClass}"><td>${h.turn}</td><td>${modeLabel}</td><td>${keywordCell}</td><td>${resultCell}</td></tr>`;
            }).join('');

            thcsGameResultPanel.innerHTML = `
                <h3 class="kid-result-title">🎉 Hoàn thành ${total} lượt chơi!</h3>
                <div class="kid-result-score">Tổng điểm: ${correctCount}/${total} câu đúng</div>
                <table class="kid-result-table">
                    <thead><tr><th>Lượt</th><th>Chế độ</th><th>Từ khóa</th><th>Kết quả</th></tr></thead>
                    <tbody>${rows}</tbody>
                </table>
                <button type="button" id="thcs-result-close-btn" class="kid-btn kid-btn-primary kid-result-close-btn">Đóng bảng kết quả</button>
            `;
            thcsGameResultPanel.style.display = 'flex';

            const closeBtn = document.getElementById('thcs-result-close-btn');
            if (closeBtn) closeBtn.addEventListener('click', () => { thcsGameResultPanel.style.display = 'none'; });
        }

        // ----- Tự động tạm dừng khi rời khỏi trò chơi -----
        document.addEventListener('visibilitychange', () => { if (document.hidden) thcsPauseGame(); });
        window.addEventListener('blur', thcsPauseGame);
        mainTabBtns.forEach(btn => btn.addEventListener('click', thcsPauseGame));
        if (thcsBackBtn) thcsBackBtn.addEventListener('click', thcsPauseGame);
        if (thcsGrade6BackBtn) thcsGrade6BackBtn.addEventListener('click', thcsPauseGame);

        // [MỚI] Xuất API dùng chung để mục "Luyện nghe" (tab Luyện kỹ năng) lấy được từ vựng
        // của tất cả Unit Tiểu học/THCS/THPT (mọi khối lớp 1-12) mà học viên đã hoàn thành, dùng làm
        // kho từ vựng luyện nghe — theo đúng cách window.kidTopicsAPI đã làm cho "Cho bé".
        window.thcsUnitsAPI = {
            getAllUnits: () => {
                const list = [];
                for (let g = 1; g <= 12; g++) {
                    const units = thcsGetGradeUnits(g);
                    if (units) units.forEach(unit => list.push({ gradeNum: g, unit }));
                }
                return list;
            },
            ensureProgressLoaded: thcsEnsureProgressLoaded,
            isUnitCompleted: (gradeNum, unit) => !!thcsGetProgress(gradeNum, unit.id).completed,
            // [MỚI] Tổng số LẦN HOÀN THÀNH LẠI (không tính lần hoàn thành đầu tiên) cộng dồn
            // trên TẤT CẢ Unit (mọi khối lớp 1-12) của học viên này — dùng để cộng điểm chăm
            // chỉ thưởng trong renderProfileAchievements(), giống hệt kidTopicsAPI.getTotalRedoCount.
            getTotalRedoCount: () => {
                let total = 0;
                Object.keys(thcsProgressMap).forEach(key => {
                    const timesCompleted = thcsProgressMap[key].times_completed || 0;
                    if (timesCompleted > 1) total += (timesCompleted - 1);
                });
                return total;
            },
            REDO_BONUS_POINTS: THCS_UNIT_REDO_BONUS_POINTS // [MỚI] để renderProfileAchievements() tính điểm thưởng đồng bộ với thông báo ở trên
        };

    })();
    // ===== KẾT THÚC: "THCS/THPT" — LỚP 6 =====

    // ===================================================================
    // ===== BẮT ĐẦU: MỤC "LIÊN TỪ" (Conjunction) TRONG TAB "TỪ VỰNG" =====
    // Nguồn nội dung: tài liệu tổng hợp liên từ do giảng viên cung cấp. Có filter theo khối lớp
    // (thanh trượt 1-12) — LUÔN CỘNG DỒN: chọn lớp N thì hiện mọi liên từ có "grade" <= N (đúng
    // yêu cầu "nếu filter là lớp 7 thì hiện những liên từ tính từ lớp 1 đến 7"). 4 mục lớn (Liên
    // từ kết hợp / tương quan / phụ thuộc / trạng từ liên kết) LUÔN được giữ nguyên tiêu đề dù
    // filter ở lớp nào — chỉ có DANH SÁCH liên từ bên trong mỗi mục (và các nhóm nhỏ bên trong
    // "phụ thuộc"/"trạng từ liên kết") là thêm/bớt theo khối lớp đang chọn.
    // ===================================================================
    (() => {
        const conjFolderCard = document.getElementById('conj-folder-card');
        if (!conjFolderCard) return;

        const vocabFolderGrid = document.getElementById('vocab-folder-grid');
        const conjPanel       = document.getElementById('conj-panel');
        const conjBackBtn     = document.getElementById('conj-back-btn');
        const conjGradeSlider = document.getElementById('conj-grade-slider');
        const conjGradeLabel  = document.getElementById('conj-grade-label');
        const conjContentEl   = document.getElementById('conj-content');
        const conjSubtabs     = document.getElementById('conj-subtabs');
        const conjPracticeEl        = document.getElementById('conj-practice');
        const conjPracticeIntro     = document.getElementById('conj-practice-intro');
        const conjPracticePoolCount = document.getElementById('conj-practice-pool-count');
        const conjPracticeStartBtn  = document.getElementById('conj-practice-start-btn');
        const conjPracticeQuizEl    = document.getElementById('conj-practice-quiz');
        const conjPracticeProgress  = document.getElementById('conj-practice-progress-text');
        const conjPracticeScore     = document.getElementById('conj-practice-score-text');
        const conjPracticeSentence  = document.getElementById('conj-practice-sentence');
        const conjPracticeOptions   = document.getElementById('conj-practice-options');
        const conjPracticeFeedback  = document.getElementById('conj-practice-feedback');
        const conjPracticeNextBtn   = document.getElementById('conj-practice-next-btn');
        const conjPracticeResultEl  = document.getElementById('conj-practice-result');
        const conjPracticeResultText = document.getElementById('conj-practice-result-text');
        const conjPracticeRestartBtn = document.getElementById('conj-practice-restart-btn');
        const conjPracticeFillEl        = document.getElementById('conj-practice-fill');
        const conjPracticeFillInput     = document.getElementById('conj-practice-fill-input');
        const conjPracticeFillSubmitBtn = document.getElementById('conj-practice-fill-submit-btn');
        const conjPracticeDailyStatus   = document.getElementById('conj-practice-daily-status');
        if (!conjPanel || !conjContentEl) return;

        function escapeHtmlConj(str) {
            return String(str == null ? '' : str)
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
        }

        // [MỚI] Dữ liệu "Liên từ" — mỗi liên từ có "grade" = khối lớp BẮT ĐẦU được học, lấy theo
        // mục "Lộ Trình Phân Bổ Kiến Thức Liên Từ (Từ Lớp 1 Đến Lớp 12)" trong tài liệu (dùng cận
        // dưới của mỗi khoảng lớp, ví dụ "Lớp 6 - Lớp 7" -> grade = 6). Với các liên từ tài liệu
        // không nêu rõ khối lớp (không nằm trong mục Lộ Trình), grade được gán dựa theo tiến trình
        // chương trình phổ thông hiện hành cho hợp lý — giảng viên xem lại và sửa trực tiếp số
        // "grade" bên dưới nếu muốn xếp lại lớp nào đó.
        const CONJ_DATA = [
            {
                key: 'coordinating',
                title: 'Liên từ kết hợp (Coordinating Conjunctions)',
                note: '7 liên từ FANBOYS — dùng để nối các từ, cụm từ hoặc mệnh đề CÙNG cấp độ và chức năng ngữ pháp.',
                items: [
                    { term: 'And', grade: 1, id: 'and', meaning: 'Và', usage: 'Dùng để thêm thông tin, bổ sung ý nghĩa tương đồng.', example: "She bought apples and bananas at the market.", blank: "and" },
                    { term: 'Or', grade: 1, id: 'or', meaning: 'Hoặc', usage: 'Dùng để đưa ra các sự lựa chọn.', example: "Would you like tea or coffee?", blank: "or" },
                    { term: 'But', grade: 3, id: 'but', meaning: 'Nhưng', usage: 'Dùng để diễn tả sự đối lập, tương phản trực tiếp giữa hai ý.', example: "I want to go out, but it is raining heavily.", blank: "but" },
                    { term: 'So', grade: 3, id: 'so', meaning: 'Vì thế / Do đó', usage: 'Dùng để chỉ kết quả của một hành động hay sự việc.', example: "It was raining, so we stayed indoors.", blank: "so" },
                    { term: 'For', grade: 6, id: 'for', meaning: 'Bởi vì', usage: 'Dùng để giải thích lý do, nguyên nhân của một sự việc.', example: "I went to bed early, for I was exhausted.", blank: "for" },
                    { term: 'Nor', grade: 6, id: 'nor', meaning: 'Cũng không', usage: 'Dùng để bổ sung thêm một ý phủ định vào một ý phủ định trước đó.', example: "He doesn't like coffee, nor does he like tea.", blank: "nor" },
                    { term: 'But = Yet', grade: 6, id: 'but-yet', meaning: 'nhưng, tuy nhiên (2 từ đồng nghĩa)', usage: 'Dùng thay thế lẫn nhau được ở mức cơ bản — "yet" mang sắc thái trang trọng/bất ngờ hơn "but" một chút.', example: "The exam was difficult, but/yet most students passed it.", blank: "but/yet" },
                ]
            },
            {
                key: 'correlative',
                title: 'Liên từ tương quan (Correlative Conjunctions)',
                note: 'Luôn đi theo CẶP để nối các thành phần ngữ pháp TƯƠNG ĐƯƠNG nhau trong câu — cần chú ý cấu trúc song song.',
                items: [
                    { term: 'Both... and...', grade: 6, id: 'both-and', meaning: 'Cả... và...', usage: 'Nhấn mạnh sự xuất hiện của cả hai đối tượng.', example: "She is both intelligent and hardworking.", blank: "both" },
                    { term: 'As... as...', grade: 6, id: 'as-as', meaning: 'Như... / Bằng...', usage: 'So sánh ngang bằng.', example: "She is as smart as her brother.", blank: "as" },
                    { term: 'Such... as...', grade: 7, id: 'such-as', meaning: 'Như là...', usage: 'Đưa ra ví dụ.', example: "I like citrus fruits such as oranges and lemons.", blank: "such as" },
                    { term: 'Either... or...', grade: 8, id: 'either-or', meaning: 'Hoặc... hoặc...', usage: 'Đưa ra sự lựa chọn một trong hai.', example: "You can either stay here or come with us.", blank: "either" },
                    { term: 'Neither... nor...', grade: 8, id: 'neither-nor', meaning: 'Không cái này... mà cũng không cái kia...', usage: 'Phủ định cả hai.', example: "He is neither tall nor short.", blank: "neither" },
                    { term: 'Not only... but also...', grade: 8, id: 'not-only-but-also', meaning: 'Không những... mà còn...', usage: 'Nhấn mạnh cả hai vế đều đúng.', example: "He is not only a great singer but also a talented actor.", blank: "not only" },
                    { term: 'Whether... or...', grade: 9, id: 'whether-or', meaning: 'Liệu rằng... hay là...', usage: 'Đưa ra hai khả năng chưa chắc chắn.', example: "I don't know whether to cry or laugh.", blank: "whether" },
                    { term: 'No sooner... than...', grade: 11, id: 'no-sooner-than', meaning: 'Ngay khi... thì...', usage: 'Hành động này vừa kết thúc thì hành động khác xảy ra (thường đảo ngữ, dùng với quá khứ hoàn thành). Đồng nghĩa với "Hardly/Scarcely... when..." bên dưới, nhưng LUÔN đi với "than" (không đi với "when") nên không gộp chung ví dụ được.', example: "No sooner had I arrived than it started to rain.", blank: "No sooner" },
                    { term: 'Hardly/Scarcely... when...', grade: 11, id: 'hardly-scarcely-when', meaning: 'Vừa mới... thì...', usage: 'Đồng nghĩa với "No sooner... than..." ở trên (cùng đảo ngữ, cùng dùng quá khứ hoàn thành) nhưng LUÔN đi với "when" (không đi với "than").', example: "Hardly had she spoken when the phone rang.", blank: "Hardly" },
                    { term: 'Rather... than...', grade: 11, id: 'rather-than', meaning: 'Thích cái này hơn cái kia / Hơn là...', usage: 'So sánh sự ưu tiên giữa hai lựa chọn.', example: "I would rather read a book than watch TV.", blank: "rather" },
                    { term: 'Just as... so...', grade: 11, id: 'just-as-so', meaning: 'Giống như... thì...', usage: 'So sánh sự tương đồng.', example: "I love football, so does my brother.", blank: "so" },
                ]
            },
            {
                key: 'subordinating',
                title: 'Liên từ phụ thuộc (Subordinating Conjunctions)',
                note: 'Đa số đứng đầu mệnh đề phụ thuộc, theo sau là 1 MỆNH ĐỀ ĐẦY ĐỦ (S + V) — nhãn "S + V" ở mỗi liên từ. Riêng vài cụm GIỚI TỪ có nghĩa tương đương (despite, because of, thanks to...) theo sau KHÔNG PHẢI mệnh đề mà là DANH TỪ/CỤM DANH TỪ hoặc V-ing — nhãn "N / V-ing" — dễ nhầm với liên từ cùng nghĩa nên xếp riêng để so sánh.',
                subgroups: [
                    {
                        key: 'time', title: 'Thời gian (Time)',
                        items: [
                            { term: 'When', grade: 4, id: 'when', structure: 'clause', meaning: 'khi', usage: 'Diễn tả 1 thời điểm/hành động xảy ra (thường xen vào hành động khác đang diễn ra).', example: "She called me when I was still at work.", blank: "when" },
                            { term: 'While = Whilst', grade: 6, id: 'while-whilst', structure: 'clause', meaning: 'trong khi ("whilst" là cách viết trang trọng/kiểu Anh-Anh của "while")', usage: 'Diễn tả hành động đang diễn ra kéo dài (thường dùng thì tiếp diễn) trong khi hành động khác xảy ra.', example: "While/Whilst I was cooking dinner, my sister set the table.", blank: "While/Whilst" },
                            { term: 'Before / After', grade: 4, id: 'before-after', structure: 'clause', meaning: 'trước khi, sau khi', usage: 'Diễn tả thứ tự trước sau của hành động.', example: "Please wash your hands before you eat.", blank: "before" },
                            { term: 'Until / Till', grade: 6, id: 'until-till', structure: 'clause', meaning: 'cho đến khi', usage: '', example: "We waited until the rain stopped.", blank: "until" },
                            { term: 'As soon as / As', grade: 7, id: 'as-soon-as', structure: 'clause', meaning: 'ngay khi, khi', usage: 'Diễn tả sự nối tiếp của hành động.', example: "Call me as soon as you arrive.", blank: "as soon as" },
                            { term: 'Since', grade: 8, id: 'since-time', structure: 'clause', meaning: 'từ khi', usage: 'Thường đi kèm với các thì hoàn thành.', example: "I have known him since we were in high school.", blank: "since" },
                        ]
                    },
                    {
                        key: 'reason', title: 'Nguyên nhân (Reason)',
                        items: [
                            { term: 'Because', grade: 4, id: 'because', structure: 'clause', meaning: 'bởi vì, do', usage: 'Giải thích lý do xảy ra sự việc ở mệnh đề chính. Theo sau là MỆNH ĐỀ (S + V).', example: "Because it was raining heavily, the match was canceled.", blank: "Because" },
                            { term: 'Because = As = Since = For', grade: 7, id: 'because-as-since-for', structure: 'clause', meaning: 'bởi vì, do (4 từ đồng nghĩa)', usage: '4 liên từ đồng nghĩa, theo sau là MỆNH ĐỀ (S + V) — dùng thay thế lẫn nhau được. Riêng "for" chỉ đứng GIỮA câu, sau dấu phẩy (không đứng đầu câu như 3 từ kia).', example: "The match was canceled, because/since/as/for it was raining heavily.", blank: "because/since/as/for" },
                            { term: 'Because of = Owing to', grade: 7, id: 'because-of-owing-to', structure: 'phrase', meaning: 'bởi vì, do (2 cụm đồng nghĩa)', usage: 'Là GIỚI TỪ (không phải liên từ) — theo sau là DANH TỪ/CỤM DANH TỪ hoặc V-ing, KHÔNG PHẢI mệnh đề — khác với "because/since/as/for" ở trên.', example: "Because of/Owing to the heavy rain, the match was canceled.", blank: "Because of/Owing to" },
                            { term: 'Thanks to', grade: 8, id: 'thanks-to', structure: 'phrase', meaning: 'nhờ có (thường mang nghĩa TÍCH CỰC)', usage: 'Cũng là GIỚI TỪ, theo sau là DANH TỪ/CỤM DANH TỪ hoặc V-ing — khác "because of/owing to" ở chỗ thường chỉ dùng khi nguyên nhân mang lại KẾT QUẢ TỐT.', example: "Thanks to her hard work, she passed the exam easily.", blank: "Thanks to" },
                            { term: 'Now that = Seeing that = Owing to the fact that = Because', grade: 12, id: 'now-seeing-owing-because', structure: 'clause', meaning: 'vì giờ đây, xét thấy, bởi vì (đồng nghĩa trang trọng của "because")', usage: '4 từ/cụm đồng nghĩa nêu lý do, theo sau là MỆNH ĐỀ (S + V) — dùng thay thế lẫn nhau được.', example: "Now that/Seeing that/Owing to the fact that/Because the exam is over, we can relax.", blank: "now that/seeing that/owing to the fact that/because" },
                        ]
                    },
                    {
                        key: 'result-purpose', title: 'Kết quả và mục đích (Result & Purpose)',
                        items: [
                            { term: 'So that / In order that', grade: 8, id: 'so-that-in-order-that', structure: 'clause', meaning: 'để, để mà', usage: 'Chỉ mục đích của hành động.', example: "Speak louder so that everyone can hear you.", blank: "so that" },
                            { term: 'So... that / Such... that', grade: 8, id: 'so-that-result', structure: 'clause', meaning: 'quá... đến nỗi mà', usage: 'Chỉ kết quả của một tính chất hoặc sự việc.', example: "The box was so heavy that I couldn't lift it.", blank: "so" },
                            { term: 'Lest / For fear that', grade: 12, id: 'lest-for-fear-that', structure: 'clause', meaning: 'vì e rằng, sợ rằng', usage: 'Thường đi với động từ nguyên mẫu hoặc "should".', example: "She tied the dog strictly lest it should run away.", blank: "lest" },
                        ]
                    },
                    {
                        key: 'concession-contrast', title: 'Nhượng bộ và tương phản (Concession & Contrast)',
                        items: [
                            { term: 'Although = Though = Even though = Even if', grade: 8, id: 'although-though-even-though-even-if', structure: 'clause', meaning: 'mặc dù, ngay cả khi (4 từ đồng nghĩa)', usage: 'Theo sau là MỆNH ĐỀ (S + V). Lưu ý nhỏ: "even if" thường nhấn mạnh yếu tố GIẢ ĐỊNH/CHƯA CHẮC CHẮN, còn "although/though/even though" nhấn mạnh SỰ THẬT đã xảy ra — nhưng cả 4 đều diễn tả ý nhượng bộ và dùng thay thế lẫn nhau được ở mức cơ bản.', example: "Although/Though/Even though/Even if she was tired, she kept working.", blank: "although/though/even though/even if" },
                            { term: 'While / Whereas', grade: 7, id: 'while-whereas', structure: 'clause', meaning: 'trong khi, trái lại', usage: 'Nhấn mạnh sự trái ngược, khác biệt giữa hai chủ thể.', example: "She likes tea, whereas her husband prefers coffee.", blank: "whereas" },
                            { term: 'Despite = In spite of', grade: 10, id: 'despite-in-spite-of', structure: 'phrase', meaning: 'mặc dù (2 cụm đồng nghĩa)', usage: 'Là GIỚI TỪ (không phải liên từ) — theo sau là DANH TỪ/CỤM DANH TỪ hoặc V-ing, KHÔNG PHẢI mệnh đề — khác với "although/though" ở trên.', example: "Despite/In spite of the heavy rain, they continued the match.", blank: "Despite/In spite of" },
                            { term: 'Despite the fact that = In spite of the fact that', grade: 11, id: 'despite-the-fact-that', structure: 'clause', meaning: 'mặc dù (thực tế là...)', usage: 'Vẫn bắt nguồn từ giới từ nhưng thêm "the fact that" nên theo sau là MỆNH ĐỀ ĐẦY ĐỦ (S + V), dùng thay thế được cho "despite/in spite of" khi muốn giữ nguyên 1 mệnh đề mà không phải rút gọn thành cụm từ.', example: "Despite the fact that/In spite of the fact that it was raining heavily, they continued the match.", blank: "Despite the fact that/In spite of the fact that" },
                        ]
                    },
                    {
                        key: 'condition', title: 'Điều kiện (Condition)',
                        items: [
                            { term: 'If', grade: 6, id: 'if', structure: 'clause', meaning: 'nếu', usage: 'Dùng trong câu điều kiện (loại 1).', example: "If you study hard, you will pass the exam.", blank: "If" },
                            { term: 'Unless', grade: 8, id: 'unless', structure: 'clause', meaning: 'trừ phi, nếu không', usage: 'Tương đương với "If... not".', example: "You won't succeed unless you try.", blank: "unless" },
                            { term: 'As long as = Provided that = Providing that', grade: 10, id: 'as-long-as-provided-that', structure: 'clause', meaning: 'miễn là (3 từ đồng nghĩa)', usage: 'Dùng thay thế lẫn nhau được.', example: "As long as/Provided that/Providing that you drive carefully, you can borrow my car.", blank: "as long as/provided that/providing that" },
                            { term: 'In case', grade: 10, id: 'in-case', structure: 'clause', meaning: 'phòng khi', usage: '', example: "Take an umbrella in case it rains.", blank: "in case" },
                            { term: 'Supposing (that) = Assuming (that) = If (câu điều kiện loại 2/3)', grade: 12, id: 'supposing-assuming', structure: 'clause', meaning: 'giả sử như — cách nói trang trọng thay cho "if" ở câu điều kiện loại 2/3 (giả định KHÔNG có thật)', usage: 'CHỈ thay thế được "if" ở loại 2/3 — KHÔNG dùng thay "if" ở loại 1 (xem mục "If" riêng, dùng cho loại 1).', example: "If/Supposing/Assuming you won a million dollars, what would you do?", blank: "if/supposing/assuming" },
                        ]
                    },
                    {
                        key: 'other', title: 'Cách thức, Nơi chốn, So sánh',
                        items: [
                            { term: 'Than', grade: 5, id: 'than', structure: 'clause', meaning: 'hơn', usage: 'Dùng trong câu so sánh.', example: "She is taller than I am.", blank: "than" },
                            { term: 'Where / Wherever', grade: 7, id: 'where-wherever', structure: 'clause', meaning: 'nơi mà, bất cứ nơi nào', usage: 'Chỉ nơi chốn.', example: "I will follow you wherever you go.", blank: "wherever" },
                            { term: 'As if / As though', grade: 11, id: 'as-if-as-though', structure: 'clause', meaning: 'như thể là', usage: 'Chỉ cách thức.', example: "He acts as if he were the boss.", blank: "as if" },
                        ]
                    },
                ]
            },
            {
                key: 'adverbial',
                title: 'Trạng từ liên kết (Conjunctive Adverbs)',
                note: 'Nối các câu/mệnh đề độc lập giống liên từ, nhưng CÁCH CHẤM CÂU KHÁC BIỆT (thường đứng sau dấu chấm/dấu chấm phẩy, trước dấu phẩy) — nhóm hay bị nhầm với liên từ thông thường.',
                subgroups: [
                    {
                        key: 'addition', title: 'Chỉ sự thêm vào',
                        items: [
                            { term: 'Moreover = Furthermore = Additionally = Besides = In addition', grade: 10, id: 'moreover-furthermore-additionally-besides', meaning: 'hơn nữa, thêm vào đó (5 từ đồng nghĩa)', usage: 'Dùng thay thế lẫn nhau được — đứng đầu câu/mệnh đề mới, có dấu phẩy theo sau.', example: "The hotel is cheap; moreover/furthermore/additionally/besides/in addition, it is close to the beach.", blank: "moreover/furthermore/additionally/besides/in addition" },
                        ]
                    },
                    {
                        key: 'contrast', title: 'Chỉ sự tương phản',
                        items: [
                            { term: 'However = Nevertheless = Nonetheless = On the other hand', grade: 10, id: 'however-nevertheless-nonetheless-onhand', meaning: 'tuy nhiên, dẫu vậy, mặt khác (4 từ đồng nghĩa)', usage: 'Dùng thay thế lẫn nhau được — đứng đầu câu/mệnh đề mới, có dấu phẩy theo sau.', example: "The test was hard; however/nevertheless/nonetheless/on the other hand, most students passed.", blank: "however/nevertheless/nonetheless/on the other hand" },
                            { term: 'Alternatively', grade: 10, id: 'alternatively', meaning: 'thay vào đó', usage: 'Đưa ra một PHƯƠNG ÁN KHÁC để lựa chọn — khác "however" (không phải sự tương phản mà là 1 lựa chọn thay thế).', example: "You can take the bus; alternatively, you can walk.", blank: "alternatively" },
                        ]
                    },
                    {
                        key: 'result', title: 'Chỉ kết quả',
                        items: [
                            { term: 'Therefore = Consequently = As a result = Thus', grade: 10, id: 'therefore-consequently-as-a-result-thus', meaning: 'vì vậy, do đó (4 từ đồng nghĩa)', usage: 'Dùng thay thế lẫn nhau được — đứng đầu câu/mệnh đề mới, có dấu phẩy theo sau.', example: "He didn't study; therefore/consequently/as a result/thus, he failed the test.", blank: "therefore/consequently/as a result/thus" },
                        ]
                    },
                    {
                        key: 'neg-condition', title: 'Chỉ điều kiện phủ định',
                        items: [
                            { term: 'Otherwise', grade: 10, id: 'otherwise', meaning: 'nếu không thì', usage: '', example: "Hurry up, otherwise you will miss the bus.", blank: "otherwise" },
                        ]
                    },
                    {
                        key: 'time', title: 'Chỉ thời gian',
                        items: [
                            { term: 'Meanwhile', grade: 10, id: 'meanwhile', meaning: 'trong khi đó', usage: '', example: "She was cooking; meanwhile, he set the table.", blank: "meanwhile" },
                            { term: 'Subsequently', grade: 10, id: 'subsequently', meaning: 'sau đó', usage: '', example: "He finished his studies; subsequently, he found a good job.", blank: "subsequently" },
                        ]
                    },
                ]
            },
        ];

        // [MỚI] Ngân hàng đề luyện tập — 100 câu trắc nghiệm (CONJ_MC_BANK) + 100 câu điền
        // từ không gợi ý tiếng Việt (CONJ_FILL_BANK), độc lập với ví dụ tham khảo ở CONJ_DATA
        // (câu khác nhau để tránh học vẹt). "id" khớp với "id" của liên từ trong CONJ_DATA để
        // lọc theo khối lớp + để tính điểm/ưu tiên theo từng liên từ. "blank" có thể là NHIỀU
        // từ đồng nghĩa cách nhau bởi "/" — điền ĐÚNG 1 trong các từ đó vẫn được tính đúng ở
        // câu điền từ (xem conjCheckFillAnswer() bên dưới).
        const CONJ_VI_TRANSLATIONS = Object.freeze(
            {
                "She bought apples and bananas at the market.": "Cô ấy đã mua táo và chuối ở chợ.",
                "Do you want rice or noodles for lunch?": "Bạn muốn ăn cơm hay mì vào bữa trưa?",
                "The movie was long, but it was very interesting.": "Bộ phim khá dài, nhưng rất thú vị.",
                "He was very tired, so he went to bed early.": "Anh ấy rất mệt, vì vậy anh ấy đi ngủ sớm.",
                "She stayed at home, for she had a bad cold.": "Cô ấy ở nhà vì bị cảm lạnh nặng.",
                "My father doesn't smoke, nor does he drink alcohol.": "Bố tôi không hút thuốc, cũng không uống rượu bia.",
                "The exam was difficult, yet most students passed it.": "Bài kiểm tra rất khó, nhưng hầu hết học sinh đều vượt qua.",
                "The house looks old, yet it is very comfortable inside.": "Ngôi nhà trông cũ kỹ, nhưng bên trong lại rất thoải mái.",
                "This restaurant serves both Vietnamese and Italian food.": "Nhà hàng này phục vụ cả món Việt Nam lẫn món Ý.",
                "Both my parents and my sister enjoy hiking.": "Cả bố mẹ tôi và chị/em gái tôi đều thích đi bộ đường dài.",
                "This laptop is as expensive as that one.": "Chiếc máy tính xách tay này đắt ngang chiếc kia.",
                "He runs as fast as a professional athlete.": "Anh ấy chạy nhanh như một vận động viên chuyên nghiệp.",
                "I enjoy outdoor activities such as hiking and cycling.": "Tôi thích các hoạt động ngoài trời như đi bộ đường dài và đạp xe.",
                "Some countries, such as Japan and Korea, have advanced technology.": "Một số quốc gia, chẳng hạn như Nhật Bản và Hàn Quốc, có công nghệ tiên tiến.",
                "You can choose either the blue shirt or the red one.": "Bạn có thể chọn chiếc áo màu xanh hoặc chiếc áo màu đỏ.",
                "We can meet either on Monday or on Tuesday.": "Chúng ta có thể gặp nhau vào thứ Hai hoặc thứ Ba.",
                "Neither the teacher nor the students were late.": "Cả giáo viên lẫn học sinh đều không đến muộn.",
                "She has neither time nor money to travel.": "Cô ấy không có cả thời gian lẫn tiền bạc để đi du lịch.",
                "She is not only smart but also very kind.": "Cô ấy không chỉ thông minh mà còn rất tốt bụng.",
                "The trip was not only fun but also educational.": "Chuyến đi không chỉ vui mà còn mang tính giáo dục.",
                "I'm not sure whether to accept the job or not.": "Tôi không chắc mình có nên nhận công việc đó hay không.",
                "Please tell me whether you agree or disagree.": "Vui lòng cho tôi biết bạn đồng ý hay không đồng ý.",
                "No sooner had the bell rung than the students rushed out.": "Chuông vừa reo thì học sinh đã ùa ra ngoài.",
                "No sooner had she finished her homework than her friend called.": "Cô ấy vừa làm xong bài tập về nhà thì bạn cô ấy gọi điện.",
                "Hardly had she left when it began to rain.": "Cô ấy vừa rời đi thì trời bắt đầu mưa.",
                "Hardly had the game started when the power went out.": "Trận đấu vừa bắt đầu thì điện bị mất.",
                "I would rather walk than take the bus.": "Tôi thích đi bộ hơn là đi xe buýt.",
                "She would rather study alone than in a group.": "Cô ấy thích học một mình hơn là học theo nhóm.",
                "Just as plants need water, so humans need food.": "Cũng như cây cối cần nước, con người cũng cần thức ăn.",
                "Just as a good teacher inspires students, so a good leader inspires a team.": "Cũng như giáo viên giỏi truyền cảm hứng cho học sinh, người lãnh đạo giỏi cũng truyền cảm hứng cho đội nhóm.",
                "While I was cooking dinner, my sister set the table.": "Trong khi tôi đang nấu bữa tối, chị/em gái tôi bày bàn ăn.",
                "She called me when I was still at work.": "Cô ấy gọi cho tôi khi tôi vẫn còn đang ở chỗ làm.",
                "Before you leave the house, turn off the lights.": "Trước khi rời khỏi nhà, hãy tắt đèn.",
                "We went for a walk after we had dinner.": "Chúng tôi đi dạo sau khi ăn tối.",
                "Please wait here until I come back.": "Vui lòng đợi ở đây cho đến khi tôi quay lại.",
                "They danced until the music stopped.": "Họ nhảy múa cho đến khi nhạc dừng lại.",
                "I will call you as soon as I land.": "Tôi sẽ gọi cho bạn ngay khi máy bay hạ cánh.",
                "As soon as the rain stopped, the children went outside to play.": "Ngay khi mưa tạnh, bọn trẻ ra ngoài chơi.",
                "I haven't seen him since last summer.": "Tôi đã không gặp anh ấy kể từ mùa hè năm ngoái.",
                "She has lived in Hanoi since she was born.": "Cô ấy đã sống ở Hà Nội từ khi sinh ra.",
                "Because it was so cold, we stayed indoors all day.": "Vì trời quá lạnh nên chúng tôi ở trong nhà suốt cả ngày.",
                "She was punished because she came to school late.": "Cô ấy bị phạt vì đi học muộn.",
                "The children stayed inside, because/since/as/for it was raining heavily.": "Bọn trẻ ở trong nhà vì trời đang mưa rất to.",
                "He couldn't attend the meeting, because/since/as/for he was sick.": "Anh ấy không thể tham dự cuộc họp vì bị ốm.",
                "The flight was delayed because of/owing to the storm.": "Chuyến bay bị hoãn do cơn bão.",
                "Because of/Owing to the traffic jam, we arrived late.": "Vì tình trạng tắc đường, chúng tôi đã đến muộn.",
                "Thanks to modern technology, we can communicate instantly.": "Nhờ công nghệ hiện đại, chúng ta có thể liên lạc ngay lập tức.",
                "She recovered quickly thanks to the doctor's excellent care.": "Cô ấy hồi phục nhanh chóng nhờ sự chăm sóc tận tình của bác sĩ.",
                "Now that you have a driving license, you can drive alone.": "Giờ đây khi đã có bằng lái xe, bạn có thể tự lái xe.",
                "Now that the exam is over, we can relax.": "Giờ đây khi kỳ thi đã kết thúc, chúng ta có thể thư giãn.",
                "Seeing that he apologized, I decided to forgive him.": "Thấy anh ấy đã xin lỗi, tôi quyết định tha thứ cho anh ấy.",
                "Seeing that the shop was closed, we went elsewhere.": "Thấy cửa hàng đã đóng cửa, chúng tôi đi nơi khác.",
                "She saves money every month so that she can travel abroad.": "Cô ấy tiết kiệm tiền mỗi tháng để có thể đi du lịch nước ngoài.",
                "He studies hard so that he can pass the exam.": "Anh ấy học chăm chỉ để có thể vượt qua kỳ thi.",
                "The music was so loud that we couldn't sleep.": "Nhạc to đến mức chúng tôi không thể ngủ được.",
                "It was so cold that the lake froze.": "Trời lạnh đến mức hồ nước đóng băng.",
                "He whispered lest someone might hear him.": "Anh ấy thì thầm vì sợ ai đó nghe thấy.",
                "She locked the door lest a thief should break in.": "Cô ấy khóa cửa vì sợ kẻ trộm đột nhập.",
                "Although it was raining, they went for a walk.": "Mặc dù trời đang mưa, họ vẫn đi dạo.",
                "She passed the exam though she hadn't studied much.": "Cô ấy đã vượt qua kỳ thi mặc dù không học nhiều.",
                "My brother loves sports, whereas I prefer reading.": "Anh/em trai tôi thích thể thao, trong khi tôi thích đọc sách hơn.",
                "The north has cold winters, whereas the south stays warm.": "Miền Bắc có mùa đông lạnh, trong khi miền Nam vẫn ấm áp.",
                "Even though she was scared, she jumped into the pool.": "Mặc dù sợ hãi, cô ấy vẫn nhảy xuống hồ bơi.",
                "He kept smiling even though he had failed the test.": "Anh ấy vẫn tiếp tục mỉm cười mặc dù đã trượt bài kiểm tra.",
                "I will go to the beach even if it rains.": "Tôi vẫn sẽ đi biển ngay cả khi trời mưa.",
                "She won't change her mind even if you beg her.": "Cô ấy sẽ không đổi ý ngay cả khi bạn cầu xin.",
                "Despite/In spite of the heavy traffic, we arrived on time.": "Mặc dù giao thông đông đúc, chúng tôi vẫn đến đúng giờ.",
                "She stayed calm despite/in spite of the pressure.": "Cô ấy vẫn bình tĩnh bất chấp áp lực.",
                "Despite the fact that/In spite of the fact that it was raining heavily, the game continued.": "Mặc dù trời mưa rất to, trận đấu vẫn tiếp tục.",
                "She succeeded despite the fact that/in spite of the fact that she had very little experience.": "Cô ấy đã thành công mặc dù có rất ít kinh nghiệm.",
                "If you heat ice, it melts.": "Nếu bạn làm nóng nước đá, nó sẽ tan chảy.",
                "You will catch a cold if you don't wear a coat.": "Bạn sẽ bị cảm lạnh nếu không mặc áo khoác.",
                "You can't enter unless you have a ticket.": "Bạn không thể vào nếu không có vé.",
                "I won't go unless you come with me.": "Tôi sẽ không đi trừ khi bạn đi cùng tôi.",
                "You may borrow my bike as long as you return it today.": "Bạn có thể mượn xe đạp của tôi miễn là bạn trả lại nó trong hôm nay.",
                "Provided that you follow the rules, you can join the club.": "Miễn là bạn tuân thủ các quy tắc, bạn có thể tham gia câu lạc bộ.",
                "Bring a jacket in case it gets cold.": "Hãy mang theo áo khoác phòng khi trời trở lạnh.",
                "In case you need help, just call me.": "Nếu cần giúp đỡ, cứ gọi cho tôi.",
                "Supposing you won a million dollars, what would you do?": "Giả sử bạn thắng một triệu đô la, bạn sẽ làm gì?",
                "Assuming the bus is late, we might miss the train.": "Giả sử xe buýt đến muộn, chúng ta có thể lỡ chuyến tàu.",
                "This book is more interesting than the last one.": "Cuốn sách này thú vị hơn cuốn trước.",
                "She sings better than anyone else in the class.": "Cô ấy hát hay hơn bất kỳ ai khác trong lớp.",
                "Wherever you go, I will follow you.": "Bạn đi đâu, tôi cũng sẽ theo bạn.",
                "This is the park where we used to play.": "Đây là công viên nơi chúng tôi từng chơi.",
                "She talks as if she knows everything.": "Cô ấy nói chuyện như thể biết mọi thứ.",
                "He looked at me as though he had seen a ghost.": "Anh ấy nhìn tôi như thể vừa nhìn thấy ma.",
                "The restaurant has great food; moreover/furthermore/additionally/besides, the service is excellent.": "Nhà hàng có đồ ăn rất ngon; hơn nữa, dịch vụ cũng xuất sắc.",
                "The plan is cheap; moreover/furthermore/additionally/besides, it doesn't take much time.": "Kế hoạch này rẻ; hơn nữa, nó không mất nhiều thời gian.",
                "It was raining; however/nevertheless/nonetheless, they continued the trip.": "Trời đang mưa; tuy nhiên, họ vẫn tiếp tục chuyến đi.",
                "He was exhausted; however/nevertheless/nonetheless, he finished the race.": "Anh ấy kiệt sức; tuy nhiên, anh ấy vẫn hoàn thành cuộc đua.",
                "Living in the city is exciting; on the other hand, it can be noisy.": "Sống ở thành phố rất thú vị; mặt khác, nơi đây có thể khá ồn ào.",
                "Studying abroad is expensive; on the other hand, it offers great opportunities.": "Du học rất tốn kém; mặt khác, nó mang lại nhiều cơ hội tuyệt vời.",
                "You could take a taxi; alternatively, you could walk.": "Bạn có thể đi taxi; hoặc bạn cũng có thể đi bộ.",
                "We could eat at home; alternatively, we could order delivery.": "Chúng ta có thể ăn ở nhà; hoặc có thể gọi đồ ăn giao đến.",
                "He missed the bus; therefore/consequently/as a result/thus, he was late for work.": "Anh ấy lỡ xe buýt; do đó, anh ấy đến nơi làm việc muộn.",
                "The company lost money; therefore/consequently/as a result/thus, many workers were laid off.": "Công ty thua lỗ; do đó, nhiều công nhân đã bị cho thôi việc.",
                "Study hard, otherwise you will fail the exam.": "Hãy học chăm chỉ, nếu không bạn sẽ trượt kỳ thi.",
                "She was doing homework; meanwhile, her brother was watching TV.": "Cô ấy đang làm bài tập về nhà; trong khi đó, anh/em trai cô ấy đang xem TV.",
                "The chef prepared the main course; meanwhile, the waiter set the tables.": "Đầu bếp chuẩn bị món chính; trong khi đó, người phục vụ sắp xếp bàn ăn.",
                "He passed the interview; subsequently, he was offered the job.": "Anh ấy vượt qua buổi phỏng vấn; sau đó, anh ấy được mời nhận công việc.",
                "My brother and I go to the same school.": "Anh/em trai tôi và tôi học cùng một trường.",
                "You can pay by cash or by card.": "Bạn có thể thanh toán bằng tiền mặt hoặc bằng thẻ.",
                "She tried her best, but she still failed the test.": "Cô ấy đã cố gắng hết sức, nhưng vẫn trượt bài kiểm tra.",
                "The shop was closed, so we went home.": "Cửa hàng đã đóng cửa, vì vậy chúng tôi về nhà.",
                "He apologized, for he knew he was wrong.": "Anh ấy xin lỗi vì biết mình đã sai.",
                "She didn't call me, nor did she send a message.": "Cô ấy không gọi cho tôi, cũng không gửi tin nhắn.",
                "He is very rich, yet he lives a simple life.": "Anh ấy rất giàu, nhưng lại sống một cuộc sống giản dị.",
                "She apologized, yet he still refused to forgive her.": "Cô ấy đã xin lỗi, nhưng anh ấy vẫn từ chối tha thứ cho cô ấy.",
                "The hotel is both comfortable and affordable.": "Khách sạn vừa thoải mái vừa có giá phải chăng.",
                "She can speak both English and French fluently.": "Cô ấy có thể nói thành thạo cả tiếng Anh và tiếng Pháp.",
                "My house is as big as yours.": "Nhà tôi to bằng nhà bạn.",
                "The soup wasn't as spicy as I expected.": "Món súp không cay như tôi mong đợi.",
                "He collects vintage items such as old coins and stamps.": "Anh ấy sưu tầm đồ xưa như tiền xu và tem cũ.",
                "We need basic supplies such as pens and notebooks.": "Chúng ta cần những vật dụng cơ bản như bút và vở.",
                "Either Tom or his brother will pick you up.": "Hoặc Tom hoặc anh/em trai của cậu ấy sẽ đến đón bạn.",
                "You can have either tea or coffee.": "Bạn có thể chọn trà hoặc cà phê.",
                "The food was neither tasty nor cheap.": "Món ăn không ngon mà cũng chẳng rẻ.",
                "I can neither swim nor dive well.": "Tôi không biết bơi cũng không lặn giỏi.",
                "He can not only sing but also dance well.": "Anh ấy không chỉ hát hay mà còn nhảy giỏi.",
                "This app is not only free but also easy to use.": "Ứng dụng này không chỉ miễn phí mà còn dễ sử dụng.",
                "It doesn't matter whether we win or lose.": "Dù thắng hay thua cũng không quan trọng.",
                "She asked whether the store was open or closed.": "Cô ấy hỏi cửa hàng đang mở cửa hay đã đóng cửa.",
                "No sooner had he sat down than the phone rang.": "Anh ấy vừa ngồi xuống thì điện thoại reo.",
                "No sooner had we arrived than it started to snow.": "Chúng tôi vừa đến nơi thì tuyết bắt đầu rơi.",
                "Hardly had I opened the door when the dog ran out.": "Tôi vừa mở cửa thì con chó chạy vụt ra ngoài.",
                "Hardly had he arrived when the meeting ended.": "Anh ấy vừa đến nơi thì cuộc họp kết thúc.",
                "He would rather stay home than go to the party.": "Anh ấy thích ở nhà hơn là đi dự tiệc.",
                "They would rather save money than spend it on clothes.": "Họ thích tiết kiệm tiền hơn là tiêu tiền vào quần áo.",
                "Just as fish need water to live, so plants need sunlight.": "Cũng như cá cần nước để sống, cây cối cũng cần ánh sáng mặt trời.",
                "Just as birds fly south in winter, so tourists travel to warmer places.": "Cũng như chim bay về phương Nam vào mùa đông, du khách cũng đi đến những nơi ấm áp hơn.",
                "While he was reading, his phone kept ringing.": "Trong khi anh ấy đang đọc sách, điện thoại liên tục đổ chuông.",
                "I met her when I was traveling in Japan.": "Tôi gặp cô ấy khi đang du lịch ở Nhật Bản.",
                "Before she goes to bed, she always reads a book.": "Trước khi đi ngủ, cô ấy luôn đọc sách.",
                "He called his mother after he landed at the airport.": "Anh ấy gọi cho mẹ sau khi hạ cánh xuống sân bay.",
                "She won't leave until she finishes her work.": "Cô ấy sẽ không rời đi cho đến khi hoàn thành công việc.",
                "We stayed at the party until it got dark.": "Chúng tôi ở lại bữa tiệc cho đến khi trời tối.",
                "She started crying as soon as she heard the news.": "Cô ấy bắt đầu khóc ngay khi nghe tin.",
                "As soon as he finishes his homework, he can watch TV.": "Ngay khi hoàn thành bài tập về nhà, cậu ấy có thể xem TV.",
                "We have been friends since we were in primary school.": "Chúng tôi đã là bạn từ khi còn học tiểu học.",
                "He hasn't eaten anything since breakfast.": "Anh ấy chưa ăn gì kể từ bữa sáng.",
                "Because he studied hard, he got excellent results.": "Vì học chăm chỉ nên anh ấy đạt kết quả xuất sắc.",
                "The trip was canceled because the weather was too bad.": "Chuyến đi bị hủy vì thời tiết quá xấu.",
                "We postponed the trip, because/since/as/for the weather forecast was bad.": "Chúng tôi hoãn chuyến đi vì dự báo thời tiết không tốt.",
                "She left early, because/since/as/for she had another appointment.": "Cô ấy rời đi sớm vì có một cuộc hẹn khác.",
                "The match was postponed because of/owing to heavy rain.": "Trận đấu bị hoãn do mưa lớn.",
                "Because of/Owing to his hard work, the project succeeded.": "Nhờ sự chăm chỉ của anh ấy, dự án đã thành công.",
                "Thanks to your help, I finished the project on time.": "Nhờ sự giúp đỡ của bạn, tôi đã hoàn thành dự án đúng hạn.",
                "The team won the match thanks to their captain's great effort.": "Đội đã thắng trận đấu nhờ nỗ lực tuyệt vời của đội trưởng.",
                "Now that she has graduated, she is looking for a job.": "Giờ đây khi đã tốt nghiệp, cô ấy đang tìm việc.",
                "Now that we live closer, we can meet more often.": "Giờ đây khi sống gần nhau hơn, chúng ta có thể gặp nhau thường xuyên hơn.",
                "Seeing that she was busy, I didn't want to disturb her.": "Thấy cô ấy đang bận, tôi không muốn làm phiền.",
                "Seeing that the roads were flooded, they canceled the trip.": "Thấy đường bị ngập, họ đã hủy chuyến đi.",
                "Please speak slowly so that everyone can understand.": "Vui lòng nói chậm để mọi người có thể hiểu.",
                "I wrote it down so that I wouldn't forget.": "Tôi đã viết nó ra để không quên.",
                "She was so tired that she fell asleep instantly.": "Cô ấy mệt đến mức ngủ thiếp đi ngay lập tức.",
                "The traffic was so bad that we were an hour late.": "Giao thông tệ đến mức chúng tôi đến muộn một tiếng.",
                "They spoke quietly lest they should wake the baby.": "Họ nói nhỏ vì sợ đánh thức em bé.",
                "He saved his documents twice lest his computer should crash.": "Anh ấy lưu tài liệu hai lần vì sợ máy tính bị lỗi.",
                "Although he is young, he is very responsible.": "Mặc dù còn trẻ, anh ấy rất có trách nhiệm.",
                "The food was cold, though it still tasted good.": "Món ăn đã nguội, mặc dù vậy vẫn ngon.",
                "He is very talkative, whereas his sister is quiet.": "Anh ấy rất hay nói, trong khi chị/em gái anh ấy lại trầm tính.",
                "Some people enjoy the countryside, whereas others prefer the city.": "Một số người thích vùng quê, trong khi những người khác thích thành phố.",
                "Even though the traffic was terrible, we arrived on time.": "Mặc dù giao thông rất tệ, chúng tôi vẫn đến đúng giờ.",
                "She forgave him even though he had lied to her.": "Cô ấy đã tha thứ cho anh ấy dù anh ấy đã nói dối cô.",
                "We will finish the project even if it takes all night.": "Chúng tôi sẽ hoàn thành dự án ngay cả khi phải làm cả đêm.",
                "He refuses to apologize even if he is wrong.": "Anh ấy từ chối xin lỗi ngay cả khi mình sai.",
                "Despite/In spite of his young age, he is very mature.": "Mặc dù còn trẻ, anh ấy rất chín chắn.",
                "They finished the race despite/in spite of the strong wind.": "Họ đã hoàn thành cuộc đua bất chấp gió mạnh.",
                "Despite the fact that/In spite of the fact that he was tired, he finished the marathon.": "Mặc dù mệt, anh ấy vẫn hoàn thành cuộc chạy marathon.",
                "They went hiking despite the fact that/in spite of the fact that the weather forecast was bad.": "Họ đi bộ đường dài mặc dù dự báo thời tiết không tốt.",
                "If it rains tomorrow, we will stay home.": "Nếu ngày mai trời mưa, chúng tôi sẽ ở nhà.",
                "She will help you if you ask her.": "Cô ấy sẽ giúp bạn nếu bạn yêu cầu.",
                "We will be late unless we leave now.": "Chúng ta sẽ đến muộn nếu không rời đi ngay.",
                "She won't forgive him unless he apologizes sincerely.": "Cô ấy sẽ không tha thứ cho anh ấy trừ khi anh ấy chân thành xin lỗi.",
                "I don't mind waiting as long as you're not too long.": "Tôi không ngại chờ miễn là bạn không để tôi đợi quá lâu.",
                "Provided that the weather is good, we will go camping.": "Miễn là thời tiết đẹp, chúng tôi sẽ đi cắm trại.",
                "She keeps a spare key in case she loses hers.": "Cô ấy giữ chìa khóa dự phòng phòng khi làm mất chìa khóa của mình.",
                "In case the plan fails, we should have a backup.": "Phòng khi kế hoạch thất bại, chúng ta nên có phương án dự phòng.",
                "Supposing you failed the exam, would you try again?": "Giả sử bạn trượt kỳ thi, bạn có thử lại không?",
                "Assuming everything goes well, we'll finish by Friday.": "Nếu mọi việc diễn ra suôn sẻ, chúng ta sẽ hoàn thành trước thứ Sáu.",
                "My phone is newer than yours.": "Điện thoại của tôi mới hơn điện thoại của bạn.",
                "It took longer than we expected.": "Việc đó mất nhiều thời gian hơn chúng tôi dự kiến.",
                "You can sit wherever you like.": "Bạn có thể ngồi ở bất cứ nơi nào bạn thích.",
                "This is the school where I studied as a child.": "Đây là ngôi trường nơi tôi từng học khi còn nhỏ.",
                "It sounds as if you had a great trip.": "Nghe có vẻ như bạn đã có một chuyến đi tuyệt vời.",
                "The dog acted as though it wanted to go outside.": "Con chó hành động như thể nó muốn ra ngoài.",
                "She is talented; moreover/furthermore/additionally/besides, she works very hard.": "Cô ấy tài năng; hơn nữa, cô ấy làm việc rất chăm chỉ.",
                "The house is spacious; moreover/furthermore/additionally/besides, it is close to the city center.": "Ngôi nhà rộng rãi; hơn nữa, nó còn gần trung tâm thành phố.",
                "The plan was risky; however/nevertheless/nonetheless, they decided to try it.": "Kế hoạch đầy rủi ro; tuy nhiên, họ vẫn quyết định thử.",
                "She had no experience; however/nevertheless/nonetheless, she got the job.": "Cô ấy không có kinh nghiệm; tuy nhiên, cô ấy vẫn có được công việc.",
                "He is generous; on the other hand, he can be careless with money.": "Anh ấy hào phóng; mặt khác, anh ấy có thể bất cẩn trong việc tiêu tiền.",
                "The job pays well; on the other hand, the hours are very long.": "Công việc trả lương tốt; mặt khác, giờ làm lại rất dài.",
                "You can pay online; alternatively, you can pay in cash.": "Bạn có thể thanh toán trực tuyến; hoặc bạn cũng có thể thanh toán bằng tiền mặt.",
                "She could study medicine; alternatively, she could study pharmacy.": "Cô ấy có thể học y; hoặc cô ấy có thể học dược.",
                "She didn't study; therefore/consequently/as a result/thus, she failed the test.": "Cô ấy đã không học bài; do đó, cô ấy trượt bài kiểm tra.",
                "The bridge was damaged; therefore/consequently/as a result/thus, traffic was diverted.": "Cây cầu bị hư hại; do đó, giao thông đã được chuyển hướng.",
                "Take an umbrella, otherwise you will get wet.": "Hãy mang theo ô, nếu không bạn sẽ bị ướt.",
                "He was driving to work; meanwhile, his wife was making breakfast.": "Anh ấy đang lái xe đi làm; trong khi đó, vợ anh ấy đang chuẩn bị bữa sáng.",
                "The team practiced hard; meanwhile, their rivals rested.": "Đội đã luyện tập chăm chỉ; trong khi đó, đối thủ của họ nghỉ ngơi.",
                "She finished university; subsequently, she started her own business.": "Cô ấy tốt nghiệp đại học; sau đó, cô ấy bắt đầu công việc kinh doanh riêng."
            }
        );

        const CONJ_MC_BANK = [
            { id: "and", grade: 1, example: "She bought apples and bananas at the market.", blank: "and" },
            { id: "or", grade: 1, example: "Do you want rice or noodles for lunch?", blank: "or" },
            { id: "but", grade: 3, example: "The movie was long, but it was very interesting.", blank: "but" },
            { id: "so", grade: 3, example: "He was very tired, so he went to bed early.", blank: "so" },
            { id: "for", grade: 6, example: "She stayed at home, for she had a bad cold.", blank: "for" },
            { id: "nor", grade: 6, example: "My father doesn't smoke, nor does he drink alcohol.", blank: "nor" },
            { id: "but-yet", grade: 6, example: "The exam was difficult, yet most students passed it.", blank: "yet" },
            { id: "but-yet", grade: 6, example: "The house looks old, yet it is very comfortable inside.", blank: "yet" },
            { id: "both-and", grade: 6, example: "This restaurant serves both Vietnamese and Italian food.", blank: "both" },
            { id: "both-and", grade: 6, example: "Both my parents and my sister enjoy hiking.", blank: "Both" },
            { id: "as-as", grade: 6, example: "This laptop is as expensive as that one.", blank: "as" },
            { id: "as-as", grade: 6, example: "He runs as fast as a professional athlete.", blank: "as" },
            { id: "such-as", grade: 7, example: "I enjoy outdoor activities such as hiking and cycling.", blank: "such as" },
            { id: "such-as", grade: 7, example: "Some countries, such as Japan and Korea, have advanced technology.", blank: "such as" },
            { id: "either-or", grade: 8, example: "You can choose either the blue shirt or the red one.", blank: "either" },
            { id: "either-or", grade: 8, example: "We can meet either on Monday or on Tuesday.", blank: "either" },
            { id: "neither-nor", grade: 8, example: "Neither the teacher nor the students were late.", blank: "Neither" },
            { id: "neither-nor", grade: 8, example: "She has neither time nor money to travel.", blank: "neither" },
            { id: "not-only-but-also", grade: 8, example: "She is not only smart but also very kind.", blank: "not only" },
            { id: "not-only-but-also", grade: 8, example: "The trip was not only fun but also educational.", blank: "not only" },
            { id: "whether-or", grade: 9, example: "I'm not sure whether to accept the job or not.", blank: "whether" },
            { id: "whether-or", grade: 9, example: "Please tell me whether you agree or disagree.", blank: "whether" },
            { id: "no-sooner-than", grade: 11, example: "No sooner had the bell rung than the students rushed out.", blank: "No sooner" },
            { id: "no-sooner-than", grade: 11, example: "No sooner had she finished her homework than her friend called.", blank: "No sooner" },
            { id: "hardly-scarcely-when", grade: 11, example: "Hardly had she left when it began to rain.", blank: "Hardly" },
            { id: "hardly-scarcely-when", grade: 11, example: "Hardly had the game started when the power went out.", blank: "Hardly" },
            { id: "rather-than", grade: 11, example: "I would rather walk than take the bus.", blank: "rather" },
            { id: "rather-than", grade: 11, example: "She would rather study alone than in a group.", blank: "rather" },
            { id: "just-as-so", grade: 11, example: "Just as plants need water, so humans need food.", blank: "Just as" },
            { id: "just-as-so", grade: 11, example: "Just as a good teacher inspires students, so a good leader inspires a team.", blank: "Just as" },
            { id: "while-whilst", grade: 6, example: "While I was cooking dinner, my sister set the table.", blank: "While" },
            { id: "when", grade: 4, example: "She called me when I was still at work.", blank: "when" },
            { id: "before-after", grade: 4, example: "Before you leave the house, turn off the lights.", blank: "Before" },
            { id: "before-after", grade: 4, example: "We went for a walk after we had dinner.", blank: "after" },
            { id: "until-till", grade: 6, example: "Please wait here until I come back.", blank: "until" },
            { id: "until-till", grade: 6, example: "They danced until the music stopped.", blank: "until" },
            { id: "as-soon-as", grade: 7, example: "I will call you as soon as I land.", blank: "as soon as" },
            { id: "as-soon-as", grade: 7, example: "As soon as the rain stopped, the children went outside to play.", blank: "As soon as" },
            { id: "since-time", grade: 8, example: "I haven't seen him since last summer.", blank: "since" },
            { id: "since-time", grade: 8, example: "She has lived in Hanoi since she was born.", blank: "since" },
            { id: "because", grade: 4, example: "Because it was so cold, we stayed indoors all day.", blank: "Because" },
            { id: "because", grade: 4, example: "She was punished because she came to school late.", blank: "because" },
            { id: "because-as-since-for", grade: 7, example: "The children stayed inside, because/since/as/for it was raining heavily.", blank: "because/since/as/for" },
            { id: "because-as-since-for", grade: 7, example: "He couldn't attend the meeting, because/since/as/for he was sick.", blank: "because/since/as/for" },
            { id: "because-of-owing-to", grade: 7, example: "The flight was delayed because of/owing to the storm.", blank: "because of/owing to" },
            { id: "because-of-owing-to", grade: 7, example: "Because of/Owing to the traffic jam, we arrived late.", blank: "Because of/Owing to" },
            { id: "thanks-to", grade: 8, example: "Thanks to modern technology, we can communicate instantly.", blank: "Thanks to" },
            { id: "thanks-to", grade: 8, example: "She recovered quickly thanks to the doctor's excellent care.", blank: "thanks to" },
            { id: "now-seeing-owing-because", grade: 12, example: "Now that you have a driving license, you can drive alone.", blank: "Now that" },
            { id: "now-seeing-owing-because", grade: 12, example: "Now that the exam is over, we can relax.", blank: "Now that" },
            { id: "now-seeing-owing-because", grade: 12, example: "Seeing that he apologized, I decided to forgive him.", blank: "Seeing that" },
            { id: "now-seeing-owing-because", grade: 12, example: "Seeing that the shop was closed, we went elsewhere.", blank: "Seeing that" },
            { id: "so-that-in-order-that", grade: 8, example: "She saves money every month so that she can travel abroad.", blank: "so that" },
            { id: "so-that-in-order-that", grade: 8, example: "He studies hard so that he can pass the exam.", blank: "so that" },
            { id: "so-that-result", grade: 8, example: "The music was so loud that we couldn't sleep.", blank: "so" },
            { id: "so-that-result", grade: 8, example: "It was so cold that the lake froze.", blank: "so" },
            { id: "lest-for-fear-that", grade: 12, example: "He whispered lest someone might hear him.", blank: "lest" },
            { id: "lest-for-fear-that", grade: 12, example: "She locked the door lest a thief should break in.", blank: "lest" },
            { id: "although-though-even-though-even-if", grade: 8, example: "Although it was raining, they went for a walk.", blank: "Although" },
            { id: "although-though-even-though-even-if", grade: 8, example: "She passed the exam though she hadn't studied much.", blank: "though" },
            { id: "while-whereas", grade: 7, example: "My brother loves sports, whereas I prefer reading.", blank: "whereas" },
            { id: "while-whereas", grade: 7, example: "The north has cold winters, whereas the south stays warm.", blank: "whereas" },
            { id: "although-though-even-though-even-if", grade: 8, example: "Even though she was scared, she jumped into the pool.", blank: "Even though" },
            { id: "although-though-even-though-even-if", grade: 8, example: "He kept smiling even though he had failed the test.", blank: "even though" },
            { id: "although-though-even-though-even-if", grade: 8, example: "I will go to the beach even if it rains.", blank: "even if" },
            { id: "although-though-even-though-even-if", grade: 8, example: "She won't change her mind even if you beg her.", blank: "even if" },
            { id: "despite-in-spite-of", grade: 10, example: "Despite/In spite of the heavy traffic, we arrived on time.", blank: "Despite/In spite of" },
            { id: "despite-in-spite-of", grade: 10, example: "She stayed calm despite/in spite of the pressure.", blank: "despite/in spite of" },
            { id: "despite-the-fact-that", grade: 11, example: "Despite the fact that/In spite of the fact that it was raining heavily, the game continued.", blank: "Despite the fact that/In spite of the fact that" },
            { id: "despite-the-fact-that", grade: 11, example: "She succeeded despite the fact that/in spite of the fact that she had very little experience.", blank: "despite the fact that/in spite of the fact that" },
            { id: "if", grade: 6, example: "If you heat ice, it melts.", blank: "If" },
            { id: "if", grade: 6, example: "You will catch a cold if you don't wear a coat.", blank: "if" },
            { id: "unless", grade: 8, example: "You can't enter unless you have a ticket.", blank: "unless" },
            { id: "unless", grade: 8, example: "I won't go unless you come with me.", blank: "unless" },
            { id: "as-long-as-provided-that", grade: 10, example: "You may borrow my bike as long as you return it today.", blank: "as long as" },
            { id: "as-long-as-provided-that", grade: 10, example: "Provided that you follow the rules, you can join the club.", blank: "Provided that" },
            { id: "in-case", grade: 10, example: "Bring a jacket in case it gets cold.", blank: "in case" },
            { id: "in-case", grade: 10, example: "In case you need help, just call me.", blank: "In case" },
            { id: "supposing-assuming", grade: 12, example: "Supposing you won a million dollars, what would you do?", blank: "Supposing" },
            { id: "supposing-assuming", grade: 12, example: "Assuming the bus is late, we might miss the train.", blank: "Assuming" },
            { id: "than", grade: 5, example: "This book is more interesting than the last one.", blank: "than" },
            { id: "than", grade: 5, example: "She sings better than anyone else in the class.", blank: "than" },
            { id: "where-wherever", grade: 7, example: "Wherever you go, I will follow you.", blank: "Wherever" },
            { id: "where-wherever", grade: 7, example: "This is the park where we used to play.", blank: "where" },
            { id: "as-if-as-though", grade: 11, example: "She talks as if she knows everything.", blank: "as if" },
            { id: "as-if-as-though", grade: 11, example: "He looked at me as though he had seen a ghost.", blank: "as though" },
            { id: "moreover-furthermore-additionally-besides", grade: 10, example: "The restaurant has great food; moreover/furthermore/additionally/besides, the service is excellent.", blank: "moreover/furthermore/additionally/besides" },
            { id: "moreover-furthermore-additionally-besides", grade: 10, example: "The plan is cheap; moreover/furthermore/additionally/besides, it doesn't take much time.", blank: "moreover/furthermore/additionally/besides" },
            { id: "however-nevertheless-nonetheless-onhand", grade: 10, example: "It was raining; however/nevertheless/nonetheless, they continued the trip.", blank: "however/nevertheless/nonetheless" },
            { id: "however-nevertheless-nonetheless-onhand", grade: 10, example: "He was exhausted; however/nevertheless/nonetheless, he finished the race.", blank: "however/nevertheless/nonetheless" },
            { id: "however-nevertheless-nonetheless-onhand", grade: 10, example: "Living in the city is exciting; on the other hand, it can be noisy.", blank: "on the other hand" },
            { id: "however-nevertheless-nonetheless-onhand", grade: 10, example: "Studying abroad is expensive; on the other hand, it offers great opportunities.", blank: "on the other hand" },
            { id: "alternatively", grade: 10, example: "You could take a taxi; alternatively, you could walk.", blank: "alternatively" },
            { id: "alternatively", grade: 10, example: "We could eat at home; alternatively, we could order delivery.", blank: "alternatively" },
            { id: "therefore-consequently-as-a-result-thus", grade: 10, example: "He missed the bus; therefore/consequently/as a result/thus, he was late for work.", blank: "therefore/consequently/as a result/thus" },
            { id: "therefore-consequently-as-a-result-thus", grade: 10, example: "The company lost money; therefore/consequently/as a result/thus, many workers were laid off.", blank: "therefore/consequently/as a result/thus" },
            { id: "otherwise", grade: 10, example: "Study hard, otherwise you will fail the exam.", blank: "otherwise" },
            { id: "meanwhile", grade: 10, example: "She was doing homework; meanwhile, her brother was watching TV.", blank: "meanwhile" },
            { id: "meanwhile", grade: 10, example: "The chef prepared the main course; meanwhile, the waiter set the tables.", blank: "meanwhile" },
            { id: "subsequently", grade: 10, example: "He passed the interview; subsequently, he was offered the job.", blank: "subsequently" },
        ];

        const CONJ_FILL_BANK = [
            { id: "and", grade: 1, example: "My brother and I go to the same school.", blank: "and" },
            { id: "or", grade: 1, example: "You can pay by cash or by card.", blank: "or" },
            { id: "but", grade: 3, example: "She tried her best, but she still failed the test.", blank: "but" },
            { id: "so", grade: 3, example: "The shop was closed, so we went home.", blank: "so" },
            { id: "for", grade: 6, example: "He apologized, for he knew he was wrong.", blank: "for" },
            { id: "nor", grade: 6, example: "She didn't call me, nor did she send a message.", blank: "nor" },
            { id: "but-yet", grade: 6, example: "He is very rich, yet he lives a simple life.", blank: "yet" },
            { id: "but-yet", grade: 6, example: "She apologized, yet he still refused to forgive her.", blank: "yet" },
            { id: "both-and", grade: 6, example: "The hotel is both comfortable and affordable.", blank: "both" },
            { id: "both-and", grade: 6, example: "She can speak both English and French fluently.", blank: "both" },
            { id: "as-as", grade: 6, example: "My house is as big as yours.", blank: "as" },
            { id: "as-as", grade: 6, example: "The soup wasn't as spicy as I expected.", blank: "as" },
            { id: "such-as", grade: 7, example: "He collects vintage items such as old coins and stamps.", blank: "such as" },
            { id: "such-as", grade: 7, example: "We need basic supplies such as pens and notebooks.", blank: "such as" },
            { id: "either-or", grade: 8, example: "Either Tom or his brother will pick you up.", blank: "Either" },
            { id: "either-or", grade: 8, example: "You can have either tea or coffee.", blank: "either" },
            { id: "neither-nor", grade: 8, example: "The food was neither tasty nor cheap.", blank: "neither" },
            { id: "neither-nor", grade: 8, example: "I can neither swim nor dive well.", blank: "neither" },
            { id: "not-only-but-also", grade: 8, example: "He can not only sing but also dance well.", blank: "not only" },
            { id: "not-only-but-also", grade: 8, example: "This app is not only free but also easy to use.", blank: "not only" },
            { id: "whether-or", grade: 9, example: "It doesn't matter whether we win or lose.", blank: "whether" },
            { id: "whether-or", grade: 9, example: "She asked whether the store was open or closed.", blank: "whether" },
            { id: "no-sooner-than", grade: 11, example: "No sooner had he sat down than the phone rang.", blank: "No sooner" },
            { id: "no-sooner-than", grade: 11, example: "No sooner had we arrived than it started to snow.", blank: "No sooner" },
            { id: "hardly-scarcely-when", grade: 11, example: "Hardly had I opened the door when the dog ran out.", blank: "Hardly" },
            { id: "hardly-scarcely-when", grade: 11, example: "Hardly had he arrived when the meeting ended.", blank: "Hardly" },
            { id: "rather-than", grade: 11, example: "He would rather stay home than go to the party.", blank: "rather" },
            { id: "rather-than", grade: 11, example: "They would rather save money than spend it on clothes.", blank: "rather" },
            { id: "just-as-so", grade: 11, example: "Just as fish need water to live, so plants need sunlight.", blank: "Just as" },
            { id: "just-as-so", grade: 11, example: "Just as birds fly south in winter, so tourists travel to warmer places.", blank: "Just as" },
            { id: "while-whilst", grade: 6, example: "While he was reading, his phone kept ringing.", blank: "While" },
            { id: "when", grade: 4, example: "I met her when I was traveling in Japan.", blank: "when" },
            { id: "before-after", grade: 4, example: "Before she goes to bed, she always reads a book.", blank: "Before" },
            { id: "before-after", grade: 4, example: "He called his mother after he landed at the airport.", blank: "after" },
            { id: "until-till", grade: 6, example: "She won't leave until she finishes her work.", blank: "until" },
            { id: "until-till", grade: 6, example: "We stayed at the party until it got dark.", blank: "until" },
            { id: "as-soon-as", grade: 7, example: "She started crying as soon as she heard the news.", blank: "as soon as" },
            { id: "as-soon-as", grade: 7, example: "As soon as he finishes his homework, he can watch TV.", blank: "As soon as" },
            { id: "since-time", grade: 8, example: "We have been friends since we were in primary school.", blank: "since" },
            { id: "since-time", grade: 8, example: "He hasn't eaten anything since breakfast.", blank: "since" },
            { id: "because", grade: 4, example: "Because he studied hard, he got excellent results.", blank: "Because" },
            { id: "because", grade: 4, example: "The trip was canceled because the weather was too bad.", blank: "because" },
            { id: "because-as-since-for", grade: 7, example: "We postponed the trip, because/since/as/for the weather forecast was bad.", blank: "because/since/as/for" },
            { id: "because-as-since-for", grade: 7, example: "She left early, because/since/as/for she had another appointment.", blank: "because/since/as/for" },
            { id: "because-of-owing-to", grade: 7, example: "The match was postponed because of/owing to heavy rain.", blank: "because of/owing to" },
            { id: "because-of-owing-to", grade: 7, example: "Because of/Owing to his hard work, the project succeeded.", blank: "Because of/Owing to" },
            { id: "thanks-to", grade: 8, example: "Thanks to your help, I finished the project on time.", blank: "Thanks to" },
            { id: "thanks-to", grade: 8, example: "The team won the match thanks to their captain's great effort.", blank: "thanks to" },
            { id: "now-seeing-owing-because", grade: 12, example: "Now that she has graduated, she is looking for a job.", blank: "Now that" },
            { id: "now-seeing-owing-because", grade: 12, example: "Now that we live closer, we can meet more often.", blank: "Now that" },
            { id: "now-seeing-owing-because", grade: 12, example: "Seeing that she was busy, I didn't want to disturb her.", blank: "Seeing that" },
            { id: "now-seeing-owing-because", grade: 12, example: "Seeing that the roads were flooded, they canceled the trip.", blank: "Seeing that" },
            { id: "so-that-in-order-that", grade: 8, example: "Please speak slowly so that everyone can understand.", blank: "so that" },
            { id: "so-that-in-order-that", grade: 8, example: "I wrote it down so that I wouldn't forget.", blank: "so that" },
            { id: "so-that-result", grade: 8, example: "She was so tired that she fell asleep instantly.", blank: "so" },
            { id: "so-that-result", grade: 8, example: "The traffic was so bad that we were an hour late.", blank: "so" },
            { id: "lest-for-fear-that", grade: 12, example: "They spoke quietly lest they should wake the baby.", blank: "lest" },
            { id: "lest-for-fear-that", grade: 12, example: "He saved his documents twice lest his computer should crash.", blank: "lest" },
            { id: "although-though-even-though-even-if", grade: 8, example: "Although he is young, he is very responsible.", blank: "Although" },
            { id: "although-though-even-though-even-if", grade: 8, example: "The food was cold, though it still tasted good.", blank: "though" },
            { id: "while-whereas", grade: 7, example: "He is very talkative, whereas his sister is quiet.", blank: "whereas" },
            { id: "while-whereas", grade: 7, example: "Some people enjoy the countryside, whereas others prefer the city.", blank: "whereas" },
            { id: "although-though-even-though-even-if", grade: 8, example: "Even though the traffic was terrible, we arrived on time.", blank: "Even though" },
            { id: "although-though-even-though-even-if", grade: 8, example: "She forgave him even though he had lied to her.", blank: "even though" },
            { id: "although-though-even-though-even-if", grade: 8, example: "We will finish the project even if it takes all night.", blank: "even if" },
            { id: "although-though-even-though-even-if", grade: 8, example: "He refuses to apologize even if he is wrong.", blank: "even if" },
            { id: "despite-in-spite-of", grade: 10, example: "Despite/In spite of his young age, he is very mature.", blank: "Despite/In spite of" },
            { id: "despite-in-spite-of", grade: 10, example: "They finished the race despite/in spite of the strong wind.", blank: "despite/in spite of" },
            { id: "despite-the-fact-that", grade: 11, example: "Despite the fact that/In spite of the fact that he was tired, he finished the marathon.", blank: "Despite the fact that/In spite of the fact that" },
            { id: "despite-the-fact-that", grade: 11, example: "They went hiking despite the fact that/in spite of the fact that the weather forecast was bad.", blank: "despite the fact that/in spite of the fact that" },
            { id: "if", grade: 6, example: "If it rains tomorrow, we will stay home.", blank: "If" },
            { id: "if", grade: 6, example: "She will help you if you ask her.", blank: "if" },
            { id: "unless", grade: 8, example: "We will be late unless we leave now.", blank: "unless" },
            { id: "unless", grade: 8, example: "She won't forgive him unless he apologizes sincerely.", blank: "unless" },
            { id: "as-long-as-provided-that", grade: 10, example: "I don't mind waiting as long as you're not too long.", blank: "as long as" },
            { id: "as-long-as-provided-that", grade: 10, example: "Provided that the weather is good, we will go camping.", blank: "provided that" },
            { id: "in-case", grade: 10, example: "She keeps a spare key in case she loses hers.", blank: "in case" },
            { id: "in-case", grade: 10, example: "In case the plan fails, we should have a backup.", blank: "In case" },
            { id: "supposing-assuming", grade: 12, example: "Supposing you failed the exam, would you try again?", blank: "Supposing" },
            { id: "supposing-assuming", grade: 12, example: "Assuming everything goes well, we'll finish by Friday.", blank: "Assuming" },
            { id: "than", grade: 5, example: "My phone is newer than yours.", blank: "than" },
            { id: "than", grade: 5, example: "It took longer than we expected.", blank: "than" },
            { id: "where-wherever", grade: 7, example: "You can sit wherever you like.", blank: "wherever" },
            { id: "where-wherever", grade: 7, example: "This is the school where I studied as a child.", blank: "where" },
            { id: "as-if-as-though", grade: 11, example: "It sounds as if you had a great trip.", blank: "as if" },
            { id: "as-if-as-though", grade: 11, example: "The dog acted as though it wanted to go outside.", blank: "as though" },
            { id: "moreover-furthermore-additionally-besides", grade: 10, example: "She is talented; moreover/furthermore/additionally/besides, she works very hard.", blank: "moreover/furthermore/additionally/besides" },
            { id: "moreover-furthermore-additionally-besides", grade: 10, example: "The house is spacious; moreover/furthermore/additionally/besides, it is close to the city center.", blank: "moreover/furthermore/additionally/besides" },
            { id: "however-nevertheless-nonetheless-onhand", grade: 10, example: "The plan was risky; however/nevertheless/nonetheless, they decided to try it.", blank: "however/nevertheless/nonetheless" },
            { id: "however-nevertheless-nonetheless-onhand", grade: 10, example: "She had no experience; however/nevertheless/nonetheless, she got the job.", blank: "however/nevertheless/nonetheless" },
            { id: "however-nevertheless-nonetheless-onhand", grade: 10, example: "He is generous; on the other hand, he can be careless with money.", blank: "on the other hand" },
            { id: "however-nevertheless-nonetheless-onhand", grade: 10, example: "The job pays well; on the other hand, the hours are very long.", blank: "on the other hand" },
            { id: "alternatively", grade: 10, example: "You can pay online; alternatively, you can pay in cash.", blank: "alternatively" },
            { id: "alternatively", grade: 10, example: "She could study medicine; alternatively, she could study pharmacy.", blank: "alternatively" },
            { id: "therefore-consequently-as-a-result-thus", grade: 10, example: "She didn't study; therefore/consequently/as a result/thus, she failed the test.", blank: "therefore/consequently/as a result/thus" },
            { id: "therefore-consequently-as-a-result-thus", grade: 10, example: "The bridge was damaged; therefore/consequently/as a result/thus, traffic was diverted.", blank: "therefore/consequently/as a result/thus" },
            { id: "otherwise", grade: 10, example: "Take an umbrella, otherwise you will get wet.", blank: "otherwise" },
            { id: "meanwhile", grade: 10, example: "He was driving to work; meanwhile, his wife was making breakfast.", blank: "meanwhile" },
            { id: "meanwhile", grade: 10, example: "The team practiced hard; meanwhile, their rivals rested.", blank: "meanwhile" },
            { id: "subsequently", grade: 10, example: "She finished university; subsequently, she started her own business.", blank: "subsequently" },
        ];

        function conjMinGrade(items) {
            return items.reduce((m, it) => Math.min(m, it.grade), 12);
        }

        // [MỚI] Bảng tra cứu nhanh theo "id" của từng liên từ (term/meaning/catKey/sgKey) — dùng
        // để: hiện nghĩa trong feedback luyện tập, và để nhóm đáp án gây nhiễu cùng mục/nhóm nhỏ
        // khi ra câu trắc nghiệm, kể cả khi câu hỏi lấy từ CONJ_MC_BANK/CONJ_FILL_BANK (2 ngân
        // hàng đó chỉ lưu "id" gọn, không lặp lại toàn bộ term/meaning của CONJ_DATA).
        const conjItemMeta = {};
        (function conjBuildItemMeta() {
            CONJ_DATA.forEach(cat => {
                const collect = (items, sgKey) => items.forEach(it => {
                    if (it.id) conjItemMeta[it.id] = { term: it.term, meaning: it.meaning, catKey: cat.key, sgKey: sgKey || null };
                });
                if (cat.items) collect(cat.items, null);
                else if (cat.subgroups) cat.subgroups.forEach(sg => collect(sg.items, sg.key));
            });
        })();

        function conjItemRowHtml(it) {
            const wrapFn = (window.vocabTap && window.vocabTap.wrap) ? window.vocabTap.wrap : escapeHtmlConj;
            const structureBadge = it.structure
                ? `<span class="conj-item-structure conj-item-structure-${it.structure}">${it.structure === 'phrase' ? 'N / V-ing (giới từ)' : 'S + V (mệnh đề)'}</span>`
                : '';
            const stat = conjStatsMap[it.id];
            const mistakeBadge = (stat && stat.wrongCount > 0)
                ? `<span class="conj-item-mistake-badge">⚠️ Hay sai (${stat.wrongCount} lần)</span>`
                : '';
            return `
                <div class="conj-item-row">
                    <div class="conj-item-head">
                        <span class="conj-item-term">${escapeHtmlConj(it.term)}</span>
                        <span class="conj-item-grade">Lớp ${it.grade}</span>
                        ${structureBadge}
                        ${mistakeBadge}
                    </div>
                    <div class="conj-item-meaning">${escapeHtmlConj(it.meaning)}</div>
                    ${it.usage ? `<div class="conj-item-usage">${escapeHtmlConj(it.usage)}</div>` : ''}
                    <div class="conj-item-example">${wrapFn(it.example)}</div>
                </div>
            `;
        }

        // [MỚI] Sắp xếp lại 1 danh sách liên từ: liên từ có "wrong_count" (số lần sai đã lưu)
        // CÀNG CAO thì càng được đưa lên ĐẦU — những liên từ chưa từng sai/chưa có thống kê giữ
        // nguyên thứ tự gốc (chỉ những mục thật sự "hay sai" mới bị đẩy lên trước).
        function conjSortByMistakes(items) {
            return items.map((it, i) => ({ it, i, wrong: (conjStatsMap[it.id] && conjStatsMap[it.id].wrongCount) || 0 }))
                .sort((a, b) => (b.wrong - a.wrong) || (a.i - b.i))
                .map(x => x.it);
        }

        // [MỚI] Hiện toàn bộ nội dung theo khối lớp đang chọn (CỘNG DỒN: lớp N -> mọi grade <= N).
        // 4 mục lớn LUÔN được render (giữ tiêu đề) — chỉ ẩn/hiện các liên từ + nhóm nhỏ bên trong.
        // Trong mỗi mục/nhóm nhỏ, liên từ hay sai (theo conjStatsMap) được đẩy lên ĐẦU danh sách.
        function conjRenderContent(maxGrade) {
            let html = '';
            CONJ_DATA.forEach(cat => {
                html += `<div class="conj-category"><h4 class="conj-category-title">${escapeHtmlConj(cat.title)}</h4>`;
                if (cat.note) html += `<p class="conj-category-note">${escapeHtmlConj(cat.note)}</p>`;

                if (cat.items) {
                    const visible = conjSortByMistakes(cat.items.filter(it => it.grade <= maxGrade));
                    if (!visible.length) {
                        html += `<p class="conj-empty-msg">Ở khối lớp bạn đang chọn, nhóm liên từ này CHƯA xuất hiện — sẽ bắt đầu học từ lớp ${conjMinGrade(cat.items)} trở đi.</p>`;
                    } else {
                        visible.forEach(it => { html += conjItemRowHtml(it); });
                    }
                } else if (cat.subgroups) {
                    let anyVisible = false;
                    cat.subgroups.forEach(sg => {
                        const visible = conjSortByMistakes(sg.items.filter(it => it.grade <= maxGrade));
                        if (!visible.length) return;
                        anyVisible = true;
                        html += `<div class="conj-subgroup"><h5 class="conj-subgroup-title">${escapeHtmlConj(sg.title)}</h5>`;
                        visible.forEach(it => { html += conjItemRowHtml(it); });
                        html += `</div>`;
                    });
                    if (!anyVisible) {
                        const minGrade = Math.min(...cat.subgroups.map(sg => conjMinGrade(sg.items)));
                        html += `<p class="conj-empty-msg">Ở khối lớp bạn đang chọn, nhóm liên từ này CHƯA xuất hiện — sẽ bắt đầu học từ lớp ${minGrade} trở đi.</p>`;
                    }
                }
                html += `</div>`;
            });
            conjContentEl.innerHTML = html;
            if (window.vocabTap && window.vocabTap.markKnown) window.vocabTap.markKnown();
        }

        function conjUpdateLabel(g) {
            conjGradeLabel.textContent = (Number(g) >= 12) ? 'Lớp 12 (Tất cả)' : ('Lớp ' + g);
        }

        // ===== [MỚI] CHẾ ĐỘ LUYỆN TẬP — 10 câu trắc nghiệm + 10 câu điền từ (ngân hàng 200 câu),
        // ưu tiên liên từ hay sai, tối đa 2 lượt/ngày, chấm +2/-1 điểm/câu, +1 điểm chăm chỉ mỗi
        // câu đúng. =====

        // Lấy PHẲNG toàn bộ liên từ đang hiển thị (theo khối lớp đang chọn) từ CẢ 4 mục lớn —
        // dùng để: (a) đếm số liên từ trong phạm vi (hiện ở màn hình bắt đầu), (b) làm nguồn đáp
        // án gây nhiễu cho câu trắc nghiệm.
        function conjGetFilteredPool(maxGrade) {
            const pool = [];
            CONJ_DATA.forEach(cat => {
                if (cat.items) {
                    cat.items.forEach(it => { if (it.grade <= maxGrade) pool.push(it); });
                } else if (cat.subgroups) {
                    cat.subgroups.forEach(sg => {
                        sg.items.forEach(it => { if (it.grade <= maxGrade) pool.push(it); });
                    });
                }
            });
            return pool;
        }
        function conjPoolCountLabel(maxGrade) {
            return conjGetFilteredPool(maxGrade).length;
        }

        function conjShuffle(arr) {
            const a = arr.slice();
            for (let i = a.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [a[i], a[j]] = [a[j], a[i]];
            }
            return a;
        }

        // [MỚI] Thống kê SỐ LẦN SAI + SỐ LẦN ĐÃ HỎI của từng liên từ (theo user đang đăng nhập) —
        // tải khi mở mục Liên từ, dùng để: sắp xếp lại "Danh sách" (conjSortByMistakes) và ưu
        // tiên chọn câu hỏi khi luyện tập (conjRankConjIds). Bọc try/catch: nếu bảng
        // "conj_practice_stats" CHƯA được tạo trên Supabase (xem conj_practice_setup.sql) thì coi
        // như chưa có thống kê gì (không làm hỏng tính năng).
        let conjStatsMap = {};
        async function conjLoadStats() {
            conjStatsMap = {};
            if (!currentUserId) return;
            try {
                const { data, error } = await sb
                    .from('conj_practice_stats')
                    .select('conj_id, wrong_count, times_seen')
                    .eq('user_id', currentUserId);
                if (error) throw error;
                (data || []).forEach(r => {
                    conjStatsMap[r.conj_id] = { wrongCount: r.wrong_count || 0, timesSeen: r.times_seen || 0 };
                });
            } catch (e) {
                console.error('Lỗi khi tải thống kê luyện tập liên từ (có thể do bảng "conj_practice_stats" chưa được tạo — xem file SQL "conj_practice_setup.sql"):', e.message);
            }
        }

        // [MỚI] Đếm số lượt luyện tập ĐÃ LÀM trong hôm nay (để giới hạn tối đa CONJ_DAILY_LIMIT
        // lượt/ngày). Bọc try/catch: nếu bảng "conj_practice_sessions" CHƯA được tạo thì coi như
        // chưa luyện lượt nào hôm nay (không chặn tính năng).
        const CONJ_DAILY_LIMIT = 2;
        async function conjGetTodaySessionCount() {
            if (!currentUserId) return 0;
            const todayIso = new Date().toISOString().slice(0, 10);
            try {
                const { count, error } = await sb
                    .from('conj_practice_sessions')
                    .select('id', { count: 'exact', head: true })
                    .eq('user_id', currentUserId)
                    .eq('session_date', todayIso);
                if (error) throw error;
                return count || 0;
            } catch (e) {
                console.error('Lỗi khi kiểm tra số lượt luyện tập liên từ hôm nay (có thể do bảng "conj_practice_sessions" chưa được tạo — xem file SQL "conj_practice_setup.sql"):', e.message);
                return 0;
            }
        }

        // [MỚI] Sắp xếp danh sách "id liên từ" theo thứ tự ƯU TIÊN chọn câu hỏi: sai càng nhiều
        // càng ưu tiên trước, rồi tới liên từ ÍT ĐƯỢC LUYỆN hơn (times_seen thấp — đảm bảo liên
        // từ nào chưa từng được hỏi cũng sớm được đưa vào), cuối cùng xáo ngẫu nhiên cho các mục
        // ngang nhau để bài luyện không lặp lại y hệt mỗi lần.
        function conjRankConjIds(ids) {
            const withRand = ids.map(id => ({ id, r: Math.random() }));
            withRand.sort((a, b) => {
                const sa = conjStatsMap[a.id] || { wrongCount: 0, timesSeen: 0 };
                const sb_ = conjStatsMap[b.id] || { wrongCount: 0, timesSeen: 0 };
                if (sb_.wrongCount !== sa.wrongCount) return sb_.wrongCount - sa.wrongCount;
                if (sa.timesSeen !== sb_.timesSeen) return sa.timesSeen - sb_.timesSeen;
                return a.r - b.r;
            });
            return withRand.map(x => x.id);
        }

        // [MỚI] Chọn "count" câu hỏi từ 1 ngân hàng (CONJ_MC_BANK hoặc CONJ_FILL_BANK), giới hạn
        // trong khối lớp đang chọn. ƯU TIÊN phủ càng NHIỀU liên từ KHÁC NHAU càng tốt (mỗi liên
        // từ góp tối đa 1 câu ở lượt đầu, theo đúng thứ tự ưu tiên từ conjRankConjIds) — chỉ khi
        // phạm vi có ÍT liên từ hơn "count" mới lấy thêm câu thứ 2/3... của các liên từ ưu tiên
        // cao nhất để đủ số câu. Đây chính là cách "vẫn đảm bảo đủ tất cả liên từ học viên phải
        // học" trong khi vẫn ưu tiên liên từ hay sai lên trước.
        function conjPickQuestions(bank, maxGrade, count) {
            const candidates = bank.filter(q => q.grade <= maxGrade);
            if (!candidates.length) return [];
            const byId = {};
            candidates.forEach(q => { (byId[q.id] = byId[q.id] || []).push(q); });
            const rankedIds = conjRankConjIds(Object.keys(byId));

            const picked = [];
            const usedCountById = {};
            for (const id of rankedIds) {
                if (picked.length >= count) break;
                const list = conjShuffle(byId[id]);
                picked.push(list[0]);
                usedCountById[id] = 1;
            }
            let safety = 0;
            while (picked.length < count && safety < 20) {
                safety++;
                let addedAny = false;
                for (const id of rankedIds) {
                    if (picked.length >= count) break;
                    const list = byId[id];
                    const used = usedCountById[id] || 0;
                    if (used < list.length) {
                        picked.push(list[used]);
                        usedCountById[id] = used + 1;
                        addedAny = true;
                    }
                }
                if (!addedAny) break;
            }
            return conjShuffle(picked).slice(0, count);
        }

        // Xây 4 đáp án cho 1 câu TRẮC NGHIỆM: 1 đáp án đúng + 3 đáp án gây nhiễu — ƯU TIÊN lấy
        // đáp án gây nhiễu TRONG CÙNG mục/nhóm nhỏ với liên từ đang hỏi (để bài luyện có ý nghĩa,
        // ví dụ "Although" dễ nhầm với "Even though"/"Even if" hơn là với "Moreover"), phần còn
        // thiếu mới lấy ngẫu nhiên từ cả phạm vi khối lớp đang luyện.
        function conjBuildMcOptions(question, maxGrade) {
            const meta = conjItemMeta[question.id] || {};
            const pool = conjGetFilteredPool(maxGrade).filter(it => it.id !== question.id);
            const sameGroup = conjShuffle(pool.filter(it => {
                const m2 = conjItemMeta[it.id] || {};
                return meta.sgKey ? m2.sgKey === meta.sgKey : m2.catKey === meta.catKey;
            }));
            const rest = conjShuffle(pool.filter(it => !sameGroup.includes(it)));
            const distractorBlanks = [];
            const seenBlanks = new Set([question.blank.toLowerCase()]);
            sameGroup.concat(rest).forEach(it => {
                if (distractorBlanks.length >= 3) return;
                const b = it.blank.toLowerCase();
                if (seenBlanks.has(b)) return;
                seenBlanks.add(b);
                distractorBlanks.push(it.blank);
            });
            return conjShuffle([question.blank, ...distractorBlanks]);
        }

        // [MỚI] Kiểm tra đáp án câu ĐIỀN TỪ: "blank" có thể là nhiều từ đồng nghĩa cách nhau bởi
        // "/" (vd "because/since/as/for") — điền ĐÚNG 1 trong các từ đó là được tính đúng, không
        // phân biệt hoa/thường, bỏ khoảng trắng thừa 2 đầu.
        function conjCheckFillAnswer(userInput, blank) {
            const original = String(blank || '').trim().toLowerCase();
            const given = String(userInput || '').trim().toLowerCase();
            if (!given) return false;

            // Accept the exact original answer as stored, including a full
            // slash-separated answer list, as well as each individual alias.
            if (given === original) return true;

            const accepted = original.split('/').map(s => s.trim());
            return accepted.includes(given);
        }

        let conjPracticeQuestions = []; // danh sách 20 câu (10 mc + 10 fill) đã chọn cho lượt này, đã trộn
        let conjPracticeIndex = 0;
        let conjPracticeCorrectCount = 0;
        let conjPracticeWrongCount = 0;
        let conjPracticeRoundScore = 0;
        let conjPracticeAnswered = false;
        let conjPracticeDeltas = {}; // { conjId: { wrongDelta, seenDelta } } — gom lại để lưu 1 lần lúc kết thúc lượt

        async function conjStartPractice() {
            if (conjPracticeStartBtn.disabled) return;
            conjPracticeStartBtn.disabled = true;
            conjPracticeStartBtn.textContent = 'Đang tải...';
            try {
                const usedToday = await conjGetTodaySessionCount();
                if (usedToday >= CONJ_DAILY_LIMIT) {
                    conjPracticeDailyStatus.textContent = `⏳ Bạn đã luyện đủ ${CONJ_DAILY_LIMIT} lượt hôm nay rồi — quay lại vào ngày mai nhé!`;
                    return;
                }
                await conjLoadStats();
                const maxGrade = Number(conjGradeSlider.value);
                const mcQuestions = conjPickQuestions(CONJ_MC_BANK, maxGrade, 10).map(q => ({ ...q, qType: 'mc' }));
                const fillQuestions = conjPickQuestions(CONJ_FILL_BANK, maxGrade, 10).map(q => ({ ...q, qType: 'fill' }));
                if (mcQuestions.length + fillQuestions.length < 1) return; // phạm vi trống (an toàn)

                conjPracticeQuestions = conjShuffle([...mcQuestions, ...fillQuestions]);
                conjPracticeIndex = 0;
                conjPracticeCorrectCount = 0;
                conjPracticeWrongCount = 0;
                conjPracticeRoundScore = 0;
                conjPracticeDeltas = {};
                conjPracticeIntro.style.display = 'none';
                conjPracticeResultEl.style.display = 'none';
                conjPracticeQuizEl.style.display = 'block';
                conjShowQuestion();
            } finally {
                conjPracticeStartBtn.disabled = false;
                conjPracticeStartBtn.textContent = '▶️ Bắt đầu luyện tập';
            }
        }

        // [MỚI] Bọc câu ví dụ để: (a) các từ khác vẫn tra nghĩa được bình thường (dùng chung
        // window.vocabTap như khung "Danh sách"), (b) đúng 1 vị trí của "blank" được thay bằng ô
        // trống — làm bằng cách thay "blank" bằng 1 placeholder KHÔNG CHỨA CHỮ CÁI trước khi bọc
        // tra từ (nên không bị bọc nhầm thành 1 từ tappable), rồi mới thay placeholder đó bằng ô
        // trống sau khi bọc xong.
        function conjBuildSentenceHtml(example, blank) {
            const PLACEHOLDER = '090909090909';
            const escBlank = blank.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const withPlaceholder = example.replace(new RegExp(escBlank, 'i'), PLACEHOLDER);
            const wrapFn = (window.vocabTap && window.vocabTap.wrap) ? window.vocabTap.wrap : escapeHtmlConj;
            return wrapFn(withPlaceholder).replace(PLACEHOLDER, '<span class="conj-blank-slot">＿＿＿</span>');
        }

        function conjShowQuestion() {
            conjPracticeAnswered = false;
            const q = conjPracticeQuestions[conjPracticeIndex];
            const qTypeLabel = (q.qType === 'mc') ? 'Trắc nghiệm' : 'Điền từ';
            conjPracticeProgress.textContent = `Câu ${conjPracticeIndex + 1}/${conjPracticeQuestions.length} (${qTypeLabel})`;
            conjPracticeScore.textContent = `Điểm: ${conjPracticeRoundScore}`;

            conjPracticeSentence.innerHTML = conjBuildSentenceHtml(q.example, q.blank);
            const translationNode = document.getElementById('conj-practice-translation');
            if (translationNode) {
                translationNode.textContent = CONJ_VI_TRANSLATIONS[q.example] || '';
                translationNode.hidden = !translationNode.textContent;
            }

            conjPracticeFeedback.style.display = 'none';
            conjPracticeFeedback.className = 'conj-practice-feedback';
            conjPracticeNextBtn.style.display = 'none';

            if (q.qType === 'mc') {
                conjPracticeOptions.style.display = 'grid';
                conjPracticeFillEl.style.display = 'none';
                const options = conjBuildMcOptions(q, Number(conjGradeSlider.value));
                conjPracticeOptions.innerHTML = options.map(opt =>
                    `<button type="button" class="conj-practice-option-btn" data-blank="${escapeHtmlConj(opt)}">${escapeHtmlConj(opt)}</button>`
                ).join('');
            } else {
                conjPracticeOptions.style.display = 'none';
                conjPracticeOptions.innerHTML = '';
                conjPracticeFillEl.style.display = 'flex';
                conjPracticeFillInput.value = '';
                conjPracticeFillInput.classList.remove('correct', 'wrong');
                conjPracticeFillInput.disabled = false;
                conjPracticeFillSubmitBtn.disabled = false;
                setTimeout(() => conjPracticeFillInput.focus(), 0);
            }
        }

        // [MỚI] Xử lý chung sau khi biết đúng/sai (dùng cho cả 2 loại câu) — cập nhật điểm số
        // lượt này (+2 đúng / -1 sai), gộp thay đổi thống kê (wrong/seen) để lưu 1 lần lúc kết
        // thúc lượt, và hiện feedback + nút "Câu tiếp theo".
        function conjRecordAnswer(question, isCorrect) {
            if (isCorrect) { conjPracticeCorrectCount++; conjPracticeRoundScore += 2; }
            else { conjPracticeWrongCount++; conjPracticeRoundScore -= 1; }

            const d = conjPracticeDeltas[question.id] || (conjPracticeDeltas[question.id] = { wrongDelta: 0, seenDelta: 0 });
            d.seenDelta += 1;
            if (!isCorrect) d.wrongDelta += 1;

            const meta = conjItemMeta[question.id] || {};
            conjPracticeFeedback.style.display = 'block';
            conjPracticeFeedback.classList.add(isCorrect ? 'correct' : 'wrong');
            conjPracticeFeedback.innerHTML = (isCorrect ? '✅ Chính xác! (+2 điểm) ' : `❌ Chưa đúng (-1 điểm) — đáp án đúng là "${escapeHtmlConj(question.blank)}". `)
                + `<div class="conj-practice-meaning">${escapeHtmlConj(meta.term || '')}: ${escapeHtmlConj(meta.meaning || '')}</div>`;

            conjPracticeScore.textContent = `Điểm: ${conjPracticeRoundScore}`;
            conjPracticeNextBtn.style.display = 'inline-block';
            conjPracticeNextBtn.textContent = (conjPracticeIndex + 1 < conjPracticeQuestions.length) ? 'Câu tiếp theo →' : 'Xem kết quả →';
        }

        function conjHandleAnswer(btn) {
            if (conjPracticeAnswered) return;
            conjPracticeAnswered = true;
            const q = conjPracticeQuestions[conjPracticeIndex];
            const chosen = btn.dataset.blank.toLowerCase();
            const isCorrect = chosen === q.blank.toLowerCase();

            conjPracticeOptions.querySelectorAll('.conj-practice-option-btn').forEach(b => {
                b.disabled = true;
                if (b.dataset.blank.toLowerCase() === q.blank.toLowerCase()) b.classList.add('correct');
                else if (b === btn) b.classList.add('wrong');
            });

            conjRecordAnswer(q, isCorrect);
        }

        function conjHandleFillSubmit() {
            if (conjPracticeAnswered) return;
            if (!conjPracticeFillInput.value.trim()) return; // chưa gõ gì thì chưa cho nộp
            conjPracticeAnswered = true;
            const q = conjPracticeQuestions[conjPracticeIndex];
            const isCorrect = conjCheckFillAnswer(conjPracticeFillInput.value, q.blank);

            conjPracticeFillInput.disabled = true;
            conjPracticeFillSubmitBtn.disabled = true;
            conjPracticeFillInput.classList.add(isCorrect ? 'correct' : 'wrong');

            conjRecordAnswer(q, isCorrect);
        }

        function conjNextQuestion() {
            conjPracticeIndex++;
            if (conjPracticeIndex >= conjPracticeQuestions.length) {
                conjShowPracticeResult();
            } else {
                conjShowQuestion();
            }
        }

        // [MỚI] Lưu kết quả lượt luyện tập vừa xong lên Supabase: (a) cộng dồn "wrong_count"/
        // "times_seen" theo từng liên từ vào conj_practice_stats (dựa trên số liệu ĐÃ TẢI lúc bắt
        // đầu lượt + phần thay đổi trong lượt này — xem conjPracticeDeltas), (b) ghi 1 dòng vào
        // conj_practice_sessions (dùng để giới hạn 2 lượt/ngày + cộng điểm chăm chỉ +1/câu đúng ở
        // trang Thành tựu). Bọc try/catch riêng cho từng bảng: nếu bảng nào CHƯA được tạo thì bỏ
        // qua đúng phần đó, không làm hỏng việc hiện kết quả cho học viên.
        async function conjPersistPracticeResults() {
            if (!currentUserId) return;
            try {
                const rows = Object.keys(conjPracticeDeltas).map(conjId => {
                    const before = conjStatsMap[conjId] || { wrongCount: 0, timesSeen: 0 };
                    const d = conjPracticeDeltas[conjId];
                    return {
                        user_id: currentUserId,
                        conj_id: conjId,
                        wrong_count: before.wrongCount + d.wrongDelta,
                        times_seen: before.timesSeen + d.seenDelta,
                        updated_at: new Date().toISOString()
                    };
                });
                if (rows.length) {
                    const { error } = await sb.from('conj_practice_stats').upsert(rows, { onConflict: 'user_id,conj_id' });
                    if (error) throw error;
                }
            } catch (e) {
                console.error('Lỗi khi lưu thống kê lỗi sai liên từ (có thể do bảng "conj_practice_stats" chưa được tạo — xem file SQL "conj_practice_setup.sql"):', e.message);
            }
            try {
                const todayIso = new Date().toISOString().slice(0, 10);
                const { error } = await sb.from('conj_practice_sessions').insert({
                    user_id: currentUserId,
                    session_date: todayIso,
                    correct_count: conjPracticeCorrectCount,
                    wrong_count: conjPracticeWrongCount,
                    total_questions: conjPracticeQuestions.length,
                    round_score: conjPracticeRoundScore
                });
                if (error) throw error;
                if (typeof renderProfileAchievements === 'function') renderProfileAchievements(); // [MỚI] cập nhật ngay điểm chăm chỉ, không cần đợi mở hồ sơ
            } catch (e) {
                console.error('Lỗi khi lưu lượt luyện tập liên từ (có thể do bảng "conj_practice_sessions" chưa được tạo — xem file SQL "conj_practice_setup.sql"):', e.message);
            }
        }

        function conjShowPracticeResult() {
            conjPracticeQuizEl.style.display = 'none';
            conjPracticeResultEl.style.display = 'block';
            const total = conjPracticeQuestions.length;
            conjPracticeResultText.textContent = `🎉 Đúng ${conjPracticeCorrectCount}/${total} câu — Điểm lượt này: ${conjPracticeRoundScore} (+${conjPracticeCorrectCount} điểm chăm chỉ)`;
            // [MỚI] Cập nhật NGAY conjStatsMap trong bộ nhớ (để khung "Danh sách" phản ánh đúng
            // ngay cả khi chưa tải lại từ Supabase), rồi mới lưu lên Supabase ở dưới.
            Object.keys(conjPracticeDeltas).forEach(conjId => {
                const before = conjStatsMap[conjId] || { wrongCount: 0, timesSeen: 0 };
                const d = conjPracticeDeltas[conjId];
                conjStatsMap[conjId] = { wrongCount: before.wrongCount + d.wrongDelta, timesSeen: before.timesSeen + d.seenDelta };
            });
            conjPersistPracticeResults();
        }

        async function conjResetPracticeToIntro() {
            conjPracticeQuizEl.style.display = 'none';
            conjPracticeResultEl.style.display = 'none';
            conjPracticeIntro.style.display = 'block';
            conjPracticePoolCount.textContent = conjPoolCountLabel(Number(conjGradeSlider.value));
            const usedToday = await conjGetTodaySessionCount();
            conjPracticeDailyStatus.textContent = (usedToday >= CONJ_DAILY_LIMIT)
                ? `⏳ Bạn đã luyện đủ ${CONJ_DAILY_LIMIT} lượt hôm nay rồi — quay lại vào ngày mai nhé!`
                : `Hôm nay đã luyện: ${usedToday}/${CONJ_DAILY_LIMIT} lượt.`;
            conjPracticeStartBtn.style.display = (usedToday >= CONJ_DAILY_LIMIT) ? 'none' : 'inline-block';
        }

        conjPracticeStartBtn.addEventListener('click', conjStartPractice);
        conjPracticeRestartBtn.addEventListener('click', conjResetPracticeToIntro);
        conjPracticeNextBtn.addEventListener('click', conjNextQuestion);
        conjPracticeOptions.addEventListener('click', (e) => {
            const btn = e.target.closest('.conj-practice-option-btn');
            if (btn) conjHandleAnswer(btn);
        });
        conjPracticeFillSubmitBtn.addEventListener('click', conjHandleFillSubmit);
        conjPracticeFillInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); conjHandleFillSubmit(); }
        });

        conjSubtabs.addEventListener('click', (e) => {
            const btn = e.target.closest('.kid-subtab-btn');
            if (!btn) return;
            conjSubtabs.querySelectorAll('.kid-subtab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const view = btn.dataset.conjView;
            if (view === 'practice') {
                conjContentEl.style.display = 'none';
                conjPracticeEl.style.display = 'block';
                conjResetPracticeToIntro();
            } else {
                conjPracticeEl.style.display = 'none';
                conjContentEl.style.display = 'block';
            }
        });
        // ===== KẾT THÚC CHẾ ĐỘ LUYỆN TẬP =====

        conjFolderCard.addEventListener('click', async () => {
            vocabFolderGrid.style.display = 'none';
            conjPanel.style.display = 'block';
            if (window.vocabTap && window.vocabTap.ensureLoaded) {
                try { await window.vocabTap.ensureLoaded(); } catch (e) { console.error('Lỗi khi tải từ vựng cá nhân:', e.message); }
            }
            await conjLoadStats(); // [MỚI] tải thống kê lỗi sai TRƯỚC khi vẽ "Danh sách" để sắp xếp đúng ngay từ đầu
            conjUpdateLabel(conjGradeSlider.value);
            conjRenderContent(Number(conjGradeSlider.value));
            // [MỚI] Mỗi lần mở lại mục Liên từ, luôn quay về tab "Danh sách" (tránh còn dở dang
            // 1 lượt luyện tập cũ từ khối lớp trước đó).
            conjSubtabs.querySelectorAll('.kid-subtab-btn').forEach(b => b.classList.toggle('active', b.dataset.conjView === 'list'));
            conjPracticeEl.style.display = 'none';
            conjContentEl.style.display = 'block';
        });

        conjBackBtn.addEventListener('click', () => {
            conjPanel.style.display = 'none';
            vocabFolderGrid.style.display = '';
        });

        conjGradeSlider.addEventListener('input', () => {
            conjUpdateLabel(conjGradeSlider.value);
            conjRenderContent(Number(conjGradeSlider.value));
            // [MỚI] Đổi khối lớp thì phạm vi luyện tập cũng đổi theo — quay về màn hình bắt đầu
            // của chế độ luyện tập (nếu đang mở) để không luyện dở với phạm vi cũ.
            if (conjPracticeEl.style.display !== 'none') conjResetPracticeToIntro();
        });


        // Bắt sự kiện chạm vào 1 từ tiếng Anh trong câu ví dụ để tra nghĩa (dùng chung bộ máy
        // tra nghĩa window.vocabTap như mọi nơi khác trong app) — áp dụng cho CẢ khung "Danh
        // sách" LẪN câu ví dụ khi đang "Luyện tập" (conjBuildSentenceHtml ở trên cũng dùng chung
        // window.vocabTap.wrap để bọc từ, kể cả trong câu hỏi luyện tập).
        conjPanel.addEventListener('click', (e) => {
            const wordEl = e.target.closest('.tappable-word');
            if (!wordEl) return;
            if (window.vocabTap && window.vocabTap.handleTap) window.vocabTap.handleTap(wordEl);
        });
    })();
    // ===== KẾT THÚC: MỤC "LIÊN TỪ" (Conjunction) =====

    // ===================================================================
