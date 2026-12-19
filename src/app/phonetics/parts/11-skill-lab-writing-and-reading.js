    // ===== TAB "LUYỆN KỸ NĂNG" > "✍️ VIẾT" — 3 giai đoạn =====
    // Giai đoạn 1: Dịch câu Việt-Anh theo từ khoá gợi ý (chấm bằng từ khoá + AI nhận xét)
    // Giai đoạn 2: Email công sở (có khung mẫu -> tự viết) + Nhắn tin đời thường (chat AI)
    // Giai đoạn 3: IELTS Writing Task 1 (biểu đồ) + Task 2 (nghị luận), chấm theo AI
    //
    // Cần tạo 5 bảng Supabase (xem file SQL "writing_skill_setup.sql" đi kèm):
    //   writing_lv1_items, writing_lv2_email_items, writing_lv3_task1_items,
    //   writing_lv3_task2_items — đều do giảng viên soạn qua giao diện "🛠️ Soạn..." bên dưới.
    // Phần "Nhắn tin đời thường" (2b) không cần bảng riêng — AI đóng vai người nhắn tin
    // trực tiếp theo các chủ đề dựng sẵn trong code.
    //
    // Việc chấm bài (Giai đoạn 1, 2, 3) dùng lại đúng 1 hạ tầng AI (Gemini -> Mistral) đã
    // cấu hình sẵn ở khu vực "Tin ngắn" (xem window.aiHelper ở cuối initNewsTab phía trên).
    // ===================================================================================
    (function initWritingTab() {
        const wrFolderGrid = document.getElementById('wr-stage-folder-grid');
        if (!wrFolderGrid) return; // tab chưa có trong DOM -> bỏ qua an toàn

        // ---------- Helper dùng chung cho cả 3 giai đoạn ----------
        function wrEscHtml(str) {
            if (str === null || str === undefined) return '';
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }
        function wrCountWords(s) {
            const t = String(s || '').trim();
            return t ? t.split(/\s+/).filter(Boolean).length : 0;
        }
        function wrShuffle(arr) {
            const a = arr.slice();
            for (let i = a.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [a[i], a[j]] = [a[j], a[i]];
            }
            return a;
        }
        function wrEscapeRegex(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
        // Kiểm tra 1 từ khoá (có thể nhiều từ) có xuất hiện trong câu trả lời hay không,
        // chấp nhận biến thể số ít/số nhiều, chia thì cơ bản (giống thcsFindKeySpan ở module THCS).
        function wrKeywordPresent(answer, key) {
            const ans = String(answer || '');
            const k = String(key || '').trim();
            if (!k) return true;
            if (ans.toLowerCase().includes(k.toLowerCase())) return true;
            const words = k.toLowerCase().split(/\s+/).filter(Boolean);
            const patterns = words.map(w => {
                if (w.length > 2 && /[^aeiou]y$/.test(w)) return wrEscapeRegex(w.slice(0, -1)) + '(?:y|ies)';
                return wrEscapeRegex(w) + '(?:e?s|ing|ed|d)?';
            });
            try {
                const re = new RegExp('\\b' + patterns.join('\\s+') + '\\b', 'i');
                return re.test(ans);
            } catch (e) { return false; }
        }
        // Gọi AI JSON dùng chung provider Gemini->Mistral đã cấu hình ở khu "Tin ngắn".
        // Nếu chưa cấu hình AI hoặc lỗi mạng, ném lỗi để nơi gọi tự xử lý (thường là vẫn
        // cho qua dựa trên kiểm tra từ khoá/độ dài, kèm thông báo "không chấm được chi tiết").
        function wrAI(prompt) {
            if (!window.aiHelper || typeof window.aiHelper.callAIJSON !== 'function') {
                return Promise.reject(new Error('Chưa sẵn sàng module AI dùng chung.'));
            }
            if (!window.aiHelper.aiConfigured()) {
                return Promise.reject(new Error('Chưa cấu hình AI trên server (ai-proxy).'));
            }
            return window.aiHelper.callAIJSON(prompt);
        }
        function wrSafe(s) { return String(s || '').replace(/"/g, '\\"').replace(/\n/g, ' '); }

        // Render 1 khối kết quả chấm theo 4 tiêu chí IELTS (dùng chung cho Task 1 & Task 2)
        function wrRenderCriteriaFeedback(container, ai, sampleText, passThreshold) {
            const band = ai && ai.band ? Number(ai.band) : null;
            const overallOk = band !== null ? band >= (passThreshold || 5) : true;
            container.className = 'wr-ai-feedback ' + (overallOk ? 'is-correct' : 'is-wrong');
            const rows = [
                ['Task Achievement', ai && ai.task_achievement],
                ['Coherence & Cohesion', ai && ai.coherence],
                ['Lexical Resource', ai && ai.lexical_resource],
                ['Grammar', ai && ai.grammar]
            ].filter(r => r[1]);
            container.innerHTML = `
                <div class="wr-ai-feedback-head">📊 Nhận xét của AI ${band !== null ? `<span class="wr-band-badge">~ Band ${band}</span>` : ''}</div>
                <div class="wr-ai-feedback-body">${wrEscHtml(ai && ai.comment || '')}</div>
                ${rows.length ? `<div class="wr-criteria-list">${rows.map(r => `<div class="wr-criteria-row"><b>${wrEscHtml(r[0])}:</b><span>${wrEscHtml(r[1])}</span></div>`).join('')}</div>` : ''}
                ${sampleText ? `<button type="button" class="wr-sample-toggle" id="__wr-sample-toggle">👀 Xem bài mẫu tham khảo</button><div class="wr-sample-box" id="__wr-sample-box" style="display:none;">${wrEscHtml(sampleText)}</div>` : ''}
            `;
            const toggleBtn = container.querySelector('#__wr-sample-toggle');
            if (toggleBtn) {
                toggleBtn.addEventListener('click', () => {
                    const box = container.querySelector('#__wr-sample-box');
                    box.style.display = box.style.display === 'none' ? 'block' : 'none';
                });
            }
        }

        // ---------- Điều hướng cấp cao: 3 thẻ giai đoạn ----------
        const wr1Panel = document.getElementById('wr1-panel');
        const wr2Panel = document.getElementById('wr2-panel');
        const wr3Panel = document.getElementById('wr3-panel');

        function wrShowStage(which) {
            wrFolderGrid.style.display = which ? 'none' : '';
            wr1Panel.style.display = which === 1 ? 'block' : 'none';
            wr2Panel.style.display = which === 2 ? 'block' : 'none';
            wr3Panel.style.display = which === 3 ? 'block' : 'none';
            window.scrollTo({ top: wrFolderGrid.getBoundingClientRect().top + window.scrollY - 90, behavior: 'smooth' });
        }
        document.getElementById('wr1-folder-card').addEventListener('click', () => { wrShowStage(1); wr1RefreshIntro(); });
        document.getElementById('wr2-folder-card').addEventListener('click', () => { wrShowStage(2); wr2eRefreshIntro(); wr2cRenderGlossaryAndTopics(); });
        document.getElementById('wr3-folder-card').addEventListener('click', () => { wrShowStage(3); wr3t1RefreshIntro(); wr3t2RefreshIntro(); });
        document.getElementById('wr1-back-btn').addEventListener('click', () => wrShowStage(0));
        document.getElementById('wr2-back-btn').addEventListener('click', () => wrShowStage(0));
        document.getElementById('wr3-back-btn').addEventListener('click', () => wrShowStage(0));

        // =========================================================================
        // GIAI ĐOẠN 1 — DỊCH CÂU VIỆT-ANH THEO TỪ KHOÁ GỢI Ý
        // =========================================================================
        const WR1_TABLE = 'writing_lv1_items';
        const WR1_TOTAL_QUESTIONS = 10;
        const WR1_MIN_ITEMS = 5;

        let wr1Items = [];
        let wr1Loaded = false;
        async function wr1FetchAll(force) {
            if (wr1Loaded && !force) return wr1Items;
            try {
                const { data, error } = await sb.from(WR1_TABLE).select('*').order('id', { ascending: false });
                if (error) throw error;
                wr1Items = data || [];
                wr1Loaded = true;
            } catch (e) {
                console.error('Lỗi tải kho câu Giai đoạn 1 (kiểm tra bảng "' + WR1_TABLE + '" đã tạo trên Supabase chưa — xem writing_skill_setup.sql):', e);
                wr1Items = [];
            }
            return wr1Items;
        }

        const wr1StartCountEl = document.getElementById('wr1-start-count');
        const wr1ManageBtn    = document.getElementById('wr1-manage-btn');
        const wr1ItemCountEl  = document.getElementById('wr1-item-count');

        async function wr1RefreshIntro() {
            wr1ManageBtn.style.display = isTeacher ? 'inline-block' : 'none';
            wr1StartCountEl.textContent = 'Đang tải kho câu...';
            await wr1FetchAll();
            wr1ItemCountEl.textContent = String(wr1Items.length);
            wr1StartCountEl.textContent = wr1Items.length >= WR1_MIN_ITEMS
                ? `Ngẫu nhiên ${Math.min(WR1_TOTAL_QUESTIONS, wr1Items.length)} / ${wr1Items.length} câu đã soạn`
                : `Chưa đủ câu (${wr1Items.length}/${WR1_MIN_ITEMS} tối thiểu) — hãy quay lại sau`;
        }

        document.getElementById('wr1-start-card').addEventListener('click', () => {
            if (wr1Items.length < WR1_MIN_ITEMS) { alert('Chưa đủ câu hỏi trong kho, hãy quay lại sau.'); return; }
            wr1StartQuiz();
        });

        // ----- Quản lý (giảng viên soạn câu) -----
        const wr1ManagePanel     = document.getElementById('wr1-manage-panel');
        const wr1FVi             = document.getElementById('wr1-f-vi');
        const wr1FKeywords       = document.getElementById('wr1-f-keywords');
        const wr1FSample         = document.getElementById('wr1-f-sample');
        const wr1AdminStatus     = document.getElementById('wr1-admin-status');
        const wr1AdminSaveBtn    = document.getElementById('wr1-admin-save-btn');
        const wr1AdminCancelBtn  = document.getElementById('wr1-admin-cancel-btn');
        const wr1ItemListEl      = document.getElementById('wr1-item-list');
        let wr1EditingId = null;

        wr1ManageBtn.addEventListener('click', async () => {
            if (!isTeacher) return;
            wr1Panel.style.display = 'none';
            wr1ManagePanel.style.display = 'block';
            await wr1FetchAll(true);
            wr1RenderItemList();
        });
        document.getElementById('wr1-manage-back-btn').addEventListener('click', () => {
            wr1ManagePanel.style.display = 'none';
            wr1Panel.style.display = 'block';
            wr1RefreshIntro();
        });

        function wr1ResetForm() {
            wr1EditingId = null;
            wr1FVi.value = ''; wr1FKeywords.value = ''; wr1FSample.value = '';
            wr1AdminSaveBtn.textContent = '➕ Thêm câu';
            wr1AdminCancelBtn.style.display = 'none';
            wr1AdminStatus.textContent = '';
            wr1AdminStatus.className = 'ln2-admin-status';
        }
        wr1AdminCancelBtn.addEventListener('click', wr1ResetForm);

        wr1AdminSaveBtn.addEventListener('click', async () => {
            const vi = wr1FVi.value.trim();
            const keywords = wr1FKeywords.value.trim();
            const sample = wr1FSample.value.trim();
            if (!vi || !keywords || !sample) {
                wr1AdminStatus.textContent = 'Vui lòng nhập đủ 3 trường bắt buộc.';
                wr1AdminStatus.className = 'ln2-admin-status is-error';
                return;
            }
            wr1AdminSaveBtn.disabled = true;
            try {
                const payload = { vi, keywords, sample };
                if (wr1EditingId) {
                    const { data, error } = await sb.from(WR1_TABLE).update(payload).eq('id', wr1EditingId).select().single();
                    if (error) throw error;
                    const idx = wr1Items.findIndex(it => it.id === wr1EditingId);
                    if (idx !== -1) wr1Items[idx] = data;
                } else {
                    const { data, error } = await sb.from(WR1_TABLE).insert(payload).select().single();
                    if (error) throw error;
                    wr1Items.unshift(data);
                }
                wr1ResetForm();
                wr1RenderItemList();
            } catch (e) {
                wr1AdminStatus.textContent = 'Lỗi khi lưu: ' + e.message;
                wr1AdminStatus.className = 'ln2-admin-status is-error';
            } finally {
                wr1AdminSaveBtn.disabled = false;
            }
        });

        function wr1RenderItemList() {
            wr1ItemCountEl.textContent = String(wr1Items.length);
            if (!wr1Items.length) { wr1ItemListEl.innerHTML = '<p class="kid-hint">Chưa có câu nào.</p>'; return; }
            wr1ItemListEl.innerHTML = wr1Items.map(item => `
                <div class="ln2-item-row">
                    <span class="ln2-item-preview">${wrEscHtml(item.vi)}</span>
                    <div class="ln2-item-actions">
                        <button type="button" class="ln2-item-edit-btn" data-id="${item.id}" title="Sửa">✏️</button>
                        <button type="button" class="ln2-item-delete-btn" data-id="${item.id}" title="Xoá">🗑️</button>
                    </div>
                </div>
            `).join('');
        }

        wr1ItemListEl.addEventListener('click', async (e) => {
            const editBtn = e.target.closest('.ln2-item-edit-btn');
            const delBtn  = e.target.closest('.ln2-item-delete-btn');
            if (editBtn) {
                const item = wr1Items.find(it => String(it.id) === editBtn.dataset.id);
                if (!item) return;
                wr1EditingId = item.id;
                wr1FVi.value = item.vi || '';
                wr1FKeywords.value = item.keywords || '';
                wr1FSample.value = item.sample || '';
                wr1AdminSaveBtn.textContent = '💾 Lưu thay đổi';
                wr1AdminCancelBtn.style.display = 'inline-block';
                wr1FVi.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } else if (delBtn) {
                const item = wr1Items.find(it => String(it.id) === delBtn.dataset.id);
                if (!item) return;
                if (!confirm('Xoá câu này?')) return;
                try {
                    const { error } = await sb.from(WR1_TABLE).delete().eq('id', item.id);
                    if (error) throw error;
                    wr1Items = wr1Items.filter(it => it.id !== item.id);
                    wr1RenderItemList();
                } catch (e2) { alert('Xoá thất bại: ' + e2.message); }
            }
        });

        // ----- Làm bài -----
        const wr1QuizPanel     = document.getElementById('wr1-quiz-panel');
        const wr1QuizPlayArea  = document.getElementById('wr1-quiz-play-area');
        const wr1ResultArea    = document.getElementById('wr1-result-area');
        const wr1QuizProgress  = document.getElementById('wr1-quiz-progress');
        const wr1QuizBody      = document.getElementById('wr1-quiz-body');
        const wr1QuizControls  = document.getElementById('wr1-quiz-controls');
        const wr1QuizFeedback  = document.getElementById('wr1-quiz-feedback');
        const wr1ResultBox     = document.getElementById('wr1-result-box');
        let wr1State = null;

        function wr1StartQuiz() {
            const picked = wrShuffle(wr1Items).slice(0, Math.min(WR1_TOTAL_QUESTIONS, wr1Items.length));
            wr1State = { items: picked, index: 0, score: 0, busy: false };
            wr1Panel.style.display = 'none';
            wr1QuizPanel.style.display = 'block';
            wr1QuizPlayArea.style.display = '';
            wr1ResultArea.style.display = 'none';
            wr1RenderItem();
        }

        function wr1RenderItem() {
            const it = wr1State.items[wr1State.index];
            wr1QuizProgress.textContent = `Câu ${wr1State.index + 1} / ${wr1State.items.length}`;
            const keys = String(it.keywords || '').split(',').map(s => s.trim()).filter(Boolean);
            wr1QuizBody.innerHTML = `
                <div class="thcs-translate-vi">${wrEscHtml(it.vi)}</div>
                <div class="wr-keyword-row">${keys.map(k => `<span class="wr-keyword-chip" data-key="${wrEscHtml(k)}">${wrEscHtml(k)}</span>`).join('')}</div>
                <textarea class="wr-compose-textarea" id="wr1-answer-input" placeholder="Viết câu tiếng Anh hoàn chỉnh, dùng đủ các từ khoá ở trên..."></textarea>
            `;
            wr1QuizControls.innerHTML = `<button type="button" class="kid-btn kid-btn-primary" id="wr1-check-btn">✅ Kiểm tra</button>`;
            wr1QuizFeedback.innerHTML = '';
            wr1QuizFeedback.className = '';
            document.getElementById('wr1-check-btn').addEventListener('click', wr1CheckAnswer);
            const inputEl = document.getElementById('wr1-answer-input');
            inputEl.addEventListener('input', () => {
                const val = inputEl.value;
                wr1QuizBody.querySelectorAll('.wr-keyword-chip').forEach(chip => {
                    chip.classList.toggle('is-used', wrKeywordPresent(val, chip.dataset.key));
                });
            });
            inputEl.addEventListener('keydown', (ev) => {
                if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) wr1CheckAnswer();
            });
            inputEl.focus();
        }

        async function wr1CheckAnswer() {
            if (wr1State.busy) return;
            const it = wr1State.items[wr1State.index];
            const inputEl = document.getElementById('wr1-answer-input');
            const mine = inputEl.value.trim();
            if (!mine) { inputEl.focus(); return; }
            const keys = String(it.keywords || '').split(',').map(s => s.trim()).filter(Boolean);
            const missing = keys.filter(k => !wrKeywordPresent(mine, k));

            wr1State.busy = true;
            document.getElementById('wr1-check-btn').disabled = true;
            wr1QuizFeedback.className = '';
            wr1QuizFeedback.innerHTML = '<div class="wr-loading">AI đang chấm bài của bạn...</div>';

            let aiResult = null;
            try {
                const prompt = 'Bạn là giáo viên tiếng Anh cho học viên Việt Nam mới bắt đầu, đang chấm bài dịch Việt-Anh. ' +
                    'Câu tiếng Việt gốc: "' + wrSafe(it.vi) + '". ' +
                    'Từ khoá tiếng Anh bắt buộc phải xuất hiện trong câu trả lời: ' + keys.join(', ') + '. ' +
                    'Câu tiếng Anh mẫu (chỉ 1 cách viết đúng, KHÔNG phải cách duy nhất): "' + wrSafe(it.sample) + '". ' +
                    'Câu trả lời của học viên: "' + wrSafe(mine) + '". ' +
                    'Hãy chấm theo kiểu LINH HOẠT: không cần giống hệt câu mẫu, chỉ cần đúng nghĩa câu gốc, đúng ngữ pháp/cấu trúc câu cơ bản, và có dùng đủ các từ khoá bắt buộc (chấp nhận biến thể số ít/số nhiều, chia thì, đổi vị trí từ trong câu). ' +
                    'Chỉ trả lời bằng JSON hợp lệ, không thêm chữ nào khác, đúng định dạng: ' +
                    '{"correct": true hoặc false, "comment": "1-2 câu nhận xét ngắn gọn, khích lệ, bằng tiếng Việt — khen chỗ đã đúng, chỉ rõ lỗi ngữ pháp/cấu trúc cụ thể nếu có kèm gợi ý sửa"}';
                aiResult = await wrAI(prompt);
            } catch (e) {
                console.warn('Lỗi AI chấm Giai đoạn 1 (vẫn chấm theo từ khoá):', e.message);
            }

            wr1State.busy = false;
            document.getElementById('wr1-check-btn').disabled = false;

            const aiSaysWrong = aiResult && aiResult.correct === false;
            const isCorrect = missing.length === 0 && !aiSaysWrong;
            if (isCorrect) wr1State.score++;

            let commentHtml;
            if (aiResult && aiResult.comment) {
                commentHtml = wrEscHtml(aiResult.comment);
            } else if (missing.length) {
                commentHtml = 'Bạn chưa dùng đủ từ khoá bắt buộc: <b>' + missing.map(wrEscHtml).join(', ') + '</b>.';
            } else {
                commentHtml = 'Không kết nối được AI để nhận xét chi tiết — đã dùng đủ từ khoá bắt buộc.';
            }

            wr1QuizFeedback.className = 'wr-ai-feedback ' + (isCorrect ? 'is-correct' : 'is-wrong');
            wr1QuizFeedback.innerHTML = `
                <div class="wr-ai-feedback-head">${isCorrect ? '✅ Tốt!' : '🤔 Xem lại nhé'}</div>
                <div class="wr-ai-feedback-body">${commentHtml}</div>
                <div class="wr-ai-feedback-body" style="margin-top:8px;"><b>Đáp án tham khảo:</b> ${wrEscHtml(it.sample)}</div>
            `;

            const isLast = wr1State.index + 1 >= wr1State.items.length;
            wr1QuizControls.innerHTML = `<button type="button" class="kid-btn kid-btn-primary" id="wr1-next-btn">${isLast ? '🏁 Xem kết quả' : '➡️ Câu tiếp theo'}</button>`;
            const nextBtn = document.getElementById('wr1-next-btn');
            nextBtn.addEventListener('click', () => {
                wr1State.index++;
                if (wr1State.index >= wr1State.items.length) wr1FinishQuiz();
                else wr1RenderItem();
            });
            nextBtn.focus();
        }

        function wr1FinishQuiz() {
            wr1QuizPlayArea.style.display = 'none';
            wr1ResultArea.style.display = 'block';
            const total = wr1State.items.length;
            const pct = Math.round((wr1State.score / total) * 100);
            wr1ResultBox.innerHTML = `
                <div class="ln-result-emoji">${pct >= 80 ? '🏆' : (pct >= 50 ? '👍' : '💪')}</div>
                <h3>Kết quả: ${wr1State.score} / ${total} câu đúng (${pct}%)</h3>
                <div class="thcs-translate-actions">
                    <button type="button" class="kid-btn kid-btn-primary" id="wr1-retry-btn">🔄 Làm lại (câu mới)</button>
                    <button type="button" class="kid-btn" id="wr1-back-result-btn">← Quay lại</button>
                </div>
            `;
            document.getElementById('wr1-retry-btn').addEventListener('click', () => wr1StartQuiz());
            document.getElementById('wr1-back-result-btn').addEventListener('click', () => {
                wr1QuizPanel.style.display = 'none';
                wr1Panel.style.display = 'block';
                wr1RefreshIntro();
            });
        }

        document.getElementById('wr1-quiz-back-btn').addEventListener('click', () => {
            wr1QuizPanel.style.display = 'none';
            wr1Panel.style.display = 'block';
            wr1RefreshIntro();
        });

        // =========================================================================
        // GIAI ĐOẠN 2a — EMAIL CÔNG SỞ
        // =========================================================================
        const WR2E_TABLE = 'writing_lv2_email_items';
        let wr2eItems = [];
        let wr2eLoaded = false;
        async function wr2eFetchAll(force) {
            if (wr2eLoaded && !force) return wr2eItems;
            try {
                const { data, error } = await sb.from(WR2E_TABLE).select('*').order('id', { ascending: false });
                if (error) throw error;
                wr2eItems = data || [];
                wr2eLoaded = true;
            } catch (e) {
                console.error('Lỗi tải kho tình huống Email (kiểm tra bảng "' + WR2E_TABLE + '"):', e);
                wr2eItems = [];
            }
            return wr2eItems;
        }

        const wr2eManageBtn   = document.getElementById('wr2e-manage-btn');
        const wr2eItemCountEl = document.getElementById('wr2e-item-count');
        const wr2eItemGrid    = document.getElementById('wr2e-item-grid');
        const wr2eListView    = document.getElementById('wr2e-list-view');
        const wr2eComposeView = document.getElementById('wr2e-compose-view');
        const wr2eManagePanel = document.getElementById('wr2e-manage-panel');

        async function wr2eRefreshIntro() {
            wr2eManageBtn.style.display = isTeacher ? 'inline-block' : 'none';
            wr2eItemGrid.innerHTML = '<p class="kid-hint">Đang tải danh sách tình huống...</p>';
            await wr2eFetchAll();
            wr2eItemCountEl.textContent = String(wr2eItems.length);
            wr2eRenderItemGrid();
        }

        function wr2eRenderItemGrid() {
            if (!wr2eItems.length) {
                wr2eItemGrid.innerHTML = '<p class="kid-hint">Chưa có tình huống nào — quay lại sau nhé.</p>';
                return;
            }
            wr2eItemGrid.innerHTML = wr2eItems.map(item => `
                <div class="kid-topic-card" data-wr2e-id="${item.id}">
                    <span class="kid-icon">✉️</span>
                    <div class="kid-title">${wrEscHtml(item.scenario)}</div>
                    <div class="kid-count">${wrEscHtml((item.brief || '').slice(0, 60))}${(item.brief || '').length > 60 ? '…' : ''}</div>
                </div>
            `).join('');
        }

        let wr2eCurrentItem = null;
        let wr2eCurrentLevel = 3;

        wr2eItemGrid.addEventListener('click', (e) => {
            const card = e.target.closest('[data-wr2e-id]');
            if (!card) return;
            const item = wr2eItems.find(it => String(it.id) === card.dataset.wr2eId);
            if (!item) return;
            wr2eOpenCompose(item);
        });

        function wr2eOpenCompose(item) {
            wr2eCurrentItem = item;
            wr2eCurrentLevel = 3;
            wr2eListView.style.display = 'none';
            wr2eComposeView.style.display = 'block';
            document.getElementById('wr2e-compose-title').textContent = '✉️ ' + item.scenario;
            document.getElementById('wr2e-compose-brief').textContent = item.brief || '';
            document.getElementById('wr2e-textarea').value = '';
            document.getElementById('wr2e-feedback-area').innerHTML = '';
            document.getElementById('wr2e-feedback-area').className = '';
            wr2eUpdateWordCount();
            document.querySelectorAll('#wr2e-level-row .wr-level-btn').forEach(btn => {
                btn.classList.toggle('active', Number(btn.dataset.wr2eLevel) === 3);
            });
            wr2eRenderScaffold();
        }

        document.getElementById('wr2e-compose-back-btn').addEventListener('click', () => {
            wr2eComposeView.style.display = 'none';
            wr2eListView.style.display = 'block';
        });

        document.getElementById('wr2e-level-row').addEventListener('click', (e) => {
            const btn = e.target.closest('.wr-level-btn');
            if (!btn) return;
            wr2eCurrentLevel = Number(btn.dataset.wr2eLevel);
            document.querySelectorAll('#wr2e-level-row .wr-level-btn').forEach(b => b.classList.toggle('active', b === btn));
            wr2eRenderScaffold();
        });

        function wr2eRenderScaffold() {
            const box = document.getElementById('wr2e-scaffold-box');
            const item = wr2eCurrentItem;
            if (wr2eCurrentLevel === 1 && item.template) {
                box.style.display = 'block';
                box.innerHTML = '<b>📋 Khung mẫu — điền/chỉnh sửa theo tình huống của bạn:</b>\n' + wrEscHtml(item.template);
            } else if (wr2eCurrentLevel === 2 && item.outline) {
                box.style.display = 'block';
                box.innerHTML = '<b>💡 Gợi ý dàn ý:</b>\n' + wrEscHtml(item.outline);
            } else {
                box.style.display = 'none';
                box.innerHTML = '';
            }
        }

        document.getElementById('wr2e-textarea').addEventListener('input', wr2eUpdateWordCount);
        function wr2eUpdateWordCount() {
            const n = wrCountWords(document.getElementById('wr2e-textarea').value);
            const el = document.getElementById('wr2e-word-count');
            el.textContent = n + ' từ';
            el.className = 'wr-word-count ' + (n >= 40 ? 'is-ok' : (n > 0 ? 'is-short' : ''));
        }

        document.getElementById('wr2e-submit-btn').addEventListener('click', async () => {
            const mine = document.getElementById('wr2e-textarea').value.trim();
            const feedbackEl = document.getElementById('wr2e-feedback-area');
            if (!mine) { document.getElementById('wr2e-textarea').focus(); return; }
            const btn = document.getElementById('wr2e-submit-btn');
            btn.disabled = true;
            feedbackEl.className = '';
            feedbackEl.innerHTML = '<div class="wr-loading">AI đang chấm email của bạn...</div>';
            try {
                const item = wr2eCurrentItem;
                const prompt = 'Bạn là giáo viên tiếng Anh thương mại (Business English), đang chấm email công sở của học viên Việt Nam. ' +
                    'Tình huống yêu cầu: "' + wrSafe(item.brief) + '". ' +
                    'Email học viên viết:\n"' + wrSafe(mine) + '"\n' +
                    'Hãy đánh giá xem email có đủ 3 phần (chào hỏi – nội dung – kết thư), có đúng văn phong trang trọng công sở (formal) hay không, và có đáp ứng đúng yêu cầu tình huống hay không. ' +
                    'Chỉ trả lời bằng JSON hợp lệ, không thêm chữ nào khác, đúng định dạng: ' +
                    '{"has_all_3_parts": true/false, "formal_tone_ok": true/false, "meets_requirement": true/false, ' +
                    '"comment": "3-4 câu nhận xét cụ thể bằng tiếng Việt — khen điểm tốt, chỉ rõ điều cần sửa (thiếu phần nào, chỗ nào chưa đủ formal, câu nào nên viết lại) kèm gợi ý sửa"}';
                const ai = await wrAI(prompt);
                const ok = ai.has_all_3_parts && ai.formal_tone_ok && ai.meets_requirement;
                feedbackEl.className = 'wr-ai-feedback ' + (ok ? 'is-correct' : 'is-wrong');
                feedbackEl.innerHTML = `
                    <div class="wr-ai-feedback-head">${ok ? '✅ Email đạt yêu cầu!' : '🤔 Cần chỉnh sửa thêm'}</div>
                    <div class="wr-criteria-list">
                        <div class="wr-criteria-row"><b>Đủ 3 phần:</b><span>${ai.has_all_3_parts ? '✅ Có' : '❌ Thiếu'}</span></div>
                        <div class="wr-criteria-row"><b>Văn phong formal:</b><span>${ai.formal_tone_ok ? '✅ Đạt' : '❌ Chưa đạt'}</span></div>
                        <div class="wr-criteria-row"><b>Đúng yêu cầu:</b><span>${ai.meets_requirement ? '✅ Đạt' : '❌ Chưa đạt'}</span></div>
                    </div>
                    <div class="wr-ai-feedback-body" style="margin-top:10px;">${wrEscHtml(ai.comment || '')}</div>
                    ${item.sample ? `<button type="button" class="wr-sample-toggle" id="wr2e-sample-toggle">👀 Xem email mẫu tham khảo</button><div class="wr-sample-box" id="wr2e-sample-box" style="display:none;">${wrEscHtml(item.sample)}</div>` : ''}
                `;
                const toggleBtn = document.getElementById('wr2e-sample-toggle');
                if (toggleBtn) toggleBtn.addEventListener('click', () => {
                    const box = document.getElementById('wr2e-sample-box');
                    box.style.display = box.style.display === 'none' ? 'block' : 'none';
                });
            } catch (e) {
                feedbackEl.className = 'wr-ai-feedback';
                feedbackEl.innerHTML = `<div class="wr-ai-feedback-body">⚠️ Không thể chấm bài lúc này (${wrEscHtml(e.message)}). Vui lòng thử lại sau.</div>`;
            } finally {
                btn.disabled = false;
            }
        });

        // ----- Quản lý (giảng viên soạn tình huống email) -----
        wr2eManageBtn.addEventListener('click', async () => {
            if (!isTeacher) return;
            wr2eListView.style.display = 'none';
            wr2eManagePanel.style.display = 'block';
            await wr2eFetchAll(true);
            wr2eRenderItemList();
        });
        document.getElementById('wr2e-manage-back-btn').addEventListener('click', () => {
            wr2eManagePanel.style.display = 'none';
            wr2eListView.style.display = 'block';
            wr2eRefreshIntro();
        });

        const wr2eF = {
            scenario: document.getElementById('wr2e-f-scenario'),
            brief:    document.getElementById('wr2e-f-brief'),
            template: document.getElementById('wr2e-f-template'),
            outline:  document.getElementById('wr2e-f-outline'),
            sample:   document.getElementById('wr2e-f-sample')
        };
        const wr2eAdminStatus    = document.getElementById('wr2e-admin-status');
        const wr2eAdminSaveBtn   = document.getElementById('wr2e-admin-save-btn');
        const wr2eAdminCancelBtn = document.getElementById('wr2e-admin-cancel-btn');
        const wr2eItemListEl     = document.getElementById('wr2e-item-list');
        let wr2eEditingId = null;

        function wr2eResetForm() {
            wr2eEditingId = null;
            Object.values(wr2eF).forEach(el => el.value = '');
            wr2eAdminSaveBtn.textContent = '➕ Thêm tình huống';
            wr2eAdminCancelBtn.style.display = 'none';
            wr2eAdminStatus.textContent = '';
            wr2eAdminStatus.className = 'ln2-admin-status';
        }
        wr2eAdminCancelBtn.addEventListener('click', wr2eResetForm);

        wr2eAdminSaveBtn.addEventListener('click', async () => {
            const scenario = wr2eF.scenario.value.trim();
            const brief    = wr2eF.brief.value.trim();
            const sample   = wr2eF.sample.value.trim();
            if (!scenario || !brief || !sample) {
                wr2eAdminStatus.textContent = 'Vui lòng nhập đủ: tên tình huống, mô tả yêu cầu, email mẫu.';
                wr2eAdminStatus.className = 'ln2-admin-status is-error';
                return;
            }
            wr2eAdminSaveBtn.disabled = true;
            try {
                const payload = {
                    scenario, brief, sample,
                    template: wr2eF.template.value.trim() || null,
                    outline: wr2eF.outline.value.trim() || null
                };
                if (wr2eEditingId) {
                    const { data, error } = await sb.from(WR2E_TABLE).update(payload).eq('id', wr2eEditingId).select().single();
                    if (error) throw error;
                    const idx = wr2eItems.findIndex(it => it.id === wr2eEditingId);
                    if (idx !== -1) wr2eItems[idx] = data;
                } else {
                    const { data, error } = await sb.from(WR2E_TABLE).insert(payload).select().single();
                    if (error) throw error;
                    wr2eItems.unshift(data);
                }
                wr2eResetForm();
                wr2eRenderItemList();
            } catch (e) {
                wr2eAdminStatus.textContent = 'Lỗi khi lưu: ' + e.message;
                wr2eAdminStatus.className = 'ln2-admin-status is-error';
            } finally {
                wr2eAdminSaveBtn.disabled = false;
            }
        });

        function wr2eRenderItemList() {
            wr2eItemCountEl.textContent = String(wr2eItems.length);
            if (!wr2eItems.length) { wr2eItemListEl.innerHTML = '<p class="kid-hint">Chưa có tình huống nào.</p>'; return; }
            wr2eItemListEl.innerHTML = wr2eItems.map(item => `
                <div class="ln2-item-row">
                    <span class="ln2-item-preview">${wrEscHtml(item.scenario)}</span>
                    <div class="ln2-item-actions">
                        <button type="button" class="ln2-item-edit-btn" data-id="${item.id}" title="Sửa">✏️</button>
                        <button type="button" class="ln2-item-delete-btn" data-id="${item.id}" title="Xoá">🗑️</button>
                    </div>
                </div>
            `).join('');
        }

        wr2eItemListEl.addEventListener('click', async (e) => {
            const editBtn = e.target.closest('.ln2-item-edit-btn');
            const delBtn  = e.target.closest('.ln2-item-delete-btn');
            if (editBtn) {
                const item = wr2eItems.find(it => String(it.id) === editBtn.dataset.id);
                if (!item) return;
                wr2eEditingId = item.id;
                wr2eF.scenario.value = item.scenario || '';
                wr2eF.brief.value    = item.brief || '';
                wr2eF.template.value = item.template || '';
                wr2eF.outline.value  = item.outline || '';
                wr2eF.sample.value   = item.sample || '';
                wr2eAdminSaveBtn.textContent = '💾 Lưu thay đổi';
                wr2eAdminCancelBtn.style.display = 'inline-block';
                wr2eF.scenario.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } else if (delBtn) {
                const item = wr2eItems.find(it => String(it.id) === delBtn.dataset.id);
                if (!item) return;
                if (!confirm('Xoá tình huống này?')) return;
                try {
                    const { error } = await sb.from(WR2E_TABLE).delete().eq('id', item.id);
                    if (error) throw error;
                    wr2eItems = wr2eItems.filter(it => it.id !== item.id);
                    wr2eRenderItemList();
                } catch (e2) { alert('Xoá thất bại: ' + e2.message); }
            }
        });

        // ----- Chuyển đổi 2 tab con trong Giai đoạn 2: Email / Nhắn tin -----
        document.getElementById('wr2-sub-tabs').addEventListener('click', (e) => {
            const btn = e.target.closest('.wr-sub-tab');
            if (!btn) return;
            document.querySelectorAll('#wr2-sub-tabs .wr-sub-tab').forEach(b => b.classList.toggle('active', b === btn));
            const isEmail = btn.dataset.wr2Sub === 'email';
            document.getElementById('wr2e-section').style.display = isEmail ? '' : 'none';
            document.getElementById('wr2c-section').style.display = isEmail ? 'none' : '';
        });

        // =========================================================================
        // GIAI ĐOẠN 2b — NHẮN TIN / CHAT ĐỜI THƯỜNG (hội thoại giả lập với AI)
        // =========================================================================
        const WR2C_ABBREV = [
            ['btw', 'by the way', 'nhân tiện'],
            ['imo', 'in my opinion', 'theo mình thấy'],
            ['gonna', 'going to', 'sẽ (định làm gì)'],
            ['wanna', 'want to', 'muốn'],
            ['lol', 'laughing out loud', 'buồn cười quá'],
            ['brb', 'be right back', 'quay lại ngay'],
            ['tbh', 'to be honest', 'thật lòng mà nói'],
            ['omg', 'oh my god', 'trời ơi'],
            ['asap', 'as soon as possible', 'càng sớm càng tốt'],
            ['idk', "I don't know", 'mình không biết'],
            ['thx / ty', 'thanks / thank you', 'cảm ơn'],
            ['np', 'no problem', 'không có gì'],
            ['ttyl', 'talk to you later', 'nói chuyện sau nhé'],
            ['ikr', 'I know, right', 'đúng vậy đó'],
            ['nvm', 'never mind', 'thôi bỏ qua đi'],
            ['wyd', 'what are you doing', 'đang làm gì đó'],
            ['hbu', 'how about you', 'còn bạn thì sao'],
            ['gr8', 'great', 'tuyệt']
        ];
        const WR2C_TOPICS = [
            { id: 'movie', label: '🎬 Bạn rủ đi xem phim cuối tuần', persona: 'một người bạn thân đang nhắn tin rủ đi xem phim vào cuối tuần này, giọng điệu vui vẻ, thoải mái' },
            { id: 'deadline', label: '💼 Đồng nghiệp nhắn hỏi deadline gấp', persona: 'một đồng nghiệp thân thiết nhắn tin (không phải sếp) hỏi thăm tiến độ 1 công việc đang gấp deadline, giọng điệu thân mật nhưng có chút sốt ruột' },
            { id: 'borrow', label: '🎧 Hỏi mượn đồ (tai nghe/sạc...)', persona: 'một người bạn cùng lớp/cùng phòng nhắn tin hỏi mượn 1 món đồ (tai nghe, sạc, sách...) cho buổi học/làm ngày mai' },
            { id: 'coffee', label: '☕ Hẹn cà phê cuối tuần', persona: 'một người bạn lâu ngày không gặp nhắn tin rủ đi cà phê để tám chuyện, giọng điệu thân thiện, hào hứng' },
            { id: 'sick', label: '🤒 Hỏi thăm bạn sau khi ốm', persona: 'một người bạn nhắn tin hỏi thăm sau khi biết bạn mới bị ốm vài hôm nay, giọng điệu quan tâm nhẹ nhàng' },
            { id: 'plan_change', label: '📅 Báo đổi lịch hẹn phút chót', persona: 'một người bạn nhắn tin báo phải đổi giờ hẹn đã lên kế hoạch trước đó vì có việc đột xuất, giọng điệu hơi ngại nhưng thân mật' }
        ];

        function wr2cRenderGlossaryAndTopics() {
            const grid = document.getElementById('wr2c-glossary-grid');
            if (grid.dataset.rendered) return;
            grid.dataset.rendered = '1';
            grid.innerHTML = WR2C_ABBREV.map(([abbr, full, vi]) => `
                <div class="wr-glossary-item">
                    <div class="wr-glossary-abbr">${wrEscHtml(abbr)}</div>
                    <div class="wr-glossary-full">${wrEscHtml(full)}</div>
                    <div class="wr-glossary-vi">${wrEscHtml(vi)}</div>
                </div>
            `).join('');
            const chips = document.getElementById('wr2c-topic-chips');
            chips.innerHTML = WR2C_TOPICS.map(t => `<button type="button" class="wr-chip" data-wr2c-topic="${t.id}">${t.label}</button>`).join('');
        }

        const wr2cIntroView = document.getElementById('wr2c-intro-view');
        const wr2cChatView  = document.getElementById('wr2c-chat-view');
        const wr2cWindow    = document.getElementById('wr2c-chat-window');
        let wr2cState = null; // { topic, transcript: [{role:'them'|'me', text}], busy }

        document.getElementById('wr2c-topic-chips').addEventListener('click', (e) => {
            const btn = e.target.closest('[data-wr2c-topic]');
            if (!btn) return;
            const topic = WR2C_TOPICS.find(t => t.id === btn.dataset.wr2cTopic);
            wr2cStartChat(topic);
        });

        async function wr2cStartChat(topic) {
            wr2cState = { topic, transcript: [], busy: true };
            wr2cIntroView.style.display = 'none';
            wr2cChatView.style.display = 'block';
            document.getElementById('wr2c-feedback-area').innerHTML = '';
            document.getElementById('wr2c-feedback-area').className = '';
            document.getElementById('wr2c-chat-finish-btn').style.display = '';
            document.getElementById('wr2c-chat-input').disabled = true;
            document.getElementById('wr2c-chat-send-btn').disabled = true;
            wr2cWindow.innerHTML = `<div class="wr-msg-note">💬 ${wrEscHtml(topic.label)}</div><div class="wr-chat-typing">Đang soạn tin nhắn...</div>`;
            try {
                const prompt = 'Bạn đang đóng vai ' + topic.persona + '. Hãy nhắn 1 tin nhắn MỞ ĐẦU bằng tiếng Anh, ngắn gọn (1-2 câu), đúng văn phong nhắn tin đời thường (informal texting), có thể dùng từ viết tắt tự nhiên (btw, gonna, lol...). ' +
                    'Chỉ trả lời bằng JSON hợp lệ, không thêm chữ nào khác: {"message": "tin nhắn mở đầu bằng tiếng Anh"}';
                const ai = await wrAI(prompt);
                wr2cState.transcript.push({ role: 'them', text: ai.message });
            } catch (e) {
                wr2cState.transcript.push({ role: 'them', text: 'Hey! (⚠️ Không thể kết nối AI để tạo tin nhắn — hãy thử lại sau)' });
            }
            wr2cState.busy = false;
            document.getElementById('wr2c-chat-input').disabled = false;
            document.getElementById('wr2c-chat-send-btn').disabled = false;
            wr2cRenderChat();
            document.getElementById('wr2c-chat-input').focus();
        }

        document.getElementById('wr2c-chat-back-btn').addEventListener('click', () => {
            wr2cChatView.style.display = 'none';
            wr2cIntroView.style.display = 'block';
        });

        function wr2cRenderChat() {
            wr2cWindow.innerHTML = `<div class="wr-msg-note">💬 ${wrEscHtml(wr2cState.topic.label)}</div>` +
                wr2cState.transcript.map(m => `<div class="wr-msg ${m.role === 'me' ? 'wr-msg-me' : 'wr-msg-them'}">${wrEscHtml(m.text)}</div>`).join('') +
                (wr2cState.busy ? '<div class="wr-chat-typing">Đang trả lời...</div>' : '');
            wr2cWindow.scrollTop = wr2cWindow.scrollHeight;
        }

        async function wr2cSendMessage() {
            const input = document.getElementById('wr2c-chat-input');
            const text = input.value.trim();
            if (!text || wr2cState.busy) return;
            input.value = '';
            wr2cState.transcript.push({ role: 'me', text });
            wr2cState.busy = true;
            wr2cRenderChat();
            try {
                const historyText = wr2cState.transcript.map(m => (m.role === 'me' ? 'Học viên: ' : 'Bạn: ') + m.text).join('\n');
                const prompt = 'Bạn đang đóng vai ' + wr2cState.topic.persona + ', đang nhắn tin qua lại với 1 học viên tiếng Anh người Việt. ' +
                    'Đây là đoạn hội thoại tính đến giờ (bằng tiếng Anh):\n' + historyText + '\n' +
                    'Hãy trả lời tiếp tin nhắn cuối cùng của học viên, đúng vai trò trên, ngắn gọn tự nhiên (1-2 câu), văn phong nhắn tin đời thường (informal). ' +
                    'Chỉ trả lời bằng JSON hợp lệ, không thêm chữ nào khác: {"message": "tin nhắn trả lời bằng tiếng Anh"}';
                const ai = await wrAI(prompt);
                wr2cState.transcript.push({ role: 'them', text: ai.message });
            } catch (e) {
                wr2cState.transcript.push({ role: 'them', text: '(⚠️ Không thể kết nối AI lúc này)' });
            }
            wr2cState.busy = false;
            wr2cRenderChat();
        }
        document.getElementById('wr2c-chat-send-btn').addEventListener('click', wr2cSendMessage);
        document.getElementById('wr2c-chat-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') wr2cSendMessage(); });

        document.getElementById('wr2c-chat-finish-btn').addEventListener('click', async () => {
            if (!wr2cState || wr2cState.transcript.filter(m => m.role === 'me').length === 0) {
                alert('Hãy nhắn ít nhất 1 tin trước khi kết thúc nhé.');
                return;
            }
            const feedbackEl = document.getElementById('wr2c-feedback-area');
            const btn = document.getElementById('wr2c-chat-finish-btn');
            btn.disabled = true;
            feedbackEl.className = '';
            feedbackEl.innerHTML = '<div class="wr-loading">AI đang nhận xét đoạn hội thoại...</div>';
            try {
                const myLines = wr2cState.transcript.filter(m => m.role === 'me').map(m => m.text).join(' | ');
                const prompt = 'Bạn là giáo viên tiếng Anh, đang nhận xét cách 1 học viên Việt Nam nhắn tin đời thường (informal texting) bằng tiếng Anh. ' +
                    'Các tin nhắn học viên đã gửi trong đoạn hội thoại: "' + wrSafe(myLines) + '". ' +
                    'Hãy nhận xét về: có tự nhiên, đúng văn phong informal (không quá trang trọng/cứng nhắc) hay không; có phản hồi phù hợp ngữ cảnh hội thoại hay không; ngữ pháp/chính tả có ổn không. ' +
                    'Chỉ trả lời bằng JSON hợp lệ, không thêm chữ nào khác: ' +
                    '{"natural_informal_tone": true/false, "comment": "3-4 câu nhận xét cụ thể, khích lệ, bằng tiếng Việt — khen điểm tốt, gợi ý cách nhắn tự nhiên hơn nếu cần, có thể gợi ý 1-2 từ viết tắt phù hợp có thể dùng thêm"}';
                const ai = await wrAI(prompt);
                feedbackEl.className = 'wr-ai-feedback ' + (ai.natural_informal_tone ? 'is-correct' : 'is-wrong');
                feedbackEl.innerHTML = `
                    <div class="wr-ai-feedback-head">${ai.natural_informal_tone ? '✅ Văn phong khá tự nhiên!' : '🤔 Có thể tự nhiên hơn'}</div>
                    <div class="wr-ai-feedback-body">${wrEscHtml(ai.comment || '')}</div>
                `;
            } catch (e) {
                feedbackEl.className = 'wr-ai-feedback';
                feedbackEl.innerHTML = `<div class="wr-ai-feedback-body">⚠️ Không thể chấm lúc này (${wrEscHtml(e.message)}).</div>`;
            } finally {
                btn.disabled = false;
                document.getElementById('wr2c-chat-input').disabled = true;
                document.getElementById('wr2c-chat-send-btn').disabled = true;
            }
        });

        // ----- Chuyển đổi 2 tab con trong Giai đoạn 3: Task 1 / Task 2 -----
        document.getElementById('wr3-sub-tabs').addEventListener('click', (e) => {
            const btn = e.target.closest('.wr-sub-tab');
            if (!btn) return;
            document.querySelectorAll('#wr3-sub-tabs .wr-sub-tab').forEach(b => b.classList.toggle('active', b === btn));
            const isT1 = btn.dataset.wr3Sub === 't1';
            document.getElementById('wr3t1-section').style.display = isT1 ? '' : 'none';
            document.getElementById('wr3t2-section').style.display = isT1 ? 'none' : '';
        });

        // =========================================================================
        // GIAI ĐOẠN 3a — IELTS WRITING TASK 1 (phân tích biểu đồ)
        // =========================================================================
        const WR3T1_TABLE = 'writing_lv3_task1_items';
        const WR3T1_TYPE_LABEL = { line: 'Line graph', bar: 'Bar chart', pie: 'Pie chart', table: 'Table', mixed: 'Mixed/Process' };
        let wr3t1Items = [];
        let wr3t1Loaded = false;
        async function wr3t1FetchAll(force) {
            if (wr3t1Loaded && !force) return wr3t1Items;
            try {
                const { data, error } = await sb.from(WR3T1_TABLE).select('*').order('id', { ascending: false });
                if (error) throw error;
                wr3t1Items = data || [];
                wr3t1Loaded = true;
            } catch (e) {
                console.error('Lỗi tải kho biểu đồ Task 1 (kiểm tra bảng "' + WR3T1_TABLE + '"):', e);
                wr3t1Items = [];
            }
            return wr3t1Items;
        }

        const wr3t1ManageBtn   = document.getElementById('wr3t1-manage-btn');
        const wr3t1ItemCountEl = document.getElementById('wr3t1-item-count');
        const wr3t1ItemGrid    = document.getElementById('wr3t1-item-grid');
        const wr3t1ListView    = document.getElementById('wr3t1-list-view');
        const wr3t1ComposeView = document.getElementById('wr3t1-compose-view');
        const wr3t1ManagePanel = document.getElementById('wr3t1-manage-panel');

        async function wr3t1RefreshIntro() {
            wr3t1ManageBtn.style.display = isTeacher ? 'inline-block' : 'none';
            wr3t1ItemGrid.innerHTML = '<p class="kid-hint">Đang tải danh sách biểu đồ...</p>';
            await wr3t1FetchAll();
            wr3t1ItemCountEl.textContent = String(wr3t1Items.length);
            wr3t1RenderItemGrid();
        }

        function wr3t1RenderItemGrid() {
            if (!wr3t1Items.length) { wr3t1ItemGrid.innerHTML = '<p class="kid-hint">Chưa có biểu đồ nào — quay lại sau nhé.</p>'; return; }
            wr3t1ItemGrid.innerHTML = wr3t1Items.map(item => `
                <div class="wr-t1-item-card" data-wr3t1-id="${item.id}">
                    <img src="${wrEscHtml(item.image_url)}" alt="Chart" loading="lazy" onerror="this.style.opacity=0.25;">
                    <div class="wr-t1-item-card-body">
                        <div class="wr-t1-item-type">${wrEscHtml(WR3T1_TYPE_LABEL[item.chart_type] || item.chart_type || '')}</div>
                        <div class="wr-t1-item-title">${wrEscHtml((item.title || '').slice(0, 70))}${(item.title || '').length > 70 ? '…' : ''}</div>
                    </div>
                </div>
            `).join('');
        }

        let wr3t1CurrentItem = null;
        wr3t1ItemGrid.addEventListener('click', (e) => {
            const card = e.target.closest('[data-wr3t1-id]');
            if (!card) return;
            const item = wr3t1Items.find(it => String(it.id) === card.dataset.wr3t1Id);
            if (!item) return;
            wr3t1CurrentItem = item;
            wr3t1ListView.style.display = 'none';
            wr3t1ComposeView.style.display = 'block';
            document.getElementById('wr3t1-compose-title').textContent = item.title || '';
            document.getElementById('wr3t1-compose-img').src = item.image_url || '';
            document.getElementById('wr3t1-compose-notes').textContent = item.data_notes ? ('💡 ' + item.data_notes) : '';
            document.getElementById('wr3t1-textarea').value = '';
            document.getElementById('wr3t1-feedback-area').innerHTML = '';
            document.getElementById('wr3t1-feedback-area').className = '';
            wr3t1UpdateWordCount();
        });

        document.getElementById('wr3t1-compose-back-btn').addEventListener('click', () => {
            wr3t1ComposeView.style.display = 'none';
            wr3t1ListView.style.display = 'block';
        });

        document.getElementById('wr3t1-textarea').addEventListener('input', wr3t1UpdateWordCount);
        function wr3t1UpdateWordCount() {
            const n = wrCountWords(document.getElementById('wr3t1-textarea').value);
            const el = document.getElementById('wr3t1-word-count');
            el.textContent = n + ' từ (khuyến nghị ≥150 từ)';
            el.className = 'wr-word-count ' + (n >= 150 ? 'is-ok' : (n > 0 ? 'is-short' : ''));
        }

        document.getElementById('wr3t1-submit-btn').addEventListener('click', async () => {
            const mine = document.getElementById('wr3t1-textarea').value.trim();
            const feedbackEl = document.getElementById('wr3t1-feedback-area');
            if (!mine) { document.getElementById('wr3t1-textarea').focus(); return; }
            const btn = document.getElementById('wr3t1-submit-btn');
            btn.disabled = true;
            feedbackEl.className = '';
            feedbackEl.innerHTML = '<div class="wr-loading">AI đang chấm bài Task 1 của bạn...</div>';
            try {
                const item = wr3t1CurrentItem;
                const prompt = 'Bạn là giám khảo IELTS Writing, đang chấm 1 bài Writing Task 1 của thí sinh. ' +
                    'Đề bài: "' + wrSafe(item.title) + '" (loại biểu đồ: ' + (WR3T1_TYPE_LABEL[item.chart_type] || item.chart_type) + '). ' +
                    (item.data_notes ? 'Số liệu nổi bật cần có trong bài: "' + wrSafe(item.data_notes) + '". ' : '') +
                    'Bài làm của thí sinh:\n"' + wrSafe(mine) + '"\n' +
                    'Hãy chấm theo 4 tiêu chí IELTS Writing Task 1: Task Achievement, Coherence & Cohesion, Lexical Resource, Grammatical Range & Accuracy, và ước lượng band điểm tổng (thang 4.0-9.0, có thể lẻ .5). ' +
                    'Chỉ trả lời bằng JSON hợp lệ, không thêm chữ nào khác, đúng định dạng: ' +
                    '{"band": số band ước lượng (vd 6.5), ' +
                    '"task_achievement": "1 câu nhận xét ngắn bằng tiếng Việt", ' +
                    '"coherence": "1 câu nhận xét ngắn bằng tiếng Việt", ' +
                    '"lexical_resource": "1 câu nhận xét ngắn bằng tiếng Việt", ' +
                    '"grammar": "1 câu nhận xét ngắn bằng tiếng Việt", ' +
                    '"comment": "2-3 câu nhận xét tổng quan, khích lệ, bằng tiếng Việt kèm gợi ý cải thiện cụ thể nhất"}';
                const ai = await wrAI(prompt);
                wrRenderCriteriaFeedback(feedbackEl, ai, item.sample, 5);
            } catch (e) {
                feedbackEl.className = 'wr-ai-feedback';
                feedbackEl.innerHTML = `<div class="wr-ai-feedback-body">⚠️ Không thể chấm bài lúc này (${wrEscHtml(e.message)}). Vui lòng thử lại sau.</div>`;
            } finally {
                btn.disabled = false;
            }
        });

        // ----- Quản lý (giảng viên soạn biểu đồ Task 1) -----
        wr3t1ManageBtn.addEventListener('click', async () => {
            if (!isTeacher) return;
            wr3t1ListView.style.display = 'none';
            wr3t1ManagePanel.style.display = 'block';
            await wr3t1FetchAll(true);
            wr3t1RenderItemList();
        });
        document.getElementById('wr3t1-manage-back-btn').addEventListener('click', () => {
            wr3t1ManagePanel.style.display = 'none';
            wr3t1ListView.style.display = 'block';
            wr3t1RefreshIntro();
        });

        const wr3t1F = {
            title: document.getElementById('wr3t1-f-title'),
            type: document.getElementById('wr3t1-f-type'),
            image: document.getElementById('wr3t1-f-image'),
            notes: document.getElementById('wr3t1-f-notes'),
            sample: document.getElementById('wr3t1-f-sample')
        };
        const wr3t1AdminStatus    = document.getElementById('wr3t1-admin-status');
        const wr3t1AdminSaveBtn   = document.getElementById('wr3t1-admin-save-btn');
        const wr3t1AdminCancelBtn = document.getElementById('wr3t1-admin-cancel-btn');
        const wr3t1ItemListEl     = document.getElementById('wr3t1-item-list');
        let wr3t1EditingId = null;

        function wr3t1ResetForm() {
            wr3t1EditingId = null;
            wr3t1F.title.value = ''; wr3t1F.type.value = 'line'; wr3t1F.image.value = '';
            wr3t1F.notes.value = ''; wr3t1F.sample.value = '';
            wr3t1AdminSaveBtn.textContent = '➕ Thêm biểu đồ';
            wr3t1AdminCancelBtn.style.display = 'none';
            wr3t1AdminStatus.textContent = '';
            wr3t1AdminStatus.className = 'ln2-admin-status';
        }
        wr3t1AdminCancelBtn.addEventListener('click', wr3t1ResetForm);

        wr3t1AdminSaveBtn.addEventListener('click', async () => {
            const title = wr3t1F.title.value.trim();
            const image_url = wr3t1F.image.value.trim();
            const sample = wr3t1F.sample.value.trim();
            if (!title || !image_url || !sample) {
                wr3t1AdminStatus.textContent = 'Vui lòng nhập đủ: đề bài, link ảnh, bài mẫu.';
                wr3t1AdminStatus.className = 'ln2-admin-status is-error';
                return;
            }
            wr3t1AdminSaveBtn.disabled = true;
            try {
                const payload = { title, image_url, sample, chart_type: wr3t1F.type.value, data_notes: wr3t1F.notes.value.trim() || null };
                if (wr3t1EditingId) {
                    const { data, error } = await sb.from(WR3T1_TABLE).update(payload).eq('id', wr3t1EditingId).select().single();
                    if (error) throw error;
                    const idx = wr3t1Items.findIndex(it => it.id === wr3t1EditingId);
                    if (idx !== -1) wr3t1Items[idx] = data;
                } else {
                    const { data, error } = await sb.from(WR3T1_TABLE).insert(payload).select().single();
                    if (error) throw error;
                    wr3t1Items.unshift(data);
                }
                wr3t1ResetForm();
                wr3t1RenderItemList();
            } catch (e) {
                wr3t1AdminStatus.textContent = 'Lỗi khi lưu: ' + e.message;
                wr3t1AdminStatus.className = 'ln2-admin-status is-error';
            } finally {
                wr3t1AdminSaveBtn.disabled = false;
            }
        });

        function wr3t1RenderItemList() {
            wr3t1ItemCountEl.textContent = String(wr3t1Items.length);
            if (!wr3t1Items.length) { wr3t1ItemListEl.innerHTML = '<p class="kid-hint">Chưa có biểu đồ nào.</p>'; return; }
            wr3t1ItemListEl.innerHTML = wr3t1Items.map(item => `
                <div class="ln2-item-row">
                    <span class="ln2-item-preview">${wrEscHtml(item.title)}</span>
                    <div class="ln2-item-actions">
                        <button type="button" class="ln2-item-edit-btn" data-id="${item.id}" title="Sửa">✏️</button>
                        <button type="button" class="ln2-item-delete-btn" data-id="${item.id}" title="Xoá">🗑️</button>
                    </div>
                </div>
            `).join('');
        }

        wr3t1ItemListEl.addEventListener('click', async (e) => {
            const editBtn = e.target.closest('.ln2-item-edit-btn');
            const delBtn  = e.target.closest('.ln2-item-delete-btn');
            if (editBtn) {
                const item = wr3t1Items.find(it => String(it.id) === editBtn.dataset.id);
                if (!item) return;
                wr3t1EditingId = item.id;
                wr3t1F.title.value = item.title || '';
                wr3t1F.type.value = item.chart_type || 'line';
                wr3t1F.image.value = item.image_url || '';
                wr3t1F.notes.value = item.data_notes || '';
                wr3t1F.sample.value = item.sample || '';
                wr3t1AdminSaveBtn.textContent = '💾 Lưu thay đổi';
                wr3t1AdminCancelBtn.style.display = 'inline-block';
                wr3t1F.title.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } else if (delBtn) {
                const item = wr3t1Items.find(it => String(it.id) === delBtn.dataset.id);
                if (!item) return;
                if (!confirm('Xoá biểu đồ này?')) return;
                try {
                    const { error } = await sb.from(WR3T1_TABLE).delete().eq('id', item.id);
                    if (error) throw error;
                    wr3t1Items = wr3t1Items.filter(it => it.id !== item.id);
                    wr3t1RenderItemList();
                } catch (e2) { alert('Xoá thất bại: ' + e2.message); }
            }
        });

        // =========================================================================
        // GIAI ĐOẠN 3b — IELTS WRITING TASK 2 (văn nghị luận)
        // =========================================================================
        const WR3T2_TABLE = 'writing_lv3_task2_items';
        const WR3T2_TYPE_LABEL = {
            agree_disagree: 'Agree / Disagree',
            discuss_both: 'Discuss both views',
            adv_disadv: 'Advantages / Disadvantages',
            problem_solution: 'Problem / Solution',
            two_part: 'Two-part question'
        };
        let wr3t2Items = [];
        let wr3t2Loaded = false;
        async function wr3t2FetchAll(force) {
            if (wr3t2Loaded && !force) return wr3t2Items;
            try {
                const { data, error } = await sb.from(WR3T2_TABLE).select('*').order('id', { ascending: false });
                if (error) throw error;
                wr3t2Items = data || [];
                wr3t2Loaded = true;
            } catch (e) {
                console.error('Lỗi tải kho đề bài Task 2 (kiểm tra bảng "' + WR3T2_TABLE + '"):', e);
                wr3t2Items = [];
            }
            return wr3t2Items;
        }

        const wr3t2ManageBtn    = document.getElementById('wr3t2-manage-btn');
        const wr3t2ItemCountEl  = document.getElementById('wr3t2-item-count');
        const wr3t2ListEl       = document.getElementById('wr3t2-item-list-view');
        const wr3t2ListView     = document.getElementById('wr3t2-list-view');
        const wr3t2ComposeView  = document.getElementById('wr3t2-compose-view');
        const wr3t2ManagePanel  = document.getElementById('wr3t2-manage-panel');
        let wr3t2ActiveTypeFilter = 'all';

        async function wr3t2RefreshIntro() {
            wr3t2ManageBtn.style.display = isTeacher ? 'inline-block' : 'none';
            wr3t2ListEl.innerHTML = '<p class="kid-hint">Đang tải danh sách đề bài...</p>';
            await wr3t2FetchAll();
            wr3t2ItemCountEl.textContent = String(wr3t2Items.length);
            wr3t2RenderItemList();
        }

        document.getElementById('wr3t2-type-chips').addEventListener('click', (e) => {
            const chip = e.target.closest('.wr-chip');
            if (!chip) return;
            wr3t2ActiveTypeFilter = chip.dataset.wr3t2Type;
            document.querySelectorAll('#wr3t2-type-chips .wr-chip').forEach(c => c.classList.toggle('active', c === chip));
            wr3t2RenderItemList();
        });

        function wr3t2RenderItemList() {
            const filtered = wr3t2ActiveTypeFilter === 'all' ? wr3t2Items : wr3t2Items.filter(it => it.type === wr3t2ActiveTypeFilter);
            if (!filtered.length) { wr3t2ListEl.innerHTML = '<p class="kid-hint">Chưa có đề bài nào — quay lại sau nhé.</p>'; return; }
            wr3t2ListEl.innerHTML = filtered.map(item => `
                <div class="wr-t2-item-card" data-wr3t2-id="${item.id}">
                    <span class="wr-t2-item-type">${wrEscHtml(WR3T2_TYPE_LABEL[item.type] || item.type)}</span>
                    <div class="wr-t2-item-q">${wrEscHtml(item.question)}</div>
                </div>
            `).join('');
        }

        let wr3t2CurrentItem = null;
        wr3t2ListEl.addEventListener('click', (e) => {
            const card = e.target.closest('[data-wr3t2-id]');
            if (!card) return;
            const item = wr3t2Items.find(it => String(it.id) === card.dataset.wr3t2Id);
            if (!item) return;
            wr3t2CurrentItem = item;
            wr3t2ListView.style.display = 'none';
            wr3t2ComposeView.style.display = 'block';
            document.getElementById('wr3t2-compose-q').textContent = item.question;
            document.getElementById('wr3t2-textarea').value = '';
            document.getElementById('wr3t2-feedback-area').innerHTML = '';
            document.getElementById('wr3t2-feedback-area').className = '';
            document.getElementById('wr3t2-outline-box').style.display = 'none';
            document.querySelectorAll('#wr3t2-outline-box textarea').forEach(t => t.value = '');
            wr3t2UpdateWordCount();
        });

        document.getElementById('wr3t2-compose-back-btn').addEventListener('click', () => {
            wr3t2ComposeView.style.display = 'none';
            wr3t2ListView.style.display = 'block';
        });

        document.getElementById('wr3t2-outline-toggle-btn').addEventListener('click', () => {
            const box = document.getElementById('wr3t2-outline-box');
            box.style.display = box.style.display === 'none' ? 'block' : 'none';
        });

        document.getElementById('wr3t2-textarea').addEventListener('input', wr3t2UpdateWordCount);
        function wr3t2UpdateWordCount() {
            const n = wrCountWords(document.getElementById('wr3t2-textarea').value);
            const el = document.getElementById('wr3t2-word-count');
            el.textContent = n + ' từ (khuyến nghị ≥250 từ)';
            el.className = 'wr-word-count ' + (n >= 250 ? 'is-ok' : (n > 0 ? 'is-short' : ''));
        }

        document.getElementById('wr3t2-submit-btn').addEventListener('click', async () => {
            const mine = document.getElementById('wr3t2-textarea').value.trim();
            const feedbackEl = document.getElementById('wr3t2-feedback-area');
            if (!mine) { document.getElementById('wr3t2-textarea').focus(); return; }
            const btn = document.getElementById('wr3t2-submit-btn');
            btn.disabled = true;
            feedbackEl.className = '';
            feedbackEl.innerHTML = '<div class="wr-loading">AI đang chấm bài luận của bạn...</div>';
            try {
                const item = wr3t2CurrentItem;
                const prompt = 'Bạn là giám khảo IELTS Writing, đang chấm 1 bài Writing Task 2 của thí sinh. ' +
                    'Đề bài (' + (WR3T2_TYPE_LABEL[item.type] || item.type) + '): "' + wrSafe(item.question) + '". ' +
                    'Bài làm của thí sinh:\n"' + wrSafe(mine) + '"\n' +
                    'Hãy chấm theo 4 tiêu chí IELTS Writing Task 2: Task Response, Coherence & Cohesion, Lexical Resource, Grammatical Range & Accuracy, và ước lượng band điểm tổng (thang 4.0-9.0, có thể lẻ .5). Chú ý xem bài có trả lời đúng trọng tâm đề bài, có dàn ý rõ ràng (mở-thân-kết) và đủ độ dài hay không. ' +
                    'Chỉ trả lời bằng JSON hợp lệ, không thêm chữ nào khác, đúng định dạng: ' +
                    '{"band": số band ước lượng (vd 6.0), ' +
                    '"task_achievement": "1 câu nhận xét ngắn bằng tiếng Việt (gọi là Task Response)", ' +
                    '"coherence": "1 câu nhận xét ngắn bằng tiếng Việt", ' +
                    '"lexical_resource": "1 câu nhận xét ngắn bằng tiếng Việt", ' +
                    '"grammar": "1 câu nhận xét ngắn bằng tiếng Việt", ' +
                    '"comment": "2-3 câu nhận xét tổng quan, khích lệ, bằng tiếng Việt kèm gợi ý cải thiện cụ thể nhất"}';
                const ai = await wrAI(prompt);
                wrRenderCriteriaFeedback(feedbackEl, ai, item.sample, 5);
            } catch (e) {
                feedbackEl.className = 'wr-ai-feedback';
                feedbackEl.innerHTML = `<div class="wr-ai-feedback-body">⚠️ Không thể chấm bài lúc này (${wrEscHtml(e.message)}). Vui lòng thử lại sau.</div>`;
            } finally {
                btn.disabled = false;
            }
        });

        // ----- Quản lý (giảng viên soạn đề bài Task 2) -----
        wr3t2ManageBtn.addEventListener('click', async () => {
            if (!isTeacher) return;
            wr3t2ListView.style.display = 'none';
            wr3t2ManagePanel.style.display = 'block';
            await wr3t2FetchAll(true);
            wr3t2RenderAdminItemList();
        });
        document.getElementById('wr3t2-manage-back-btn').addEventListener('click', () => {
            wr3t2ManagePanel.style.display = 'none';
            wr3t2ListView.style.display = 'block';
            wr3t2RefreshIntro();
        });

        const wr3t2F = {
            question: document.getElementById('wr3t2-f-question'),
            type: document.getElementById('wr3t2-f-type'),
            sample: document.getElementById('wr3t2-f-sample')
        };
        const wr3t2AdminStatus    = document.getElementById('wr3t2-admin-status');
        const wr3t2AdminSaveBtn   = document.getElementById('wr3t2-admin-save-btn');
        const wr3t2AdminCancelBtn = document.getElementById('wr3t2-admin-cancel-btn');
        const wr3t2ItemListEl     = document.getElementById('wr3t2-item-list');
        let wr3t2EditingId = null;

        function wr3t2ResetForm() {
            wr3t2EditingId = null;
            wr3t2F.question.value = ''; wr3t2F.type.value = 'agree_disagree'; wr3t2F.sample.value = '';
            wr3t2AdminSaveBtn.textContent = '➕ Thêm đề bài';
            wr3t2AdminCancelBtn.style.display = 'none';
            wr3t2AdminStatus.textContent = '';
            wr3t2AdminStatus.className = 'ln2-admin-status';
        }
        wr3t2AdminCancelBtn.addEventListener('click', wr3t2ResetForm);

        wr3t2AdminSaveBtn.addEventListener('click', async () => {
            const question = wr3t2F.question.value.trim();
            if (!question) {
                wr3t2AdminStatus.textContent = 'Vui lòng nhập đề bài.';
                wr3t2AdminStatus.className = 'ln2-admin-status is-error';
                return;
            }
            wr3t2AdminSaveBtn.disabled = true;
            try {
                const payload = { question, type: wr3t2F.type.value, sample: wr3t2F.sample.value.trim() || null };
                if (wr3t2EditingId) {
                    const { data, error } = await sb.from(WR3T2_TABLE).update(payload).eq('id', wr3t2EditingId).select().single();
                    if (error) throw error;
                    const idx = wr3t2Items.findIndex(it => it.id === wr3t2EditingId);
                    if (idx !== -1) wr3t2Items[idx] = data;
                } else {
                    const { data, error } = await sb.from(WR3T2_TABLE).insert(payload).select().single();
                    if (error) throw error;
                    wr3t2Items.unshift(data);
                }
                wr3t2ResetForm();
                wr3t2RenderAdminItemList();
            } catch (e) {
                wr3t2AdminStatus.textContent = 'Lỗi khi lưu: ' + e.message;
                wr3t2AdminStatus.className = 'ln2-admin-status is-error';
            } finally {
                wr3t2AdminSaveBtn.disabled = false;
            }
        });

        function wr3t2RenderAdminItemList() {
            wr3t2ItemCountEl.textContent = String(wr3t2Items.length);
            if (!wr3t2Items.length) { wr3t2ItemListEl.innerHTML = '<p class="kid-hint">Chưa có đề bài nào.</p>'; return; }
            wr3t2ItemListEl.innerHTML = wr3t2Items.map(item => `
                <div class="ln2-item-row">
                    <span class="ln2-item-type-badge">${wrEscHtml(WR3T2_TYPE_LABEL[item.type] || item.type)}</span>
                    <span class="ln2-item-preview">${wrEscHtml(item.question)}</span>
                    <div class="ln2-item-actions">
                        <button type="button" class="ln2-item-edit-btn" data-id="${item.id}" title="Sửa">✏️</button>
                        <button type="button" class="ln2-item-delete-btn" data-id="${item.id}" title="Xoá">🗑️</button>
                    </div>
                </div>
            `).join('');
        }

        wr3t2ItemListEl.addEventListener('click', async (e) => {
            const editBtn = e.target.closest('.ln2-item-edit-btn');
            const delBtn  = e.target.closest('.ln2-item-delete-btn');
            if (editBtn) {
                const item = wr3t2Items.find(it => String(it.id) === editBtn.dataset.id);
                if (!item) return;
                wr3t2EditingId = item.id;
                wr3t2F.question.value = item.question || '';
                wr3t2F.type.value = item.type || 'agree_disagree';
                wr3t2F.sample.value = item.sample || '';
                wr3t2AdminSaveBtn.textContent = '💾 Lưu thay đổi';
                wr3t2AdminCancelBtn.style.display = 'inline-block';
                wr3t2F.question.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } else if (delBtn) {
                const item = wr3t2Items.find(it => String(it.id) === delBtn.dataset.id);
                if (!item) return;
                if (!confirm('Xoá đề bài này?')) return;
                try {
                    const { error } = await sb.from(WR3T2_TABLE).delete().eq('id', item.id);
                    if (error) throw error;
                    wr3t2Items = wr3t2Items.filter(it => it.id !== item.id);
                    wr3t2RenderAdminItemList();
                } catch (e2) { alert('Xoá thất bại: ' + e2.message); }
            }
        });

    })();
    // ===== KẾT THÚC TAB "LUYỆN KỸ NĂNG" > "✍️ VIẾT" =====
