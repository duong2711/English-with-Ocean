// ===== BẮT ĐẦU: TAB "LUYỆN KỸ NĂNG" > "🎧 NGHE" — LUYỆN NGHE GIAI ĐOẠN 1 (NGHE LV1) =====
// Kho từ vựng luyện nghe = gộp 3 nguồn: (1) Từ vựng cá nhân (window.vocabTap), (2) Từ vựng
// các chủ đề "Cho bé" đã hoàn thành (window.kidTopicsAPI), (3) Từ vựng các Unit THCS/THPT
// đã hoàn thành (window.thcsUnitsAPI). Mỗi lần luyện, 15 câu hỏi được random lại hoàn toàn.
// ===================================================================
(() => {
    const lnStage1FolderCard = document.getElementById('ln-stage1-folder-card');
    if (!lnStage1FolderCard) return;

    const lnStageFolderGrid = document.getElementById('ln-stage-folder-grid');
    const lnStage1Panel   = document.getElementById('ln-stage1-panel');
    const lnStage1BackBtn = document.getElementById('ln-stage1-back-btn');
    const lnLv1Card       = document.getElementById('ln-lv1-card');
    const lnLv1Panel      = document.getElementById('ln-lv1-panel');
    const lnLv1BackBtn    = document.getElementById('ln-lv1-back-btn');
    const lnDiffGrid      = document.getElementById('ln-diff-grid');
    const lnQuizPanel     = document.getElementById('ln-quiz-panel');
    const lnQuizBackBtn   = document.getElementById('ln-quiz-back-btn');
    const lnQuizTitle     = document.getElementById('ln-quiz-title');
    const lnQuizPlayArea  = document.getElementById('ln-quiz-play-area');
    const lnQuizProgress  = document.getElementById('ln-quiz-progress');
    const lnQuizBody      = document.getElementById('ln-quiz-body');
    const lnQuizControls  = document.getElementById('ln-quiz-controls');
    const lnQuizFeedback  = document.getElementById('ln-quiz-feedback');
    const lnResultArea    = document.getElementById('ln-quiz-result-area');
    const lnResultBox     = document.getElementById('ln-result-box');

    const LN_TOTAL_QUESTIONS = 15;
    const LN_DIFF_META = {
        de:   { label: 'Dễ',         icon: '🟢' },
        tb:   { label: 'Trung bình', icon: '🟡' },
        kha:  { label: 'Khá',        icon: '🟠' },
        kho:  { label: 'Khó',        icon: '🔴' },
        // [MỚI] Độ khó cao nhất: nghe nguyên cả từ (không đánh vần từng chữ như "Dễ") rồi điền
        // đúng từ đó — khó hơn hẳn vì không được nghe tách rời từng chữ cái để gợi ý cách viết.
        nguc: { label: 'Địa ngục',   icon: '💀' }
    };

    // ---------- Điều hướng 3 cấp: Giai đoạn 1 -> Nghe lv1 -> Chọn độ khó -> Làm bài ----------
    lnStage1FolderCard.addEventListener('click', () => {
        lnStageFolderGrid.style.display = 'none';
        lnStage1Panel.style.display = 'block';
    });
    lnStage1BackBtn.addEventListener('click', () => {
        lnStage1Panel.style.display = 'none';
        lnStageFolderGrid.style.display = '';
    });
    lnLv1Card.addEventListener('click', () => {
        lnStage1Panel.style.display = 'none';
        lnLv1Panel.style.display = 'block';
    });
    lnLv1BackBtn.addEventListener('click', () => {
        lnLv1Panel.style.display = 'none';
        lnStage1Panel.style.display = 'block';
    });
    lnDiffGrid.addEventListener('click', (e) => {
        const card = e.target.closest('[data-ln-diff]');
        if (!card) return;
        lnStartQuiz(card.dataset.lnDiff);
    });
    lnQuizBackBtn.addEventListener('click', () => {
        lnStopAudio();
        if (lnState && lnState.autoNextTimer) { clearTimeout(lnState.autoNextTimer); lnState.autoNextTimer = null; }
        lnQuizPanel.style.display = 'none';
        lnLv1Panel.style.display = 'block';
    });

    // Rời khỏi trang/đổi tab trong lúc đang có audio phát dở -> dừng lại ngay, tránh còn
    // tiếng đọc phát ra khi học viên đã rời màn hình luyện nghe.
    document.querySelectorAll('.main-tab-btn').forEach(btn => btn.addEventListener('click', lnStopAudio));
    document.addEventListener('visibilitychange', () => { if (document.hidden) lnStopAudio(); });
    window.addEventListener('blur', lnStopAudio);

    // [MỚI] Đếm "lượt phát" hiện tại của khu vực Luyện nghe lv1. lnSpeakSequential/lnSpeakSpelling
    // phát 1 chuỗi nhiều từ nối tiếp nhau bằng setTimeout hẹn giờ; nếu học viên bấm nút 🔊 nghe
    // thêm lần nữa trước khi chuỗi cũ phát xong, số này sẽ tăng lên -> chuỗi cũ tự phát hiện mình
    // đã lỗi thời và dừng hẳn, không hẹn giờ phát tiếp nữa -> tránh 2 chuỗi audio chồng lên nhau.
    let lnPlayToken = 0;

    function lnStopAudio() {
        lnPlayToken++;
        if ('speechSynthesis' in window) window.speechSynthesis.cancel();
        phoneticsStop(); // dừng cả audio thật (Cambridge/Merriam-Webster) đang phát dở, không chỉ giọng máy
    }

    // ----- Âm thanh hiệu ứng ĐÚNG / SAI (tự tạo bằng Web Audio API, không cần file mp3) -----
    let lnSfxCtx = null;
    function getLnSfxCtx() {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!lnSfxCtx) lnSfxCtx = new AC();
        if (lnSfxCtx.state === 'suspended') lnSfxCtx.resume();
        return lnSfxCtx;
    }
    function lnPlayTone(freq, startTime, duration, type, peakGain) {
        const ctx = getLnSfxCtx();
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
    // Chuỗi 3 nốt đi lên vui tai (Đô-Mi-Sol) báo hiệu TRẢ LỜI ĐÚNG
    function lnPlayCorrectSound() {
        lnPlayTone(523.25, 0,    0.16, 'sine', 0.22); // C5
        lnPlayTone(659.25, 0.12, 0.16, 'sine', 0.22); // E5
        lnPlayTone(783.99, 0.24, 0.22, 'sine', 0.22); // G5
    }
    // 2 tiếng buzz trầm ngắn báo hiệu TRẢ LỜI SAI
    function lnPlayWrongSound() {
        lnPlayTone(180, 0,    0.18, 'square', 0.16);
        lnPlayTone(140, 0.15, 0.22, 'square', 0.16);
    }

    function lnEsc(s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function lnNormalize(s) {
        return String(s || '').toLowerCase().replace(/[^a-z]/g, '');
    }
    function lnShuffle(arr) {
        const copy = arr.slice();
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    }
    function lnPickRandom(arr, n) { return lnShuffle(arr).slice(0, Math.max(0, Math.min(n, arr.length))); }

    // [MỚI] Dòng gợi ý (nghĩa tiếng Việt + phiên âm IPA) hiển thị bên dưới ô nhập đáp án ở các
    // câu "nghe điền từ" (Dễ / Khá / Địa ngục) — giúp học viên có thêm manh mối để gõ đúng từ,
    // thay vì chỉ dựa vào mỗi âm thanh. Bỏ qua phần nào không có dữ liệu (vi/ipa có thể trống).
    function lnHintLine(word) {
        if (!word) return '';
        const parts = [];
        if (word.vi) parts.push(lnEsc(word.vi));
        if (word.ipa) parts.push('/' + lnEsc(word.ipa) + '/');
        if (!parts.length) return '';
        return `<p class="ln-hint">💡 Gợi ý: ${parts.join(' — ')}</p>`;
    }
    // [MỚI] Chú thích nghĩa tiếng Việt ngay kế bên 1 từ tiếng Anh đang hiển thị (dùng cho các câu
    // KHÔNG phải điền từ — Trung bình / Khó — nơi từ tiếng Anh đã hiện sẵn cho học viên chọn).
    function lnViTag(word) {
        return (word && word.vi) ? ` <span class="ln-word-vi">(${lnEsc(word.vi)})</span>` : '';
    }

    // ---------- Gom kho từ vựng: cá nhân + chủ đề "Cho bé" đã hoàn thành + Unit THCS/THPT đã hoàn thành ----------
    async function lnBuildVocabPool() {
        const pool = [];
        const seen = new Set();
        // [MỚI] Gom thêm phiên âm IPA (nếu có) để dùng làm gợi ý ở các câu nghe điền từ — ưu tiên
        // field "ipa" (chủ đề "Cho bé" / Unit THCS-THPT), nếu không có thì thử "phonetic" (từ vựng
        // cá nhân — có thể trống nếu lúc lưu chưa tra được phiên âm).
        function addWord(w) {
            if (!w || !w.en) return;
            const norm = lnNormalize(w.en);
            if (!norm || seen.has(norm)) return;
            seen.add(norm);
            pool.push({ en: String(w.en).trim(), vi: w.vi || '', ipa: w.ipa || w.phonetic || '' });
        }

        if (window.vocabTap && typeof window.vocabTap.ensureLoaded === 'function') {
            try { await window.vocabTap.ensureLoaded(); } catch (e) { /* bỏ qua, không có mạng/chưa đăng nhập */ }
        }
        if (window.vocabTap && typeof window.vocabTap.getList === 'function') {
            (window.vocabTap.getList() || []).forEach(v => addWord({ en: v.word, vi: v.meaning, ipa: v.phonetic }));
        }

        if (window.kidTopicsAPI) {
            try { await window.kidTopicsAPI.ensureProgressMapLoaded(); } catch (e) { /* bỏ qua */ }
            (window.kidTopicsAPI.getTopics() || []).forEach(topic => {
                if (window.kidTopicsAPI.isTopicCompleted(topic)) (topic.words || []).forEach(addWord);
            });
        }

        if (window.thcsUnitsAPI) {
            try { await window.thcsUnitsAPI.ensureProgressLoaded(); } catch (e) { /* bỏ qua */ }
            (window.thcsUnitsAPI.getAllUnits() || []).forEach(({ gradeNum, unit }) => {
                if (window.thcsUnitsAPI.isUnitCompleted(gradeNum, unit)) (unit.words || []).forEach(addWord);
            });
        }
        return pool;
    }

    // ---------- Phát âm (âm thanh thật Merriam-Webster, lùi về giọng máy nếu lỗi) ----------
    // Đọc lần lượt nhiều từ, mỗi từ 1 lượt phát riêng nối tiếp nhau (không dùng chung
    // window.speakEnglishWord vì hàm đó hủy audio đang đọc dở -> không phát được liên tiếp).
    function lnSpeakSequential(texts, gapMs, onDone) {
        // [MỚI] Ghi lại "lượt phát" riêng của lần gọi này. Nếu học viên bấm nghe lại (gọi hàm này
        // lần nữa) trước khi chuỗi cũ phát xong, lnPlayToken sẽ tăng lên -> playNext() bên dưới của
        // chuỗi cũ phát hiện token không còn khớp và tự dừng ngay, không hẹn giờ phát tiếp nữa.
        const myToken = ++lnPlayToken;
        if (!texts.length) { if (onDone) onDone(); return; }
        let i = 0;
        function playNext() {
            if (myToken !== lnPlayToken) return; // đã có lượt nghe mới hơn -> huỷ chuỗi cũ này
            if (i >= texts.length) { if (onDone) onDone(); return; }
            phoneticsSpeak(texts[i], 0.9, () => {
                if (myToken !== lnPlayToken) return;
                i++; setTimeout(playNext, gapMs);
            });
        }
        playNext();
    }

    // Tên đọc đầy đủ CHỈ cho chữ I và O — đây là 2 chữ cái duy nhất bị máy đọc lướt qua quá ngắn/nhanh
    // (vì cũng là từ tiếng Anh có nghĩa riêng: "I" = tôi, "O" = ôi). Các chữ khác vẫn gửi thẳng ký tự
    // gốc cho máy đọc như trước (không đổi), vì chỉ I và O bị báo là có vấn đề.
    const LN_LETTER_NAMES = {
        I: 'eye', O: 'oh'
    };
    // Đánh vần từng chữ cái một (dùng cho độ khó "Dễ"). Với từ ghép có khoảng trắng, chèn
    // 1 quãng nghỉ dài hơn tại vị trí khoảng trắng thay vì đọc gì đó, để gợi ý ranh giới
    // giữa 2 từ mà không lộ luôn đáp án.
    function lnSpeakSpelling(word) {
        // [MỚI] Cùng cơ chế "lượt phát" như lnSpeakSequential ở trên: chuỗi đánh vần cũ sẽ tự huỷ
        // ngay khi có 1 lượt bấm nghe mới hơn, tránh phát chồng lên nhau.
        const myToken = ++lnPlayToken;
        const chars = String(word).toUpperCase().split('').filter(c => /[A-Z ]/.test(c));
        let i = 0;
        function playNext() {
            if (myToken !== lnPlayToken) return; // đã có lượt nghe mới hơn -> huỷ chuỗi cũ này
            if (i >= chars.length) return;
            const ch = chars[i];
            if (ch === ' ') { i++; setTimeout(playNext, 650); return; }
            const speakText = LN_LETTER_NAMES[ch] || ch;
            phoneticsSpeak(speakText, 0.5, () => {
                if (myToken !== lnPlayToken) return;
                i++; setTimeout(playNext, 500);
            });
        }
        playNext();
    }

    // ---------- Trạng thái 1 lượt làm bài ----------
    let lnState = null;

    async function lnStartQuiz(diff) {
        lnQuizPanel.style.display = 'block';
        lnLv1Panel.style.display = 'none';
        lnResultArea.style.display = 'none';
        lnQuizPlayArea.style.display = 'block';
        lnQuizTitle.textContent = `${LN_DIFF_META[diff].icon} Nghe lv1 — ${LN_DIFF_META[diff].label}`;
        lnQuizProgress.textContent = '';
        lnQuizBody.innerHTML = '<p class="kid-hint">Đang chuẩn bị câu hỏi...</p>';
        lnQuizControls.innerHTML = '';
        lnQuizFeedback.innerHTML = '';
        lnQuizFeedback.className = 'thcs-translate-feedback';

        const pool = await lnBuildVocabPool();
        const minNeeded = (diff === 'de' || diff === 'nguc') ? 1 : 2;
        if (pool.length < minNeeded) {
            lnQuizBody.innerHTML = `<p class="kid-hint">⚠️ Kho từ vựng của bạn chưa đủ để luyện phần này (cần ít nhất ${minNeeded} từ). Hãy hoàn thành thêm một số chủ đề "Cho bé", Unit THCS/THPT, hoặc lưu thêm từ vựng cá nhân (chạm vào từ khi luyện dịch "Tin ngắn") rồi quay lại nhé!</p>`;
            return;
        }

        lnState = { diff, pool, questions: lnGenerateQuestions(diff, pool), index: 0, score: 0, busy: false };
        lnRenderQuestion();
    }

    function lnGenerateQuestions(diff, pool) {
        const qs = [];
        // Với "Dễ - Đánh vần" và "Địa ngục - Nghe nguyên từ", chỉ lấy TỪ ĐƠN (không có khoảng
        // trắng), bỏ qua từ ghép/cụm từ vì đánh vần/nghe cụm nhiều từ nghe rất rối. Nếu kho từ
        // không có từ đơn nào thì đành dùng tạm cả kho (để không bị lỗi thiếu từ) — nhưng bình
        // thường kho từ luôn có từ đơn.
        const spellingPool = pool.filter(w => !/\s/.test(String(w.en).trim()));
        const dePool = spellingPool.length ? spellingPool : pool;
        for (let i = 0; i < LN_TOTAL_QUESTIONS; i++) {
            if (diff === 'de' || diff === 'nguc') {
                qs.push({ target: dePool[Math.floor(Math.random() * dePool.length)] });
            } else if (diff === 'tb') {
                const groupSize = Math.min(4, pool.length);
                qs.push({ sequence: lnPickRandom(pool, groupSize) });
            } else if (diff === 'kha') {
                const groupSize = Math.min(4, pool.length);
                const sequence = lnPickRandom(pool, groupSize);
                const askPos = 1 + Math.floor(Math.random() * sequence.length);
                qs.push({ sequence, askPos, display: lnShuffle(sequence) });
            } else if (diff === 'kho') {
                const heardCount = Math.min(4, Math.max(1, pool.length - 1));
                const heard = lnPickRandom(pool, heardCount);
                const heardNorms = new Set(heard.map(w => lnNormalize(w.en)));
                const decoyPool = pool.filter(w => !heardNorms.has(lnNormalize(w.en)));
                const decoyCount = Math.min(3, decoyPool.length);
                const decoys = lnPickRandom(decoyPool, decoyCount);
                qs.push({ heard, decoys, display: lnShuffle(heard.concat(decoys)) });
            }
        }
        return qs;
    }

    function lnRenderQuestion() {
        if (!lnState) return;
        lnState.busy = false;
        lnStopAudio();
        lnQuizFeedback.innerHTML = '';
        lnQuizFeedback.className = 'thcs-translate-feedback';
        lnQuizProgress.textContent = `Câu ${lnState.index + 1} / ${LN_TOTAL_QUESTIONS} — Điểm: ${lnState.score}`;

        const q = lnState.questions[lnState.index];
        const diff = lnState.diff;

        if (diff === 'de') {
            lnQuizBody.innerHTML = `
                <div class="ln-play-row">
                    <button type="button" class="kid-btn kid-btn-primary" id="ln-play-btn">🔊 Nghe đánh vần</button>
                </div>
                <input type="text" id="ln-answer-input" class="ln-answer-input" placeholder="Nhập từ bạn nghe được..." autocomplete="off" autocapitalize="off" spellcheck="false">
                ${lnHintLine(q.target)}
            `;
            document.getElementById('ln-play-btn').addEventListener('click', () => {
                lnSpeakSpelling(q.target.en);
            });
            lnQuizControls.innerHTML = `<button type="button" class="kid-btn kid-btn-primary" id="ln-check-btn">✔️ Kiểm tra</button>`;
            const input = document.getElementById('ln-answer-input');
            input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); lnCheckAnswer(); } });
            document.getElementById('ln-check-btn').addEventListener('click', lnCheckAnswer);
            input.focus();
        } else if (diff === 'tb') {
            lnState.tbAnswer = [];
            lnQuizBody.innerHTML = `
                <div class="ln-play-row">
                    <button type="button" class="kid-btn kid-btn-primary" id="ln-play-btn">🔊 Nghe thứ tự (${q.sequence.length} từ)</button>
                </div>
                <p class="kid-hint">Bấm lần lượt các từ theo đúng thứ tự bạn đã nghe được.</p>
                <div class="ln-answer-slots" id="ln-answer-slots"></div>
                <div class="ln-chip-row" id="ln-chip-row"></div>
            `;
            document.getElementById('ln-play-btn').addEventListener('click', () => {
                lnSpeakSequential(q.sequence.map(w => w.en), 700);
            });
            const chipRow = document.getElementById('ln-chip-row');
            lnShuffle(q.sequence).forEach((w) => {
                const chip = document.createElement('button');
                chip.type = 'button';
                chip.className = 'ln-chip';
                chip.innerHTML = lnEsc(w.en) + lnViTag(w);
                chip.dataset.norm = lnNormalize(w.en);
                chip.addEventListener('click', () => {
                    if (lnState.busy || chip.classList.contains('is-picked')) return;
                    chip.classList.add('is-picked');
                    lnState.tbAnswer.push(w);
                    lnRenderTbSlots(q);
                });
                chipRow.appendChild(chip);
            });
            lnRenderTbSlots(q);
            lnQuizControls.innerHTML = `
                <button type="button" class="kid-btn" id="ln-undo-btn">↩️ Bỏ từ cuối</button>
                <button type="button" class="kid-btn kid-btn-primary" id="ln-check-btn">✔️ Kiểm tra</button>
            `;
            document.getElementById('ln-undo-btn').addEventListener('click', () => {
                if (lnState.busy || !lnState.tbAnswer.length) return;
                const removed = lnState.tbAnswer.pop();
                const chip = Array.from(chipRow.children).find(c => c.dataset.norm === lnNormalize(removed.en));
                if (chip) chip.classList.remove('is-picked');
                lnRenderTbSlots(q);
            });
            document.getElementById('ln-check-btn').addEventListener('click', lnCheckAnswer);
        } else if (diff === 'kha') {
            const khaTarget = q.sequence[q.askPos - 1]; // từ cần điền, tính theo đúng số thứ tự đã hỏi
            lnQuizBody.innerHTML = `
                <div class="ln-play-row">
                    <button type="button" class="kid-btn kid-btn-primary" id="ln-play-btn">🔊 Nghe thứ tự (${q.sequence.length} từ)</button>
                </div>
                <div class="ln-display-box">${q.display.map(w => `<span class="ln-display-chip">${lnEsc(w.en)}</span>`).join('')}</div>
                <p class="ln-ask-line">Từ số <b>${q.askPos}</b> (theo thứ tự nghe được) là từ nào?</p>
                <input type="text" id="ln-answer-input" class="ln-answer-input" placeholder="Nhập từ..." autocomplete="off" autocapitalize="off" spellcheck="false">
                ${lnHintLine(khaTarget)}
            `;
            document.getElementById('ln-play-btn').addEventListener('click', () => {
                lnSpeakSequential(q.sequence.map(w => w.en), 700);
            });
            lnQuizControls.innerHTML = `<button type="button" class="kid-btn kid-btn-primary" id="ln-check-btn">✔️ Kiểm tra</button>`;
            const input = document.getElementById('ln-answer-input');
            input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); lnCheckAnswer(); } });
            document.getElementById('ln-check-btn').addEventListener('click', lnCheckAnswer);
            input.focus();
        } else if (diff === 'kho') {
            lnState.khoSelected = new Set();
            lnQuizBody.innerHTML = `
                <div class="ln-play-row">
                    <button type="button" class="kid-btn kid-btn-primary" id="ln-play-btn">🔊 Nghe danh sách từ (${q.heard.length} từ)</button>
                </div>
                <p class="kid-hint">Tick chọn đúng những từ bạn đã nghe được trong danh sách bên dưới.</p>
                <div class="ln-tick-list" id="ln-tick-list"></div>
            `;
            document.getElementById('ln-play-btn').addEventListener('click', () => {
                lnSpeakSequential(q.heard.map(w => w.en), 700);
            });
            const tickList = document.getElementById('ln-tick-list');
            q.display.forEach(w => {
                const norm = lnNormalize(w.en);
                const item = document.createElement('button');
                item.type = 'button';
                item.className = 'ln-tick-item';
                item.innerHTML = `<span class="ln-tick-box"></span><span>${lnEsc(w.en)}${lnViTag(w)}</span>`;
                item.addEventListener('click', () => {
                    if (lnState.busy) return;
                    if (lnState.khoSelected.has(norm)) { lnState.khoSelected.delete(norm); item.classList.remove('is-ticked'); }
                    else { lnState.khoSelected.add(norm); item.classList.add('is-ticked'); }
                });
                tickList.appendChild(item);
            });
            lnQuizControls.innerHTML = `<button type="button" class="kid-btn kid-btn-primary" id="ln-check-btn">✔️ Kiểm tra</button>`;
            document.getElementById('ln-check-btn').addEventListener('click', lnCheckAnswer);
        } else if (diff === 'nguc') {
            // [MỚI] Độ khó "Địa ngục": phát nguyên cả từ bằng giọng đọc bình thường (KHÔNG đánh
            // vần từng chữ như "Dễ") — học viên phải tự nghe và gõ lại đúng từ đó.
            lnQuizBody.innerHTML = `
                <div class="ln-play-row">
                    <button type="button" class="kid-btn kid-btn-primary" id="ln-play-btn">🔊 Nghe từ</button>
                </div>
                <input type="text" id="ln-answer-input" class="ln-answer-input" placeholder="Nhập từ bạn nghe được..." autocomplete="off" autocapitalize="off" spellcheck="false">
                ${lnHintLine(q.target)}
            `;
            document.getElementById('ln-play-btn').addEventListener('click', () => {
                phoneticsSpeak(q.target.en, 0.9);
            });
            lnQuizControls.innerHTML = `<button type="button" class="kid-btn kid-btn-primary" id="ln-check-btn">✔️ Kiểm tra</button>`;
            const input = document.getElementById('ln-answer-input');
            input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); lnCheckAnswer(); } });
            document.getElementById('ln-check-btn').addEventListener('click', lnCheckAnswer);
            input.focus();
        }
    }

    function lnRenderTbSlots(q) {
        const slotsEl = document.getElementById('ln-answer-slots');
        if (!slotsEl) return;
        const answer = lnState.tbAnswer;
        slotsEl.innerHTML = q.sequence.map((_, i) => {
            const w = answer[i];
            return `<span class="ln-slot ${w ? 'is-filled' : ''}">${w ? lnEsc(w.en) : (i + 1)}</span>`;
        }).join('');
    }

    function lnCheckAnswer() {
        if (!lnState || lnState.busy) return;
        const q = lnState.questions[lnState.index];
        const diff = lnState.diff;
        let isCorrect = false;
        let correctText = '';

        if (diff === 'de' || diff === 'nguc') {
            const input = document.getElementById('ln-answer-input');
            const userVal = lnNormalize(input.value);
            if (!userVal) { input.focus(); return; }
            correctText = q.target.en;
            isCorrect = userVal === lnNormalize(q.target.en);
            input.disabled = true;
            if (!isCorrect) input.classList.add('is-wrong');
        } else if (diff === 'tb') {
            if (lnState.tbAnswer.length < q.sequence.length) return; // chưa xếp đủ từ
            correctText = q.sequence.map(w => w.en).join(' → ');
            isCorrect = lnState.tbAnswer.every((w, i) => lnNormalize(w.en) === lnNormalize(q.sequence[i].en));
        } else if (diff === 'kha') {
            const input = document.getElementById('ln-answer-input');
            const userVal = lnNormalize(input.value);
            if (!userVal) { input.focus(); return; }
            const target = q.sequence[q.askPos - 1];
            correctText = target.en;
            isCorrect = userVal === lnNormalize(target.en);
            input.disabled = true;
            if (!isCorrect) input.classList.add('is-wrong');
        } else if (diff === 'kho') {
            const heardNorms = new Set(q.heard.map(w => lnNormalize(w.en)));
            const selected = lnState.khoSelected;
            isCorrect = heardNorms.size === selected.size && Array.from(heardNorms).every(n => selected.has(n));
            correctText = q.heard.map(w => w.en).join(', ');
        }

        lnState.busy = true;
        if (isCorrect) lnState.score++;
        if (isCorrect) lnPlayCorrectSound(); else lnPlayWrongSound();
        lnQuizFeedback.className = 'thcs-translate-feedback ' + (isCorrect ? 'is-correct' : 'is-wrong');
        lnQuizFeedback.innerHTML = isCorrect
            ? '✅ Chính xác!'
            : `❌ Chưa đúng. Đáp án đúng: <span class="tf-answer"><b>${lnEsc(correctText)}</b></span>`;

        // [SỬA] Đúng thì tự động chuyển sang câu tiếp theo (không cần bấm gì); sai thì giữ
        // nguyên kết quả + đáp án đúng trên màn hình, chỉ chuyển câu khi học viên chủ động bấm.
        const isLastQuestion = lnState.index + 1 >= LN_TOTAL_QUESTIONS;
        const goNext = () => {
            lnState.index++;
            if (lnState.index >= LN_TOTAL_QUESTIONS) lnFinishQuiz();
            else lnRenderQuestion();
        };

        if (isCorrect) {
            lnQuizControls.innerHTML = '';
            const sessionState = lnState;
            sessionState.autoNextTimer = setTimeout(() => {
                if (lnState !== sessionState) return; // học viên đã rời màn hình/đổi phiên khác
                sessionState.autoNextTimer = null;
                goNext();
            }, 1200);
        } else {
            lnQuizControls.innerHTML = `<button type="button" class="kid-btn kid-btn-primary" id="ln-next-btn">${isLastQuestion ? '🏁 Xem kết quả' : '➡️ Câu tiếp theo'}</button>`;
            const nextBtn = document.getElementById('ln-next-btn');
            nextBtn.addEventListener('click', goNext);
            nextBtn.focus();
        }
    }

    function lnFinishQuiz() {
        lnStopAudio();
        lnQuizPlayArea.style.display = 'none';
        lnResultArea.style.display = 'block';
        const pct = Math.round((lnState.score / LN_TOTAL_QUESTIONS) * 100);
        lnResultBox.innerHTML = `
            <div class="ln-result-emoji">${pct >= 80 ? '🏆' : (pct >= 50 ? '👍' : '💪')}</div>
            <h3>Kết quả: ${lnState.score} / ${LN_TOTAL_QUESTIONS} câu đúng (${pct}%)</h3>
            <div class="thcs-translate-actions">
                <button type="button" class="kid-btn kid-btn-primary" id="ln-retry-btn">🔄 Làm lại (từ vựng mới)</button>
                <button type="button" class="kid-btn" id="ln-back-diff-btn">← Chọn độ khó khác</button>
            </div>
        `;
        document.getElementById('ln-retry-btn').addEventListener('click', () => lnStartQuiz(lnState.diff));
        document.getElementById('ln-back-diff-btn').addEventListener('click', () => {
            lnResultArea.style.display = 'none';
            lnQuizPanel.style.display = 'none';
            lnLv1Panel.style.display = 'block';
        });
    }
})();
// ===== KẾT THÚC: TAB "LUYỆN KỸ NĂNG" > "🎧 NGHE" — LUYỆN NGHE GIAI ĐOẠN 1 =====

