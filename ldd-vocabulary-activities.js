// Loaded with topics-data and grade6-data after sign-in. The shell retains
// ownership of the client, account state, permission checks and speech helpers.
window.LDDCreateVocabularyActivities = function ({
    SUPABASE_URL, SUPABASE_ANON_KEY, sb, appState, mainTabBtns,
    phoneticsSpeak, phoneticsStop, requireTeacherAccess, renderProfileAchievements
}) {
    // ===================================================================
    // ===== BẮT ĐẦU: "CHO BÉ" — 50 CHỦ ĐỀ (flashcard / nối từ / câu chuyện) =====
    // ===================================================================
    let lddKidVocabularyTopicsInitialized = false;
    function initializeKidVocabularyTopics() {
        if (lddKidVocabularyTopicsInitialized) return true;
        const kidFolderCard   = document.getElementById('kid-folder-card');
        if (!kidFolderCard || typeof KID_TOPICS === 'undefined') return false;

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
            const userKey = appState.currentUserId || '__anonymous__';
            const markKnown = () => {
                if ((appState.currentUserId || '__anonymous__') === userKey && window.vocabTap && window.vocabTap.markKnown) {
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
                    if ((appState.currentUserId || '__anonymous__') !== userKey) return;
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

            if (!appState.currentUserId) return;
            try {
                const payload = Object.assign(
                    { user_id: appState.currentUserId, topic_key: key, updated_at: new Date().toISOString() },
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
            const userId = appState.currentUserId;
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
                    if (appState.currentUserId !== userId) return;
                    const nextMap = {};
                    (data || []).forEach(row => { nextMap[row.topic_key] = row; });
                    kidProgressMap = nextMap;
                } catch (err) {
                    if (appState.currentUserId !== userId) return;
                    console.error('Lỗi khi tải tiến độ tất cả chủ đề (Cho bé):', err.message);
                    kidProgressMap = {};
                }
                if (appState.currentUserId !== userId) return;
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
            const userId = appState.currentUserId;
            const cacheKey = userId + '::' + key;
            if (!userId) {
                kidTopicProgress = kidEmptyProgress();
                kidTopicProgressLoadedKey = null;
                return;
            }
            // Always hydrate from the shared map in case an admin reset or expiry changed it since the last visit.
            // Reuse the all-topics result instead of querying Supabase again for this topic.
            await kidEnsureProgressMapLoaded();
            if (appState.currentUserId !== userId || (openSequence != null && openSequence !== kidTopicOpenSequence)) return;
            kidTopicProgress = Object.assign(kidEmptyProgress(), kidProgressMap[key] || {});
            kidTopicProgressLoadedKey = cacheKey;
        }



        async function kidSaveTopicProgress(topic, patch) {
            // [SỬA LỖI] Lưu lại trạng thái TRƯỚC khi gộp patch, để có thể phục hồi nếu lưu lên
            // Supabase thất bại — tránh giao diện hiện "đã hoàn thành" giả (sẽ biến mất khi tải
            // lại trang) trong khi thực ra chưa lưu được gì lên server.
            const beforePatch = Object.assign({}, kidTopicProgress);
            Object.assign(kidTopicProgress, patch); // cập nhật cache ngay để UI phản hồi tức thì
            if (!appState.currentUserId) return;
            const key = kidTopicKey(topic);
            try {
                const payload = Object.assign(
                    { user_id: appState.currentUserId, topic_key: key, updated_at: new Date().toISOString() },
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
                const holdEpoch = appState.lddAdminHoldEpoch;
                holdTimer = setTimeout(() => {
                    holdTimer = null;
                    if (holdEpoch !== appState.lddAdminHoldEpoch || document.hidden || !document.hasFocus()) return;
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
            if (!appState.currentUserId) {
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
            const userId = appState.currentUserId;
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
                if (appState.currentUserId === userId) paintCards();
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
                if (!appState.currentUserId) {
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
                    const holdEpoch = appState.lddAdminHoldEpoch;
                    kidAdminHoldTimer = setTimeout(() => {
                        kidAdminHoldTimer = null;
                        if (holdEpoch !== appState.lddAdminHoldEpoch || document.hidden || !document.hasFocus()) return;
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
            const uid = appState.currentUserId || 'anon';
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

        lddKidVocabularyTopicsInitialized = true;
        return true;
    }
    window.LDDInitializeKidVocabularyTopics = initializeKidVocabularyTopics;
    // ===== KẾT THÚC: "CHO BÉ" — 50 CHỦ ĐỀ =====

    // ===================================================================
    // ===== BẮT ĐẦU: "THCS/THPT" — LỚP 6 (flashcard / dịch câu / câu chuyện / trò chơi) =====
    // ===================================================================
    let lddThcsVocabularyInitialized = false;
    function initializeThcsVocabulary() {
        if (lddThcsVocabularyInitialized) return true;
        const thcsFolderCard = document.getElementById('thcs-folder-card');
        if (!thcsFolderCard) return false;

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
        if (!thcsGetGradeUnits(6)) return false;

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
            return appState.currentUserId ? thcsLocationPrefix + appState.currentUserId : null;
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
            if (!appState.currentUserId || thcsLocationRestoredUser === appState.currentUserId ||
                !document.getElementById('tab-tu-vung')?.classList.contains('active')) return;
            thcsLocationRestoredUser = appState.currentUserId;
            const saved = thcsReadLocation();
            if (!saved || saved.view === 'folders') return;
            // Only Grade 6 ships with the app. On a restored vocabulary tab the
            // other grades may still be loading when the first restore runs.
            const grade = Number(saved.grade);
            if (saved.view !== 'grades' && Number.isInteger(grade) && grade >= 1 && grade <= 12 &&
                !thcsGetGradeUnits(grade) && window.LDDLazy) {
                const userId = appState.currentUserId;
                await window.LDDLazy.load('tu-vung');
                if (appState.currentUserId !== userId ||
                    !document.getElementById('tab-tu-vung')?.classList.contains('active') ||
                    JSON.stringify(thcsReadLocation()) !== JSON.stringify(saved)) return;
            }
            thcsRestoringLocation = true;
            let invalidUnit = false;
            try {
                thcsFolderCard.click();
                if (saved.view === 'grades') return;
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
            if (appState.isTeacher) return;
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
            if (!appState.currentUserId) { thcsProgressMap = {}; return; }
            try {
                const { data, error } = await sb
                    .from('thcs_unit_progress')
                    .select('grade, unit_id, flashcard_done, translate_done, story_done, completed, times_completed, completed_at')
                    .eq('user_id', appState.currentUserId);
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
            if (!appState.currentUserId) { thcsProgressMap = {}; thcsProgressLoadedForUser = null; return; }
            if (thcsProgressLoadedForUser === appState.currentUserId) return;
            await thcsLoadProgress();
            thcsProgressLoadedForUser = appState.currentUserId;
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
            if (resettingStory && appState.currentUserId) {
                try {
                    const { error } = await sb.from('thcs_story_frame_progress')
                        .update({ completed: false, updated_at: new Date().toISOString() })
                        .eq('user_id', appState.currentUserId).eq('grade', gradeNum).eq('unit_id', unitId);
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

            if (!appState.currentUserId) return merged; // chưa đăng nhập: chỉ giữ tạm trong phiên này

            try {
                const payload = {
                    user_id: appState.currentUserId,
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
            if (appState.isTeacher) return true; // giảng viên luôn mở khóa hết tất cả Unit để tiện xem/soạn nội dung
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
                const holdEpoch = appState.lddAdminHoldEpoch;
                holdTimer = setTimeout(() => {
                    holdTimer = null;
                    if (holdEpoch !== appState.lddAdminHoldEpoch || document.hidden || !document.hasFocus()) return;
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
            if (!appState.currentUserId) {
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
            } else if (!appState.currentUserId) {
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
            } else if (!appState.currentUserId) {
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
                updated_by: appState.currentEmail,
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
            if (!appState.currentUserId) return;
            try {
                const { data, error } = await sb
                    .from('thcs_story_frame_progress')
                    .select('frame_index, completed')
                    .eq('user_id', appState.currentUserId)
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
            if (!appState.currentUserId) return;
            try {
                const payload = {
                    user_id: appState.currentUserId,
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
            } else if (!appState.currentUserId) {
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
            if (!appState.isTeacher) { thcsStoryEditorEl.style.display = 'none'; return; }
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
                    fields.created_by = frame ? frame.created_by : appState.currentEmail;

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

        lddThcsVocabularyInitialized = true;
        window.LDDRefreshThcsGradeGrid = function () {
            if (thcsGradeGrid && typeof GRADE6_UNITS !== 'undefined') renderGradeGrid();
        };
        return true;
    }
    window.LDDInitializeThcsVocabulary = initializeThcsVocabulary;
    // ===== KẾT THÚC: "THCS/THPT" — LỚP 6 =====

    return function initializeVocabularyActivities() {
        return { kid: initializeKidVocabularyTopics(), school: initializeThcsVocabulary() };
    };
};