// ===================================================================
// ===== BẮT ĐẦU: TAB "LUYỆN KỸ NĂNG" > "📖 ĐỌC" — KHUNG 3 GIAI ĐOẠN LUYỆN ĐỌC =====
// Giai đoạn 1: Câu đơn + tin ngắn lv1 (điền từ loại, tin ngắn lv1)
// Giai đoạn 2: Tóm tắt + đoán nghĩa từ + tin ngắn lv2
// Giai đoạn 3: Tin ngắn lv3 + báo dài/tài liệu chuyên ngành + đọc hợp đồng
// Hiện tại đây mới là khung điều hướng (folder giai đoạn -> lưới dạng bài -> panel dạng bài).
// Logic luyện tập thật của từng dạng bài (câu hỏi, chấm điểm, lưu Supabase...) sẽ được bổ
// sung dần theo từng dạng, tương tự cách Nghe lv1/lv2/lv3 đã được xây dựng trước đó.
// ===================================================================
(() => {
    const rdStageFolderGrid = document.getElementById('rd-stage-folder-grid');
    if (!rdStageFolderGrid) return;

    // ---------- Điều hướng cấp 1: lưới giai đoạn <-> panel từng giai đoạn ----------
    const rdStageCardToPanel = {
        'rd-stage1-folder-card': 'rd-stage1-panel',
        'rd-stage2-folder-card': 'rd-stage2-panel',
        'rd-stage3-folder-card': 'rd-stage3-panel'
    };
    Object.entries(rdStageCardToPanel).forEach(([cardId, panelId]) => {
        const card  = document.getElementById(cardId);
        const panel = document.getElementById(panelId);
        if (!card || !panel) return;
        card.addEventListener('click', () => {
            rdStageFolderGrid.style.display = 'none';
            panel.style.display = 'block';
        });
        const backBtn = panel.querySelector('[data-rd-stage-back]');
        if (backBtn) {
            backBtn.addEventListener('click', () => {
                panel.style.display = 'none';
                rdStageFolderGrid.style.display = '';
            });
        }
    });

    // ---------- Điều hướng cấp 2: thẻ dạng bài trong mỗi giai đoạn <-> panel dạng bài ----------
    const rdLevelCardMap = {
        'rd-s1-wordtype-card': { panel: 'rd-s1-wordtype-panel', stage: 'rd-stage1-panel' },
        'rd-s1-news-card':     { panel: 'rd-s1-news-panel',     stage: 'rd-stage1-panel' },
        'rd-s2-summary-card':  { panel: 'rd-s2-summary-panel',  stage: 'rd-stage2-panel' },
        'rd-s2-guess-card':    { panel: 'rd-s2-guess-panel',    stage: 'rd-stage2-panel' },
        'rd-s2-news-card':     { panel: 'rd-s2-news-panel',     stage: 'rd-stage2-panel' },
        'rd-s3-news-card':     { panel: 'rd-s3-news-panel',     stage: 'rd-stage3-panel' },
        'rd-s3-article-card':  { panel: 'rd-s3-article-panel',  stage: 'rd-stage3-panel' },
        'rd-s3-contract-card': { panel: 'rd-s3-contract-panel', stage: 'rd-stage3-panel' }
    };
    Object.entries(rdLevelCardMap).forEach(([cardId, { panel: panelId, stage: stageId }]) => {
        const card       = document.getElementById(cardId);
        const panel      = document.getElementById(panelId);
        const stagePanel = document.getElementById(stageId);
        if (!card || !panel || !stagePanel) return;
        card.addEventListener('click', () => {
            stagePanel.style.display = 'none';
            panel.style.display = 'block';
        });
        const backBtn = panel.querySelector('[data-rd-level-back]');
        if (backBtn) {
            backBtn.addEventListener('click', () => {
                panel.style.display = 'none';
                stagePanel.style.display = 'block';
            });
        }
    });
})();
// ===== KẾT THÚC: TAB "LUYỆN KỸ NĂNG" > "📖 ĐỌC" — KHUNG 3 GIAI ĐOẠN LUYỆN ĐỌC =====
