    // ===== BẮT ĐẦU: "CHO BÉ" — 50 CHỦ ĐỀ (flashcard / nối từ / câu chuyện) =====
    // ===================================================================
    (() => {
        const kidFolderCard   = document.getElementById('kid-folder-card');
        if (!kidFolderCard || typeof KID_TOPICS === 'undefined') return;

        const vocabFolderGrid = document.getElementById('vocab-folder-grid');
        const kidPanel        = document.getElementById('kid-panel');
        const kidBackBtn      = document.getElementById('kid-back-btn');
        const kidTopicGrid    = document.getElementById('kid-topic-grid');

        const kidTopicPanel     = document.getElementById('kid-topic-panel');
        const kidTopicBackBtn   = document.getElementById('kid-topic-back-btn');
        const kidTopicTitle     = document.getElementById('kid-topic-title');
        const kidSubtabs        = document.getElementById('kid-subtabs');

        let currentTopic = null;
        let flashIndex = 0;
        let flashOrder = [];

        // Only initialize the activity that the learner actually opens.
        let kidInitializedTopicKey = null;
        let kidInitializedSections = new Set();
        let kidTopicOpenSequence = 0;
        let kidKnownVocabularyLoadedForUser = null;
        let kidKnownVocabularyLoadPromise = null;
        let kidKnownVocabularyLoadingUser = null;

        // Shared delayed loading dialog: quick transitions do not flash it.
        let kidTopicLoadingCount = 0;
        let kidTopicLoadingTimer = null;
        let kidTopicLoadingOverlay = null;

        function kidEnsureTopicLoadingUI() {
            if (kidTopicLoadingOverlay && document.body.contains(kidTopicLoadingOverlay)) return;
            if (!document.getElementById('kid-topic-loading-style')) {
                const style = document.createElement('style');
                style.id = 'kid-topic-loading-style';
                style.textContent = [
                    '#kid-topic-loading-overlay{position:fixed;inset:0;z-index:999999;display:grid;place-items:center;padding:20px;background:rgba(15,23,42,.28);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .18s ease,visibility .18s ease}',
                    '#kid-topic-loading-overlay.is-visible{opacity:1;visibility:visible;pointer-events:auto}',
                    '#kid-topic-loading-overlay .kid-topic-loading-card{width:min(330px,calc(100vw - 40px));padding:24px 22px 21px;border:1px solid var(--ldd-dk-line,var(--border,#e2e8f0));border-radius:20px;background:var(--ldd-dk-surface,var(--surface,#fff));color:var(--ldd-dk-ink,var(--text,#1e293b));box-shadow:0 22px 70px rgba(15,23,42,.2);display:flex;flex-direction:column;align-items:center;gap:11px;text-align:center}',
                    '#kid-topic-loading-overlay .kid-topic-loading-spinner{width:38px;height:38px;border:3px solid var(--ldd-dk-line,var(--border,#e2e8f0));border-top-color:var(--primary,#4f6ef7);border-radius:50%;animation:kid-topic-loading-spin .78s linear infinite}',
                    '#kid-topic-loading-overlay strong{font-size:.96rem;font-weight:800;line-height:1.35}',
                    '#kid-topic-loading-overlay .kid-topic-loading-note{font-size:.76rem;line-height:1.5;color:var(--ldd-dk-muted,var(--text-muted,#64748b))}',
                    '@keyframes kid-topic-loading-spin{to{transform:rotate(360deg)}}',
                    '@media(prefers-reduced-motion:reduce){#kid-topic-loading-overlay .kid-topic-loading-spinner{animation-duration:1.8s}}'
                ].join('');
                document.head.appendChild(style);
            }
            kidTopicLoadingOverlay = document.createElement('div');
            kidTopicLoadingOverlay.id = 'kid-topic-loading-overlay';
            kidTopicLoadingOverlay.setAttribute('aria-hidden', 'true');
            kidTopicLoadingOverlay.innerHTML =
                '<div class="kid-topic-loading-card" role="status" aria-live="polite">' +
                    '<span class="kid-topic-loading-spinner" aria-hidden="true"></span>' +
                    '<strong id="kid-topic-loading-title">Đang chuẩn bị chủ đề học…</strong>' +
                    '<span class="kid-topic-loading-note">Đang đồng bộ dữ liệu và chuẩn bị nội dung học.</span>' +
                '</div>';
            document.body.appendChild(kidTopicLoadingOverlay);
        }

        function kidBeginTopicLoading(message) {
            kidTopicLoadingCount += 1;
            kidEnsureTopicLoadingUI();
            const title = document.getElementById('kid-topic-loading-title');
            if (title && message) title.textContent = message;
            if (kidTopicLoadingCount === 1) {
                if (kidTopicLoadingTimer) clearTimeout(kidTopicLoadingTimer);
                kidTopicLoadingTimer = setTimeout(() => {
                    kidTopicLoadingTimer = null;
                    if (!kidTopicLoadingCount || !kidTopicLoadingOverlay) return;
                    kidTopicLoadingOverlay.classList.add('is-visible');
                    kidTopicLoadingOverlay.setAttribute('aria-hidden', 'false');
                }, 180);
            }
        }

        function kidEndTopicLoading() {
            kidTopicLoadingCount = Math.max(0, kidTopicLoadingCount - 1);
            if (kidTopicLoadingCount > 0) return;
            if (kidTopicLoadingTimer) {
                clearTimeout(kidTopicLoadingTimer);
                kidTopicLoadingTimer = null;
            }
            if (kidTopicLoadingOverlay) {
                kidTopicLoadingOverlay.classList.remove('is-visible');
                kidTopicLoadingOverlay.setAttribute('aria-hidden', 'true');
            }
        }

        async function kidWithTopicLoading(task, message) {
            kidBeginTopicLoading(message);
            try { return await (typeof task === 'function' ? task() : task); }
            finally { kidEndTopicLoading(); }
        }

        function kidInitializeTopicSection(topic, phase) {
            switch (phase) {
                case 'flashcard': initFlashcards(topic); break;
                case 'match': initMatchGame(topic); break;
                case 'crossword': initCrossword(topic); break;
                case 'story': initStory(topic); break;
                case 'game': initGame(topic); break;
            }
        }

        function kidEnsureTopicSectionInitialized(topic, phase) {
            if (!topic || !phase) return;
            const topicKey = kidTopicKey(topic);
            if (kidInitializedTopicKey !== topicKey) {
                kidInitializedTopicKey = topicKey;
                kidInitializedSections = new Set();
            }
            if (kidInitializedSections.has(phase)) return;
            kidInitializeTopicSection(topic, phase);
            kidInitializedSections.add(phase);
        }

        function kidRefreshInitializedTopicSections(topic) {
            if (!topic || kidInitializedTopicKey !== kidTopicKey(topic)) return;
            kidInitializedSections.forEach(phase => kidInitializeTopicSection(topic, phase));
        }

        function kidEnsureKnownVocabularyLoaded() {
            if (!window.vocabTap || typeof window.vocabTap.ensureLoaded !== 'function') return;
            const userKey = currentUserId || '__anonymous__';
            const markKnown = () => {
                if ((currentUserId || '__anonymous__') === userKey && window.vocabTap && window.vocabTap.markKnown) {
                    window.vocabTap.markKnown();
                }
            };
            if (kidKnownVocabularyLoadedForUser === userKey) {
                markKnown();
                return;
            }
            if (kidKnownVocabularyLoadPromise && kidKnownVocabularyLoadingUser === userKey) {
                kidKnownVocabularyLoadPromise.then(() => {
                    if (kidKnownVocabularyLoadedForUser === userKey) markKnown();
                });
                return;
            }
            const loadTask = Promise.resolve()
                .then(() => window.vocabTap.ensureLoaded())
                .then(() => {
                    if ((currentUserId || '__anonymous__') !== userKey) return;
                    kidKnownVocabularyLoadedForUser = userKey;
                    markKnown();
                })
                .catch(err => {
                    console.error('Lỗi khi tải từ vựng cá nhân:', err && err.message ? err.message : err);
                })
                .finally(() => {
                    if (kidKnownVocabularyLoadPromise === loadTask) {
                        kidKnownVocabularyLoadPromise = null;
                        kidKnownVocabularyLoadingUser = null;
                    }
                });
            kidKnownVocabularyLoadPromise = loadTask;
            kidKnownVocabularyLoadingUser = userKey;
        }
        // [SỬA LỖI] Đánh dấu để renderFlashcard() bỏ qua việc đọc lại từ đầu tiên khi vừa mở
        // chủ đề, vì từ đó đã được đọc ĐỒNG BỘ ngay trong lúc bấm (xem openTopic bên dưới).
        let kidSkipNextAutoSpeak = false;
        // [MỚI] CHẤM PHÁT ÂM TỰ ĐỘNG trên Flashcard: tập hợp chỉ số (trong flashOrder) các
        // thẻ đã được đọc ĐÚNG phát âm trong lượt mở chủ đề hiện tại (reset mỗi khi mở lại
        // chủ đề — xem initFlashcards). Chỉ dùng để hiển thị "✅ đọc đúng rồi" trên UI, KHÔNG
        // lưu lên Supabase và KHÔNG còn là điều kiện để tính hoàn thành Flashcard nữa — xem
        // kidFlashVisitedSet + kidHandleFlashcardMaybeComplete bên dưới (giờ chỉ cần xem hết).
        let kidFlashPronouncedSet = new Set();
        // [MỚI] Tập hợp chỉ số các thẻ ĐÃ XEM QUA (bất kể đọc đúng phát âm hay không) trong lượt
        // mở chủ đề hiện tại (reset mỗi khi mở lại — xem initFlashcards). Dùng để tính "hoàn thành
        // Flashcard": chỉ cần xem hết toàn bộ thẻ là được tính hoàn thành — không bắt buộc phải đọc
        // đúng phát âm từng từ (nếu bị lỗi mic/không đọc được thì đã tự động bỏ chặn ở
        // kidCanAdvanceFlashcard rồi, xem hết vẫn tính hoàn thành như thường).
        let kidFlashVisitedSet = new Set();
        let kidFlashCompleteNotified = false;
        // [MỚI] Đợt (batch1/batch2/free) mà Flashcard đang hiển thị — chốt lại lúc mở/khởi tạo
        // Flashcard (initFlashcards), dùng khi báo hoàn thành, giống kidCurrentMatchStage của Nối từ.
        let kidCurrentFlashcardStage = null;
        // Nếu trình duyệt từ chối quyền micro hoặc máy không có micro, không thể ép học viên
        // đọc được nữa -> tự động bỏ chặn (an toàn), tránh học viên bị kẹt không qua được thẻ.
        let kidFlashMicBlocked = false;
        // [MỚI] Đếm số lần thử (sai hoặc lỗi) trên MỖI thẻ — nếu thử nhiều lần vẫn không được
        // (kể cả do lỗi mạng chập chờn khi gọi server nhận dạng giọng nói của Google, không
        // phải lỗi do học viên) thì tự động bỏ chặn cho thẻ đó, tránh kẹt cứng không qua được.
        let kidFlashAttemptCount = 0;
        const KF_MAX_ATTEMPTS = 4;
        // [SỬA LỖI] Tập hợp chỉ số các thẻ đã được "bỏ qua" yêu cầu đọc đúng vì học viên thử
        // sai quá KF_MAX_ATTEMPTS lần trên CHÍNH thẻ đó — CHỈ áp dụng cho thẻ đó, không áp
        // dụng cho các thẻ khác. (Trước đây dùng chung biến kidFlashMicBlocked với lỗi kỹ
        // thuật/mất mạng ở dưới nên hễ 1 thẻ bị bỏ qua là TOÀN BỘ các thẻ còn lại trong chủ đề
        // cũng tự động mất luôn yêu cầu đọc, dù không hề gặp lỗi gì.) Reset mỗi khi mở lại chủ
        // đề — xem initFlashcards.
        let kidFlashAutoSkippedSet = new Set();

        // ================== [MỚI] ẢNH DỰ PHÒNG TỰ ĐỘNG QUA PIXABAY API ==================
        // Khi ảnh gốc của 1 từ vựng bị lỗi (404, mất link...), hệ thống sẽ tự động gọi
        // Pixabay API để tìm 1 ảnh khác PHÙ HỢP VỚI CHÍNH TỪ ĐÓ (vd "Cat" -> ảnh con mèo),
        // thay vì chỉ hiện 1 icon chung chung cho mọi trường hợp.
        //
        // [BẢO MẬT] Không còn giữ API key Pixabay ở đây nữa — key thật nằm trong secrets của
        // Edge Function "pixabay-image" (server), trình duyệt chỉ gọi qua proxy này kèm
        // access_token đăng nhập, không bao giờ cầm key thật nữa.
        const PIXABAY_PROXY_FUNCTION_URL = `${SUPABASE_URL}/functions/v1/pixabay-image`;

        // Ảnh dự phòng "cuối cùng" (icon hình ảnh trung tính) - chỉ dùng khi:
        //   - server chưa cấu hình PIXABAY_API_KEY, HOẶC
        //   - gọi API cũng thất bại / không tìm thấy kết quả nào
        const KID_IMG_FALLBACK = 'https://pixabay.com/get/g35bba82e19b67f01c030530e510650a0f492021083641f5b76f475ca52ccb857865f553ffb533dd6a508974fe7b3b661_1920.png?longlived=';

        // Cache kết quả tra cứu để không gọi API nhiều lần cho cùng 1 từ
        const kidPixabayCache = {};

        // Escape ký tự đặc biệt để nhét an toàn vào thuộc tính HTML/JS string bên dưới
        function kidEscAttr(s) {
            return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
        }

        // Gọi Pixabay qua Edge Function proxy để tìm ảnh theo từ khoá tiếng Anh, có cache +
        // fallback an toàn y hệt trước, chỉ khác là không còn gọi thẳng Pixabay bằng key lộ.
        async function kidFetchPixabayImage(term) {
            if (kidPixabayCache[term] !== undefined) return kidPixabayCache[term];
            try {
                const { data: { session } } = await sb.auth.getSession();
                if (!session) return null;
                const res = await fetch(PIXABAY_PROXY_FUNCTION_URL, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': 'Bearer ' + session.access_token,
                        'apikey': SUPABASE_ANON_KEY
                    },
                    body: JSON.stringify({ term })
                });
                if (!res.ok) throw new Error('HTTP ' + res.status);
                const data = await res.json();
                kidPixabayCache[term] = data.url || null;
                return kidPixabayCache[term];
            } catch (err) {
                console.warn(`[Pixabay] Không lấy được ảnh cho từ "${term}":`, err);
                kidPixabayCache[term] = null;
                return null;
            }
        }

        // Hàm xử lý khi 1 thẻ <img> từ vựng bị lỗi (gọi từ thuộc tính onerror bên dưới):
        // 1) Hiện ngay icon dự phòng trong lúc chờ
        // 2) Âm thầm gọi Pixabay API tìm ảnh đúng từ đó, thay vào nếu tìm được
        window.kidHandleImgError = function (imgEl, term) {
            imgEl.onerror = null; // tránh lặp vô hạn nếu ảnh dự phòng cũng lỗi
            imgEl.src = KID_IMG_FALLBACK;
            imgEl.classList.add('kid-img-fallback');

            kidFetchPixabayImage(term).then((foundUrl) => {
                if (!foundUrl) return; // giữ nguyên icon dự phòng nếu không tìm được ảnh nào khác
                imgEl.onerror = function () {
                    imgEl.onerror = null;
                    imgEl.src = KID_IMG_FALLBACK;
                    imgEl.classList.add('kid-img-fallback');
                };
                imgEl.src = foundUrl;
                imgEl.classList.remove('kid-img-fallback');
            });
        };

        // Thuộc tính onerror gắn vào mọi thẻ <img> từ vựng
        function kidImgErrorAttr(term) {
            return `onerror="window.kidHandleImgError(this, '${kidEscAttr(term)}')"`;
        }
        // ================================================================================

        // ===================================================================
        // ----- LỘ TRÌNH MỞ KHÓA THEO 25 TỪ / ĐỢT (Flashcard + Nối từ + Ô chữ + Câu chuyện + Trò chơi) -----
        // Mỗi chủ đề: 25 từ đầu tiên là ĐỢT 1 — Flashcard chỉ hiện 25 từ này cho tới khi
        // học viên hoàn thành đủ cả 4 phần luyện tập (mỗi phần dùng 1 dải từ riêng trong
        // 25 từ đó). Xong Đợt 1 -> Flashcard mở hết toàn bộ từ vựng, đồng thời 4 phần luyện
        // tập chuyển sang dùng dải từ của ĐỢT 2 (từ 26 trở đi). Xong luôn Đợt 2 (nếu chủ đề
        // đủ từ) -> 4 phần luyện tập chuyển về chế độ LUYỆN TỰ DO (dùng toàn bộ từ vựng,
        // giống hành vi gốc trước đây). Tiến độ lưu trên Supabase, bảng "kid_topic_progress".
        // (Xem file "kid_topic_progress_setup.sql" đi kèm để tạo bảng trên Supabase.)
        // ===================================================================
        const KID_BATCH1_RANGES = { match: [0, 5],  crossword: [5, 10],  story: [10, 15], game: [15, 25] };
        const KID_BATCH2_RANGES = { match: [25, 30], crossword: [30, 35], story: [35, 40], game: [40, Infinity] };

        // [MỚI] ĐIỂM THƯỞNG "LÀM LẠI": khi một chủ đề đã từng hoàn thành nhưng sau đó bị mất
        // trạng thái hoàn thành (ví dụ giáo viên/admin bấm giữ 5 giây để bỏ đánh dấu, yêu cầu
        // học viên ôn lại), rồi học viên hoàn thành lại TOÀN BỘ chủ đề đó lần nữa, thì được
        // cộng thêm số điểm chăm chỉ này (xem kidHandlePhaseCompleted và tính diligenceScore
        // trong renderProfileAchievements). Chỉnh số này để tăng/giảm mức thưởng.
        const KID_TOPIC_REDO_BONUS_POINTS = 5;

        // [MỚI] CƠ CHẾ TỰ ĐỘNG BỎ HOÀN THÀNH THEO THỜI GIAN (yêu cầu ôn tập định kỳ):
        //   - Hoàn thành LẦN 1        -> 7  ngày sau TỰ ĐỘNG mất hoàn thành, bắt học lại
        //   - Hoàn thành LẦN 2 (làm lại) -> 14 ngày sau TỰ ĐỘNG mất hoàn thành
        //   - Hoàn thành LẦN 3 trở đi -> GIỮ VĨNH VIỄN, không bao giờ tự mất nữa
        // Việc kiểm tra chạy ở PHÍA TRÌNH DUYỆT mỗi khi tải danh sách tiến độ
        // (kidEnsureProgressMapLoaded) — tức mỗi khi học viên mở lại app / vào mục "Cho bé" /
        // xem Thành tựu — KHÔNG cần cài thêm gì trên Supabase (không dùng pg_cron/Edge
        // Function). Vì vậy nếu học viên không mở app trong nhiều ngày liền, việc "mất hoàn
        // thành" chỉ thực sự áp dụng (và ảnh hưởng điểm chăm chỉ) ngay khi họ mở app trở lại —
        // không có gì chạy ngầm khi tắt app/đóng trình duyệt.
        function kidGetAutoExpireDays(timesCompleted) {
            if (timesCompleted <= 1) return 7;
            if (timesCompleted === 2) return 14;
            return null; // >= 3 lần hoàn thành: vĩnh viễn, không tự mất nữa
        }

        // [MỚI] Ghi thẳng xuống Supabase + cập nhật cache "kidProgressMap" cho ĐÚNG 1 chủ đề cụ
        // thể. KHÔNG dùng kidSaveTopicProgress() ở đây vì hàm đó thao tác trên biến toàn cục
        // "kidTopicProgress" (đại diện cho CHỦ ĐỀ ĐANG MỞ) — gọi nhầm cho 1 chủ đề khác đang
        // KHÔNG mở sẽ ghi đè sai cache của chủ đề đang mở. Hàm riêng này an toàn khi rà soát
        // MỌI chủ đề trong kidCheckAndExpireCompletions() bên dưới.
        async function kidExpireTopicProgress(topic) {
            const key = kidTopicKey(topic);
            // Bỏ hết cờ hoàn thành (bắt học lại từ đầu) nhưng GIỮ NGUYÊN times_completed (không
            // có trong patch này) để lần hoàn thành lại sau vẫn tính đúng bậc thưởng/thời hạn kế.
            const resetPatch = Object.assign(kidEmptyProgress(), { completed_at: null });
            const existing = kidProgressMap[key] || {};
            const merged = Object.assign({}, existing, resetPatch);
            kidProgressMap[key] = merged;

            // Nếu đúng chủ đề này đang mở (panel chi tiết) -> đồng bộ luôn giao diện cho khớp
            if (typeof currentTopic !== 'undefined' && currentTopic && kidTopicKey(currentTopic) === key) {
                kidTopicProgress = merged;
                kidUpdateSubtabIndicators(topic);
                kidRefreshInitializedTopicSections(topic);
            }

            if (!currentUserId) return;
            try {
                const payload = Object.assign(
                    { user_id: currentUserId, topic_key: key, updated_at: new Date().toISOString() },
                    kidEmptyProgress(),
                    merged
                );
                delete payload.id;
                const { error } = await sb.from('kid_topic_progress').upsert(payload, { onConflict: 'user_id,topic_key' });
                if (error) console.error('Lỗi khi tự động bỏ hoàn thành (hết hạn) chủ đề "Cho bé":', error);
            } catch (err) {
                console.error('Lỗi ngoại lệ khi tự động bỏ hoàn thành chủ đề "Cho bé":', err.message);
            }
        }

        // [MỚI] Rà soát toàn bộ chủ đề đã hoàn thành của học viên hiện tại, tự động bỏ đánh dấu
        // những chủ đề đã "hết hạn ôn tập" theo lịch ở kidGetAutoExpireDays(). Gọi ngay sau khi
        // kidProgressMap được tải xong (xem kidEnsureProgressMapLoaded).
        async function kidCheckAndExpireCompletions() {
            const topics = (typeof KID_TOPICS !== 'undefined') ? KID_TOPICS : [];
            const now = Date.now();
            const expiredTopics = [];
            for (const topic of topics) {
                const progress = kidProgressMap[kidTopicKey(topic)];
                if (!progress || kidGetStage(topic, progress) !== 'free') continue;
                const expireDays = kidGetAutoExpireDays(progress.times_completed || 0);
                if (expireDays == null || !progress.completed_at) continue;
                const completedAtMs = new Date(progress.completed_at).getTime();
                if (!Number.isFinite(completedAtMs) || now < completedAtMs + expireDays * 24 * 60 * 60 * 1000) continue;
                expiredTopics.push(topic);
            }
            // Update memory immediately; let independent database writes finish in parallel.
            expiredTopics.forEach(topic => { void kidExpireTopicProgress(topic); });
            if (expiredTopics.length && window.vocabTap && window.vocabTap.toast) {
                const titles = expiredTopics.map(topic => topic.title);
                const shown = titles.slice(0, 3).join(', ') + (titles.length > 3 ? ` và ${titles.length - 3} chủ đề khác` : '');
                window.vocabTap.toast(`⏰ Đã quá hạn ôn tập, tự động bỏ đánh dấu hoàn thành: ${shown}. Hãy học lại nhé!`, 'info');
            }
        }



        function kidTopicKey(topic) {
            return String(topic.title || 'topic').trim().toLowerCase()
                .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // bỏ dấu tiếng Việt cho khóa gọn, an toàn
                .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'topic';
        }

        function kidSliceRange(words, range) {
            const start = Math.min(range[0], words.length);
            const end = Math.min(range[1] === Infinity ? words.length : range[1], words.length);
            return start < end ? words.slice(start, end) : [];
        }

        function kidEmptyProgress() {
            return {
                // [MỚI] batch1_flashcard/batch2_flashcard: Flashcard giờ cũng là 1 điều kiện bắt
                // buộc để hoàn thành đợt (giống Nối từ/Ô chữ/Câu chuyện/Trò chơi) — xem
                // kidIsBatch1Done/kidIsBatch2Done và kidHandleFlashcardMaybeComplete bên dưới.
                batch1_flashcard: false, batch1_match: false, batch1_crossword: false, batch1_story: false, batch1_game: false,
                batch2_flashcard: false, batch2_match: false, batch2_crossword: false, batch2_story: false, batch2_game: false
            };
        }

        let kidTopicProgress = kidEmptyProgress();
        let kidTopicProgressLoadedKey = null; // "userId::topicKey" đã tải xong, tránh gọi Supabase lặp lại

        // [MỚI] Bản đồ tiến độ CỦA TẤT CẢ CHỦ ĐỀ (topic_key -> progress row), dùng để tô nền
        // xanh lá cho những chủ đề đã hoàn thành ngay trong danh sách (kid-topic-grid), không
        // cần mở từng chủ đề mới biết. Tải 1 lần/tài khoản, giữ nguyên khi tải lại trang.
        let kidProgressMap = {};
        let kidProgressMapLoadedForUser = null;
        let kidProgressMapLoadPromise = null;
        let kidProgressMapLoadingUser = null;

        async function kidEnsureProgressMapLoaded() {
            const userId = currentUserId;
            if (!userId) {
                kidProgressMap = {};
                kidProgressMapLoadedForUser = null;
                kidProgressMapLoadPromise = null;
                kidProgressMapLoadingUser = null;
                return;
            }
            if (kidProgressMapLoadedForUser === userId) return;
            if (kidProgressMapLoadPromise && kidProgressMapLoadingUser === userId) return kidProgressMapLoadPromise;
            if (kidProgressMapLoadedForUser !== userId) kidProgressMap = {};

            const loadTask = (async () => {
                try {
                    const { data, error } = await sb
                        .from('kid_topic_progress')
                        .select('*')
                        .eq('user_id', userId);
                    if (error) throw error;
                    if (currentUserId !== userId) return;
                    const nextMap = {};
                    (data || []).forEach(row => { nextMap[row.topic_key] = row; });
                    kidProgressMap = nextMap;
                } catch (err) {
                    if (currentUserId !== userId) return;
                    console.error('Lỗi khi tải tiến độ tất cả chủ đề (Cho bé):', err.message);
                    kidProgressMap = {};
                }
                if (currentUserId !== userId) return;
                kidProgressMapLoadedForUser = userId;
                await kidCheckAndExpireCompletions();
            })();

            kidProgressMapLoadPromise = loadTask;
            kidProgressMapLoadingUser = userId;
            try {
                await loadTask;
            } finally {
                if (kidProgressMapLoadPromise === loadTask) {
                    kidProgressMapLoadPromise = null;
                    kidProgressMapLoadingUser = null;
                }
            }
        }



        // 1 chủ đề được coi là "đã hoàn thành" khi đã xong toàn bộ lộ trình (giai đoạn 'free')
        function kidIsTopicCompleted(topic) {
            const progress = kidProgressMap[kidTopicKey(topic)] || kidEmptyProgress();
            return kidGetStage(topic, progress) === 'free';
        }

        // [MỚI] Tổng số LẦN HOÀN THÀNH LẠI (không tính lần hoàn thành đầu tiên) cộng dồn trên
        // TẤT CẢ chủ đề của học viên này — dùng để cộng điểm chăm chỉ thưởng trong
        // renderProfileAchievements(). Ví dụ 1 chủ đề có times_completed = 3 (hoàn thành lần
        // đầu + 2 lần làm lại sau khi bị mất trạng thái hoàn thành) thì tính là 2 lần làm lại.
        function kidGetTotalRedoCount() {
            let total = 0;
            Object.keys(kidProgressMap).forEach(key => {
                const timesCompleted = kidProgressMap[key].times_completed || 0;
                if (timesCompleted > 1) total += (timesCompleted - 1);
            });
            return total;
        }

        async function kidLoadTopicProgress(topic, openSequence) {
            const key = kidTopicKey(topic);
            const userId = currentUserId;
            const cacheKey = userId + '::' + key;
            if (!userId) {
                kidTopicProgress = kidEmptyProgress();
                kidTopicProgressLoadedKey = null;
                return;
            }
            // Always hydrate from the shared map in case an admin reset or expiry changed it since the last visit.
            // Reuse the all-topics result instead of querying Supabase again for this topic.
            await kidEnsureProgressMapLoaded();
            if (currentUserId !== userId || (openSequence != null && openSequence !== kidTopicOpenSequence)) return;
            kidTopicProgress = Object.assign(kidEmptyProgress(), kidProgressMap[key] || {});
            kidTopicProgressLoadedKey = cacheKey;
        }



        async function kidSaveTopicProgress(topic, patch) {
            // [SỬA LỖI] Lưu lại trạng thái TRƯỚC khi gộp patch, để có thể phục hồi nếu lưu lên
            // Supabase thất bại — tránh giao diện hiện "đã hoàn thành" giả (sẽ biến mất khi tải
            // lại trang) trong khi thực ra chưa lưu được gì lên server.
            const beforePatch = Object.assign({}, kidTopicProgress);
            Object.assign(kidTopicProgress, patch); // cập nhật cache ngay để UI phản hồi tức thì
            if (!currentUserId) return;
            const key = kidTopicKey(topic);
            try {
                const payload = Object.assign(
                    { user_id: currentUserId, topic_key: key, updated_at: new Date().toISOString() },
                    kidEmptyProgress(),
                    kidTopicProgress
                );
                delete payload.id;
                const { error } = await sb
                    .from('kid_topic_progress')
                    .upsert(payload, { onConflict: 'user_id,topic_key' });
                if (error) {
                    console.error('Lỗi khi lưu tiến độ chủ đề (kiểm tra RLS/UNIQUE constraint trên bảng kid_topic_progress):', error);
                    // In thêm dạng JSON chữ thuần (dễ copy trong Console hơn object thu gọn) để dễ debug.
                    try { console.error('Chi tiết lỗi (copy dòng này gửi để debug):', JSON.stringify({ message: error.message, code: error.code, details: error.details, hint: error.hint }, null, 2)); } catch (e2) {}
                    // [SỬA LỖI] Trước đây lỗi này chỉ nằm im trong console — học viên không hề
                    // biết tiến độ KHÔNG được lưu, nên tưởng nhầm là "tự nhiên bị mất" khi mở lại
                    // trang sau đó. Báo trực tiếp cho học viên ngay khi lưu thất bại, đồng thời
                    // phục hồi lại trạng thái cũ (không giữ dấu "hoàn thành" giả trên giao diện).
                    Object.assign(kidTopicProgress, beforePatch);
                    if (window.vocabTap && window.vocabTap.toast) {
                        window.vocabTap.toast('⚠️ Lưu tiến độ thất bại (lỗi kết nối/máy chủ). Tiến độ có thể mất khi tải lại trang, hãy thử lại.', 'info');
                    }
                } else {
                    kidProgressMap[key] = payload; // [MỚI] cập nhật luôn cache danh sách chủ đề, khỏi cần tải lại từ Supabase
                    renderProfileAchievements(); // [MỚI] cập nhật ngay điểm chuyên cần, không cần đợi mở hồ sơ
                }
            } catch (err) {
                console.error('Lỗi ngoại lệ khi lưu tiến độ chủ đề:', err.message);
                try { console.error('Chi tiết lỗi ngoại lệ (copy dòng này gửi để debug):', JSON.stringify({ message: err.message, name: err.name, stack: err.stack }, null, 2)); } catch (e2) {}
                Object.assign(kidTopicProgress, beforePatch);
                if (window.vocabTap && window.vocabTap.toast) {
                    window.vocabTap.toast('⚠️ Lưu tiến độ thất bại (lỗi kết nối/máy chủ). Tiến độ có thể mất khi tải lại trang, hãy thử lại.', 'info');
                }
            }
        }

        function kidIsBatch1Done(p) { return !!(p.batch1_flashcard && p.batch1_match && p.batch1_crossword && p.batch1_story && p.batch1_game); }
        function kidIsBatch2Done(p) { return !!(p.batch2_flashcard && p.batch2_match && p.batch2_crossword && p.batch2_story && p.batch2_game); }

        // 'batch1'  = đang học 25 từ đầu (Flashcard chỉ hiện 25 từ này)
        // 'batch2'  = đã xong Đợt 1, Flashcard đã mở hết, đang học tiếp phần còn lại
        // 'free'    = đã xong hết lộ trình (hoặc chủ đề không đủ >25 từ để có Đợt 2) -> luyện tự do
        function kidGetStage(topic, progress) {
            if (!kidIsBatch1Done(progress)) return 'batch1';
            if (topic.words.length > 25 && !kidIsBatch2Done(progress)) return 'batch2';
            return 'free';
        }

        function kidNotifyUnlocked(msg) {
            if (window.vocabTap && window.vocabTap.toast) window.vocabTap.toast(msg, 'success');
        }

        // [MỚI] Sinh nội dung dòng NHẮC TIẾN ĐỘ của 1 chủ đề, dùng chung cho cả dòng chữ tĩnh
        // trên Flashcard lẫn thông báo pop-up (toast) khi chuyển sang tab khác:
        //  - Đợt 1 CHƯA xong (stage 'batch1'): nhắc còn bao nhiêu từ sẽ được mở khóa sau khi
        //    xong đủ 4 phần (Nối từ/Ô chữ/Câu chuyện/Trò chơi) ứng với 25 từ đầu.
        //  - Đợt 1 đã xong nhưng Đợt 2 CHƯA xong (stage 'batch2'): nhắc còn bao nhiêu từ (của
        //    Đợt 2) cần học xong 4 phần còn lại để hoàn thành trọn vẹn chủ đề.
        //  - Đã xong hết (stage 'free'): không cần nhắc gì nữa -> trả về null.
        // Tham số html=true để chèn thẻ <b> (dùng cho innerHTML của dòng chữ tĩnh); html=false
        // trả về chữ thường (dùng cho toast vì toast chỉ gán bằng textContent, không đọc HTML).
        function kidStageHintText(topic, html) {
            const b = (s) => html ? `<b>${s}</b>` : s;
            const stage = kidGetStage(topic, kidTopicProgress);
            if (stage === 'batch1') {
                const visibleCount = Math.min(25, topic.words.length);
                const remain = topic.words.length - visibleCount;
                if (remain <= 0) return null; // chủ đề vốn không đủ hơn 25 từ -> không có gì để khóa
                return `🔒 Còn ${b(remain)} từ vựng nữa sẽ được mở khóa sau khi bạn hoàn thành đủ 5 phần: `
                     + `${b('Flashcard')}, ${b('Nối từ')}, ${b('Ô chữ')}, ${b('Câu chuyện')} và ${b('Trò chơi')} ứng với 25 từ đầu tiên.`;
            }
            if (stage === 'batch2') {
                const remain = topic.words.length - 25;
                if (remain <= 0) return null;
                return `📚 Học ${b(remain)} từ vựng nữa để hoàn thành chủ đề ${b('"' + topic.title + '"')}.`;
            }
            return null;
        }

        // [MỚI] Khung NHẮC TIẾN ĐỘ hiện GIỮA MÀN HÌNH (không tự ẩn) — học viên phải bấm dấu ✕
        // mới đóng được, để chắc chắn học viên đọc và biết cần làm gì để mở khóa/hoàn thành.
        const kidStageHintModal    = document.getElementById('kid-stage-hint-modal');
        const kidStageHintTextEl   = document.getElementById('kid-stage-hint-text');
        const kidStageHintCloseBtn = document.getElementById('kid-stage-hint-close');
        const kidStageHintEmojiEl  = kidStageHintModal ? kidStageHintModal.querySelector('.kid-hint-emoji') : null;

        // [MỚI] Emoji hiển thị trên popup ứng với từng phần (subtab) của 1 chủ đề "Cho bé",
        // để popup trông sinh động và đúng ngữ cảnh hơn thay vì luôn dùng 1 icon 📌 cố định.
        const KID_SUBTAB_HINT_EMOJI = {
            flashcard: '🃏',
            match:     '🔗',
            crossword: '🧩',
            story:     '📖',
            game:      '🎮'
        };

        // [MỚI] Lấy đúng nội dung hướng dẫn (.kid-hint) đã có sẵn trong phần (subtab) tương
        // ứng, để popup nhắc nhở của mỗi phần khác nhau, dựa trên đúng nội dung kid-hint của
        // phần đó thay vì luôn hiện chung 1 dòng chữ.
        function kidSectionHintHtml(subTab) {
            const container = document.getElementById('kid-sub-' + subTab);
            if (!container) return null;
            const hintEl = container.querySelector('.kid-hint');
            return (hintEl && hintEl.innerHTML.trim()) ? hintEl.innerHTML.trim() : null;
        }

        // [MỚI] Ghi nhớ những popup (theo từng chủ đề + từng phần) mà học viên đã bấm ✕ tắt đi
        // trong PHIÊN HIỆN TẠI của trang -> sẽ không tự hiện lại nữa cho tới khi tải lại trang
        // (biến JS thường, không lưu localStorage/DB nên load lại trang là quên hết, đúng như
        // mong muốn: tắt rồi thì thôi, nhưng refresh lại thì hiện lại từ đầu).
        const kidDismissedHintKeys = new Set();
        let kidCurrentHintPopupKey = null; // key của popup đang hiển thị -> dùng để đánh dấu "đã tắt" khi bấm ✕

        function kidShowStageHintPopup(topic, subTab) {
            subTab = subTab || 'flashcard';
            const key = kidTopicKey(topic) + '::' + subTab;
            if (kidDismissedHintKeys.has(key)) return; // học viên đã tắt popup của đúng phần này rồi -> không hiện lại nữa
            const sectionHint  = kidSectionHintHtml(subTab); // hướng dẫn cách chơi riêng của phần đang mở
            const progressHint = kidStageHintText(topic, true); // nhắc còn bao nhiêu từ nữa để mở khóa/hoàn thành
            if (!sectionHint && !progressHint) return; // không có gì để nhắc -> bỏ qua, không hiện popup
            if (!kidStageHintModal || !kidStageHintTextEl) return;

            if (kidStageHintEmojiEl) kidStageHintEmojiEl.textContent = KID_SUBTAB_HINT_EMOJI[subTab] || '📌';

            let html = '';
            if (sectionHint)  html += `<span class="kid-hint-section-text">${sectionHint}</span>`;
            if (progressHint) html += `<span class="kid-hint-progress-text">${progressHint}</span>`;
            kidStageHintTextEl.innerHTML = html;
            kidStageHintModal.style.display = 'flex';
            kidCurrentHintPopupKey = key; // ghi nhớ để khi bấm ✕ biết cần đánh dấu đúng key nào là "đã tắt"
        }

        // [MỚI] Popup ăn mừng GIỮA MÀN HÌNH khi học viên vừa hoàn thành xong 25 từ vựng đầu tiên
        // (Đợt 1) — dùng chung khung popup nhắc nhở, nhưng luôn hiện ra bất kể trước đó học viên
        // đã tắt popup nhắc nhở của phần nào hay chưa, vì đây là một cột mốc mới, đáng thông báo.
        function kidShowBatch1CompletedPopup(topic) {
            const remain = topic.words.length - 25;
            if (remain <= 0) return; // chủ đề vốn không đủ >25 từ -> không có "phần còn lại" để nhắc
            if (!kidStageHintModal || !kidStageHintTextEl) return;
            kidCurrentHintPopupKey = null; // đây là popup ăn mừng, không gắn với 1 phần cụ thể nào -> không tính vào danh sách đã tắt

            if (kidStageHintEmojiEl) kidStageHintEmojiEl.textContent = '🎉';
            kidStageHintTextEl.innerHTML =
                  `<span class="kid-hint-section-text">🎉 Chúc mừng! Bạn đã hoàn thành <b>25 từ vựng</b> đầu tiên của chủ đề `
                + `<b>"${topic.title}"</b>.</span>`
                + `<span class="kid-hint-progress-text">📚 Hãy tiếp tục hoàn thành <b>${remain} từ vựng</b> còn lại để hoàn thành trọn vẹn chủ đề này nhé!</span>`;
            kidStageHintModal.style.display = 'flex';
        }
        function kidCloseStageHintPopup() {
            if (kidStageHintModal) kidStageHintModal.style.display = 'none';
            if (kidCurrentHintPopupKey) {
                kidDismissedHintKeys.add(kidCurrentHintPopupKey); // ghi nhớ "đã tắt" -> không tự hiện lại nữa cho tới khi tải lại trang
                kidCurrentHintPopupKey = null;
            }
        }
        if (kidStageHintCloseBtn) kidStageHintCloseBtn.addEventListener('click', kidCloseStageHintPopup);

        function kidUpdateSubtabIndicators(topic) {
            if (!kidSubtabs) return;
            const stage = kidGetStage(topic, kidTopicProgress);
            ['flashcard', 'match', 'crossword', 'story', 'game'].forEach(phase => {
                const btn = kidSubtabs.querySelector(`[data-sub="${phase}"]`);
                if (!btn) return;
                const done = (stage === 'free') || !!kidTopicProgress[`batch${stage === 'batch1' ? 1 : 2}_${phase}`];
                btn.classList.toggle('phase-completed', done);
            });
        }

        // [MỚI] Hộp thoại chúc mừng khi học viên hoàn thành TOÀN BỘ lộ trình của 1 chủ đề
        // (xong cả 4 phần của cả 2 đợt 25 từ). Đồng thời chủ đề sẽ được tô xanh lá trong danh sách.
        const kidCompleteModal    = document.getElementById('kid-topic-complete-modal');
        const kidCompleteDesc     = document.getElementById('kid-complete-desc');
        const kidCompleteCloseBtn = document.getElementById('kid-complete-close-btn');

        function kidShowTopicCompletedDialog(topic) {
            if (!kidCompleteModal) return;
            if (kidCompleteDesc) {
                kidCompleteDesc.textContent = `Bạn đã hoàn thành tất cả các phần luyện tập của chủ đề "${topic.title}". Flashcard, Nối từ, Ô chữ, Câu chuyện và Trò chơi của chủ đề này đã được mở khóa toàn bộ để bạn luyện tập tự do!`;
            }
            kidCompleteModal.style.display = 'flex';
        }
        if (kidCompleteCloseBtn) {
            kidCompleteCloseBtn.addEventListener('click', () => { kidCompleteModal.style.display = 'none'; });
        }
        if (kidCompleteModal) {
            kidCompleteModal.addEventListener('click', (e) => {
                if (e.target === kidCompleteModal) kidCompleteModal.style.display = 'none';
            });
        }

        function kidNormalize(s) {
            return String(s || '').toLowerCase().replace(/['".,!?;:]/g, '').replace(/\s+/g, ' ').trim();
        }
        function kidEscapeRegex(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
        function kidEscHtml(s) {
            return String(s == null ? '' : s)
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
        }
        // Lấy văn bản thuần (bỏ hết thẻ HTML) của 1 đoạn — dùng làm ngữ cảnh cho AI tra từ.
        function kidPlainTextFromHtml(html) {
            const tmp = document.createElement('div');
            tmp.innerHTML = html || '';
            return (tmp.textContent || '').replace(/\s+/g, ' ').trim();
        }

        // Được gọi mỗi khi học viên hoàn thành 1 trong 4 phần (match/crossword/story/game) của 1 đợt.
        // Tự kiểm tra xem cả đợt đã xong chưa -> nếu xong thì mở khóa + vẽ lại toàn bộ các tab.
        async function kidHandlePhaseCompleted(topic, phaseName, batchNum) {
            const field = `batch${batchNum}_${phaseName}`;
            if (kidTopicProgress[field]) return; // đã ghi nhận rồi, khỏi lưu lại
            const stageBefore = kidGetStage(topic, kidTopicProgress);
            await kidSaveTopicProgress(topic, { [field]: true });
            // [MỚI] Tô xanh lá tab vừa hoàn thành NGAY LẬP TỨC, kể cả khi cả đợt chưa xong hết
            kidUpdateSubtabIndicators(topic);
            const stageAfter = kidGetStage(topic, kidTopicProgress);

            if (stageBefore === stageAfter) return; // đợt hiện tại vẫn chưa xong hết cả 4 phần

            if (stageAfter === 'batch2') {
                kidNotifyUnlocked('🎉 Bạn đã hoàn thành 25 từ đầu tiên! Toàn bộ từ vựng của chủ đề đã được mở khóa.');
                kidShowBatch1CompletedPopup(topic); // [MỚI] popup nhắc nhở giữa màn hình: đã xong 25 từ, hãy học nốt phần còn lại
            } else if (stageAfter === 'free') {
                // [MỚI] ĐIỂM THƯỞNG "LÀM LẠI": nếu chủ đề này đã từng được hoàn thành ít nhất 1
                // lần trước đó (times_completed > 0) rồi bị mất trạng thái hoàn thành (bị bỏ
                // đánh dấu để bắt học lại), thì lần hoàn thành lại này được cộng thêm điểm chăm
                // chỉ thưởng — xem KID_TOPIC_REDO_BONUS_POINTS và renderProfileAchievements().
                // Cột "times_completed" đếm số lần chủ đề được hoàn thành trọn vẹn trong suốt
                // quá trình học (không bị reset khi admin bỏ đánh dấu — xem kidAdminToggleTopicCompletion).
                const timesCompletedBefore = kidTopicProgress.times_completed || 0;
                // [MỚI] Ghi lại mốc thời gian hoàn thành (completed_at) để kidCheckAndExpireCompletions()
                // tính đúng khi nào tự động hết hạn (7 ngày/14 ngày — xem kidGetAutoExpireDays).
                await kidSaveTopicProgress(topic, { times_completed: timesCompletedBefore + 1, completed_at: new Date().toISOString() });
                if (timesCompletedBefore > 0) {
                    kidNotifyUnlocked(`🔥 Bạn đã hoàn thành lại chủ đề "${topic.title}"! +${KID_TOPIC_REDO_BONUS_POINTS} điểm chăm chỉ thưởng.`);
                }
                // [MỚI] Hoàn thành toàn bộ lộ trình -> hiện hộp thoại chúc mừng + chủ đề chuyển xanh lá trong danh sách
                kidShowTopicCompletedDialog(topic);
                renderTopicGrid();
            }
            // Vẽ lại toàn bộ các tab để phản ánh đúng dải từ / trạng thái mở khóa mới
            kidRefreshInitializedTopicSections(topic);
            // [MỚI] Đợt mới bắt đầu (hoặc đã chuyển sang luyện tự do) -> vẽ lại màu tab cho đúng
            // (các cờ của đợt mới đều false nên tab tự động trở về nền trắng, trừ khi đã 'free')
            kidUpdateSubtabIndicators(topic);
        }

        // ---------- Công cụ giáo viên: giữ 5 giây vào 1 THẺ CHỦ ĐỀ trong danh sách để bật/tắt
        // trạng thái "ĐÃ HOÀN THÀNH" của toàn bộ chủ đề đó (cả đợt 1 lẫn đợt 2 cùng lúc).
        // Lệnh chỉ chạy với tài khoản giáo viên đã đăng nhập; dữ liệu vẫn bị giới hạn bởi RLS.
        function kidAttachAdminHoldToggle(el, onTrigger) {
            const KID_ADMIN_HOLD_MS = 5000;
            let holdTimer = null;
            const startHold = () => {
                if (holdTimer) clearTimeout(holdTimer);
                const holdEpoch = lddAdminHoldEpoch;
                holdTimer = setTimeout(() => {
                    holdTimer = null;
                    if (holdEpoch !== lddAdminHoldEpoch || document.hidden || !document.hasFocus()) return;
                    onTrigger();
                }, KID_ADMIN_HOLD_MS);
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

        async function kidAdminToggleTopicCompletion(topic) {
            if (!currentUserId) {
                alert('Vui lòng đăng nhập trước khi dùng chức năng này!');
                return;
            }
            if (!requireTeacherAccess()) return;

            const isCompletedNow = kidIsTopicCompleted(topic);
            // Đánh dấu hoàn thành -> bật hết cờ của cả 2 đợt. Bỏ hoàn thành -> tắt hết, về lại đợt 1.
            const patch = isCompletedNow
                ? kidEmptyProgress()
                : {
                    // [SỬA LỖI] Bổ sung batch1_flashcard/batch2_flashcard: từ khi Flashcard trở
                    // thành 1 điều kiện bắt buộc (xem kidIsBatch1Done/kidIsBatch2Done), nút này
                    // quên bật 2 cờ đó nên "đánh dấu hoàn thành" không còn tác dụng thật sự.
                    batch1_flashcard: true, batch1_match: true, batch1_crossword: true, batch1_story: true, batch1_game: true,
                    batch2_flashcard: true, batch2_match: true, batch2_crossword: true, batch2_story: true, batch2_game: true
                };

            await kidSaveTopicProgress(topic, patch);
            renderTopicGrid();

            // Nếu đúng chủ đề này đang mở sẵn (panel chi tiết) -> vẽ lại luôn các tab bên trong cho khớp
            if (currentTopic && kidTopicKey(currentTopic) === kidTopicKey(topic)) {
                kidTopicProgress = Object.assign(kidEmptyProgress(), patch);
                kidUpdateSubtabIndicators(topic);
                kidRefreshInitializedTopicSections(topic);
            }

            alert(isCompletedNow
                ? `⬜ Đã BỎ đánh dấu hoàn thành chủ đề "${topic.title}".`
                : `✅ Đã đánh dấu HOÀN THÀNH toàn bộ chủ đề "${topic.title}".`);
        }

        // Bỏ dấu tiếng Việt + viết thường để so khớp tìm kiếm không phân biệt dấu/hoa-thường
        // [Dùng chung cho thanh tìm kiếm flashcard bên trong từng chủ đề - xem khối "FLASHCARD" bên dưới]
        function kidNormalizeSearchText(s) {
            return String(s || '').trim().toLowerCase()
                .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
                .replace(/đ/g, 'd');
        }

        // ---------- Danh sách chủ đề ----------
        // [MỚI] async: tải trước tiến độ TẤT CẢ chủ đề để biết chủ đề nào đã hoàn thành (tô xanh lá)
        function renderTopicGrid() {
            const userId = currentUserId;
            if (kidProgressMapLoadedForUser !== userId) kidProgressMap = {};
            function paintCards() {
                const fragment = document.createDocumentFragment();
                KID_TOPICS.forEach(topic => {
                    const completed = !!userId && kidIsTopicCompleted(topic);
                    const card = document.createElement('div');
                    card.className = 'kid-topic-card' + (completed ? ' completed' : '');
                    card.innerHTML = `
                        <span class="kid-icon">${topic.icon}</span>
                        <div class="kid-title">${topic.title}</div>
                        <div class="kid-count">${completed ? '✅ Đã hoàn thành' : topic.words.length + ' từ vựng'}</div>
                    `;
                    card.addEventListener('click', () => openTopic(topic));
                    kidAttachAdminHoldToggle(card, () => kidAdminToggleTopicCompletion(topic));
                    fragment.appendChild(card);
                });
                kidTopicGrid.replaceChildren(fragment);
            }
            // Paint cards before waiting for the network; update completion marks afterwards.
            paintCards();
            if (!userId || kidProgressMapLoadedForUser === userId) return Promise.resolve();
            return kidWithTopicLoading(
                () => kidEnsureProgressMapLoaded(),
                'Đang đồng bộ tiến độ chủ đề…'
            ).then(() => {
                if (currentUserId === userId) paintCards();
            }).catch(err => {
                console.error('Lỗi khi đồng bộ tiến độ chủ đề:', err && err.message ? err.message : err);
            });
        }



        kidFolderCard.addEventListener('click', () => {
            kidTopicOpenSequence += 1;
            currentTopic = null;
            vocabFolderGrid.style.display = 'none';
            kidPanel.style.display = 'block';
            kidTopicPanel.style.display = 'none';
            renderTopicGrid();
        });



        // Bắt sự kiện chạm vào 1 từ tiếng Anh trong câu chuyện (tra nghĩa bằng AI + tự lưu
        // vào "Từ vựng của tôi") — dùng chung logic tra từ với các khu vực khác trong app.
        kidPanel.addEventListener('click', (e) => {
            const wordEl = e.target.closest('.tappable-word');
            if (!wordEl) return;
            if (window.vocabTap && window.vocabTap.handleTap) window.vocabTap.handleTap(wordEl);
        });

        // [SỬA LỖI] Các từ "tappable-word" trong mục "Câu chuyện" (initStory ở dưới) được
        // render bên trong #kid-topic-panel (màn hình chi tiết 1 chủ đề) — KHÔNG nằm bên
        // trong #kid-panel (màn hình danh sách 20 chủ đề). Đây là 2 khung khác nhau (anh em,
        // không lồng nhau) nên listener bên trên KHÔNG bắt được sự kiện bấm vào từ trong câu
        // chuyện. Gắn thêm đúng cơ chế tương tự cho #kid-topic-panel để việc bấm vào từ trong
        // câu chuyện cũng hiện popup tra nghĩa, đọc từ (qua nút loa trong popup) và tự lưu
        // vào "Từ vựng của tôi" như các khu vực khác trong app.
        kidTopicPanel.addEventListener('click', (e) => {
            const wordEl = e.target.closest('.tappable-word');
            if (!wordEl) return;
            if (window.vocabTap && window.vocabTap.handleTap) window.vocabTap.handleTap(wordEl);
        });

        kidBackBtn.addEventListener('click', () => {
            kidTopicOpenSequence += 1;
            currentTopic = null;
            kidPanel.style.display = 'none';
            vocabFolderGrid.style.display = '';
        });

        kidTopicBackBtn.addEventListener('click', () => {
            kidTopicOpenSequence += 1;
            currentTopic = null;
            kidTopicPanel.style.display = 'none';
            kidPanel.style.display = 'block';
            renderTopicGrid();
        });

        // ---------- Mở 1 chủ đề ----------
        async function openTopic(topic) {
            const openSequence = ++kidTopicOpenSequence;
            currentTopic = topic;
            kidInitializedTopicKey = kidTopicKey(topic);
            kidInitializedSections = new Set();
            kidPanel.style.display = 'none';
            kidTopicPanel.style.display = 'block';
            kidTopicTitle.textContent = `${topic.icon} ${topic.title}`;

            // Start with Flashcard; other activities are created only when first selected.
            kidSubtabs.querySelectorAll('.kid-subtab-btn').forEach(b => b.classList.remove('active'));
            kidSubtabs.querySelector('[data-sub="flashcard"]').classList.add('active');
            document.querySelectorAll('.kid-sub-content').forEach(el => el.style.display = 'none');
            document.getElementById('kid-sub-flashcard').style.display = 'block';

            // Keep speech synchronous with the user's tap (Safari/iOS gesture requirement).
            if (topic.words && topic.words[0]) {
                speakEnglishWord(topic.words[0].en);
                kidSkipNextAutoSpeak = true;
            }

            await kidWithTopicLoading(
                () => kidLoadTopicProgress(topic, openSequence),
                'Đang chuẩn bị chủ đề học…'
            );
            if (openSequence !== kidTopicOpenSequence || currentTopic !== topic) return;

            kidEnsureTopicSectionInitialized(topic, 'flashcard');
            kidUpdateSubtabIndicators(topic);
            kidShowStageHintPopup(topic, 'flashcard');
        }



        // ---------- Chuyển tab con ----------
        kidSubtabs.addEventListener('click', (e) => {
            const btn = e.target.closest('.kid-subtab-btn');
            if (!btn) return;
            const phase = btn.dataset.sub;
            kidSubtabs.querySelectorAll('.kid-subtab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            document.querySelectorAll('.kid-sub-content').forEach(el => el.style.display = 'none');
            const target = document.getElementById('kid-sub-' + phase);
            if (target) target.style.display = 'block';
            if (currentTopic) {
                kidEnsureTopicSectionInitialized(currentTopic, phase);
                if (phase === 'story') kidEnsureKnownVocabularyLoaded();
                kidShowStageHintPopup(currentTopic, phase);
            }
        });

        // ---------- Công cụ giáo viên: giữ 5 giây vào tab Nối từ / Ô chữ / Câu chuyện / Trò
        // chơi để bật/tắt trạng thái "hoàn thành" của đúng phần ở đợt hiện tại. Lệnh chỉ
        // chạy với tài khoản giáo viên đã đăng nhập; dữ liệu vẫn bị giới hạn bởi RLS.
        (function setupKidAdminPhaseHoldTrick() {
            const KID_ADMIN_HOLD_MS = 5000;
            let kidAdminHoldTimer = null;

            async function kidAdminTogglePhase(topic, phase) {
                if (!currentUserId) {
                    alert('Vui lòng đăng nhập trước khi dùng chức năng này!');
                    return;
                }
                if (!requireTeacherAccess()) return;

                const stageBefore = kidGetStage(topic, kidTopicProgress);
                const batchNum = stageBefore === 'batch1' ? 1 : 2; // 'batch2' và 'free' đều thao tác trên đợt 2
                const field = `batch${batchNum}_${phase}`;
                const newValue = !kidTopicProgress[field];

                await kidSaveTopicProgress(topic, { [field]: newValue });
                kidUpdateSubtabIndicators(topic);

                const stageAfter = kidGetStage(topic, kidTopicProgress);
                if (stageAfter !== stageBefore) {
                    if (stageAfter === 'batch2') {
                        kidNotifyUnlocked('🎉 Bạn đã hoàn thành 25 từ đầu tiên! Toàn bộ từ vựng của chủ đề đã được mở khóa.');
                    } else if (stageAfter === 'free') {
                        kidShowTopicCompletedDialog(topic);
                    }
                    renderTopicGrid();
                }
                // Vẽ lại toàn bộ tab để phản ánh đúng dải từ / trạng thái mở khóa mới
                kidRefreshInitializedTopicSections(topic);
                kidUpdateSubtabIndicators(topic);

                alert(newValue
                    ? `✅ Đã đánh dấu HOÀN THÀNH phần này (đợt ${batchNum}).`
                    : `⬜ Đã BỎ đánh dấu hoàn thành phần này (đợt ${batchNum}).`);
            }

            kidSubtabs.querySelectorAll('.kid-subtab-btn').forEach(btn => {
                const phase = btn.dataset.sub;

                const startHold = (e) => {
                    e.stopPropagation();
                    if (kidAdminHoldTimer) clearTimeout(kidAdminHoldTimer);
                    const holdEpoch = lddAdminHoldEpoch;
                    kidAdminHoldTimer = setTimeout(() => {
                        kidAdminHoldTimer = null;
                        if (holdEpoch !== lddAdminHoldEpoch || document.hidden || !document.hasFocus()) return;
                        if (!currentTopic) return;
                        kidAdminTogglePhase(currentTopic, phase);
                    }, KID_ADMIN_HOLD_MS);
                };
                const cancelHold = () => {
                    if (kidAdminHoldTimer) { clearTimeout(kidAdminHoldTimer); kidAdminHoldTimer = null; }
                };

                btn.addEventListener('mousedown', startHold);
                btn.addEventListener('mouseup', cancelHold);
                btn.addEventListener('mouseleave', cancelHold);
                // Hỗ trợ thêm cảm ứng (điện thoại/tablet)
                btn.addEventListener('touchstart', startHold, { passive: true });
                btn.addEventListener('touchend', cancelHold);
                btn.addEventListener('touchcancel', cancelHold);
            });
        })();

        // ---------- 1. FLASHCARD ----------
        const kidFlashcard   = document.getElementById('kid-flashcard');
        const kidFlashFront  = document.getElementById('kid-flash-front');
        const kidFlashBack   = document.getElementById('kid-flash-back');
        const kidFlashProg   = document.getElementById('kid-flash-progress');
        const kidFlashPrev   = document.getElementById('kid-flash-prev');
        const kidFlashNext   = document.getElementById('kid-flash-next');
        const kidFlashFlip   = document.getElementById('kid-flash-flip');

        // ----- Phát âm từ vựng bằng loa 🔊 (ưu tiên audio thật Merriam-Webster, lùi về giọng máy) -----
        function speakEnglishWord(text) {
            if (!text) return;
            phoneticsSpeak(text, 0.9);
        }
        // QUAN TRỌNG: hàm này nằm trong khối riêng của tính năng "Flashcard cho bé", nhưng
        // cũng cần được gọi từ khối "tra từ khi chạm" (handleWordTap) ở một khối khác trong
        // file. Gắn thêm vào window để mọi khối khác trong trang đều gọi được, tránh lỗi
        // "speakEnglishWord is not defined".
        window.speakEnglishWord = speakEnglishWord;

        // ----- [MỚI] Âm thanh hiệu ứng ĐÚNG / SAI khi chơi Nối từ -----
        // Tự tạo âm thanh bằng Web Audio API (không cần file mp3 nào cả).
        let kidSfxCtx = null;
        function getKidSfxCtx() {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            if (!kidSfxCtx) kidSfxCtx = new AC();
            if (kidSfxCtx.state === 'suspended') kidSfxCtx.resume();
            return kidSfxCtx;
        }
        function playKidTone(freq, startTime, duration, type, peakGain) {
            const ctx = getKidSfxCtx();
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
        // Chuỗi 3 nốt đi lên vui tai (Đô-Mi-Sol) báo hiệu NỐI ĐÚNG
        function playKidCorrectSound() {
            playKidTone(523.25, 0,    0.16, 'sine', 0.22); // C5
            playKidTone(659.25, 0.12, 0.16, 'sine', 0.22); // E5
            playKidTone(783.99, 0.24, 0.22, 'sine', 0.22); // G5
        }
        // 2 tiếng buzz trầm ngắn báo hiệu NỐI SAI
        function playKidWrongSound() {
            playKidTone(180, 0,    0.18, 'square', 0.16);
            playKidTone(140, 0.15, 0.22, 'square', 0.16);
        }

        // Bấm loa trên mặt trước thẻ flashcard -> phát âm, không lật thẻ
        kidFlashFront.addEventListener('click', (e) => {
            const btn = e.target.closest('.kf-speak-btn');
            if (!btn) return;
            e.stopPropagation();
            speakEnglishWord(btn.dataset.speak);
        });

        // [MỚI] Tráo ngẫu nhiên vị trí các thẻ (thuật toán Fisher-Yates) — không đụng tới
        // mảng gốc topic.words (giữ nguyên để không ảnh hưởng tới Nối từ/Ô chữ/Câu chuyện/
        // Trò chơi vốn dùng chỉ số cố định trong topic.words), chỉ tráo thứ tự HIỂN THỊ
        // trên Flashcard.
        function kidShuffleArray(arr) {
            const shuffled = arr.slice();
            for (let i = shuffled.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
            }
            return shuffled;
        }

        function initFlashcards(topic) {
            flashIndex = 0;
            kidResetFlashSearch();
            const stage = kidGetStage(topic, kidTopicProgress);
            kidCurrentFlashcardStage = stage;
            const visibleCount = (stage === 'batch1') ? Math.min(25, topic.words.length) : topic.words.length;
            // [MỚI] Tráo thứ tự 25 thẻ đầu (đợt 1) và áp dụng luôn khi mở khóa hết từ vựng
            // còn lại, để mỗi lần vào chủ đề thẻ hiện theo thứ tự ngẫu nhiên thay vì cố định.
            flashOrder = kidShuffleArray(topic.words.slice(0, visibleCount));
            // [MỚI] Mỗi lần mở lại (hoặc mở mới) 1 chủ đề, phải đọc lại phát âm từ đầu.
            kidFlashPronouncedSet = new Set();
            kidFlashVisitedSet = new Set();
            kidFlashCompleteNotified = false;
            kidFlashMicBlocked = false;
            kidFlashAutoSkippedSet = new Set(); // [SỬA LỖI] reset danh sách thẻ được bỏ qua mỗi khi mở lại chủ đề
            renderFlashcard();

            const notice = document.getElementById('kid-flash-lock-notice');
            if (notice) {
                const hintMsg = kidStageHintText(topic, true);
                if (hintMsg) {
                    notice.style.display = '';
                    notice.innerHTML = hintMsg;
                } else {
                    notice.style.display = 'none';
                    notice.innerHTML = '';
                }
            }
        }

       function renderFlashcard() {
    const w = flashOrder[flashIndex];
    kidFlashcard.classList.remove('flipped');
    // [MỚI] Dừng phiên nghe micro cũ (nếu có) mỗi khi đổi sang thẻ khác.
    if (window.pronounceGate) window.pronounceGate.stop();
    
    kidFlashFront.innerHTML = `
        <div class="kf-img-wrap">
            <img src="${w.img}" class="kf-img kf-anim-img" alt="${w.en}" ${kidImgErrorAttr(w.en)}>
            <span class="kf-sparkle kf-sparkle-1">✨</span>
            <span class="kf-sparkle kf-sparkle-2">✨</span>
        </div>
        <div class="kf-word-row kf-anim-word">
            <span class="kf-word">${w.en}</span>
            <button type="button" class="kf-speak-btn kf-anim-speak" data-speak="${w.en}" aria-label="Phát âm từ ${w.en}" title="Nghe phát âm">🔊</button>
        </div>
        <div class="kf-ipa kf-anim-ipa">${w.ipa}</div>
    `;
    
    kidFlashBack.innerHTML  = `<div class="kf-vi">${w.vi}</div><div class="kf-ex">"${w.ex}"</div>${w.trVi ? `<div class="kf-ex-vi">${w.trVi}</div>` : ''}`;
    kidFlashProg.textContent = `Thẻ ${flashIndex + 1} / ${flashOrder.length}`;

    // [MỚI] Tự động đọc từ tiếng Anh mỗi khi chuyển sang thẻ khác
    // [SỬA LỖI] Bỏ qua nếu từ này vừa được đọc đồng bộ ngay lúc mở chủ đề (xem openTopic),
    // tránh đọc lặp 2 lần liên tiếp cho đúng 1 từ.
    if (kidSkipNextAutoSpeak) {
        kidSkipNextAutoSpeak = false;
    } else {
        speakEnglishWord(w.en);
    }


    // TẢI TRƯỚC (PRELOAD) ẢNH TIẾP THEO
    const nextIndex = (flashIndex + 1) % flashOrder.length;
    const nextWord = flashOrder[nextIndex];
    if (nextWord && nextWord.img) {
        const imgPreload = new Image();
        imgPreload.src = nextWord.img;
    }

    kidFlashAttemptCount = 0; // [MỚI] mỗi thẻ mới -> tính lại từ đầu số lần thử
    kidUpdatePronounceUI(); // [MỚI] cập nhật nút micro + trạng thái đọc đúng/sai cho thẻ này

    // [MỚI] Ghi nhận đã xem qua thẻ này -> kiểm tra xem đã xem hết toàn bộ thẻ chưa (xem hết
    // là tính hoàn thành Flashcard, không bắt buộc đọc đúng phát âm từng từ).
    kidFlashVisitedSet.add(flashIndex);
    kidHandleFlashcardMaybeComplete();
}

        // ===== [MỚI] CHẤM PHÁT ÂM TỰ ĐỘNG (đọc to từ vựng) trên Flashcard "Cho bé" =====
        const kidFlashMicBtn = document.getElementById('kid-flash-mic-btn');
        const kidFlashPronounceStatus = document.getElementById('kid-flash-pronounce-status');

        function kidUpdatePronounceUI() {
            if (!kidFlashMicBtn || !kidFlashPronounceStatus) return;
            const done = kidFlashPronouncedSet.has(flashIndex);
            kidFlashMicBtn.classList.remove('kf-mic-listening');
            kidFlashMicBtn.classList.toggle('kf-mic-done', done);
            kidFlashMicBtn.disabled = false;
            const label = kidFlashMicBtn.querySelector('.kf-mic-label');
            if (!window.pronounceGate || !window.pronounceGate.supported) {
                if (label) label.textContent = 'Đọc to từ này';
                kidFlashMicBtn.style.display = 'none';
                kidFlashPronounceStatus.textContent = '⚠️ Trình duyệt này chưa hỗ trợ chấm phát âm tự động — hãy dùng Chrome hoặc Edge để luyện đọc.';
                kidFlashPronounceStatus.className = 'kf-pronounce-status kf-pronounce-unsupported';
                return;
            }
            // [MỚI] Đã gặp lỗi không tự khắc phục được (mất mạng/bị từ chối quyền mic/không có
            // mic) trong lượt mở chủ đề này -> ẩn nút micro, bỏ hẳn yêu cầu đọc cho các thẻ còn
            // lại (không chỉ thẻ đang gặp lỗi), tránh học viên cứ bị nhắc lại mãi.
            if (kidFlashMicBlocked) {
                kidFlashMicBtn.style.display = 'none';
                kidFlashPronounceStatus.textContent = 'ℹ️ Không thể chấm phát âm lúc này — đã bỏ qua yêu cầu đọc cho chủ đề này.';
                kidFlashPronounceStatus.className = 'kf-pronounce-status';
                return;
            }
            // [SỬA LỖI] Thẻ NÀY đã bị bỏ qua do đọc sai quá nhiều lần — chỉ ảnh hưởng đúng thẻ
            // này, các thẻ khác vẫn yêu cầu đọc bình thường (khác với kidFlashMicBlocked ở trên).
            if (!done && kidFlashAutoSkippedSet.has(flashIndex)) {
                kidFlashMicBtn.style.display = '';
                if (label) label.textContent = '🎤 Đọc to từ này (có thể bấm "Sau" để qua)';
                kidFlashPronounceStatus.textContent = '👍 Bạn đã thử nhiều lần — có thể bấm "Sau" để qua thẻ này, hoặc thử đọc lại.';
                kidFlashPronounceStatus.className = 'kf-pronounce-status';
                return;
            }
            kidFlashMicBtn.style.display = '';
            if (done) {
                if (label) label.textContent = 'Đã đọc đúng ✓ (đọc lại)';
                kidFlashPronounceStatus.textContent = '✅ Phát âm đúng rồi!';
                kidFlashPronounceStatus.className = 'kf-pronounce-status kf-pronounce-correct';
            } else {
                if (label) label.textContent = '🎤 Đọc to từ này';
                kidFlashPronounceStatus.textContent = 'Bấm micro và đọc to từ tiếng Anh để qua thẻ tiếp theo.';
                kidFlashPronounceStatus.className = 'kf-pronounce-status';
            }
        }

        // [SỬA] Được gọi khi học viên đã XEM QUA HẾT toàn bộ thẻ đang hiển thị (đợt hiện tại) —
        // đọc đúng phát âm hay không không quan trọng, xem hết là tính hoàn thành (nếu bị lỗi
        // mic/không đọc được thì đã tự động bỏ chặn ở kidCanAdvanceFlashcard rồi). Trạng thái
        // này giờ ĐƯỢC LƯU lên Supabase (cột batch1_flashcard/batch2_flashcard trong
        // kid_topic_progress — xem kidEmptyProgress) và là 1 điều kiện bắt buộc để hoàn thành
        // đợt/chủ đề, dùng chung hàm kidHandlePhaseCompleted() như Nối từ/Ô chữ/Câu chuyện/Trò chơi.
        function kidHandleFlashcardMaybeComplete() {
            if (kidFlashCompleteNotified) return;
            if (flashOrder.length === 0 || kidFlashVisitedSet.size < flashOrder.length) return;
            kidFlashCompleteNotified = true;
            if (window.vocabTap && window.vocabTap.toast) {
                window.vocabTap.toast('🎉 Tuyệt vời! Bạn đã xem hết Flashcard đợt này.', 'success');
            }
            if (currentTopic) {
                kidHandlePhaseCompleted(currentTopic, 'flashcard', kidCurrentFlashcardStage === 'batch1' ? 1 : 2);
            }
        }

        if (kidFlashMicBtn) {
            kidFlashMicBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (!window.pronounceGate || !window.pronounceGate.supported) return;
                const w = flashOrder[flashIndex];
                if (!w) return;
                kidFlashMicBtn.classList.add('kf-mic-listening');
                kidFlashMicBtn.disabled = true;
                kidFlashPronounceStatus.textContent = '🔴 Đang nghe... hãy đọc to "' + w.en + '"';
                kidFlashPronounceStatus.className = 'kf-pronounce-status kf-pronounce-listening';
                window.pronounceGate.listen(w.en, {
                    onMatch: () => {
                        kidFlashPronouncedSet.add(flashIndex);
                        kidFlashAttemptCount = 0;
                        if (typeof playKidCorrectSound === 'function') playKidCorrectSound();
                        kidUpdatePronounceUI();
                        kidHandleFlashcardMaybeComplete();
                    },
                    onMismatch: (heard) => {
                        if (typeof playKidWrongSound === 'function') playKidWrongSound();
                        kidFlashAttemptCount++;
                        if (kidFlashAttemptCount >= KF_MAX_ATTEMPTS) {
                            // [SỬA LỖI] Chỉ bỏ qua yêu cầu đọc cho ĐÚNG thẻ này (đọc sai nhiều lần
                            // là do từ khó/học viên chưa đọc được, không phải lỗi kỹ thuật) — KHÔNG
                            // set kidFlashMicBlocked (biến đó dành riêng cho lỗi kỹ thuật thật sự ở
                            // dưới, ảnh hưởng đến TẤT CẢ các thẻ còn lại).
                            kidFlashAutoSkippedSet.add(flashIndex);
                            kidFlashPronounceStatus.textContent = '👍 Bạn đã thử nhiều lần, tạm bỏ qua yêu cầu đọc đúng thẻ này để không bị kẹt — cứ bấm "Sau" để tiếp tục nhé!';
                            kidFlashPronounceStatus.className = 'kf-pronounce-status';
                        } else {
                            kidFlashPronounceStatus.textContent = heard
                                ? '❌ Chưa đúng (nghe được: "' + heard + '"), thử lại nhé!'
                                : '❌ Chưa đúng, thử lại nhé!';
                            kidFlashPronounceStatus.className = 'kf-pronounce-status kf-pronounce-wrong';
                        }
                    },
                    onError: (code) => {
                        let msg = '⚠️ Có lỗi khi nhận dạng giọng nói, hãy bấm micro và thử lại.';
                        if (code === 'no-speech') msg = '🔇 Chưa nghe thấy gì — hãy bấm micro rồi đọc to, rõ hơn nhé!';
                        // [SỬA LỖI] Mất mạng / trình duyệt không hỗ trợ -> học viên không có cách
                        // nào tự khắc phục được, bỏ chặn NGAY (không bắt thử nhiều lần vô ích).
                        else if (code === 'network') { kidFlashMicBlocked = true; }
                        else if (code === 'denied') { kidFlashMicBlocked = true; }
                        else if (code === 'no-mic') { kidFlashMicBlocked = true; }
                        else if (code === 'unsupported') { kidFlashMicBlocked = true; }
                        if (kidFlashMicBlocked) {
                            msg = 'ℹ️ Không thể chấm phát âm lúc này — đã bỏ qua yêu cầu, cứ bấm "Sau" để tiếp tục.';
                            kidFlashPronounceStatus.textContent = msg;
                            kidFlashPronounceStatus.className = 'kf-pronounce-status';
                            return;
                        }
                        kidFlashAttemptCount++;
                        if (kidFlashAttemptCount >= KF_MAX_ATTEMPTS) {
                            // [SỬA LỖI] Tương tự onMismatch ở trên: lỗi "chưa nghe thấy gì"/nhận
                            // dạng lặp lại nhiều lần trên 1 thẻ chỉ nên bỏ qua yêu cầu cho ĐÚNG thẻ
                            // đó, không ảnh hưởng các thẻ còn lại.
                            kidFlashAutoSkippedSet.add(flashIndex);
                            kidFlashPronounceStatus.textContent = '👍 Bạn đã thử nhiều lần, tạm bỏ qua yêu cầu đọc đúng thẻ này để không bị kẹt — cứ bấm "Sau" để tiếp tục nhé!';
                            kidFlashPronounceStatus.className = 'kf-pronounce-status';
                            return;
                        }
                        kidFlashPronounceStatus.textContent = msg;
                        kidFlashPronounceStatus.className = 'kf-pronounce-status kf-pronounce-wrong';
                    },
                    onEnd: () => {
                        kidFlashMicBtn.classList.remove('kf-mic-listening');
                        kidFlashMicBtn.disabled = false;
                    }
                });
            });
        }

        // Có được phép sang thẻ tiếp theo không: đã đọc đúng thẻ hiện tại, HOẶC trình duyệt
        // không hỗ trợ/không có micro/bị từ chối quyền (không thể ép được nữa -> bỏ chặn).
        function kidCanAdvanceFlashcard() {
            if (!window.pronounceGate || !window.pronounceGate.supported) return true;
            if (kidFlashMicBlocked) return true;
            // [SỬA LỖI] Thẻ này đã được bỏ qua riêng (đọc sai quá nhiều lần trên chính thẻ này)
            // -> cho qua thẻ này, nhưng KHÔNG ảnh hưởng đến yêu cầu đọc của các thẻ tiếp theo.
            if (kidFlashAutoSkippedSet.has(flashIndex)) return true;
            return kidFlashPronouncedSet.has(flashIndex);
        }

        kidFlashFlip.addEventListener('click', () => kidFlashcard.classList.toggle('flipped'));
        kidFlashcard.addEventListener('click', () => kidFlashcard.classList.toggle('flipped'));
        kidFlashPrev.addEventListener('click', () => {
            flashIndex = (flashIndex - 1 + flashOrder.length) % flashOrder.length;
            renderFlashcard();
        });
        kidFlashNext.addEventListener('click', () => {
            if (!kidCanAdvanceFlashcard()) {
                kidFlashPronounceStatus.textContent = '🎙️ Hãy đọc đúng từ này trước khi qua thẻ tiếp theo.';
                kidFlashPronounceStatus.className = 'kf-pronounce-status kf-pronounce-wrong';
                if (window.vocabTap && window.vocabTap.toast) window.vocabTap.toast('🎙️ Hãy đọc đúng từ hiện tại trước khi sang thẻ tiếp theo nhé!', 'info');
                return;
            }
            flashIndex = (flashIndex + 1) % flashOrder.length;
            renderFlashcard();
        });

        // ---------- [MỚI] Thanh tìm kiếm flashcard bên trong 1 chủ đề ----------
        // Cho phép gõ (từ tiếng Anh hoặc nghĩa tiếng Việt) để nhảy thẳng tới thẻ mong muốn,
        // thay vì phải bấm "Trước/Sau" thủ công từng thẻ một.
        const kidFlashSearchInput   = document.getElementById('kid-flash-search');
        const kidFlashSearchClear  = document.getElementById('kid-flash-search-clear');
        const kidFlashSearchResults = document.getElementById('kid-flash-search-results');

        function kidCloseFlashSearchResults() {
            if (!kidFlashSearchResults) return;
            kidFlashSearchResults.classList.remove('visible');
            kidFlashSearchResults.innerHTML = '';
        }

        // Xóa trắng ô tìm kiếm + đóng danh sách gợi ý (gọi khi mở chủ đề mới, chọn 1 thẻ, hoặc bấm nút ✕)
        function kidResetFlashSearch() {
            if (kidFlashSearchInput) kidFlashSearchInput.value = '';
            if (kidFlashSearchClear) kidFlashSearchClear.classList.remove('visible');
            kidCloseFlashSearchResults();
        }

        function kidJumpToFlashcard(idx) {
            flashIndex = idx;
            renderFlashcard();
            kidResetFlashSearch();
            if (kidFlashSearchInput) kidFlashSearchInput.blur();
        }

        function kidRenderFlashSearchResults(rawTerm) {
            if (!kidFlashSearchResults) return;
            const term = kidNormalizeSearchText(rawTerm);
            if (!term) { kidCloseFlashSearchResults(); return; }

            const matches = [];
            flashOrder.forEach((w, idx) => {
                if (kidNormalizeSearchText(w.en).includes(term) || kidNormalizeSearchText(w.vi).includes(term)) {
                    matches.push({ w, idx });
                }
            });

            kidFlashSearchResults.innerHTML = '';
            if (matches.length === 0) {
                kidFlashSearchResults.innerHTML = '<div class="kid-flash-search-empty">Không tìm thấy từ vựng nào phù hợp.</div>';
            } else {
                matches.slice(0, 30).forEach(({ w, idx }) => {
                    const item = document.createElement('div');
                    item.className = 'kid-flash-search-item';
                    item.innerHTML = `<span class="kfs-en">${w.en}</span><span class="kfs-vi">${w.vi}</span>`;
                    item.addEventListener('click', () => kidJumpToFlashcard(idx));
                    kidFlashSearchResults.appendChild(item);
                });
            }
            kidFlashSearchResults.classList.add('visible');
        }

        if (kidFlashSearchInput) {
            kidFlashSearchInput.addEventListener('input', () => {
                const val = kidFlashSearchInput.value;
                if (kidFlashSearchClear) kidFlashSearchClear.classList.toggle('visible', !!val);
                kidRenderFlashSearchResults(val);
            });
            kidFlashSearchInput.addEventListener('focus', () => {
                if (kidFlashSearchInput.value) kidRenderFlashSearchResults(kidFlashSearchInput.value);
            });
            // Enter -> nhảy thẳng tới kết quả đầu tiên cho nhanh
            kidFlashSearchInput.addEventListener('keydown', (e) => {
                if (e.key !== 'Enter') return;
                const first = kidFlashSearchResults && kidFlashSearchResults.querySelector('.kid-flash-search-item');
                if (first) first.click();
            });
        }
        if (kidFlashSearchClear) {
            kidFlashSearchClear.addEventListener('click', () => {
                kidResetFlashSearch();
                if (kidFlashSearchInput) kidFlashSearchInput.focus();
            });
        }
        // Bấm ra ngoài ô tìm kiếm -> tự đóng danh sách gợi ý
        document.addEventListener('click', (e) => {
            if (!kidFlashSearchResults || !kidFlashSearchInput) return;
            const wrap = kidFlashSearchInput.closest('.kid-flash-search-wrap');
            if (wrap && !wrap.contains(e.target)) kidCloseFlashSearchResults();
        });

        // ---------- 2. NỐI TỪ ----------
        const kidMatchEn     = document.getElementById('kid-match-en');
        const kidMatchVi     = document.getElementById('kid-match-vi');
        const kidMatchResult = document.getElementById('kid-match-result');
        const kidMatchReset  = document.getElementById('kid-match-reset');

        let matchPairs = [];
        let matchSelectedEn = null;
        let matchSelectedVi = null;
        let matchCorrectCount = 0;
        let kidCurrentMatchStage = 'free';

        function shuffleArr(arr) {
            const a = arr.slice();
            for (let i = a.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [a[i], a[j]] = [a[j], a[i]];
            }
            return a;
        }

        function initMatchGame(topic) {
            const stage = kidGetStage(topic, kidTopicProgress);
            kidCurrentMatchStage = stage;
            let pool;
            if (stage === 'batch1') pool = kidSliceRange(topic.words, KID_BATCH1_RANGES.match);
            else if (stage === 'batch2') pool = kidSliceRange(topic.words, KID_BATCH2_RANGES.match);
            else pool = shuffleArr(topic.words).slice(0, Math.min(8, topic.words.length)); // luyện tự do như cũ

            if (stage !== 'free' && !pool.length) {
                // Chủ đề không đủ từ cho dải này -> coi như xong ngay để không kẹt học viên
                kidMatchEn.innerHTML = '';
                kidMatchVi.innerHTML = '';
                kidMatchResult.textContent = '';
                kidHandlePhaseCompleted(topic, 'match', stage === 'batch1' ? 1 : 2);
                return;
            }

            matchPairs = pool.map((w, i) => ({ id: i, en: w.en, vi: w.vi, img: w.img, done: false }));
            matchSelectedEn = null;
            matchSelectedVi = null;
            matchCorrectCount = 0;
            renderMatchGame();
        }

        function renderMatchGame() {
            kidMatchResult.textContent = '';
            const enShuffled = shuffleArr(matchPairs);
            const viShuffled = shuffleArr(matchPairs);

            kidMatchEn.innerHTML = '';
            enShuffled.forEach(p => {
                const el = document.createElement('div');
                el.className = 'kid-match-item';
                el.dataset.id = p.id;
                el.dataset.side = 'en';
                el.innerHTML = p.img
                    ? `<img class="kmi-img" src="${p.img}" alt="${p.en}" ${kidImgErrorAttr(p.en)}><span>${p.en}</span>`
                    : `<span>${p.en}</span>`;
                kidMatchEn.appendChild(el);
            });

            kidMatchVi.innerHTML = '';
            viShuffled.forEach(p => {
                const el = document.createElement('div');
                el.className = 'kid-match-item';
                el.textContent = p.vi;
                el.dataset.id = p.id;
                el.dataset.side = 'vi';
                kidMatchVi.appendChild(el);
            });
        }

        function handleMatchClick(e) {
            const item = e.target.closest('.kid-match-item');
            if (!item || item.classList.contains('correct')) return;
            const side = item.dataset.side;
            const id = item.dataset.id;

            if (side === 'en') {
                if (matchSelectedEn) matchSelectedEn.classList.remove('selected');
                matchSelectedEn = item;
                item.classList.add('selected');
                // [MỚI] Tự đọc từ tiếng Anh mỗi khi bấm vào
                const tappedPair = matchPairs.find(p => String(p.id) === String(id));
                if (tappedPair) speakEnglishWord(tappedPair.en);
            } else {
                if (matchSelectedVi) matchSelectedVi.classList.remove('selected');
                matchSelectedVi = item;
                item.classList.add('selected');
            }

            if (matchSelectedEn && matchSelectedVi) {
                if (matchSelectedEn.dataset.id === matchSelectedVi.dataset.id) {
                    matchSelectedEn.classList.remove('selected');
                    matchSelectedVi.classList.remove('selected');
                    matchSelectedEn.classList.add('correct');
                    matchSelectedVi.classList.add('correct');
                    matchCorrectCount++;
                    playKidCorrectSound(); // [MỚI] âm thanh báo nối đúng
                    kidMatchResult.textContent = `✅ Đúng! (${matchCorrectCount}/${matchPairs.length})`;
                    if (matchCorrectCount === matchPairs.length) {
                        kidMatchResult.textContent = `🎉 Hoàn thành! Bạn đã nối đúng tất cả ${matchPairs.length} cặp từ.`;
                        if (kidCurrentMatchStage !== 'free') {
                            kidHandlePhaseCompleted(currentTopic, 'match', kidCurrentMatchStage === 'batch1' ? 1 : 2);
                        }
                    }
                } else {
                    matchSelectedEn.classList.add('wrong');
                    matchSelectedVi.classList.add('wrong');
                    playKidWrongSound(); // [MỚI] âm thanh báo nối sai
                    kidMatchResult.textContent = '❌ Chưa đúng, thử lại nhé!';
                    setTimeout(() => {
                        matchSelectedEn.classList.remove('selected', 'wrong');
                        matchSelectedVi.classList.remove('selected', 'wrong');
                    }, 600);
                }
                matchSelectedEn = null;
                matchSelectedVi = null;
            }
        }

        kidMatchEn.addEventListener('click', handleMatchClick);
        kidMatchVi.addEventListener('click', handleMatchClick);
        kidMatchReset.addEventListener('click', () => initMatchGame(currentTopic));

        // ---------- 3. Ô CHỮ (Word Search: tìm từ tiếng Anh ẩn trong bảng chữ cái) ----------
        const kidCrosswordGrid     = document.getElementById('kid-crossword-grid');
        const kidCrosswordClues    = document.getElementById('kid-crossword-clues');
        const kidCrosswordResetBtn = document.getElementById('kid-crossword-reset-btn');
        const kidCrosswordFeedback = document.getElementById('kid-crossword-feedback');

        let kidCurrentCrosswordStage = 'free';

        // Kích thước cố định của bảng: ngang 20 ô (cột) x dọc 9 ô (hàng).
        const WS_ROWS = 9;
        const WS_COLS = 20;
        // 8 hướng có thể đặt từ: ngang/dọc/chéo, mỗi trục đều có 2 chiều (thuận + ngược).
        // Khi kiểm tra lựa chọn của học viên, chuỗi ký tự được so khớp cả xuôi lẫn ngược,
        // nên chỉ cần đặt từ theo 1 chiều bất kỳ của mỗi hướng là đủ để tìm được cả 2 chiều.
        const WS_DIRS = [
            { dr: 0,  dc: 1  }, { dr: 0,  dc: -1 }, // ngang: sang phải / sang trái
            { dr: 1,  dc: 0  }, { dr: -1, dc: 0  }, // dọc: xuống / lên
            { dr: 1,  dc: 1  }, { dr: 1,  dc: -1 }, // chéo xuống: phải / trái
            { dr: -1, dc: 1  }, { dr: -1, dc: -1 }  // chéo lên: phải / trái
        ];

        let wsCurrentData       = null;  // { letters: string[][], placements: [{answer,vi,row,col,dr,dc}] }
        let wsFoundAnswers      = new Set();
        let wsCurrentStorageKey = null;
        let wsCurrentWordsHash  = null;
        // [MỚI] Hỗ trợ 2 cách chọn: KÉO liên tục (giữ + rê tới ô cuối) hoặc CHẠM TỪNG CHỮ
        // (chạm ô đầu tiên rồi chạm ô cuối cùng, không cần giữ/rê). Vì khung bảng giờ có thể
        // cuộn ngang/dọc trên điện thoại, chỉ khi nào xác định chắc chắn là đang KÉO CHỌN CHỮ
        // (di chuyển vượt ngưỡng WS_DRAG_THRESHOLD) mới preventDefault để khoá cuộn trang lại;
        // một cú chạm nhẹ (không di chuyển) sẽ không chặn việc cuộn khung.
        let wsSelecting         = false;
        let wsDragActive        = false; // đã xác nhận đây là thao tác KÉO (đã vượt ngưỡng di chuyển)
        let wsDownPoint         = null;  // { x, y } toạ độ màn hình lúc vừa nhấn/chạm xuống
        let wsDownCell          = null;  // { row, col } ô lúc vừa nhấn/chạm xuống
        let wsPendingStart      = null;  // { row, col } ô đã CHẠM chọn làm điểm bắt đầu, đang chờ chạm ô kết thúc
        const WS_DRAG_THRESHOLD = 10;    // px - di chuyển quá ngưỡng này mới coi là kéo (thay vì chạm)

        // Toạ độ bắt đầu hợp lệ cho 1 từ dài `len` ký tự theo hướng (dr,dc), sao cho
        // toàn bộ từ nằm gọn trong bảng WS_ROWS x WS_COLS.
        function wsValidStarts(len, dr, dc) {
            const rows = [], cols = [];
            if (dr === 0) { for (let r = 0; r < WS_ROWS; r++) rows.push(r); }
            else if (dr > 0) { for (let r = 0; r <= WS_ROWS - len; r++) rows.push(r); }
            else { for (let r = len - 1; r < WS_ROWS; r++) rows.push(r); }
            if (dc === 0) { for (let c = 0; c < WS_COLS; c++) cols.push(c); }
            else if (dc > 0) { for (let c = 0; c <= WS_COLS - len; c++) cols.push(c); }
            else { for (let c = len - 1; c < WS_COLS; c++) cols.push(c); }
            return { rows, cols };
        }

        // Sinh 1 bảng ô chữ mới: đặt lần lượt từng từ (dài nhất trước cho dễ đặt) vào 1 hướng
        // + vị trí ngẫu nhiên hợp lệ (cho phép giao nhau nếu trùng chữ cái, giống ô chữ thật),
        // rồi lấp các ô còn trống bằng chữ cái ngẫu nhiên.
        function kidBuildCrossword(words) {
            const items = words
                .map(w => ({ answer: String(w.en).toUpperCase().replace(/[^A-Z]/g, ''), en: String(w.en), vi: w.vi }))
                .filter(it => it.answer.length > 0 && it.answer.length <= WS_COLS);
            items.sort((a, b) => b.answer.length - a.answer.length);

            const grid = {}; // "r,c" -> chữ cái
            const placements = [];

            function canPlace(word, row, col, dr, dc) {
                for (let i = 0; i < word.length; i++) {
                    const existing = grid[(row + dr * i) + ',' + (col + dc * i)];
                    if (existing !== undefined && existing !== word[i]) return false;
                }
                return true;
            }
            function place(word, row, col, dr, dc) {
                for (let i = 0; i < word.length; i++) {
                    grid[(row + dr * i) + ',' + (col + dc * i)] = word[i];
                }
            }

            items.forEach(item => {
                const word = item.answer;
                const dirsShuffled = shuffleArr(WS_DIRS.slice());
                let placed = null;

                for (let attempt = 0; attempt < 400 && !placed; attempt++) {
                    const dir = dirsShuffled[attempt % dirsShuffled.length];
                    const { rows, cols } = wsValidStarts(word.length, dir.dr, dir.dc);
                    if (!rows.length || !cols.length) continue;
                    const row = rows[Math.floor(Math.random() * rows.length)];
                    const col = cols[Math.floor(Math.random() * cols.length)];
                    if (canPlace(word, row, col, dir.dr, dir.dc)) placed = { row, col, dr: dir.dr, dc: dir.dc };
                }
                if (!placed) {
                    // Hết may mắn với vị trí ngẫu nhiên -> dò tuần tự toàn bộ vị trí/hướng còn lại.
                    search:
                    for (const dir of WS_DIRS) {
                        const { rows, cols } = wsValidStarts(word.length, dir.dr, dir.dc);
                        for (const row of rows) {
                            for (const col of cols) {
                                if (canPlace(word, row, col, dir.dr, dir.dc)) {
                                    placed = { row, col, dr: dir.dr, dc: dir.dc };
                                    break search;
                                }
                            }
                        }
                    }
                }
                if (placed) {
                    place(word, placed.row, placed.col, placed.dr, placed.dc);
                    placements.push(Object.assign({}, item, placed));
                }
                // Nếu bảng quá chật (rất hiếm với 20x9 ô cho ~5-6 từ) thì đành bỏ qua từ đó.
            });

            const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
            const letters = [];
            for (let r = 0; r < WS_ROWS; r++) {
                const rowArr = [];
                for (let c = 0; c < WS_COLS; c++) {
                    const existing = grid[r + ',' + c];
                    rowArr.push(existing !== undefined ? existing : LETTERS[Math.floor(Math.random() * LETTERS.length)]);
                }
                letters.push(rowArr);
            }

            return { letters, placements };
        }

        function kidRenderCrossword(ws) {
            kidCrosswordGrid.style.display = '';
            let html = '';
            for (let r = 0; r < WS_ROWS; r++) {
                for (let c = 0; c < WS_COLS; c++) {
                    html += `<div class="ws-cell" data-row="${r}" data-col="${c}">${kidEscHtml(ws.letters[r][c])}</div>`;
                }
            }
            kidCrosswordGrid.innerHTML = html;

            kidCrosswordClues.innerHTML = ws.placements.map(p =>
                `<li data-answer="${kidEscAttr(p.answer)}" class="${wsFoundAnswers.has(p.answer) ? 'ws-clue-found' : ''}">${kidEscHtml(p.vi)} <span class="ws-clue-en">(${kidEscHtml(p.en)})</span></li>`
            ).join('');

            // Khôi phục nền xanh lá cho các từ đã tìm thấy trước đó (không mất khi refresh trang).
            ws.placements.forEach(p => {
                if (!wsFoundAnswers.has(p.answer)) return;
                for (let i = 0; i < p.answer.length; i++) {
                    const cell = kidCrosswordGrid.querySelector(`.ws-cell[data-row="${p.row + p.dr * i}"][data-col="${p.col + p.dc * i}"]`);
                    if (cell) cell.classList.add('ws-found');
                }
            });
        }

        function wsWordsHash(words) {
            return words.map(w => String(w.en).toUpperCase().replace(/[^A-Z]/g, '')).join('|');
        }
        // Khoá lưu trên localStorage riêng theo tài khoản + chủ đề + đợt học, để bảng ô chữ
        // (và các từ đã tìm được) giữ nguyên khi tải lại trang, thay vì sinh bảng mới mỗi lần.
        function wsStorageKey(topic, stage) {
            const uid = currentUserId || 'anon';
            const tid = (topic && topic.id) ? topic.id : kidTopicKey(topic);
            return `kid_wordsearch_v2_${uid}_${tid}_${stage}`;
        }
        function wsSaveState() {
            if (!wsCurrentData || !wsCurrentStorageKey) return;
            try {
                localStorage.setItem(wsCurrentStorageKey, JSON.stringify({
                    wordsHash: wsCurrentWordsHash,
                    letters: wsCurrentData.letters,
                    placements: wsCurrentData.placements,
                    found: Array.from(wsFoundAnswers)
                }));
            } catch (e) { /* localStorage có thể bị chặn (chế độ ẩn danh...) - bỏ qua */ }
        }

        function wsCellFromPoint(clientX, clientY) {
            const el = document.elementFromPoint(clientX, clientY);
            const cellEl = el && el.closest ? el.closest('.ws-cell') : null;
            if (!cellEl || !kidCrosswordGrid.contains(cellEl)) return null;
            return { row: Number(cellEl.dataset.row), col: Number(cellEl.dataset.col) };
        }

        // Tính chuỗi ô liên tiếp từ điểm bắt đầu tới điểm hiện tại, CHỈ hợp lệ nếu 2 điểm
        // thẳng hàng ngang, thẳng hàng dọc, hoặc thẳng hàng chéo (không chấp nhận đường gấp khúc).
        function wsComputePath(start, end) {
            if (!start || !end) return null;
            const dRow = end.row - start.row, dCol = end.col - start.col;
            if (dRow === 0 && dCol === 0) return [{ row: start.row, col: start.col }];
            const absR = Math.abs(dRow), absC = Math.abs(dCol);
            if (!(dRow === 0 || dCol === 0 || absR === absC)) return null;
            const steps = Math.max(absR, absC);
            const dr = dRow === 0 ? 0 : dRow / absR;
            const dc = dCol === 0 ? 0 : dCol / absC;
            const path = [];
            for (let i = 0; i <= steps; i++) path.push({ row: start.row + dr * i, col: start.col + dc * i });
            return path;
        }

        function wsClearSelectingHighlight() {
            kidCrosswordGrid.querySelectorAll('.ws-selecting').forEach(el => el.classList.remove('ws-selecting'));
        }
        function wsHighlightPath(path) {
            wsClearSelectingHighlight();
            path.forEach(p => {
                const cell = kidCrosswordGrid.querySelector(`.ws-cell[data-row="${p.row}"][data-col="${p.col}"]`);
                if (cell) cell.classList.add('ws-selecting');
            });
        }

        function wsUpdateFeedback() {
            if (!wsCurrentData) return;
            const total = wsCurrentData.placements.length;
            const found = wsFoundAnswers.size;
            kidCrosswordFeedback.className = 'kid-crossword-feedback';
            kidCrosswordFeedback.textContent = total > 0 ? `Đã tìm: ${found}/${total} từ` : '';
        }

        // Học viên kéo/chạm chọn xong 1 chuỗi ô -> tự động so khớp (xuôi hoặc ngược) với các
        // từ khoá chưa tìm thấy. Khớp đúng: tô xanh lá vĩnh viễn + lưu lại. Sai: chớp đỏ rồi bỏ.
        function wsTryMatch(path) {
            if (!wsCurrentData || path.length < 2) return;
            const letters = path.map(p => wsCurrentData.letters[p.row][p.col]).join('');
            const reversed = letters.split('').reverse().join('');
            const match = wsCurrentData.placements.find(p => !wsFoundAnswers.has(p.answer) && (p.answer === letters || p.answer === reversed));

            if (match) {
                wsFoundAnswers.add(match.answer);
                path.forEach(p => {
                    const cell = kidCrosswordGrid.querySelector(`.ws-cell[data-row="${p.row}"][data-col="${p.col}"]`);
                    if (cell) cell.classList.add('ws-found');
                });
                const clueEl = kidCrosswordClues.querySelector(`li[data-answer="${match.answer}"]`);
                if (clueEl) clueEl.classList.add('ws-clue-found');
                playKidCorrectSound();
                wsSaveState();

                if (wsFoundAnswers.size === wsCurrentData.placements.length) {
                    kidCrosswordFeedback.className = 'kid-crossword-feedback is-correct';
                    kidCrosswordFeedback.textContent = '🎉 Chính xác! Bạn đã tìm hết các từ trong ô chữ.';
                    if (kidCurrentCrosswordStage !== 'free') {
                        kidHandlePhaseCompleted(currentTopic, 'crossword', kidCurrentCrosswordStage === 'batch1' ? 1 : 2);
                    }
                } else {
                    wsUpdateFeedback();
                }
            } else {
                path.forEach(p => {
                    const cell = kidCrosswordGrid.querySelector(`.ws-cell[data-row="${p.row}"][data-col="${p.col}"]`);
                    if (cell) cell.classList.add('ws-wrong');
                });
                playKidWrongSound();
                setTimeout(() => {
                    kidCrosswordGrid.querySelectorAll('.ws-wrong').forEach(el => el.classList.remove('ws-wrong'));
                }, 400);
            }
        }

        function initCrossword(topic) {
            const stage = kidGetStage(topic, kidTopicProgress);
            kidCurrentCrosswordStage = stage;
            kidCrosswordFeedback.className = 'kid-crossword-feedback';
            kidCrosswordFeedback.textContent = '';
            // [MỚI] Bảng mới -> huỷ mọi lựa chọn CHẠM đang dang dở của bảng cũ (tránh lệch toạ độ)
            wsSelecting = false;
            wsDragActive = false;
            wsDownCell = null;
            wsPendingStart = null;

            let words;
            if (stage === 'batch1') words = kidSliceRange(topic.words, KID_BATCH1_RANGES.crossword);
            else if (stage === 'batch2') words = kidSliceRange(topic.words, KID_BATCH2_RANGES.crossword);
            else words = shuffleArr(topic.words).slice(0, Math.min(6, topic.words.length)); // luyện tự do

            if (stage !== 'free' && words.length < 2) {
                kidCrosswordGrid.style.display = 'block';
                kidCrosswordGrid.innerHTML = '<p class="kid-hint">Chủ đề này chưa đủ từ vựng cho phần Ô chữ.</p>';
                kidCrosswordClues.innerHTML = '';
                wsCurrentData = null;
                kidHandlePhaseCompleted(topic, 'crossword', stage === 'batch1' ? 1 : 2);
                return;
            }

            // Tải lại đúng bảng ô chữ + các từ đã tìm được của lần chơi trước (nếu có và vẫn
            // dùng cùng bộ từ) để không bị mất tiến độ / đổi bảng khác khi tải lại trang.
            const key = wsStorageKey(topic, stage);
            const hash = wsWordsHash(words);
            let saved = null;
            try {
                const raw = localStorage.getItem(key);
                if (raw) saved = JSON.parse(raw);
            } catch (e) { saved = null; }

            if (saved && saved.wordsHash === hash && Array.isArray(saved.letters) && Array.isArray(saved.placements)) {
                wsCurrentData = { letters: saved.letters, placements: saved.placements };
                wsFoundAnswers = new Set(saved.found || []);
            } else {
                wsCurrentData = kidBuildCrossword(words);
                wsFoundAnswers = new Set();
            }
            wsCurrentStorageKey = key;
            wsCurrentWordsHash = hash;

            kidRenderCrossword(wsCurrentData);
            if (wsCurrentData.placements.length > 0 && wsFoundAnswers.size === wsCurrentData.placements.length) {
                kidCrosswordFeedback.className = 'kid-crossword-feedback is-correct';
                kidCrosswordFeedback.textContent = '🎉 Chính xác! Bạn đã tìm hết các từ trong ô chữ.';
            } else {
                wsUpdateFeedback();
            }
            wsSaveState(); // lưu ngay bảng vừa sinh/khôi phục để không bị đổi bảng khác nếu refresh giữa chừng
        }

        // Kéo (chuột) hoặc chạm (cảm ứng) qua các ô để chọn 1 chuỗi ký tự — dùng Pointer Events
        // để dùng chung 1 bộ xử lý cho cả chuột lẫn cảm ứng. Hỗ trợ 2 kiểu:
        //  1) KÉO: nhấn giữ ở ô đầu, rê tới ô cuối rồi thả tay.
        //  2) CHẠM TỪNG CHỮ: chạm nhẹ (không rê) vào ô đầu tiên -> chạm nhẹ vào ô cuối cùng.
        // Không preventDefault ngay khi vừa chạm xuống, để khung bảng vẫn cuộn được bình thường
        // nếu học viên chỉ đang muốn kéo xem toàn bộ bảng; chỉ khi di chuyển vượt ngưỡng
        // WS_DRAG_THRESHOLD mới coi là "đang kéo chọn chữ" và khoá cuộn lại từ lúc đó.
        kidCrosswordGrid.addEventListener('pointerdown', (e) => {
            const cell = e.target.closest('.ws-cell');
            if (!cell) return;
            wsSelecting = true;
            wsDragActive = false;
            wsDownPoint = { x: e.clientX, y: e.clientY };
            wsDownCell = { row: Number(cell.dataset.row), col: Number(cell.dataset.col) };
        });

        window.addEventListener('pointermove', (e) => {
            if (!wsSelecting) return;
            if (!wsDragActive) {
                const dx = e.clientX - wsDownPoint.x, dy = e.clientY - wsDownPoint.y;
                if (Math.hypot(dx, dy) < WS_DRAG_THRESHOLD) return; // chưa rê đủ xa -> vẫn có thể là đang cuộn khung
                wsDragActive = true; // xác nhận đây là thao tác KÉO CHỌN CHỮ -> khoá cuộn trang từ đây
            }
            e.preventDefault();
            const startCell = wsPendingStart || wsDownCell;
            const cur = wsCellFromPoint(e.clientX, e.clientY);
            if (!cur) return;
            const path = wsComputePath(startCell, cur);
            if (path) wsHighlightPath(path);
        }, { passive: false });

        window.addEventListener('pointerup', (e) => {
            if (!wsSelecting) return;
            wsSelecting = false;
            const cur = wsCellFromPoint(e.clientX, e.clientY);

            if (wsDragActive) {
                // ----- Kết thúc thao tác KÉO -----
                const startCell = wsPendingStart || wsDownCell;
                const endCell = cur || wsDownCell;
                const path = wsComputePath(startCell, endCell) || [startCell];
                wsClearSelectingHighlight();
                wsPendingStart = null;
                wsTryMatch(path);
            } else {
                // ----- Chỉ là 1 cú CHẠM nhẹ (không rê) -----
                const tappedCell = cur || wsDownCell;
                if (!wsPendingStart) {
                    // Chạm đầu tiên: đánh dấu làm điểm bắt đầu, chờ chạm ô kế tiếp
                    wsPendingStart = tappedCell;
                    wsHighlightPath([tappedCell]);
                } else if (tappedCell.row === wsPendingStart.row && tappedCell.col === wsPendingStart.col) {
                    // Chạm lại đúng ô đang chờ -> huỷ điểm bắt đầu vừa chọn
                    wsPendingStart = null;
                    wsClearSelectingHighlight();
                } else {
                    const path = wsComputePath(wsPendingStart, tappedCell);
                    wsClearSelectingHighlight();
                    wsPendingStart = null;
                    if (path) {
                        wsTryMatch(path);
                    } else {
                        // Ô chạm sau không thẳng hàng với điểm bắt đầu -> coi luôn ô này là điểm
                        // bắt đầu MỚI, thay vì bắt học viên phải chạm huỷ trước rồi chọn lại.
                        wsPendingStart = tappedCell;
                        wsHighlightPath([tappedCell]);
                    }
                }
            }
            wsDownCell = null;
            wsDragActive = false;
        });

        window.addEventListener('pointercancel', () => {
            if (!wsSelecting) return;
            wsSelecting = false;
            wsDragActive = false;
            wsDownCell = null;
            // Giữ nguyên wsPendingStart (nếu có từ trước) và vẽ lại đúng nền của riêng nó,
            // vì pointercancel thường xảy ra khi trình duyệt giành quyền cuộn giữa chừng.
            wsClearSelectingHighlight();
            if (wsPendingStart) wsHighlightPath([wsPendingStart]);
        });


        if (kidCrosswordResetBtn) {
            kidCrosswordResetBtn.addEventListener('click', () => {
                if (!currentTopic) return;
                try { if (wsCurrentStorageKey) localStorage.removeItem(wsCurrentStorageKey); } catch (e) { /* bỏ qua */ }
                initCrossword(currentTopic);
            });
        }

        // ---------- 4. CÂU CHUYỆN ----------
        const kidStoryCheckBtn = document.getElementById('kid-story-check-btn');
        const kidStoryFeedback = document.getElementById('kid-story-feedback');
        let kidCurrentStoryStage = 'free';

        // Dựng lại đoạn văn cho HỌC VIÊN: từ khóa của dải (batch) hiện tại (chữ in đậm nằm
        // trong rangeWords) -> ô trống + nghĩa tiếng Việt gợi ý; MỌI chữ còn lại (kể cả các
        // từ in đậm KHÔNG thuộc dải này) đều được bọc "tappable-word" để chạm tra nghĩa bằng
        // AI như bình thường — giống hệt cách "Câu chuyện" bên THCS/THPT đang làm.
        function kidBuildStoryBlankHtml(storyHtml, rangeWords) {
            const wrapFn = (window.vocabTap && window.vocabTap.wrap) ? window.vocabTap.wrap : (s => s);
            const tmp = document.createElement('div');
            tmp.innerHTML = String(storyHtml || '');
            let out = '';
            function walk(node) {
                if (node.nodeType === Node.TEXT_NODE) {
                    out += wrapFn(node.textContent);
                    return;
                }
                if (node.nodeType !== Node.ELEMENT_NODE) return;
                const tag = node.tagName.toLowerCase();
                if (tag === 'b' || tag === 'strong') {
                    const key = node.textContent.trim();
                    const wordMeta = rangeWords.find(w => kidNormalize(w.en) === kidNormalize(key));
                    if (wordMeta) {
                        const widthCh = Math.max(key.length + 2, 3);
                        out += `<span class="kid-story-blank-wrap"><input type="text" class="kid-story-blank-input" data-answer="${kidEscAttr(key)}" style="width:${widthCh}ch" autocomplete="off" autocapitalize="off" spellcheck="false"><span class="kid-story-blank-hint">(${kidEscHtml(wordMeta.vi)})</span></span>`;
                    } else {
                        out += '<b>' + wrapFn(key) + '</b>';
                    }
                } else if (tag === 'br') {
                    out += '<br>';
                } else {
                    Array.from(node.childNodes).forEach(walk);
                }
            }
            Array.from(tmp.childNodes).forEach(walk);
            return out;
        }

        function initStory(topic) {
            const storyTextEl = document.getElementById('kid-story-text');

            const stage = kidGetStage(topic, kidTopicProgress);
            kidCurrentStoryStage = stage;
            let rangeWords = [];
            let storyData;
            if (stage === 'batch1') {
                rangeWords = kidSliceRange(topic.words, KID_BATCH1_RANGES.story);
                storyData = topic.story.batch1;
            } else if (stage === 'batch2') {
                rangeWords = kidSliceRange(topic.words, KID_BATCH2_RANGES.story);
                storyData = topic.story.batch2;
            } else {
                // 'free': đã xong cả 2 đợt -> ghép 2 câu chuyện lại để luyện tự do (chạm để xem nghĩa, không có ô trống)
                const b1 = topic.story.batch1, b2 = topic.story.batch2;
                storyData = {
                    title: `${b1.title} & ${b2.title}`,
                    text: `${b1.text}<br><br>${b2.text}`,
                    used: [...(b1.used || []), ...(b2.used || [])]
                };
            }

            document.getElementById('kid-story-title').textContent = storyData.title;
            // data-vocab-context/data-vocab-source giúp AI tra từ hiểu đúng ngữ cảnh cả đoạn
            // văn (thay vì chỉ mỗi từ đơn lẻ) — dùng chung cơ chế với các khu vực khác trong app.
            storyTextEl.dataset.vocabContext = kidPlainTextFromHtml(storyData.text);
            storyTextEl.dataset.vocabSource = `Chủ đề "${topic.title}" — câu chuyện: ${storyData.title}`;
            storyTextEl.innerHTML = kidBuildStoryBlankHtml(storyData.text, rangeWords);
            if (window.vocabTap && window.vocabTap.markKnown) window.vocabTap.markKnown();
            kidStoryFeedback.className = 'kid-story-feedback';
            kidStoryFeedback.textContent = '';
            if (kidStoryCheckBtn) kidStoryCheckBtn.style.display = rangeWords.length ? '' : 'none';

            if (stage !== 'free' && rangeWords.length === 0 && topic.words.length) {
                // Chủ đề không đủ từ cho dải này -> coi như xong ngay để không kẹt học viên
                kidHandlePhaseCompleted(topic, 'story', stage === 'batch1' ? 1 : 2);
            }

            // Hiển thị ảnh minh họa cho các từ vựng xuất hiện trong câu chuyện
            const gallery = document.getElementById('kid-story-gallery');
            gallery.innerHTML = '';
            const usedList = Array.isArray(storyData.used) ? storyData.used : [];
            usedList.forEach(term => {
                const word = topic.words.find(w => w.en.toLowerCase() === term.toLowerCase());
                if (!word) return;
                const item = document.createElement('div');
                item.className = 'kid-story-gallery-item';
                item.innerHTML = word.img
                    ? `<div class="ksg-img-wrap"><img src="${word.img}" alt="${word.en}" ${kidImgErrorAttr(word.en)}></div><div class="ksg-label">${word.en}</div>`
                    : `<div class="ksg-img-wrap"><span class="ksg-placeholder">🖼️</span></div><div class="ksg-label">${word.en}</div>`;
                gallery.appendChild(item);
            });
        }

        if (kidStoryCheckBtn) {
            kidStoryCheckBtn.addEventListener('click', () => {
                const inputs = Array.from(document.querySelectorAll('#kid-story-text .kid-story-blank-input'));
                if (!inputs.length) return;
                let allCorrect = true;
                inputs.forEach(inp => {
                    if (inp.disabled) return; // đã đúng từ trước
                    const ok = kidNormalize(inp.value) === kidNormalize(inp.dataset.answer);
                    inp.classList.toggle('is-correct', ok);
                    inp.classList.toggle('is-wrong', !ok);
                    if (ok) inp.disabled = true;
                    else allCorrect = false;
                });
                if (allCorrect) {
                    playKidCorrectSound();
                    kidStoryFeedback.className = 'kid-story-feedback is-correct';
                    kidStoryFeedback.textContent = '🎉 Chính xác! Bạn đã điền đúng hết từ khóa.';
                    if (kidCurrentStoryStage !== 'free') {
                        kidHandlePhaseCompleted(currentTopic, 'story', kidCurrentStoryStage === 'batch1' ? 1 : 2);
                    }
                } else {
                    playKidWrongSound();
                    kidStoryFeedback.className = 'kid-story-feedback is-wrong';
                    kidStoryFeedback.textContent = '❌ Còn từ khóa chưa đúng (đang tô đỏ), thử lại nhé!';
                }
            });
        }

        // ---------- 4. TRÒ CHƠI HỨNG TỪ ----------
        const kidGameStartBtn    = document.getElementById('kid-game-start');
        const kidGamePauseBtn    = document.getElementById('kid-game-pause');
        const kidGameRestartBtn  = document.getElementById('kid-game-restart');
        const kidGameArea        = document.getElementById('kid-game-area');
        const kidGameStatus      = document.getElementById('kid-game-status');
        const kidGameSpeedInput  = document.getElementById('kid-game-speed');
        const kidGameOverlay     = document.getElementById('kid-game-overlay');
        const kidGameRedline     = document.getElementById('kid-game-redline');
        const kidGameResultPanel = document.getElementById('kid-game-result-panel');
        const kidGameKeyword     = document.getElementById('kid-game-keyword');

        let gameFullWords    = [];   // nguồn từ vựng cho lượt chơi hiện tại (toàn bộ chủ đề, hoặc dải batch hiện tại)
        let gameWordsPool    = [];   // các từ khóa (rút ra không lặp) dùng cho các lượt chơi
        let gameTotalTurns   = 20;   // tổng số lượt của phiên chơi hiện tại
        let gameNormalTurns  = 10;   // số lượt đầu là chế độ Thường (các lượt còn lại là Tử Thần)
        let kidCurrentGameStage = 'free';
        let currentTurn      = 0;
        let isDeathMode      = false;
        let gameRunId        = 0;    // đổi mỗi lần init/bắt đầu để hủy hẹn giờ của lượt chơi cũ còn sót lại
        let gameLoopInterval = null;
        let turnTimer        = null; // hẹn giờ (có thể tạm dừng) nghỉ giữa 2 lượt, hoặc mở màn Tử Thần 8s
        // idle: chưa chạy (mới mở chủ đề / vừa bấm "Chơi lại", đang chờ bấm "Bắt đầu chơi")
        // running: đang chơi | paused: đang tạm dừng | finished: đã xong 20 lượt
        let gameStatus       = 'idle';
        let turnHistory      = []; // { turn, mode: 'normal'|'death', word, correct } — dùng để lập bảng tổng kết

        function kidShuffle(arr) { return [...arr].sort(() => 0.5 - Math.random()); }

        // ----- Hẹn giờ có thể TẠM DỪNG / TIẾP TỤC (giữ nguyên thời gian còn lại) -----
        function createPausableTimeout(callback, delay) {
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

        function clearGameTimers() {
            if (gameLoopInterval) { clearInterval(gameLoopInterval); gameLoopInterval = null; }
            if (turnTimer)        { turnTimer.cancel(); turnTimer = null; }
        }

        // Chỉ dọn các ô đang rơi / hiệu ứng Tử Thần — KHÔNG đụng tới vạch đỏ hay lớp overlay
        // (giữ nguyên 2 phần tử này trong DOM để tránh mất tham chiếu khi chơi lại nhiều lần).
        function resetGameVisuals() {
            document.querySelectorAll('.kid-game-block, .hell-eyes-decor').forEach(el => el.remove());
            kidGameArea.classList.remove('death-mode', 'game-paused');
            kidGameOverlay.style.display = 'none';
            kidGameOverlay.innerHTML = '';
            if (kidGameResultPanel) { kidGameResultPanel.style.display = 'none'; kidGameResultPanel.innerHTML = ''; }
            if (kidGameKeyword) {
                kidGameKeyword.textContent = '';
                kidGameKeyword.classList.remove('kid-game-keyword-hidden');
            }
            kidGameSpeedInput.disabled = false;
            if ('speechSynthesis' in window) window.speechSynthesis.cancel();
        }

        // Đưa trò chơi về trạng thái "sẵn sàng" (0/20, chế độ Thường) — dùng chung cho lúc mở
        // chủ đề, bấm "Chơi lại" (không tự chạy) và bấm "Bắt đầu chơi" (có tự chạy).
        function resetGameState(autoStart) {
            gameRunId++; // hủy mọi hẹn giờ / vòng lặp của phiên chơi trước đó
            clearGameTimers();
            resetGameVisuals();

            if (kidCurrentGameStage === 'free') {
                gameTotalTurns = 20;
                gameNormalTurns = 10;
                gameWordsPool = kidShuffle(gameFullWords).slice(0, Math.min(20, gameFullWords.length));
            } else {
                gameTotalTurns = gameFullWords.length;
                gameNormalTurns = Math.min(5, gameFullWords.length);
                gameWordsPool = kidShuffle(gameFullWords); // dùng hết toàn bộ dải từ được giao, chỉ xáo thứ tự
            }

            currentTurn = 0;
            isDeathMode = false;
            turnHistory = [];
            gameStatus = 'idle';
            kidGameStatus.textContent = `Lượt: 0/${gameTotalTurns} | Chế độ: Thường`;
            if (kidGamePauseBtn) {
                kidGamePauseBtn.disabled = true;
                kidGamePauseBtn.textContent = '⏸ Dừng lại';
                kidGamePauseBtn.classList.remove('is-paused');
            }
            if (autoStart) {
                gameStatus = 'running';
                if (kidGameStartBtn) kidGameStartBtn.disabled = true;
                if (kidGamePauseBtn) kidGamePauseBtn.disabled = false;
                playTurn(gameRunId);
            } else {
                if (kidGameStartBtn) kidGameStartBtn.disabled = false;
            }
        }

        function initGame(topic) {
            const stage = kidGetStage(topic, kidTopicProgress);
            kidCurrentGameStage = stage;
            if (stage === 'batch1') gameFullWords = kidSliceRange(topic.words, KID_BATCH1_RANGES.game);
            else if (stage === 'batch2') gameFullWords = kidSliceRange(topic.words, KID_BATCH2_RANGES.game);
            else gameFullWords = topic.words;

            if (stage !== 'free' && gameFullWords.length < 2) {
                // Chủ đề không đủ từ cho dải này -> coi như xong ngay để không kẹt học viên
                kidHandlePhaseCompleted(topic, 'game', stage === 'batch1' ? 1 : 2);
                return;
            }
            resetGameState(false); // mở chủ đề -> chỉ chuẩn bị, chưa tự chạy
        }

        // Nút "Bắt đầu chơi": xáo bài mới và chạy luôn từ lượt 1.
        function startGame() {
            resetGameState(true);
        }

        // Nút "Chơi lại": CHỈ đưa về trạng thái ban đầu (0/20, chế độ Thường), KHÔNG tự
        // chạy — người chơi phải bấm "Bắt đầu chơi" thì ván mới mới thật sự bắt đầu.
        function restartGame() {
            resetGameState(false);
        }

        if (kidGameStartBtn) kidGameStartBtn.addEventListener('click', startGame);
        if (kidGameRestartBtn) kidGameRestartBtn.addEventListener('click', restartGame);

        // ----- Tạm dừng / Tiếp tục (nút bấm thủ công + tự động khi rời trò chơi) -----
        function pauseGame() {
            if (gameStatus !== 'running') return; // chỉ tạm dừng khi đang thực sự chơi
            gameStatus = 'paused';
            document.querySelectorAll('.kid-game-block').forEach(b => { b.style.animationPlayState = 'paused'; });
            if (turnTimer) turnTimer.pause();
            if ('speechSynthesis' in window) {
                try { window.speechSynthesis.pause(); } catch (e) { /* một số trình duyệt không hỗ trợ */ }
            }
            kidGameArea.classList.add('game-paused');
            if (kidGamePauseBtn) {
                kidGamePauseBtn.disabled = false;
                kidGamePauseBtn.textContent = '▶ Tiếp tục';
                kidGamePauseBtn.classList.add('is-paused');
            }
        }

        function resumeGame() {
            if (gameStatus !== 'paused') return;
            gameStatus = 'running';
            document.querySelectorAll('.kid-game-block').forEach(b => { b.style.animationPlayState = 'running'; });
            if (turnTimer) turnTimer.resume();
            if ('speechSynthesis' in window) {
                try { window.speechSynthesis.resume(); } catch (e) { /* một số trình duyệt không hỗ trợ */ }
            }
            kidGameArea.classList.remove('game-paused');
            if (kidGamePauseBtn) {
                kidGamePauseBtn.textContent = '⏸ Dừng lại';
                kidGamePauseBtn.classList.remove('is-paused');
            }
        }

        if (kidGamePauseBtn) {
            kidGamePauseBtn.addEventListener('click', () => {
                if (gameStatus === 'running') pauseGame();
                else if (gameStatus === 'paused') resumeGame();
            });
        }

        function playTurn(runId) {
            if (runId !== gameRunId) return; // phiên chơi cũ đã bị hủy, bỏ qua

            if (currentTurn >= gameTotalTurns) {
                finishGame(runId);
                return;
            }

            currentTurn++;
            const enteringDeathMode = (currentTurn === gameNormalTurns + 1);
            isDeathMode = currentTurn > gameNormalTurns;
            kidGameStatus.textContent = `Lượt: ${currentTurn}/${gameTotalTurns} | Chế độ: ${isDeathMode ? 'TỬ THẦN 💀' : 'Thường'}`;
            kidGameArea.classList.toggle('death-mode', isDeathMode);
            kidGameSpeedInput.disabled = isDeathMode; // Tử Thần luôn dùng vận tốc mặc định cố định

            if (enteringDeathMode) {
                kidGameArea.insertAdjacentHTML('beforeend', '<div class="hell-eyes-decor"><span class="hell-eye"><span class="hell-pupil"></span></span><span class="hell-eye"><span class="hell-pupil"></span></span></div>');
                kidGameOverlay.innerHTML = "🔥 MODE TỬ THẦN BẮT ĐẦU 🔥<br><span style='font-size:18px; color:#fff;'>Nghe kỹ và bấm thật nhanh!<br><small>Chạm để bắt đầu ngay</small></span>";
                kidGameOverlay.style.display = "flex";
                playKidVillainLaugh();

                // Chờ 4 giây (trước là 8), chạm vào màn hình thông báo để vào ngay.
                const beginDeathTurn = () => {
                    if (runId !== gameRunId) return;
                    kidGameOverlay.onclick = null;
                    kidGameOverlay.style.display = "none";
                    spawnFallingWords(runId);
                };
                turnTimer = createPausableTimeout(beginDeathTurn, 4000);
                kidGameOverlay.onclick = () => {
                    if (runId !== gameRunId || gameStatus !== 'running') return;
                    turnTimer.cancel();
                    beginDeathTurn();
                };
            } else {
                spawnFallingWords(runId);
            }
        }

        function spawnFallingWords(runId) {
            document.querySelectorAll('.kid-game-block').forEach(b => b.remove());

            const correctWord = gameWordsPool[currentTurn - 1];
            // 2 lựa chọn gây nhiễu, khác với từ khóa
            const distractPool = gameFullWords.filter(w => w !== correctWord);
            const wrongWords = kidShuffle(distractPool).slice(0, 2);
            const options = kidShuffle([correctWord, ...wrongWords]);

            // Đọc từ khóa bằng giọng đọc — áp dụng cho cả 2 chế độ (Thường + Tử Thần)
            speakEnglishWord(correctWord.en);

            // Ô hiển thị từ khóa: chỉ hiện với 10 lượt chế độ Thường; 10 lượt Tử Thần thì ẩn đi
            // (bắt buộc phải nghe giọng đọc và tự đoán, không được nhìn chữ có sẵn).
            if (kidGameKeyword) {
                if (isDeathMode) {
                    kidGameKeyword.textContent = '🔒 Bí mật — chỉ nghe và đoán!';
                    kidGameKeyword.classList.add('kid-game-keyword-hidden');
                } else {
                    kidGameKeyword.textContent = `🎯 Từ khóa: ${correctWord.en}`;
                    kidGameKeyword.classList.remove('kid-game-keyword-hidden');
                }
            }

            let baseSpeed = parseFloat(kidGameSpeedInput.value);
            if (isNaN(baseSpeed) || baseSpeed < 3) baseSpeed = 6;

            function recordTurnResult(isCorrect) {
                turnHistory.push({
                    turn: currentTurn,
                    mode: isDeathMode ? 'death' : 'normal',
                    word: correctWord.en,
                    correct: isCorrect
                });
            }

            const blocks = [];
            options.forEach((opt, index) => {
                const block = document.createElement('div');
                block.className = 'kid-game-block';
                // Cả 2 chế độ đều hiện tiếng Anh trên ô rơi (Tử Thần chỉ khác ở nền tối + nhịp gấp hơn).
                block.textContent = opt.en;
                block.style.left = `${15 + index * 30}%`;

                // Vận tốc rơi RIÊNG cho từng ô (3 ô rơi nhanh chậm khác nhau)
                const fallSeconds = isDeathMode
                    ? 4                                                               // Tử Thần: cố định 4 giây (đã giảm từ mức 4-6s trước đây)
                    : Math.min(12, Math.max(3, baseSpeed + (Math.random() * 2 - 1))); // Thường: dao động quanh mức người chơi chọn
                // Dùng animation CSS (thay vì transition + đổi top bằng setTimeout) để
                // ô luôn chắc chắn rơi ngay khi vừa được thêm vào, không phụ thuộc thời điểm reflow.
                block.style.animationDuration = fallSeconds.toFixed(2) + 's';

                kidGameArea.appendChild(block);
                blocks.push({ el: block, opt });

                block.addEventListener('click', () => {
                    if (runId !== gameRunId || gameStatus === 'paused' || block.style.pointerEvents === 'none') return;
                    freezeBlocks();

                    const isCorrect = (opt === correctWord);
                    if (isCorrect) {
                        block.style.backgroundColor = '#2fb56d';
                        block.style.color = '#fff';
                        playKidCorrectSound(); // "good job"
                    } else {
                        block.style.backgroundColor = '#ff5d5d';
                        block.style.color = '#fff';
                        playKidWrongSound(); // "you lose"
                        if (isDeathMode) playKidVillainLaugh(); // thêm tiếng cười phản diện trầm
                    }
                    if (!isCorrect) revealAnswer();
                    recordTurnResult(isCorrect);
                    endTurn(runId, isCorrect);
                });
            });

            // Theo dõi xem có ô nào (chưa ai bấm) vượt qua vạch đỏ chưa
            gameLoopInterval = setInterval(() => {
                if (runId !== gameRunId) { clearInterval(gameLoopInterval); return; }
                if (gameStatus === 'paused') return; // đang tạm dừng -> các ô không di chuyển, khỏi cần kiểm tra

                const lineRect = kidGameRedline.getBoundingClientRect();
                const passed = blocks.some(b => b.el.style.pointerEvents !== 'none' && b.el.getBoundingClientRect().bottom >= lineRect.top);

                if (passed) {
                    freezeBlocks();
                    playKidWrongSound(); // hết giờ = tính như chọn sai
                    if (isDeathMode) playKidVillainLaugh();
                    revealAnswer();
                    recordTurnResult(false);
                    endTurn(runId, false);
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
                clearInterval(gameLoopInterval);
                blocks.forEach(b => {
                    const frozenTop = getComputedStyle(b.el).top; // vị trí rơi hiện tại (đọc trước khi tắt animation)
                    b.el.style.animation = 'none'; // dừng animation rơi ngay lập tức
                    b.el.style.top = frozenTop;     // giữ nguyên tại chỗ, không nhảy về vị trí đầu
                    b.el.style.pointerEvents = 'none';
                });
            }
        }

        function endTurn(runId, wasCorrect) {
            turnTimer = createPausableTimeout(() => {
                if (runId !== gameRunId) return;
                playTurn(runId);
            }, wasCorrect ? 1100 : 1800); // đúng thì qua nhanh, sai thì đủ thời gian xem đáp án
        }

        // Kết thúc 20 lượt chơi -> hiện bảng tổng kết điểm
        function finishGame(runId) {
            if (runId !== gameRunId) return;
            gameStatus = 'finished';
            clearGameTimers();
            kidGameArea.classList.remove('game-paused', 'death-mode');
            document.querySelectorAll('.hell-eyes-decor').forEach(el => el.remove());
            if (kidGameStartBtn) kidGameStartBtn.disabled = false;
            if (kidGamePauseBtn) {
                kidGamePauseBtn.disabled = true;
                kidGamePauseBtn.textContent = '⏸ Dừng lại';
                kidGamePauseBtn.classList.remove('is-paused');
            }
            kidGameSpeedInput.disabled = false;
            renderResultPanel();
            if (kidCurrentGameStage !== 'free') {
                kidHandlePhaseCompleted(currentTopic, 'game', kidCurrentGameStage === 'batch1' ? 1 : 2);
            }
        }

        // Dựng bảng tổng kết: mỗi lượt 1 dòng. Từ khóa tiếng Anh chỉ hiện với các lượt
        // chế độ Thường (1-10); các lượt Tử Thần (11-20) giữ bí mật, chỉ hiện Đúng/Sai.
        function renderResultPanel() {
            if (!kidGameResultPanel) return;
            const correctCount = turnHistory.filter(h => h.correct).length;

            const rows = turnHistory.map(h => {
                const modeLabel = h.mode === 'death' ? 'Tử Thần 💀' : 'Thường';
                const keywordCell = h.mode === 'death' ? '🔒 Ẩn' : kidEscAttr(h.word);
                const resultCell = h.correct ? '✅ Đúng' : '❌ Sai';
                const rowClass = h.correct ? 'kid-result-row-correct' : 'kid-result-row-wrong';
                return `<tr class="${rowClass}"><td>${h.turn}</td><td>${modeLabel}</td><td>${keywordCell}</td><td>${resultCell}</td></tr>`;
            }).join('');

            kidGameResultPanel.innerHTML = `
                <h3 class="kid-result-title">🎉 Hoàn thành 20 lượt chơi!</h3>
                <div class="kid-result-score">Tổng điểm: ${correctCount}/20 câu đúng</div>
                <table class="kid-result-table">
                    <thead><tr><th>Lượt</th><th>Chế độ</th><th>Từ khóa</th><th>Kết quả</th></tr></thead>
                    <tbody>${rows}</tbody>
                </table>
                <button type="button" id="kid-result-close-btn" class="kid-btn kid-btn-primary kid-result-close-btn">Đóng bảng kết quả</button>
            `;
            kidGameResultPanel.style.display = 'flex';

            const closeBtn = document.getElementById('kid-result-close-btn');
            if (closeBtn) {
                closeBtn.addEventListener('click', () => { kidGameResultPanel.style.display = 'none'; });
            }
        }

        // Tiếng cười phản diện trầm — phát khi vừa vào Mode Tử Thần và khi bấm sai trong Mode Tử Thần
        function playKidVillainLaugh() {
            const notes = [146.83, 130.81, 116.54, 98.00, 87.31]; // các nốt giáng dần, âm vực trầm
            notes.forEach((freq, i) => playKidTone(freq, i * 0.16, 0.24, 'sawtooth', 0.16));
        }

        // ----- Tự động tạm dừng khi rời khỏi trò chơi (đổi tab chính, đổi tab con
        // trong "Cho bé", quay lại danh sách chủ đề, ẩn/chuyển tab trình duyệt...) -----
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) pauseGame();
        });
        window.addEventListener('blur', pauseGame);

        mainTabBtns.forEach(btn => btn.addEventListener('click', pauseGame));
        if (kidBackBtn) kidBackBtn.addEventListener('click', pauseGame);
        if (kidTopicBackBtn) kidTopicBackBtn.addEventListener('click', pauseGame);
        kidSubtabs.addEventListener('click', (e) => {
            const btn = e.target.closest('.kid-subtab-btn');
            if (btn && btn.dataset.sub !== 'game') pauseGame();
        });

        // [MỚI] Xuất API dùng chung để khu vực "Hồ sơ / Thành tựu" đọc đúng số chủ đề từ
        // vựng đã hoàn thành, mà không cần viết lại logic tính "hoàn thành" ở nơi khác
        // (giống cách window.vocabTap đã làm ở phần Tin ngắn/Từ vựng cá nhân).
        window.kidTopicsAPI = {
            getTopics: () => (typeof KID_TOPICS !== 'undefined' ? KID_TOPICS : []),
            isTopicCompleted: kidIsTopicCompleted,
            ensureProgressMapLoaded: kidEnsureProgressMapLoaded,
            getTotalRedoCount: kidGetTotalRedoCount, // [MỚI] dùng cho điểm thưởng "làm lại" trong Thành tựu
            REDO_BONUS_POINTS: KID_TOPIC_REDO_BONUS_POINTS // [MỚI] renderProfileAchievements() ở phạm vi global không đọc được hằng số khai báo trong IIFE này, nên phải xuất ra qua đây
        };

    })();
    // ===== KẾT THÚC: "CHO BÉ" — 50 CHỦ ĐỀ =====

    // ===================================================================
