    // ===== LOGIC TIN NGẮN (NEWS) =====
    (function initNewsTab() {
        // Dữ liệu tin tức mẫu
        // Helper: format date từ "YYYY-MM-DD" → "29 tháng 6, 2026"
        function formatDate(isoDate) {
            const [y, m, d] = isoDate.split('-').map(Number);
            const months = ['tháng 1','tháng 2','tháng 3','tháng 4','tháng 5','tháng 6',
                            'tháng 7','tháng 8','tháng 9','tháng 10','tháng 11','tháng 12'];
            return `${d} ${months[m - 1]}, ${y}`;
        }

        // [MỚI] Bài tin có chữ "level 1" trong TIÊU ĐỀ (không phân biệt hoa/thường, có/không
        // khoảng trắng giữa "level" và "1") là tin cơ bản, KHÔNG cần phần trắc nghiệm.
        // Các bài KHÔNG có "level 1" (level 2, level 3...) mới cần phần trắc nghiệm.
        // Dùng \b sau số 1 để KHÔNG khớp nhầm "level 10", "level 12"...
        function newsTitleNeedsQuiz(title) {
            return !/\blevel\s*1\b/i.test(title || '');
        }

        // Dữ liệu tin tức giờ được tải động từ bảng "news_articles" trên Supabase
        // (xem file SQL "news_articles_setup.sql" để tạo bảng + chèn 6 bài mẫu ban đầu).
        // Chỉ tài khoản trong TEACHER_EMAILS (lddbaiu@gmail.com) mới có quyền
        // thêm / sửa / xóa — quyền này được chặn ở CẢ giao diện lẫn RLS trên Supabase.
        let NEWS_DATA = [];

        // Tải toàn bộ danh sách tin tức từ Supabase
        async function loadNewsArticlesFromDB() {
            try {
                const { data, error } = await sb
                    .from('news_articles')
                    .select('*')
                    .order('date', { ascending: false })
                    .order('id', { ascending: false });
                if (error) throw error;
                NEWS_DATA = (data || []).map(row => ({
                    id: row.id,
                    date: row.date,
                    title: row.title,
                    thumb: row.thumb,
                    content: window.LDDNewsContent ? window.LDDNewsContent.clean(row.content) : row.content,
                    quiz: Array.isArray(row.quiz) ? row.quiz : [],
                    created_at: row.created_at || null
                }));
            } catch (err) {
                console.error('Lỗi khi tải danh sách tin tức:', err.message);
                NEWS_DATA = [];
            }
        }

        // Tạo 1 bài tin mới (rỗng, sẵn sàng để giảng viên chỉnh sửa) — chỉ giảng viên được gọi
        async function createNewsArticleDB() {
            const todayIso = new Date().toISOString().slice(0, 10);
            const payload = {
                date: todayIso,
                title: 'Bài viết mới (bấm vào tiêu đề để đổi tên)',
                thumb: 'https://placehold.co/400x225.jpg?text=Dan+link+anh+.jpg',
                content: '<p>Nhập nội dung bài viết tại đây...</p>',
                quiz: [
                    { q: 'Câu hỏi 1?', options: ['Đáp án A', 'Đáp án B', 'Đáp án C', 'Đáp án D'], answer: 0 },
                    { q: 'Câu hỏi 2?', options: ['Đáp án A', 'Đáp án B', 'Đáp án C', 'Đáp án D'], answer: 0 },
                    { q: 'Câu hỏi 3?', options: ['Đáp án A', 'Đáp án B', 'Đáp án C', 'Đáp án D'], answer: 0 }
                ],
                created_by: currentEmail
            };
            const { data, error } = await sb
                .from('news_articles')
                .insert(payload)
                .select()
                .single();
            if (error) throw error;
            return {
                id: data.id,
                date: data.date,
                title: data.title,
                thumb: data.thumb,
                content: data.content,
                quiz: Array.isArray(data.quiz) ? data.quiz : []
            };
        }

        // Cập nhật 1 hoặc nhiều trường của 1 bài tin — dùng cho autosave từng phần
        async function updateNewsArticleDB(articleId, fields) {
            const cleanFields = fields && Object.prototype.hasOwnProperty.call(fields, 'content') && window.LDDNewsContent
                ? { ...fields, content: window.LDDNewsContent.clean(fields.content) } : fields;
            const payload = { ...cleanFields, updated_at: new Date().toISOString(), updated_by: currentEmail };
            const { error } = await sb
                .from('news_articles')
                .update(payload)
                .eq('id', articleId);
            if (error) throw error;
        }

        // Xóa 1 bài tin
        async function deleteNewsArticleDB(articleId) {
            const { error } = await sb
                .from('news_articles')
                .delete()
                .eq('id', articleId);
            if (error) throw error;
        }

        // [MỚI] Ghi nhận 1 bài tin đã được học viên hoàn thành phần luyện dịch (xong hết câu).
        // Dùng upsert nên bấm lại nhiều lần / học lại bài cũ không tạo dòng trùng lặp.
        // Bảng "news_completions" cần được tạo trên Supabase trước (xem file
        // "profile_achievements_setup.sql" đi kèm).
        async function markNewsArticleCompleted(articleId) {
            if (!currentUserId || articleId === null || articleId === undefined) return;
            try {
                const { error } = await sb
                    .from('news_completions')
                    .upsert({
                        user_id: currentUserId,
                        article_id: articleId,
                        completed_at: new Date().toISOString()
                    }, { onConflict: 'user_id,article_id' });
                if (error) throw error;
                renderProfileAchievements(); // [MỚI] cập nhật ngay điểm chuyên cần, không cần đợi mở hồ sơ
            } catch (err) {
                console.error('Lỗi khi ghi nhận hoàn thành tin ngắn:', err.message);
            }
        }

        // ===== [MỚI] BADGE "SỐ BÀI TIN CHƯA ĐỌC" CHO HỌC VIÊN =====
        // Mỗi khi học viên MỞ 1 bài tin ra xem (openArticle), bài đó được ghi nhận là "đã đọc"
        // vào bảng "news_reads". Badge đỏ trên tab "Từ vựng" và trên thẻ folder "Tin ngắn" luôn
        // hiện ĐÚNG số bài tin học viên đó CHƯA từng mở ra xem — kể cả bài tin cũ (nếu học viên
        // chưa từng đọc) lẫn bài vừa được giảng viên thêm mới. Vì đây là SỐ ĐANG CHƯA ĐỌC (khác
        // với cơ chế "chỉ báo 1 lần" của bài kiểm tra), badge/toast này SẼ hiện lại ở lần đăng
        // nhập sau nếu học viên vẫn còn bài chưa đọc — và chỉ tự ẩn khi mở bài đó ra xem.
        //
        // ⚠️ CẦN TẠO BẢNG "news_reads" TRÊN SUPABASE TRƯỚC (chạy đoạn SQL sau trong SQL Editor):
        //
        //   create table if not exists news_reads (
        //     user_id uuid not null references auth.users(id) on delete cascade,
        //     article_id bigint not null references news_articles(id) on delete cascade,
        //     read_at timestamptz not null default now(),
        //     primary key (user_id, article_id)
        //   );
        //   alter table news_reads enable row level security;
        //   create policy "Học viên tự thêm/xem lượt đọc của mình"
        //     on news_reads for all
        //     using (auth.uid() = user_id)
        //     with check (auth.uid() = user_id);
        //
        // (Nếu cột "id" của bảng "news_articles" là kiểu uuid thay vì bigint, đổi "article_id
        // bigint" ở trên thành "article_id uuid" cho khớp.) Nếu chưa tạo bảng này, badge sẽ
        // luôn hiện ẩn (lỗi được ghi vào Console, không ảnh hưởng phần còn lại của web).
        const newsTabBadgeEl    = document.getElementById('news-tab-badge');
        const newsFolderBadgeEl = document.getElementById('news-folder-badge');
        let newsReadSetupWarned = false; // chỉ cảnh báo thiếu bảng "news_reads" 1 lần / phiên, tránh spam

        function setNewsUnreadBadgeCount(n) {
            // Thẻ folder CON ("Tin ngắn") vẫn hiện ĐÚNG SỐ như trước.
            if (newsFolderBadgeEl) {
                if (n > 0) { newsFolderBadgeEl.textContent = n > 99 ? '99+' : String(n); newsFolderBadgeEl.style.display = 'inline-flex'; }
                else { newsFolderBadgeEl.style.display = 'none'; }
            }
            // [MỚI] Tab CHA ("Từ vựng") chỉ hiện CHẤM TRÒN (không số) khi mục con có badge số —
            // tránh lặp lại đúng con số đã hiện ở thẻ folder con.
            if (newsTabBadgeEl) {
                newsTabBadgeEl.classList.add('tab-badge-dot');
                newsTabBadgeEl.textContent = '';
                newsTabBadgeEl.style.display = n > 0 ? 'inline-flex' : 'none';
            }
            if (typeof window.updateDropdownGroupBadges === 'function') window.updateDropdownGroupBadges();
        }
        window.setNewsUnreadBadgeCount = setNewsUnreadBadgeCount; // để updateUIForUser() ẩn badge lúc đăng xuất

        // Tính lại số bài tin chưa đọc + hiện badge, và (tuỳ chọn) hiện toast — CHỈ hiện toast
        // ĐÚNG 1 LẦN cho mỗi phiên đăng nhập (kể cả nếu số chưa đọc tăng thêm về sau trong lúc
        // đang dùng web, sẽ không toast lại nữa) — badge số vẫn luôn cập nhật đúng bình thường.
        async function refreshNewsUnreadBadge(opts) {
            const notify = !opts || opts.notify !== false;
            if (!currentUserId || isTeacher || isImpersonating) { setNewsUnreadBadgeCount(0); return; }
            try {
                const { data: allArticles, error: e1 } = await sb.from('news_articles').select('id');
                if (e1) throw e1;
                const total = (allArticles || []).length;
                if (!total) { setNewsUnreadBadgeCount(0); lastKnownNewsUnreadCount = 0; return; }

                const { data: readsData, error: e2 } = await sb
                    .from('news_reads')
                    .select('article_id')
                    .eq('user_id', currentUserId);
                if (e2) throw e2;
                const readSet = new Set((readsData || []).map(r => String(r.article_id)));
                const unread = allArticles.filter(a => !readSet.has(String(a.id))).length;

                setNewsUnreadBadgeCount(unread);

                if (notify && !newsUnreadToastShownThisSession && unread > 0 && window.vocabTap && window.vocabTap.toast) {
                    window.vocabTap.toast('📰 Bạn có ' + unread + ' bài tin tức chưa đọc trong mục Từ vựng.', 'info');
                    newsUnreadToastShownThisSession = true;
                }
                lastKnownNewsUnreadCount = unread;
            } catch (err) {
                console.error('Lỗi khi kiểm tra số tin tức chưa đọc (có thể do bảng "news_reads" chưa được tạo):', err.message);
                const msg = (err && err.message) ? err.message.toLowerCase() : '';
                const missingTable = msg.includes('news_reads') && (msg.includes('does not exist') || msg.includes('relation') || msg.includes('42p01'));
                if (missingTable && !newsReadSetupWarned) {
                    newsReadSetupWarned = true;
                    console.warn('⚠️ Chưa bật được badge "tin tức chưa đọc": hãy tạo bảng "news_reads" trên Supabase trước (xem chú thích ngay phía trên hàm refreshNewsUnreadBadge trong scriptphonetics.js).');
                }
            }
        }
        window.refreshNewsUnreadBadge = refreshNewsUnreadBadge; // để updateUIForUser() gọi ngay sau khi đăng nhập

        // Kiểm tra định kỳ (mỗi 5 phút) để phát hiện bài tin mới ngay trong lúc học viên đang
        // dùng web, không cần tải lại trang hay đăng nhập lại — giống hệt cơ chế của badge
        // "bài kiểm tra chưa làm" (xem setInterval refreshCtestBadge() ở phía trên).
        setInterval(() => {
            if (currentUserId && !isTeacher && !isImpersonating && document.visibilityState === 'visible') {
                refreshNewsUnreadBadge();
            }
        }, 5 * 60 * 1000);

        // Đánh dấu 1 bài tin đã được học viên MỞ RA XEM — gọi ngay trong openArticle() bên dưới.
        // Bấm lại nhiều lần / mở lại bài cũ không tạo dòng trùng lặp (nhờ upsert).
        async function markNewsArticleRead(articleId) {
            if (!currentUserId || isTeacher || articleId === null || articleId === undefined) return;
            try {
                const { error } = await sb
                    .from('news_reads')
                    .upsert({
                        user_id: currentUserId,
                        article_id: articleId,
                        read_at: new Date().toISOString()
                    }, { onConflict: 'user_id,article_id' });
                if (error) throw error;
                refreshNewsUnreadBadge({ notify: false }); // cập nhật ngay badge, không cần đợi đăng nhập lại

                // [MỚI] Tô ngay thẻ bài tin này sang nền xanh lá + gắn nhãn "✓ Đã đọc" trong
                // danh sách (nếu đang hiển thị), không cần vẽ lại toàn bộ danh sách.
                const cardEl = newsCardsGrid.querySelector('.news-card[data-article-id="' + articleId + '"]');
                if (cardEl && !cardEl.classList.contains('news-card-read')) {
                    cardEl.classList.add('news-card-read');
                    const thumbWrap = cardEl.querySelector('.news-card-thumb-wrap');
                    if (thumbWrap && !thumbWrap.querySelector('.news-card-read-badge')) {
                        const badge = document.createElement('span');
                        badge.className = 'news-card-read-badge';
                        badge.textContent = '✓ Đã đọc';
                        thumbWrap.appendChild(badge);
                    }
                }
            } catch (err) {
                console.error('Lỗi khi đánh dấu đã đọc tin tức (có thể do bảng "news_reads" chưa được tạo):', err.message);
            }
        }

        const newsFolderCard  = document.getElementById('news-folder-card');
        const vocabFolderGrid = document.getElementById('vocab-folder-grid');
        const newsPanel       = document.getElementById('news-panel');
        const newsBackBtn     = document.getElementById('news-back-btn');
        const newsCardsGrid   = document.getElementById('news-cards-grid');
        const newsArticlePanel     = document.getElementById('news-article-panel');
        const newsArticleBackBtn   = document.getElementById('news-article-back-btn');
        const newsArticleTitle     = document.getElementById('news-article-title');
        const newsArticleImg       = document.getElementById('news-article-img');
        const newsArticleText      = document.getElementById('news-article-text');
        const newsQuizSection      = document.getElementById('news-quiz-section');
        const newsQuizQuestions    = document.getElementById('news-quiz-questions');
        const newsQuizSubmit       = document.getElementById('news-quiz-submit');
        const newsQuizResult       = document.getElementById('news-quiz-result');

        // --- Refs cho khu vực quản trị tin tức (chỉ giảng viên) ---
        const newsAdminBar         = document.getElementById('news-admin-bar');
        const newsAddBtn           = document.getElementById('news-add-btn');
        const newsArticleDeleteBtn = document.getElementById('news-article-delete-btn');
        const newsArticleDateEdit  = document.getElementById('news-article-date-edit');
        const newsEditMetaStatus   = document.getElementById('news-edit-meta-status');
        const newsEditImageBar     = document.getElementById('news-edit-image-bar');
        const newsEditImageInput   = document.getElementById('news-edit-image-input');
        const newsEditImageBtn     = document.getElementById('news-edit-image-btn');
        const newsEditToolbar      = document.getElementById('news-edit-toolbar');
        const newsEditBoldBtn      = document.getElementById('news-edit-bold-btn');
        const newsEditContentStatus = document.getElementById('news-edit-content-status');
        const newsQuizEditSection  = document.getElementById('news-quiz-edit-section');
        const newsQuizEditQuestions = document.getElementById('news-quiz-edit-questions');
        const newsQuizEditStatus   = document.getElementById('news-quiz-edit-status');

        // --- Cấu hình AI: dùng 2 provider (Gemini -> Mistral) để tự dịch từng câu
        // + đặt câu hỏi + tra từ. Vì trang này chạy hoàn toàn phía trình duyệt
        // (không có server riêng) nên các key sẽ hiển thị công khai trong mã
        // nguồn — giống cách đang dùng PIXABAY_API_KEY ở trên.
        // Chỉ dùng key MIỄN PHÍ (free tier), không dán key có gắn thẻ thanh toán.
        //
        // Vì sao dùng 2 provider thay vì 1: mỗi provider có quota miễn phí riêng
        // (theo phút/theo ngày). Khi Gemini báo lỗi (vd hết quota, lỗi 429, mất
        // mạng...), hệ thống tự động thử Mistral thay vì báo lỗi ngay cho học
        // viên. Chỉ khi CẢ 2 provider đều lỗi thì mới thật sự báo lỗi.
        //
        // - Gemini:  lấy key MIỄN PHÍ tại https://aistudio.google.com/apikey
        // - Mistral: lấy key MIỄN PHÍ (gói "Experiment") tại https://console.mistral.ai
        // [BẢO MẬT] Không còn giữ API key Gemini/Mistral ở đây nữa — 2 key thật nằm trong
        // secrets của Edge Function "ai-proxy" (server), trình duyệt chỉ gọi qua proxy này
        // kèm access_token đăng nhập, không bao giờ cầm key thật nữa.
        const AI_PROXY_FUNCTION_URL = `${SUPABASE_URL}/functions/v1/ai-proxy`;

        // Server tự quyết định Gemini/Mistral cái nào khả dụng, nên phía client luôn coi
        // như "đã cấu hình" — nếu cả 2 đều chưa cấu hình secret, proxy sẽ trả lỗi rõ ràng.
        function aiConfigured() {
            return true;
        }

        // Gọi AI qua ai-proxy (server tự thử Gemini -> Mistral, học viên hầu như không nhận
        // ra có sự cố, trừ khi CẢ 2 đều lỗi — giữ nguyên trải nghiệm như code cũ).
        async function callAIJSON(prompt) {
            const { data: { session } } = await sb.auth.getSession();
            if (!session) throw new Error('Vui lòng đăng nhập lại.');
            const resp = await fetch(AI_PROXY_FUNCTION_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + session.access_token,
                    'apikey': SUPABASE_ANON_KEY
                },
                body: JSON.stringify({ prompt })
            });
            const result = await resp.json().catch(() => ({}));
            if (!resp.ok || result.error) {
                throw new Error(result.error || ('AI proxy lỗi (' + resp.status + ')'));
            }
            return result.result;
        }

        // Chuyển nội dung HTML của bài báo thành văn bản thuần, giữ khoảng trắng giữa các đoạn/dòng
        function articleHtmlToPlainText(html) {
            // Never feed image credits, sources or the glossary into translation.
            if (window.LDDNewsContent) return window.LDDNewsContent.toPlainText(html);
            const withSpaces = String(html || '')
                .replace(/<\/(p|div|li|h[1-6])>/gi, ' ')
                .replace(/<br\s*\/?>/gi, ' ');
            const tmp = document.createElement('div');
            tmp.innerHTML = withSpaces;
            return (tmp.textContent || '').replace(/\s+/g, ' ').trim();
        }

        // Tách văn bản tiếng Anh thành từng câu (có xử lý một số từ viết tắt thông dụng
        // như Mr. / Dr. / U.S. ... để tránh tách nhầm giữa câu)
        const NEWS_ABBREV_RE = /\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|approx|Inc|Corp|Ltd|Co|No|Sen|Rep|Gov|Gen|Lt|Col|Capt|U\.S|U\.K|e\.g|i\.e|a\.m|p\.m)\.$/i;
        function splitIntoSentences(text) {
            text = String(text || '').replace(/\s+/g, ' ').trim();
            if (!text) return [];

            const sentences = [];
            let start = 0;

            for (let i = 0; i < text.length; i++) {
                const ch = text[i];
                if (ch !== '.' && ch !== '!' && ch !== '?') continue;

                // Dấu chấm nằm giữa hai chữ số là dấu thập phân, không phải dấu hết câu.
                // Ví dụ: 1.7 million, 52.5%, version 2.0.
                if (
                    ch === '.' &&
                    i > 0 &&
                    i + 1 < text.length &&
                    /\d/.test(text[i - 1]) &&
                    /\d/.test(text[i + 1])
                ) {
                    continue;
                }

                // Gom các dấu câu liên tiếp như "...", "?!", "!!".
                let punctEnd = i;
                while (
                    punctEnd + 1 < text.length &&
                    (text[punctEnd + 1] === '.' || text[punctEnd + 1] === '!' || text[punctEnd + 1] === '?')
                ) {
                    punctEnd++;
                }

                // Giữ dấu ngoặc / dấu nháy đóng cùng với câu.
                let end = punctEnd;
                while (end + 1 < text.length && /["'”’)\]]/.test(text[end + 1])) end++;

                // Chỉ xem là ranh giới câu khi sau dấu câu là khoảng trắng hoặc hết chuỗi.
                const next = text[end + 1];
                if (next && !/\s/.test(next)) {
                    i = punctEnd;
                    continue;
                }

                const candidate = text.slice(start, end + 1).trim();
                const lastWord = (candidate.match(/(\S+)$/) || [])[1] || '';
                if (NEWS_ABBREV_RE.test(lastWord)) {
                    i = punctEnd;
                    continue;
                }

                if (candidate) sentences.push(candidate);
                start = end + 1;
                while (start < text.length && /\s/.test(text[start])) start++;
                i = end;
            }

            const tail = text.slice(start).trim();
            if (tail) sentences.push(tail);
            return sentences.filter(Boolean);
        }

        // Gọi AI: chấm + nhận xét bản dịch của học viên, kèm đáp án tham khảo +
        // (nếu chưa phải câu cuối) 1 sự thật thú vị dẫn sang câu kế tiếp
        async function fetchSentenceHelp(sentence, mine, isLast) {
            const questionPart = isLast ? '' :
                ', "question": "một sự thật ngắn bằng tiếng Việt, thú vị liên quan đến câu vừa dịch (bắt đầu bằng cụm "Bạn có biết")"';
            const safeSentence = sentence.replace(/"/g, '\\"');
            const safeMine = String(mine || '').replace(/"/g, '\\"');
            const prompt = 'Bạn là giáo viên tiếng Anh cho học viên Việt Nam mới bắt đầu học, đang chấm bài dịch Anh-Việt ' +
                'của học viên theo hướng khích lệ, xây dựng, không chê bai nặng nề. ' +
                'Câu tiếng Anh gốc: "' + safeSentence + '". ' +
                'Bản dịch tiếng Việt của học viên: "' + safeMine + '". ' +
                'Chỉ trả lời bằng JSON hợp lệ, không thêm chữ nào khác, đúng định dạng: ' +
                '{"correct": true hoặc false (bản dịch của học viên có đúng nghĩa cơ bản của câu gốc không, ' +
                'chấp nhận cách diễn đạt khác miễn đúng ý), ' +
                '"comment": "1-2 câu nhận xét ngắn gọn, thân thiện bằng tiếng Việt về bản dịch của học viên — ' +
                'khen chỗ đã đúng, chỉ ra chỗ sai/thiếu/chưa tự nhiên nếu có kèm gợi ý sửa", ' +
                '"translation": "bản dịch tiếng Việt tự nhiên, chính xác của câu gốc (đáp án tham khảo)"' + questionPart + '}';
            return callAIJSON(prompt);
        }

        function escapeHtmlNews(str) {
            if (str === null || str === undefined) return '';
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }

        // --- Refs cho khung luyện dịch từng câu ---
        const newsTeacherBadge         = document.getElementById('news-teacher-badge');
        const newsTranslateTeacherHint = document.getElementById('news-translate-teacher-hint');
        const newsSentenceProgress     = document.getElementById('news-sentence-progress');
        const newsSentenceHistory      = document.getElementById('news-sentence-history');
        const newsSentenceCard         = document.getElementById('news-sentence-card');
        const newsSentenceEn           = document.getElementById('news-sentence-en');
        const newsTranslateTextarea    = document.getElementById('news-translate-textarea');
        const newsTranslateStatus      = document.getElementById('news-translate-status');
        const newsTranslateSubmitBtn   = document.getElementById('news-translate-submit-btn');
        const newsSentenceAnswer       = document.getElementById('news-sentence-answer');
        const newsSentenceAnswerText   = document.getElementById('news-sentence-answer-text');
        const newsSentenceComment      = document.getElementById('news-sentence-comment');
        const newsSentenceCommentLabel = document.getElementById('news-sentence-comment-label');
        const newsSentenceCommentText  = document.getElementById('news-sentence-comment-text');
        const newsSentenceQuestion     = document.getElementById('news-sentence-question');
        const newsSentenceQuestionText = document.getElementById('news-sentence-question-text');
        const newsSentenceNextBtn      = document.getElementById('news-sentence-next-btn');
        const newsSentenceDone         = document.getElementById('news-sentence-done');
        const newsTranslateEmptyMsg    = document.getElementById('news-translate-empty-msg');

        let sentenceList = [];        // các câu tiếng Anh của bài đang mở
        let sentenceIndex = 0;        // câu đang luyện (0-based)
        let sentenceHistoryData = []; // lịch sử các câu đã luyện: {en, mine, ai}
        let sentenceBusy = false;     // đang gọi AI cho câu hiện tại (chặn double-click)

        // Cuộn màn hình tới 1 phần tử, có trừ hao chiều cao thanh header/tab đang
        // dính cố định (sticky) phía trên, để phần tử không bị che khuất.
        function scrollToSentenceEl(el, gap) {
            if (!el) return;
            const styles = getComputedStyle(document.documentElement);
            const headerH = parseFloat(styles.getPropertyValue('--header-h')) || 0;
            const tabbarH = parseFloat(styles.getPropertyValue('--tabbar-h')) || 0;
            const headerOffset = headerH + tabbarH;
            const rect = el.getBoundingClientRect();
            const targetY = window.scrollY + rect.top - headerOffset - (gap || 12);
            window.scrollTo({ top: Math.max(targetY, 0), behavior: 'smooth' });
        }

        if (!newsFolderCard) return;

        // ===== KHUNG LUYỆN DỊCH TỪNG CÂU: helper & logic =====

        function renderSentenceHistory() {
            if (sentenceHistoryData.length === 0) { newsSentenceHistory.innerHTML = ''; return; }
            newsSentenceHistory.innerHTML = sentenceHistoryData.map((h, i) => `
                <div class="news-sentence-history-item">
                    <div class="news-sentence-history-en">${i + 1}. ${wrapWordsForTap(h.en)}</div>
                    <div class="news-sentence-history-mine"><strong>Bạn dịch:</strong> ${escapeHtmlNews(h.mine)}</div>
                    ${h.comment ? `<div class="news-sentence-history-comment ${h.correct === false ? 'is-incorrect' : 'is-correct'}"><strong>${h.correct === false ? '🤔' : '✅'} AI nhận xét:</strong> ${escapeHtmlNews(h.comment)}</div>` : ''}
                    <div class="news-sentence-history-ai"><strong>💡 AI gợi ý:</strong> ${escapeHtmlNews(h.ai)}</div>
                </div>
            `).join('');
        }

        // Hiển thị thẻ luyện tập cho câu ở vị trí sentenceIndex (hoặc màn hoàn thành nếu đã hết câu)
        function renderCurrentSentence() {
            if (isTeacher) return;
            if (sentenceIndex >= sentenceList.length) {
                newsSentenceCard.style.display = 'none';
                newsSentenceDone.style.display = 'block';
                newsSentenceProgress.textContent = `Hoàn thành ${sentenceList.length}/${sentenceList.length} câu 🎉`;
                return;
            }
            newsSentenceDone.style.display = 'none';
            newsSentenceCard.style.display = '';
            newsSentenceProgress.textContent = `Câu ${sentenceIndex + 1} / ${sentenceList.length}`;
            newsSentenceEn.innerHTML = wrapWordsForTap(sentenceList[sentenceIndex]);
            newsTranslateTextarea.value = '';
            newsTranslateTextarea.disabled = false;
            newsTranslateTextarea.style.display = '';
            newsTranslateSubmitBtn.style.display = '';
            newsTranslateSubmitBtn.disabled = false;
            newsTranslateSubmitBtn.textContent = 'Nộp bản dịch';
            newsTranslateStatus.textContent = '';
            newsTranslateStatus.className = 'news-translate-status';
            newsSentenceAnswer.style.display = 'none';
            newsSentenceComment.style.display = 'none';
            newsSentenceComment.classList.remove('is-correct', 'is-incorrect');
            newsSentenceQuestion.style.display = 'none';
            sentenceBusy = false;
            newsTranslateTextarea.focus();
        }

        // Đặt lại toàn bộ khung luyện dịch + tách câu cho bài tin mới được mở
        async function initTranslateSection(article) {
            sentenceHistoryData = [];
            sentenceIndex = 0;
            newsSentenceHistory.innerHTML = '';
            newsSentenceDone.style.display = 'none';
            newsTranslateEmptyMsg.style.display = 'none';

            newsTeacherBadge.style.display = isTeacher ? 'inline-block' : 'none';
            newsTranslateTeacherHint.style.display = isTeacher ? 'block' : 'none';
            newsSentenceCard.style.display = isTeacher ? 'none' : '';
            newsSentenceProgress.style.display = isTeacher ? 'none' : '';

            if (isTeacher) return; // giảng viên không luyện dịch, chỉ thấy ghi chú giới thiệu

            // Tải trước danh sách từ vựng cá nhân để tô sáng những từ học viên đã lưu
            await ensureMyVocabLoaded();
            // Đoạn tin đầy đủ ở phía trên (#news-article-text) đã được bọc tappable-word
            // NGAY khi mở bài (trước khi tải xong từ vựng cá nhân ở trên) — tô lại màu
            // "đã biết" cho đúng ngay khi vừa tải xong, không cần đợi bấm từ nào khác.
            markKnownWordsInDom();

            const plainText = articleHtmlToPlainText(article.content);
            sentenceList = splitIntoSentences(plainText);

            if (sentenceList.length === 0) {
                newsSentenceCard.style.display = 'none';
                newsSentenceProgress.style.display = 'none';
                newsTranslateEmptyMsg.style.display = 'block';
                return;
            }
            renderCurrentSentence();
        }

        // Nộp bản dịch cho câu hiện tại → gọi AI lấy đáp án gợi ý + câu hỏi dẫn sang câu kế tiếp
        newsTranslateSubmitBtn.addEventListener('click', async () => {
            if (sentenceBusy) return;
            const mine = newsTranslateTextarea.value.trim();
            if (!mine) {
                newsTranslateStatus.textContent = 'Bạn chưa nhập bản dịch.';
                newsTranslateStatus.className = 'news-translate-status';
                return;
            }
            if (!aiConfigured()) {
                newsTranslateStatus.textContent = 'Tính năng AI chưa được cấu hình (thiếu API key). Vui lòng báo giảng viên.';
                newsTranslateStatus.className = 'news-translate-status';
                return;
            }

            sentenceBusy = true;
            newsTranslateSubmitBtn.disabled = true;
            newsTranslateTextarea.disabled = true;
            newsTranslateStatus.textContent = '🤖 AI đang chấm câu của bạn...';
            newsTranslateStatus.className = 'news-translate-status';

            const isLast = sentenceIndex === sentenceList.length - 1;
            const currentEn = sentenceList[sentenceIndex];

            try {
                const result = await fetchSentenceHelp(currentEn, mine, isLast);

                newsTranslateStatus.textContent = '';
                newsTranslateSubmitBtn.style.display = 'none';

                if (result.comment) {
                    newsSentenceComment.style.display = 'block';
                    const isCorrect = result.correct !== false;
                    newsSentenceComment.classList.toggle('is-correct', isCorrect);
                    newsSentenceComment.classList.toggle('is-incorrect', !isCorrect);
                    newsSentenceCommentLabel.textContent = isCorrect ? '✅ Nhận xét của AI' : '🤔 Nhận xét của AI';
                    newsSentenceCommentText.textContent = result.comment;
                }

                newsSentenceAnswer.style.display = 'block';
                newsSentenceAnswerText.textContent = result.translation || '(không có dữ liệu)';

                sentenceHistoryData.push({
                    en: currentEn,
                    mine,
                    ai: result.translation || '',
                    comment: result.comment || '',
                    correct: result.correct
                });
                renderSentenceHistory();

                if (!isLast) {
                    newsSentenceQuestion.style.display = 'block';
                    newsSentenceQuestionText.textContent = result.question ? ('🤔 ' + result.question) : '';
                    newsSentenceNextBtn.textContent = '👉 Xem câu tiếp theo';
                } else {
                    newsSentenceQuestion.style.display = 'none';
                    newsSentenceDone.style.display = 'block';
                    // [SỬA] "Đã đọc" (tô xanh + trừ khỏi badge số chưa đọc) giờ chỉ được tính
                    // khi học viên dịch xong HẾT mọi câu trong bài (đây đúng lúc là câu cuối
                    // cùng) — trước đây bị tính ngay từ lúc chỉ MỞ bài ra xem.
                    if (!isTeacher) markNewsArticleRead(currentArticleId);
                    // Tin ngắn được tính là "đã xem" khi học viên hoàn thành phần dịch (xong
                    // hết mọi câu) — ghi nhận lên Supabase để tính vào Thành tựu.
                    markNewsArticleCompleted(currentArticleId);
                }

                // Đưa học viên đến đúng khúc vừa hiện ra: nhận xét → đáp án → fact → nút tiếp theo
                const resultAnchor = result.comment ? newsSentenceComment : newsSentenceAnswer;
                scrollToSentenceEl(resultAnchor);
            } catch (err) {
                console.error('Lỗi khi gọi AI dịch câu (đã thử tất cả provider):', err.message);
                newsTranslateStatus.textContent = '⚠️ Không lấy được đáp án từ AI (đã thử tất cả các nguồn AI, đều đang bận). Bạn có thể thử lại sau ít phút.';
                newsTranslateStatus.className = 'news-translate-status';
                newsTranslateSubmitBtn.disabled = false;
                newsTranslateTextarea.disabled = false;
            }
            sentenceBusy = false;
        });

        // Bấm "Xem câu tiếp theo" → câu N+1 hiện ra (chính là đáp án cho câu hỏi AI vừa đặt)
        // và trở thành câu hiện tại để tiếp tục luyện dịch — đưa học viên lên lại đúng
        // khúc này để thấy câu mới, khung gõ và nút nộp bài, không bị kẹt dưới lịch sử cũ
        newsSentenceNextBtn.addEventListener('click', () => {
            sentenceIndex += 1;
            renderCurrentSentence();
            scrollToSentenceEl(newsSentenceProgress);
        });
        // ===== KẾT THÚC KHUNG LUYỆN DỊCH TỪNG CÂU =====

        // Render thumbnail cards (tải danh sách từ Supabase trước khi vẽ)
        async function renderNewsCards() {
            newsCardsGrid.innerHTML = '<p class="news-loading-msg">Đang tải danh sách tin...</p>';
            newsAdminBar.style.display = isTeacher ? 'flex' : 'none';

            await loadNewsArticlesFromDB();

            // [MỚI] Học viên: tải trước danh sách bài tin ĐÃ ĐỌC để tô nền xanh lá ngay khi vẽ
            // danh sách (giảng viên không có khái niệm "đã đọc" nên bỏ qua, giữ nguyên readSet rỗng).
            let readSet = new Set();
            if (!isTeacher && currentUserId) {
                try {
                    const { data: readsData, error: readsErr } = await sb
                        .from('news_reads')
                        .select('article_id')
                        .eq('user_id', currentUserId);
                    if (readsErr) throw readsErr;
                    readSet = new Set((readsData || []).map(r => String(r.article_id)));
                } catch (err) {
                    console.error('Lỗi khi tải danh sách bài tin đã đọc (có thể do bảng "news_reads" chưa được tạo):', err.message);
                }
            }

            newsCardsGrid.innerHTML = '';
            if (NEWS_DATA.length === 0) {
                newsCardsGrid.innerHTML = '<p class="news-empty-msg">Chưa có bài tin nào.</p>';
                return;
            }

            NEWS_DATA.forEach(article => {
                const isRead = readSet.has(String(article.id));
                const card = document.createElement('div');
                card.className = 'news-card' + (isRead ? ' news-card-read' : '');
                card.dataset.articleId = article.id; // [MỚI] để markNewsArticleRead() tìm lại đúng thẻ này mà tô xanh ngay, không cần vẽ lại cả danh sách
                card.innerHTML = `
                    <div class="news-card-thumb-wrap" style="position:relative;">
                        <img class="news-card-thumb" src="${article.thumb}" alt="${escapeHtmlNews(article.title)}" loading="lazy" onerror="this.style.background='var(--surface-2)';this.style.minHeight='120px'">
                        ${isRead ? '<span class="news-card-read-badge">✓ Đã đọc</span>' : ''}
                    </div>
                    ${isTeacher ? `<button type="button" class="news-card-delete-btn" data-article-id="${article.id}" title="Xóa bài tin này">🗑️</button>` : ''}
                    <div class="news-card-title">${escapeHtmlNews(article.title)}</div>
                    <div class="news-card-date">📅 ${formatDate(article.date)}</div>
                `;
                card.addEventListener('click', (e) => {
                    if (e.target.closest('.news-card-delete-btn')) return; // nút xóa xử lý riêng
                    openArticle(article);
                });
                newsCardsGrid.appendChild(card);
            });
        }

        // Xóa bài tin ngay trên thẻ (danh sách) — chỉ giảng viên thấy nút này
        newsCardsGrid.addEventListener('click', async (e) => {
            const btn = e.target.closest('.news-card-delete-btn');
            if (!btn || !isTeacher) return;
            const articleId = btn.dataset.articleId;
            const article = NEWS_DATA.find(a => String(a.id) === String(articleId));
            if (!confirm(`Xóa bài tin "${article ? article.title : ''}"? Hành động này không thể hoàn tác.`)) return;
            btn.disabled = true;
            try {
                await deleteNewsArticleDB(articleId);
                await renderNewsCards();
            } catch (err) {
                alert('Xóa bài tin thất bại: ' + err.message);
                btn.disabled = false;
            }
        });

        // Thêm bài tin mới — tạo 1 bài rỗng trên Supabase rồi mở luôn để giảng viên nhập liệu
        newsAddBtn.addEventListener('click', async () => {
            if (!isTeacher) return;
            newsAddBtn.disabled = true;
            newsAddBtn.textContent = 'Đang tạo...';
            try {
                const newArticle = await createNewsArticleDB();
                NEWS_DATA.unshift(newArticle);
                openArticle(newArticle);
            } catch (err) {
                alert('Tạo bài tin mới thất bại: ' + err.message);
            } finally {
                newsAddBtn.disabled = false;
                newsAddBtn.textContent = '➕ Thêm bài tin mới';
            }
        });

        // Mở folder tin ngắn
        newsFolderCard.addEventListener('click', async () => {
            vocabFolderGrid.style.display = 'none';
            newsPanel.style.display = 'block';
            newsArticlePanel.style.display = 'none';
            await renderNewsCards();
        });

        // Quay lại folder list
        newsBackBtn.addEventListener('click', () => {
            newsPanel.style.display = 'none';
            vocabFolderGrid.style.display = '';
        });

        // Quay lại danh sách tin
        newsArticleBackBtn.addEventListener('click', () => {
            newsArticlePanel.style.display = 'none';
            newsPanel.style.display = 'block';
        });

        // Cập nhật 1 bài trong mảng NEWS_DATA đang giữ trên trình duyệt (sau khi lưu thành công)
        function patchLocalArticle(articleId, fields) {
            const art = NEWS_DATA.find(a => String(a.id) === String(articleId));
            if (art) Object.assign(art, fields);
        }

        // ===== HIỂN THỊ TRẮC NGHIỆM CHO HỌC VIÊN (làm bài, chấm điểm) =====
        function renderStudentQuiz(article) {
            newsQuizQuestions.innerHTML = '';
            newsQuizResult.style.display = 'none';
            newsQuizResult.className = 'news-quiz-result';
            newsQuizSubmit.style.display = 'block';
            newsQuizSubmit.disabled = false;

            article.quiz.forEach((q, qi) => {
                const block = document.createElement('div');
                block.className = 'news-question-block';
                block.innerHTML = `<div class="news-question-text">${qi + 1}. ${escapeHtmlNews(q.q)}</div>
                    <div class="news-options">
                        ${q.options.map((opt, oi) => `
                            <label class="news-option-label">
                                <input type="radio" name="news-q${qi}" value="${oi}"> ${escapeHtmlNews(opt)}
                            </label>
                        `).join('')}
                    </div>`;
                newsQuizQuestions.appendChild(block);
            });

            // Nộp bài
            newsQuizSubmit.onclick = () => {
                let correct = 0;
                article.quiz.forEach((q, qi) => {
                    const selected = newsQuizQuestions.querySelector(`input[name="news-q${qi}"]:checked`);
                    const labels = newsQuizQuestions.querySelectorAll(`[name="news-q${qi}"]`);
                    labels.forEach(input => {
                        const lbl = input.closest('.news-option-label');
                        lbl.classList.remove('correct', 'incorrect');
                        if (parseInt(input.value) === q.answer) lbl.classList.add('correct');
                    });
                    if (selected && parseInt(selected.value) === q.answer) {
                        correct++;
                    } else if (selected) {
                        selected.closest('.news-option-label').classList.add('incorrect');
                    }
                });
                // Vô hiệu hóa các input
                newsQuizQuestions.querySelectorAll('input[type="radio"]').forEach(inp => inp.disabled = true);
                newsQuizSubmit.style.display = 'none';
                const total = article.quiz.length;
                newsQuizResult.style.display = 'block';
                if (correct === total) {
                    newsQuizResult.className = 'news-quiz-result pass';
                    newsQuizResult.textContent = `🎉 Xuất sắc! Bạn trả lời đúng ${correct}/${total} câu!`;
                } else {
                    newsQuizResult.className = 'news-quiz-result fail';
                    newsQuizResult.textContent = `Bạn trả lời đúng ${correct}/${total} câu. Hãy xem lại những câu sai nhé!`;
                }
            };
        }

        // ===== KHUNG CHỈNH SỬA TRẮC NGHIỆM CHO GIẢNG VIÊN (thấy đáp án + sửa được) =====
        function renderQuizEditor(article) {
            newsQuizEditQuestions.innerHTML = '';
            newsQuizEditStatus.textContent = '';
            article.quiz.forEach((q, qi) => {
                const block = document.createElement('div');
                block.className = 'news-quiz-edit-block';
                block.innerHTML = `
                    <label class="news-quiz-edit-label">Câu hỏi ${qi + 1}</label>
                    <input type="text" class="news-edit-input news-quiz-edit-question" data-qi="${qi}" value="${escapeHtmlNews(q.q)}" placeholder="Nhập câu hỏi...">
                    <div class="news-quiz-edit-options">
                        ${(q.options || []).map((opt, oi) => `
                            <div class="news-quiz-edit-option-row">
                                <input type="radio" name="news-edit-answer-${qi}" data-qi="${qi}" data-oi="${oi}" class="news-quiz-edit-answer-radio" ${q.answer === oi ? 'checked' : ''} title="Đánh dấu đây là đáp án đúng">
                                <input type="text" class="news-edit-input news-quiz-edit-option" data-qi="${qi}" data-oi="${oi}" value="${escapeHtmlNews(opt)}" placeholder="Đáp án ${oi + 1}...">
                            </div>
                        `).join('')}
                    </div>
                `;
                newsQuizEditQuestions.appendChild(block);
            });
        }

        // Gom toàn bộ dữ liệu 3 câu hỏi đang hiển thị trong khung chỉnh sửa thành mảng quiz
        function collectQuizFromEditor() {
            const quiz = [];
            newsQuizEditQuestions.querySelectorAll('.news-quiz-edit-block').forEach(block => {
                const qText = block.querySelector('.news-quiz-edit-question').value;
                const options = Array.from(block.querySelectorAll('.news-quiz-edit-option')).map(inp => inp.value);
                const checkedRadio = block.querySelector('.news-quiz-edit-answer-radio:checked');
                const answer = checkedRadio ? parseInt(checkedRadio.dataset.oi, 10) : 0;
                quiz.push({ q: qText, options, answer });
            });
            return quiz;
        }

        // Autosave (debounce) cho khung chỉnh sửa trắc nghiệm — lưu cả câu hỏi/đáp án/câu trả lời đúng cùng lúc
        let quizEditSaveTimer = null;
        function scheduleQuizEditSave() {
            if (!isTeacher || currentArticleId === null) return;
            newsQuizEditStatus.textContent = 'Đang gõ...';
            clearTimeout(quizEditSaveTimer);
            quizEditSaveTimer = setTimeout(async () => {
                const quiz = collectQuizFromEditor();
                try {
                    await updateNewsArticleDB(currentArticleId, { quiz });
                    patchLocalArticle(currentArticleId, { quiz });
                    newsQuizEditStatus.textContent = '💾 Đã lưu câu hỏi trắc nghiệm.';
                } catch (err) {
                    newsQuizEditStatus.textContent = '❌ Lưu thất bại: ' + err.message;
                }
            }, 800);
        }
        newsQuizEditQuestions.addEventListener('input', scheduleQuizEditSave);   // gõ chữ vào câu hỏi/đáp án
        newsQuizEditQuestions.addEventListener('change', scheduleQuizEditSave);  // chọn lại đáp án đúng (radio)

        // ===== AUTOSAVE: TIÊU ĐỀ (giảng viên gõ trực tiếp vào tiêu đề) =====
        let titleSaveTimer = null;
        newsArticleTitle.addEventListener('input', () => {
            if (!isTeacher || currentArticleId === null) return;

            // [MỚI] Hiện/ẩn ngay khung chỉnh sửa trắc nghiệm theo tiêu đề đang gõ (có "level 1"
            // hay không), không cần đợi lưu xong hay thoát ra vào lại bài mới thấy thay đổi.
            const needsQuizNow = newsTitleNeedsQuiz(newsArticleTitle.textContent);
            const wasHidden = newsQuizEditSection.style.display === 'none';
            if (needsQuizNow && wasHidden) {
                const art = NEWS_DATA.find(a => String(a.id) === String(currentArticleId));
                if (art) renderQuizEditor(art);
            }
            newsQuizEditSection.style.display = needsQuizNow ? 'block' : 'none';

            newsEditMetaStatus.textContent = 'Đang gõ...';
            clearTimeout(titleSaveTimer);
            titleSaveTimer = setTimeout(async () => {
                const newTitle = newsArticleTitle.textContent.trim();
                try {
                    await updateNewsArticleDB(currentArticleId, { title: newTitle });
                    patchLocalArticle(currentArticleId, { title: newTitle });
                    newsEditMetaStatus.textContent = '💾 Đã lưu tiêu đề.';
                } catch (err) {
                    newsEditMetaStatus.textContent = '❌ Lưu thất bại: ' + err.message;
                }
            }, 800);
        });

        // ===== AUTOSAVE: NGÀY ĐĂNG =====
        newsArticleDateEdit.addEventListener('change', async () => {
            if (!isTeacher || currentArticleId === null) return;
            const newDate = newsArticleDateEdit.value;
            if (!newDate) return;
            try {
                await updateNewsArticleDB(currentArticleId, { date: newDate });
                patchLocalArticle(currentArticleId, { date: newDate });
                newsEditMetaStatus.textContent = '💾 Đã lưu ngày đăng.';
            } catch (err) {
                newsEditMetaStatus.textContent = '❌ Lưu thất bại: ' + err.message;
            }
        });

        // ===== CẬP NHẬT ẢNH: dán link .jpg rồi bấm nút =====
        newsEditImageBtn.addEventListener('click', async () => {
            if (!isTeacher || currentArticleId === null) return;
            const url = newsEditImageInput.value.trim();
            if (!url) { alert('Vui lòng dán link ảnh (.jpg) trước khi cập nhật.'); return; }
            newsEditImageBtn.disabled = true;
            const oldLabel = newsEditImageBtn.textContent;
            newsEditImageBtn.textContent = 'Đang lưu...';
            try {
                await updateNewsArticleDB(currentArticleId, { thumb: url });
                patchLocalArticle(currentArticleId, { thumb: url });
                newsArticleImg.src = url;
                newsEditImageBtn.textContent = '✅ Đã cập nhật';
                setTimeout(() => { newsEditImageBtn.textContent = oldLabel; newsEditImageBtn.disabled = false; }, 1300);
            } catch (err) {
                alert('Cập nhật ảnh thất bại: ' + err.message);
                newsEditImageBtn.textContent = oldLabel;
                newsEditImageBtn.disabled = false;
            }
        });

        // ===== AUTOSAVE: NỘI DUNG BÀI (contenteditable) + nút In đậm =====
        let contentSaveTimer = null;
        newsArticleText.addEventListener('input', () => {
            if (!isTeacher || currentArticleId === null) return;
            newsEditContentStatus.textContent = 'Đang gõ...';
            clearTimeout(contentSaveTimer);
            contentSaveTimer = setTimeout(async () => {
                const newContent = newsArticleText.innerHTML;
                try {
                    await updateNewsArticleDB(currentArticleId, { content: newContent });
                    patchLocalArticle(currentArticleId, { content: newContent });
                    newsEditContentStatus.textContent = '💾 Đã lưu nội dung.';
                } catch (err) {
                    newsEditContentStatus.textContent = '❌ Lưu thất bại: ' + err.message;
                }
            }, 800);
        });

        newsEditBoldBtn.addEventListener('click', (e) => {
            e.preventDefault();
            newsArticleText.focus();
            document.execCommand('bold');
            newsArticleText.dispatchEvent(new Event('input')); // kích hoạt autosave ngay sau khi in đậm
        });

        // ===== XÓA BÀI TIN đang mở (trong trang chi tiết) =====
        newsArticleDeleteBtn.addEventListener('click', async () => {
            if (!isTeacher || currentArticleId === null) return;
            const art = NEWS_DATA.find(a => String(a.id) === String(currentArticleId));
            if (!confirm(`Xóa bài tin "${art ? art.title : ''}"? Hành động này không thể hoàn tác.`)) return;
            newsArticleDeleteBtn.disabled = true;
            try {
                await deleteNewsArticleDB(currentArticleId);
                newsArticlePanel.style.display = 'none';
                newsPanel.style.display = 'block';
                await renderNewsCards();
            } catch (err) {
                alert('Xóa bài tin thất bại: ' + err.message);
            } finally {
                newsArticleDeleteBtn.disabled = false;
            }
        });

        // Mở bài báo chi tiết
        function openArticle(article) {
            newsPanel.style.display = 'none';
            newsArticlePanel.style.display = 'block';
            currentArticleId = article.id;

            // [SỬA] Trước đây "đã đọc" được tính ngay khi MỞ bài ra xem — giờ đổi lại: phải
            // DỊCH XONG HẾT mọi câu trong bài (isLast, xem chỗ gọi markNewsArticleCompleted())
            // thì mới được tính "đã đọc" (mới tô xanh + trừ khỏi badge số bài chưa đọc). Mở bài
            // ra xem mà chưa dịch xong thì bài đó vẫn tính là "chưa đọc" như cũ.

            // ----- Tiêu đề -----
            newsArticleTitle.textContent = article.title;
            newsArticleTitle.contentEditable = isTeacher ? 'true' : 'false';
            newsArticleTitle.classList.toggle('news-editable', isTeacher);

            // ----- Ngày đăng: hiển thị thường cho học viên, input ngày cho giảng viên -----
            let dateEl = document.getElementById('news-article-date');
            if (!dateEl) {
                dateEl = document.createElement('div');
                dateEl.id = 'news-article-date';
                dateEl.className = 'news-article-date';
                newsArticleDateEdit.after(dateEl);
            }
            dateEl.textContent = '📅 ' + formatDate(article.date);
            dateEl.style.display = isTeacher ? 'none' : '';
            newsArticleDateEdit.style.display = isTeacher ? 'inline-block' : 'none';
            newsArticleDateEdit.value = article.date;

            // ----- Nút xóa bài (chỉ giảng viên) -----
            newsArticleDeleteBtn.style.display = isTeacher ? 'inline-block' : 'none';
            newsEditMetaStatus.textContent = '';

            // ----- Ảnh + khung dán link ảnh mới -----
            newsArticleImg.src = article.thumb;
            newsArticleImg.alt = article.title;
            newsEditImageBar.style.display = isTeacher ? 'flex' : 'none';
            newsEditImageInput.value = article.thumb;

            // ----- Nội dung bài + thanh công cụ (In đậm) -----
            // [MỚI] Với HỌC VIÊN: bọc từng từ tiếng Anh trong đoạn tin bằng "tappable-word"
            // để bấm vào là tra nghĩa được, giống hệt phần "Luyện dịch từng câu" bên dưới.
            // Với GIẢNG VIÊN: vẫn giữ nguyên content THÔ (không bọc span) vì khung này đang
            // contentEditable — nếu bọc span vào sẽ làm rối lúc gõ/sửa bài và có nguy cơ lưu
            // nhầm các thẻ <span class="tappable-word"> lẫn vào nội dung gốc trên Supabase.
            const readingHtml = window.LDDNewsContent ? window.LDDNewsContent.clean(article.content) : article.content;
            newsArticleText.innerHTML = isTeacher ? readingHtml : wrapWordsForTapHtml(readingHtml);
            newsArticleText.contentEditable = isTeacher ? 'true' : 'false';
            newsArticleText.classList.toggle('news-editable', isTeacher);
            // data-vocab-context/data-vocab-source: dùng chung cơ chế đang có sẵn trong
            // handleWordTap() (xem "[data-vocab-context]" ở dưới) để AI tra nghĩa hiểu đúng
            // ngữ cảnh cả bài, và để lưu vào "Từ vựng của tôi" kèm đúng tên nguồn bài đọc.
            newsArticleText.dataset.vocabContext = articleHtmlToPlainText(readingHtml);
            newsArticleText.dataset.vocabSource = article.title || '';
            newsEditToolbar.style.display = isTeacher ? 'flex' : 'none';
            newsEditContentStatus.textContent = '';

            // Khởi tạo khung luyện dịch từng câu cho bài tin này
            initTranslateSection(article);

            // ----- Trắc nghiệm: học viên làm bài / giảng viên chỉnh sửa + thấy đáp án -----
            // [MỚI] Bài có chữ "level 1" trong tiêu đề (tin cơ bản) sẽ ẨN khung trắc nghiệm.
            // Các bài KHÔNG có "level 1" (level 2, level 3...) mới cần phần trắc nghiệm này.
            const needsQuiz = newsTitleNeedsQuiz(article.title);
            if (isTeacher) {
                newsQuizSection.style.display = 'none';
                newsQuizEditSection.style.display = needsQuiz ? 'block' : 'none';
                if (needsQuiz) renderQuizEditor(article);
            } else {
                newsQuizSection.style.display = needsQuiz ? 'block' : 'none';
                newsQuizEditSection.style.display = 'none';
                if (needsQuiz) renderStudentQuiz(article);
            }
        }

        // ===================================================================
        // ===== TRA TỪ NHANH (AI) + TỪ VỰNG CÁ NHÂN CỦA HỌC VIÊN ===========
        // Trong lúc luyện dịch từng câu, học viên chạm vào 1 từ để:
        //   1) Gọi AI tra: loại từ + nghĩa + cách dùng + ví dụ đơn giản Anh-Việt
        //   2) Hiện thông báo (toast) + TỰ ĐỘNG lưu từ đó vào danh sách từ vựng
        //      riêng của học viên (bảng "user_vocabulary" trên Supabase) —
        //      danh sách này nằm trong 1 folder con của tab "Từ vựng" và
        //      không bị mất khi tải lại trang. Bài đọc cũng tự nhớ những từ
        //      đã được lưu (tô sáng lại) sau khi tải lại trang.
        //   3) Không lưu trùng 1 từ, TRỪ khi nghĩa hoặc loại từ của lần chạm
        //      đó khác với các lần trước.
        // (Xem file "user_vocabulary_setup.sql" đi kèm để tạo bảng trên Supabase.)
        // ===================================================================

        let myVocabList = [];             // từ vựng cá nhân đã tải từ Supabase (của học viên đang đăng nhập)
        let myVocabNormSet = new Set();   // tập hợp từ (đã chuẩn hóa) để tô sáng nhanh trong bài đọc
        let myVocabLoadedForUser = null;  // userId đã tải xong — tránh gọi Supabase lặp lại không cần thiết
        let lookupHistoryNormSet = new Set(); // từ đã tra ở mọi khu vực, tách riêng khỏi kho từ vựng
        let lookupHistoryLoadedForUser = null;
        // Deduplicate concurrent loads so opening the vocabulary panel and another study area
        // cannot issue the same Supabase requests twice.
        let myVocabLoadPromise = null;
        let myVocabLoadingUserId = null;
        let lookupHistoryLoadPromise = null;
        let lookupHistoryLoadingUserId = null;
        // Listening stage 1 reads the signed-in student's own bank through the existing client.
        // Keep only a per-user word cache in RAM; never expose the Supabase client or credentials.
        let listeningVocabCache = null;
        window.LDDListeningVocab = {
            async getWords(refresh = false) {
                const userId = currentUserId;
                if (!userId) return { userId: null, words: [] };
                if (!refresh && myVocabLoadedForUser === userId) {
                    return { userId, words: myVocabList.map(row => row.word) };
                }
                if (!refresh && listeningVocabCache?.userId === userId) {
                    return { userId, words: listeningVocabCache.words.slice() };
                }
                const { data, error } = await sb.from('user_vocabulary')
                    .select('word').eq('user_id', userId).limit(1000);
                if (error) throw error;
                const words = (data || []).map(row => row.word);
                listeningVocabCache = { userId, words };
                return { userId, words: words.slice() };
            }
        };

        let wordLookupSeq = 0;            // chống việc chạm từ khác trong lúc AI đang trả lời từ trước

        // [MỚI] BÀI KIỂM TRA TỪ VỰNG HÀNG TUẦN — theo dõi từ nào đã "đã học" (kiểm đúng liên
        // tiếp 3 lần) để: (1) tô xanh lá trong "Kho từ vựng của tôi", (2) tô VÀNG (thay vì xanh
        // lá mặc định) khi gặp lại từ đó trong lúc đọc bài ở nơi khác.
        let vocabWordProgressMap = {};     // vocab_id (string) -> { attempts, correct_streak, learned }
        let vocabLearnedNormSet = new Set(); // các từ (đã chuẩn hoá) đã "đã học" — dùng tô vàng khi gặp lại

        // Chuẩn hóa 1 từ để so sánh/lưu (chữ thường, bỏ khoảng trắng thừa)
        function normalizeWord(w) {
            return String(w || '').toLowerCase().trim();
        }

        function rebuildVocabNormSet() {
            myVocabNormSet = new Set(myVocabList.map(v => normalizeWord(v.word_norm || v.word)));
        }

        function rebuildVocabLearnedSet() {
            const learned = new Set();
            myVocabList.forEach(v => {
                const progress = vocabWordProgressMap[String(v.id)];
                if (progress && progress.learned) learned.add(normalizeWord(v.word_norm || v.word));
            });
            vocabLearnedNormSet = learned;
        }

        // Tải toàn bộ từ vựng cá nhân của học viên đang đăng nhập
        async function loadMyVocabulary(userId) {
            const targetUserId = userId || currentUserId;
            if (!targetUserId) { myVocabList = []; return; }
            try {
                const { data, error } = await sb
                    .from('user_vocabulary')
                    .select('*')
                    .eq('user_id', targetUserId)
                    .order('created_at', { ascending: false });
                if (error) throw error;
                // A late response from a previous login must never replace the new account's words.
                if (currentUserId !== targetUserId) return;
                myVocabList = data || [];
            } catch (err) {
                if (currentUserId === targetUserId) myVocabList = [];
                console.error('Lỗi khi tải từ vựng cá nhân:', err.message);
            }
        }

        // Tải lịch sử tra từ theo từng tài khoản. Phân trang để không bị giới hạn
        // mặc định của Data API khi học viên có nhiều từ đã tra.
        async function loadWordLookupHistory() {
            const userId = currentUserId;
            if (!userId) {
                lookupHistoryNormSet = new Set();
                lookupHistoryLoadedForUser = null;
                return;
            }
            if (lookupHistoryLoadedForUser === userId) return;
            // Keep any lookup recorded while this background pagination is in flight.
            const loaded = new Set(lookupHistoryNormSet);
            let from = 0;
            const pageSize = 1000;
            while (true) {
                const { data, error } = await sb
                    .from('user_word_lookup_history')
                    .select('word_norm')
                    .eq('user_id', userId)
                    .order('word_norm', { ascending: true })
                    .range(from, from + pageSize - 1);
                if (error) throw error;
                (data || []).forEach(row => {
                    const norm = normalizeWord(row.word_norm);
                    if (norm) loaded.add(norm);
                });
                if (!data || data.length < pageSize) break;
                from += pageSize;
            }
            if (currentUserId !== userId) return;
            lookupHistoryNormSet = loaded;
            lookupHistoryLoadedForUser = userId;
        }

        // Tải lịch sử tra từ ở nền; không để lịch sử (có thể phải phân trang) chặn giao diện.
        function startWordLookupHistoryLoad(userId) {
            if (!userId || lookupHistoryLoadedForUser === userId) return;
            if (lookupHistoryLoadPromise && lookupHistoryLoadingUserId === userId) return lookupHistoryLoadPromise;

            lookupHistoryLoadingUserId = userId;
            const pending = loadWordLookupHistory()
                .then(() => {
                    if (currentUserId === userId) markKnownWordsInDom();
                })
                .catch(error => {
                    if (currentUserId === userId) {
                        lookupHistoryNormSet = new Set();
                        lookupHistoryLoadedForUser = null;
                    }
                    console.warn('[LDD word history] Background load failed:', error?.message || error);
                })
                .finally(() => {
                    if (lookupHistoryLoadPromise === pending) {
                        lookupHistoryLoadPromise = null;
                        lookupHistoryLoadingUserId = null;
                    }
                });
            lookupHistoryLoadPromise = pending;
            return pending;
        }

        // Ghi nhận một từ đã tra mà không tự động thêm nghĩa vào "Từ vựng của tôi".
        // Cách này giữ nguyên quy tắc tra trong đề thi là chỉ tra, không phát sinh mục từ/điểm.
        async function recordWordLookupHistory(rawWord) {
            const userId = currentUserId;
            const word = String(rawWord || '').trim();
            const norm = normalizeWord(word);
            if (!userId || !norm || norm.length > 80 || word.length > 80) return false;
            lookupHistoryNormSet.add(norm);
            markKnownWordsInDom();
            if (currentUserId !== userId) return false;
            try {
                const { error } = await sb.from('user_word_lookup_history').upsert({
                    user_id: userId,
                    word,
                    word_norm: norm,
                    last_looked_up_at: new Date().toISOString()
                }, { onConflict: 'user_id,word_norm' });
                if (error) throw error;
                return true;
            } catch (error) {
                console.warn('[LDD word history] Could not persist lookup:', error?.message || error);
                return false;
            }
        }

        // Chỉ tải lại khi đổi tài khoản. Danh sách từ được vẽ ngay sau truy vấn chính;
        // tiến độ tải tiếp theo, còn lịch sử tra từ chạy nền và không chặn việc mở panel.
        async function ensureMyVocabLoaded() {
            const requestedUser = currentUserId;
            if (!requestedUser) {
                myVocabList = [];
                myVocabNormSet = new Set();
                myVocabLoadedForUser = null;
                vocabWordProgressMap = {};
                vocabLearnedNormSet = new Set();
                lookupHistoryNormSet = new Set();
                lookupHistoryLoadedForUser = null;
                myVocabRenderDirty = true;
                markKnownWordsInDom();
                return;
            }
            if (myVocabLoadedForUser === requestedUser) {
                startWordLookupHistoryLoad(requestedUser);
                return;
            }
            if (myVocabLoadPromise && myVocabLoadingUserId === requestedUser) {
                await myVocabLoadPromise;
                return;
            }
            const loadingUser = requestedUser;
            const pending = (async function () {
                myVocabList = [];
                myVocabNormSet = new Set();
                lookupHistoryNormSet = new Set();
                lookupHistoryLoadedForUser = null;
                vocabWordProgressMap = {};
                vocabLearnedNormSet = new Set();
                myVocabRenderDirty = true;
                markKnownWordsInDom();

                // Paint the main word bank as soon as its primary query returns.
                await loadMyVocabulary(loadingUser);
                if (currentUserId !== loadingUser) return;
                rebuildVocabNormSet();
                if (myVocabPanel && myVocabPanel.style.display !== 'none') {
                    await renderMyVocabPanel();
                }

                // Lookup history paginates independently; start it without waiting.
                startWordLookupHistoryLoad(loadingUser);
                await loadVocabWordProgress(loadingUser);
                if (currentUserId !== loadingUser) return;
                rebuildVocabLearnedSet();
                refreshMyVocabRenderedProgress();
                myVocabLoadedForUser = loadingUser;
                updateMyVocabPronBadge();
                markKnownWordsInDom();
            })();
            myVocabLoadPromise = pending;
            myVocabLoadingUserId = loadingUser;
            try { await pending; }
            finally {
                if (myVocabLoadPromise === pending) {
                    myVocabLoadPromise = null;
                    myVocabLoadingUserId = null;
                }
            }
        }



        // [MỚI] Tải tiến độ học từng từ (bảng "vocab_word_progress") của học viên đang đăng
        // nhập, rồi dựng lại "vocabLearnedNormSet" (dùng để tô VÀNG khi gặp lại từ đã học).
        // ⚠️ CẦN TẠO BẢNG "vocab_word_progress" TRÊN SUPABASE TRƯỚC — xem SQL đầy đủ trong chú
        // thích ngay phía trên hàm checkVocabWeeklyTestState() bên dưới.
        async function loadVocabWordProgress(userId) {
            const targetUserId = userId || currentUserId;
            vocabWordProgressMap = {};
            vocabLearnedNormSet = new Set();
            if (!targetUserId) return;
            try {
                const { data, error } = await sb
                    .from('vocab_word_progress')
                    .select('vocab_id, attempts, correct_streak, learned, pron_score, pron_tier_required, pron_passed_count, pron_first_checked, pron_bonus_points')
                    .eq('user_id', targetUserId);
                if (error) throw error;
                // Ignore responses that arrive after the learner has switched accounts.
                if (currentUserId !== targetUserId) return;
                (data || []).forEach(row => { vocabWordProgressMap[String(row.vocab_id)] = row; });
                myVocabList.forEach(v => {
                    const p = vocabWordProgressMap[String(v.id)];
                    if (p && p.learned) vocabLearnedNormSet.add(normalizeWord(v.word_norm || v.word));
                });
            } catch (err) {
                if (currentUserId === targetUserId) {
                    vocabWordProgressMap = {};
                    vocabLearnedNormSet = new Set();
                }
                console.error('Lỗi khi tải tiến độ học từ vựng (có thể do bảng "vocab_word_progress" chưa được tạo):', err.message);
            }
        }

        function isVocabWordLearned(vocabId) {
            const p = vocabWordProgressMap[String(vocabId)];
            return !!(p && p.learned);
        }

        // Một điểm đọc hợp lệ (kể cả 0%) là bằng chứng từ đã được chấm.
        // Chỉ xét tiến độ của tài khoản đang đăng nhập; nhiều nghĩa của cùng một từ
        // có thể tạo các vocab_id khác nhau nhưng không nên bắt đọc lặp lại.
        function savedPronunciationScore(progress) {
            if (!progress || progress.pron_score === null || progress.pron_score === undefined || progress.pron_score === '') return null;
            const score = Number(progress.pron_score);
            return Number.isFinite(score) && score >= 0 && score <= 100 ? score : null;
        }
        function recordedPronunciationForWord(wordNorm) {
            const norm = normalizeWord(wordNorm);
            const match = myVocabList.find(v =>
                normalizeWord(v.word_norm || v.word) === norm &&
                savedPronunciationScore(vocabWordProgressMap[String(v.id)]) !== null);
            if (!match) return null;
            return { id: match.id, score: savedPronunciationScore(vocabWordProgressMap[String(match.id)]) };
        }
        function isVocabWordPronounced(vocabId) {
            const entry = myVocabList.find(v => String(v.id) === String(vocabId));
            return entry
                ? recordedPronunciationForWord(entry.word_norm || entry.word) !== null
                : savedPronunciationScore(vocabWordProgressMap[String(vocabId)]) !== null;
        }

        // [MỚI] Badge số hiện trên thẻ "⭐ Từ vựng của tôi" (ở màn hình chọn mục "Từ vựng"),
        // đếm số từ CHƯA từng được chấm phát âm — dù từ đó đã "đã học" hay chưa.
        const myVocabFolderBadgeEl = document.getElementById('myvocab-folder-badge');
        function updateMyVocabPronBadge() {
            const card = document.getElementById('myvocab-folder-card');
            if (card) {
                let progress = card.querySelector('.ldd-vocab-card-progress');
                if (!progress) {
                    progress = document.createElement('span');
                    progress.className = 'ldd-vocab-card-progress';
                    progress.setAttribute('aria-live', 'polite');
                    (card.querySelector('.ldd-vocab-card-copy') || card).appendChild(progress);
                }
                const learned = myVocabList.filter(v => isVocabWordLearned(v.id)).length;
                const label = 'Đã học: ' + learned + '/' + myVocabList.length + ' từ';
                if (progress.textContent !== label) progress.textContent = label;
            }
            if (!myVocabFolderBadgeEl) return;
            const n = myVocabList.filter(v => !isVocabWordPronounced(v.id)).length;
            if (n > 0) {
                myVocabFolderBadgeEl.textContent = n > 99 ? '99+' : String(n);
                myVocabFolderBadgeEl.style.display = 'inline-flex';
            } else {
                myVocabFolderBadgeEl.style.display = 'none';
            }
        }

        // Kiểm tra 1 từ (cùng nghĩa + cùng loại từ) đã có trong danh sách chưa
        function vocabDuplicateExists(wordNorm, meaning, wordType) {
            const m = (meaning || '').trim().toLowerCase();
            const t = (wordType || '').trim().toLowerCase();
            return myVocabList.some(v =>
                normalizeWord(v.word_norm || v.word) === wordNorm &&
                (v.meaning || '').trim().toLowerCase() === m &&
                (v.word_type || '').trim().toLowerCase() === t
            );
        }

        // Lưu 1 từ mới vào Supabase — bỏ qua (không lưu trùng) nếu đã có đúng từ + nghĩa + loại từ này
        async function saveWordToVocab(entry) {
            if (!currentUserId) return { added: false, reason: 'no-login' };
            if (vocabDuplicateExists(entry.wordNorm, entry.meaning, entry.wordType)) {
                return { added: false, reason: 'duplicate' };
            }
            const payload = {
                user_id: currentUserId,
                word: entry.word,
                word_norm: entry.wordNorm,
                word_type: entry.wordType || null,
                meaning: entry.meaning || null,
                usage_note: entry.usage || null,
                example_en: entry.exampleEn || null,
                example_vi: entry.exampleVi || null,
                phonetic: entry.phonetic || null,
                source_title: entry.sourceTitle || null
            };
            let { data, error } = await sb
                .from('user_vocabulary')
                .insert(payload)
                .select()
                .single();
            // Nếu bảng user_vocabulary trên Supabase CHƯA có cột "phonetic", thử lưu lại
            // KHÔNG kèm phiên âm để không làm hỏng tính năng lưu từ vựng hiện có.
            // Lưu ý: Supabase/PostgREST thường trả mã lỗi "PGRST204" (không tìm thấy cột
            // trong schema cache) cho trường hợp này — KHÔNG phải mã Postgres gốc "42703"
            // như bản trước đã bắt nhầm — nên ở đây kiểm tra cả 2 mã, cộng thêm kiểm tra
            // theo nội dung thông báo lỗi để chắc chắn bắt được, dù Supabase đổi mã lỗi.
            const isMissingPhoneticColumn = error && (
                error.code === 'PGRST204' ||
                error.code === '42703' ||
                /phonetic/i.test(error.message || '') ||
                /schema cache/i.test(error.message || '')
            );
            if (isMissingPhoneticColumn) {
                delete payload.phonetic;
                ({ data, error } = await sb.from('user_vocabulary').insert(payload).select().single());
            }
            if (error) {
                if (error.code === '23505') return { added: false, reason: 'duplicate' }; // trùng do ràng buộc unique trên DB
                throw error;
            }
            myVocabList.unshift(data);
            myVocabRenderDirty = true;
            renderProfileAchievements(); // [MỚI] cập nhật ngay điểm chuyên cần, không cần đợi mở hồ sơ
            return { added: true, entry: data };
        }

        // Xóa 1 từ khỏi danh sách từ vựng cá nhân
        async function deleteVocabEntry(id) {
            const { error } = await sb
                .from('user_vocabulary')
                .delete()
                .eq('id', id)
                .eq('user_id', currentUserId);
            if (error) throw error;
            myVocabList = myVocabList.filter(v => v.id !== id);
            myVocabRenderDirty = true;
        }

        // Bọc mỗi từ tiếng Anh trong câu bằng <span class="tappable-word"> để học viên chạm vào tra nghĩa.
        // Giữ nguyên dấu câu/khoảng trắng xung quanh; chỉ chuỗi có chứa chữ cái mới được bọc lại.
        function wrapWordsForTap(sentence) {
            const tokens = String(sentence || '').split(/(\s+)/);
            return tokens.map(token => {
                if (!token || /^\s+$/.test(token)) return escapeHtmlNews(token);
                const m = token.match(/^([^a-zA-Z']*)([a-zA-Z][a-zA-Z'-]*)([^a-zA-Z']*)$/);
                if (!m) return escapeHtmlNews(token);
                const [, lead, core, trail] = m;
                const norm = normalizeWord(core);
                // [MỚI] Từ đã "đã học" (streak 3 lần đúng) -> tô VÀNG; từ đã lưu nhưng chưa
                // "đã học" -> giữ nguyên tô xanh lá mặc định (known-word).
                const knownCls = myVocabNormSet.has(norm) ? ' known-word' : '';
                const learnedCls = vocabLearnedNormSet.has(norm) ? ' word-learned' : '';
                const safeCore = escapeHtmlNews(core);
                return escapeHtmlNews(lead) +
                    `<span class="tappable-word${knownCls}${learnedCls}" data-word="${safeCore}">${safeCore}</span>` +
                    escapeHtmlNews(trail);
            }).join('');
        }

        // Giống wrapWordsForTap ở trên, nhưng dùng cho nội dung có thể chứa sẵn vài thẻ
        // HTML đơn giản (vd: "<br><br>" để xuống dòng trong đoạn văn/câu chuyện).
        // Chỉ phần VĂN BẢN mới được bọc lại để tra từ; các thẻ HTML được giữ nguyên,
        // không bị escape thành chữ.
        function wrapWordsForTapHtml(html) {
            const parts = String(html || '').split(/(<[^>]+>)/g);
            return parts.map(part => (/^<[^>]+>$/.test(part) ? part : wrapWordsForTap(part))).join('');
        }

        // Cập nhật lại lớp "known-word"/"word-learned" trên các từ đang hiển thị, không cần
        // render lại toàn bộ câu. Dùng chung cho mọi khu vực có từ tappable (Tin ngắn,
        // THCS/THPT: Dịch câu, Câu chuyện...).
        function markKnownWordsInDom() {
            const known = new Set([...myVocabNormSet, ...lookupHistoryNormSet]);
            document.querySelectorAll('.tappable-word').forEach(el => {
                const norm = normalizeWord(el.dataset.word || el.textContent);
                el.classList.toggle('known-word', known.has(norm));
                el.classList.toggle('word-learned', vocabLearnedNormSet.has(norm));
            });
            document.dispatchEvent(new CustomEvent('ldd:known-words-changed', {
                detail: {
                    knownWords: Array.from(known),
                    learnedWords: Array.from(vocabLearnedNormSet)
                }
            }));
        }

        // Gọi AI tra nghĩa 1 từ, dựa theo ngữ cảnh câu đang dịch
        async function fetchWordInfo(word, contextSentence, strictValidation = false) {
            const safeWord = word.replace(/"/g, '\\"');
            const safeContext = (contextSentence || '').replace(/"/g, '\\"');
            const strictRule = strictValidation
                ? 'Hãy kiểm tra nghiêm ngặt xem CHÍNH XÁC toàn bộ chuỗi được nhập có phải là từ hoặc cụm từ tiếng Anh được viết đúng chính tả và có nghĩa thực sự hay không. ' +
                  'Nếu là tiếng Việt (kể cả tiếng Việt không dấu như "xin chao", "cam on"), chứa từ tiếng Việt xen tiếng Anh, lỗi đánh máy như "helo", "appple", từ tự chế, hoặc một nhóm từ tiếng Anh không tạo thành cụm có nghĩa, PHẢI trả về duy nhất {"found":false}. ' +
                  'Không được tự sửa chính tả, đoán ý người dùng, dịch từ tiếng Việt hay bịa ra nghĩa. ' +
                  'Vẫn chấp nhận từ ghép, cụm động từ và dạng viết có dấu nháy hoặc gạch nối hợp lệ như "don\'t", "well-being", "take care of". '
                : '';
            const prompt = 'Bạn là từ điển Anh-Việt dành cho học viên Việt Nam mới bắt đầu học tiếng Anh. Hỗ trợ cả từ đơn, cụm động từ và cụm từ cố định; hãy dịch cả cụm như một đơn vị nghĩa. ' +
                'Học viên muốn tra từ hoặc cụm từ "' + safeWord + '" trong ngữ cảnh tiếng Anh sau: "' + safeContext + '". ' +
                strictRule +
                'Chỉ trả lời bằng JSON hợp lệ, không thêm chữ nào khác, đúng định dạng: ' +
                '{"found": true, ' +
                '"phonetic": "phiên âm IPA (Anh-Anh hoặc Anh-Mỹ đều được) của riêng từ \\"' + safeWord + '\\", không kèm dấu gạch chéo, ví dụ: ˈwɔːtər", ' +
                '"wordType": "loại từ bằng tiếng Việt, ví dụ: danh từ / động từ / tính từ / trạng từ / giới từ / liên từ...", ' +
                '"meaning": "nghĩa tiếng Việt ngắn gọn, đúng với ngữ cảnh của câu trên", ' +
                '"usage": "một câu ngắn giải thích cách dùng từ này (khi nào dùng, hay đi kèm giới từ/cấu trúc gì)", ' +
                '"exampleEn": "một câu ví dụ tiếng Anh đơn giản, khác với câu ở trên, có dùng từ này", ' +
                '"exampleVi": "bản dịch tiếng Việt của câu ví dụ trên"}. ' +
                'Nếu đây không phải là từ hoặc cụm từ tiếng Anh có nghĩa (ví dụ tên riêng, số, ký tự lạ) thì chỉ trả về {"found": false}.';
            return callAIJSON(prompt);
        }

        // --- Toast thông báo nhỏ, tự biến mất sau vài giây ---
        function showVocabToast(message, type) {
            const container = document.getElementById('app-toast-container');
            if (!container) return;
            const el = document.createElement('div');
            el.className = 'app-toast' + (type ? ' app-toast-' + type : '');
            el.textContent = message;
            container.appendChild(el);
            requestAnimationFrame(() => el.classList.add('show'));
            setTimeout(() => {
                el.classList.remove('show');
                setTimeout(() => el.remove(), 300);
            }, 3200);
        }

        // --- Khung (popup) hiện nghĩa của từ khi chạm vào ---
        const wordLookupPopup     = document.getElementById('word-lookup-popup');
        const wordLookupWordEl    = document.getElementById('word-lookup-word');
        const wordLookupPhoneticEl = document.getElementById('word-lookup-phonetic');
        const wordLookupSpeakBtn  = document.getElementById('word-lookup-speak-btn');
        const wordLookupBody     = document.getElementById('word-lookup-body');
        const wordLookupCloseBtn = document.getElementById('word-lookup-close');

        // ===================================================================
        // ===== [MỚI] CHẤM PHÁT ÂM BẰNG CLOUDFLARE WORKERS AI ==============
        // Dùng chung cho: (1) khung "tra từ" bắt buộc đọc, (2) bước đọc bắt buộc trong bài
        // kiểm tra từ vựng hàng tuần. Quy trình: ghi âm ngắn (~2.6 giây) bằng MediaRecorder ->
        // gửi lên Edge Function "cloudflare-pronounce-score" (chuyển giọng nói thành văn bản
        // bằng model Whisper của Cloudflare Workers AI rồi so khớp với từ mục tiêu) -> nhận về
        // điểm 0-100%.
        //
        // ⚠️ CẦN TẠO/CHỈNH SỬA TRÊN SUPABASE + CLOUDFLARE TRƯỚC KHI DÙNG — xem hướng dẫn triển
        // khai đầy đủ (SQL + code Edge Function + cách lấy Account ID/API Token Cloudflare)
        // trong tài liệu bàn giao đi kèm.
        //
        //   alter table vocab_word_progress
        //     add column if not exists pron_score numeric,
        //     add column if not exists pron_tier_required smallint,
        //     add column if not exists pron_passed_count smallint not null default 0,
        //     add column if not exists pron_first_checked boolean not null default false;
        //
        //   create table if not exists cloudflare_speech_usage (
        //     usage_date date primary key,
        //     request_count integer not null default 0,
        //     updated_at timestamptz not null default now()
        //   );
        //   alter table cloudflare_speech_usage enable row level security;
        //   -- Không cần policy: chỉ Edge Function (dùng service role) mới đọc/ghi bảng này.
        // ===================================================================

        function isMicRecordingSupported() {
            return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
        }

        // Ghi âm tối đa maxMs mili-giây (mặc định ~2.6s — đủ cho 1-2 từ tiếng Anh), tự dừng và
        // trả về { blob, mimeType }. Từ chối (reject) nếu không xin được quyền micro/không có mic.
        function recordShortClip(maxMs, onReady) {
            return new Promise((resolve, reject) => {
                navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
                    try {
                        let mimeType = '';
                        if (window.MediaRecorder && MediaRecorder.isTypeSupported) {
                            if (MediaRecorder.isTypeSupported('audio/webm')) mimeType = 'audio/webm';
                            else if (MediaRecorder.isTypeSupported('audio/mp4')) mimeType = 'audio/mp4';
                        }
                        const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
                        const chunks = [];
                        let done = false;
                        let timer = null;
                        rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
                        rec.onerror = (e) => {
                            if (done) return;
                            done = true;
                            clearTimeout(timer);
                            stream.getTracks().forEach(t => t.stop());
                            reject((e && e.error) || new Error('recorder-error'));
                        };
                        rec.onstop = () => {
                            if (done) return;
                            done = true;
                            clearTimeout(timer);
                            stream.getTracks().forEach(t => t.stop());
                            resolve({ blob: new Blob(chunks, { type: rec.mimeType || mimeType || 'audio/webm' }), mimeType: rec.mimeType || mimeType || 'audio/webm' });
                        };
                        rec.onstart = () => {
                            if (done) return;
                            if (onReady) onReady();
                            timer = setTimeout(() => { try { if (rec.state !== 'inactive') rec.stop(); } catch (err) {} }, maxMs || 2600);
                        };
                        rec.start();
                    } catch (err) {
                        stream.getTracks().forEach(t => t.stop());
                        reject(err);
                    }
                }).catch(reject);
            });
        }

        function blobToBase64(blob) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () => {
                    const result = String(reader.result || '');
                    const idx = result.indexOf(',');
                    resolve(idx >= 0 ? result.slice(idx + 1) : result);
                };
                reader.onerror = () => reject(reader.error || new Error('read-error'));
                reader.readAsDataURL(blob);
            });
        }

        const CLOUDFLARE_PRONOUNCE_FUNCTION_URL = `${SUPABASE_URL}/functions/v1/cloudflare-pronounce-score`;

        // Những từ đã được báo cáo sẽ chuyển sang Azure trong các luồng Whisper.
        // Chỉ cache dương tính; từ chưa báo cáo luôn được kiểm tra lại để nhận report mới từ học viên khác.
        const reportedWhisperAzureCache = new Map();
        function reportedWhisperWordNorm(word) {
            return String(word || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
        }
        async function isReportedWhisperWordForAzure(word) {
            const norm = reportedWhisperWordNorm(word);
            if (!norm) return false;
            const cachedAt = reportedWhisperAzureCache.get(norm);
            if (cachedAt && Date.now() - cachedAt < 60000) return true;
            const { data, error } = await sb.from('whisper_word_exclusions')
                .select('word_norm').eq('word_norm', norm).eq('active', true).maybeSingle();
            if (error) throw new Error('Không tải được danh sách từ báo cáo. Không gửi từ này qua Whisper; hãy thử lại.');
            if (data) {
                reportedWhisperAzureCache.set(norm, Date.now());
                return true;
            }
            reportedWhisperAzureCache.delete(norm);
            return false;
        }
        function markReportedWhisperWordForAzure(word) {
            const norm = reportedWhisperWordNorm(word);
            if (norm) reportedWhisperAzureCache.set(norm, Date.now());
        }
        function encodeAzureWordWav(audio) {
            if (!audio || !Number.isFinite(audio.duration) || audio.duration < 0.35 || audio.duration > 25)
                throw new Error('Ghi âm từ quá ngắn hoặc quá dài để Azure chấm.');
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
        async function scoreReportedWordWithAzure(targetWord, audioBase64, mimeType) {
            const { data: sessionData } = await sb.auth.getSession();
            const session = sessionData && sessionData.session;
            if (!session) throw new Error('Vui lòng đăng nhập lại để Azure chấm từ đã báo cáo.');
            const binary = atob(String(audioBase64 || ''));
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
            const recording = new Blob([bytes], { type: mimeType || 'audio/webm' });
            const AudioCtor = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtor) throw new Error('Thiết bị chưa hỗ trợ chuyển ghi âm cho Azure.');
            const context = new AudioCtor();
            let wav;
            try {
                const decoded = await context.decodeAudioData(await recording.arrayBuffer());
                wav = encodeAzureWordWav(decoded);
            } finally {
                await context.close().catch(() => {});
            }
            const wavBase64 = await blobToBase64(wav);
            const response = await fetch(SUPABASE_URL + '/functions/v1/azure-pronounce-sentence', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + session.access_token,
                    'apikey': SUPABASE_ANON_KEY
                },
                body: JSON.stringify({ mode: 'word', word: targetWord, audio: wavBase64, mimeType: 'audio/wav' })
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok || data.error || data.code) {
                const messages = {
                    AZURE_NOT_CONFIGURED: 'Azure chưa sẵn sàng. Vui lòng thử lại sau.',
                    AZURE_LOCAL_MONTHLY_LIMIT: 'Hết hạn mức chấm phát âm Azure tháng này.',
                    AZURE_RATE_LIMIT: 'Azure đang bận. Hãy đợi một chút rồi đọc lại.',
                    UNCERTAIN_SPEECH: 'Azure chưa nghe rõ từ này. Hãy đọc lại gần micro hơn.'
                };
                throw Object.assign(new Error(messages[data.code] || data.error || 'Azure chưa chấm được từ này.'), {
                    code: data.code || 'AZURE_WORD_ERROR'
                });
            }
            if (data.scoring !== 'azure-pronunciation-assessment-word-v1' ||
                !data.transcript || !Number.isFinite(Number(data.score)))
                throw new Error('Azure chưa trả kết quả chấm từ hợp lệ.');
            const rawScore = Math.round(Number(data.pronunciation_score ?? data.score) || 0);
            return {
                score: data.accepted === true ? 100 : Math.min(59, Math.max(0, rawScore)),
                transcript: String(data.transcript || ''),
                provider: 'azure-pronunciation-assessment',
                accepted: data.accepted === true
            };
        }

        async function scorePronunciationCF(targetWord, audioBase64, mimeType) {
            const { data: sessionData } = await sb.auth.getSession();
            const session = sessionData && sessionData.session;
            if (!session) throw new Error('Vui lòng đăng nhập lại.');
            const resp = await fetch(CLOUDFLARE_PRONOUNCE_FUNCTION_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + session.access_token,
                    'apikey': SUPABASE_ANON_KEY
                },
                body: JSON.stringify({ word: targetWord, audio: audioBase64, mimeType })
            });
            const result = await resp.json().catch(() => ({}));
            if (!resp.ok || result.error) {
                throw new Error(result.error || ('Lỗi chấm phát âm (mã ' + resp.status + ')'));
            }
            return result; // { score: 0-100, transcript: '...' }
        }

        // Chạy 1 lượt: từ bình thường dùng Whisper; từ đã có báo cáo có thể được chuyển sang Azure.
        // callbacks: onStart, onProcessing, onTechError(code), onDone(score, transcript).
        // "onTechError" CHỈ dùng cho lỗi kỹ thuật (không có mic/mất mạng/lỗi server) — điểm
        // thấp KHÔNG phải lỗi kỹ thuật, luôn đi vào onDone như bình thường.
        async function runCFPronunciationAttempt(targetWord, callbacks, routeReportedToAzure = false, forceAzure = false) {
            callbacks = callbacks || {};
            if (!isMicRecordingSupported()) { callbacks.onTechError && callbacks.onTechError('unsupported'); return null; }
            let clip;
            try {
                callbacks.onPreparing && callbacks.onPreparing();
                const syllableWords = String(targetWord || '').trim().split(/\s+/).filter(Boolean).length;
                const recordMs = Math.min(8500, 2600 + Math.max(0, syllableWords - 1) * 1050);
                clip = await recordShortClip(recordMs, () => { callbacks.onStart && callbacks.onStart(); });
            } catch (err) {
                const name = err && err.name;
                const code = name === 'NotAllowedError' ? 'denied' : (name === 'NotFoundError' ? 'no-mic' : 'error');
                callbacks.onTechError && callbacks.onTechError(code);
                return null;
            }
            try {
                callbacks.onProcessing && callbacks.onProcessing();
                const base64 = await blobToBase64(clip.blob);
                const routeToAzure = forceAzure || (routeReportedToAzure && await isReportedWhisperWordForAzure(targetWord));
                const result = routeToAzure
                    ? await scoreReportedWordWithAzure(targetWord, base64, clip.mimeType)
                    : await scorePronunciationCF(targetWord, base64, clip.mimeType);
                const score = Math.max(0, Math.min(100, Math.round(Number(result.score) || 0)));
                callbacks.onDone && callbacks.onDone(score, result.transcript || '');
                return { score, transcript: result.transcript || '' };
            } catch (err) {
                console.error('Lỗi khi chấm phát âm (Cloudflare):', err.message);
                callbacks.onTechError && callbacks.onTechError('network');
                return null;
            }
        }

        // [CÓ THỂ CHỈNH] % tối thiểu để 1 lần đọc được tính là "đạt" (dùng cả ở khung tra từ
        // lẫn bước đọc bắt buộc trong bài kiểm tra từ vựng).
        const VOCAB_PRON_PASS_THRESHOLD = 60;

        // Hạng (tier) = số lần đọc ĐẠT còn cần thêm để 1 từ được tính là "đã học", CHỐT dựa
        // trên điểm của LẦN ĐỌC ĐẦU TIÊN của từ đó (không đổi lại ở các lần đọc sau).
        function pronTierForScore(score) {
            if (score < 50) return 3;
            if (score < 75) return 2;
            return 1;
        }

        // [MỚI] Điểm CHĂM CHỈ thưởng thêm dựa trên điểm của LẦN ĐỌC ĐẦU TIÊN (chốt 1 lần duy
        // nhất cho mỗi từ, giống lúc chốt tier — xem pronTierForScore ở trên): <50% -> +0,
        // 50-<75% -> +1, 75-100% -> +2. Cộng thẳng vào điểm chăm chỉ (diligence_score), y hệt
        // cách "điểm thưởng làm lại" (totalRedoBonusPoints) đang được cộng — xem chỗ tính
        // diligenceScore (tìm "pronBonusPoints").
        function pronBonusForScore(score) {
            if (score < 50) return 0;
            if (score < 75) return 1;
            return 2;
        }

        // Lưu 1 lần đọc mới vào tiến độ học từ (vocab_word_progress). Lần đọc ĐẦU TIÊN của mỗi
        // từ sẽ chốt "hạng" (tier) + điểm chăm chỉ thưởng (pron_bonus_points); mọi lần đọc ĐẠT
        // (kể cả lần đầu) đều được cộng dồn vào pron_passed_count (tối đa = tier). "đã học"
        // (learned) chỉ = true khi ĐỦ CẢ 2: đúng liên tiếp VOCAB_TEST_MASTERY_STREAK lần
        // dịch/điền từ VÀ đủ số lần đọc đạt theo tier.
        async function recordPronunciationAttempt(vocabId, score) {
            if (!currentUserId || vocabId == null) return null;
            const key = String(vocabId);
            const prev = vocabWordProgressMap[key] || { attempts: 0, correct_streak: 0, learned: false, pron_score: null, pron_tier_required: null, pron_passed_count: 0, pron_first_checked: false, pron_bonus_points: 0 };
            const isFirst = !prev.pron_first_checked;
            const tier = isFirst ? pronTierForScore(score) : (prev.pron_tier_required || pronTierForScore(score));
            const bonusPoints = isFirst ? pronBonusForScore(score) : (prev.pron_bonus_points || 0);
            const passed = score >= VOCAB_PRON_PASS_THRESHOLD;
            const newPassedCount = Math.min(tier, (prev.pron_passed_count || 0) + (passed ? 1 : 0));
            const newLearned = (prev.correct_streak || 0) >= VOCAB_TEST_MASTERY_STREAK && newPassedCount >= tier;
            const payload = {
                vocab_id: vocabId,
                user_id: currentUserId,
                attempts: prev.attempts || 0,
                correct_streak: prev.correct_streak || 0,
                learned: newLearned,
                pron_score: score,
                pron_tier_required: tier,
                pron_passed_count: newPassedCount,
                pron_first_checked: true,
                pron_bonus_points: bonusPoints,
                last_tested_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            };
            try {
                const { error } = await sb.from('vocab_word_progress').upsert(payload, { onConflict: 'vocab_id' });
                if (error) console.error('Lỗi khi lưu tiến độ phát âm:', error.message);
            } catch (err) {
                console.error('Lỗi ngoại lệ khi lưu tiến độ phát âm:', err.message);
            }
            vocabWordProgressMap[key] = payload;
            if (newLearned) {
                const v = myVocabList.find(x => String(x.id) === key);
                if (v) vocabLearnedNormSet.add(normalizeWord(v.word_norm || v.word));
            }
            renderMyVocabIfOpen();
            markKnownWordsInDom();
            // [MỚI] Cập nhật ngay điểm chăm chỉ (đã cộng pron_bonus_points ở trên) — không cần
            // đợi học viên tự mở lại "Hồ sơ" mới thấy điểm mới, giống cách saveWordToVocab()
            // đang làm khi vừa lưu 1 từ mới.
            renderProfileAchievements();
            return payload;
        }

        // ===== [SỬA - Cloudflare Workers AI] CHẤM PHÁT ÂM khi tra từ =====
        // Trước đây dùng Web Speech API (chỉ đúng/sai, chạy hoàn toàn trên trình duyệt, không
        // hoạt động trên Safari/iOS). Giờ chuyển sang chấm bằng Cloudflare Workers AI (model
        // Whisper, qua Edge Function "cloudflare-pronounce-score"): học viên đọc 1 lần duy nhất
        // là đóng được hộp thoại (dù đạt hay không), điểm % của lần đọc ĐẦU TIÊN quyết định
        // "hạng" (tier) — tức còn cần thêm bao nhiêu lần đọc ĐẠT nữa thì từ đó mới được đánh
        // dấu "đã học" trong bài kiểm tra từ vựng (xem recordPronunciationAttempt bên dưới).
        //
        // Bắt đọc lần đầu ở các hộp thoại tra từ thường, nhưng KHÔNG bắt lại
        // nếu tài khoản đã có điểm đọc cho từ đó (kể cả 0% và các nghĩa khác).
        // Trong bài kiểm tra, tra từ vẫn không bắt dùng micro.
        const wordLookupPronounceRow    = document.getElementById('word-lookup-pronounce-row');
        const wordLookupMicBtn          = document.getElementById('word-lookup-mic-btn');
        const wordLookupPronounceStatus = document.getElementById('word-lookup-pronounce-status');
        let wordLookupPronounceRequired = false; // popup lần mở này có bắt buộc đọc mới đóng được không
        let wordLookupFailedAttempts = 0;
        let wordLookupExcluded = false;
        const wordLookupReportButton = document.createElement('button');
        wordLookupReportButton.type = 'button';
        wordLookupReportButton.className = 'word-lookup-report-btn';
        wordLookupReportButton.textContent = '⚠️ Báo cáo chấm sai';
        wordLookupReportButton.hidden = true;
        if (wordLookupPronounceRow) wordLookupPronounceRow.appendChild(wordLookupReportButton);
        wordLookupReportButton.addEventListener('click', async () => {
            if (wordLookupFailedAttempts < 3 || !wordLookupPronounceWord) return;
            wordLookupReportButton.disabled = true;
            try {
                const { data, error } = await sb.rpc('report_whisper_word', { p_word: wordLookupPronounceWord });
                if (error) throw error;
                wordLookupPronounceDone = true;
                wordLookupReportButton.hidden = true;
                wordLookupPronounceStatus.textContent = '⏭️ Đã báo cáo. Từ này được miễn chấm trên toàn hệ thống.';
                wordLookupPronounceStatus.className = 'word-lookup-pronounce-status word-lookup-pronounce-correct';
                closeWordLookupPopup(true);
            } catch (err) {
                wordLookupReportButton.disabled = false;
                wordLookupPronounceStatus.textContent = '⚠️ Chưa gửi được báo cáo: ' + (err.message || 'Lỗi kết nối.');
            }
        });
        let wordLookupPronounceWord     = '';    // từ cần đọc (chính là từ vừa chạm vào)
        let wordLookupPronounceDone     = false; // đã đọc XONG 1 lần trong lần mở popup này chưa (dù đạt hay không)
        let wordLookupMicBlocked        = false; // trình duyệt không hỗ trợ/từ chối micro/lỗi liên tục -> bỏ chặn
        let wordLookupTechErrorCount    = 0;     // đếm lỗi KỸ THUẬT (mất mạng, lỗi server...), KHÔNG tính điểm thấp là lỗi
        const WL_MAX_TECH_ERRORS = 3;
        let wordLookupPronounceVocabId  = null;  // vocab_id để lưu điểm phát âm (null nếu từ MỚI, chưa lưu vào "Từ vựng của tôi")
        let wordLookupPreviousScore    = null;  // điểm đọc có sẵn của từ, kể cả nếu lưu dưới vocab_id của nghĩa khác
        let wordLookupPendingScore      = null;  // điểm vừa chấm được của từ MỚI, chờ gắn vocab_id sau khi lưu xong (xem runFreshWordLookup)

        // Chỉ xác định bối cảnh nào có thể yêu cầu đọc: điểm đã có hay chưa
        // được kiểm tra riêng bằng recordedPronunciationForWord().
        function wordLookupIsGatedContext(wordEl, norm) {
            // Tra từ ngay trong bài kiểm tra là thao tác được phép: không bắt dùng micro.
            if (wordEl && wordEl.closest && wordEl.closest('.ldd-exam-lookup-word')) return false;
            return true;
        }

        function wordLookupUpdatePronounceUI() {
            if (!wordLookupPronounceRow || !wordLookupMicBtn || !wordLookupPronounceStatus) return;
            if (!wordLookupPronounceRequired) {
                // Từ đã có điểm đọc: micro vẫn dùng được để luyện tự nguyện,
                // nhưng KHÔNG được khóa đóng popup hoặc buộc đọc lại.
                wordLookupPronounceRow.style.display = wordLookupPreviousScore === null ? 'none' : 'flex';
                wordLookupMicBtn.style.display = wordLookupMicBlocked ? 'none' : '';
                wordLookupMicBtn.disabled = wordLookupPronounceDone;
                wordLookupMicBtn.classList.toggle('kf-mic-done', wordLookupPronounceDone);
                if (wordLookupPreviousScore !== null) {
                    const label = wordLookupPronounceDone ? 'Điểm đọc mới' : 'Đã có điểm đọc';
                    wordLookupPronounceStatus.textContent = '📝 ' + label + ': '
                        + Math.round(wordLookupPreviousScore) + '% — không bắt buộc đọc lại.'
                        + (wordLookupMicBlocked ? ' Micro hiện không khả dụng.' : '');
                    wordLookupPronounceStatus.className = 'word-lookup-pronounce-status';
                }
                return;
            }
            // [LƯU Ý] CSS mặc định của .word-lookup-pronounce-row là display:none — phải gán rõ
            // 'flex' (gán '' chỉ xoá override inline chứ không hiện được hàng này lên).
            wordLookupPronounceRow.style.display = 'flex';
            wordLookupMicBtn.classList.remove('kf-mic-listening');
            wordLookupMicBtn.classList.toggle('kf-mic-done', wordLookupPronounceDone);
            // Nếu gặp lỗi không thể khắc phục được (mất mạng nhiều lần, trình duyệt không hỗ
            // trợ ghi âm, bị từ chối quyền mic, không có mic) -> bỏ hẳn yêu cầu đọc, ẩn nút
            // micro, chỉ báo 1 dòng thông báo trung lập, không bắt học viên thử lại vô ích nữa.
            if (wordLookupMicBlocked) {
                wordLookupMicBtn.style.display = 'none';
                wordLookupPronounceStatus.textContent = 'ℹ️ Không thể chấm phát âm lúc này — đã bỏ qua yêu cầu, bạn có thể đóng hộp thoại bình thường.';
                wordLookupPronounceStatus.className = 'word-lookup-pronounce-status';
                return;
            }
            wordLookupMicBtn.style.display = '';
            wordLookupMicBtn.disabled = wordLookupPronounceDone; // đọc xong 1 lần rồi thì khỏi đọc lại (đóng được luôn)
            if (!wordLookupPronounceDone) {
                wordLookupPronounceStatus.textContent = '🎤 Đọc to từ này để đóng hộp thoại.';
                wordLookupPronounceStatus.className = 'word-lookup-pronounce-status';
            }
        }

        if (wordLookupMicBtn) {
            wordLookupMicBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (!wordLookupPronounceWord || wordLookupPronounceDone) return;
                wordLookupMicBtn.disabled = true;
                runCFPronunciationAttempt(wordLookupPronounceWord, {
                    onPreparing: () => {
                        wordLookupPronounceStatus.textContent = '⏳ Đang mở micro — chờ tín hiệu Đang nghe rồi hãy đọc.';
                    },
                    onStart: () => {
                        wordLookupMicBtn.classList.add('kf-mic-listening');
                        wordLookupPronounceStatus.textContent = '🔴 Đang nghe... hãy đọc to "' + wordLookupPronounceWord + '"';
                        wordLookupPronounceStatus.className = 'word-lookup-pronounce-status word-lookup-pronounce-listening';
                    },
                    onProcessing: () => {
                        wordLookupMicBtn.classList.remove('kf-mic-listening');
                        wordLookupPronounceStatus.textContent = '⏳ Đang chấm phát âm...';
                        wordLookupPronounceStatus.className = 'word-lookup-pronounce-status';
                    },
                    onTechError: (code) => {
                        wordLookupMicBtn.classList.remove('kf-mic-listening');
                        wordLookupTechErrorCount++;
                        // Không hỗ trợ ghi âm / bị từ chối quyền mic / không có mic -> học viên
                        // không có cách nào tự khắc phục được, bỏ chặn NGAY.
                        if (code === 'unsupported' || code === 'denied' || code === 'no-mic' || wordLookupTechErrorCount >= WL_MAX_TECH_ERRORS) {
                            wordLookupMicBlocked = true;
                            wordLookupUpdatePronounceUI(); // hiện thông báo "đã bỏ qua" + ẩn nút micro
                            return;
                        }
                        wordLookupMicBtn.disabled = false;
                        wordLookupPronounceStatus.textContent = '⚠️ Có lỗi khi chấm phát âm, hãy bấm micro và thử lại.';
                        wordLookupPronounceStatus.className = 'word-lookup-pronounce-status word-lookup-pronounce-wrong';
                    },
                    onDone: (score) => {
                        wordLookupMicBtn.classList.remove('kf-mic-listening');
                        const passed = score >= VOCAB_PRON_PASS_THRESHOLD;
                        wordLookupPreviousScore = score;
                        if (passed) {
                            wordLookupPronounceDone = true;
                            wordLookupFailedAttempts = 0;
                            wordLookupReportButton.hidden = true;
                        } else {
                            wordLookupFailedAttempts++;
                            wordLookupPronounceDone = false; // cho phép đọc lại trong cùng lượt tra từ
                            wordLookupReportButton.hidden = wordLookupFailedAttempts < 3;
                        }
                        wordLookupPronounceStatus.textContent = passed
                            ? `✅ Đạt (${score}%)! Giờ bạn có thể đóng hộp thoại này.`
                            : `📝 Điểm: ${score}% (chưa đạt) · Lần sai ${wordLookupFailedAttempts}/3. ` +
                              (wordLookupFailedAttempts >= 3 ? 'Bạn có thể báo cáo nếu máy chấm sai.' : 'Hãy thử đọc lại.');
                        wordLookupPronounceStatus.className = 'word-lookup-pronounce-status ' + (passed ? 'word-lookup-pronounce-correct' : 'word-lookup-pronounce-wrong');
                        if (wordLookupPronounceVocabId != null) {
                            recordPronunciationAttempt(wordLookupPronounceVocabId, score);
                        } else {
                            wordLookupPendingScore = score;
                        }
                        wordLookupUpdatePronounceUI();
                        if (!passed) {
                            wordLookupPronounceStatus.textContent = `📝 Điểm: ${score}% (chưa đạt) · Lần sai ${wordLookupFailedAttempts}/3. ` +
                                (wordLookupFailedAttempts >= 3 ? 'Bạn có thể báo cáo nếu máy chấm sai.' : 'Hãy thử đọc lại.');
                        }
                    }
                });
            });
        }

        // force=true dùng nội bộ (vd: học viên bấm "Tra lại") để đóng không cần điều kiện gì.
        function closeWordLookupPopup(force) {
            // [SỬA - Cloudflare Workers AI] Chỉ cần đọc XONG 1 lần (dù đạt hay không) là đóng
            // được — xem wordLookupPronounceDone trong runCFPronunciationAttempt().
            if (!force && wordLookupPronounceRequired && !wordLookupPronounceDone
                && isMicRecordingSupported() && !wordLookupMicBlocked) {
                wordLookupPronounceStatus.textContent = '🎤 Hãy đọc to từ "' + wordLookupPronounceWord + '" để đóng hộp thoại này.';
                wordLookupPronounceStatus.className = 'word-lookup-pronounce-status word-lookup-pronounce-wrong';
                if (window.vocabTap && window.vocabTap.toast) window.vocabTap.toast('🎤 Đọc từ để đóng hộp thoại chú thích nhé!', 'info');
                return;
            }
            if (wordLookupPopup) wordLookupPopup.style.display = 'none';
        }
        if (wordLookupCloseBtn) wordLookupCloseBtn.addEventListener('click', () => closeWordLookupPopup(false));
        if (wordLookupPopup) {
            wordLookupPopup.addEventListener('click', (e) => {
                if (e.target === wordLookupPopup) closeWordLookupPopup(false);
            });
        }

        // Xử lý khi học viên chạm/bấm vào 1 từ trong lúc luyện dịch
        async function handleWordTap(wordEl) {
            const isExamLookup = !!(wordEl && wordEl.closest && wordEl.closest('.ldd-exam-lookup-word'));
            if (!wordLookupPopup || !wordLookupBody || !wordLookupWordEl) return;
            const rawWord = wordEl.dataset.word;
            if (!rawWord) return;
            const norm = normalizeWord(rawWord);

            // Tìm câu ngữ cảnh + tên nguồn: ưu tiên cách cũ dành riêng cho "Tin ngắn",
            // nếu không phải khu vực Tin ngắn thì dùng thuộc tính data-vocab-context /
            // data-vocab-source dùng chung cho các khu vực khác (THCS/THPT: Dịch câu,
            // Câu chuyện...). Nhờ vậy hành vi cũ của Tin ngắn không đổi.
            let contextSentence = rawWord;
            let sourceTitle = '';
            const sentenceHost = wordEl.closest('.news-sentence-en, .news-sentence-history-en');
            if (sentenceHost) {
                contextSentence = sentenceHost.textContent;
                const article = NEWS_DATA.find(a => String(a.id) === String(currentArticleId));
                sourceTitle = article ? article.title : '';
            } else {
                const genericHost = wordEl.closest('[data-vocab-context]');
                if (genericHost) {
                    contextSentence = genericHost.dataset.vocabContext || genericHost.textContent || rawWord;
                    sourceTitle = genericHost.dataset.vocabSource || '';
                }
            }

            wordLookupWordEl.textContent = rawWord;
            wordLookupPopup.style.display = 'flex';
            const lookupToken = ++wordLookupSeq;
            wordLookupPronounceRequired = false;
            wordLookupPreviousScore = null;
            wordLookupUpdatePronounceUI();
            wordLookupBody.innerHTML = '<div class="word-lookup-loading">🔎 Đang kiểm tra lịch sử tra từ...</div>';
            // iOS/Safari: giữ thao tác phát âm TTS đồng bộ với cú chạm trước khi await.
            if (!isExamLookup && typeof window.speakEnglishWord === 'function') window.speakEnglishWord(rawWord);
            await ensureMyVocabLoaded();
            if (lookupToken !== wordLookupSeq || wordLookupPopup.style.display === 'none') return;
            try {
                const { data: excludedRow } = await sb.from('whisper_word_exclusions')
                    .select('word_norm').eq('word_norm', norm).eq('active', true).maybeSingle();
                wordLookupExcluded = !!excludedRow;
            } catch (_) { wordLookupExcluded = false; }

            // QUAN TRỌNG: nếu từ này (không phân biệt hoa/thường) đã có sẵn trong "Từ vựng của
            // tôi" thì lấy sẵn ra đây (tính SỚM hơn vị trí cũ) để vừa biết vocab_id (dùng lưu
            // điểm phát âm) vừa biết từ này đã "đã học" hay chưa (dùng xác định có bắt đọc
            // không — xem wordLookupIsGatedContext).
            const existingEntries = myVocabList.filter(v => normalizeWord(v.word_norm || v.word) === norm);

            // Từ đã có điểm đọc ở BẤT KỲ bài học nào đều không bắt đọc lần nữa.
            // Nếu có nhiều mục từ cùng chữ (khác nghĩa), dùng điểm từ mục đã chấm.
            const recorded = recordedPronunciationForWord(norm);
            wordLookupPronounceRequired = wordLookupIsGatedContext(wordEl, norm) && (recorded === null || (wordLookupExcluded && recorded.score < VOCAB_PRON_PASS_THRESHOLD));
            wordLookupPreviousScore = recorded && !isExamLookup && !(wordLookupExcluded && recorded.score < VOCAB_PRON_PASS_THRESHOLD) ? recorded.score : null;
            wordLookupPronounceWord = rawWord;
            wordLookupPronounceDone = false;
            wordLookupFailedAttempts = 0;
            wordLookupReportButton.hidden = true;
            wordLookupReportButton.disabled = false;
            wordLookupReportButton.textContent = wordLookupExcluded ? '⏭️ Bỏ qua từ này' : '⚠️ Báo cáo chấm sai';
            wordLookupMicBlocked = false;
            wordLookupTechErrorCount = 0;
            wordLookupPendingScore = null;
            wordLookupPronounceVocabId = recorded ? recorded.id : (existingEntries.length > 0 ? existingEntries[0].id : null);
            wordLookupUpdatePronounceUI();
            if (wordLookupExcluded && wordLookupPronounceRequired) {
                wordLookupPronounceRow.style.display = 'flex';
                wordLookupMicBtn.style.display = '';
                wordLookupMicBtn.disabled = false;
                wordLookupPronounceStatus.textContent = '☁️ Từ này đã chuyển sang Azure. Hãy đọc để Azure chấm thay Whisper.';
                wordLookupPronounceStatus.className = 'word-lookup-pronounce-status';
                wordLookupReportButton.hidden = true;
            }

            // Tự động phát âm ngay khi học viên chạm vào từ (gọi NGAY, đồng bộ, không
            // chờ await nào cả — để Safari/iOS vẫn coi đây là hành động trực tiếp của
            // người dùng và cho phép speechSynthesis.speak() chạy). Gọi qua window vì
            // speakEnglishWord được khai báo ở một khối code khác trong file.
            // Trong bài thi, không tự phát TTS làm gián đoạn IELTS Listening.
            // Học viên vẫn có thể chủ động bấm nút loa trong popup nếu muốn.
            // Nút loa 🔊 để học viên bấm nghe lại bất cứ lúc nào trong lúc xem giải thích
            if (wordLookupSpeakBtn) {
                wordLookupSpeakBtn.onclick = () => {
                    if (typeof window.speakEnglishWord === 'function') window.speakEnglishWord(rawWord);
                };
            }
            // Xoá phiên âm của từ tra trước đó trong lúc chờ kết quả mới
            if (wordLookupPhoneticEl) wordLookupPhoneticEl.textContent = '';

            // QUAN TRỌNG: nếu từ này (không phân biệt hoa/thường) đã có sẵn trong
            // "Từ vựng của tôi" — dù đã lưu từ bài đọc nào, cũ hay mới, dù học viên
            // có thoát ra vào lại bao nhiêu lần — thì TUYỆT ĐỐI không gọi AI tra lại
            // và không lưu thêm lần nào nữa. Chỉ hiển thị lại (các) nghĩa đã lưu.
            // (AI trả lời tự do bằng văn bản nên mỗi lần tra có thể ra chữ hơi khác
            //  nhau dù cùng 1 nghĩa — nếu cứ tra lại rồi so khớp chuỗi thì sẽ bị lưu
            //  trùng. Cách chắc chắn nhất là KHÔNG tra lại khi từ đã biết rồi.)
            if (existingEntries.length > 0) {
                void recordWordLookupHistory(rawWord);
                renderKnownWordPopup(rawWord, existingEntries, norm, contextSentence, sourceTitle);
                return;
            }

            await runFreshWordLookup(rawWord, norm, contextSentence, sourceTitle, isExamLookup);
        }

        // API nội bộ cho phần tra từ trong bài kiểm tra (tái dùng popup từ vựng sẵn có).
        window.lddExamLookupWord = handleWordTap;

        // Hiện lại (các) nghĩa đã lưu sẵn của 1 từ đã biết — không gọi AI, không lưu thêm.
        // Có 1 nút phụ để chủ động tra lại, phòng trường hợp từ này thật sự mang nghĩa
        // khác trong câu đang đọc (vd: "book" là danh từ ở bài này nhưng là động từ ở bài khác).
        function renderKnownWordPopup(rawWord, entries, norm, contextSentence, sourceTitle) {
            // Một số từ đã lưu trước khi có tính năng phiên âm sẽ không có sẵn — khi đó
            // cứ để trống, không hiện dòng phiên âm (đã ẩn tự động qua CSS :empty).
            const savedPhonetic = entries.map(e => e.phonetic).find(p => p);
            if (wordLookupPhoneticEl) wordLookupPhoneticEl.textContent = savedPhonetic ? `/${savedPhonetic.replace(/^\/|\/$/g, '')}/` : '';
            wordLookupBody.innerHTML = `
                <div class="word-lookup-known-note">📚 Bạn đã lưu từ này trước đó — không ghi nhận lại.</div>
                ${entries.map(e => `
                    <div class="word-lookup-known-entry">
                        ${e.word_type ? `<div class="word-lookup-tag">${escapeHtmlNews(e.word_type)}</div>` : ''}
                        <div class="word-lookup-meaning">${escapeHtmlNews(e.meaning || '(chưa rõ nghĩa)')}</div>
                        ${e.usage_note ? `<div class="word-lookup-usage"><strong>Cách dùng:</strong> ${escapeHtmlNews(e.usage_note)}</div>` : ''}
                        ${e.example_en ? `<div class="word-lookup-example">
                            <div class="word-lookup-example-en">📌 ${escapeHtmlNews(e.example_en)}</div>
                            <div class="word-lookup-example-vi">→ ${escapeHtmlNews(e.example_vi || '')}</div>
                        </div>` : ''}
                    </div>
                `).join('')}
                <button type="button" class="word-lookup-relookup-btn" id="word-lookup-relookup-btn">🔎 Từ này có nghĩa khác trong câu này? Tra lại</button>
            `;
            const relookupBtn = document.getElementById('word-lookup-relookup-btn');
            if (relookupBtn) {
                relookupBtn.addEventListener('click', () => {
                    runFreshWordLookup(rawWord, norm, contextSentence, sourceTitle, sourceTitle === 'Bài kiểm tra');
                }, { once: true });
            }
        }

        // Mở lại từ trong Kho từ vựng: từ chưa có điểm thì cần đọc một lần;
        // từ đã có điểm chỉ hiện thông tin cũ và cho phép luyện thêm nếu muốn.
        function openMyVocabPracticePopup(vocabId) {
            if (!wordLookupPopup || !wordLookupBody || !wordLookupWordEl) return;
            const entry = myVocabList.find(v => String(v.id) === String(vocabId));
            if (!entry) return;
            const rawWord = entry.word;
            const norm = normalizeWord(entry.word_norm || entry.word);
            const entries = myVocabList.filter(v => normalizeWord(v.word_norm || v.word) === norm);

            ++wordLookupSeq;
            wordLookupWordEl.textContent = rawWord;
            wordLookupPopup.style.display = 'flex';

            const recorded = recordedPronunciationForWord(norm);
            wordLookupPronounceRequired = recorded === null; // đã có điểm thì không bắt đọc lại
            wordLookupPreviousScore = recorded ? recorded.score : null;
            wordLookupPronounceWord = rawWord;
            wordLookupPronounceDone = false;
            wordLookupMicBlocked = false;
            wordLookupTechErrorCount = 0;
            wordLookupPendingScore = null;
            wordLookupPronounceVocabId = recorded ? recorded.id : entry.id;
            wordLookupUpdatePronounceUI();

            if (typeof window.speakEnglishWord === 'function') window.speakEnglishWord(rawWord);
            if (wordLookupSpeakBtn) {
                wordLookupSpeakBtn.onclick = () => {
                    if (typeof window.speakEnglishWord === 'function') window.speakEnglishWord(rawWord);
                };
            }
            if (wordLookupPhoneticEl) wordLookupPhoneticEl.textContent = '';

            renderKnownWordPopup(rawWord, entries, norm, rawWord, entry.source_title || '');
        }

        // Gọi AI tra nghĩa thật (chỉ dùng cho từ CHƯA có trong danh sách, hoặc khi
        // học viên chủ động bấm "Tra lại" để kiểm tra nghĩa khác)
        const examWordLookupCache = new Map(); // RAM-only, không ghi vào bảng user_vocabulary
        async function runFreshWordLookup(rawWord, norm, contextSentence, sourceTitle, readOnlyExam = false) {
            const mySeq = ++wordLookupSeq;
            const cacheKey = norm + '|' + String(contextSentence || '').trim().slice(0, 160);
            wordLookupBody.innerHTML = `<div class="word-lookup-loading">🔎 Đang tra nghĩa từ "${escapeHtmlNews(rawWord)}"...</div>`;

            if (!aiConfigured()) {
                wordLookupBody.innerHTML = '<div class="word-lookup-error">⚠️ Tính năng tra từ chưa được cấu hình (thiếu API key). Vui lòng báo giảng viên.</div>';
                return;
            }

            try {
                const info = (readOnlyExam && examWordLookupCache.has(cacheKey))
                    ? examWordLookupCache.get(cacheKey)
                    : await fetchWordInfo(rawWord, contextSentence, sourceTitle === 'Tra cứu nhanh');
                if (mySeq !== wordLookupSeq) return; // học viên đã chạm từ khác trong lúc chờ

                // Invalid quick searches must return to the editable bird dialog,
                // never save an invented word or force a pronunciation attempt.
                const isInvalidQuickLookup = sourceTitle === 'Tra cứu nhanh' && info &&
                    (info.found !== true || !String(info.meaning || '').trim());
                if (isInvalidQuickLookup) {
                    closeWordLookupPopup(true);
                    document.dispatchEvent(new CustomEvent('ldd:quick-lookup-invalid', {
                        detail: { query: rawWord }
                    }));
                    return;
                }
                if (!info || info.found === false) {
                    wordLookupBody.innerHTML = '<div class="word-lookup-error">Không tìm thấy nghĩa phù hợp cho từ này.</div>';
                    return;
                }

                // Tra từ thành công ở bất kỳ bối cảnh nào (kể cả đề thi chỉ tra cứu)
                // đều được ghi vào lịch sử riêng để tô sáng toàn website.
                void recordWordLookupHistory(rawWord);
                if (readOnlyExam) examWordLookupCache.set(cacheKey, info);
                if (wordLookupPhoneticEl) {
                    const cleanIpa = (info.phonetic || '').replace(/^\/|\/$/g, '').trim();
                    wordLookupPhoneticEl.textContent = cleanIpa ? `/${cleanIpa}/` : '';
                }

                wordLookupBody.innerHTML = `
                    ${info.wordType ? `<div class="word-lookup-tag">${escapeHtmlNews(info.wordType)}</div>` : ''}
                    <div class="word-lookup-meaning">${escapeHtmlNews(info.meaning || '(chưa rõ nghĩa)')}</div>
                    ${info.usage ? `<div class="word-lookup-usage"><strong>Cách dùng:</strong> ${escapeHtmlNews(info.usage)}</div>` : ''}
                    ${info.exampleEn ? `<div class="word-lookup-example">
                        <div class="word-lookup-example-en">📌 ${escapeHtmlNews(info.exampleEn)}</div>
                        <div class="word-lookup-example-vi">→ ${escapeHtmlNews(info.exampleVi || '')}</div>
                    </div>` : ''}
                    ${readOnlyExam ? '<div class="word-lookup-known-note">📘 Tra từ trong bài kiểm tra — không tính vi phạm, không tự động lưu từ.</div>' : '<div class="word-lookup-save-status" id="word-lookup-save-status">💾 Đang lưu vào từ vựng của bạn...</div>'}
                `;
                if (readOnlyExam) return; // chỉ tra nghĩa, không gọi Supabase insert/update

                // Lưu vào danh sách từ vựng cá nhân — vẫn giữ kiểm tra trùng (word_norm +
                // meaning + word_type) làm lưới an toàn cuối cùng, phòng khi AI trả về
                // đúng y hệt nghĩa cũ trong lần tra lại chủ động này.
                let result = { added: false, reason: 'no-login' };
                let saveThrew = false;
                try {
                    result = await saveWordToVocab({
                        word: rawWord,
                        wordNorm: norm,
                        wordType: info.wordType || '',
                        meaning: info.meaning || '',
                        usage: info.usage || '',
                        exampleEn: info.exampleEn || '',
                        exampleVi: info.exampleVi || '',
                        phonetic: (info.phonetic || '').replace(/^\/|\/$/g, '').trim(),
                        sourceTitle
                    });
                } catch (saveErr) {
                    saveThrew = true;
                    console.error('Lỗi khi lưu từ vựng:', saveErr.message);
                }
                rebuildVocabNormSet();
                markKnownWordsInDom();
                renderMyVocabIfOpen();

                // [SỬA] Gắn vocab_id NGAY khi lưu xong, bất kể học viên đã đọc trước đó chưa —
                // trước đây chỉ gắn khi có sẵn điểm đang chờ (wordLookupPendingScore != null),
                // nên nếu việc lưu từ + tra nghĩa AI xong TRƯỚC khi học viên kịp bấm mic đọc
                // (trường hợp thường gặp nhất — lưu từ thường nhanh hơn thời gian học viên đọc)
                // thì lúc đọc xong sau đó, điểm bị rơi vào "wordLookupPendingScore" một lần nữa
                // nhưng không còn ai xử lý nó -> mất điểm, từ không được xếp hạng (tier) và
                // không được cộng điểm chăm chỉ. Giờ luôn gắn vocab_id ngay khi lưu xong; nếu
                // học viên ĐÃ đọc trước đó rồi (điểm đang chờ) thì gắn điểm luôn tại đây.
                if (result.added && result.entry && normalizeWord(rawWord) === norm) {
                    wordLookupPronounceVocabId = result.entry.id;
                    if (wordLookupPendingScore != null) {
                        recordPronunciationAttempt(result.entry.id, wordLookupPendingScore);
                        wordLookupPendingScore = null;
                    }
                }

                const statusEl = document.getElementById('word-lookup-save-status');
                if (result.added) {
                    if (statusEl) statusEl.textContent = '✅ Đã thêm vào "Từ vựng của tôi".';
                    showVocabToast(`✅ Đã thêm "${rawWord}" vào từ vựng của bạn`, 'success');
                } else if (result.reason === 'duplicate') {
                    if (statusEl) statusEl.textContent = 'ℹ️ Nghĩa này của từ đã có trong danh sách của bạn.';
                    showVocabToast(`ℹ️ "${rawWord}" đã có trong từ vựng của bạn`, 'info');
                } else if (saveThrew) {
                    // Lưu thất bại vì lỗi thật sự (vd: lỗi kết nối Supabase, sai quyền RLS...)
                    // -> hiện rõ cho học viên thấy, KHÔNG được âm thầm xoá đi như trước,
                    // để giảng viên/học viên biết mà báo lại nếu việc lưu từ liên tục lỗi.
                    if (statusEl) {
                        statusEl.textContent = '⚠️ Có lỗi khi lưu từ vào kho từ vựng. Vui lòng thử lại.';
                        statusEl.classList.add('word-lookup-save-status-error');
                    }
                } else if (result.reason === 'no-login' && statusEl) {
                    statusEl.remove(); // chưa đăng nhập -> không lưu được, đây là hành vi có chủ đích
                } else if (statusEl) {
                    statusEl.remove();
                }
            } catch (err) {
                if (mySeq !== wordLookupSeq) return;
                console.error('Lỗi khi tra từ:', err.message);
                wordLookupBody.innerHTML = '<div class="word-lookup-error">⚠️ Không tra được từ này. Vui lòng thử lại.</div>';
            }
        }

        // Bắt sự kiện chạm/bấm vào từ trong toàn bộ khung luyện dịch (câu hiện tại + lịch sử)
        const newsTranslateSectionEl = document.getElementById('news-translate-section');
        if (newsTranslateSectionEl) {
            newsTranslateSectionEl.addEventListener('click', (e) => {
                const wordEl = e.target.closest('.tappable-word');
                if (!wordEl) return;
                handleWordTap(wordEl);
            });
        }

        // [MỚI] Bắt sự kiện chạm/bấm vào từ trong TOÀN BỘ đoạn tin (bài đọc đầy đủ ở phía
        // trên, #news-article-text) — trước đây chỉ mục "Luyện dịch từng câu" bên dưới mới
        // bấm từ được, còn đoạn tin gốc thì không. dataset.vocabContext/vocabSource được
        // openArticle() gán sẵn (xem bên dưới) để handleWordTap() lấy đúng ngữ cảnh cả bài,
        // dùng chung cơ chế "[data-vocab-context]" đang có sẵn trong handleWordTap.
        if (newsArticleText) {
            newsArticleText.addEventListener('click', (e) => {
                const wordEl = e.target.closest('.tappable-word');
                if (!wordEl) return;
                handleWordTap(wordEl);
            });
        }

        // ===== FOLDER "TỪ VỰNG CỦA TÔI" (nằm chung với các folder khác của tab Từ vựng) =====
        const myVocabFolderCard = document.getElementById('myvocab-folder-card');
        const myVocabPanel      = document.getElementById('myvocab-panel');
        const myVocabBackBtn    = document.getElementById('myvocab-back-btn');
        const myVocabListEl     = document.getElementById('myvocab-list');

        let myVocabRenderedForUser = null;
        let myVocabRenderDirty = true;
        let myVocabRenderSequence = 0;
        let myVocabLoadingOverlay = null;
        let myVocabLoadingTimer = null;
        let myVocabLoadingCount = 0;

        function ensureMyVocabLoadingUI() {
            if (myVocabLoadingOverlay && document.body.contains(myVocabLoadingOverlay)) return;
            if (!document.getElementById('myvocab-loading-style')) {
                const style = document.createElement('style');
                style.id = 'myvocab-loading-style';
                style.textContent = [
                    '#myvocab-loading-overlay{position:fixed;inset:0;z-index:999999;display:grid;place-items:center;padding:20px;background:rgba(15,23,42,.30);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .18s ease,visibility .18s ease}',
                    '#myvocab-loading-overlay.is-visible{opacity:1;visibility:visible;pointer-events:auto}',
                    '#myvocab-loading-overlay .myvocab-loading-card{width:min(340px,calc(100vw - 40px));padding:24px 22px 21px;border:1px solid var(--ldd-dk-line,var(--border,#e2e8f0));border-radius:20px;background:var(--ldd-dk-surface,var(--surface,#fff));color:var(--ldd-dk-ink,var(--text,#1e293b));box-shadow:0 22px 70px rgba(15,23,42,.22);display:flex;flex-direction:column;align-items:center;gap:11px;text-align:center}',
                    '#myvocab-loading-overlay .myvocab-loading-spinner{width:38px;height:38px;border:3px solid var(--ldd-dk-line,var(--border,#e2e8f0));border-top-color:var(--primary,#4f6ef7);border-radius:50%;animation:myvocab-loading-spin .78s linear infinite}',
                    '#myvocab-loading-overlay strong{font-size:.96rem;font-weight:800;line-height:1.35}',
                    '#myvocab-loading-overlay .myvocab-loading-note{font-size:.76rem;line-height:1.5;color:var(--ldd-dk-muted,var(--text-muted,#64748b))}',
                    '@keyframes myvocab-loading-spin{to{transform:rotate(360deg)}}',
                    '@media(prefers-reduced-motion:reduce){#myvocab-loading-overlay .myvocab-loading-spinner{animation-duration:1.8s}}'
                ].join('');
                document.head.appendChild(style);
            }
            myVocabLoadingOverlay = document.createElement('div');
            myVocabLoadingOverlay.id = 'myvocab-loading-overlay';
            myVocabLoadingOverlay.setAttribute('aria-hidden', 'true');
            myVocabLoadingOverlay.innerHTML =
                '<div class="myvocab-loading-card" role="status" aria-live="polite">' +
                    '<span class="myvocab-loading-spinner" aria-hidden="true"></span>' +
                    '<strong>Đang tải kho từ vựng</strong>' +
                    '<span class="myvocab-loading-note">Đang đồng bộ từ đã lưu và trạng thái luyện phát âm…</span>' +
                '</div>';
            document.body.appendChild(myVocabLoadingOverlay);
        }

        async function withMyVocabLoading(task) {
            myVocabLoadingCount += 1;
            ensureMyVocabLoadingUI();
            if (myVocabLoadingCount === 1) {
                if (myVocabLoadingTimer) clearTimeout(myVocabLoadingTimer);
                myVocabLoadingTimer = setTimeout(() => {
                    myVocabLoadingTimer = null;
                    if (!myVocabLoadingCount || !myVocabLoadingOverlay) return;
                    myVocabLoadingOverlay.classList.add('is-visible');
                    myVocabLoadingOverlay.setAttribute('aria-hidden', 'false');
                }, 150);
            }
            try { return await task(); }
            finally {
                myVocabLoadingCount = Math.max(0, myVocabLoadingCount - 1);
                if (myVocabLoadingCount === 0) {
                    if (myVocabLoadingTimer) { clearTimeout(myVocabLoadingTimer); myVocabLoadingTimer = null; }
                    if (myVocabLoadingOverlay) {
                        myVocabLoadingOverlay.classList.remove('is-visible');
                        myVocabLoadingOverlay.setAttribute('aria-hidden', 'true');
                    }
                }
            }
        }

        function renderMyVocabPanel() {
            if (!myVocabListEl) return Promise.resolve();
            const renderSequence = ++myVocabRenderSequence;
            const renderUser = currentUserId || null;
            const rows = myVocabList.slice();
            myVocabRenderDirty = true;

            if (rows.length === 0) {
                myVocabListEl.innerHTML = '<p class="news-empty-msg">Bạn chưa lưu từ vựng nào. Hãy chạm vào một từ trong lúc luyện dịch bài đọc (mục &quot;Tin ngắn&quot;) để tự động lưu vào đây nhé!</p>';
                myVocabRenderedForUser = renderUser;
                myVocabRenderDirty = false;
                return Promise.resolve();
            }

            const pronunciationByWord = new Map();
            rows.forEach(function (entry) {
                const norm = normalizeWord(entry.word_norm || entry.word);
                if (!norm || pronunciationByWord.has(norm)) return;
                const score = savedPronunciationScore(vocabWordProgressMap[String(entry.id)]);
                if (score !== null) pronunciationByWord.set(norm, { id: entry.id, score: score });
            });

            const fragment = document.createDocumentFragment();
            const batchSize = 60;
            const yieldToBrowser = () => new Promise(resolve => {
                if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(resolve);
                else setTimeout(resolve, 16);
            });

            return (async function () {
                for (let start = 0; start < rows.length; start += batchSize) {
                    if (renderSequence !== myVocabRenderSequence || renderUser !== (currentUserId || null)) return;
                    const end = Math.min(start + batchSize, rows.length);
                    const html = rows.slice(start, end).map(v => {
                        const learned = isVocabWordLearned(v.id);
                        const recorded = pronunciationByWord.get(normalizeWord(v.word_norm || v.word)) || null;
                        const pronounced = recorded !== null;
                        const pronBadge = pronounced
                            ? `<span class="myvocab-pron-badge">🎤 ${Math.round(recorded.score)}%</span>`
                            : '<span class="myvocab-pron-missing-badge">🎤 Chưa đọc</span>';
                        const cleanPhonetic = v.phonetic ? String(v.phonetic).replace(/^\/|\/$/g, '') : '';
                        const phoneticHtml = cleanPhonetic
                            ? `<span class="myvocab-phonetic">/${escapeHtmlNews(cleanPhonetic)}/</span>`
                            : '';
                        let hintHtml;
                        if (!pronounced) hintHtml = '<div class="myvocab-practice-hint myvocab-practice-hint-required">🎤 Bấm vào để đọc (bắt buộc)</div>';
                        else if (learned) hintHtml = '<div class="myvocab-review-hint">👆 Bấm vào để ôn lại nghĩa</div>';
                        else hintHtml = '<div class="myvocab-practice-hint">🎤 Bấm vào để luyện đọc thêm</div>';
                        return `
                        <div class="myvocab-item${learned ? ' myvocab-item-learned' : ''}" data-vocab-id="${escapeHtmlNews(v.id)}">
                            <div class="myvocab-item-top">
                                <span class="myvocab-word">${escapeHtmlNews(v.word)}</span>
                                ${phoneticHtml}
                                ${learned ? '<span class="myvocab-learned-badge">✓ Đã học</span>' : ''}
                                ${pronBadge}
                                ${v.word_type ? `<span class="myvocab-tag">${escapeHtmlNews(v.word_type)}</span>` : ''}
                                <button type="button" class="myvocab-delete-btn" data-vocab-id="${escapeHtmlNews(v.id)}" title="Xóa từ này">🗑️</button>
                            </div>
                            <div class="myvocab-meaning">${escapeHtmlNews(v.meaning || '')}</div>
                            ${v.usage_note ? `<div class="myvocab-usage"><strong>Cách dùng:</strong> ${escapeHtmlNews(v.usage_note)}</div>` : ''}
                            ${v.example_en ? `<div class="myvocab-example"><div>📌 ${escapeHtmlNews(v.example_en)}</div><div>→ ${escapeHtmlNews(v.example_vi || '')}</div></div>` : ''}
                            ${v.source_title ? `<div class="myvocab-source">📰 Gặp trong bài: ${escapeHtmlNews(v.source_title)}</div>` : ''}
                            ${hintHtml}
                        </div>`;
                    }).join('');
                    const template = document.createElement('template');
                    template.innerHTML = html;
                    fragment.appendChild(template.content);
                    if (end < rows.length) await yieldToBrowser();
                }
                if (renderSequence !== myVocabRenderSequence || renderUser !== (currentUserId || null)) return;
                myVocabListEl.replaceChildren(fragment);
                myVocabRenderedForUser = renderUser;
                myVocabRenderDirty = false;
            })();
        }



        function refreshMyVocabRenderedProgress() {
            if (!myVocabListEl || myVocabRenderedForUser !== (currentUserId || null)) return;
            const pronunciationByWord = new Map();
            const rowById = new Map();
            myVocabList.forEach(entry => {
                rowById.set(String(entry.id), entry);
                const norm = normalizeWord(entry.word_norm || entry.word);
                if (!norm || pronunciationByWord.has(norm)) return;
                const score = savedPronunciationScore(vocabWordProgressMap[String(entry.id)]);
                if (score !== null) pronunciationByWord.set(norm, score);
            });

            myVocabListEl.querySelectorAll('.myvocab-item[data-vocab-id]').forEach(card => {
                const id = String(card.dataset.vocabId || '');
                const row = rowById.get(id);
                if (!row) return;
                const learned = isVocabWordLearned(id);
                card.classList.toggle('myvocab-item-learned', learned);
                const top = card.querySelector('.myvocab-item-top');
                if (!top) return;
                let learnedBadge = top.querySelector('.myvocab-learned-badge');
                if (learned && !learnedBadge) {
                    learnedBadge = document.createElement('span');
                    learnedBadge.className = 'myvocab-learned-badge';
                    learnedBadge.textContent = '✓ Đã học';
                    const wordType = top.querySelector('.myvocab-tag');
                    top.insertBefore(learnedBadge, wordType || top.querySelector('.myvocab-delete-btn'));
                } else if (!learned && learnedBadge) {
                    learnedBadge.remove();
                }

                const norm = normalizeWord(row.word_norm || row.word);
                const score = pronunciationByWord.has(norm) ? pronunciationByWord.get(norm) : null;
                let pronBadge = top.querySelector('.myvocab-pron-badge, .myvocab-pron-missing-badge');
                if (!pronBadge) {
                    pronBadge = document.createElement('span');
                    top.insertBefore(pronBadge, top.querySelector('.myvocab-tag') || top.querySelector('.myvocab-delete-btn'));
                }
                if (score === null) {
                    pronBadge.className = 'myvocab-pron-missing-badge';
                    pronBadge.textContent = '🎤 Chưa đọc';
                } else {
                    pronBadge.className = 'myvocab-pron-badge';
                    pronBadge.textContent = '🎤 ' + Math.round(score) + '%';
                }

                const hint = card.querySelector('.myvocab-practice-hint, .myvocab-review-hint');
                if (hint) {
                    if (score === null) {
                        hint.className = 'myvocab-practice-hint myvocab-practice-hint-required';
                        hint.textContent = '🎤 Bấm vào để đọc (bắt buộc)';
                    } else if (learned) {
                        hint.className = 'myvocab-review-hint';
                        hint.textContent = '👆 Bấm vào để ôn lại nghĩa';
                    } else {
                        hint.className = 'myvocab-practice-hint';
                        hint.textContent = '🎤 Bấm vào để luyện đọc thêm';
                    }
                }
            });
        }

        function renderMyVocabIfOpen() {
            updateMyVocabPronBadge();
            if (myVocabPanel && myVocabPanel.style.display !== 'none') {
                void renderMyVocabPanel();
            } else {
                myVocabRenderDirty = true;
            }
        }

        // ===================================================================
        // ===== [MỚI] BÀI KIỂM TRA TỪ VỰNG HÀNG TUẦN =======================
        // Điều kiện: khi "Kho từ vựng của tôi" có ÍT NHẤT 20 từ tiếng Anh KHÁC NHAU (không
        // trùng) đang ở trạng thái "chưa học", thì mỗi 2 NGÀY sẽ tạo 1 bài kiểm tra
        // gồm đúng 20 từ đó (ưu tiên các từ đang ở ĐẦU danh sách hiển thị — tức mới lưu gần đây
        // nhất, đúng thứ tự "Kho từ vựng của tôi" đang hiển thị). Mỗi từ được kiểm theo 1 trong
        // 2 cách, CHỌN NGẪU NHIÊN khi tạo bài:
        //   Cách 1: điền từ tiếng Anh vào chỗ trống của câu ví dụ đã lưu kèm từ đó (có kèm nghĩa
        //           tiếng Việt để gợi ý) — chỉ dùng được nếu từ đó thực sự xuất hiện trong câu
        //           ví dụ đã lưu, nếu không sẽ tự chuyển sang Cách 2.
        //   Cách 2: viết ra 1 nghĩa tiếng Việt của từ đó (từ có nhiều nghĩa, cách nhau bởi dấu
        //           phẩy/chấm phẩy/gạch chéo, thì viết ĐÚNG 1 nghĩa trong số đó là được).
        // Một từ cần kiểm ĐÚNG LIÊN TIẾP 3 LẦN (sai 1 lần trong quá trình đó sẽ bị tính lại từ
        // đầu) VÀ [SỬA - Cloudflare Workers AI] đọc ĐẠT đủ số lần theo "hạng" (tier) của từ đó
        // (1-3 lần, tùy điểm của lần đọc ĐẦU TIÊN khi tra từ — xem recordPronunciationAttempt())
        // thì mới chính thức được đánh dấu "đã học" — lúc đó nền của từ đó trong "Kho từ vựng
        // của tôi" sẽ chuyển XANH LÁ, và khi gặp lại từ đó lúc đọc bài ở nơi khác sẽ được tô
        // VÀNG (thay vì xanh lá mặc định của từ mới lưu/còn đang học).
        //
        // ⚠️ CẦN TẠO CÁC BẢNG SAU TRÊN SUPABASE TRƯỚC KHI DÙNG (chạy trong SQL Editor):
        //
        //   create table if not exists vocab_word_progress (
        //     vocab_id bigint primary key references user_vocabulary(id) on delete cascade,
        //     user_id uuid not null references auth.users(id) on delete cascade,
        //     attempts int not null default 0,
        //     correct_streak int not null default 0,
        //     learned boolean not null default false,
        //     -- [MỚI - Cloudflare Workers AI] theo dõi tiến độ ĐỌC của từ này:
        //     pron_score numeric,                              -- điểm % của lần đọc gần nhất
        //     pron_tier_required smallint,                     -- số lần đọc ĐẠT cần có (1-3, chốt ở lần đọc đầu)
        //     pron_passed_count smallint not null default 0,   -- số lần đọc ĐẠT đã tích lũy được
        //     pron_first_checked boolean not null default false, -- đã từng đọc lần nào chưa
        //     pron_bonus_points smallint not null default 0,   -- điểm chăm chỉ thưởng (chốt ở lần đọc đầu: 0/1/2)
        //     last_tested_at timestamptz,
        //     updated_at timestamptz not null default now()
        //   );
        //   -- Nếu bảng đã tồn tại từ trước (chưa có đủ 5 cột pron_*), chạy riêng:
        //   -- alter table vocab_word_progress
        //   --   add column if not exists pron_score numeric,
        //   --   add column if not exists pron_tier_required smallint,
        //   --   add column if not exists pron_passed_count smallint not null default 0,
        //   --   add column if not exists pron_first_checked boolean not null default false,
        //   --   add column if not exists pron_bonus_points smallint not null default 0;
        //   alter table vocab_word_progress enable row level security;
        //   create policy "Học viên tự quản lý tiến độ từ vựng của mình"
        //     on vocab_word_progress for all
        //     using (auth.uid() = user_id) with check (auth.uid() = user_id);
        //
        //   create table if not exists vocab_weekly_tests (
        //     id bigint generated by default as identity primary key,
        //     user_id uuid not null references auth.users(id) on delete cascade,
        //     created_at timestamptz not null default now(),
        //     status text not null default 'pending'
        //   );
        //   alter table vocab_weekly_tests enable row level security;
        //   create policy "Học viên tự quản lý bài kiểm tra từ vựng của mình"
        //     on vocab_weekly_tests for all
        //     using (auth.uid() = user_id) with check (auth.uid() = user_id);
        //
        //   create table if not exists vocab_weekly_test_items (
        //     id bigint generated by default as identity primary key,
        //     test_id bigint not null references vocab_weekly_tests(id) on delete cascade,
        //     vocab_id bigint not null references user_vocabulary(id) on delete cascade,
        //     user_id uuid not null references auth.users(id) on delete cascade,
        //     question_type smallint not null,
        //     answered boolean not null default false,
        //     is_correct boolean,
        //     answered_at timestamptz
        //   );
        //   alter table vocab_weekly_test_items enable row level security;
        //   create policy "Học viên tự quản lý câu hỏi kiểm tra từ vựng của mình"
        //     on vocab_weekly_test_items for all
        //     using (auth.uid() = user_id) with check (auth.uid() = user_id);
        //
        //   -- [MỚI - Cloudflare Workers AI] Bảng đếm quota gọi Cloudflare Workers AI theo NGÀY
        //   -- (chỉ Edge Function "cloudflare-pronounce-score" đọc/ghi bảng này bằng service
        //   -- role -> KHÔNG cần policy cho học viên truy cập trực tiếp).
        //   create table if not exists cloudflare_speech_usage (
        //     usage_date date primary key,
        //     request_count integer not null default 0,
        //     updated_at timestamptz not null default now()
        //   );
        //   alter table cloudflare_speech_usage enable row level security;
        //
        // (Nếu cột "id" của bảng "user_vocabulary" không phải kiểu bigint, đổi "vocab_id bigint"
        // ở các bảng trên cho khớp kiểu.)
        //
        // Ngoài ra cần triển khai Edge Function "cloudflare-pronounce-score" trên Supabase +
        // tạo tài khoản Cloudflare/lấy Account ID + API Token Workers AI — xem tài liệu bàn
        // giao đi kèm để có đầy đủ code + hướng dẫn từng bước.
        // ===================================================================

        const VOCAB_TEST_SIZE = 20;
        const VOCAB_TEST_MASTERY_STREAK = 3;
        const VOCAB_TEST_INTERVAL_DAYS = 2; // [SỬA] trước là 7 (hàng tuần), giờ 2 ngày/lần

        const vocabWeeklyBannerEl    = document.getElementById('vocab-weekly-test-banner');
        const vocabWeeklyStartBtn    = document.getElementById('vocab-weekly-test-start-btn');
        const vocabWeeklyOverlay     = document.getElementById('vocab-weekly-test-overlay');
        const vocabWeeklyCloseBtn    = document.getElementById('vocab-weekly-close-btn');
        const vocabWeeklyProgressEl  = document.getElementById('vocab-weekly-progress');
        const vocabWeeklyBodyEl      = document.getElementById('vocab-weekly-question-body');

        let currentWeeklyTest = null;      // { id, items: [{ id, vocab_id, question_type, answered, is_correct, vocab }] }
        let currentWeeklyTestIndex = 0;

        function escapeRegexNews(s) {
            return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        }

        // Cách 1 chỉ dùng được nếu từ đó THỰC SỰ xuất hiện (nguyên từ, không phân biệt hoa/thường)
        // trong câu ví dụ đã lưu kèm theo — nếu không sẽ tự chuyển sang Cách 2.
        function canFillBlankForVocab(v) {
            if (!v.example_en) return false;
            const word = v.word_norm || v.word;
            if (!word) return false;
            const re = new RegExp('\\b' + escapeRegexNews(word) + '\\b', 'i');
            return re.test(v.example_en);
        }

        function fillBlankForWord(sentence, word) {
            const re = new RegExp('\\b' + escapeRegexNews(word) + '\\b', 'i');
            return String(sentence || '').replace(re, '_____');
        }

        function normalizeViText(s) {
            return String(s || '').toLowerCase().trim().replace(/\s+/g, ' ');
        }

        // [MỚI] Từ có nhiều nghĩa (cách nhau bởi dấu phẩy/chấm phẩy/gạch chéo) -> chỉ cần
        // HỌC VIÊN VIẾT ĐÚNG 1 CHỮ (1 từ) nằm trong bất kỳ nghĩa nào đã lưu là được tính đúng,
        // không bắt buộc phải viết khớp NGUYÊN CỤM từ đầy đủ.
        function checkMeaningAnswer(answer, meaningField) {
            const meaningWords = new Set();
            String(meaningField || '').split(/[,;\/]/).forEach(part => {
                normalizeViText(part).split(/\s+/).forEach(w => { if (w) meaningWords.add(w); });
            });
            const answerWords = normalizeViText(answer).split(/\s+/).filter(Boolean);
            if (!answerWords.length || !meaningWords.size) return false;
            return answerWords.some(w => meaningWords.has(w));
        }

        function showVocabWeeklyTestBanner(testId) {
            if (!vocabWeeklyBannerEl) return;
            vocabWeeklyBannerEl.style.display = 'flex';
            vocabWeeklyBannerEl.dataset.testId = testId;
        }
        function hideVocabWeeklyTestBanner() {
            if (!vocabWeeklyBannerEl) return;
            vocabWeeklyBannerEl.style.display = 'none';
            delete vocabWeeklyBannerEl.dataset.testId;
        }

        // [MỚI] Hàm dùng CHUNG cho cả 2 nơi hiển thị bài kiểm tra từ vựng hàng tuần:
        //   (1) banner trong "Kho từ vựng của tôi" (mục Từ vựng)
        //   (2) panel "📁 từ vựng" trong tab Kiểm tra (nơi học viên thực sự vào làm bài)
        // Kiểm tra điều kiện + (nếu đủ điều kiện và tới hạn 1 tuần) TỰ TẠO bài kiểm tra mới,
        // rồi trả về trạng thái hiện tại: { pendingTestId, notLearnedCount, daysUntilNextTest }
        //   - pendingTestId: có giá trị nếu đang có bài kiểm tra sẵn sàng để làm (mới tạo hoặc làm dở)
        //   - notLearnedCount: số từ tiếng Anh KHÁC NHAU đang "chưa học" (để báo còn thiếu bao nhiêu)
        //   - daysUntilNextTest: còn bao nhiêu ngày nữa mới tới hạn tạo bài tiếp theo (null nếu
        //     chưa từng có bài kiểm tra nào, hoặc đã tới hạn nhưng chưa đủ 20 từ chưa học)
        async function checkVocabWeeklyTestState() {
            const result = await computeVocabWeeklyTestStateInternal();
            // [MỚI] Mỗi khi tính lại trạng thái, đồng thời cập nhật luôn badge số trên thẻ
            // "📁 từ vựng" (tab Kiểm tra) — báo ngay cho học viên biết đang có bài kiểm tra
            // sẵn sàng để làm, không cần mở panel ra mới thấy.
            if (typeof window.setVocabTestFolderBadge === 'function') window.setVocabTestFolderBadge(!!result.pendingTestId);
            return result;
        }
        async function computeVocabWeeklyTestStateInternal() {
            const result = { pendingTestId: null, notLearnedCount: 0, daysUntilNextTest: null };
            if (!currentUserId || isTeacher || isImpersonating) return result;
            try {
                await ensureMyVocabLoaded();

                const seenNormCount = new Set();
                for (const v of myVocabList) {
                    if (isVocabWordLearned(v.id)) continue;
                    const norm = normalizeWord(v.word_norm || v.word);
                    if (norm) seenNormCount.add(norm);
                }
                result.notLearnedCount = seenNormCount.size;

                const { data: pendingTests, error: ePending } = await sb
                    .from('vocab_weekly_tests')
                    .select('id')
                    .eq('user_id', currentUserId)
                    .eq('status', 'pending')
                    .order('created_at', { ascending: false })
                    .limit(1);
                if (ePending) throw ePending;
                if (pendingTests && pendingTests.length) {
                    result.pendingTestId = pendingTests[0].id;
                    return result;
                }

                const { data: lastTests, error: eLast } = await sb
                    .from('vocab_weekly_tests')
                    .select('id, created_at')
                    .eq('user_id', currentUserId)
                    .order('created_at', { ascending: false })
                    .limit(1);
                if (eLast) throw eLast;
                if (lastTests && lastTests.length) {
                    const daysSince = (Date.now() - new Date(lastTests[0].created_at).getTime()) / (1000 * 60 * 60 * 24);
                    if (daysSince < VOCAB_TEST_INTERVAL_DAYS) {
                        result.daysUntilNextTest = Math.max(1, Math.ceil(VOCAB_TEST_INTERVAL_DAYS - daysSince));
                        return result;
                    }
                }

                // Lọc các từ CHƯA HỌC, loại trùng từ tiếng Anh (word_norm), giữ đúng thứ tự đang
                // hiển thị trong "Kho từ vựng của tôi" (mới nhất trước).
                const seenNorm = new Set();
                const candidates = [];
                for (const v of myVocabList) {
                    if (isVocabWordLearned(v.id)) continue;
                    const norm = normalizeWord(v.word_norm || v.word);
                    if (!norm || seenNorm.has(norm)) continue;
                    seenNorm.add(norm);
                    candidates.push(v);
                }
                if (candidates.length < VOCAB_TEST_SIZE) return result; // chưa đủ 20 từ chưa học

                const selected = candidates.slice(0, VOCAB_TEST_SIZE);

                const { data: newTest, error: eNew } = await sb
                    .from('vocab_weekly_tests')
                    .insert({ user_id: currentUserId, status: 'pending' })
                    .select()
                    .single();
                if (eNew) throw eNew;

                const itemsPayload = selected.map(v => {
                    let qType = Math.random() < 0.5 ? 1 : 2;
                    if (qType === 1 && !canFillBlankForVocab(v)) qType = 2;
                    return { test_id: newTest.id, user_id: currentUserId, vocab_id: v.id, question_type: qType };
                });
                const { error: eItems } = await sb.from('vocab_weekly_test_items').insert(itemsPayload);
                if (eItems) throw eItems;

                result.pendingTestId = newTest.id;
                return result;
            } catch (err) {
                console.error('Lỗi khi kiểm tra/tạo bài kiểm tra từ vựng hàng tuần (có thể do các bảng "vocab_word_progress"/"vocab_weekly_tests"/"vocab_weekly_test_items" chưa được tạo — xem chú thích SQL phía trên):', err.message);
                return result;
            }
        }
        window.checkVocabWeeklyTestState = checkVocabWeeklyTestState; // để folder "📁 từ vựng" (tab Kiểm tra) gọi được
        window.VOCAB_TEST_SIZE = VOCAB_TEST_SIZE;

        // Cập nhật banner trong "Kho từ vựng của tôi" dựa trên trạng thái dùng chung ở trên.
        async function refreshVocabWeeklyBanner() {
            const status = await checkVocabWeeklyTestState();
            if (status.pendingTestId) showVocabWeeklyTestBanner(status.pendingTestId);
            else hideVocabWeeklyTestBanner();
        }

        async function openVocabWeeklyTest(testId) {
            try {
                const { data: items, error } = await sb
                    .from('vocab_weekly_test_items')
                    .select('id, vocab_id, question_type, answered, is_correct')
                    .eq('test_id', testId)
                    .order('id', { ascending: true });
                if (error) throw error;

                const enriched = (items || []).map(it => ({
                    ...it,
                    vocab: myVocabList.find(v => String(v.id) === String(it.vocab_id))
                })).filter(it => it.vocab); // bỏ qua câu nào ứng với từ đã bị xoá khỏi kho từ vựng

                if (!enriched.length) {
                    await sb.from('vocab_weekly_tests').update({ status: 'completed' }).eq('id', testId);
                    hideVocabWeeklyTestBanner();
                    alert('Bài kiểm tra này không còn câu hỏi hợp lệ (từ đã bị xoá khỏi kho từ vựng).');
                    return;
                }

                currentWeeklyTest = { id: testId, items: enriched };
                const firstUnanswered = enriched.findIndex(it => !it.answered);
                currentWeeklyTestIndex = firstUnanswered === -1 ? 0 : firstUnanswered;

                vocabWeeklyOverlay.style.display = 'flex';
                renderVocabWeeklyQuestion();
            } catch (err) {
                alert('Không thể mở bài kiểm tra: ' + err.message);
            }
        }
        window.openVocabWeeklyTest = openVocabWeeklyTest; // để folder "📁 từ vựng" (tab Kiểm tra) gọi được

        let weeklyNavigationSheet = null;
        function refreshVocabWeeklyNavigation() {
            const host = document.getElementById('vocab-weekly-question-nav');
            if (!host || !window.LDDExamUI) return;
            host.hidden = !currentWeeklyTest;
            if (!currentWeeklyTest) return;
            weeklyNavigationSheet = window.LDDExamUI.inline(host, currentWeeklyTest.items.map((item, index) => ({
                label: String(index + 1),
                answered: () => Boolean(item.answered || (item._examDraft || '').trim()),
                disabled: () => {
                    const submit = document.getElementById('vocab-weekly-submit-btn');
                    return Boolean(submit && submit.disabled && !vocabWeeklyBodyEl.querySelector('.vocab-weekly-next-btn'));
                },
                go: () => {
                    const input = document.getElementById('vocab-weekly-answer-input');
                    const submit = document.getElementById('vocab-weekly-submit-btn');
                    if (submit && submit.disabled && !vocabWeeklyBodyEl.querySelector('.vocab-weekly-next-btn')) return;
                    if (input && !input.disabled && currentWeeklyTest.items[currentWeeklyTestIndex]) {
                        currentWeeklyTest.items[currentWeeklyTestIndex]._examDraft = input.value;
                    }
                    currentWeeklyTestIndex = index;
                    renderVocabWeeklyQuestion();
                }
            })));
        }

        function renderVocabWeeklyQuestion() {
            const test = currentWeeklyTest;
            if (!test) return;
            let idx = currentWeeklyTestIndex;
            const total = test.items.length;
            if (idx >= total) {
                const missing = test.items.findIndex(item => !item.answered);
                if (missing === -1) { renderVocabWeeklySummary(); return; }
                currentWeeklyTestIndex = idx = missing;
            }

            const item = test.items[idx];
            const v = item.vocab;
            vocabWeeklyProgressEl.textContent = `Câu ${idx + 1}/${total}`;

            let questionHtml;
            if (item.question_type === 1 && canFillBlankForVocab(v)) {
                const blankSentence = fillBlankForWord(v.example_en, v.word_norm || v.word);
                questionHtml = `
                    <p class="vocab-weekly-instruction">Điền từ tiếng Anh còn thiếu vào câu sau:</p>
                    <p class="vocab-weekly-sentence">${escapeHtmlNews(blankSentence)}</p>
                    <p class="vocab-weekly-meaning-hint">Nghĩa: <strong>${escapeHtmlNews(v.meaning || '')}</strong></p>
                    <input type="text" id="vocab-weekly-answer-input" class="vocab-weekly-input" placeholder="Nhập từ tiếng Anh..." autocomplete="off">
                `;
            } else {
                questionHtml = `
                    <p class="vocab-weekly-instruction">Viết nghĩa tiếng Việt của từ sau:</p>
                    <p class="vocab-weekly-word">${escapeHtmlNews(v.word)}</p>
                    <input type="text" id="vocab-weekly-answer-input" class="vocab-weekly-input" placeholder="Nhập nghĩa tiếng Việt..." autocomplete="off">
                `;
            }

            vocabWeeklyBodyEl.innerHTML = questionHtml + `
                <div class="vocab-weekly-actions">
                    <button type="button" id="vocab-weekly-submit-btn" class="vocab-weekly-submit-btn">Kiểm tra</button>
                </div>
                <div id="vocab-weekly-feedback" class="vocab-weekly-feedback" style="display:none;"></div>
            `;

            const input = document.getElementById('vocab-weekly-answer-input');
            const submitBtn = document.getElementById('vocab-weekly-submit-btn');
            input.value = item._examDraft || '';
            input.addEventListener('input', () => {
                item._examDraft = input.value;
                if (weeklyNavigationSheet) weeklyNavigationSheet.refresh();
            });
            refreshVocabWeeklyNavigation();
            // Revisiting an answered question must never count as a new attempt.
            if (item.answered) {
                input.disabled = true;
                submitBtn.disabled = true;
                const feedback = document.getElementById('vocab-weekly-feedback');
                feedback.style.display = 'block';
                feedback.textContent = (item.is_correct ? '✅ Đã trả lời đúng. ' : 'Đã trả lời. ') + 'Đáp án: ' +
                    (item.question_type === 1 && canFillBlankForVocab(v) ? (v.word_norm || v.word) : (v.meaning || ''));
                const progress = vocabWordProgressMap[String(item.vocab_id)] || {};
                const needsPronunciation = !progress.pron_first_checked || (progress.pron_passed_count || 0) < (progress.pron_tier_required || Infinity);
                if (!item._examPronDone && needsPronunciation) renderVocabWeeklyPronounceStep(item, v, idx, total);
                else appendVocabWeeklyNextButton(idx, total);
                if (weeklyNavigationSheet) weeklyNavigationSheet.refresh();
                return;
            }
            input.focus();
            input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submitBtn.click(); } });

            submitBtn.addEventListener('click', async () => {
                const answer = input.value.trim();
                if (!answer) { input.focus(); return; }
                submitBtn.disabled = true;
                input.disabled = true;
                if (weeklyNavigationSheet) weeklyNavigationSheet.refresh();

                const isFillBlank = item.question_type === 1 && canFillBlankForVocab(v);
                const isCorrect = isFillBlank
                    ? normalizeWord(answer) === normalizeWord(v.word_norm || v.word)
                    : checkMeaningAnswer(answer, v.meaning);

                await submitVocabWeeklyAnswer(item, isCorrect);

                const feedbackEl = document.getElementById('vocab-weekly-feedback');
                feedbackEl.style.display = 'block';
                feedbackEl.className = 'vocab-weekly-feedback ' + (isCorrect ? 'vocab-weekly-feedback-correct' : 'vocab-weekly-feedback-wrong');
                // [MỚI] Luôn hiện đáp án đúng, kể cả khi học viên trả lời ĐÚNG (trước đây chỉ
                // hiện đáp án khi trả lời sai).
                const refAnswer = escapeHtmlNews(isFillBlank ? (v.word_norm || v.word) : (v.meaning || ''));
                feedbackEl.innerHTML = isCorrect
                    ? `✅ Chính xác! Đáp án: <strong>${refAnswer}</strong>`
                    : `❌ Chưa đúng. Đáp án đúng: <strong>${refAnswer}</strong>`;

                // [SỬA - Cloudflare Workers AI] Nếu từ này còn thiếu lượt ĐỌC ĐẠT theo hạng
                // (tier) đã chốt từ lần tra từ đầu tiên (hoặc chưa từng đọc lần nào) -> bắt
                // buộc đọc thêm 1 lượt ngay tại đây trước khi cho sang câu tiếp theo. Đọc
                // không đạt vẫn được đi tiếp (tích lũy dần qua các lần, không bắt đọc lại
                // ngay — xem recordPronunciationAttempt()).
                const pronProgress = vocabWordProgressMap[String(item.vocab_id)] || {};
                const pronNeeded = !pronProgress.pron_first_checked || (pronProgress.pron_passed_count || 0) < (pronProgress.pron_tier_required || Infinity);
                if (pronNeeded) {
                    renderVocabWeeklyPronounceStep(item, v, idx, total);
                } else {
                    appendVocabWeeklyNextButton(idx, total);
                }
            });
        }

        // Nút "Câu tiếp theo"/"Xem kết quả" — tách riêng để dùng lại được sau cả câu trả lời
        // dịch/điền từ VÀ sau bước đọc bắt buộc (renderVocabWeeklyPronounceStep).
        function appendVocabWeeklyNextButton(idx, total) {
            if (currentWeeklyTest && currentWeeklyTest.items[idx]) currentWeeklyTest.items[idx]._examPronDone = true;
            const nextBtn = document.createElement('button');
            nextBtn.type = 'button';
            nextBtn.className = 'vocab-weekly-next-btn';
            nextBtn.textContent = (idx + 1 < total) ? 'Câu tiếp theo →' : 'Xem kết quả';
            nextBtn.addEventListener('click', () => {
                currentWeeklyTestIndex++;
                renderVocabWeeklyQuestion();
            });
            vocabWeeklyBodyEl.appendChild(nextBtn);
            if (weeklyNavigationSheet) weeklyNavigationSheet.refresh();
            nextBtn.focus();
        }

        // [MỚI] Bước đọc bắt buộc thêm (ngoài dịch/điền từ) trong bài kiểm tra từ vựng — chấm
        // bằng Cloudflare Workers AI. Xuất hiện ngay sau khi trả lời xong câu dịch/điền từ,
        // MIỄN LÀ từ này còn thiếu lượt đọc đạt theo hạng (tier) của nó.
        async function renderVocabWeeklyPronounceStep(item, v, idx, total) {
            const { data: excludedWord } = await sb.from('whisper_word_exclusions')
                .select('word_norm').eq('word_norm', reportedWhisperWordNorm(v.word_norm || v.word)).eq('active', true).maybeSingle();
            let alreadyReported = !!excludedWord;
            if (alreadyReported) markReportedWhisperWordForAzure(v.word);
            const progress = vocabWordProgressMap[String(item.vocab_id)] || {};
            const tier = progress.pron_tier_required;
            const passedCount = progress.pron_passed_count || 0;
            const stepEl = document.createElement('div');
            stepEl.className = 'vocab-weekly-pron-step';
            stepEl.innerHTML = `
                <p class="vocab-weekly-pron-instruction">🎤 Đọc to từ <strong>${escapeHtmlNews(v.word)}</strong> để luyện phát âm${tier ? ` (đã đạt ${passedCount}/${tier} lần)` : ''}:</p>
                <button type="button" class="kf-mic-btn vocab-weekly-pron-mic-btn">
                    <span class="kf-mic-icon">🎤</span><span class="kf-mic-label">Bắt đầu đọc</span>
                </button>
                <div class="vocab-weekly-pron-status word-lookup-pronounce-status"></div>
            `;
            vocabWeeklyBodyEl.appendChild(stepEl);
            const micBtn = stepEl.querySelector('.vocab-weekly-pron-mic-btn');
            const statusEl = stepEl.querySelector('.vocab-weekly-pron-status');
            let failedAttempts = Number(item._pronFailCount || 0);
            if (alreadyReported) {
                statusEl.textContent = '☁️ Từ này đã được báo cáo — lần đọc này sẽ do Azure chấm thay Whisper.';
                micBtn.querySelector('.kf-mic-label').textContent = 'Đọc bằng Azure';
            }
            const reportBtn = document.createElement('button');
            reportBtn.type = 'button';
            reportBtn.className = 'word-lookup-report-btn';
            reportBtn.textContent = '⚠️ Báo cáo chấm sai';
            reportBtn.hidden = alreadyReported || failedAttempts < 2;
            stepEl.appendChild(reportBtn);
            reportBtn.addEventListener('click', async () => {
                if (failedAttempts < 2 || alreadyReported) return;
                reportBtn.disabled = true;
                try {
                    const { error } = await sb.rpc('report_whisper_word', { p_word: v.word });
                    if (error) throw error;
                    alreadyReported = true;
                    markReportedWhisperWordForAzure(v.word);
                    statusEl.textContent = '☁️ Đã đưa từ vào danh sách báo cáo. Lần đọc tiếp theo sẽ do Azure chấm thay Whisper.';
                    reportBtn.hidden = true;
                    micBtn.disabled = false;
                    micBtn.style.display = '';
                    micBtn.querySelector('.kf-mic-label').textContent = 'Đọc lại bằng Azure';
                } catch (err) {
                    reportBtn.disabled = false;
                    statusEl.textContent = '⚠️ Chưa gửi được báo cáo: ' + (err.message || 'Lỗi kết nối.');
                }
            });

            micBtn.addEventListener('click', () => {
                micBtn.disabled = true;
                runCFPronunciationAttempt(v.word, {
                    onPreparing: () => {
                        statusEl.textContent = '⏳ Đang mở micro — chờ tín hiệu Đang nghe rồi hãy đọc.';
                    },
                    onStart: () => {
                        micBtn.classList.add('kf-mic-listening');
                        statusEl.textContent = '🔴 Đang nghe... đọc to "' + v.word + '"';
                        statusEl.className = 'vocab-weekly-pron-status word-lookup-pronounce-status word-lookup-pronounce-listening';
                    },
                    onProcessing: () => {
                        micBtn.classList.remove('kf-mic-listening');
                        statusEl.textContent = '⏳ Đang chấm phát âm...';
                        statusEl.className = 'vocab-weekly-pron-status word-lookup-pronounce-status';
                    },
                    onTechError: () => {
                        // Lỗi kỹ thuật (không có mic/mất mạng...) -> bỏ qua bước này NGAY, không
                        // bắt học viên kẹt lại đây; sẽ tính lại ở bài kiểm tra lần sau.
                        micBtn.classList.remove('kf-mic-listening');
                        statusEl.textContent = 'ℹ️ Không thể chấm phát âm lúc này — bỏ qua, sẽ tính lại ở lần sau.';
                        statusEl.className = 'vocab-weekly-pron-status word-lookup-pronounce-status';
                        appendVocabWeeklyNextButton(idx, total);
                    },
                    onDone: async (score) => {
                        micBtn.classList.remove('kf-mic-listening');
                        const passed = score >= VOCAB_PRON_PASS_THRESHOLD;
                        if (passed) {
                            statusEl.textContent = `✅ Đạt (${score}%)!`;
                            statusEl.className = 'vocab-weekly-pron-status word-lookup-pronounce-status word-lookup-pronounce-correct';
                            micBtn.style.display = 'none';
                            reportBtn.hidden = true;
                            await recordPronunciationAttempt(item.vocab_id, score);
                            appendVocabWeeklyNextButton(idx, total);
                        } else {
                            failedAttempts++;
                            item._pronFailCount = failedAttempts;
                            statusEl.textContent = `📝 Điểm: ${score}% (chưa đạt) · Lần sai ${failedAttempts}/2. ` +
                                (failedAttempts >= 2 ? 'Bạn có thể báo cáo nếu máy chấm sai; lượt đọc tiếp theo sẽ được Azure chấm.' : 'Hãy thử đọc lại.');
                            statusEl.className = 'vocab-weekly-pron-status word-lookup-pronounce-status word-lookup-pronounce-wrong';
                            micBtn.disabled = false;
                            micBtn.querySelector('.kf-mic-label').textContent = 'Đọc lại';
                            reportBtn.hidden = alreadyReported || failedAttempts < 2;
                            await recordPronunciationAttempt(item.vocab_id, score);
                        }
                    }
                }, true, failedAttempts >= 2);
            });
        }

        async function submitVocabWeeklyAnswer(item, isCorrect) {
            try {
                const { error: e1 } = await sb.from('vocab_weekly_test_items')
                    .update({ answered: true, is_correct: isCorrect, answered_at: new Date().toISOString() })
                    .eq('id', item.id);
                if (e1) console.error('Lỗi khi lưu kết quả câu hỏi:', e1.message);
                item.answered = true;
                item.is_correct = isCorrect;

                const vocabId = item.vocab_id;
                const prev = vocabWordProgressMap[String(vocabId)] || { attempts: 0, correct_streak: 0, learned: false, pron_score: null, pron_tier_required: null, pron_passed_count: 0, pron_first_checked: false };
                const newAttempts = (prev.attempts || 0) + 1;
                const newStreak = isCorrect ? (prev.correct_streak || 0) + 1 : 0;
                // [SỬA - Cloudflare Workers AI] "đã học" giờ cần ĐỦ CẢ 2: đúng liên tiếp
                // VOCAB_TEST_MASTERY_STREAK lần dịch/điền từ VÀ đủ số lần đọc đạt theo hạng
                // (tier) đã chốt từ lần tra từ đầu tiên (xem recordPronunciationAttempt() —
                // bước đọc bắt buộc thêm được thực hiện NGAY SAU câu này, xem
                // renderVocabWeeklyPronounceStep()). Nếu chưa từng đọc lần nào (pron_first_checked
                // = false) thì CHƯA thể "đã học" dù đã đúng đủ 3 lần dịch/điền từ.
                const pronOk = !!prev.pron_first_checked && (prev.pron_passed_count || 0) >= (prev.pron_tier_required || 0);
                const newLearned = (newStreak >= VOCAB_TEST_MASTERY_STREAK) && pronOk;

                const { error: e2 } = await sb.from('vocab_word_progress').upsert({
                    vocab_id: vocabId,
                    user_id: currentUserId,
                    attempts: newAttempts,
                    correct_streak: newStreak,
                    learned: newLearned,
                    last_tested_at: new Date().toISOString(),
                    updated_at: new Date().toISOString()
                }, { onConflict: 'vocab_id' });
                if (e2) console.error('Lỗi khi cập nhật tiến độ học từ:', e2.message);

                vocabWordProgressMap[String(vocabId)] = { ...prev, attempts: newAttempts, correct_streak: newStreak, learned: newLearned };
                if (newLearned && item.vocab) {
                    vocabLearnedNormSet.add(normalizeWord(item.vocab.word_norm || item.vocab.word));
                }

                const allAnswered = currentWeeklyTest.items.every(it => it.answered);
                if (allAnswered) {
                    const { error: e3 } = await sb.from('vocab_weekly_tests').update({ status: 'completed' }).eq('id', currentWeeklyTest.id);
                    if (e3) console.error('Lỗi khi đóng bài kiểm tra:', e3.message);
                }

                renderMyVocabIfOpen(); // cập nhật ngay nền xanh lá trong danh sách nếu đang mở
                markKnownWordsInDom(); // cập nhật ngay màu vàng/xanh khi gặp lại từ ở bài đọc khác
            } catch (err) {
                console.error('Lỗi ngoại lệ khi lưu kết quả bài kiểm tra từ vựng:', err.message);
            }
        }

        function renderVocabWeeklySummary() {
            const total = currentWeeklyTest.items.length;
            const correctCount = currentWeeklyTest.items.filter(it => it.is_correct).length;
            const learnedNow = currentWeeklyTest.items.filter(it => {
                const p = vocabWordProgressMap[String(it.vocab_id)];
                return p && p.learned;
            }).length;
            vocabWeeklyProgressEl.textContent = 'Hoàn thành';
            vocabWeeklyBodyEl.innerHTML = `
                <div class="vocab-weekly-summary">
                    <div class="vocab-weekly-summary-icon">🎉</div>
                    <h3>Đã hoàn thành bài kiểm tra!</h3>
                    <p>Đúng ${correctCount}/${total} câu.</p>
                    <p>${learnedNow} từ đã chính thức "đã học" (đúng liên tiếp ${VOCAB_TEST_MASTERY_STREAK} lần).</p>
                    <button type="button" id="vocab-weekly-done-btn" class="vocab-weekly-submit-btn">Đóng</button>
                </div>
            `;
            document.getElementById('vocab-weekly-done-btn').addEventListener('click', () => {
                vocabWeeklyOverlay.style.display = 'none';
                currentWeeklyTest = null;
                hideVocabWeeklyTestBanner();
                refreshVocabWeeklyBanner(); // cập nhật banner trong "Kho từ vựng của tôi" nếu đang mở
                if (typeof window.refreshVocabOwnTestPanelIfOpen === 'function') window.refreshVocabOwnTestPanelIfOpen(); // và panel bên tab Kiểm tra nếu đang mở
            });
        }

        // ===================================================================
        // [MỚI] ÔN LẠI NGHĨA CỦA 1 TỪ ĐÃ HỌC — bấm vào 1 từ đã "đã học" trong "Kho từ vựng của
        // tôi" sẽ mở khung yêu cầu viết lại nghĩa tiếng Việt (dùng lại đúng overlay của bài
        // kiểm tra hàng tuần cho gọn). Trả lời ĐÚNG thì không có gì thay đổi; trả lời SAI thì
        // trừ 0.5 điểm chăm chỉ (xem vocab_review_checks + vocabTestPoints trong
        // renderProfileAchievements()).
        // ⚠️ CẦN TẠO BẢNG "vocab_review_checks" TRÊN SUPABASE — xem SQL bàn giao kèm theo.
        function openVocabWordReviewCheck(vocabId) {
            const v = myVocabList.find(x => String(x.id) === String(vocabId));
            if (!v) return;
            currentWeeklyTest = null; // đảm bảo không lẫn với luồng bài kiểm tra tuần đang làm dở
            refreshVocabWeeklyNavigation();

            vocabWeeklyProgressEl.textContent = 'Ôn lại từ đã học';
            vocabWeeklyBodyEl.innerHTML = `
                <p class="vocab-weekly-instruction">Từ này bạn đã "đã học" — viết lại nghĩa tiếng Việt để ôn tập nhé:</p>
                <p class="vocab-weekly-word">${escapeHtmlNews(v.word)}</p>
                <input type="text" id="vocab-weekly-answer-input" class="vocab-weekly-input" placeholder="Nhập nghĩa tiếng Việt..." autocomplete="off">
                <div class="vocab-weekly-actions">
                    <button type="button" id="vocab-weekly-submit-btn" class="vocab-weekly-submit-btn">Kiểm tra</button>
                </div>
                <div id="vocab-weekly-feedback" class="vocab-weekly-feedback" style="display:none;"></div>
            `;
            vocabWeeklyOverlay.style.display = 'flex';

            const input = document.getElementById('vocab-weekly-answer-input');
            const submitBtn = document.getElementById('vocab-weekly-submit-btn');
            input.focus();
            input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submitBtn.click(); } });

            submitBtn.addEventListener('click', async () => {
                const answer = input.value.trim();
                if (!answer) { input.focus(); return; }
                submitBtn.disabled = true;
                input.disabled = true;

                const isCorrect = checkMeaningAnswer(answer, v.meaning);
                await recordVocabWordReviewCheck(v.id, isCorrect);

                const feedbackEl = document.getElementById('vocab-weekly-feedback');
                feedbackEl.style.display = 'block';
                feedbackEl.className = 'vocab-weekly-feedback ' + (isCorrect ? 'vocab-weekly-feedback-correct' : 'vocab-weekly-feedback-wrong');
                feedbackEl.innerHTML = isCorrect
                    ? `✅ Chính xác! Đáp án: <strong>${escapeHtmlNews(v.meaning || '')}</strong>`
                    : `❌ Chưa đúng (-0.5 điểm chăm chỉ). Đáp án đúng: <strong>${escapeHtmlNews(v.meaning || '')}</strong>`;

                const closeBtn = document.createElement('button');
                closeBtn.type = 'button';
                closeBtn.className = 'vocab-weekly-next-btn';
                closeBtn.textContent = 'Đóng';
                closeBtn.addEventListener('click', () => { vocabWeeklyOverlay.style.display = 'none'; });
                vocabWeeklyBodyEl.appendChild(closeBtn);
                closeBtn.focus();
            });
        }

        async function recordVocabWordReviewCheck(vocabId, isCorrect) {
            try {
                const { error } = await sb.from('vocab_review_checks').insert({
                    user_id: currentUserId,
                    vocab_id: vocabId,
                    is_correct: isCorrect
                });
                if (error) throw error;
                if (!isCorrect) renderProfileAchievements(); // cập nhật ngay điểm chăm chỉ (trừ 0.5đ)
            } catch (err) {
                console.error('Lỗi khi ghi nhận lượt ôn lại từ đã học (có thể do bảng "vocab_review_checks" chưa được tạo):', err.message);
            }
        }
        // ===================================================================

        if (vocabWeeklyStartBtn) {
            vocabWeeklyStartBtn.addEventListener('click', () => {
                const testId = vocabWeeklyBannerEl.dataset.testId;
                if (testId) openVocabWeeklyTest(/^\d+$/.test(testId) ? Number(testId) : testId);
            });
        }
        if (vocabWeeklyCloseBtn) {
            vocabWeeklyCloseBtn.addEventListener('click', () => {
                if (currentWeeklyTest && !confirm('Thoát bài kiểm tra? Các câu đã trả lời vẫn được lưu, bạn có thể làm tiếp sau.')) return;
                vocabWeeklyOverlay.style.display = 'none';
                currentWeeklyTest = null;
            });
        }
        // ===================================================================

        if (myVocabFolderCard && myVocabPanel && myVocabBackBtn && myVocabListEl) {
            myVocabFolderCard.addEventListener('click', async () => {
                vocabFolderGrid.style.display = 'none';
                myVocabPanel.style.display = 'block';
                const userKey = currentUserId || null;
                const alreadyPainted = myVocabRenderedForUser === userKey &&
                    !myVocabRenderDirty &&
                    (!userKey || myVocabLoadedForUser === userKey);

                if (!alreadyPainted) {
                    myVocabListEl.innerHTML = '<p class="news-loading-msg">Đang chuẩn bị danh sách từ vựng...</p>';
                    await withMyVocabLoading(async () => {
                        await ensureMyVocabLoaded();
                        if (myVocabRenderDirty || myVocabRenderedForUser !== (currentUserId || null)) {
                            await renderMyVocabPanel();
                        }
                    });
                }
                // The weekly banner is independent and must not block the vocabulary cards.
                refreshVocabWeeklyBanner();
            });

            myVocabBackBtn.addEventListener('click', () => {
                myVocabPanel.style.display = 'none';
                vocabFolderGrid.style.display = '';
            });

            myVocabListEl.addEventListener('click', async (e) => {
                const delBtn = e.target.closest('.myvocab-delete-btn');
                if (delBtn) {
                    const idAttr = delBtn.dataset.vocabId;
                    const id = /^\d+$/.test(idAttr) ? Number(idAttr) : idAttr;
                    if (!confirm('Xóa từ này khỏi danh sách từ vựng của bạn?')) return;
                    delBtn.disabled = true;
                    try {
                        await deleteVocabEntry(id);
                        rebuildVocabNormSet();
                        markKnownWordsInDom();
                        await renderMyVocabPanel();
                    } catch (err) {
                        alert('Xóa từ vựng thất bại: ' + err.message);
                        delBtn.disabled = false;
                    }
                    return;
                }

                // Chưa có điểm đọc -> yêu cầu đọc lần đầu. Có điểm và đã thuộc ->
                // ôn lại nghĩa; có điểm nhưng chưa thuộc -> có thể luyện đọc thêm,
                // không bắt buộc khi chỉ xem lại từ.
                const item = e.target.closest('.myvocab-item');
                if (item) {
                    const idAttr = item.dataset.vocabId;
                    const id = /^\d+$/.test(idAttr) ? Number(idAttr) : idAttr;
                    if (isVocabWordPronounced(id) && item.classList.contains('myvocab-item-learned')) {
                        openVocabWordReviewCheck(id);
                    } else {
                        openMyVocabPracticePopup(id);
                    }
                }
            });
        }

        // Cho phép các khu vực khác trong app (VD: THCS/THPT — Dịch câu, Câu chuyện)
        // dùng lại đúng 1 bộ logic tra từ + lưu từ vựng này, tránh viết trùng lặp.
        window.vocabTap = {
            wrap: wrapWordsForTap,
            wrapHtml: wrapWordsForTapHtml,
            handleTap: handleWordTap,
            markKnown: markKnownWordsInDom,
            ensureLoaded: ensureMyVocabLoaded,
            normalize: normalizeWord,
            toast: showVocabToast,
            getList: () => myVocabList,
            getKnownWords: () => Array.from(new Set([...myVocabNormSet, ...lookupHistoryNormSet])),
            getLearnedWords: () => Array.from(vocabLearnedNormSet),
            recordLookup: recordWordLookupHistory,
            clearAccountCache: () => {
                myVocabList = [];
                myVocabNormSet = new Set();
                myVocabLoadedForUser = null;
                myVocabRenderedForUser = null;
                myVocabRenderDirty = true;
                myVocabRenderSequence += 1;
                lookupHistoryNormSet = new Set();
                lookupHistoryLoadedForUser = null;
                vocabWordProgressMap = {};
                vocabLearnedNormSet = new Set();
                markKnownWordsInDom();
            }
        };
        // Cho các module khác (VD: tab "Luyện kỹ năng" > "✍️ Viết") dùng lại đúng 1 bộ
        // logic gọi AI (Gemini -> Mistral) để chấm bài/tạo hội thoại giả lập, tránh phải
        // khai báo lại API key ở nhiều nơi trong file.
        window.aiHelper = {
            callAIJSON,      // (prompt: string) => Promise<object> — gọi AI, trả JSON đã parse
            aiConfigured     // () => boolean — có ít nhất 1 provider AI được cấu hình hay không
        };
        // ===== KẾT THÚC TRA TỪ NHANH + TỪ VỰNG CÁ NHÂN =====
    })();
    // ===== KẾT THÚC LOGIC TIN NGẮN =====

    (function initGrammarTab() {
        const grammarAdminBar        = document.getElementById('grammar-admin-bar');
        const grammarAddFolderBtn    = document.getElementById('grammar-add-folder-btn');
        const grammarFolderGrid      = document.getElementById('grammar-folder-grid');
        const grammarPanels          = document.getElementById('grammar-panels');
        const grammarDetailPanel     = document.getElementById('grammar-detail-panel');
        const grammarBackBtn         = document.getElementById('grammar-panel-back-btn');
        const grammarPanelTitle      = document.getElementById('grammar-panel-title');
        const grammarDeleteBtn       = document.getElementById('grammar-delete-folder-btn');
        const grammarEditStatus      = document.getElementById('grammar-edit-status');

        const grammarVideoIframe     = document.getElementById('grammar-video-iframe');
        const grammarEditYoutubeBar  = document.getElementById('grammar-edit-youtube-bar');
        const grammarEditYoutubeInp  = document.getElementById('grammar-edit-youtube-input');
        const grammarEditYoutubeBtn  = document.getElementById('grammar-edit-youtube-btn');

        const grammarDriveIframe     = document.getElementById('grammar-drive-iframe');
        const grammarDetailBtn       = document.getElementById('grammar-detail-btn');
        const grammarEditDriveBar    = document.getElementById('grammar-edit-drive-bar');
        const grammarEditDriveInp    = document.getElementById('grammar-edit-drive-input');
        const grammarEditDriveBtn    = document.getElementById('grammar-edit-drive-btn');

        // [MỚI] Tài liệu học / làm bài — Google Docs/Sheets
        const grammarDocBlock        = document.getElementById('grammar-doc-block');
        const grammarDocIframe       = document.getElementById('grammar-doc-iframe');
        const grammarDocOpenBtn      = document.getElementById('grammar-doc-open-btn');
        const grammarEditDocBar      = document.getElementById('grammar-edit-doc-bar');
        const grammarEditDocInp      = document.getElementById('grammar-edit-doc-input');
        const grammarEditDocBtn      = document.getElementById('grammar-edit-doc-btn');

        const grammarQuizOpenBtn     = document.getElementById('grammar-quiz-open-btn');
        const grammarEditQuizBar     = document.getElementById('grammar-edit-quiz-bar');
        const grammarEditQuizInp     = document.getElementById('grammar-edit-quiz-input');
        const grammarEditQuizBtn     = document.getElementById('grammar-edit-quiz-btn');

        const searchInput       = document.getElementById('grammar-search-input');
        const searchClear       = document.getElementById('grammar-search-clear');
        const quizModal          = document.getElementById('grammar-quiz-modal');
        const quizIframe         = document.getElementById('grammar-quiz-iframe');
        const quizClose          = document.getElementById('grammar-quiz-close');

        if (!grammarFolderGrid || !grammarDetailPanel) return;

        // Dữ liệu folder ngữ pháp giờ được tải động từ bảng "grammar_folders" trên Supabase
        // (xem file SQL "grammar_folders_setup.sql" để tạo bảng + chèn 4 folder mẫu ban đầu).
        // Chỉ tài khoản trong TEACHER_EMAILS (lddbaiu@gmail.com) mới có quyền
        // thêm / sửa / xóa — quyền này được chặn ở CẢ giao diện lẫn RLS trên Supabase.
        let GRAMMAR_DATA = [];
        let currentFolderId = null;
        let grammarCompletedFolderIds = new Set(); // [MỚI] các folder_id (dạng chuỗi) học viên đã hoàn thành

        // ----- [MỚI] THEO DÕI TIẾN ĐỘ NGỮ PHÁP -----
        // 1 folder ngữ pháp được tính là "đã hoàn thành" khi học viên: đã bấm nút "Làm bài
        // kiểm tra" VÀ ở lại làm bài ít nhất 20 giây trước khi đóng lại (đo bằng thời gian
        // giữa lúc mở và lúc đóng modal bài kiểm tra — xem closeGrammarQuiz() bên dưới).
        // Lưu vào bảng "grammar_completions" (xem file SQL "grammar_completions_setup.sql").
        const grammarProgressSentThisSession = {}; // `${folder_id}:${field}` -> đã gửi trong phiên này chưa
        async function markGrammarProgress(folderId, patch) {
            if (!folderId || !currentUserId || isTeacher) return;
            // [QUAN TRỌNG] Mỗi lần gọi chỉ gửi ĐÚNG 1 trường (quiz_opened HOẶC quiz_engaged),
            // không gộp chung 2 trường — nhờ vậy khi upsert, Postgres chỉ cập nhật đúng trường
            // được gửi và TỰ GIỮ NGUYÊN trường còn lại (tránh ghi đè nhầm tiến độ đã lưu từ
            // phiên trước).
            const field = Object.keys(patch)[0];
            const cacheKey = folderId + ':' + field;
            if (grammarProgressSentThisSession[cacheKey]) return; // đã gửi rồi trong phiên này
            grammarProgressSentThisSession[cacheKey] = true;
            try {
                const { error } = await sb.from('grammar_completions').upsert(Object.assign({
                    user_id: currentUserId,
                    folder_id: folderId,
                    updated_at: new Date().toISOString()
                }, patch), { onConflict: 'user_id,folder_id' });
                if (error) {
                    console.error('Lỗi khi lưu tiến độ ngữ pháp:', error.message);
                    grammarProgressSentThisSession[cacheKey] = false; // cho phép thử lại
                } else {
                    renderProfileAchievements(); // cập nhật ngay điểm chuyên cần, không cần đợi mở hồ sơ
                }
            } catch (err) {
                console.error('Lỗi ngoại lệ khi lưu tiến độ ngữ pháp:', err.message);
                grammarProgressSentThisSession[cacheKey] = false;
            }
        }

        // [SỬA] Tiêu chí "đã phát video" (cần YouTube IFrame API) đổi thành đơn giản và chắc
        // chắn hơn: đã bấm mở bài kiểm tra VÀ ở lại làm bài ít nhất 20 giây trước khi đóng lại.
        let grammarQuizOpenedAt = null; // thời điểm bấm mở modal bài kiểm tra (Date.now())
        const GRAMMAR_QUIZ_MIN_ENGAGE_MS = 20 * 1000;

        function escapeHtmlGrammar(str) {
            return String(str == null ? '' : str).replace(/[&<>"']/g, ch => ({
                '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
            }[ch]));
        }

        // Nhận 1 link YouTube bất kỳ (watch/youtu.be/shorts/embed) → trả về link embed chuẩn
        function youtubeEmbedUrl(rawUrl) {
            const url = (rawUrl || '').trim();
            if (!url) return '';
            const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|shorts\/|watch\?v=|watch\?.*[?&]v=))([a-zA-Z0-9_-]{6,})/);
            if (match) return `https://www.youtube.com/embed/${match[1]}?enablejsapi=1`;
            return url; // không nhận diện được thì dùng nguyên link đã dán (best-effort)
        }

        // Nhận 1 link chia sẻ Google Drive bất kỳ → trích ra ID file
        function driveFileId(rawUrl) {
            const url = (rawUrl || '').trim();
            if (!url) return null;
            let match = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
            if (match) return match[1];
            match = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
            if (match) return match[1];
            if (/^[a-zA-Z0-9_-]{10,}$/.test(url)) return url; // có thể người dùng dán sẵn ID
            return null;
        }
        function drivePreviewUrl(rawUrl) {
            const id = driveFileId(rawUrl);
            return id ? `https://drive.google.com/file/d/${id}/preview` : 'about:blank';
        }
        function driveViewUrl(rawUrl) {
            const id = driveFileId(rawUrl);
            return id ? `https://drive.google.com/file/d/${id}/view` : (rawUrl || '').trim();
        }

        // [MỚI] Nhận 1 link Google Docs/Sheets/Slides/Forms bất kỳ → trích loại tài liệu + ID.
        // Lưu ý: file phải được bật chia sẻ "Bất kỳ ai có đường liên kết" thì mới xem/nhúng được.
        function googleDocFileInfo(rawUrl) {
            const url = (rawUrl || '').trim();
            if (!url) return null;
            let match = url.match(/docs\.google\.com\/(document|spreadsheets|presentation|forms)\/d\/([a-zA-Z0-9_-]+)/);
            if (match) return { type: match[1], id: match[2] };
            if (/^[a-zA-Z0-9_-]{20,}$/.test(url)) return { type: 'document', id: url }; // lỡ dán sẵn ID
            return null;
        }
        // Link nhúng xem trước ngay trong trang (không cần "Xuất bản lên web")
        function googleDocEmbedUrl(rawUrl) {
            const info = googleDocFileInfo(rawUrl);
            if (!info) return 'about:blank';
            if (info.type === 'forms') return `https://docs.google.com/forms/d/${info.id}/viewform?embedded=true`;
            return `https://docs.google.com/${info.type}/d/${info.id}/preview`;
        }
        // Link mở toàn màn hình (tab mới) — mở đúng chế độ chỉnh sửa/làm bài
        function googleDocOpenUrl(rawUrl) {
            const info = googleDocFileInfo(rawUrl);
            if (!info) return (rawUrl || '').trim();
            if (info.type === 'forms') return `https://docs.google.com/forms/d/${info.id}/viewform`;
            return `https://docs.google.com/${info.type}/d/${info.id}/edit`;
        }

        // ===== SUPABASE: CRUD cho bảng "grammar_folders" =====
        async function loadGrammarFoldersFromDB() {
            try {
                const { data, error } = await sb
                    .from('grammar_folders')
                    .select('*')
                    .order('id', { ascending: true });
                if (error) throw error;
                GRAMMAR_DATA = data || [];
            } catch (err) {
                console.error('Lỗi khi tải danh sách folder ngữ pháp:', err.message);
                GRAMMAR_DATA = [];
            }
        }

        // Tạo 1 folder mới (rỗng, sẵn sàng để giảng viên chỉnh sửa) — chỉ giảng viên được gọi
        async function createGrammarFolderDB() {
            const payload = {
                title: 'Folder mới (bấm vào tiêu đề để đổi tên)',
                youtube_url: '',
                drive_url: '',
                doc_url: '',
                quiz_url: '',
                created_by: currentEmail
            };
            const { data, error } = await sb
                .from('grammar_folders')
                .insert(payload)
                .select()
                .single();
            if (error) throw error;
            return data;
        }

        // Cập nhật 1 hoặc nhiều trường của 1 folder — dùng cho autosave từng phần
        async function updateGrammarFolderDB(folderId, fields) {
            const payload = { ...fields, updated_at: new Date().toISOString(), updated_by: currentEmail };
            const { error } = await sb
                .from('grammar_folders')
                .update(payload)
                .eq('id', folderId);
            if (error) throw error;
        }

        // Xóa 1 folder
        async function deleteGrammarFolderDB(folderId) {
            const { error } = await sb
                .from('grammar_folders')
                .delete()
                .eq('id', folderId);
            if (error) throw error;
        }

        // Cập nhật 1 folder trong mảng GRAMMAR_DATA đang giữ trên trình duyệt (sau khi lưu thành công)
        function patchLocalFolder(folderId, fields) {
            const f = GRAMMAR_DATA.find(x => String(x.id) === String(folderId));
            if (f) Object.assign(f, fields);
        }

        // Helper: hiển thị folder list, ẩn panel chi tiết
        function showFolderList() {
            grammarFolderGrid.style.display = '';
            grammarPanels.style.display = 'none';
            grammarDetailPanel.classList.remove('active');
            currentFolderId = null;
        }

        // Render danh sách thẻ folder (tải danh sách từ Supabase trước khi vẽ)
        function grammarCardInnerHtml(folder, isDone) {
            return `
                📁 ${escapeHtmlGrammar(folder.title)}${isDone ? ' ✅' : ''}
                ${isTeacher ? `<button type="button" class="grammar-card-delete-btn" data-folder-id="${folder.id}" title="Xóa folder này">🗑️</button>` : ''}
            `;
        }

        async function renderGrammarFolders() {
            if (grammarAdminBar) grammarAdminBar.style.display = isTeacher ? 'flex' : 'none';
            grammarFolderGrid.innerHTML = '<p class="grammar-loading-msg">Đang tải danh sách folder...</p>';

            await loadGrammarFoldersFromDB();

            // [MỚI] Tải danh sách folder ngữ pháp học viên đã hoàn thành (để tô nền xanh lá)
            if (currentUserId && !isTeacher) {
                try {
                    const { data: rows, error } = await sb.from('grammar_completions')
                        .select('folder_id, quiz_opened, quiz_engaged').eq('user_id', currentUserId);
                    if (error) throw error;
                    grammarCompletedFolderIds = new Set(
                        (rows || []).filter(r => r.quiz_opened && r.quiz_engaged).map(r => String(r.folder_id))
                    );
                } catch (err) {
                    console.error('Lỗi khi tải tiến độ ngữ pháp:', err.message);
                }
            }

            grammarFolderGrid.innerHTML = '';
            if (GRAMMAR_DATA.length === 0) {
                grammarFolderGrid.innerHTML = '<p class="grammar-empty-msg">Chưa có folder nào.</p>';
            } else {
                GRAMMAR_DATA.forEach(folder => {
                    const card = document.createElement('div');
                    const isDone = grammarCompletedFolderIds.has(String(folder.id));
                    card.className = 'folder-card grammar-folder-card' + (isDone ? ' grammar-folder-done' : '');
                    card.dataset.folderId = folder.id;
                    card.innerHTML = grammarCardInnerHtml(folder, isDone);
                    card.addEventListener('click', (e) => {
                        if (e.target.closest('.grammar-card-delete-btn')) return; // nút xóa xử lý riêng
                        openFolder(folder);
                    });
                    grammarFolderGrid.appendChild(card);
                });
            }

            // Nếu ô tìm kiếm đang có nội dung, áp dụng lại bộ lọc cho danh sách vừa tải
            if (searchInput && searchInput.value.trim()) doSearch(searchInput.value);
        }

        // Xóa folder ngay trên thẻ (danh sách) — chỉ giảng viên thấy nút này
        grammarFolderGrid.addEventListener('click', async (e) => {
            const btn = e.target.closest('.grammar-card-delete-btn');
            if (!btn || !isTeacher) return;
            const folderId = btn.dataset.folderId;
            const folder = GRAMMAR_DATA.find(f => String(f.id) === String(folderId));
            if (!confirm(`Xóa folder "${folder ? folder.title : ''}"? Hành động này không thể hoàn tác.`)) return;
            btn.disabled = true;
            try {
                await deleteGrammarFolderDB(folderId);
                await renderGrammarFolders();
            } catch (err) {
                alert('Xóa folder thất bại: ' + err.message);
                btn.disabled = false;
            }
        });

        // Thêm folder mới — tạo 1 folder rỗng trên Supabase rồi mở luôn để giảng viên nhập liệu
        if (grammarAddFolderBtn) {
            grammarAddFolderBtn.addEventListener('click', async () => {
                if (!isTeacher) return;
                grammarAddFolderBtn.disabled = true;
                grammarAddFolderBtn.textContent = 'Đang tạo...';
                try {
                    const newFolder = await createGrammarFolderDB();
                    GRAMMAR_DATA.push(newFolder);
                    openFolder(newFolder);
                } catch (err) {
                    alert('Tạo folder mới thất bại: ' + err.message);
                } finally {
                    grammarAddFolderBtn.disabled = false;
                    grammarAddFolderBtn.textContent = '➕ Thêm folder mới';
                }
            });
        }

        // Mở 1 folder → hiển thị panel chi tiết, đổ dữ liệu vào video/ảnh/bài kiểm tra
        function openFolder(folder) {
            currentFolderId = folder.id;
            grammarFolderGrid.style.display = 'none';
            grammarPanels.style.display = 'block';
            grammarDetailPanel.classList.add('active');
            grammarEditStatus.textContent = '';

            // Tiêu đề (chỉ giảng viên mới sửa được trực tiếp)
            grammarPanelTitle.textContent = folder.title || '';
            grammarPanelTitle.contentEditable = isTeacher ? 'true' : 'false';
            grammarPanelTitle.classList.toggle('grammar-editable', isTeacher);

            // Video YouTube
            grammarVideoIframe.src = youtubeEmbedUrl(folder.youtube_url) || 'about:blank';
            if (grammarEditYoutubeBar) grammarEditYoutubeBar.style.display = isTeacher ? 'flex' : 'none';
            if (grammarEditYoutubeInp) grammarEditYoutubeInp.value = folder.youtube_url || '';

            // Hình ảnh minh họa (Google Drive)
            grammarDriveIframe.src = drivePreviewUrl(folder.drive_url);
            grammarDetailBtn.dataset.quizUrl = driveViewUrl(folder.drive_url);
            if (grammarEditDriveBar) grammarEditDriveBar.style.display = isTeacher ? 'flex' : 'none';
            if (grammarEditDriveInp) grammarEditDriveInp.value = folder.drive_url || '';

            // [MỚI] Tài liệu học / làm bài (Google Docs/Sheets) — ẩn cả khối với học viên nếu
            // giảng viên chưa dán link nào, nhưng vẫn hiện với giảng viên để dán link mới.
            if (grammarDocBlock) grammarDocBlock.style.display = (isTeacher || folder.doc_url) ? '' : 'none';
            if (grammarDocIframe) grammarDocIframe.src = folder.doc_url ? googleDocEmbedUrl(folder.doc_url) : 'about:blank';
            if (grammarDocOpenBtn) grammarDocOpenBtn.dataset.docUrl = folder.doc_url ? googleDocOpenUrl(folder.doc_url) : '';
            if (grammarEditDocBar) grammarEditDocBar.style.display = isTeacher ? 'flex' : 'none';
            if (grammarEditDocInp) grammarEditDocInp.value = folder.doc_url || '';

            // Bài kiểm tra
            grammarQuizOpenBtn.dataset.quizUrl = folder.quiz_url || '';
            if (grammarEditQuizBar) grammarEditQuizBar.style.display = isTeacher ? 'flex' : 'none';
            if (grammarEditQuizInp) grammarEditQuizInp.value = folder.quiz_url || '';

            // Nút xóa folder (trong panel chi tiết) — chỉ giảng viên
            grammarDeleteBtn.style.display = isTeacher ? 'inline-block' : 'none';
        }

        // Nút quay lại danh sách folder
        grammarBackBtn.addEventListener('click', showFolderList);

        // ===== AUTOSAVE: TIÊU ĐỀ (giảng viên gõ trực tiếp vào tiêu đề) =====
        let grammarTitleSaveTimer = null;
        grammarPanelTitle.addEventListener('input', () => {
            if (!isTeacher || currentFolderId === null) return;
            grammarEditStatus.textContent = 'Đang gõ...';
            clearTimeout(grammarTitleSaveTimer);
            grammarTitleSaveTimer = setTimeout(async () => {
                const newTitle = grammarPanelTitle.textContent.trim();
                try {
                    await updateGrammarFolderDB(currentFolderId, { title: newTitle });
                    patchLocalFolder(currentFolderId, { title: newTitle });
                    grammarEditStatus.textContent = '💾 Đã lưu tiêu đề.';
                } catch (err) {
                    grammarEditStatus.textContent = '❌ Lưu thất bại: ' + err.message;
                }
            }, 800);
        });

        // ===== CẬP NHẬT LINK YOUTUBE: dán link rồi bấm nút =====
        if (grammarEditYoutubeBtn) {
            grammarEditYoutubeBtn.addEventListener('click', async () => {
                if (!isTeacher || currentFolderId === null) return;
                const url = grammarEditYoutubeInp.value.trim();
                if (!url) { alert('Vui lòng dán link YouTube trước khi cập nhật.'); return; }
                grammarEditYoutubeBtn.disabled = true;
                const oldLabel = grammarEditYoutubeBtn.textContent;
                grammarEditYoutubeBtn.textContent = 'Đang lưu...';
                try {
                    await updateGrammarFolderDB(currentFolderId, { youtube_url: url });
                    patchLocalFolder(currentFolderId, { youtube_url: url });
                    grammarVideoIframe.src = youtubeEmbedUrl(url);
                    grammarEditYoutubeBtn.textContent = '✅ Đã cập nhật';
                    setTimeout(() => { grammarEditYoutubeBtn.textContent = oldLabel; grammarEditYoutubeBtn.disabled = false; }, 1300);
                } catch (err) {
                    alert('Cập nhật video thất bại: ' + err.message);
                    grammarEditYoutubeBtn.textContent = oldLabel;
                    grammarEditYoutubeBtn.disabled = false;
                }
            });
        }

        // ===== CẬP NHẬT LINK GOOGLE DRIVE: dán link rồi bấm nút =====
        if (grammarEditDriveBtn) {
            grammarEditDriveBtn.addEventListener('click', async () => {
                if (!isTeacher || currentFolderId === null) return;
                const url = grammarEditDriveInp.value.trim();
                if (!url) { alert('Vui lòng dán link Google Drive trước khi cập nhật.'); return; }
                grammarEditDriveBtn.disabled = true;
                const oldLabel = grammarEditDriveBtn.textContent;
                grammarEditDriveBtn.textContent = 'Đang lưu...';
                try {
                    await updateGrammarFolderDB(currentFolderId, { drive_url: url });
                    patchLocalFolder(currentFolderId, { drive_url: url });
                    grammarDriveIframe.src = drivePreviewUrl(url);
                    grammarDetailBtn.dataset.quizUrl = driveViewUrl(url);
                    grammarEditDriveBtn.textContent = '✅ Đã cập nhật';
                    setTimeout(() => { grammarEditDriveBtn.textContent = oldLabel; grammarEditDriveBtn.disabled = false; }, 1300);
                } catch (err) {
                    alert('Cập nhật ảnh thất bại: ' + err.message);
                    grammarEditDriveBtn.textContent = oldLabel;
                    grammarEditDriveBtn.disabled = false;
                }
            });
        }

        // [MỚI] ===== CẬP NHẬT LINK TÀI LIỆU (Google Docs/Sheets): dán link rồi bấm nút =====
        if (grammarEditDocBtn) {
            grammarEditDocBtn.addEventListener('click', async () => {
                if (!isTeacher || currentFolderId === null) return;
                const url = grammarEditDocInp.value.trim();
                if (!url) { alert('Vui lòng dán link Google Docs/Sheets trước khi cập nhật.'); return; }
                grammarEditDocBtn.disabled = true;
                const oldLabel = grammarEditDocBtn.textContent;
                grammarEditDocBtn.textContent = 'Đang lưu...';
                try {
                    await updateGrammarFolderDB(currentFolderId, { doc_url: url });
                    patchLocalFolder(currentFolderId, { doc_url: url });
                    if (grammarDocIframe) grammarDocIframe.src = googleDocEmbedUrl(url);
                    if (grammarDocOpenBtn) grammarDocOpenBtn.dataset.docUrl = googleDocOpenUrl(url);
                    if (grammarDocBlock) grammarDocBlock.style.display = '';
                    grammarEditDocBtn.textContent = '✅ Đã cập nhật';
                    setTimeout(() => { grammarEditDocBtn.textContent = oldLabel; grammarEditDocBtn.disabled = false; }, 1300);
                } catch (err) {
                    alert('Cập nhật tài liệu thất bại: ' + err.message + (/doc_url/i.test(err.message || '') ? ' — hãy chạy file SQL "grammar_folders_add_doc_url.sql" trước.' : ''));
                    grammarEditDocBtn.textContent = oldLabel;
                    grammarEditDocBtn.disabled = false;
                }
            });
        }

        // [MỚI] Nút "Mở tài liệu" → mở toàn màn hình ở tab mới (giống nút "Xem chi tiết" ảnh)
        if (grammarDocOpenBtn) {
            grammarDocOpenBtn.addEventListener('click', () => {
                const url = grammarDocOpenBtn.dataset.docUrl;
                if (url) window.open(url, '_blank');
                else alert('Giảng viên chưa dán link tài liệu cho bài này.');
            });
        }

        // ===== CẬP NHẬT LINK BÀI KIỂM TRA: dán link rồi bấm nút =====
        if (grammarEditQuizBtn) {
            grammarEditQuizBtn.addEventListener('click', async () => {
                if (!isTeacher || currentFolderId === null) return;
                const url = grammarEditQuizInp.value.trim();
                if (!url) { alert('Vui lòng dán link bài kiểm tra trước khi cập nhật.'); return; }
                grammarEditQuizBtn.disabled = true;
                const oldLabel = grammarEditQuizBtn.textContent;
                grammarEditQuizBtn.textContent = 'Đang lưu...';
                try {
                    await updateGrammarFolderDB(currentFolderId, { quiz_url: url });
                    patchLocalFolder(currentFolderId, { quiz_url: url });
                    grammarQuizOpenBtn.dataset.quizUrl = url;
                    grammarEditQuizBtn.textContent = '✅ Đã cập nhật';
                    setTimeout(() => { grammarEditQuizBtn.textContent = oldLabel; grammarEditQuizBtn.disabled = false; }, 1300);
                } catch (err) {
                    alert('Cập nhật bài kiểm tra thất bại: ' + err.message);
                    grammarEditQuizBtn.textContent = oldLabel;
                    grammarEditQuizBtn.disabled = false;
                }
            });
        }

        // ===== XÓA FOLDER ĐANG MỞ (trong panel chi tiết) =====
        grammarDeleteBtn.addEventListener('click', async () => {
            if (!isTeacher || currentFolderId === null) return;
            const folder = GRAMMAR_DATA.find(f => String(f.id) === String(currentFolderId));
            if (!confirm(`Xóa folder "${folder ? folder.title : ''}"? Hành động này không thể hoàn tác.`)) return;
            grammarDeleteBtn.disabled = true;
            try {
                await deleteGrammarFolderDB(currentFolderId);
                showFolderList();
                await renderGrammarFolders();
            } catch (err) {
                alert('Xóa folder thất bại: ' + err.message);
            } finally {
                grammarDeleteBtn.disabled = false;
            }
        });

        // Nút xem chi tiết hình minh họa → mở tab mới (tránh lỗi iframe Google Drive)
        grammarDetailBtn.addEventListener('click', () => {
            const url = grammarDetailBtn.dataset.quizUrl;
            if (url) window.open(url, '_blank');
        });

        // Nút kiểm tra → mở modal
        grammarQuizOpenBtn.addEventListener('click', () => {
            const url = grammarQuizOpenBtn.dataset.quizUrl;
            if (url && quizModal && quizIframe) {
                quizIframe.src = url;
                quizModal.style.display = 'flex';
                quizModal.querySelector('span').textContent = '✏️ Bài kiểm tra ngữ pháp';
            }
            grammarQuizOpenedAt = Date.now(); // [MỚI] để tính thời gian ở lại khi đóng
            markGrammarProgress(currentFolderId, { quiz_opened: true });
        });

        // [MỚI] Đóng modal bài kiểm tra — nếu đã ở lại đủ 20 giây trở lên thì tính là đã
        // "làm bài kiểm tra" đủ điều kiện hoàn thành (gộp cùng quiz_opened ở trên để ra
        // tiêu chí hoàn thành ngữ pháp: đã mở bài kiểm tra + ở lại làm ít nhất 20 giây).
        function closeGrammarQuiz() {
            quizModal.style.display = 'none';
            quizIframe.src = 'about:blank';
            if (grammarQuizOpenedAt && currentFolderId) {
                const elapsedMs = Date.now() - grammarQuizOpenedAt;
                if (elapsedMs >= GRAMMAR_QUIZ_MIN_ENGAGE_MS && currentUserId && !isTeacher) {
                    markGrammarProgress(currentFolderId, { quiz_engaged: true });
                    // [MỚI] Tô ngay nền xanh lá cho thẻ folder này (khỏi chờ tải lại danh sách)
                    grammarCompletedFolderIds.add(String(currentFolderId));
                    const card = grammarFolderGrid.querySelector(`.grammar-folder-card[data-folder-id="${currentFolderId}"]`);
                    const folder = GRAMMAR_DATA.find(f => String(f.id) === String(currentFolderId));
                    if (card && folder && !card.classList.contains('grammar-folder-done')) {
                        card.classList.add('grammar-folder-done');
                        card.innerHTML = grammarCardInnerHtml(folder, true);
                    }
                }
            }
            grammarQuizOpenedAt = null;
        }
        // Đóng modal kiểm tra
        if (quizClose) {
            quizClose.addEventListener('click', closeGrammarQuiz);
        }
        if (quizModal) {
            quizModal.addEventListener('click', (e) => {
                if (e.target === quizModal) closeGrammarQuiz();
            });
        }

        // Thanh tìm kiếm (tìm trên danh sách thẻ folder hiện có — được truy vấn lại mỗi lần
        // vì danh sách folder giờ là động, không còn cố định như trước)
        const noResults = document.createElement('div');
        noResults.id = 'grammar-no-results';
        noResults.textContent = 'Không tìm thấy kết quả phù hợp.';
        grammarFolderGrid.after(noResults);

        function doSearch(query) {
            const q = query.trim().toLowerCase()
                .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            let visibleCount = 0;
            const cards = grammarFolderGrid.querySelectorAll('.grammar-folder-card');

            cards.forEach(card => {
                const text = card.textContent.toLowerCase()
                    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                const match = !q || text.includes(q);
                card.classList.toggle('search-hidden', !match);
                card.classList.toggle('search-match', !!q && match);
                if (match) visibleCount++;
            });

            noResults.classList.toggle('visible', cards.length > 0 && visibleCount === 0);
            searchClear.classList.toggle('visible', !!q);
        }

        searchInput.addEventListener('input', () => {
            doSearch(searchInput.value);
        });

        searchClear.addEventListener('click', () => {
            searchInput.value = '';
            doSearch('');
            searchInput.focus();
        });

        // Tải danh sách folder lần đầu, và tải lại mỗi khi bấm vào tab "Ngữ pháp"
        // (đảm bảo danh sách + quyền giảng viên luôn được cập nhật mới nhất)
        renderGrammarFolders();
        const grammarNavBtn = document.querySelector('.main-tab-btn[data-main-target="tab-ngu-phap"]');
        if (grammarNavBtn) grammarNavBtn.addEventListener('click', renderGrammarFolders);

    })();
    // ===== KẾT THÚC LOGIC TAB NGỮ PHÁP =====


    // =====================================================================