// ===================================================================
// ===== BẮT ĐẦU: TAB "LUYỆN KỸ NĂNG" > "🎧 NGHE" — NGHE LV2 (NGHE HIỂU 1 CÂU) =====
// Khác với Nghe lv1 (tự sinh câu hỏi từ kho từ vựng học viên), Nghe lv2 dùng một NGÂN
// HÀNG CÂU do giảng viên tự soạn, lưu ở bảng "listening_lv2_items" trên Supabase (xem file
// "listening_lv2_setup.sql" để tạo bảng + policy RLS). Có 4 dạng bài:
//   - dien        : nghe 1 câu, điền từ/cụm từ còn thiếu vào chỗ trống
//   - sap_cau     : nghe 1 câu, sắp xếp lại các từ theo đúng thứ tự đã nghe
//   - sap_chu     : nghe 1 từ, sắp xếp lại các chữ cái theo đúng thứ tự đã nghe
//   - trac_nghiem : nghe 1 câu, chọn đáp án đúng (tối thiểu 2 đáp án, giảng viên tự thêm/bớt)
// Giảng viên soạn tự do số lượng câu; mỗi lượt luyện tập hệ thống lấy random tối đa 20 câu
// (trộn đều 4 dạng) trong toàn bộ ngân hàng để học viên luyện tập.
// ===================================================================
(() => {
    const ln2Card = document.getElementById('ln-lv2-card');
    if (!ln2Card) return;

    // ---------- Tham chiếu DOM ----------
    const ln2Panel        = document.getElementById('ln2-panel');
    const ln2BackBtn      = document.getElementById('ln2-back-btn');
    const ln2ManageBtn    = document.getElementById('ln2-manage-btn');
    const ln2ItemCountEl  = document.getElementById('ln2-item-count');
    const ln2StartCard    = document.getElementById('ln2-start-card');
    const ln2StartCountEl = document.getElementById('ln2-start-count');

    const ln2ManagePanel    = document.getElementById('ln2-manage-panel');
    const ln2ManageBackBtn  = document.getElementById('ln2-manage-back-btn');
    const ln2TypeTabs       = document.getElementById('ln2-admin-type-tabs');
    const ln2AdminForm      = document.getElementById('ln2-admin-form');
    const ln2AdminStatus    = document.getElementById('ln2-admin-status');
    const ln2AdminSaveBtn   = document.getElementById('ln2-admin-save-btn');
    const ln2AdminCancelBtn = document.getElementById('ln2-admin-cancel-btn');
    const ln2ItemListEl     = document.getElementById('ln2-item-list');

    const ln2QuizPanel    = document.getElementById('ln2-quiz-panel');
    const ln2QuizBackBtn  = document.getElementById('ln2-quiz-back-btn');
    const ln2QuizPlayArea = document.getElementById('ln2-quiz-play-area');
    const ln2QuizProgress = document.getElementById('ln2-quiz-progress');
    const ln2QuizBody     = document.getElementById('ln2-quiz-body');
    const ln2QuizControls = document.getElementById('ln2-quiz-controls');
    const ln2QuizFeedback = document.getElementById('ln2-quiz-feedback');
    const ln2ResultArea   = document.getElementById('ln2-quiz-result-area');
    const ln2ResultBox    = document.getElementById('ln2-result-box');

    const LN2_TABLE = 'listening_lv2_items';
    const LN2_TOTAL_QUESTIONS = 20;
    const LN2_MIN_ITEMS = 4; // số câu tối thiểu trong ngân hàng để cho phép bắt đầu luyện tập
    const LN2_TYPE_META = {
        dien:        { label: 'Nghe & điền từ',         icon: '📝' },
        sap_cau:     { label: 'Nghe & sắp xếp câu',      icon: '🔤' },
        sap_chu:     { label: 'Nghe & sắp xếp chữ cái',  icon: '🔡' },
        trac_nghiem: { label: 'Nghe & chọn trắc nghiệm', icon: '☑️' }
    };

    // ---------- Tiện ích dùng chung (tách riêng, không phụ thuộc khối Nghe lv1) ----------
    function ln2Esc(s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function ln2Normalize(s) {
        return String(s || '').toLowerCase().replace(/[^a-z]/g, '');
    }
    function ln2Shuffle(arr) {
        const copy = arr.slice();
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    }
    function ln2EscapeRegex(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
    function ln2SplitWords(sentence) { return String(sentence || '').trim().split(/\s+/).filter(Boolean); }
    function ln2SplitLetters(word) { return String(word || '').split(''); }

    // Tìm vị trí (start, end) của "key" trong "sentence" — hỗ trợ khớp gần đúng (số nhiều, thì
    // động từ...) để câu vẫn tạo được chỗ trống ngay cả khi giảng viên gõ "go" nhưng câu chứa "goes".
    function ln2FindKeySpan(sentence, key) {
        const s = String(sentence || '');
        const k = String(key || '').trim();
        if (!k) return null;
        const lowerS = s.toLowerCase();
        const lowerK = k.toLowerCase();
        const idx = lowerS.indexOf(lowerK);
        if (idx !== -1) {
            const end = idx + lowerK.length;
            const beforeOk = idx === 0 || !/[a-zA-Z]/.test(lowerS[idx - 1]);
            const afterOk = end === lowerS.length || !/[a-zA-Z]/.test(lowerS[end]);
            if (beforeOk && afterOk) return { start: idx, end };
        }
        const words = lowerK.split(/\s+/).filter(Boolean);
        const wordPatterns = words.map(w => {
            if (w.length > 2 && /[^aeiou]y$/.test(w)) return ln2EscapeRegex(w.slice(0, -1)) + '(?:y|ies)';
            return ln2EscapeRegex(w) + '(?:e?s|ing|ed|d)?';
        });
        try {
            const re = new RegExp('\\b' + wordPatterns.join('\\s+') + '\\b', 'i');
            const m = s.match(re);
            if (m) return { start: m.index, end: m.index + m[0].length };
        } catch (e) { /* bỏ qua nếu regex lỗi */ }
        return null;
    }

    // ----- Âm thanh hiệu ứng ĐÚNG / SAI (Web Audio API, không cần file mp3) -----
    let ln2SfxCtx = null;
    function getLn2SfxCtx() {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!ln2SfxCtx) ln2SfxCtx = new AC();
        if (ln2SfxCtx.state === 'suspended') ln2SfxCtx.resume();
        return ln2SfxCtx;
    }
    function ln2PlayTone(freq, startTime, duration, type, peakGain) {
        const ctx = getLn2SfxCtx();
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
    function ln2PlayCorrectSound() {
        ln2PlayTone(523.25, 0,    0.16, 'sine', 0.22); // C5
        ln2PlayTone(659.25, 0.12, 0.16, 'sine', 0.22); // E5
        ln2PlayTone(783.99, 0.24, 0.22, 'sine', 0.22); // G5
    }
    function ln2PlayWrongSound() {
        ln2PlayTone(180, 0,    0.18, 'square', 0.16);
        ln2PlayTone(140, 0.15, 0.22, 'square', 0.16);
    }

    // [MỚI] Phát file .mp3 do giảng viên gắn link (nếu có) thay cho giọng đọc tự động.
    // Dùng chung 1 thẻ <audio> để dễ dừng khi chuyển câu / chuyển tab.
    let ln2AudioEl = null;
    function ln2GetAudioEl() {
        if (!ln2AudioEl) {
            ln2AudioEl = new Audio();
            ln2AudioEl.preload = 'auto';
        }
        return ln2AudioEl;
    }
    // Nếu câu hỏi có "audio_url" (giảng viên đã gắn link .mp3) thì phát file đó; nếu không,
    // vẫn dùng giọng đọc tự động (Web Speech API) như trước đây — không ảnh hưởng các câu cũ.
    function ln2PlayItemAudio(item) {
        const url = ((item && item.audio_url) || '').trim();
        if (url) {
            const audio = ln2GetAudioEl();
            (async () => {
                try {
                    const playUrl = await resolvePlayableAudioUrl(url);
                    if (audio.dataset.rawSrc !== url) { audio.src = playUrl; audio.dataset.rawSrc = url; }
                    audio.currentTime = 0;
                    await audio.play();
                } catch (err) {
                    console.error('Lỗi khi phát file mp3 Nghe lv2:', err.message);
                    if (err && /băng thông|đăng nhập/.test(err.message || '')) alert(err.message);
                }
            })();
        } else {
            ln2Speak(item ? item.content : '');
        }
    }

    function ln2StopAudio() {
        if ('speechSynthesis' in window) window.speechSynthesis.cancel();
        if (ln2AudioEl) ln2AudioEl.pause();
    }
    // Rời khỏi trang/đổi tab trong lúc đang có audio phát dở -> dừng ngay.
    document.querySelectorAll('.main-tab-btn').forEach(btn => btn.addEventListener('click', ln2StopAudio));
    document.addEventListener('visibilitychange', () => { if (document.hidden) ln2StopAudio(); });
    window.addEventListener('blur', ln2StopAudio);

    function ln2Speak(text) {
        if (typeof window.speakEnglishWord === 'function') window.speakEnglishWord(text);
    }

    // ---------- Tải / lưu ngân hàng câu hỏi trên Supabase ----------
    let ln2Items = [];
    let ln2ItemsLoaded = false;

    async function ln2LoadItems(force) {
        if (ln2ItemsLoaded && !force) return ln2Items;
        try {
            const { data, error } = await sb
                .from(LN2_TABLE)
                .select('*')
                .order('created_at', { ascending: false });
            if (error) throw error;
            ln2Items = data || [];
            ln2ItemsLoaded = true;
        } catch (err) {
            console.error('Lỗi khi tải ngân hàng câu Nghe lv2:', err.message);
            ln2Items = [];
        }
        return ln2Items;
    }

    async function ln2CreateItemDB(payload) {
        const insertPayload = Object.assign({}, payload, { created_by: currentEmail });
        const { data, error } = await sb.from(LN2_TABLE).insert(insertPayload).select().single();
        if (error) throw error;
        return data;
    }
    async function ln2UpdateItemDB(id, payload) {
        const updatePayload = Object.assign({}, payload, { updated_at: new Date().toISOString(), updated_by: currentEmail });
        const { data, error } = await sb.from(LN2_TABLE).update(updatePayload).eq('id', id).select().single();
        if (error) throw error;
        return data;
    }
    async function ln2DeleteItemDB(id) {
        const { error } = await sb.from(LN2_TABLE).delete().eq('id', id);
        if (error) throw error;
    }

    // ---------- Điều hướng 3 cấp: Nghe lv2 -> (Soạn câu hỏi | Bắt đầu luyện tập) ----------
    ln2Card.addEventListener('click', () => {
        const stage1Panel = document.getElementById('ln-stage1-panel');
        if (stage1Panel) stage1Panel.style.display = 'none';
        ln2Panel.style.display = 'block';
        ln2RefreshIntro();
    });
    ln2BackBtn.addEventListener('click', () => {
        ln2Panel.style.display = 'none';
        const stage1Panel = document.getElementById('ln-stage1-panel');
        if (stage1Panel) stage1Panel.style.display = 'block';
    });

    async function ln2RefreshIntro() {
        ln2ManageBtn.style.display = isTeacher ? 'inline-block' : 'none';
        await ln2LoadItems();
        if (ln2ItemCountEl) ln2ItemCountEl.textContent = String(ln2Items.length);
        if (ln2StartCountEl) {
            ln2StartCountEl.textContent = ln2Items.length >= LN2_MIN_ITEMS
                ? `Ngẫu nhiên ${Math.min(LN2_TOTAL_QUESTIONS, ln2Items.length)} / ${ln2Items.length} câu đã soạn`
                : `Chưa đủ câu hỏi (${ln2Items.length}/${LN2_MIN_ITEMS} tối thiểu) — hãy quay lại sau`;
        }
    }

    ln2StartCard.addEventListener('click', ln2StartQuiz);

    // ---------- Khu vực giảng viên soạn câu hỏi ----------
    let ln2CurrentType = 'dien';
    let ln2EditingId = null;

    ln2ManageBtn.addEventListener('click', async () => {
        if (!isTeacher) { alert('Chỉ giảng viên mới dùng được chức năng này.'); return; }
        ln2Panel.style.display = 'none';
        ln2ManagePanel.style.display = 'block';
        ln2ResetForm();
        ln2ItemListEl.innerHTML = '<p class="kid-hint">Đang tải danh sách câu hỏi...</p>';
        await ln2LoadItems(true);
        ln2RenderItemList();
    });
    ln2ManageBackBtn.addEventListener('click', () => {
        ln2ManagePanel.style.display = 'none';
        ln2Panel.style.display = 'block';
        ln2RefreshIntro();
    });

    ln2TypeTabs.addEventListener('click', (e) => {
        if (ln2EditingId !== null) return; // đang sửa 1 câu -> khoá đổi loại giữa chừng
        const tab = e.target.closest('.ln2-type-tab');
        if (!tab) return;
        ln2TypeTabs.querySelectorAll('.ln2-type-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        ln2CurrentType = tab.dataset.ln2Type;
        ln2RenderAdminForm();
    });

    // [MỚI] Ô nhập link file .mp3 (tuỳ chọn) — dùng chung cho cả 4 dạng bài. Nếu để trống,
    // hệ thống vẫn dùng giọng đọc tự động (Web Speech API) như trước đây.
    const LN2_AUDIO_FIELD_HTML = `
        <div class="ln2-field">
            <label>Link file .mp3 (tuỳ chọn — tải lên Backblaze B2 hoặc nguồn công khai khác). Để trống nếu muốn dùng giọng đọc tự động.</label>
            <input type="text" id="ln2-f-audio-url" class="news-edit-input" placeholder="VD: https://.../cau-1.mp3">
        </div>
    `;

    // [MỚI] Đáp án trắc nghiệm: cho phép giảng viên thêm/bớt đáp án (tối thiểu 2, tối đa 8)
    // thay vì cố định đúng 4 đáp án như trước đây.
    const LN2_MC_MIN_OPTIONS = 2;
    const LN2_MC_MAX_OPTIONS = 8;

    // Dựng khối HTML các dòng đáp án (dùng chung cho render lần đầu và mỗi lần thêm/xoá).
    function ln2BuildMcOptionRowsHtml(values, answerIndex) {
        return values.map((val, i) => `
            <div class="news-quiz-edit-option-row" data-idx="${i}">
                <input type="radio" name="ln2-f-answer" value="${i}" id="ln2-f-answer-${i}" ${i === answerIndex ? 'checked' : ''}>
                <input type="text" id="ln2-f-opt-${i}" class="news-edit-input" placeholder="Đáp án ${String.fromCharCode(65 + i)}..." value="${ln2Esc(val)}">
                ${values.length > LN2_MC_MIN_OPTIONS ? `<button type="button" class="ln2-mc-remove-btn" data-remove-idx="${i}" title="Xoá đáp án này">✕</button>` : ''}
            </div>
        `).join('');
    }

    // Đọc lại các giá trị đáp án + đáp án đúng hiện có trên form (dùng trước khi thêm/xoá
    // một dòng, để không mất nội dung giảng viên đã gõ ở các dòng khác).
    function ln2ReadMcOptionsFromDom() {
        const rows = Array.from(document.querySelectorAll('#ln2-mc-edit-options [data-idx]'));
        const values = rows.map(row => {
            const inp = row.querySelector('input[type="text"]');
            return inp ? inp.value : '';
        });
        const checked = document.querySelector('input[name="ln2-f-answer"]:checked');
        const answerIndex = checked ? parseInt(checked.value, 10) : 0;
        return { values, answerIndex };
    }

    // Vẽ lại toàn bộ khối đáp án với danh sách giá trị mới (sau khi thêm/xoá 1 dòng) và
    // gắn lại sự kiện cho các nút xoá vừa tạo.
    function ln2RerenderMcOptions(values, answerIndex) {
        const wrap = document.getElementById('ln2-mc-edit-options');
        if (!wrap) return;
        const safeAnswerIndex = Math.min(Math.max(answerIndex, 0), values.length - 1);
        wrap.innerHTML = ln2BuildMcOptionRowsHtml(values, safeAnswerIndex);
        const addBtn = document.getElementById('ln2-mc-add-btn');
        if (addBtn) addBtn.style.display = values.length >= LN2_MC_MAX_OPTIONS ? 'none' : '';
        ln2WireMcRemoveButtons();
    }

    function ln2WireMcRemoveButtons() {
        document.querySelectorAll('#ln2-mc-edit-options .ln2-mc-remove-btn').forEach(btn => {
            btn.onclick = () => {
                const { values, answerIndex } = ln2ReadMcOptionsFromDom();
                if (values.length <= LN2_MC_MIN_OPTIONS) return;
                const removeIdx = parseInt(btn.dataset.removeIdx, 10);
                values.splice(removeIdx, 1);
                let newAnswerIndex = answerIndex;
                if (removeIdx === answerIndex) newAnswerIndex = 0;
                else if (removeIdx < answerIndex) newAnswerIndex = answerIndex - 1;
                ln2RerenderMcOptions(values, newAnswerIndex);
            };
        });
    }

    // Gắn sự kiện cho nút "+ Thêm đáp án" — chỉ cần gắn 1 lần mỗi khi form trắc nghiệm được
    // vẽ lại (nút này không bị vẽ lại khi thêm/xoá từng dòng đáp án).
    function ln2WireMcAddButton() {
        const addBtn = document.getElementById('ln2-mc-add-btn');
        if (!addBtn) return;
        addBtn.onclick = () => {
            const { values, answerIndex } = ln2ReadMcOptionsFromDom();
            if (values.length >= LN2_MC_MAX_OPTIONS) return;
            values.push('');
            ln2RerenderMcOptions(values, answerIndex);
        };
    }

    function ln2RenderAdminForm() {
        const t = ln2CurrentType;
        if (t === 'dien') {
            ln2AdminForm.innerHTML = `
                <div class="ln2-field">
                    <label>Câu tiếng Anh đầy đủ (sẽ được đọc to cho học viên nghe)</label>
                    <input type="text" id="ln2-f-sentence" class="news-edit-input" placeholder="VD: She goes to school by bike every morning.">
                </div>
                <div class="ln2-field">
                    <label>Từ / cụm từ cần điền (phải xuất hiện đúng trong câu trên)</label>
                    <input type="text" id="ln2-f-key" class="news-edit-input" placeholder="VD: goes">
                </div>
                <div class="ln2-field">
                    <label>Nghĩa tiếng Việt (tuỳ chọn)</label>
                    <input type="text" id="ln2-f-vi" class="news-edit-input" placeholder="VD: Cô ấy đi học bằng xe đạp mỗi sáng.">
                </div>
                ${LN2_AUDIO_FIELD_HTML}
            `;
        } else if (t === 'sap_cau') {
            ln2AdminForm.innerHTML = `
                <div class="ln2-field">
                    <label>Câu tiếng Anh đầy đủ (học viên nghe rồi sắp xếp lại các từ)</label>
                    <input type="text" id="ln2-f-sentence" class="news-edit-input" placeholder="VD: I usually get up at six.">
                </div>
                <div class="ln2-field">
                    <label>Nghĩa tiếng Việt (tuỳ chọn)</label>
                    <input type="text" id="ln2-f-vi" class="news-edit-input" placeholder="VD: Tôi thường thức dậy lúc 6 giờ.">
                </div>
                ${LN2_AUDIO_FIELD_HTML}
            `;
        } else if (t === 'sap_chu') {
            ln2AdminForm.innerHTML = `
                <div class="ln2-field">
                    <label>Một từ tiếng Anh (không dấu cách — học viên nghe rồi sắp xếp lại chữ cái)</label>
                    <input type="text" id="ln2-f-word" class="news-edit-input" placeholder="VD: beautiful">
                </div>
                <div class="ln2-field">
                    <label>Nghĩa tiếng Việt (tuỳ chọn)</label>
                    <input type="text" id="ln2-f-vi" class="news-edit-input" placeholder="VD: xinh đẹp">
                </div>
                ${LN2_AUDIO_FIELD_HTML}
            `;
        } else if (t === 'trac_nghiem') {
            ln2AdminForm.innerHTML = `
                <div class="ln2-field">
                    <label>Câu tiếng Anh (sẽ được đọc to cho học viên nghe)</label>
                    <input type="text" id="ln2-f-sentence" class="news-edit-input" placeholder="VD: What time does the movie start?">
                </div>
                <div class="ln2-field">
                    <label>Câu hỏi hiển thị cho học viên (tuỳ chọn — VD: "What time does the movie start?" hoặc câu hỏi tiếng Việt tương ứng). Để trống nếu chỉ muốn học viên nghe rồi chọn đúng câu đã nghe, không cần hiện câu hỏi riêng.</label>
                    <input type="text" id="ln2-f-question" class="news-edit-input" placeholder="VD: Mấy giờ phim bắt đầu?">
                </div>
                <div class="ln2-field">
                    <label>Đáp án (tối thiểu 2 — tick chọn đáp án đúng)</label>
                    <div class="ln2-mc-edit-options news-quiz-edit-options" id="ln2-mc-edit-options">
                        ${ln2BuildMcOptionRowsHtml(['', '', '', ''], 0)}
                    </div>
                    <button type="button" id="ln2-mc-add-btn" class="ln2-mc-add-btn">+ Thêm đáp án</button>
                </div>
                <div class="ln2-field">
                    <label>Nghĩa tiếng Việt (tuỳ chọn)</label>
                    <input type="text" id="ln2-f-vi" class="news-edit-input" placeholder="VD: Mấy giờ phim bắt đầu?">
                </div>
                ${LN2_AUDIO_FIELD_HTML}
            `;
            ln2WireMcRemoveButtons();
            ln2WireMcAddButton();
        }
    }

    // preserveStatus=true: giữ nguyên thông báo trạng thái hiện có thay vì xoá ngay — dùng
    // ngay sau khi lưu thành công để giảng viên vẫn kịp thấy thông báo "Đã lưu...".
    function ln2ResetForm(preserveStatus) {
        ln2EditingId = null;
        ln2TypeTabs.classList.remove('is-locked');
        ln2AdminSaveBtn.textContent = '➕ Thêm câu hỏi';
        ln2AdminCancelBtn.style.display = 'none';
        if (!preserveStatus) {
            ln2AdminStatus.textContent = '';
            ln2AdminStatus.className = 'ln2-admin-status';
        }
        ln2RenderAdminForm();
    }
    ln2AdminCancelBtn.addEventListener('click', () => ln2ResetForm());

    function ln2PopulateFormForEdit(item) {
        ln2CurrentType = item.type;
        ln2TypeTabs.querySelectorAll('.ln2-type-tab').forEach(t => t.classList.toggle('active', t.dataset.ln2Type === item.type));
        ln2RenderAdminForm();
        if (item.type === 'dien') {
            document.getElementById('ln2-f-sentence').value = item.content || '';
            document.getElementById('ln2-f-key').value = item.blank_key || '';
        } else if (item.type === 'sap_cau') {
            document.getElementById('ln2-f-sentence').value = item.content || '';
        } else if (item.type === 'sap_chu') {
            document.getElementById('ln2-f-word').value = item.content || '';
        } else if (item.type === 'trac_nghiem') {
            document.getElementById('ln2-f-sentence').value = item.content || '';
            const questionEl = document.getElementById('ln2-f-question');
            if (questionEl) questionEl.value = item.question_text || '';
            // Số đáp án của câu này có thể khác 4 (giảng viên có thể thêm/bớt) — vẽ lại đúng
            // số lượng + giá trị đã lưu, thay vì chỉ điền vào 4 ô mặc định.
            const savedOptions = (item.options && item.options.length >= LN2_MC_MIN_OPTIONS)
                ? item.options.slice()
                : ['', ''];
            ln2RerenderMcOptions(savedOptions, item.answer_index || 0);
        }
        const viEl = document.getElementById('ln2-f-vi');
        if (viEl) viEl.value = item.vi || '';
        const audioUrlEl = document.getElementById('ln2-f-audio-url');
        if (audioUrlEl) audioUrlEl.value = item.audio_url || '';

        ln2EditingId = item.id;
        ln2TypeTabs.classList.add('is-locked');
        ln2AdminSaveBtn.textContent = '💾 Lưu thay đổi';
        ln2AdminCancelBtn.style.display = 'inline-block';
        ln2AdminStatus.textContent = '';
        ln2AdminStatus.className = 'ln2-admin-status';
        if (typeof ln2AdminForm.scrollIntoView === 'function') ln2AdminForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    function ln2CollectFormPayload() {
        const t = ln2CurrentType;
        const viEl = document.getElementById('ln2-f-vi');
        const vi = viEl ? viEl.value.trim() : '';
        // [MỚI] Link file .mp3 (tuỳ chọn) — để trống thì hệ thống dùng giọng đọc tự động.
        const audioUrlEl = document.getElementById('ln2-f-audio-url');
        const audioUrl = audioUrlEl ? audioUrlEl.value.trim() : '';

        if (t === 'dien') {
            const sentence = (document.getElementById('ln2-f-sentence').value || '').trim();
            const key = (document.getElementById('ln2-f-key').value || '').trim();
            if (!sentence || !key) throw new Error('Vui lòng nhập đủ câu tiếng Anh và từ cần điền.');
            if (!ln2FindKeySpan(sentence, key)) throw new Error('Không tìm thấy từ/cụm từ cần điền trong câu — hãy kiểm tra lại chính tả.');
            return { type: t, content: sentence, blank_key: key, vi, options: null, answer_index: null, audio_url: audioUrl || null };
        }
        if (t === 'sap_cau') {
            const sentence = (document.getElementById('ln2-f-sentence').value || '').trim();
            if (ln2SplitWords(sentence).length < 2) throw new Error('Câu cần có ít nhất 2 từ để sắp xếp.');
            return { type: t, content: sentence, blank_key: null, vi, options: null, answer_index: null, audio_url: audioUrl || null };
        }
        if (t === 'sap_chu') {
            const word = (document.getElementById('ln2-f-word').value || '').trim();
            if (!word) throw new Error('Vui lòng nhập từ tiếng Anh.');
            if (/\s/.test(word)) throw new Error('Chỉ nhập MỘT từ, không chứa dấu cách.');
            if (word.replace(/[^a-zA-Z]/g, '').length < 2) throw new Error('Từ cần có ít nhất 2 chữ cái.');
            return { type: t, content: word, blank_key: null, vi, options: null, answer_index: null, audio_url: audioUrl || null };
        }
        if (t === 'trac_nghiem') {
            const sentence = (document.getElementById('ln2-f-sentence').value || '').trim();
            const questionEl = document.getElementById('ln2-f-question');
            const questionText = questionEl ? questionEl.value.trim() : '';
            const { values: options } = ln2ReadMcOptionsFromDom();
            const trimmedOptions = options.map(o => o.trim());
            if (!sentence) throw new Error('Vui lòng nhập câu tiếng Anh.');
            if (trimmedOptions.length < LN2_MC_MIN_OPTIONS) throw new Error(`Cần tối thiểu ${LN2_MC_MIN_OPTIONS} đáp án.`);
            if (trimmedOptions.some(o => !o)) throw new Error('Vui lòng nhập đủ nội dung cho tất cả các đáp án.');
            const checked = document.querySelector('input[name="ln2-f-answer"]:checked');
            const answerIndex = checked ? parseInt(checked.value, 10) : 0;
            return { type: t, content: sentence, blank_key: null, vi, options: trimmedOptions, answer_index: answerIndex, audio_url: audioUrl || null, question_text: questionText || null };
        }
        throw new Error('Loại câu hỏi không hợp lệ.');
    }

    ln2AdminSaveBtn.addEventListener('click', async () => {
        if (!isTeacher) return;
        let payload;
        try {
            payload = ln2CollectFormPayload();
        } catch (err) {
            ln2AdminStatus.textContent = '⚠️ ' + err.message;
            ln2AdminStatus.className = 'ln2-admin-status is-error';
            return;
        }
        ln2AdminSaveBtn.disabled = true;
        ln2AdminStatus.textContent = 'Đang lưu...';
        ln2AdminStatus.className = 'ln2-admin-status';
        try {
            if (ln2EditingId !== null) {
                const updated = await ln2UpdateItemDB(ln2EditingId, payload);
                const idx = ln2Items.findIndex(it => it.id === ln2EditingId);
                if (idx !== -1) ln2Items[idx] = updated;
                ln2AdminStatus.textContent = '✅ Đã lưu thay đổi.';
            } else {
                const created = await ln2CreateItemDB(payload);
                ln2Items.unshift(created);
                ln2AdminStatus.textContent = '✅ Đã thêm câu hỏi mới.';
            }
            ln2ResetForm(true);
            ln2RenderItemList();
        } catch (err) {
            ln2AdminStatus.textContent = '❌ Lưu thất bại: ' + err.message;
            ln2AdminStatus.className = 'ln2-admin-status is-error';
        } finally {
            ln2AdminSaveBtn.disabled = false;
        }
    });

    function ln2RenderItemList() {
        if (!ln2Items.length) {
            ln2ItemListEl.innerHTML = '<p class="kid-hint">Chưa có câu hỏi nào — hãy soạn câu đầu tiên ở khung bên trên.</p>';
            return;
        }
        ln2ItemListEl.innerHTML = ln2Items.map(item => {
            const meta = LN2_TYPE_META[item.type] || { label: item.type, icon: '' };
            return `
                <div class="ln2-item-row" data-item-id="${item.id}">
                    <span class="ln2-item-type-badge">${meta.icon} ${ln2Esc(meta.label)}</span>
                    ${item.audio_url ? '<span class="ln2-item-audio-badge" title="Đã gắn link .mp3">🎵</span>' : ''}
                    <span class="ln2-item-preview">${ln2Esc(item.content)}</span>
                    <div class="ln2-item-actions">
                        <button type="button" class="ln2-item-edit-btn" data-id="${item.id}" title="Sửa">✏️</button>
                        <button type="button" class="ln2-item-delete-btn" data-id="${item.id}" title="Xóa">🗑️</button>
                    </div>
                </div>
            `;
        }).join('');
    }

    ln2ItemListEl.addEventListener('click', async (e) => {
        const editBtn = e.target.closest('.ln2-item-edit-btn');
        const delBtn = e.target.closest('.ln2-item-delete-btn');
        if (editBtn) {
            const item = ln2Items.find(it => String(it.id) === editBtn.dataset.id);
            if (item) ln2PopulateFormForEdit(item);
            return;
        }
        if (delBtn) {
            const item = ln2Items.find(it => String(it.id) === delBtn.dataset.id);
            if (!item) return;
            if (!confirm(`Xóa câu hỏi "${item.content}"? Hành động này không thể hoàn tác.`)) return;
            try {
                await ln2DeleteItemDB(item.id);
                ln2Items = ln2Items.filter(it => it.id !== item.id);
                ln2RenderItemList();
                if (ln2EditingId === item.id) ln2ResetForm();
            } catch (err) {
                alert('Xóa thất bại: ' + err.message);
            }
        }
    });

    // ---------- Làm bài luyện tập (học viên) ----------
    let ln2State = null;

    async function ln2StartQuiz() {
        ln2QuizPanel.style.display = 'block';
        ln2Panel.style.display = 'none';
        ln2ResultArea.style.display = 'none';
        ln2QuizPlayArea.style.display = 'block';
        ln2QuizProgress.textContent = '';
        ln2QuizBody.innerHTML = '<p class="kid-hint">Đang chuẩn bị câu hỏi...</p>';
        ln2QuizControls.innerHTML = '';
        ln2QuizFeedback.innerHTML = '';
        ln2QuizFeedback.className = 'thcs-translate-feedback';

        await ln2LoadItems();
        if (ln2Items.length < LN2_MIN_ITEMS) {
            ln2QuizBody.innerHTML = `<p class="kid-hint">⚠️ Kho câu hỏi Nghe lv2 chưa đủ để luyện tập (cần ít nhất ${LN2_MIN_ITEMS} câu). Hãy quay lại sau khi giảng viên soạn thêm câu hỏi nhé!</p>`;
            return;
        }

        const picked = ln2Shuffle(ln2Items).slice(0, Math.min(LN2_TOTAL_QUESTIONS, ln2Items.length));
        ln2State = { questions: picked, index: 0, score: 0, busy: false };
        ln2RenderQuestion();
    }

    function ln2RenderQuestion() {
        if (!ln2State) return;
        ln2State.busy = false;
        ln2StopAudio();
        ln2QuizFeedback.innerHTML = '';
        ln2QuizFeedback.className = 'thcs-translate-feedback';
        ln2QuizProgress.textContent = `Câu ${ln2State.index + 1} / ${ln2State.questions.length} — Điểm: ${ln2State.score}`;

        const q = ln2State.questions[ln2State.index];

        if (q.type === 'dien') {
            const span = ln2FindKeySpan(q.content, q.blank_key);
            let sentenceHtml;
            if (span) {
                const before = q.content.slice(0, span.start);
                const answerPart = q.content.slice(span.start, span.end);
                const after = q.content.slice(span.end);
                const widthCh = Math.max(answerPart.length + 2, 4);
                sentenceHtml = ln2Esc(before) +
                    `<input type="text" id="ln2-blank-input" class="thcs-translate-blank-input" style="width:${widthCh}ch" autocomplete="off" autocapitalize="off" spellcheck="false">` +
                    ln2Esc(after);
                ln2State.blankAnswer = answerPart;
            } else {
                sentenceHtml = ln2Esc(q.content);
                ln2State.blankAnswer = q.blank_key || '';
            }
            ln2QuizBody.innerHTML = `
                <div class="ln-play-row">
                    <button type="button" class="kid-btn kid-btn-primary" id="ln2-play-btn">🔊 Nghe câu</button>
                </div>
                <div class="thcs-translate-sentence">${sentenceHtml}</div>
            `;
            document.getElementById('ln2-play-btn').addEventListener('click', () => ln2PlayItemAudio(q));
            ln2QuizControls.innerHTML = `<button type="button" class="kid-btn kid-btn-primary" id="ln2-check-btn">✔️ Kiểm tra</button>`;
            const input = document.getElementById('ln2-blank-input');
            input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ln2CheckAnswer(); } });
            document.getElementById('ln2-check-btn').addEventListener('click', ln2CheckAnswer);
            input.focus();
        } else if (q.type === 'sap_cau') {
            ln2RenderArrangeQuestion(ln2SplitWords(q.content), {
                playLabel: '🔊 Nghe câu',
                instructionText: 'Bấm lần lượt các từ theo đúng thứ tự bạn đã nghe được.',
                onPlay: () => ln2PlayItemAudio(q)
            });
        } else if (q.type === 'sap_chu') {
            ln2RenderArrangeQuestion(ln2SplitLetters(q.content), {
                playLabel: '🔊 Nghe từ',
                instructionText: 'Bấm lần lượt các chữ cái theo đúng thứ tự bạn đã nghe được.',
                onPlay: () => ln2PlayItemAudio(q)
            });
        } else if (q.type === 'trac_nghiem') {
            const options = q.options || [];
            const optOrder = ln2Shuffle(options.map((_, i) => i));
            const questionHtml = q.question_text
                ? `<p class="ln2-mc-question">${ln2Esc(q.question_text)}</p>`
                : '';
            ln2QuizBody.innerHTML = `
                <div class="ln-play-row">
                    <button type="button" class="kid-btn kid-btn-primary" id="ln2-play-btn">🔊 Nghe câu</button>
                </div>
                ${questionHtml}
                <div class="ln2-mc-grid" id="ln2-mc-grid">
                    ${optOrder.map((origIdx, pos) => `
                        <button type="button" class="ln2-mc-option" data-oi="${origIdx}">
                            <span class="ln2-mc-letter">${String.fromCharCode(65 + pos)}</span>
                            <span class="ln2-mc-text">${ln2Esc(options[origIdx])}</span>
                        </button>
                    `).join('')}
                </div>
            `;
            document.getElementById('ln2-play-btn').addEventListener('click', () => ln2PlayItemAudio(q));
            ln2QuizControls.innerHTML = '';
            ln2State.mcSelected = null;
            document.getElementById('ln2-mc-grid').addEventListener('click', (e) => {
                const btn = e.target.closest('.ln2-mc-option');
                if (!btn || ln2State.busy) return;
                ln2State.mcSelected = parseInt(btn.dataset.oi, 10);
                ln2CheckAnswer();
            });
        }
    }

    // Dùng chung cho "sap_cau" (đơn vị = từ) và "sap_chu" (đơn vị = chữ cái). Khoá theo VỊ TRÍ
    // gốc (không phải theo giá trị chữ/từ) để xử lý đúng cả khi có ký tự/từ trùng lặp.
    function ln2RenderArrangeQuestion(units, opts) {
        ln2State.arrangeUnits = units;
        ln2State.arrangeAnswer = [];
        ln2QuizBody.innerHTML = `
            <div class="ln-play-row">
                <button type="button" class="kid-btn kid-btn-primary" id="ln2-play-btn">${opts.playLabel}</button>
            </div>
            <p class="kid-hint">${opts.instructionText}</p>
            <div class="ln-answer-slots" id="ln2-answer-slots"></div>
            <div class="ln-chip-row" id="ln2-chip-row"></div>
        `;
        document.getElementById('ln2-play-btn').addEventListener('click', opts.onPlay);

        const chipRow = document.getElementById('ln2-chip-row');
        ln2Shuffle(units.map((_, i) => i)).forEach((i) => {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'ln-chip';
            chip.textContent = units[i];
            chip.dataset.key = String(i);
            chip.addEventListener('click', () => {
                if (ln2State.busy || chip.classList.contains('is-picked')) return;
                chip.classList.add('is-picked');
                ln2State.arrangeAnswer.push(i);
                ln2RenderArrangeSlots();
            });
            chipRow.appendChild(chip);
        });
        ln2RenderArrangeSlots();

        ln2QuizControls.innerHTML = `
            <button type="button" class="kid-btn" id="ln2-undo-btn">↩️ Bỏ mục cuối</button>
            <button type="button" class="kid-btn kid-btn-primary" id="ln2-check-btn">✔️ Kiểm tra</button>
        `;
        document.getElementById('ln2-undo-btn').addEventListener('click', () => {
            if (ln2State.busy || !ln2State.arrangeAnswer.length) return;
            const removedIdx = ln2State.arrangeAnswer.pop();
            const chip = chipRow.querySelector(`[data-key="${removedIdx}"]`);
            if (chip) chip.classList.remove('is-picked');
            ln2RenderArrangeSlots();
        });
        document.getElementById('ln2-check-btn').addEventListener('click', ln2CheckAnswer);
    }

    function ln2RenderArrangeSlots() {
        const slotsEl = document.getElementById('ln2-answer-slots');
        if (!slotsEl) return;
        const units = ln2State.arrangeUnits;
        const answer = ln2State.arrangeAnswer;
        slotsEl.innerHTML = units.map((_, i) => {
            const idx = answer[i];
            return `<span class="ln-slot ${idx !== undefined ? 'is-filled' : ''}">${idx !== undefined ? ln2Esc(units[idx]) : (i + 1)}</span>`;
        }).join('');
    }

    function ln2CheckAnswer() {
        if (!ln2State || ln2State.busy) return;
        const q = ln2State.questions[ln2State.index];
        let isCorrect = false;
        let correctText = '';

        if (q.type === 'dien') {
            const input = document.getElementById('ln2-blank-input');
            const userVal = ln2Normalize(input.value);
            if (!userVal) { input.focus(); return; }
            correctText = q.content;
            isCorrect = userVal === ln2Normalize(ln2State.blankAnswer);
            input.disabled = true;
            if (!isCorrect) input.classList.add('is-wrong');
        } else if (q.type === 'sap_cau' || q.type === 'sap_chu') {
            const units = ln2State.arrangeUnits;
            if (ln2State.arrangeAnswer.length < units.length) return; // chưa sắp xếp đủ
            correctText = q.content;
            isCorrect = ln2State.arrangeAnswer.every((idx, i) => idx === i);
        } else if (q.type === 'trac_nghiem') {
            if (ln2State.mcSelected === null || ln2State.mcSelected === undefined) return;
            correctText = q.options[q.answer_index];
            isCorrect = ln2State.mcSelected === q.answer_index;
            document.querySelectorAll('#ln2-mc-grid .ln2-mc-option').forEach(btn => {
                const oi = parseInt(btn.dataset.oi, 10);
                btn.classList.add('is-disabled');
                if (oi === q.answer_index) btn.classList.add('is-correct');
                else if (oi === ln2State.mcSelected) btn.classList.add('is-wrong');
            });
        }

        ln2State.busy = true;
        if (isCorrect) ln2State.score++;
        if (isCorrect) ln2PlayCorrectSound(); else ln2PlayWrongSound();
        ln2QuizFeedback.className = 'thcs-translate-feedback ' + (isCorrect ? 'is-correct' : 'is-wrong');
        ln2QuizFeedback.innerHTML = isCorrect
            ? '✅ Chính xác!'
            : `❌ Chưa đúng. Đáp án đúng: <span class="tf-answer"><b>${ln2Esc(correctText)}</b></span>${q.vi ? `<br><span class="tf-answer">${ln2Esc(q.vi)}</span>` : ''}`;

        // [SỬA] Đúng thì tự động chuyển sang câu tiếp theo (không cần bấm gì); sai thì giữ
        // nguyên kết quả + đáp án đúng trên màn hình, chỉ chuyển câu khi học viên chủ động bấm.
        const isLastQuestion = ln2State.index + 1 >= ln2State.questions.length;
        const ln2GoNext = () => {
            ln2State.index++;
            if (ln2State.index >= ln2State.questions.length) ln2FinishQuiz();
            else ln2RenderQuestion();
        };

        if (isCorrect) {
            ln2QuizControls.innerHTML = '';
            const sessionState = ln2State;
            sessionState.autoNextTimer = setTimeout(() => {
                if (ln2State !== sessionState) return; // học viên đã rời màn hình/đổi phiên khác
                sessionState.autoNextTimer = null;
                ln2GoNext();
            }, 1200);
        } else {
            ln2QuizControls.innerHTML = `<button type="button" class="kid-btn kid-btn-primary" id="ln2-next-btn">${isLastQuestion ? '🏁 Xem kết quả' : '➡️ Câu tiếp theo'}</button>`;
            const ln2NextBtn = document.getElementById('ln2-next-btn');
            ln2NextBtn.addEventListener('click', ln2GoNext);
            ln2NextBtn.focus();
        }
    }

    function ln2FinishQuiz() {
        ln2StopAudio();
        ln2QuizPlayArea.style.display = 'none';
        ln2ResultArea.style.display = 'block';
        const total = ln2State.questions.length;
        const pct = Math.round((ln2State.score / total) * 100);
        ln2ResultBox.innerHTML = `
            <div class="ln-result-emoji">${pct >= 80 ? '🏆' : (pct >= 50 ? '👍' : '💪')}</div>
            <h3>Kết quả: ${ln2State.score} / ${total} câu đúng (${pct}%)</h3>
            <div class="thcs-translate-actions">
                <button type="button" class="kid-btn kid-btn-primary" id="ln2-retry-btn">🔄 Làm lại (20 câu mới)</button>
                <button type="button" class="kid-btn" id="ln2-back-result-btn">← Quay lại</button>
            </div>
        `;
        document.getElementById('ln2-retry-btn').addEventListener('click', () => ln2StartQuiz());
        document.getElementById('ln2-back-result-btn').addEventListener('click', () => {
            ln2ResultArea.style.display = 'none';
            ln2QuizPanel.style.display = 'none';
            ln2Panel.style.display = 'block';
            ln2RefreshIntro();
        });
    }

    ln2QuizBackBtn.addEventListener('click', () => {
        ln2StopAudio();
        if (ln2State && ln2State.autoNextTimer) { clearTimeout(ln2State.autoNextTimer); ln2State.autoNextTimer = null; }
        ln2QuizPanel.style.display = 'none';
        ln2Panel.style.display = 'block';
        ln2RefreshIntro();
    });
})();
// ===== KẾT THÚC: TAB "LUYỆN KỸ NĂNG" > "🎧 NGHE" — NGHE LV2 =====

// ===================================================================
// ===== BẮT ĐẦU: TAB "LUYỆN KỸ NĂNG" > "🎧 NGHE" — NGHE LV3 (NGHE HIỂU ĐOẠN HỘI THOẠI) =====
// Khác với Nghe lv2 (mỗi câu chỉ 1 dạng bài, nghe 1 câu ngắn), Nghe lv3 dùng 1 NGÂN HÀNG
// ĐOẠN HỘI THOẠI do giảng viên tự soạn, lưu ở bảng "listening_lv3_items" trên Supabase (xem
// file "listening_lv3_setup.sql" để tạo bảng + policy RLS). Mỗi đoạn hội thoại gồm:
//   - audio_url : link file .mp3 đoạn hội thoại (giảng viên tự paste vào, BẮT BUỘC)
//   - title     : tiêu đề/bối cảnh (tuỳ chọn)
//   - questions : một MẢNG câu hỏi con đi kèm, mỗi câu thuộc 1 trong 3 dạng:
//       + mcq        : trắc nghiệm (nhiều đáp án, 1 đáp án đúng)
//       + fill_blank : điền từ/cụm từ (so khớp gần đúng, không phân biệt hoa thường/dấu câu)
//       + essay      : tự luận (so khớp MỀM theo từ khoá với "đáp án mẫu" giảng viên nhập; nếu
//                      để trống đáp án mẫu thì KHÔNG chấm điểm — chỉ cần học viên có viết gì đó
//                      là được coi là hoàn thành, phù hợp câu hỏi mở không có đáp án cố định)
// Học viên nghe 1 đoạn hội thoại rồi trả lời hết các câu hỏi con của đoạn đó, bấm "Kiểm tra"
// 1 lần để chấm tất cả cùng lúc. Mỗi lượt luyện tập lấy random tối đa 10 đoạn hội thoại.
// ===================================================================
(() => {
    const ln3Card = document.getElementById('ln-lv3-card');
    if (!ln3Card) return;

    // ---------- Tham chiếu DOM ----------
    const ln3Panel        = document.getElementById('ln3-panel');
    const ln3BackBtn      = document.getElementById('ln3-back-btn');
    const ln3ManageBtn    = document.getElementById('ln3-manage-btn');
    const ln3ItemCountEl  = document.getElementById('ln3-item-count');
    const ln3StartCard    = document.getElementById('ln3-start-card');
    const ln3StartCountEl = document.getElementById('ln3-start-count');

    const ln3ManagePanel    = document.getElementById('ln3-manage-panel');
    const ln3ManageBackBtn  = document.getElementById('ln3-manage-back-btn');
    const ln3AudioUrlInput  = document.getElementById('ln3-f-audio-url');
    const ln3TitleInput     = document.getElementById('ln3-f-title');
    const ln3SubqListEl     = document.getElementById('ln3-subq-list');
    const ln3AddSubqBtn     = document.getElementById('ln3-add-subq-btn');
    const ln3AdminStatus    = document.getElementById('ln3-admin-status');
    const ln3AdminSaveBtn   = document.getElementById('ln3-admin-save-btn');
    const ln3AdminCancelBtn = document.getElementById('ln3-admin-cancel-btn');
    const ln3ItemListEl     = document.getElementById('ln3-item-list');

    const ln3QuizPanel    = document.getElementById('ln3-quiz-panel');
    const ln3QuizBackBtn  = document.getElementById('ln3-quiz-back-btn');
    const ln3QuizPlayArea = document.getElementById('ln3-quiz-play-area');
    const ln3QuizProgress = document.getElementById('ln3-quiz-progress');
    const ln3QuizBody     = document.getElementById('ln3-quiz-body');
    const ln3QuizControls = document.getElementById('ln3-quiz-controls');
    const ln3QuizFeedback = document.getElementById('ln3-quiz-feedback');
    const ln3ResultArea   = document.getElementById('ln3-quiz-result-area');
    const ln3ResultBox    = document.getElementById('ln3-result-box');

    const LN3_TABLE = 'listening_lv3_items';
    const LN3_TOTAL_ITEMS = 10; // số đoạn hội thoại tối đa mỗi lượt luyện tập
    const LN3_MIN_ITEMS = 3;    // số đoạn hội thoại tối thiểu trong ngân hàng để cho phép bắt đầu
    const LN3_SUBQ_MIN = 1;
    const LN3_SUBQ_MAX = 8;
    const LN3_MC_MIN_OPTIONS = 2;
    const LN3_MC_MAX_OPTIONS = 6;
    const LN3_SUBQ_TYPE_META = {
        mcq:        { label: 'Trắc nghiệm', icon: '☑️' },
        fill_blank: { label: 'Điền từ',     icon: '📝' },
        essay:      { label: 'Tự luận',     icon: '✍️' }
    };

    // ---------- Tiện ích dùng chung (tách riêng, không phụ thuộc các khối Nghe khác) ----------
    function ln3Esc(s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    // So khớp CHẶT (dùng cho trắc nghiệm/điền từ): bỏ hoa-thường, bỏ mọi ký tự không phải
    // chữ/số, so sánh tuyệt đối — khớp đúng cách "dien" của Nghe lv2 để hành vi nhất quán.
    function ln3NormalizeStrict(s) {
        return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    }
    // So khớp MỀM theo từ khoá (dùng cho tự luận): giữ khoảng trắng để tách được từng từ.
    function ln3NormalizeLoose(s) {
        return String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    }
    function ln3Shuffle(arr) {
        const copy = arr.slice();
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    }
    // Chấm "tự luận" theo kiểu so khớp MỀM: nếu giảng viên không nhập đáp án mẫu -> không chấm,
    // chỉ cần học viên có viết nội dung là được (phù hợp câu hỏi mở, không có đáp án cố định).
    // Nếu có đáp án mẫu -> coi là đúng khi phần lớn (>=60%) các từ khoá (>=3 ký tự) trong đáp án
    // mẫu xuất hiện trong câu trả lời của học viên — không yêu cầu đúng từng chữ như điền từ, vì
    // tự luận thường được diễn đạt theo nhiều cách khác nhau. Đây là cách chấm GẦN ĐÚNG (heuristic),
    // không thể thay thế việc giảng viên tự đọc và chấm bằng tay cho các câu tự luận phức tạp.
    function ln3EssayIsCorrect(sampleAnswer, userText) {
        const key = ln3NormalizeLoose(sampleAnswer);
        const userNorm = ln3NormalizeLoose(userText);
        if (!key) return !!userNorm; // không có đáp án mẫu -> chỉ cần có viết gì đó là được
        if (!userNorm) return false;
        const keyWords = key.split(' ').filter(w => w.length >= 3);
        if (!keyWords.length) return userNorm.includes(key);
        const matched = keyWords.filter(w => userNorm.includes(w)).length;
        return (matched / keyWords.length) >= 0.6;
    }

    // ============================================================================
    // ===== KHỐI NỘI DUNG DÙNG CHUNG CHO ĐỀ BÀI (đoạn văn / đóng khung / bảng /
    // hình ảnh) — áp dụng được cho CẢ 3 dạng câu (Trắc nghiệm / Điền từ / Tự luận).
    // Dùng lại ĐÚNG cơ chế đã có ở tab "Kiểm tra" > "IELTS Listening Test": giảng
    // viên bôi đen từ/cụm từ rồi bấm gạch chân (nút U) để biến thành CHỖ TRỐNG.
    // Chỗ trống chỉ thực sự tạo ra ô nhập khi dạng câu là "Điền từ" — ở "Trắc
    // nghiệm"/"Tự luận" gạch chân chỉ đơn thuần là định dạng hiển thị (không có
    // tác dụng chấm điểm). Có thể gõ nhiều đáp án đúng cho 1 chỗ trống, cách nhau
    // bằng dấu "|" (vd: colour|color) TRƯỚC khi bôi đen.
    // Đây là bản sao độc lập của cơ chế bên "IELTS Listening Test" (2 IIFE tách
    // biệt, không dùng chung scope) — cố tình KHÔNG đụng vào code gốc bên đó để
    // tránh ảnh hưởng tính năng đang chạy tốt.
    // ============================================================================
    function ln3Uid(prefix) { return (prefix || 'blk') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8); }

    function ln3CreateRichEditor(initialHtml, placeholder, hint, small) {
        const wrap = document.createElement('div');
        wrap.className = 'ctest-rich-wrap';
        wrap.innerHTML =
            '<div class="ctest-rich-toolbar">' +
                '<button type="button" class="ctest-rich-btn" data-cmd="bold" title="In đậm"><b>B</b></button>' +
                '<button type="button" class="ctest-rich-btn" data-cmd="underline" title="Gạch chân = tạo chỗ trống (chỉ có tác dụng ở dạng Điền từ)"><u>U</u></button>' +
                '<button type="button" class="ctest-rich-btn" data-cmd="italic" title="In nghiêng"><i>I</i></button>' +
                (hint ? '<span class="ctest-rich-hint">' + hint + '</span>' : '') +
            '</div>' +
            '<div class="ctest-rich-editable' + (small ? ' ctest-rich-small' : '') + '" contenteditable="true" data-placeholder="' + ln3Esc(placeholder || '') + '"></div>';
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
    function ln3RichHtml(wrap) {
        const ed = wrap && wrap.querySelector ? wrap.querySelector('.ctest-rich-editable') : null;
        return ed ? ed.innerHTML.trim() : '';
    }
    // [SỬA LỖI] Trước đây chỉ tìm thẻ <u> thật (querySelectorAll('u')). Vấn đề: khi giảng viên
    // bấm CẢ "In đậm" (B) LẪN "Gạch chân" (U) cho cùng 1 từ, một số trình duyệt (đặc biệt
    // Safari trên iPhone/iPad/Mac) không lồng gọn <u> bên trong <b> như Chrome/Edge, mà tạo ra
    // 1 phần tử có "text-decoration: underline" trong thuộc tính style thay vì thẻ <u> — khiến
    // querySelectorAll('u') không tìm thấy từ đó. Hậu quả: từ đó KHÔNG bị biến thành chỗ trống
    // (vẫn hiện nguyên chữ, không có ô nhập), nên nếu đó là chỗ trống duy nhất của câu, câu đó
    // không bao giờ có ô nào để điền/chấm đúng — học viên bấm "Kiểm tra" nhưng không có gì để
    // kiểm tra cả. Hàm này tìm CẢ 2 kiểu: thẻ <u> thật lẫn phần tử có text-decoration:underline
    // trong style, và loại các phần tử lồng bên trong 1 phần tử gạch chân khác để không đếm
    // trùng 1 chỗ trống nhiều lần.
    function ln3IsUnderlineEl(el) {
        if (!el || el.nodeType !== 1) return false;
        if (el.tagName.toLowerCase() === 'u') return true;
        const style = el.getAttribute('style') || '';
        return /text-decoration[^;"]*underline/i.test(style);
    }
    function ln3FindUnderlineEls(container) {
        const all = Array.from(container.querySelectorAll('*')).filter(ln3IsUnderlineEl);
        return all.filter(el => !all.some(other => other !== el && other.contains(el)));
    }
    // Đếm nhanh số chỗ trống (gạch chân) trong 1 đoạn HTML nguồn.
    function ln3CountBlanksInHtml(html) {
        const d = document.createElement('div');
        d.innerHTML = html || '';
        return ln3FindUnderlineEls(d).length;
    }
    // Tách các phần tử gạch chân trong 1 đoạn HTML thành các "chỗ trống" — mỗi chỗ trống có
    // thể chấp nhận NHIỀU đáp án đúng, phân cách bằng dấu "|".
    function ln3ParseBlanks(html) {
        const container = document.createElement('div');
        container.innerHTML = html || '';
        const blanks = [];
        ln3FindUnderlineEls(container).forEach((elm) => {
            const raw = elm.textContent.trim();
            const accepted = raw.split('|').map(s => s.trim()).filter(Boolean);
            const marker = document.createElement('span');
            marker.className = 'ilt-blank-slot';
            marker.setAttribute('data-blank-idx', String(blanks.length));
            blanks.push({ accepted: accepted.length ? accepted : [raw], display: raw });
            elm.replaceWith(marker);
        });
        return { displayHtml: container.innerHTML, blanks };
    }


    // Trường chèn hình: dán URL hoặc tải ảnh trực tiếp lên Supabase Storage.
    function ln3ImageField(initialUrl) {
        const wrap = document.createElement('div');
        wrap.className = 'ctest-image-field ilt-image-field';
        wrap.innerHTML =
            '<label class="news-quiz-edit-label">Hình minh hoạ (tuỳ chọn)</label>' +
            '<div class="ilt-image-row">' +
                '<input type="text" class="news-edit-input ctest-image-url-input" placeholder="Dán link ảnh, hoặc tải ảnh lên ở nút bên cạnh...">' +
                '<label class="grammar-admin-btn ilt-upload-btn">📤 Tải ảnh lên<input type="file" accept="image/*" class="ilt-image-file-input" style="display:none;"></label>' +
            '</div>' +
            '<span class="ilt-upload-status"></span>' +
            '<img class="ctest-image-preview" style="display:none;">';
        const input = wrap.querySelector('.ctest-image-url-input');
        const preview = wrap.querySelector('.ctest-image-preview');
        const fileIn = wrap.querySelector('.ilt-image-file-input');
        const statusEl = wrap.querySelector('.ilt-upload-status');
        input.value = initialUrl || '';
        function refreshPreview() {
            const url = input.value.trim();
            if (url) { preview.src = url; preview.style.display = 'block'; }
            else { preview.style.display = 'none'; }
        }
        input.addEventListener('input', refreshPreview);
        fileIn.addEventListener('change', async () => {
            const file = fileIn.files && fileIn.files[0];
            if (!file) return;
            if (file.size > 5 * 1024 * 1024) { alert('Ảnh tối đa 5MB.'); fileIn.value = ''; return; }
            statusEl.textContent = 'Đang tải ảnh lên...';
            try {
                const path = (currentEmail || 'gv').split('@')[0] + '/' + Date.now() + '_' + file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
                const { error: upErr } = await sb.storage.from(LN3_IMAGE_BUCKET).upload(path, file, { cacheControl: '3600', upsert: false });
                if (upErr) throw upErr;
                const ref = SUPABASE_URL.split('://')[1].split('.')[0];
                input.value = `https://${ref}.supabase.co/storage/v1/object/public/${LN3_IMAGE_BUCKET}/${path}`;
                refreshPreview();
                statusEl.textContent = '✅ Đã tải ảnh lên.';
            } catch (err) {
                statusEl.textContent = '❌ Tải ảnh thất bại: ' + err.message;
            }
            fileIn.value = '';
        });
        refreshPreview();
        return wrap;
    }
    function ln3ImageUrl(wrap) {
        const input = wrap && wrap.querySelector ? wrap.querySelector('.ctest-image-url-input') : null;
        return input ? input.value.trim() : '';
    }

    // ---- Khung (chrome) dùng chung cho mọi khối: nhãn tên khối + nút xoá ----
    function ln3BlockShell(type, label) {
        const el = document.createElement('div');
        el.className = 'ilt-block ilt-block-' + type;
        el.dataset.blockType = type;
        el.dataset.blockId = ln3Uid('blk');
        el.innerHTML =
            '<div class="ilt-block-header">' +
                '<span class="ilt-block-label">' + label + '</span>' +
                '<span class="ilt-block-actions">' +
                    '<button type="button" class="ilt-block-remove-btn" title="Xoá khối này">🗑️</button>' +
                '</span>' +
            '</div>';
        return el;
    }
    function ln3WireBlockChrome(el, body) {
        body.classList.add('ilt-block-body');
        el.appendChild(body);
        el.querySelector('.ilt-block-remove-btn').addEventListener('click', () => {
            if (!confirm('Xoá khối nội dung này?')) return;
            el.remove();
        });
        return el;
    }

    // ---- Khối: Đoạn văn / Đoạn văn đóng khung ----
    function ln3BuildParagraphBlock(data, framed) {
        const el = ln3BlockShell(framed ? 'framed' : 'paragraph', framed ? '📦 Đoạn văn đóng khung' : '📝 Đoạn văn');
        const body = document.createElement('div');
        const editor = ln3CreateRichEditor(
            data.html || '',
            'Nhập đoạn văn... Nếu là dạng Điền từ: bôi đen từ/cụm từ cần ẩn rồi bấm U để biến thành chỗ trống.',
            'Bôi đen rồi bấm <u>U</u> (gạch chân) để tạo chỗ trống — chỉ có tác dụng ở dạng "Điền từ". Có thể gõ nhiều đáp án đúng, cách nhau bằng "|".'
        );
        editor.classList.add('ln3-paragraph-editor');
        body.appendChild(editor);
        const countEl = document.createElement('div');
        countEl.className = 'ilt-block-count-hint';
        body.appendChild(countEl);
        function refreshCount() {
            const n = ln3CountBlanksInHtml(ln3RichHtml(editor));
            countEl.textContent = n ? ('→ ' + n + ' chỗ trống trong đoạn này') : '→ chưa có chỗ trống nào (chỉ hiển thị)';
        }
        editor.addEventListener('input', refreshCount);
        refreshCount();
        return ln3WireBlockChrome(el, body);
    }
    function ln3CollectParagraphBlock(el, framed) {
        return { id: el.dataset.blockId, type: framed ? 'framed' : 'paragraph', html: ln3RichHtml(el.querySelector('.ln3-paragraph-editor')) };
    }

    // ---- Khối: Bảng — tiện ích ghép ô (occupancy grid), giống hệt cơ chế IELTS Listening Test ----
    function ln3TableOccupancy(tableEl) {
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
    function ln3RebuildTable(tableEl, grid, cellPos, numRows, numCols, makeCellFn) {
        tableEl.innerHTML = '';
        for (let r = 0; r < numRows; r++) {
            const tr = document.createElement('tr');
            for (let c = 0; c < numCols; c++) {
                const td = grid[r] && grid[r][c];
                if (!td) continue;
                const pos = cellPos.get(td);
                if (!pos || pos.row !== r || pos.col !== c) continue;
                const cellDiv = td.querySelector('.ilt-table-cell');
                const newTd = makeCellFn(cellDiv ? cellDiv.innerHTML : '');
                if (pos.colspan > 1) newTd.colSpan = pos.colspan;
                if (pos.rowspan > 1) newTd.rowSpan = pos.rowspan;
                tr.appendChild(newTd);
            }
            tableEl.appendChild(tr);
        }
    }
    function ln3RefreshMergeUI(tableEl, onUnmerge) {
        Array.from(tableEl.querySelectorAll(':scope > tr > td')).forEach(td => {
            const isMerged = (td.colSpan > 1 || td.rowSpan > 1);
            td.classList.toggle('ilt-cell-merged', isMerged);
            let btn = td.querySelector('.ilt-unmerge-btn');
            if (isMerged && !btn) {
                btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'ilt-unmerge-btn';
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
    function ln3MergeSelectedCells(tableEl, makeCellFn) {
        const selected = Array.from(tableEl.querySelectorAll('td.ilt-cell-selected'));
        if (selected.length < 2) { alert('Giữ phím Ctrl (⌘ trên Mac) rồi bấm chọn ít nhất 2 ô cần ghép, sau đó bấm "Ghép ô".'); return; }
        const { grid, cellPos, numRows, numCols } = ln3TableOccupancy(tableEl);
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
            .map(td => { const cd = td.querySelector('.ilt-table-cell'); return cd ? cd.innerHTML.trim() : ''; })
            .filter(Boolean)
            .join('<br>');
        const masterCellDiv = master.querySelector('.ilt-table-cell');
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
        ln3RebuildTable(tableEl, newGrid, newCellPos, numRows, numCols, makeCellFn);
    }
    function ln3UnmergeCell(tableEl, td, makeCellFn) {
        const { grid, cellPos, numRows, numCols } = ln3TableOccupancy(tableEl);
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
        ln3RebuildTable(tableEl, newGrid, newCellPos, numRows, numCols, makeCellFn);
    }
    function ln3BuildTableBlock(data) {
        const el = ln3BlockShell('table', '📊 Bảng');
        const body = document.createElement('div');
        body.classList.add('ilt-table-block-body');

        const toolbar = document.createElement('div');
        toolbar.className = 'ctest-rich-toolbar ilt-table-toolbar';
        toolbar.innerHTML =
            '<button type="button" class="ctest-rich-btn" data-cmd="bold" title="In đậm"><b>B</b></button>' +
            '<button type="button" class="ctest-rich-btn" data-cmd="underline" title="Gạch chân = tạo chỗ trống (chỉ ở dạng Điền từ)"><u>U</u></button>' +
            '<button type="button" class="ctest-rich-btn" data-cmd="italic" title="In nghiêng"><i>I</i></button>' +
            '<span class="ctest-rich-hint">Bấm vào 1 ô rồi bôi đen từ cần ẩn, bấm <u>U</u> để tạo chỗ trống trong ô đó. Giữ <b>Ctrl</b> (⌘ trên Mac) rồi bấm chọn nhiều ô liền khối để ghép; bấm ✂️ trên ô đã ghép để tách ra.</span>';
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
        tableWrap.className = 'ilt-table-editor-wrap';
        const table = document.createElement('table');
        table.className = 'ilt-table-editor';
        tableWrap.appendChild(table);
        body.appendChild(tableWrap);

        function makeCell(html) {
            const td = document.createElement('td');
            const cell = document.createElement('div');
            cell.className = 'ilt-table-cell';
            cell.contentEditable = 'true';
            cell.innerHTML = html || '';
            cell.addEventListener('focus', () => { lastFocusedCell = cell; });
            td.appendChild(cell);
            return td;
        }
        function currentColCount() {
            const occ = ln3TableOccupancy(table);
            return occ.numCols || 2;
        }
        function addRow(cellsHtml) {
            const tr = document.createElement('tr');
            const cols = cellsHtml || new Array(currentColCount()).fill('');
            cols.forEach(h => tr.appendChild(makeCell(h)));
            table.appendChild(tr);
            refreshMerge();
        }
        table.addEventListener('mousedown', (e) => {
            if (!(e.ctrlKey || e.metaKey)) return;
            const cellDiv = e.target.closest('.ilt-table-cell');
            if (!cellDiv) return;
            e.preventDefault();
            const td = cellDiv.closest('td');
            if (td) td.classList.toggle('ilt-cell-selected');
        });
        function refreshMerge() {
            ln3RefreshMergeUI(table, (td) => {
                ln3UnmergeCell(table, td, makeCell);
                refreshMerge();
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
        ctrlRow.className = 'ilt-table-controls';
        ctrlRow.innerHTML =
            '<button type="button" class="ctest-add-row-btn" data-act="add-row">+ Thêm dòng</button>' +
            '<button type="button" class="ctest-add-row-btn" data-act="add-col">+ Thêm cột</button>' +
            '<button type="button" class="ctest-add-row-btn" data-act="del-row">- Xoá dòng cuối</button>' +
            '<button type="button" class="ctest-add-row-btn" data-act="del-col">- Xoá cột cuối</button>' +
            '<button type="button" class="ctest-add-row-btn ilt-merge-btn" data-act="merge">🔀 Ghép ô đã chọn</button>';
        body.appendChild(ctrlRow);
        ctrlRow.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-act]');
            if (!btn) return;
            const act = btn.dataset.act;
            if (act === 'add-row') { addRow(); }
            else if (act === 'add-col') { Array.from(table.querySelectorAll(':scope > tr')).forEach(tr => tr.appendChild(makeCell(''))); refreshMerge(); }
            else if (act === 'del-row') {
                const occ = ln3TableOccupancy(table);
                if (occ.numRows <= 1) return;
                const lastRow = occ.numRows - 1;
                let blocked = false;
                occ.cellPos.forEach(pos => { if (pos.rowspan > 1 && pos.row < lastRow && pos.row + pos.rowspan - 1 >= lastRow) blocked = true; });
                if (blocked) { alert('Không thể xoá dòng cuối vì có ô đã ghép trải xuống dòng này. Hãy bấm ✂️ để bỏ ghép ô đó trước.'); return; }
                if (table.children.length > 1) table.lastElementChild.remove();
                refreshMerge();
            }
            else if (act === 'del-col') {
                const occ = ln3TableOccupancy(table);
                if (occ.numCols <= 1) return;
                const lastCol = occ.numCols - 1;
                let blocked = false;
                occ.cellPos.forEach(pos => { if (pos.colspan > 1 && pos.col < lastCol && pos.col + pos.colspan - 1 >= lastCol) blocked = true; });
                if (blocked) { alert('Không thể xoá cột cuối vì có ô đã ghép trải qua cột này. Hãy bấm ✂️ để bỏ ghép ô đó trước.'); return; }
                Array.from(table.querySelectorAll(':scope > tr')).forEach(tr => { if (tr.lastElementChild) tr.lastElementChild.remove(); });
                refreshMerge();
            }
            else if (act === 'merge') {
                ln3MergeSelectedCells(table, makeCell);
                refreshMerge();
            }
        });

        return ln3WireBlockChrome(el, body);
    }
    function ln3CollectTableBlock(el) {
        const rows = Array.from(el.querySelectorAll('.ilt-table-editor > tr')).map(tr =>
            Array.from(tr.children).map(td => {
                const cellDiv = td.querySelector('.ilt-table-cell');
                const html = cellDiv ? cellDiv.innerHTML.trim() : '';
                const colspan = td.colSpan > 1 ? td.colSpan : 1;
                const rowspan = td.rowSpan > 1 ? td.rowSpan : 1;
                return (colspan > 1 || rowspan > 1) ? { html, colspan, rowspan } : html;
            })
        );
        return { id: el.dataset.blockId, type: 'table', rows };
    }

    // ---- Khối: Hình ảnh ----
    function ln3BuildImageBlock(data) {
        const el = ln3BlockShell('image', '🖼️ Hình ảnh');
        const body = document.createElement('div');
        body.appendChild(ln3ImageField(data.url));
        const capInput = document.createElement('input');
        capInput.type = 'text';
        capInput.className = 'news-edit-input ilt-image-caption-input';
        capInput.placeholder = 'Chú thích ảnh (tuỳ chọn)';
        capInput.value = data.caption || '';
        body.appendChild(capInput);
        return ln3WireBlockChrome(el, body);
    }
    function ln3CollectImageBlock(el) {
        return {
            id: el.dataset.blockId, type: 'image',
            url: ln3ImageUrl(el.querySelector('.ilt-image-field')),
            caption: el.querySelector('.ilt-image-caption-input').value.trim()
        };
    }

    const LN3_BLOCK_BUILDERS = {
        paragraph: (d) => ln3BuildParagraphBlock(d, false),
        framed:    (d) => ln3BuildParagraphBlock(d, true),
        table:     ln3BuildTableBlock,
        image:     ln3BuildImageBlock
    };
    const LN3_BLOCK_COLLECTORS = {
        paragraph: (el) => ln3CollectParagraphBlock(el, false),
        framed:    (el) => ln3CollectParagraphBlock(el, true),
        table:     ln3CollectTableBlock,
        image:     ln3CollectImageBlock
    };
    function ln3BuildBlock(type, data) {
        const fn = LN3_BLOCK_BUILDERS[type];
        return fn ? fn(data || {}) : null;
    }
    function ln3CollectBlock(el) {
        const fn = LN3_BLOCK_COLLECTORS[el.dataset.blockType];
        return fn ? fn(el) : null;
    }
    function ln3CountBlockBlanksLive(el) {
        const type = el.dataset.blockType;
        if (type === 'paragraph' || type === 'framed') return ln3CountBlanksInHtml(ln3RichHtml(el.querySelector('.ln3-paragraph-editor')));
        if (type === 'table') {
            let n = 0;
            el.querySelectorAll('.ilt-table-cell').forEach(c => { n += ln3CountBlanksInHtml(c.innerHTML); });
            return n;
        }
        return 0;
    }
    // Chuyển 1 chuỗi "prompt" kiểu CŨ (chưa có blocks, VD dữ liệu đã lưu từ trước khi có tính năng
    // này) thành 1 khối "đoạn văn" đơn giản để hiển thị/soạn tiếp — không tự tạo chỗ trống nào.
    function ln3LegacyBlocksFromPrompt(promptText) {
        return [{ id: ln3Uid('blk'), type: 'paragraph', html: ln3Esc(promptText || '') }];
    }
    // ---- Hiển thị TĨNH (không tạo chỗ trống) — dùng cho đề bài Trắc nghiệm / Tự luận ----
    function ln3RenderBlockStatic(block) {
        if (block.type === 'paragraph' || block.type === 'framed') {
            const div = document.createElement('div');
            div.className = 'ilt-view-paragraph' + (block.type === 'framed' ? ' ilt-view-framed' : '');
            div.innerHTML = block.html || '';
            return div;
        }
        if (block.type === 'table') {
            const wrap = document.createElement('div');
            wrap.className = 'ilt-view-table-wrap';
            const table = document.createElement('table');
            table.className = 'ilt-view-table';
            (block.rows || []).forEach(row => {
                const tr = document.createElement('tr');
                row.forEach(cell => {
                    const isObj = cell && typeof cell === 'object';
                    const td = document.createElement('td');
                    if (isObj && cell.colspan > 1) td.colSpan = cell.colspan;
                    if (isObj && cell.rowspan > 1) td.rowSpan = cell.rowspan;
                    td.innerHTML = isObj ? (cell.html || '') : (cell || '');
                    tr.appendChild(td);
                });
                table.appendChild(tr);
            });
            wrap.appendChild(table);
            return wrap;
        }
        if (block.type === 'image') {
            const wrap = document.createElement('div');
            wrap.className = 'ilt-view-image-wrap';
            if (block.url) { const img = document.createElement('img'); img.src = block.url; img.className = 'ilt-view-image'; wrap.appendChild(img); }
            if (block.caption) { const cap = document.createElement('div'); cap.className = 'ilt-view-image-caption'; cap.textContent = block.caption; wrap.appendChild(cap); }
            return wrap;
        }
        return document.createElement('div');
    }
    // ---- Hiển thị dùng khi LÀM BÀI dạng "Điền từ" — biến chỗ trống thành ô nhập, ghi nhận đáp
    // án vào ln3State.subAnswers[subqIdx] (map theo "key" của từng chỗ trống) và gom thông tin đáp
    // án đúng của từng chỗ trống vào mảng blankMeta để chấm điểm ở bước Kiểm tra.
    function ln3RenderBlockForTake(block, subqIdx, blankMeta) {
        if (block.type === 'paragraph' || block.type === 'framed') {
            const div = document.createElement('div');
            div.className = 'ilt-view-paragraph' + (block.type === 'framed' ? ' ilt-view-framed' : '');
            const { displayHtml, blanks } = ln3ParseBlanks(block.html || '');
            div.innerHTML = displayHtml;
            div.querySelectorAll('.ilt-blank-slot').forEach(slot => {
                const idx = Number(slot.getAttribute('data-blank-idx'));
                const b = blanks[idx];
                const key = block.id + ':' + idx;
                blankMeta.push({ key, accepted: b.accepted });
                const input = document.createElement('input');
                input.type = 'text';
                input.className = 'ilt-blank-input';
                input.autocomplete = 'off'; input.autocapitalize = 'off'; input.spellcheck = false;
                input.addEventListener('input', () => { ln3State.subAnswers[subqIdx][key] = input.value; });
                slot.replaceWith(input);
            });
            return div;
        }
        if (block.type === 'table') {
            const wrap = document.createElement('div');
            wrap.className = 'ilt-view-table-wrap';
            const table = document.createElement('table');
            table.className = 'ilt-view-table';
            (block.rows || []).forEach((row, rIdx) => {
                const tr = document.createElement('tr');
                row.forEach((cell, cIdx) => {
                    const isObj = cell && typeof cell === 'object';
                    const cellHtml = isObj ? cell.html : cell;
                    const td = document.createElement('td');
                    if (isObj && cell.colspan > 1) td.colSpan = cell.colspan;
                    if (isObj && cell.rowspan > 1) td.rowSpan = cell.rowspan;
                    const { displayHtml, blanks } = ln3ParseBlanks(cellHtml || '');
                    td.innerHTML = displayHtml;
                    td.querySelectorAll('.ilt-blank-slot').forEach(slot => {
                        const idx = Number(slot.getAttribute('data-blank-idx'));
                        const b = blanks[idx];
                        const key = block.id + ':cell' + rIdx + '_' + cIdx + ':' + idx;
                        blankMeta.push({ key, accepted: b.accepted });
                        const input = document.createElement('input');
                        input.type = 'text';
                        input.className = 'ilt-blank-input';
                        input.autocomplete = 'off'; input.autocapitalize = 'off'; input.spellcheck = false;
                        input.addEventListener('input', () => { ln3State.subAnswers[subqIdx][key] = input.value; });
                        slot.replaceWith(input);
                    });
                    tr.appendChild(td);
                });
                table.appendChild(tr);
            });
            wrap.appendChild(table);
            return wrap;
        }
        if (block.type === 'image') return ln3RenderBlockStatic(block);
        return document.createElement('div');
    }

    // ----- Âm thanh hiệu ứng ĐÚNG / SAI (Web Audio API, không cần file mp3) -----
    let ln3SfxCtx = null;
    function getLn3SfxCtx() {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!ln3SfxCtx) ln3SfxCtx = new AC();
        if (ln3SfxCtx.state === 'suspended') ln3SfxCtx.resume();
        return ln3SfxCtx;
    }
    function ln3PlayTone(freq, startTime, duration, type, peakGain) {
        const ctx = getLn3SfxCtx();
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
    function ln3PlayCorrectSound() {
        ln3PlayTone(523.25, 0,    0.16, 'sine', 0.22);
        ln3PlayTone(659.25, 0.12, 0.16, 'sine', 0.22);
        ln3PlayTone(783.99, 0.24, 0.22, 'sine', 0.22);
    }
    function ln3PlayWrongSound() {
        ln3PlayTone(180, 0,    0.18, 'square', 0.16);
        ln3PlayTone(140, 0.15, 0.22, 'square', 0.16);
    }

    // ----- Phát file .mp3 đoạn hội thoại (LUÔN có link, do giảng viên bắt buộc phải gắn) -----
    let ln3AudioEl = null;
    function ln3GetAudioEl() {
        if (!ln3AudioEl) {
            ln3AudioEl = new Audio();
            ln3AudioEl.preload = 'auto';
        }
        return ln3AudioEl;
    }
    function ln3PlayItemAudio(item) {
        const url = ((item && item.audio_url) || '').trim();
        if (!url) return;
        const audio = ln3GetAudioEl();
        (async () => {
            try {
                const playUrl = await resolvePlayableAudioUrl(url);
                if (audio.dataset.rawSrc !== url) { audio.src = playUrl; audio.dataset.rawSrc = url; }
                audio.currentTime = 0;
                await audio.play();
            } catch (err) {
                console.error('Lỗi khi phát file mp3 Nghe lv3:', err.message);
                if (err && /băng thông|đăng nhập/.test(err.message || '')) alert(err.message);
            }
        })();
    }
    function ln3StopAudio() {
        if (ln3AudioEl) ln3AudioEl.pause();
    }
    document.querySelectorAll('.main-tab-btn').forEach(btn => btn.addEventListener('click', ln3StopAudio));
    document.addEventListener('visibilitychange', () => { if (document.hidden) ln3StopAudio(); });
    window.addEventListener('blur', ln3StopAudio);

    // ---------- Tải / lưu ngân hàng đoạn hội thoại trên Supabase ----------
    let ln3Items = [];
    let ln3ItemsLoaded = false;

    async function ln3LoadItems(force) {
        if (ln3ItemsLoaded && !force) return ln3Items;
        try {
            const { data, error } = await sb
                .from(LN3_TABLE)
                .select('*')
                .order('created_at', { ascending: false });
            if (error) throw error;
            ln3Items = data || [];
            ln3ItemsLoaded = true;
        } catch (err) {
            console.error('Lỗi khi tải ngân hàng đoạn hội thoại Nghe lv3:', err.message);
            ln3Items = [];
        }
        return ln3Items;
    }
    async function ln3CreateItemDB(payload) {
        const insertPayload = Object.assign({}, payload, { created_by: currentEmail });
        const { data, error } = await sb.from(LN3_TABLE).insert(insertPayload).select().single();
        if (error) throw error;
        return data;
    }
    async function ln3UpdateItemDB(id, payload) {
        const updatePayload = Object.assign({}, payload, { updated_at: new Date().toISOString(), updated_by: currentEmail });
        const { data, error } = await sb.from(LN3_TABLE).update(updatePayload).eq('id', id).select().single();
        if (error) throw error;
        return data;
    }
    async function ln3DeleteItemDB(id) {
        const { error } = await sb.from(LN3_TABLE).delete().eq('id', id);
        if (error) throw error;
    }

    // ---------- Điều hướng: Nghe lv3 -> (Soạn hội thoại | Bắt đầu luyện tập) ----------
    ln3Card.addEventListener('click', () => {
        const stage1Panel = document.getElementById('ln-stage1-panel');
        if (stage1Panel) stage1Panel.style.display = 'none';
        ln3Panel.style.display = 'block';
        ln3RefreshIntro();
    });
    ln3BackBtn.addEventListener('click', () => {
        ln3Panel.style.display = 'none';
        const stage1Panel = document.getElementById('ln-stage1-panel');
        if (stage1Panel) stage1Panel.style.display = 'block';
    });

    async function ln3RefreshIntro() {
        ln3ManageBtn.style.display = isTeacher ? 'inline-block' : 'none';
        await ln3LoadItems();
        if (ln3ItemCountEl) ln3ItemCountEl.textContent = String(ln3Items.length);
        if (ln3StartCountEl) {
            ln3StartCountEl.textContent = ln3Items.length >= LN3_MIN_ITEMS
                ? `Ngẫu nhiên ${Math.min(LN3_TOTAL_ITEMS, ln3Items.length)} / ${ln3Items.length} đoạn hội thoại đã soạn`
                : `Chưa đủ đoạn hội thoại (${ln3Items.length}/${LN3_MIN_ITEMS} tối thiểu) — hãy quay lại sau`;
        }
    }
    ln3StartCard.addEventListener('click', ln3StartQuiz);

    // ================= Khu vực giảng viên soạn hội thoại =================
    let ln3EditingId = null;
    let ln3DraftIdSeq = 0;
    let ln3Draft = []; // mảng câu hỏi con đang soạn dở trên form

    function ln3NewSubQuestion(type) {
        ln3DraftIdSeq++;
        return {
            localId: 'q' + ln3DraftIdSeq,
            type: type || 'mcq',
            blocks: [{ id: ln3Uid('blk'), type: 'paragraph', html: '' }],
            options: ['', ''],
            answerIndex: 0,
            answer: ''
        };
    }

    // Đọc lại TOÀN BỘ giá trị đang có trên form vào ln3Draft — gọi TRƯỚC mỗi lần thay đổi cấu
    // trúc (thêm/xoá câu hỏi, đổi dạng câu hỏi, thêm/xoá đáp án) để không mất nội dung giảng
    // viên đã gõ ở những câu/khối/đáp án khác.
    function ln3ReadDraftFromDom() {
        document.querySelectorAll('#ln3-subq-list .ln3-subq-card').forEach(card => {
            const q = ln3Draft.find(x => x.localId === card.dataset.localId);
            if (!q) return;
            const blocksListEl = card.querySelector(':scope > .ln3-subq-blocks-list');
            if (blocksListEl) {
                q.blocks = Array.from(blocksListEl.children).map(ln3CollectBlock).filter(Boolean);
            }
            if (q.type === 'mcq') {
                const optionInputs = Array.from(card.querySelectorAll('.ln3-mc-opt-text'));
                if (optionInputs.length) q.options = optionInputs.map(inp => inp.value);
                const checked = card.querySelector('input[type="radio"]:checked');
                if (checked) q.answerIndex = parseInt(checked.value, 10);
            } else if (q.type === 'essay') {
                const ansEl = card.querySelector('.ln3-subq-answer');
                if (ansEl) q.answer = ansEl.value;
            }
            // fill_blank: không còn ô "đáp án" riêng — đáp án nằm ngay trong các chỗ trống
            // (gạch chân) bên trong q.blocks, đã được đọc ở trên.
        });
    }

    function ln3BuildMcOptionRowsHtml(q) {
        return q.options.map((val, i) => `
            <div class="news-quiz-edit-option-row" data-idx="${i}">
                <input type="radio" name="ln3-answer-${q.localId}" value="${i}" ${i === q.answerIndex ? 'checked' : ''}>
                <input type="text" class="news-edit-input ln3-mc-opt-text" placeholder="Đáp án ${String.fromCharCode(65 + i)}..." value="${ln3Esc(val)}">
                ${q.options.length > LN3_MC_MIN_OPTIONS ? `<button type="button" class="ln3-subq-remove-btn ln3-mc-opt-remove-btn" data-remove-idx="${i}" title="Xoá đáp án này">✕</button>` : ''}
            </div>
        `).join('');
    }

    // Xây khung câu hỏi con dưới dạng DOM thật (không phải chuỗi HTML) vì khối "đoạn văn/bảng/
    // hình ảnh" cần các phần tử contenteditable còn sống (rich text, bảng, tải ảnh...).
    function ln3BuildSubqCard(q, idx) {
        const card = document.createElement('div');
        card.className = 'ln3-subq-card';
        card.dataset.localId = q.localId;

        const head = document.createElement('div');
        head.className = 'ln3-subq-head';
        head.innerHTML = `
            <span class="ln3-subq-num">Câu ${idx + 1}</span>
            <select class="ln3-subq-type-select">
                <option value="mcq" ${q.type === 'mcq' ? 'selected' : ''}>☑️ Trắc nghiệm</option>
                <option value="fill_blank" ${q.type === 'fill_blank' ? 'selected' : ''}>📝 Điền từ (đoạn văn)</option>
                <option value="essay" ${q.type === 'essay' ? 'selected' : ''}>✍️ Tự luận</option>
            </select>
            ${ln3Draft.length > LN3_SUBQ_MIN ? `<button type="button" class="ln3-subq-remove-btn ln3-subq-remove-whole-btn" title="Xoá câu hỏi này">🗑️</button>` : ''}
        `;
        card.appendChild(head);

        // ---- Khối nội dung đề bài: đoạn văn / đóng khung / bảng / hình ảnh ----
        // Dùng chung cho CẢ 3 dạng câu — ở dạng "Điền từ", chỗ trống (gạch chân) trong các khối
        // đoạn văn/bảng chính là đáp án; ở "Trắc nghiệm"/"Tự luận" đây chỉ là nội dung đề bài.
        const blocksList = document.createElement('div');
        blocksList.className = 'ilt-blocks-list ln3-subq-blocks-list';
        const initialBlocks = (q.blocks && q.blocks.length) ? q.blocks : [{ id: ln3Uid('blk'), type: 'paragraph', html: '' }];
        initialBlocks.forEach(b => {
            const nb = ln3BuildBlock(b.type, b);
            if (nb) blocksList.appendChild(nb);
        });
        card.appendChild(blocksList);

        const addBar = document.createElement('div');
        addBar.className = 'ilt-add-block-bar';
        addBar.innerHTML =
            '<button type="button" class="ctest-type-btn" data-add-block="paragraph">📝 Đoạn văn</button>' +
            '<button type="button" class="ctest-type-btn" data-add-block="framed">📦 Đóng khung</button>' +
            '<button type="button" class="ctest-type-btn" data-add-block="table">📊 Bảng</button>' +
            '<button type="button" class="ctest-type-btn" data-add-block="image">🖼️ Hình ảnh</button>';
        addBar.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-add-block]');
            if (!btn) return;
            const nb = ln3BuildBlock(btn.dataset.addBlock, {});
            if (nb) blocksList.appendChild(nb);
            if (blankTotalHint) refreshBlankTotalHint();
        });
        card.appendChild(addBar);

        let blankTotalHint = null;
        function refreshBlankTotalHint() {
            let total = 0;
            blocksList.querySelectorAll(':scope > .ilt-block').forEach(b => { total += ln3CountBlockBlanksLive(b); });
            blankTotalHint.textContent = total
                ? `→ Tổng cộng ${total} chỗ trống ở câu này. So khớp không phân biệt hoa/thường, dấu câu, khoảng trắng.`
                : '⚠️ Câu này chưa có chỗ trống nào — hãy bôi đen từ/cụm từ cần ẩn trong đoạn văn hoặc bảng phía trên rồi bấm gạch chân (nút U).';
        }

        if (q.type === 'mcq') {
            const optWrap = document.createElement('div');
            optWrap.className = 'ln2-mc-edit-options';
            optWrap.setAttribute('data-mc-options', '');
            optWrap.innerHTML = ln3BuildMcOptionRowsHtml(q);
            card.appendChild(optWrap);
            if (q.options.length < LN3_MC_MAX_OPTIONS) {
                const addOptBtn = document.createElement('button');
                addOptBtn.type = 'button';
                addOptBtn.className = 'ln2-mc-add-btn ln3-mc-opt-add-btn';
                addOptBtn.textContent = '+ Thêm đáp án';
                card.appendChild(addOptBtn);
            }
        } else if (q.type === 'fill_blank') {
            blankTotalHint = document.createElement('div');
            blankTotalHint.className = 'ln3-subq-answer-hint ln3-subq-blank-total-hint';
            card.appendChild(blankTotalHint);
            blocksList.addEventListener('input', refreshBlankTotalHint);
            refreshBlankTotalHint();
        } else if (q.type === 'essay') {
            const ansInput = document.createElement('input');
            ansInput.type = 'text';
            ansInput.className = 'news-edit-input ln3-subq-answer';
            ansInput.placeholder = 'Đáp án mẫu (tuỳ chọn, dùng để chấm gần đúng)...';
            ansInput.value = q.answer || '';
            card.appendChild(ansInput);
            const hint = document.createElement('div');
            hint.className = 'ln3-subq-answer-hint';
            hint.textContent = 'Để trống nếu là câu hỏi mở, không có đáp án cố định — hệ thống sẽ không chấm đúng/sai, chỉ cần học viên viết câu trả lời.';
            card.appendChild(hint);
        }

        return card;
    }

    function ln3RenderSubqForm() {
        ln3SubqListEl.innerHTML = '';
        ln3Draft.forEach((q, i) => ln3SubqListEl.appendChild(ln3BuildSubqCard(q, i)));
        ln3WireSubqEvents();
    }

    function ln3WireSubqEvents() {
        document.querySelectorAll('#ln3-subq-list .ln3-subq-card').forEach(card => {
            const localId = card.dataset.localId;
            const typeSelect = card.querySelector('.ln3-subq-type-select');
            typeSelect.addEventListener('change', () => {
                ln3ReadDraftFromDom();
                const q = ln3Draft.find(x => x.localId === localId);
                if (!q) return;
                q.type = typeSelect.value;
                if (q.type === 'mcq' && (!q.options || q.options.length < LN3_MC_MIN_OPTIONS)) q.options = ['', ''];
                ln3RenderSubqForm();
            });
            const removeWholeBtn = card.querySelector('.ln3-subq-remove-whole-btn');
            if (removeWholeBtn) {
                removeWholeBtn.addEventListener('click', () => {
                    ln3ReadDraftFromDom();
                    ln3Draft = ln3Draft.filter(x => x.localId !== localId);
                    ln3RenderSubqForm();
                });
            }
            const addOptBtn = card.querySelector('.ln3-mc-opt-add-btn');
            if (addOptBtn) {
                addOptBtn.addEventListener('click', () => {
                    ln3ReadDraftFromDom();
                    const q = ln3Draft.find(x => x.localId === localId);
                    if (!q || q.options.length >= LN3_MC_MAX_OPTIONS) return;
                    q.options.push('');
                    ln3RenderSubqForm();
                });
            }
            card.querySelectorAll('.ln3-mc-opt-remove-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    ln3ReadDraftFromDom();
                    const q = ln3Draft.find(x => x.localId === localId);
                    if (!q || q.options.length <= LN3_MC_MIN_OPTIONS) return;
                    const removeIdx = parseInt(btn.dataset.removeIdx, 10);
                    q.options.splice(removeIdx, 1);
                    if (removeIdx === q.answerIndex) q.answerIndex = 0;
                    else if (removeIdx < q.answerIndex) q.answerIndex -= 1;
                    ln3RenderSubqForm();
                });
            });
        });
    }

    ln3AddSubqBtn.addEventListener('click', () => {
        ln3ReadDraftFromDom();
        if (ln3Draft.length >= LN3_SUBQ_MAX) return;
        ln3Draft.push(ln3NewSubQuestion('mcq'));
        ln3RenderSubqForm();
    });

    ln3ManageBtn.addEventListener('click', async () => {
        if (!isTeacher) { alert('Chỉ giảng viên mới dùng được chức năng này.'); return; }
        ln3Panel.style.display = 'none';
        ln3ManagePanel.style.display = 'block';
        ln3ResetForm();
        ln3ItemListEl.innerHTML = '<p class="kid-hint">Đang tải danh sách đoạn hội thoại...</p>';
        await ln3LoadItems(true);
        ln3RenderItemList();
    });
    ln3ManageBackBtn.addEventListener('click', () => {
        ln3ManagePanel.style.display = 'none';
        ln3Panel.style.display = 'block';
        ln3RefreshIntro();
    });

    function ln3ResetForm(preserveStatus) {
        ln3EditingId = null;
        ln3AdminSaveBtn.textContent = '➕ Thêm đoạn hội thoại';
        ln3AdminCancelBtn.style.display = 'none';
        if (!preserveStatus) {
            ln3AdminStatus.textContent = '';
            ln3AdminStatus.className = 'ln2-admin-status';
        }
        ln3AudioUrlInput.value = '';
        ln3TitleInput.value = '';
        ln3Draft = [ln3NewSubQuestion('mcq')];
        ln3RenderSubqForm();
    }
    ln3AdminCancelBtn.addEventListener('click', () => ln3ResetForm());

    function ln3PopulateFormForEdit(item) {
        ln3AudioUrlInput.value = item.audio_url || '';
        ln3TitleInput.value = item.title || '';
        const savedQuestions = Array.isArray(item.questions) && item.questions.length ? item.questions : [{ type: 'mcq' }];
        ln3Draft = savedQuestions.map(sq => {
            const draft = ln3NewSubQuestion(sq.type);
            // Dữ liệu MỚI đã có sẵn "blocks" (đoạn văn/đóng khung/bảng/hình ảnh) — nạp nguyên
            // trạng. Dữ liệu CŨ (soạn trước khi có tính năng này) chỉ có "prompt" dạng chữ
            // thường — tự động bọc thành 1 khối đoạn văn để giảng viên xem/soạn tiếp; với câu
            // Điền từ kiểu cũ, giảng viên cần tự bôi đen lại từ cần ẩn rồi lưu để chuyển sang
            // cơ chế mới (đề bài cũ vẫn hiển thị/chấm được bình thường cho học viên nếu chưa sửa).
            draft.blocks = (Array.isArray(sq.blocks) && sq.blocks.length) ? sq.blocks : ln3LegacyBlocksFromPrompt(sq.prompt);
            if (sq.type === 'mcq') {
                draft.options = (Array.isArray(sq.options) && sq.options.length >= LN3_MC_MIN_OPTIONS) ? sq.options.slice() : ['', ''];
                draft.answerIndex = Number.isInteger(sq.answer_index) ? sq.answer_index : 0;
            } else if (sq.type === 'essay') {
                draft.answer = sq.answer || '';
            }
            return draft;
        });
        ln3RenderSubqForm();

        ln3EditingId = item.id;
        ln3AdminSaveBtn.textContent = '💾 Lưu thay đổi';
        ln3AdminCancelBtn.style.display = 'inline-block';
        ln3AdminStatus.textContent = '';
        ln3AdminStatus.className = 'ln2-admin-status';
        if (typeof ln3AudioUrlInput.scrollIntoView === 'function') ln3AudioUrlInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    // Bỏ qua khối rỗng (đoạn văn/khung trống, bảng toàn ô trống, ảnh chưa có link) khi lưu.
    function ln3IsBlockNonEmpty(b) {
        if (b.type === 'paragraph' || b.type === 'framed') return (b.html || '').replace(/<[^>]+>/g, '').trim().length > 0;
        if (b.type === 'table') return (b.rows || []).some(row => row.some(c => {
            const h = (c && typeof c === 'object') ? c.html : c;
            return (h || '').replace(/<[^>]+>/g, '').trim().length > 0;
        }));
        if (b.type === 'image') return !!(b.url && b.url.trim());
        return false;
    }
    function ln3CountBlanksInBlocks(blocks) {
        let total = 0;
        (blocks || []).forEach(b => {
            if (b.type === 'paragraph' || b.type === 'framed') total += ln3CountBlanksInHtml(b.html);
            else if (b.type === 'table') (b.rows || []).forEach(row => row.forEach(c => {
                const h = (c && typeof c === 'object') ? c.html : c;
                total += ln3CountBlanksInHtml(h);
            }));
        });
        return total;
    }

    function ln3CollectFormPayload() {
        ln3ReadDraftFromDom();
        const audioUrl = (ln3AudioUrlInput.value || '').trim();
        const title = (ln3TitleInput.value || '').trim();
        if (!audioUrl) throw new Error('Vui lòng nhập link file .mp3 của đoạn hội thoại.');
        if (!ln3Draft.length) throw new Error('Cần ít nhất 1 câu hỏi cho đoạn hội thoại này.');

        const questions = ln3Draft.map((q, i) => {
            const blocks = (q.blocks || []).filter(ln3IsBlockNonEmpty);
            if (!blocks.length) throw new Error(`Câu ${i + 1}: vui lòng nhập nội dung đề bài (đoạn văn / bảng / hình ảnh).`);

            if (q.type === 'mcq') {
                const trimmedOptions = (q.options || []).map(o => (o || '').trim());
                if (trimmedOptions.length < LN3_MC_MIN_OPTIONS) throw new Error(`Câu ${i + 1}: cần tối thiểu ${LN3_MC_MIN_OPTIONS} đáp án.`);
                if (trimmedOptions.some(o => !o)) throw new Error(`Câu ${i + 1}: vui lòng nhập đủ nội dung cho tất cả các đáp án.`);
                return { type: 'mcq', blocks, options: trimmedOptions, answer_index: q.answerIndex || 0 };
            }
            if (q.type === 'fill_blank') {
                if (!ln3CountBlanksInBlocks(blocks)) throw new Error(`Câu ${i + 1}: hãy bôi đen từ/cụm từ cần ẩn rồi bấm gạch chân (nút U) để tạo ít nhất 1 chỗ trống.`);
                return { type: 'fill_blank', blocks };
            }
            // essay: đáp án mẫu được phép để trống (câu hỏi mở, không chấm điểm)
            return { type: 'essay', blocks, answer: (q.answer || '').trim() };
        });

        return { audio_url: audioUrl, title: title || null, questions };
    }

    ln3AdminSaveBtn.addEventListener('click', async () => {
        if (!isTeacher) return;
        let payload;
        try {
            payload = ln3CollectFormPayload();
        } catch (err) {
            ln3AdminStatus.textContent = '⚠️ ' + err.message;
            ln3AdminStatus.className = 'ln2-admin-status is-error';
            return;
        }
        ln3AdminSaveBtn.disabled = true;
        ln3AdminStatus.textContent = 'Đang lưu...';
        ln3AdminStatus.className = 'ln2-admin-status';
        try {
            if (ln3EditingId !== null) {
                const updated = await ln3UpdateItemDB(ln3EditingId, payload);
                const idx = ln3Items.findIndex(it => it.id === ln3EditingId);
                if (idx !== -1) ln3Items[idx] = updated;
                ln3AdminStatus.textContent = '✅ Đã lưu thay đổi.';
            } else {
                const created = await ln3CreateItemDB(payload);
                ln3Items.unshift(created);
                ln3AdminStatus.textContent = '✅ Đã thêm đoạn hội thoại mới.';
            }
            ln3ResetForm(true);
            ln3RenderItemList();
        } catch (err) {
            ln3AdminStatus.textContent = '❌ Lưu thất bại: ' + err.message;
            ln3AdminStatus.className = 'ln2-admin-status is-error';
        } finally {
            ln3AdminSaveBtn.disabled = false;
        }
    });

    // Lấy đoạn chữ ngắn để xem trước từ câu hỏi đầu tiên — ưu tiên khối đoạn văn/đóng khung đầu
    // tiên (dữ liệu mới); nếu là dữ liệu cũ chưa có blocks thì lấy "prompt" cũ.
    function ln3PreviewTextFromItem(item) {
        const q0 = Array.isArray(item.questions) ? item.questions[0] : null;
        if (!q0) return '';
        if (q0.prompt) return q0.prompt;
        const textBlock = (q0.blocks || []).find(b => (b.type === 'paragraph' || b.type === 'framed') && b.html);
        if (!textBlock) return '';
        const d = document.createElement('div');
        d.innerHTML = textBlock.html;
        return (d.textContent || '').trim();
    }

    function ln3RenderItemList() {
        if (!ln3Items.length) {
            ln3ItemListEl.innerHTML = '<p class="kid-hint">Chưa có đoạn hội thoại nào — hãy soạn đoạn đầu tiên ở khung bên trên.</p>';
            return;
        }
        ln3ItemListEl.innerHTML = ln3Items.map(item => {
            const qCount = Array.isArray(item.questions) ? item.questions.length : 0;
            const preview = item.title || ln3PreviewTextFromItem(item) || '(chưa có tiêu đề)';
            return `
                <div class="ln2-item-row" data-item-id="${item.id}">
                    <span class="ln3-item-subcount-badge">🎵 ${qCount} câu hỏi</span>
                    <span class="ln2-item-preview">${ln3Esc(preview)}</span>
                    <div class="ln2-item-actions">
                        <button type="button" class="ln2-item-edit-btn" data-id="${item.id}" title="Sửa">✏️</button>
                        <button type="button" class="ln2-item-delete-btn" data-id="${item.id}" title="Xóa">🗑️</button>
                    </div>
                </div>
            `;
        }).join('');
    }

    ln3ItemListEl.addEventListener('click', async (e) => {
        const editBtn = e.target.closest('.ln2-item-edit-btn');
        const delBtn = e.target.closest('.ln2-item-delete-btn');
        if (editBtn) {
            const item = ln3Items.find(it => String(it.id) === editBtn.dataset.id);
            if (item) ln3PopulateFormForEdit(item);
            return;
        }
        if (delBtn) {
            const item = ln3Items.find(it => String(it.id) === delBtn.dataset.id);
            if (!item) return;
            const label = item.title || 'đoạn hội thoại này';
            if (!confirm(`Xóa "${label}"? Hành động này không thể hoàn tác.`)) return;
            try {
                await ln3DeleteItemDB(item.id);
                ln3Items = ln3Items.filter(it => it.id !== item.id);
                ln3RenderItemList();
                if (ln3EditingId === item.id) ln3ResetForm();
            } catch (err) {
                alert('Xóa thất bại: ' + err.message);
            }
        }
    });

    // ================= Làm bài luyện tập (học viên) =================
    let ln3State = null;

    async function ln3StartQuiz() {
        ln3QuizPanel.style.display = 'block';
        ln3Panel.style.display = 'none';
        ln3ResultArea.style.display = 'none';
        ln3QuizPlayArea.style.display = 'block';
        ln3QuizProgress.textContent = '';
        ln3QuizBody.innerHTML = '<p class="kid-hint">Đang chuẩn bị hội thoại...</p>';
        ln3QuizControls.innerHTML = '';
        ln3QuizFeedback.innerHTML = '';
        ln3QuizFeedback.className = 'thcs-translate-feedback';

        await ln3LoadItems();
        if (ln3Items.length < LN3_MIN_ITEMS) {
            ln3QuizBody.innerHTML = `<p class="kid-hint">⚠️ Kho hội thoại Nghe lv3 chưa đủ để luyện tập (cần ít nhất ${LN3_MIN_ITEMS} đoạn). Hãy quay lại sau khi giảng viên soạn thêm nhé!</p>`;
            return;
        }

        const picked = ln3Shuffle(ln3Items).slice(0, Math.min(LN3_TOTAL_ITEMS, ln3Items.length));
        ln3State = { items: picked, index: 0, score: 0, busy: false, subAnswers: [], subBlanks: [] };
        ln3RenderItem();
    }

    // Xây 1 câu hỏi con cho màn hình LÀM BÀI. Trả về phần tử DOM (không phải chuỗi HTML) vì nội
    // dung đề bài có thể gồm nhiều khối (đoạn văn/đóng khung/bảng/hình ảnh) xen kẽ, và dạng
    // "Điền từ" cần tạo trực tiếp các ô nhập ngay tại vị trí chỗ trống trong đoạn văn/bảng.
    function ln3BuildTakeSubqEl(q, i) {
        const wrap = document.createElement('div');
        wrap.className = 'ln3-take-subq';
        wrap.dataset.subqIndex = String(i);

        const promptWrap = document.createElement('div');
        promptWrap.className = 'ln3-take-subq-prompt';
        const numSpan = document.createElement('span');
        numSpan.className = 'ln3-take-subq-num';
        numSpan.textContent = `Câu ${i + 1}.`;
        promptWrap.appendChild(numSpan);
        wrap.appendChild(promptWrap);

        const hasBlocks = Array.isArray(q.blocks) && q.blocks.length > 0;
        if (hasBlocks) {
            const contentWrap = document.createElement('div');
            contentWrap.className = 'ln3-take-subq-content';
            wrap.appendChild(contentWrap);
            if (q.type === 'fill_blank') {
                const blankMeta = [];
                q.blocks.forEach(block => contentWrap.appendChild(ln3RenderBlockForTake(block, i, blankMeta)));
                ln3State.subBlanks[i] = blankMeta;
                ln3State.subAnswers[i] = {};
            } else {
                q.blocks.forEach(block => contentWrap.appendChild(ln3RenderBlockStatic(block)));
            }
        } else {
            // Dữ liệu cũ (soạn trước khi có tính năng khối nội dung) — hiển thị như trước.
            promptWrap.appendChild(document.createTextNode(q.prompt || ''));
        }

        let bodyEl = null;
        if (q.type === 'mcq') {
            const options = q.options || [];
            const optOrder = ln3Shuffle(options.map((_, idx) => idx));
            bodyEl = document.createElement('div');
            bodyEl.className = 'ln2-mc-grid';
            bodyEl.id = `ln3-mc-grid-${i}`;
            optOrder.forEach((origIdx, pos) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'ln2-mc-option';
                btn.dataset.oi = String(origIdx);
                btn.innerHTML = `<span class="ln2-mc-letter">${String.fromCharCode(65 + pos)}</span><span class="ln2-mc-text">${ln3Esc(options[origIdx])}</span>`;
                bodyEl.appendChild(btn);
            });
        } else if (q.type === 'fill_blank' && !hasBlocks) {
            // Dữ liệu cũ: 1 câu hỏi - 1 ô nhập riêng (không có chỗ trống gắn liền trong đoạn văn).
            bodyEl = document.createElement('input');
            bodyEl.type = 'text';
            bodyEl.id = `ln3-take-input-${i}`;
            bodyEl.className = 'thcs-translate-blank-input';
            bodyEl.style.width = '90%';
            bodyEl.placeholder = 'Nhập câu trả lời...';
            bodyEl.autocomplete = 'off'; bodyEl.autocapitalize = 'off'; bodyEl.spellcheck = false;
        } else if (q.type === 'essay') {
            bodyEl = document.createElement('textarea');
            bodyEl.id = `ln3-take-input-${i}`;
            bodyEl.className = 'ln3-take-essay-input';
            bodyEl.placeholder = 'Viết câu trả lời của bạn...';
        }
        if (bodyEl) wrap.appendChild(bodyEl);

        const fbEl = document.createElement('div');
        fbEl.className = 'ln3-take-feedback-line';
        fbEl.id = `ln3-take-feedback-${i}`;
        fbEl.style.display = 'none';
        wrap.appendChild(fbEl);

        return wrap;
    }

    function ln3RenderItem() {
        if (!ln3State) return;
        ln3State.busy = false;
        ln3StopAudio();
        ln3QuizFeedback.innerHTML = '';
        ln3QuizFeedback.className = 'thcs-translate-feedback';
        ln3QuizProgress.textContent = `Đoạn ${ln3State.index + 1} / ${ln3State.items.length} — Điểm: ${ln3State.score}`;

        const item = ln3State.items[ln3State.index];
        const questions = Array.isArray(item.questions) ? item.questions : [];
        ln3State.subAnswers = questions.map(() => null);
        ln3State.subBlanks = questions.map(() => null);

        ln3QuizBody.innerHTML = '';
        if (item.title) {
            const t = document.createElement('p');
            t.className = 'ln3-dialogue-title';
            t.textContent = item.title;
            ln3QuizBody.appendChild(t);
        }
        const playRow = document.createElement('div');
        playRow.className = 'ln-play-row';
        playRow.innerHTML = `<button type="button" class="kid-btn kid-btn-primary" id="ln3-play-btn">🔊 Nghe đoạn hội thoại</button>`;
        ln3QuizBody.appendChild(playRow);
        document.getElementById('ln3-play-btn').addEventListener('click', () => ln3PlayItemAudio(item));

        questions.forEach((q, i) => {
            const subqEl = ln3BuildTakeSubqEl(q, i);
            ln3QuizBody.appendChild(subqEl);
            if (q.type === 'mcq') {
                const grid = subqEl.querySelector(`#ln3-mc-grid-${i}`);
                if (grid) {
                    grid.addEventListener('click', (e) => {
                        const btn = e.target.closest('.ln2-mc-option');
                        if (!btn || ln3State.busy) return;
                        grid.querySelectorAll('.ln2-mc-option').forEach(b => b.classList.remove('is-selected-draft'));
                        btn.classList.add('is-selected-draft');
                        ln3State.subAnswers[i] = parseInt(btn.dataset.oi, 10);
                    });
                }
            } else if (q.type === 'essay' || (q.type === 'fill_blank' && !(Array.isArray(q.blocks) && q.blocks.length))) {
                const input = subqEl.querySelector(`#ln3-take-input-${i}`);
                if (input) input.addEventListener('input', () => { ln3State.subAnswers[i] = input.value; });
            }
            // fill_blank MỚI (có blocks): mỗi ô nhập chỗ trống đã tự gắn sự kiện cập nhật đáp án
            // ngay khi được tạo ở ln3RenderBlockForTake, không cần gắn thêm ở đây.
        });

        ln3QuizControls.innerHTML = `<button type="button" class="kid-btn kid-btn-primary" id="ln3-check-btn">✔️ Kiểm tra</button>`;
        document.getElementById('ln3-check-btn').addEventListener('click', ln3CheckAnswer);
    }

    function ln3CheckAnswer() {
        if (!ln3State || ln3State.busy) return;
        const item = ln3State.items[ln3State.index];
        const questions = Array.isArray(item.questions) ? item.questions : [];

        // Bắt buộc trả lời hết các câu hỏi con (và hết mọi chỗ trống) trước khi chấm — giống
        // cách các dạng "sắp xếp" ở Nghe lv1/lv2 yêu cầu xếp đủ trước khi cho kiểm tra.
        const allAnswered = questions.every((q, i) => {
            const ans = ln3State.subAnswers[i];
            if (q.type === 'mcq') return ans !== null && ans !== undefined;
            if (q.type === 'fill_blank' && Array.isArray(q.blocks) && q.blocks.length) {
                const meta = ln3State.subBlanks[i] || [];
                if (!meta.length) return true;
                return meta.every(b => (((ans || {})[b.key]) || '').trim().length > 0);
            }
            return typeof ans === 'string' && ans.trim().length > 0;
        });
        if (!allAnswered) return;

        let allCorrect = true;
        questions.forEach((q, i) => {
            const ans = ln3State.subAnswers[i];
            let isCorrect = false;
            let correctText = '';
            if (q.type === 'mcq') {
                isCorrect = ans === q.answer_index;
                correctText = q.options[q.answer_index];
                const grid = document.getElementById(`ln3-mc-grid-${i}`);
                if (grid) {
                    grid.querySelectorAll('.ln2-mc-option').forEach(btn => {
                        btn.classList.remove('is-selected-draft'); // bỏ highlight tạm, nhường chỗ cho is-correct/is-wrong
                        const oi = parseInt(btn.dataset.oi, 10);
                        btn.classList.add('is-disabled');
                        if (oi === q.answer_index) btn.classList.add('is-correct');
                        else if (oi === ans) btn.classList.add('is-wrong');
                    });
                }
            } else if (q.type === 'fill_blank') {
                if (Array.isArray(q.blocks) && q.blocks.length) {
                    // MỚI: nhiều chỗ trống nằm ngay trong đoạn văn/bảng — đúng cả câu khi TẤT CẢ
                    // chỗ trống đều đúng.
                    const meta = ln3State.subBlanks[i] || [];
                    const answersMap = ans || {};
                    isCorrect = meta.length > 0;
                    const wrongParts = [];
                    meta.forEach(b => {
                        const given = answersMap[b.key] || '';
                        const ok = b.accepted.some(a => ln3NormalizeStrict(a) === ln3NormalizeStrict(given));
                        if (!ok) { isCorrect = false; wrongParts.push(b.accepted.join(' / ')); }
                    });
                    correctText = wrongParts.join(', ');
                    const subqEl = document.querySelector(`.ln3-take-subq[data-subq-index="${i}"]`);
                    if (subqEl) {
                        const inputs = Array.from(subqEl.querySelectorAll('.ilt-blank-input'));
                        inputs.forEach((inp, bi) => {
                            const b = meta[bi];
                            inp.disabled = true;
                            if (!b) return;
                            const ok = b.accepted.some(a => ln3NormalizeStrict(a) === ln3NormalizeStrict(inp.value));
                            inp.classList.add(ok ? 'is-correct' : 'is-wrong');
                        });
                    }
                } else {
                    // CŨ: 1 câu hỏi - 1 ô nhập riêng.
                    isCorrect = ln3NormalizeStrict(ans) === ln3NormalizeStrict(q.answer);
                    correctText = q.answer;
                    const input = document.getElementById(`ln3-take-input-${i}`);
                    if (input) { input.disabled = true; if (!isCorrect) input.classList.add('is-wrong'); }
                }
            } else if (q.type === 'essay') {
                isCorrect = ln3EssayIsCorrect(q.answer, ans);
                correctText = q.answer;
                const input = document.getElementById(`ln3-take-input-${i}`);
                if (input) { input.disabled = true; if (!isCorrect) input.classList.add('is-wrong'); }
            }
            if (!isCorrect) allCorrect = false;

            const fbEl = document.getElementById(`ln3-take-feedback-${i}`);
            if (fbEl) {
                fbEl.style.display = 'block';
                if (isCorrect) {
                    fbEl.className = 'ln3-take-feedback-line is-correct';
                    fbEl.textContent = '✅ Chính xác!';
                } else if (q.type === 'essay' && !q.answer) {
                    // Không có đáp án mẫu -> không có gì để hiện là "đáp án đúng", chỉ ghi nhận
                    fbEl.className = 'ln3-take-feedback-line is-correct';
                    fbEl.textContent = '✅ Đã ghi nhận câu trả lời.';
                } else {
                    fbEl.className = 'ln3-take-feedback-line is-wrong';
                    fbEl.textContent = `❌ Chưa đúng. Đáp án đúng: ${ln3Esc(correctText)}`;
                }
            }
        });

        ln3State.busy = true;
        if (allCorrect) ln3State.score++;
        if (allCorrect) ln3PlayCorrectSound(); else ln3PlayWrongSound();
        ln3QuizFeedback.className = 'thcs-translate-feedback ' + (allCorrect ? 'is-correct' : 'is-wrong');
        ln3QuizFeedback.innerHTML = allCorrect
            ? '✅ Chính xác toàn bộ!'
            : '❌ Có câu chưa đúng — xem đáp án chi tiết ở từng câu bên trên.';

        const isLastItem = ln3State.index + 1 >= ln3State.items.length;
        const ln3GoNext = () => {
            ln3State.index++;
            if (ln3State.index >= ln3State.items.length) ln3FinishQuiz();
            else ln3RenderItem();
        };

        if (allCorrect) {
            ln3QuizControls.innerHTML = '';
            const sessionState = ln3State;
            sessionState.autoNextTimer = setTimeout(() => {
                if (ln3State !== sessionState) return;
                sessionState.autoNextTimer = null;
                ln3GoNext();
            }, 1200);
        } else {
            ln3QuizControls.innerHTML = `<button type="button" class="kid-btn kid-btn-primary" id="ln3-next-btn">${isLastItem ? '🏁 Xem kết quả' : '➡️ Đoạn tiếp theo'}</button>`;
            const nextBtn = document.getElementById('ln3-next-btn');
            nextBtn.addEventListener('click', ln3GoNext);
            nextBtn.focus();
        }
    }

    function ln3FinishQuiz() {
        ln3StopAudio();
        ln3QuizPlayArea.style.display = 'none';
        ln3ResultArea.style.display = 'block';
        const total = ln3State.items.length;
        const pct = Math.round((ln3State.score / total) * 100);
        ln3ResultBox.innerHTML = `
            <div class="ln-result-emoji">${pct >= 80 ? '🏆' : (pct >= 50 ? '👍' : '💪')}</div>
            <h3>Kết quả: ${ln3State.score} / ${total} đoạn hội thoại đúng toàn bộ (${pct}%)</h3>
            <div class="thcs-translate-actions">
                <button type="button" class="kid-btn kid-btn-primary" id="ln3-retry-btn">🔄 Làm lại (đoạn mới)</button>
                <button type="button" class="kid-btn" id="ln3-back-result-btn">← Quay lại</button>
            </div>
        `;
        document.getElementById('ln3-retry-btn').addEventListener('click', () => ln3StartQuiz());
        document.getElementById('ln3-back-result-btn').addEventListener('click', () => {
            ln3ResultArea.style.display = 'none';
            ln3QuizPanel.style.display = 'none';
            ln3Panel.style.display = 'block';
            ln3RefreshIntro();
        });
    }

    ln3QuizBackBtn.addEventListener('click', () => {
        ln3StopAudio();
        if (ln3State && ln3State.autoNextTimer) { clearTimeout(ln3State.autoNextTimer); ln3State.autoNextTimer = null; }
        ln3QuizPanel.style.display = 'none';
        ln3Panel.style.display = 'block';
        ln3RefreshIntro();
    });
})();
// ===== KẾT THÚC: TAB "LUYỆN KỸ NĂNG" > "🎧 NGHE" — NGHE LV3 =====
(() => {
    function initListeningStageModule(cfg) {
        const card = document.getElementById(cfg.prefix + '-folder-card');
        if (!card) return;
        const lnStageFolderGrid = document.getElementById('ln-stage-folder-grid');
        const id = (name) => document.getElementById(cfg.prefix + '-' + name);

        const panel        = id('panel');
        const backBtn       = id('back-btn');
        const manageBtn     = id('manage-btn');
        const itemCountEl   = id('item-count');
        const startCard     = id('start-card');
        const startCountEl  = id('start-count');

        const managePanel      = id('manage-panel');
        const manageBackBtn    = id('manage-back-btn');
        const fTitle            = id('f-title');
        const fTopic            = id('f-topic');
        const fLevel             = id('f-level');
        const fAudioUrl          = id('f-audio-url');
        const fAudioFile         = id('f-audio-file');
        const fAudioStatus       = id('f-audio-status');
        const fAudioPlayer       = id('f-audio-player');
        const fTranscript        = id('f-transcript');
        const fShorthandToggle   = id('f-shorthand-toggle'); // null nếu giai đoạn không hỗ trợ tốc ký
        const subqListEl         = id('subq-list');
        const addSubqBtn         = id('add-subq-btn');
        const adminStatus        = id('admin-status');
        const adminSaveBtn       = id('admin-save-btn');
        const adminCancelBtn     = id('admin-cancel-btn');
        const itemListEl         = id('item-list');

        const quizPanel     = id('quiz-panel');
        const quizBackBtn   = id('quiz-back-btn');
        const quizPlayArea  = id('quiz-play-area');
        const quizProgress  = id('quiz-progress');
        const quizBody      = id('quiz-body');
        const quizControls  = id('quiz-controls');
        const quizFeedback  = id('quiz-feedback');
        const resultArea    = id('quiz-result-area');
        const resultBox     = id('result-box');

        const TABLE = 'listening_stage_items';
        const MIN_ITEMS = cfg.minItems;
        const TOTAL_ITEMS = cfg.totalItems;
        const SUBQ_MIN = 1, SUBQ_MAX = 8, MC_MIN = 2, MC_MAX = 6;

        // ---------- Tiện ích ----------
        function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
        function normStrict(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
        function normLoose(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim(); }
        function shuffle(arr) { const c = arr.slice(); for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c; }
        function essayIsCorrect(sample, userText) {
            const key = normLoose(sample); const u = normLoose(userText);
            if (!key) return !!u;
            if (!u) return false;
            const words = key.split(' ').filter(w => w.length >= 3);
            if (!words.length) return u.includes(key);
            const matched = words.filter(w => u.includes(w)).length;
            return (matched / words.length) >= 0.6;
        }
        function fillBlankIsCorrect(accepted, given) {
            const list = String(accepted || '').split('|').map(s => s.trim()).filter(Boolean);
            if (!list.length) return false;
            return list.some(a => normStrict(a) === normStrict(given));
        }

        // ---- Âm thanh phản hồi đúng/sai (tự tạo bằng WebAudio, không cần file mp3 riêng) ----
        function playTone(freq, delay, dur, type, vol) {
            try {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return;
                const ctx = playTone._ctx || (playTone._ctx = new AC());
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
        function playCorrectSound() { playTone(523.25, 0, 0.16, 'sine', 0.22); playTone(659.25, 0.12, 0.16, 'sine', 0.22); playTone(783.99, 0.24, 0.22, 'sine', 0.22); }
        function playWrongSound() { playTone(180, 0, 0.18, 'square', 0.16); playTone(140, 0.15, 0.22, 'square', 0.16); }

        // ---------- Phát bài nghe: ưu tiên file mp3, nếu không có thì đọc tạm transcript bằng giọng máy ----------
        let audioEl = null;
        function getAudioEl() { if (!audioEl) { audioEl = new Audio(); audioEl.preload = 'auto'; } return audioEl; }
        function stopAudio() { if (audioEl) audioEl.pause(); if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }
        function playItemAudio(item) {
            stopAudio();
            const url = (item.audio_url || '').trim();
            if (url) {
                const a = getAudioEl();
                (async () => {
                    try {
                        const playUrl = await resolvePlayableAudioUrl(url);
                        if (a.dataset.rawSrc !== url) { a.src = playUrl; a.dataset.rawSrc = url; }
                        a.currentTime = 0;
                        await a.play();
                    } catch (err) {
                        console.error(`Lỗi phát audio Giai đoạn ${cfg.stage}:`, err.message);
                        if (err && /băng thông|đăng nhập/.test(err.message || '')) alert(err.message);
                    }
                })();
            } else if (item.transcript) {
                phoneticsSpeakWebSpeechFallback(item.transcript, 0.9, null);
            }
        }
        document.querySelectorAll('.main-tab-btn').forEach(btn => btn.addEventListener('click', stopAudio));
        document.addEventListener('visibilitychange', () => { if (document.hidden) stopAudio(); });
        window.addEventListener('blur', stopAudio);

        // ---------- Tải / lưu / xoá ngân hàng bài nghe trên Supabase ----------
        let items = [];
        let itemsLoaded = false;
        async function loadItems(force) {
            if (itemsLoaded && !force) return items;
            try {
                const { data, error } = await sb.from(TABLE).select('*').eq('stage', cfg.stage).order('created_at', { ascending: false });
                if (error) throw error;
                items = data || [];
                itemsLoaded = true;
            } catch (err) {
                console.error(`Lỗi khi tải kho bài nghe Giai đoạn ${cfg.stage}:`, err.message);
                items = [];
            }
            return items;
        }
        async function createItemDB(payload) {
            const insertPayload = Object.assign({}, payload, { stage: cfg.stage, created_by: currentEmail });
            const { data, error } = await sb.from(TABLE).insert(insertPayload).select().single();
            if (error) throw error;
            return data;
        }
        async function updateItemDB(itemId, payload) {
            const updatePayload = Object.assign({}, payload, { updated_at: new Date().toISOString(), updated_by: currentEmail });
            const { data, error } = await sb.from(TABLE).update(updatePayload).eq('id', itemId).select().single();
            if (error) throw error;
            return data;
        }
        async function deleteItemDB(itemId) {
            const { error } = await sb.from(TABLE).delete().eq('id', itemId);
            if (error) throw error;
        }

        // ---------- Tải file mp3 lên Supabase Storage (thay thế cho việc dán link) ----------
        if (fAudioFile) {
            fAudioFile.addEventListener('change', async () => {
                const file = fAudioFile.files && fAudioFile.files[0];
                if (!file) return;
                if (file.size > 60 * 1024 * 1024) { alert('File âm thanh tối đa 60MB.'); fAudioFile.value = ''; return; }
                fAudioStatus.textContent = 'Đang tải file lên, vui lòng chờ...';
                try {
                    const path = (currentEmail || 'gv').split('@')[0] + '/' + Date.now() + '_' + file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
                    const { error: upErr } = await sb.storage.from(LN_STAGE_AUDIO_BUCKET).upload(path, file, { cacheControl: '3600', upsert: false });
                    if (upErr) throw upErr;
                    const ref = SUPABASE_URL.split('://')[1].split('.')[0];
                    const url = `https://${ref}.supabase.co/storage/v1/object/public/${LN_STAGE_AUDIO_BUCKET}/${path}`;
                    fAudioUrl.value = url;
                    fAudioPlayer.src = url; fAudioPlayer.style.display = 'block';
                    fAudioStatus.textContent = '✅ Đã tải file lên.';
                } catch (err) {
                    fAudioStatus.textContent = '❌ Tải file thất bại: ' + err.message;
                }
                fAudioFile.value = '';
            });
        }
        if (fAudioUrl) {
            fAudioUrl.addEventListener('input', () => {
                const url = fAudioUrl.value.trim();
                if (url) { fAudioPlayer.src = url; fAudioPlayer.style.display = 'block'; }
                else { fAudioPlayer.style.display = 'none'; }
                fAudioStatus.textContent = '';
            });
        }

        // ---------- Điều hướng: Danh sách giai đoạn -> Panel giai đoạn này ----------
        card.addEventListener('click', () => {
            if (lnStageFolderGrid) lnStageFolderGrid.style.display = 'none';
            panel.style.display = 'block';
            refreshIntro();
        });
        backBtn.addEventListener('click', () => {
            panel.style.display = 'none';
            if (lnStageFolderGrid) lnStageFolderGrid.style.display = '';
        });

        async function refreshIntro() {
            manageBtn.style.display = isTeacher ? 'inline-block' : 'none';
            await loadItems();
            if (itemCountEl) itemCountEl.textContent = String(items.length);
            if (startCountEl) {
                startCountEl.textContent = items.length >= MIN_ITEMS
                    ? `Ngẫu nhiên ${Math.min(TOTAL_ITEMS, items.length)} / ${items.length} bài đã soạn`
                    : `Chưa đủ bài nghe (${items.length}/${MIN_ITEMS} tối thiểu) — hãy quay lại sau`;
            }
        }
        startCard.addEventListener('click', startQuiz);

        // ---------- Khu vực giảng viên soạn bài ----------
        let editingId = null;
        let draftIdSeq = 0;
        let draft = [];

        function newSubQuestion(type) {
            draftIdSeq++;
            return { localId: 'q' + draftIdSeq, type: type || 'mcq', prompt: '', options: ['', ''], answerIndex: 0, answer: '' };
        }
        function readDraftFromDom() {
            subqListEl.querySelectorAll('.stg-subq-card').forEach(cardEl => {
                const q = draft.find(x => x.localId === cardEl.dataset.localId);
                if (!q) return;
                const promptEl = cardEl.querySelector('.stg-subq-prompt');
                if (promptEl) q.prompt = promptEl.value;
                if (q.type === 'mcq') {
                    const optionInputs = Array.from(cardEl.querySelectorAll('.stg-mc-opt-text'));
                    if (optionInputs.length) q.options = optionInputs.map(inp => inp.value);
                    const checked = cardEl.querySelector('input[type="radio"]:checked');
                    if (checked) q.answerIndex = parseInt(checked.value, 10);
                } else {
                    const ansEl = cardEl.querySelector('.stg-subq-answer');
                    if (ansEl) q.answer = ansEl.value;
                }
            });
        }
        function buildMcOptionRowsHtml(q) {
            return q.options.map((val, i) => `
                <div class="news-quiz-edit-option-row" data-idx="${i}">
                    <input type="radio" name="stg-answer-${q.localId}" value="${i}" ${i === q.answerIndex ? 'checked' : ''}>
                    <input type="text" class="news-edit-input stg-mc-opt-text" placeholder="Đáp án ${String.fromCharCode(65 + i)}..." value="${esc(val)}">
                    ${q.options.length > MC_MIN ? `<button type="button" class="ln3-subq-remove-btn stg-mc-opt-remove-btn" data-remove-idx="${i}" title="Xoá đáp án này">✕</button>` : ''}
                </div>
            `).join('');
        }
        function buildSubqCard(q, idx) {
            const cardEl = document.createElement('div');
            cardEl.className = 'ln3-subq-card stg-subq-card';
            cardEl.dataset.localId = q.localId;
            const head = document.createElement('div');
            head.className = 'ln3-subq-head';
            head.innerHTML = `
                <span class="ln3-subq-num">Câu ${idx + 1}</span>
                <select class="stg-subq-type-select">
                    <option value="mcq" ${q.type === 'mcq' ? 'selected' : ''}>☑️ Trắc nghiệm</option>
                    <option value="fill_blank" ${q.type === 'fill_blank' ? 'selected' : ''}>📝 Điền từ</option>
                    <option value="essay" ${q.type === 'essay' ? 'selected' : ''}>✍️ Tự luận</option>
                </select>
                ${draft.length > SUBQ_MIN ? `<button type="button" class="ln3-subq-remove-btn stg-subq-remove-whole-btn" title="Xoá câu hỏi này">🗑️</button>` : ''}
            `;
            cardEl.appendChild(head);

            const promptEl = document.createElement('textarea');
            promptEl.className = 'news-edit-input stg-subq-prompt';
            promptEl.rows = 2;
            promptEl.placeholder = q.type === 'fill_blank' ? 'Nhập câu hỏi, dùng ___ để đánh dấu chỗ trống. VD: The meeting starts at ___.' : 'Nhập câu hỏi...';
            promptEl.value = q.prompt || '';
            cardEl.appendChild(promptEl);

            if (q.type === 'mcq') {
                const optWrap = document.createElement('div');
                optWrap.className = 'ln2-mc-edit-options';
                optWrap.innerHTML = buildMcOptionRowsHtml(q);
                cardEl.appendChild(optWrap);
                if (q.options.length < MC_MAX) {
                    const addOptBtn = document.createElement('button');
                    addOptBtn.type = 'button';
                    addOptBtn.className = 'ln2-mc-add-btn stg-mc-opt-add-btn';
                    addOptBtn.textContent = '+ Thêm đáp án';
                    cardEl.appendChild(addOptBtn);
                }
            } else if (q.type === 'fill_blank') {
                const ansInput = document.createElement('input');
                ansInput.type = 'text';
                ansInput.className = 'news-edit-input stg-subq-answer';
                ansInput.placeholder = 'Đáp án đúng (có thể nhiều đáp án, cách nhau bằng |). VD: 7pm|seven pm';
                ansInput.value = q.answer || '';
                cardEl.appendChild(ansInput);
            } else if (q.type === 'essay') {
                const ansInput = document.createElement('input');
                ansInput.type = 'text';
                ansInput.className = 'news-edit-input stg-subq-answer';
                ansInput.placeholder = 'Đáp án mẫu (tuỳ chọn, dùng để chấm gần đúng)...';
                ansInput.value = q.answer || '';
                cardEl.appendChild(ansInput);
                const hint = document.createElement('div');
                hint.className = 'ln3-subq-answer-hint';
                hint.textContent = 'Để trống nếu là câu hỏi mở, không có đáp án cố định — hệ thống sẽ không chấm đúng/sai, chỉ cần học viên viết câu trả lời.';
                cardEl.appendChild(hint);
            }
            return cardEl;
        }
        function renderSubqForm() {
            subqListEl.innerHTML = '';
            draft.forEach((q, i) => subqListEl.appendChild(buildSubqCard(q, i)));
            wireSubqEvents();
        }
        function wireSubqEvents() {
            subqListEl.querySelectorAll('.stg-subq-card').forEach(cardEl => {
                const localId = cardEl.dataset.localId;
                const typeSelect = cardEl.querySelector('.stg-subq-type-select');
                typeSelect.addEventListener('change', () => {
                    readDraftFromDom();
                    const q = draft.find(x => x.localId === localId);
                    if (!q) return;
                    q.type = typeSelect.value;
                    if (q.type === 'mcq' && (!q.options || q.options.length < MC_MIN)) q.options = ['', ''];
                    renderSubqForm();
                });
                const removeWholeBtn = cardEl.querySelector('.stg-subq-remove-whole-btn');
                if (removeWholeBtn) removeWholeBtn.addEventListener('click', () => {
                    readDraftFromDom();
                    draft = draft.filter(x => x.localId !== localId);
                    renderSubqForm();
                });
                const addOptBtn = cardEl.querySelector('.stg-mc-opt-add-btn');
                if (addOptBtn) addOptBtn.addEventListener('click', () => {
                    readDraftFromDom();
                    const q = draft.find(x => x.localId === localId);
                    if (!q || q.options.length >= MC_MAX) return;
                    q.options.push('');
                    renderSubqForm();
                });
                cardEl.querySelectorAll('.stg-mc-opt-remove-btn').forEach(btn => {
                    btn.addEventListener('click', () => {
                        readDraftFromDom();
                        const q = draft.find(x => x.localId === localId);
                        if (!q || q.options.length <= MC_MIN) return;
                        const removeIdx = parseInt(btn.dataset.removeIdx, 10);
                        q.options.splice(removeIdx, 1);
                        if (removeIdx === q.answerIndex) q.answerIndex = 0;
                        else if (removeIdx < q.answerIndex) q.answerIndex -= 1;
                        renderSubqForm();
                    });
                });
            });
        }
        addSubqBtn.addEventListener('click', () => {
            readDraftFromDom();
            if (draft.length >= SUBQ_MAX) return;
            draft.push(newSubQuestion('mcq'));
            renderSubqForm();
        });

        manageBtn.addEventListener('click', async () => {
            if (!isTeacher) { alert('Chỉ giảng viên mới dùng được chức năng này.'); return; }
            panel.style.display = 'none';
            managePanel.style.display = 'block';
            resetForm();
            itemListEl.innerHTML = '<p class="kid-hint">Đang tải danh sách bài nghe...</p>';
            await loadItems(true);
            renderItemList();
        });
        manageBackBtn.addEventListener('click', () => {
            managePanel.style.display = 'none';
            panel.style.display = 'block';
            refreshIntro();
        });

        function resetForm(preserveStatus) {
            editingId = null;
            adminSaveBtn.textContent = '➕ Thêm bài nghe';
            adminCancelBtn.style.display = 'none';
            if (!preserveStatus) { adminStatus.textContent = ''; adminStatus.className = 'ln2-admin-status'; }
            fTitle.value = '';
            fTopic.selectedIndex = 0;
            fLevel.selectedIndex = 0;
            fAudioUrl.value = '';
            fAudioPlayer.style.display = 'none';
            fAudioStatus.textContent = '';
            fTranscript.value = '';
            if (fShorthandToggle) fShorthandToggle.checked = false;
            draft = [newSubQuestion('mcq')];
            renderSubqForm();
        }
        adminCancelBtn.addEventListener('click', () => resetForm());

        function populateFormForEdit(item) {
            fTitle.value = item.title || '';
            if (item.topic) fTopic.value = item.topic;
            if (item.level) fLevel.value = item.level;
            fAudioUrl.value = item.audio_url || '';
            if (item.audio_url) { fAudioPlayer.src = item.audio_url; fAudioPlayer.style.display = 'block'; }
            else { fAudioPlayer.style.display = 'none'; }
            fTranscript.value = item.transcript || '';
            if (fShorthandToggle) fShorthandToggle.checked = !!item.shorthand_enabled;
            const saved = Array.isArray(item.questions) && item.questions.length ? item.questions : [{ type: 'mcq' }];
            draft = saved.map(sq => {
                const d = newSubQuestion(sq.type);
                d.prompt = sq.prompt || '';
                if (sq.type === 'mcq') {
                    d.options = (Array.isArray(sq.options) && sq.options.length >= MC_MIN) ? sq.options.slice() : ['', ''];
                    d.answerIndex = Number.isInteger(sq.answer_index) ? sq.answer_index : 0;
                } else {
                    d.answer = sq.answer || '';
                }
                return d;
            });
            renderSubqForm();
            editingId = item.id;
            adminSaveBtn.textContent = '💾 Lưu thay đổi';
            adminCancelBtn.style.display = 'inline-block';
            adminStatus.textContent = '';
            adminStatus.className = 'ln2-admin-status';
            if (typeof fTitle.scrollIntoView === 'function') fTitle.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }

        function collectFormPayload() {
            readDraftFromDom();
            const audioUrl = (fAudioUrl.value || '').trim();
            const transcript = (fTranscript.value || '').trim();
            const title = (fTitle.value || '').trim();
            if (!audioUrl && !transcript) throw new Error('Cần có link file .mp3 hoặc kịch bản (để hệ thống đọc tạm bằng giọng máy).');
            if (!title) throw new Error('Vui lòng nhập tiêu đề bài nghe.');
            if (!draft.length) throw new Error('Cần ít nhất 1 câu hỏi cho bài nghe này.');
            const questions = draft.map((q, i) => {
                const prompt = (q.prompt || '').trim();
                if (!prompt) throw new Error(`Câu ${i + 1}: vui lòng nhập nội dung câu hỏi.`);
                if (q.type === 'mcq') {
                    const trimmed = (q.options || []).map(o => (o || '').trim());
                    if (trimmed.length < MC_MIN) throw new Error(`Câu ${i + 1}: cần tối thiểu ${MC_MIN} đáp án.`);
                    if (trimmed.some(o => !o)) throw new Error(`Câu ${i + 1}: vui lòng nhập đủ nội dung cho tất cả các đáp án.`);
                    return { type: 'mcq', prompt, options: trimmed, answer_index: q.answerIndex || 0 };
                }
                if (q.type === 'fill_blank') {
                    const answer = (q.answer || '').trim();
                    if (!answer) throw new Error(`Câu ${i + 1}: vui lòng nhập đáp án đúng.`);
                    return { type: 'fill_blank', prompt, answer };
                }
                return { type: 'essay', prompt, answer: (q.answer || '').trim() };
            });
            return {
                title, topic: fTopic.value, level: fLevel.value,
                audio_url: audioUrl || null, transcript: transcript || null,
                shorthand_enabled: fShorthandToggle ? !!fShorthandToggle.checked : false,
                questions
            };
        }

        adminSaveBtn.addEventListener('click', async () => {
            if (!isTeacher) return;
            let payload;
            try { payload = collectFormPayload(); }
            catch (err) { adminStatus.textContent = '⚠️ ' + err.message; adminStatus.className = 'ln2-admin-status is-error'; return; }
            adminSaveBtn.disabled = true;
            adminStatus.textContent = 'Đang lưu...';
            adminStatus.className = 'ln2-admin-status';
            try {
                if (editingId !== null) {
                    const updated = await updateItemDB(editingId, payload);
                    const idx = items.findIndex(it => it.id === editingId);
                    if (idx !== -1) items[idx] = updated;
                    adminStatus.textContent = '✅ Đã lưu thay đổi.';
                } else {
                    const created = await createItemDB(payload);
                    items.unshift(created);
                    adminStatus.textContent = '✅ Đã thêm bài nghe mới.';
                }
                resetForm(true);
                renderItemList();
            } catch (err) {
                adminStatus.textContent = '❌ Lưu thất bại: ' + err.message;
                adminStatus.className = 'ln2-admin-status is-error';
            } finally {
                adminSaveBtn.disabled = false;
            }
        });

        function renderItemList() {
            if (!items.length) {
                itemListEl.innerHTML = '<p class="kid-hint">Chưa có bài nghe nào — hãy soạn bài đầu tiên ở khung bên trên.</p>';
                return;
            }
            itemListEl.innerHTML = items.map(item => {
                const qCount = Array.isArray(item.questions) ? item.questions.length : 0;
                const preview = item.title || '(chưa có tiêu đề)';
                const badge = [item.topic, item.level].filter(Boolean).join(' · ');
                return `
                    <div class="ln2-item-row" data-item-id="${item.id}">
                        <span class="ln3-item-subcount-badge">🎵 ${qCount} câu hỏi${badge ? ' · ' + esc(badge) : ''}</span>
                        <span class="ln2-item-preview">${esc(preview)}</span>
                        <div class="ln2-item-actions">
                            <button type="button" class="ln2-item-edit-btn" data-id="${item.id}" title="Sửa">✏️</button>
                            <button type="button" class="ln2-item-delete-btn" data-id="${item.id}" title="Xóa">🗑️</button>
                        </div>
                    </div>
                `;
            }).join('');
        }
        itemListEl.addEventListener('click', async (e) => {
            const editBtn = e.target.closest('.ln2-item-edit-btn');
            const delBtn = e.target.closest('.ln2-item-delete-btn');
            if (editBtn) {
                const item = items.find(it => String(it.id) === editBtn.dataset.id);
                if (item) populateFormForEdit(item);
                return;
            }
            if (delBtn) {
                const item = items.find(it => String(it.id) === delBtn.dataset.id);
                if (!item) return;
                if (!confirm(`Xóa "${item.title || 'bài nghe này'}"? Hành động này không thể hoàn tác.`)) return;
                try {
                    await deleteItemDB(item.id);
                    items = items.filter(it => it.id !== item.id);
                    renderItemList();
                    if (editingId === item.id) resetForm();
                } catch (err) { alert('Xóa thất bại: ' + err.message); }
            }
        });

        // ---------- Làm bài (học viên) ----------
        let state = null;

        async function startQuiz() {
            quizPanel.style.display = 'block';
            panel.style.display = 'none';
            resultArea.style.display = 'none';
            quizPlayArea.style.display = 'block';
            quizProgress.textContent = '';
            quizBody.innerHTML = '<p class="kid-hint">Đang chuẩn bị bài nghe...</p>';
            quizControls.innerHTML = '';
            quizFeedback.innerHTML = '';
            quizFeedback.className = 'thcs-translate-feedback';

            await loadItems();
            if (items.length < MIN_ITEMS) {
                quizBody.innerHTML = `<p class="kid-hint">⚠️ Kho bài nghe Giai đoạn ${cfg.stage} chưa đủ để luyện tập (cần ít nhất ${MIN_ITEMS} bài). Hãy quay lại sau khi giảng viên soạn thêm nhé!</p>`;
                return;
            }
            const picked = shuffle(items).slice(0, Math.min(TOTAL_ITEMS, items.length));
            state = { items: picked, index: 0, score: 0, busy: false, subAnswers: [] };
            renderItem();
        }

        function buildTakeSubqEl(q, i) {
            const wrap = document.createElement('div');
            wrap.className = 'ln3-take-subq';
            wrap.dataset.subqIndex = String(i);
            const promptWrap = document.createElement('div');
            promptWrap.className = 'ln3-take-subq-prompt';
            promptWrap.innerHTML = `<span class="ln3-take-subq-num">Câu ${i + 1}.</span>`;
            promptWrap.appendChild(document.createTextNode(q.prompt || ''));
            wrap.appendChild(promptWrap);

            let bodyEl = null;
            if (q.type === 'mcq') {
                const options = q.options || [];
                const optOrder = shuffle(options.map((_, idx) => idx));
                bodyEl = document.createElement('div');
                bodyEl.className = 'ln2-mc-grid';
                bodyEl.id = `${cfg.prefix}-mc-grid-${i}`;
                optOrder.forEach((origIdx, pos) => {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'ln2-mc-option';
                    btn.dataset.oi = String(origIdx);
                    btn.innerHTML = `<span class="ln2-mc-letter">${String.fromCharCode(65 + pos)}</span><span class="ln2-mc-text">${esc(options[origIdx])}</span>`;
                    bodyEl.appendChild(btn);
                });
            } else if (q.type === 'fill_blank') {
                bodyEl = document.createElement('input');
                bodyEl.type = 'text';
                bodyEl.id = `${cfg.prefix}-take-input-${i}`;
                bodyEl.className = 'thcs-translate-blank-input';
                bodyEl.style.width = '90%';
                bodyEl.placeholder = 'Nhập câu trả lời...';
                bodyEl.autocomplete = 'off'; bodyEl.autocapitalize = 'off'; bodyEl.spellcheck = false;
            } else if (q.type === 'essay') {
                bodyEl = document.createElement('textarea');
                bodyEl.id = `${cfg.prefix}-take-input-${i}`;
                bodyEl.className = 'ln3-take-essay-input';
                bodyEl.placeholder = 'Viết câu trả lời của bạn...';
            }
            if (bodyEl) wrap.appendChild(bodyEl);

            const fbEl = document.createElement('div');
            fbEl.className = 'ln3-take-feedback-line';
            fbEl.id = `${cfg.prefix}-take-feedback-${i}`;
            fbEl.style.display = 'none';
            wrap.appendChild(fbEl);
            return wrap;
        }

        function renderItem() {
            if (!state) return;
            state.busy = false;
            stopAudio();
            quizFeedback.innerHTML = '';
            quizFeedback.className = 'thcs-translate-feedback';
            quizProgress.textContent = `Bài ${state.index + 1} / ${state.items.length} — Điểm: ${state.score}`;

            const item = state.items[state.index];
            const questions = Array.isArray(item.questions) ? item.questions : [];
            state.subAnswers = questions.map(() => null);

            quizBody.innerHTML = '';
            const titleEl = document.createElement('p');
            titleEl.className = 'ln3-dialogue-title';
            const badge = [item.topic, item.level].filter(Boolean).join(' · ');
            titleEl.textContent = item.title + (badge ? ` (${badge})` : '');
            quizBody.appendChild(titleEl);

            const playRow = document.createElement('div');
            playRow.className = 'ln-play-row';
            playRow.innerHTML = `<button type="button" class="kid-btn kid-btn-primary" id="${cfg.prefix}-play-btn">🔊 Nghe bài</button>`;
            quizBody.appendChild(playRow);
            document.getElementById(`${cfg.prefix}-play-btn`).addEventListener('click', () => playItemAudio(item));

            if (cfg.shorthandSupported && item.shorthand_enabled) {
                const shWrap = document.createElement('div');
                shWrap.className = 'ln2-field';
                shWrap.style.margin = '14px 0';
                shWrap.innerHTML = '<label>📝 Ghi tốc ký tự do (không chấm điểm — chỉ để luyện phản xạ)</label>';
                const shInput = document.createElement('textarea');
                shInput.className = 'news-edit-input';
                shInput.rows = 3;
                shInput.id = `${cfg.prefix}-shorthand-input`;
                shInput.placeholder = 'Ghi nhanh ý chính bằng ký hiệu tốc ký trong lúc nghe...';
                shWrap.appendChild(shInput);
                quizBody.appendChild(shWrap);
            }

            questions.forEach((q, i) => {
                const subqEl = buildTakeSubqEl(q, i);
                quizBody.appendChild(subqEl);
                if (q.type === 'mcq') {
                    const grid = subqEl.querySelector(`#${cfg.prefix}-mc-grid-${i}`);
                    if (grid) grid.addEventListener('click', (e) => {
                        const btn = e.target.closest('.ln2-mc-option');
                        if (!btn || state.busy) return;
                        grid.querySelectorAll('.ln2-mc-option').forEach(b => b.classList.remove('is-selected-draft'));
                        btn.classList.add('is-selected-draft');
                        state.subAnswers[i] = parseInt(btn.dataset.oi, 10);
                    });
                }
            });

            quizControls.innerHTML = `<button type="button" class="kid-btn kid-btn-primary" id="${cfg.prefix}-check-btn">✔️ Kiểm tra</button>`;
            document.getElementById(`${cfg.prefix}-check-btn`).addEventListener('click', checkAnswer);

            questions.forEach((q, i) => {
                if (q.type === 'fill_blank' || q.type === 'essay') {
                    const inp = document.getElementById(`${cfg.prefix}-take-input-${i}`);
                    if (inp) inp.addEventListener('input', () => { state.subAnswers[i] = inp.value; });
                }
            });
        }

        function checkAnswer() {
            if (!state || state.busy) return;
            const item = state.items[state.index];
            const questions = Array.isArray(item.questions) ? item.questions : [];

            const allAnswered = questions.every((q, i) => {
                const ans = state.subAnswers[i];
                if (q.type === 'mcq') return ans !== null && ans !== undefined;
                return typeof ans === 'string' && ans.trim().length > 0;
            });
            if (!allAnswered) return;

            let allCorrect = true;
            questions.forEach((q, i) => {
                const ans = state.subAnswers[i];
                let isCorrect = false;
                let correctText = '';
                if (q.type === 'mcq') {
                    isCorrect = ans === q.answer_index;
                    correctText = q.options[q.answer_index];
                    const grid = document.getElementById(`${cfg.prefix}-mc-grid-${i}`);
                    if (grid) grid.querySelectorAll('.ln2-mc-option').forEach(btn => {
                        btn.classList.remove('is-selected-draft');
                        const oi = parseInt(btn.dataset.oi, 10);
                        btn.classList.add('is-disabled');
                        if (oi === q.answer_index) btn.classList.add('is-correct');
                        else if (oi === ans) btn.classList.add('is-wrong');
                    });
                } else if (q.type === 'fill_blank') {
                    isCorrect = fillBlankIsCorrect(q.answer, ans);
                    correctText = q.answer;
                    const input = document.getElementById(`${cfg.prefix}-take-input-${i}`);
                    if (input) { input.disabled = true; if (!isCorrect) input.classList.add('is-wrong'); }
                } else if (q.type === 'essay') {
                    isCorrect = essayIsCorrect(q.answer, ans);
                    correctText = q.answer;
                    const input = document.getElementById(`${cfg.prefix}-take-input-${i}`);
                    if (input) { input.disabled = true; if (!isCorrect) input.classList.add('is-wrong'); }
                }
                if (!isCorrect) allCorrect = false;
                const fbEl = document.getElementById(`${cfg.prefix}-take-feedback-${i}`);
                if (fbEl) {
                    fbEl.style.display = 'block';
                    if (isCorrect) { fbEl.className = 'ln3-take-feedback-line is-correct'; fbEl.textContent = '✅ Chính xác!'; }
                    else if (q.type === 'essay' && !q.answer) { fbEl.className = 'ln3-take-feedback-line is-correct'; fbEl.textContent = '✅ Đã ghi nhận câu trả lời.'; }
                    else { fbEl.className = 'ln3-take-feedback-line is-wrong'; fbEl.textContent = `❌ Chưa đúng. Đáp án đúng: ${esc(correctText)}`; }
                }
            });

            state.busy = true;
            if (allCorrect) state.score++;
            if (allCorrect) playCorrectSound(); else playWrongSound();
            quizFeedback.className = 'thcs-translate-feedback ' + (allCorrect ? 'is-correct' : 'is-wrong');
            quizFeedback.innerHTML = allCorrect ? '✅ Chính xác toàn bộ!' : '❌ Có câu chưa đúng — xem đáp án chi tiết ở từng câu bên trên.';

            if (cfg.shorthandSupported && item.shorthand_enabled && item.transcript) {
                const note = document.createElement('div');
                note.className = 'kid-hint';
                note.style.marginTop = '10px';
                note.innerHTML = `<strong>📝 Gợi ý đối chiếu tốc ký</strong> (kịch bản gốc): ${esc(item.transcript)}`;
                quizBody.appendChild(note);
            }

            const isLastItem = state.index + 1 >= state.items.length;
            const goNext = () => {
                state.index++;
                if (state.index >= state.items.length) finishQuiz();
                else renderItem();
            };
            if (allCorrect) {
                quizControls.innerHTML = '';
                const sessionState = state;
                sessionState.autoNextTimer = setTimeout(() => {
                    if (state !== sessionState) return;
                    sessionState.autoNextTimer = null;
                    goNext();
                }, 1200);
            } else {
                quizControls.innerHTML = `<button type="button" class="kid-btn kid-btn-primary" id="${cfg.prefix}-next-btn">${isLastItem ? '🏁 Xem kết quả' : '➡️ Bài tiếp theo'}</button>`;
                const nextBtn = document.getElementById(`${cfg.prefix}-next-btn`);
                nextBtn.addEventListener('click', goNext);
                nextBtn.focus();
            }
        }

        function finishQuiz() {
            stopAudio();
            quizPlayArea.style.display = 'none';
            resultArea.style.display = 'block';
            const total = state.items.length;
            const pct = Math.round((state.score / total) * 100);
            resultBox.innerHTML = `
                <div class="ln-result-emoji">${pct >= 80 ? '🏆' : (pct >= 50 ? '👍' : '💪')}</div>
                <h3>Kết quả: ${state.score} / ${total} bài đúng toàn bộ (${pct}%)</h3>
                <div class="thcs-translate-actions">
                    <button type="button" class="kid-btn kid-btn-primary" id="${cfg.prefix}-retry-btn">🔄 Làm lại (bài mới)</button>
                    <button type="button" class="kid-btn" id="${cfg.prefix}-back-result-btn">← Quay lại</button>
                </div>
            `;
            document.getElementById(`${cfg.prefix}-retry-btn`).addEventListener('click', () => startQuiz());
            document.getElementById(`${cfg.prefix}-back-result-btn`).addEventListener('click', () => {
                resultArea.style.display = 'none';
                quizPanel.style.display = 'none';
                panel.style.display = 'block';
                refreshIntro();
            });
        }

        quizBackBtn.addEventListener('click', () => {
            stopAudio();
            if (state && state.autoNextTimer) { clearTimeout(state.autoNextTimer); state.autoNextTimer = null; }
            quizPanel.style.display = 'none';
            panel.style.display = 'block';
            refreshIntro();
        });

        // Form soạn bài có sẵn 1 câu hỏi trống ngay từ đầu (trước khi giảng viên bấm "Soạn bài nghe").
        draft = [newSubQuestion('mcq')];
    }

    initListeningStageModule({ stage: 2, prefix: 'ln-stage2', minItems: 3, totalItems: 5, shorthandSupported: false });
    initListeningStageModule({ stage: 3, prefix: 'ln-stage3', minItems: 3, totalItems: 4, shorthandSupported: true });
})();
// ===== KẾT THÚC: GIAI ĐOẠN 2 & GIAI ĐOẠN 3 =====

    // ===================================================================================
