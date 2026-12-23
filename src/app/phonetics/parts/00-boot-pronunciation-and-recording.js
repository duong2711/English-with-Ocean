document.addEventListener('DOMContentLoaded', () => {

    // --- CẤU HÌNH SUPABASE (GIỮ NGUYÊN) ---
    const SUPABASE_URL = 'https://ywqbaksmmtvwbojcgsdd.supabase.co'; 
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl3cWJha3NtbXR2d2JvamNnc2RkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIxNjc3NTAsImV4cCI6MjA5Nzc0Mzc1MH0.vhgt7cB6w2elm-MXY57U_wJtYkJQHDFAEsJwAArOjhQ'; 
    const AUDIO_BUCKET_NAME = 'audio_comments'; 
    const AVATAR_BUCKET_NAME = 'avatars'; // Bucket lưu ảnh đại diện — cần tạo trong Supabase Storage (xem hướng dẫn)
    // [MỚI] 2 bucket phục vụ module "IELTS Listening Test" (tab Kiểm tra) — cần tạo trong
    // Supabase Storage, xem file "ielts_listening_setup.sql" đi kèm để tạo tự động.
    const ILT_AUDIO_BUCKET = 'ielts_listening_audio'; // Bucket lưu file mp3 bài nghe
    const ILT_IMAGE_BUCKET = 'ielts_listening_images'; // Bucket lưu hình minh hoạ chèn trong bài nghe
    const IRT_IMAGE_BUCKET = 'ielts_reading_images'; // Bucket lưu hình minh hoạ (đoạn văn / câu hỏi) trong bài đọc
    // [MỚI] Bucket phục vụ khối "hình ảnh" trong phần soạn câu hỏi của "Nghe lv3" (tab Luyện kỹ
    // năng) — cần tự tạo bucket PUBLIC này trong Supabase Storage (giống hệt cách tạo bucket
    // "ielts_listening_images" ở trên) trước khi giảng viên có thể tải ảnh lên.
    const LN3_IMAGE_BUCKET = 'listening_lv3_images';
    const AVATAR_MAX_BYTES = 15 * 1024 * 1024; // Giới hạn 15MB cho ảnh đại diện gốc trước khi cắt
    // Email của (các) giảng viên — được quyền xem mọi bài dịch và để lại nhận xét.
    // ⚠️ Sửa danh sách này thành email thật của giảng viên (đúng email dùng để đăng nhập).
    // Nhớ cập nhật CÙNG danh sách này trong policy RLS ở Supabase (xem hướng dẫn SQL).
    const TEACHER_EMAILS = ['lddbaiu@gmail.com'];
    // [MỚI] Edge Function xử lý việc giảng viên "xem như học viên" — cần triển khai trên
    // Supabase (xem file "impersonate-student-edge-function.ts" + hướng dẫn đi kèm).
    const IMPERSONATE_FUNCTION_URL = `${SUPABASE_URL}/functions/v1/impersonate-student`;
    // [MỚI] Edge Function tra file âm thanh thật từ Merriam-Webster Dictionary API — cần
    // triển khai trên Supabase (xem file "merriam-audio-lookup-edge-function.ts" + hướng
    // dẫn đi kèm). Phải gọi qua Edge Function trung gian vì Merriam-Webster không đảm bảo
    // hỗ trợ CORS cho request gọi thẳng từ trình duyệt, và để không lộ API key ra phía
    // trình duyệt (key được cấu hình dưới dạng "secret" trên Supabase, không nằm trong file
    // này). Nếu chưa triển khai Edge Function này, hệ thống tự động lùi về Web Speech API
    // (giọng máy) như mô tả trong hàm phoneticsSpeak bên dưới — không lỗi, không cần sửa gì.
    const MERRIAM_WEBSTER_FUNCTION_URL = `${SUPABASE_URL}/functions/v1/merriam-audio-lookup`;
    // [MỚI] Edge Function tra file âm thanh Anh-Anh (British) thật từ Cambridge Dictionary —
    // đây là nguồn ưu tiên SỐ 1 (giọng Anh-Anh chuẩn, quen thuộc với người học ở Việt Nam).
    // Cambridge KHÔNG có API chính thức nên Edge Function này phải "cào" (scrape) trực tiếp
    // trang dictionary.cambridge.org — vì vậy có thể kém ổn định hơn Merriam-Webster (Cambridge
    // đổi giao diện trang bất kỳ lúc nào có thể khiến việc cào bị hỏng). Xem file
    // "cambridge-audio-lookup-edge-function.ts" để triển khai + hiểu rõ rủi ro này.
    const CAMBRIDGE_FUNCTION_URL = `${SUPABASE_URL}/functions/v1/cambridge-audio-lookup`;
    // [MỚI] Edge Function xác thực "Gmail liên kết" khi học viên đăng nhập trên một thiết bị/
    // trình duyệt MỚI (chưa từng đăng nhập tài khoản này) — cần triển khai trên Supabase (xem
    // file "verify-device-edge-function.ts" + "verified_devices_setup.sql" đi kèm hướng dẫn).
    const VERIFY_DEVICE_FUNCTION_URL = `${SUPABASE_URL}/functions/v1/verify-device`;
    // [MỚI] Google OAuth Client ID dùng riêng cho bước "Xác thực thiết bị mới" bên dưới (khác
    // với việc bật provider Google cho nút "Đăng nhập bằng Google" ở màn đăng nhập chính — 2 cái
    // không liên quan tới nhau, có thể dùng chung 1 Client ID nếu muốn).
    // Cách lấy: Google Cloud Console -> APIs & Services -> Credentials -> Create Credentials ->
    // OAuth client ID -> loại "Web application" -> thêm domain đang host trang này (vd:
    // https://tencuaban.com, hoặc https://tencuaban.github.io) vào mục "Authorized JavaScript
    // origins" (KHÔNG cần "Authorized redirect URIs" cho cách dùng ở đây).
    // ⚠️ Bắt buộc dán đúng giá trị thật vào đây thì bước xác thực thiết bị mới mới hoạt động —
    // để nguyên chuỗi mẫu bên dưới sẽ báo lỗi khi học viên đăng nhập trên thiết bị mới.
    const GOOGLE_CLIENT_ID = '893907165732-23koh2sder945jeu8dpqgkt1r914f12r.apps.googleusercontent.com';
    // [MỚI] Tiền tố khoá lưu trong localStorage của trình duyệt — mỗi tài khoản học viên có 1
    // "device_token" riêng trên mỗi thiết bị/trình duyệt, dùng để các lần đăng nhập SAU trên
    // đúng thiết bị đó không phải xác thực Gmail lại nữa. Không giới hạn số thiết bị được lưu.
    const DEVICE_TOKEN_STORAGE_PREFIX = 'ldd_device_token::';
    const { createClient } = supabase;
    const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    if (window.initLDDWritingAPI) window.initLDDWritingAPI(sb);
    // ------------------------------------------

    // ================== [MỚI] Chọn giọng đọc tiếng Anh tự nhiên (kiểu Cambridge) ==================
    // Web Speech API chỉ dùng được giọng máy có sẵn trên máy người dùng (không phải file ghi âm
    // thật như Cambridge Dictionary), nên không thể ra ĐÚNG giọng đó. Nhưng ta có thể chủ động
    // chọn giọng "Natural/Online" chất lượng cao nhất đang có, ưu tiên giọng Anh-Anh (gần với
    // chất giọng chuẩn mực mà Cambridge hay dùng), thay vì để trình duyệt tự chọn giọng mặc định
    // (thường là giọng robot, chất lượng thấp). Hàm này được khai báo ở scope ngoài cùng nên mọi
    // khối code khác trong file (kể cả nằm trong IIFE riêng) đều gọi được bình thường.
    let phoneticsVoicesCache = [];
    function phoneticsRefreshVoices() {
        if (!('speechSynthesis' in window)) return;
        const list = window.speechSynthesis.getVoices();
        if (list && list.length) phoneticsVoicesCache = list;
    }
    if ('speechSynthesis' in window) {
        phoneticsRefreshVoices();
        // Một số trình duyệt (đặc biệt Chrome) nạp xong danh sách giọng đọc SAU khi trang đã chạy
        // xong, nên phải lắng nghe sự kiện này để cập nhật lại danh sách khi nó nạp xong.
        window.speechSynthesis.onvoiceschanged = phoneticsRefreshVoices;
    }
    // Thứ tự ưu tiên: tên các giọng "Natural/Online" chất lượng cao thường thấy trên Chrome/Edge/
    // Windows 11/macOS. Anh-Anh được ưu tiên trước vì gần với giọng chuẩn Cambridge hay dùng nhất,
    // sau đó mới tới Anh-Mỹ, cuối cùng là giọng tiếng Anh bất kỳ có sẵn.
    const PHONETICS_VOICE_PRIORITY = [
        'Microsoft Sonia Online (Natural) - English (United Kingdom)',
        'Microsoft Libby Online (Natural) - English (United Kingdom)',
        'Microsoft Ryan Online (Natural) - English (United Kingdom)',
        'Google UK English Female',
        'Google UK English Male',
        'Microsoft Hazel - English (United Kingdom)',
        'Daniel', // giọng Anh-Anh trên macOS/iOS
        'Microsoft Jenny Online (Natural) - English (United States)',
        'Microsoft Aria Online (Natural) - English (United States)',
        'Microsoft Guy Online (Natural) - English (United States)',
        'Google US English',
        'Samantha' // giọng Anh-Mỹ trên macOS/iOS
    ];
    function phoneticsPickVoice() {
        if (!('speechSynthesis' in window)) return null;
        const voices = phoneticsVoicesCache.length ? phoneticsVoicesCache : window.speechSynthesis.getVoices();
        if (!voices || !voices.length) return null;
        for (const name of PHONETICS_VOICE_PRIORITY) {
            const found = voices.find(v => v.name === name);
            if (found) return found;
        }
        // Không có giọng nào trong danh sách ưu tiên -> tìm giọng Anh-Anh bất kỳ, rồi Anh-Mỹ bất kỳ,
        // cuối cùng là giọng tiếng Anh bất kỳ, để vẫn tốt hơn là để trình duyệt tự chọn.
        return voices.find(v => v.lang === 'en-GB')
            || voices.find(v => v.lang === 'en-US')
            || voices.find(v => v.lang && v.lang.startsWith('en'))
            || null;
    }
    // Gán sẵn giọng + lang phù hợp cho 1 utterance. Gọi hàm này ngay sau khi tạo
    // `new SpeechSynthesisUtterance(...)`, trước khi speak().
    function phoneticsApplyVoice(utter) {
        const voice = phoneticsPickVoice();
        if (voice) {
            utter.voice = voice;
            utter.lang = voice.lang;
        } else {
            utter.lang = 'en-US'; // không tìm được giọng nào phù hợp -> để trình duyệt tự lo như trước
        }
        utter.pitch = 1;
    }

    // ================== [SỬA] Phát âm bằng âm thanh THẬT — ưu tiên Cambridge (Anh-Anh) ==================
    // Thứ tự ưu tiên (từ cao xuống thấp):
    //   1) Cambridge Dictionary — giọng Anh-Anh chuẩn, quen thuộc với người học ở VN, nhưng
    //      không có API chính thức (Edge Function phải "cào" trang web của họ) nên có thể kém
    //      ổn định hơn / có lúc tra không được.
    //   2) Merriam-Webster — giọng Anh-Mỹ thật, có API chính thức nên ổn định hơn Cambridge,
    //      dùng làm dự phòng khi Cambridge không tra được.
    //   3) Web Speech API (giọng máy) — luôn có sẵn, dùng khi cả 2 nguồn trên đều không tra được.
    // Cả 2 Edge Function đều gọi qua Supabase để tránh lỗi CORS khi gọi thẳng từ trình duyệt
    // (xem CAMBRIDGE_FUNCTION_URL, MERRIAM_WEBSTER_FUNCTION_URL và 2 file .ts đi kèm).
    let phoneticsCurrentAudio = null;
    // [MỚI] Đếm "phiên phát âm" hiện tại. Mỗi lần phoneticsStop() được gọi (tức là mỗi lần
    // phoneticsSpeak() bắt đầu 1 lượt phát mới) số này sẽ tăng lên 1. Nhờ vậy, nếu học viên bấm
    // nghe nhiều lần liên tiếp trong lúc 1 lượt tra audio thật (Cambridge/Merriam-Webster) trước đó
    // còn đang chờ phản hồi mạng (bất đồng bộ), lượt cũ sẽ tự nhận ra mình đã lỗi thời (token không
    // còn khớp) và bỏ qua, không phát ra nữa -> tránh 2 đoạn audio chồng lên nhau.
    let phoneticsSpeakToken = 0;
    // Dừng hẳn âm thanh (Cambridge/Merriam-Webster/Web Speech) đang phát dở, dùng khi bấm phát âm 1 từ khác.
    function phoneticsStop() {
        phoneticsSpeakToken++;
        if (phoneticsCurrentAudio) {
            try { phoneticsCurrentAudio.pause(); } catch (e) { /* bỏ qua */ }
            phoneticsCurrentAudio = null;
        }
        if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    }
    function phoneticsSpeakWebSpeechFallback(text, rate, onEnd) {
        if (!('speechSynthesis' in window)) { if (onEnd) onEnd(); return; }
        const utter = new SpeechSynthesisUtterance(text);
        phoneticsApplyVoice(utter);
        utter.rate = rate || 0.9;
        utter.onend = () => { if (onEnd) onEnd(); };
        utter.onerror = () => { if (onEnd) onEnd(); };
        window.speechSynthesis.speak(utter);
    }

    // ================================================================================
    // [MỚI] CHẤM PHÁT ÂM TỰ ĐỘNG BẰNG WEB SPEECH API — 100% MIỄN PHÍ, CHẠY THẲNG TRÊN
    // TRÌNH DUYỆT, KHÔNG CẦN BACKEND/API KEY.
    // Trình duyệt (chỉ Chrome/Edge/Cốc Cốc... hỗ trợ tốt — Safari/iOS KHÔNG hỗ trợ) có sẵn
    // SpeechRecognition, chuyển giọng nói của học viên thành văn bản; ta so khớp (fuzzy —
    // cho phép lệch nhẹ do trình duyệt nghe chưa chuẩn) với từ mục tiêu để báo đúng/sai.
    // Dùng cho: Flashcard "Cho bé" (20 chủ đề) và Flashcard THCS/THPT (lật thẻ để xem nghĩa).
    // [SỬA - Cloudflare Workers AI] Khung tra nhanh 1 từ (word-lookup-popup) KHÔNG còn dùng
    // engine này nữa — đã chuyển sang chấm bằng Cloudflare Workers AI (xem
    // runCFPronunciationAttempt trong khối code của word-lookup-popup) để hoạt động được cả
    // trên Safari/iOS và có điểm % thay vì chỉ đúng/sai. Gắn vào window.pronounceGate để mọi
    // khối code khác trong file (đều nằm trong các IIFE riêng) gọi được.
    // ================================================================================
    (() => {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        const pgSupported = !!SR;

        // Chuẩn hoá 1 chuỗi tiếng Anh để so khớp: chữ thường, bỏ dấu câu, gộp khoảng trắng.
        function pgNormalize(s) {
            return String(s || '')
                .toLowerCase()
                .normalize('NFKD')
                .replace(/[^a-z0-9\s'-]/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();
        }

        // Khoảng cách Levenshtein (số bước sửa tối thiểu để biến chuỗi a thành b) — dùng để
        // tính độ giống nhau (so khớp mờ) giữa lời học viên đọc và từ mục tiêu.
        function pgLevenshtein(a, b) {
            const m = a.length, n = b.length;
            if (m === 0) return n;
            if (n === 0) return m;
            const dp = new Array(n + 1);
            for (let j = 0; j <= n; j++) dp[j] = j;
            for (let i = 1; i <= m; i++) {
                let prevDiag = dp[0];
                dp[0] = i;
                for (let j = 1; j <= n; j++) {
                    const tmp = dp[j];
                    dp[j] = (a[i - 1] === b[j - 1]) ? prevDiag : 1 + Math.min(prevDiag, dp[j], dp[j - 1]);
                    prevDiag = tmp;
                }
            }
            return dp[n];
        }

        // Tỉ lệ giống nhau 0..1 (1 = giống hệt) giữa 2 chuỗi ĐÃ chuẩn hoá.
        function pgSimilarity(a, b) {
            if (!a || !b) return 0;
            const maxLen = Math.max(a.length, b.length);
            if (maxLen === 0) return 1;
            return 1 - (pgLevenshtein(a, b) / maxLen);
        }

        // 1 kết quả nhận dạng giọng nói có được coi là khớp với từ mục tiêu không?
        //  - Từ càng NGẮN thì ngưỡng càng CHẶT (1-2 ký tự sai đã lệch nghĩa rất nhiều).
        //  - Nếu kết quả nhận dạng có nhiều từ (trình duyệt nghe thêm chữ đệm xung quanh do
        //    micro nhạy/ồn), thử so khớp riêng từng từ tách rời với mục tiêu (chỉ áp dụng khi
        //    mục tiêu là 1 từ đơn — cụm từ nhiều chữ phải so khớp nguyên cụm).
        function pgIsMatch(transcript, target) {
            const t = pgNormalize(transcript);
            const g = pgNormalize(target);
            if (!t || !g) return false;
            if (t === g) return true;
            const threshold = g.length <= 4 ? 0.8 : (g.length <= 7 ? 0.72 : 0.65);
            if (pgSimilarity(t, g) >= threshold) return true;
            if (g.indexOf(' ') !== -1) return false; // mục tiêu là cụm từ -> không tách nhỏ nữa
            return t.split(' ').some(w => w && pgSimilarity(w, g) >= threshold);
        }

        let pgActiveRecognition = null; // chỉ 1 phiên nghe tại 1 thời điểm trên toàn trang

        // Dừng phiên nghe hiện tại (nếu có) — gọi khi chuyển thẻ/đóng popup/chuyển tab/ẩn trang...
        function pgStop() {
            if (pgActiveRecognition) {
                try { pgActiveRecognition.abort(); } catch (e) { /* bỏ qua */ }
                pgActiveRecognition = null;
            }
        }

        // Bắt đầu 1 phiên nghe cho 1 từ mục tiêu. callbacks có thể gồm:
        //   onStart()            — vừa bắt đầu lắng nghe (micro đang mở)
        //   onMatch(transcript)  — học viên đọc ĐÚNG (khớp với từ mục tiêu)
        //   onMismatch(heard)    — nghe được nhưng KHÔNG khớp (đọc sai / nói từ khác)
        //   onError(code)        — 'unsupported' | 'denied' | 'no-mic' | 'no-speech' | 'network' | 'error'
        //   onEnd()              — LUÔN được gọi cuối cùng (dù đúng/sai/lỗi), dùng để tắt
        //                          trạng thái "đang nghe" trên giao diện
        function pgListen(targetWord, callbacks) {
            callbacks = callbacks || {};
            if (!pgSupported) { if (callbacks.onError) callbacks.onError('unsupported'); if (callbacks.onEnd) callbacks.onEnd(); return; }
            pgStop();
            const rec = new SR();
            pgActiveRecognition = rec;
            rec.lang = 'en-US';
            rec.interimResults = false;
            rec.maxAlternatives = 5;
            rec.continuous = false;

            let handled = false;
            rec.onstart = () => { if (callbacks.onStart) callbacks.onStart(); };
            rec.onresult = (ev) => {
                handled = true;
                try {
                    const alts = [];
                    for (let i = 0; i < ev.results[0].length; i++) alts.push(ev.results[0][i].transcript);
                    const matched = alts.some(alt => pgIsMatch(alt, targetWord));
                    if (matched) { if (callbacks.onMatch) callbacks.onMatch(alts[0]); }
                    else { if (callbacks.onMismatch) callbacks.onMismatch(alts[0] || ''); }
                } catch (e) {
                    if (callbacks.onError) callbacks.onError('error');
                }
            };
            rec.onerror = (ev) => {
                handled = true;
                // [MỚI] In ra console mã lỗi gốc của trình duyệt để dễ chẩn đoán khi debug
                // (vd: mở DevTools > Console sẽ thấy chính xác Chrome báo lỗi gì).
                if (window.console && console.warn) console.warn('[pronounceGate] Lỗi SpeechRecognition:', ev.error, ev.message || '');
                let msg = 'error';
                if (ev.error === 'no-speech') msg = 'no-speech';
                else if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') msg = 'denied';
                else if (ev.error === 'audio-capture') msg = 'no-mic';
                // Chrome/Edge chạy Web Speech API bằng cách gửi audio lên server nhận dạng của
                // Google qua Internet (không phải xử lý hoàn toàn trên máy) -> mất mạng/mạng
                // chập chờn sẽ báo lỗi 'network'.
                else if (ev.error === 'network') msg = 'network';
                else if (ev.error === 'aborted') msg = 'aborted';
                if (msg !== 'aborted' && callbacks.onError) callbacks.onError(msg);
            };
            rec.onend = () => {
                pgActiveRecognition = null;
                if (!handled && callbacks.onError) callbacks.onError('no-speech');
                if (callbacks.onEnd) callbacks.onEnd();
            };
            try { rec.start(); } catch (e) {
                if (window.console && console.warn) console.warn('[pronounceGate] Lỗi khi gọi rec.start():', e);
                if (callbacks.onError) callbacks.onError('error');
                if (callbacks.onEnd) callbacks.onEnd();
            }
        }

        window.pronounceGate = { supported: pgSupported, listen: pgListen, stop: pgStop, isMatch: pgIsMatch };
    })();

    // Cache trong phiên làm việc (từ đã tra -> link mp3, hoặc null nếu xác nhận không có) để đỡ
    // gọi lại Edge Function nhiều lần cho cùng 1 từ (Cambridge có thể bị chặn nếu gọi quá dồn dập,
    // Merriam-Webster chỉ cho 1000 lượt gọi miễn phí/ngày mỗi API key).
    const cambridgeAudioCache = new Map();
    const mwAudioCache = new Map();
    async function cambridgeLookupAudioUrl(word) {
        const key = word.trim().toLowerCase();
        if (!key) return null;
        if (cambridgeAudioCache.has(key)) return cambridgeAudioCache.get(key);
        try {
            const res = await fetch(`${CAMBRIDGE_FUNCTION_URL}?word=${encodeURIComponent(key)}`);
            const data = await res.json(); // Edge Function luôn trả JSON, kể cả khi lỗi (xem file .ts)
            const url = (data && data.audioUrl) ? data.audioUrl : null;
            cambridgeAudioCache.set(key, url);
            return url;
        } catch (err) {
            console.error('Lỗi khi tra âm thanh Cambridge (có thể Edge Function chưa triển khai):', err.message);
            cambridgeAudioCache.set(key, null);
            return null;
        }
    }
    async function mwLookupAudioUrl(word) {
        const key = word.trim().toLowerCase();
        if (!key) return null;
        if (mwAudioCache.has(key)) return mwAudioCache.get(key);
        try {
            const res = await fetch(`${MERRIAM_WEBSTER_FUNCTION_URL}?word=${encodeURIComponent(key)}`);
            const data = await res.json(); // Edge Function luôn trả JSON, kể cả khi lỗi (xem file .ts)
            const url = (data && data.audioUrl) ? data.audioUrl : null;
            mwAudioCache.set(key, url);
            return url;
        } catch (err) {
            console.error('Lỗi khi tra âm thanh Merriam-Webster (có thể Edge Function chưa triển khai):', err.message);
            mwAudioCache.set(key, null); // không thử lại liên tục trong cùng phiên nếu đang lỗi mạng/chưa triển khai
            return null;
        }
    }
    // Thử lần lượt Cambridge (Anh-Anh) rồi Merriam-Webster (Anh-Mỹ); trả về link mp3 đầu tiên
    // tra được, hoặc null nếu cả 2 đều không có.
    async function lookupRealAudioUrl(word) {
        const cambridgeUrl = await cambridgeLookupAudioUrl(word);
        if (cambridgeUrl) return cambridgeUrl;
        return mwLookupAudioUrl(word);
    }
    // Phát âm 1 từ/cụm từ tiếng Anh bằng âm thanh thật (Cambridge, dự phòng Merriam-Webster);
    // tự động lùi về Web Speech API (giọng máy) nếu cả 2 đều tra không được. `rate`: tốc độ đọc
    // (1 = bình thường). `onEnd`: gọi khi đọc xong (để nối tiếp từ kế tiếp, vd lúc đánh vần từng
    // chữ cái). Lưu ý: cả Cambridge lẫn Merriam-Webster đều là từ điển (chỉ có mục cho TỪ/cụm từ
    // ngắn), không có bản ghi âm cho cả câu dài -> với câu/cụm quá dài (trên 3 từ) bỏ qua bước
    // tra cứu tốn mạng vô ích, đọc thẳng bằng giọng máy.
    function phoneticsSpeak(text, rate, onEnd) {
        if (!text) { if (onEnd) onEnd(); return; }
        phoneticsStop(); // dừng âm thanh trước đó đang đọc dở (nếu có), giống hành vi cũ — đồng thời
                          // tăng phoneticsSpeakToken lên, đánh dấu đây là lượt phát MỚI NHẤT.
        const myToken = phoneticsSpeakToken; // ghi lại token của lượt này ngay sau khi vừa tăng
        const trimmed = String(text).trim();
        const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
        if (!wordCount || wordCount > 3) {
            phoneticsSpeakWebSpeechFallback(text, rate, onEnd);
            return;
        }
        lookupRealAudioUrl(trimmed).then(url => {
            // [MỚI] Nếu trong lúc chờ tra audio (mất chút thời gian mạng) học viên đã bấm nghe
            // thêm 1 lượt khác mới hơn (token đã đổi) thì bỏ qua kết quả trễ này, không phát nữa
            // -> tránh việc 2 đoạn audio (của 2 lượt bấm) phát chồng lên nhau.
            if (myToken !== phoneticsSpeakToken) return;
            if (!url) { phoneticsSpeakWebSpeechFallback(text, rate, onEnd); return; }
            const audio = new Audio(url);
            audio.playbackRate = rate || 1;
            phoneticsCurrentAudio = audio;
            let settled = false;
            const useFallback = () => {
                if (settled) return;
                settled = true;
                if (phoneticsCurrentAudio === audio) phoneticsCurrentAudio = null;
                phoneticsSpeakWebSpeechFallback(text, rate, onEnd); // file lỗi/không phát được -> đọc bằng giọng máy thay thế
            };
            audio.addEventListener('ended', () => {
                if (settled) return;
                settled = true;
                if (phoneticsCurrentAudio === audio) phoneticsCurrentAudio = null;
                if (onEnd) onEnd();
            });
            audio.addEventListener('error', useFallback);
            audio.play().catch(useFallback); // vd: trình duyệt chặn autoplay, mất mạng...
        });
    }
    // ===============================================================================================

    const symbols = document.querySelectorAll('.ipa-symbol');
    const completionIcons = document.querySelectorAll('.completion-container'); 
    
    const vimeoPlayerContainer = document.getElementById('vimeo-player-container');
    const iframeTarget = document.getElementById('iframe-target');
    const videoPlayBtn = document.getElementById('video-play-btn');
    const videoPauseBtn = document.getElementById('video-pause-btn');
    const videoPlaceholder = document.getElementById('video-placeholder');
    const guideTextElement = document.getElementById('guide-text'); 

    let mediaRecorder;
    let audioChunks = [];
    let currentSymbol = ''; 
    let recordedAudioMime = ''; // [FIX iPhone] lưu ĐÚNG định dạng trình duyệt thực sự ghi ra
    let recordedAudioBlob = null; 
    let currentVideoSrc = null; 
    // [MỚI] Nếu người dùng đã chủ động bấm "Dừng" video hướng dẫn, video sẽ KHÔNG tự động phát
    // lại nữa (kể cả khi bấm nghe 1 ghi âm bên dưới) cho tới khi họ chủ động bấm lại "Tiếp tục".
    let videoManuallyPaused = false;

    // [FIX iPhone] Safari không hỗ trợ ghi audio/webm — nó tự chọn audio/mp4 (AAC).
    // Trước đây code luôn gán cứng nhãn 'audio/webm' cho Blob dù trình duyệt ghi ra định dạng
    // gì, nên trên iPhone dữ liệu thật là mp4 nhưng bị dán nhãn webm -> phát lại báo lỗi (Safari
    // kiểm tra nhãn rất nghiêm ngặt). Hàm dưới đây chọn định dạng ưu tiên mà trình duyệt hiện tại
    // THỰC SỰ hỗ trợ ghi, để dùng đúng ngay từ đầu.
    function pickSupportedAudioMime() {
        const candidates = [
            'audio/webm;codecs=opus',
            'audio/webm',
            'audio/mp4;codecs=mp4a.40.2',
            'audio/mp4',
            'audio/aac',
            'audio/ogg;codecs=opus'
        ];
        if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
        for (const type of candidates) {
            if (MediaRecorder.isTypeSupported(type)) return type;
        }
        return '';
    }
    // Suy ra phần mở rộng file từ mimeType thật, để tên file khớp với nội dung thật bên trong.
    function extFromAudioMime(mime) {
        if (!mime) return 'webm';
        if (mime.includes('mp4')) return 'mp4';
        if (mime.includes('aac')) return 'aac';
        if (mime.includes('ogg')) return 'ogg';
        return 'webm';
    }

    // [MỚI] Ở phần "Nói" (5 dạng bài luyện nói), giảng viên đã có sẵn ô dán link để gắn ÂM THANH
    // MẪU cho học viên nghe (VD: câu hỏi mẫu, đoạn hội thoại mẫu...) — trước đây ô này chỉ chạy
    // đúng với link file audio trực tiếp (.mp3/.wav/...) vì được phát bằng thẻ <audio> thường.
    // 3 hàm dưới đây nhận diện khi link dán vào là 1 link SoundCloud (hoặc link lạ khác không
    // phải file audio trực tiếp) để dựng đúng phần tử phát: audio thường / khung nhúng SoundCloud
    // / nút mở link dự phòng nếu không chắc phát được. Xem hàm syncModelAudioEmbed() ngay bên
    // dưới — đây là nơi thực sự gắn khung nhúng này vào giao diện luyện nói.
    function isSoundCloudLink(url) {
        return /(^|\/\/)([a-z0-9-]+\.)?soundcloud\.com\//i.test(String(url || ''));
    }
    function isDirectAudioLink(url) {
        const clean = String(url || '').split('?')[0].split('#')[0];
        return /\.(mp3|wav|ogg|m4a|aac|webm|flac)$/i.test(clean);
    }

    // ================== [MỚI] Kiểm soát băng thông cho MỌI audio phát từ Storage ==================
    // Trước đây chỉ audio ở khung "Bình luận của giảng viên" (bên dưới, hàm loadComments) mới đi
    // qua Edge Function get-secure-media để kiểm tra/cộng dồn 200MB egress mỗi tuần — mọi audio
    // khác (câu hỏi luyện Nói/Nghe, bài nghe IELTS, giọng mẫu...) phát THẲNG link public, không hề
    // được tính vào băng thông. 2 hàm dùng chung dưới đây được gọi ở TẤT CẢ các nơi phát audio từ
    // chính Storage của hệ thống, để số liệu ở nút "📊 Băng thông" phản ánh đúng mức dùng thật.
    //
    // fetchSecureMediaUrl: gọi Edge Function, trả về Signed URL nếu còn hạn mức; nếm lỗi (kèm
    // thông báo tiếng Việt, vd hết 200MB/tuần) nếu bị từ chối.
    //
    // [MỚI] CACHE Signed URL trong bộ nhớ (chỉ tồn tại trong phiên tab hiện tại): Signed URL do
    // Edge Function cấp có hạn dùng 3600 giây (1 tiếng), nhưng MỖI LẦN gọi lại sinh ra 1 chuỗi
    // token khác nhau cho cùng 1 file — mà trình duyệt cache theo đúng từng URL (kể cả token), nên
    // nếu cứ gọi Edge Function mới cho mỗi lượt phát thì y hệt 1 URL khác hoàn toàn, cache KHÔNG
    // BAO GIỜ trúng, tốn egress lại từ đầu dù phát đi phát lại đúng 1 file. Giữ nguyên đúng chuỗi
    // Signed URL cũ (miễn còn hạn) để dùng lại — lúc đó trình duyệt/CDN mới nhận ra đã gặp URL này
    // rồi và lấy từ cache thay vì tải lại từ Storage.
    const _secureUrlCache = new Map(); // publicUrl -> { signedUrl, expiresAt }
    const SECURE_URL_CACHE_MS = 50 * 60 * 1000; // 50 phút — chừa 10 phút an toàn so với hạn 60 phút của Signed URL

    async function fetchSecureMediaUrl(publicUrl) {
        const cached = _secureUrlCache.get(publicUrl);
        if (cached && cached.expiresAt > Date.now()) return cached.signedUrl; // dùng lại, không gọi lại Edge Function

        const { data: { session } } = await sb.auth.getSession();
        if (!session) throw new Error('Vui lòng đăng nhập để nghe file này.');
        const resp = await fetch(`${SUPABASE_URL}/functions/v1/get-secure-media`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${session.access_token}`,
                'apikey': SUPABASE_ANON_KEY
            },
            body: JSON.stringify({ publicUrl })
        });
        const result = await resp.json();
        if (!resp.ok) throw new Error(result.error || 'Không thể phát file này.');
        if (result.warning) {
            if (window.vocabTap && window.vocabTap.toast) {
                window.vocabTap.toast('⚠️ ' + result.warning, 'warning');
            } else {
                alert(result.warning);
            }
        }
        _secureUrlCache.set(publicUrl, { signedUrl: result.signedUrl, expiresAt: Date.now() + SECURE_URL_CACHE_MS });
        return result.signedUrl;
    }
    // resolvePlayableAudioUrl: dùng cho các Audio() thuần JS (không có control giao diện) — link
    // KHÔNG phải Storage public (từ điển, SoundCloud, link ngoài giảng viên dán tay...) được trả về
    // y nguyên, không cần qua bước kiểm tra băng thông.
    async function resolvePlayableAudioUrl(rawUrl) {
        if (!rawUrl || !rawUrl.includes('/storage/v1/object/public/')) return rawUrl;
        return await fetchSecureMediaUrl(rawUrl);
    }
    // wireSecureAudioEl: dùng cho các thẻ <audio controls> hiển thị cho học viên tự bấm nghe. Giữ
    // nguyên cách cũ — gán link public làm src NGAY để trình duyệt hiện khung phát bình thường —
    // nhưng bật preload="none" (không tải trước) và chặn ngay lúc bấm Play để đổi sang Signed URL
    // (đã qua kiểm tra băng thông) rồi mới thật sự phát. Y hệt cơ chế đã dùng ổn cho audio bình
    // luận của giảng viên (xem loadComments bên dưới), gắn 1 LẦN DUY NHẤT ngay khi tạo phần tử.
    function wireSecureAudioEl(audioEl) {
        if (!audioEl || audioEl.dataset.secureWired) return audioEl;
        audioEl.dataset.secureWired = '1';
        audioEl.preload = 'none';
        let swappedFor = null;
        audioEl.addEventListener('play', (e) => {
            const rawSrc = audioEl.getAttribute('src') || '';
            if (!rawSrc.includes('/storage/v1/object/public/')) return; // link ngoài — phát thẳng
            if (swappedFor === rawSrc) return; // đã đổi Signed URL cho đúng link này rồi
            e.preventDefault();
            audioEl.pause();
            fetchSecureMediaUrl(rawSrc).then(signedUrl => {
                swappedFor = rawSrc;
                audioEl.src = signedUrl;
                audioEl.play().catch(() => {});
            }).catch(err => {
                alert(err.message || 'Không thể phát file này.');
            });
        });
        return audioEl;
    }
    // ================================================================================================

    function buildAudioPlaybackEl(url, opts) {
        if (!url) return null;
        opts = opts || {};
        if (isSoundCloudLink(url)) {
            const wrap = document.createElement('div');
            wrap.className = 'soundcloud-embed-wrap';
            const iframe = document.createElement('iframe');
            iframe.width = '100%';
            iframe.height = '166';
            iframe.scrolling = 'no';
            iframe.frameBorder = 'no';
            iframe.allow = 'autoplay';
            iframe.src = 'https://w.soundcloud.com/player/?url=' + encodeURIComponent(url) +
                '&color=%23ff5500&auto_play=' + (opts.autoplay ? 'true' : 'false') +
                '&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=true&visual=false';
            wrap.appendChild(iframe);
            return wrap;
        }
        if (isDirectAudioLink(url) || url.includes('/storage/v1/object/public/')) {
            const audioEl = document.createElement('audio');
            audioEl.controls = true;
            wireSecureAudioEl(audioEl); // [MỚI] gắn TRƯỚC khi set src — kiểm tra băng thông lúc bấm Play
            audioEl.src = url;
            if (opts.autoplay) audioEl.autoplay = true;
            return audioEl;
        }
        // Link lạ không rõ định dạng — hiện nút mở trong tab mới thay vì <audio> có thể không phát được.
        const link = document.createElement('a');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.className = 'audio-link-fallback';
        link.textContent = '🔗 Mở bản ghi âm (link ngoài)';
        return link;
    }

    // [MỚI] Hiện (hoặc ẩn) khung nhúng phát "âm thanh mẫu" ngay CẠNH 1 vị trí neo có sẵn (trước
    // đây là nút "Nghe...", giờ nhiều nơi đã bỏ nút và tự động phát nên vị trí neo có thể chỉ là
    // 1 khối trống làm chỗ chèn khung nhúng) — dùng cho các dạng bài Nói: khi giảng viên dán link
    // SoundCloud (hoặc link lạ khác không phải file audio trực tiếp) vào ô link mẫu, phần phát
    // bằng thẻ <audio> thường sẽ không phát được link đó — nên hàm này tự chèn thêm khung nhúng
    // để học viên vẫn nghe được. Với link .mp3/.wav trực tiếp (cách dùng cũ), không có gì thay đổi.
    // - anchorId: id của khối sẽ chèn khung nhúng ngay sau nó.
    // - url: giá trị "audio_url" giảng viên đã dán (có thể rỗng).
    // - note: dòng ghi chú nhỏ hiện phía trên khung nhúng (tuỳ chọn, VD: nhắc không chỉnh được
    //   tốc độ chậm/nhanh với link ngoài ở bài Shadowing).
    // - opts.autoplay: true để khung nhúng SoundCloud tự phát ngay khi hiện ra (không cần bấm
    //   play trong khung) — chỉ nên bật khi hàm này được gọi trong luồng do người dùng vừa bấm
    //   (chuyển câu, bắt đầu luyện tập...), vì trình duyệt chỉ cho tự phát có tiếng khi có thao
    //   tác của người dùng ngay trước đó.
    function syncModelAudioEmbed(anchorId, url, note, opts) {
        opts = opts || {};
        const anchor = document.getElementById(anchorId);
        if (!anchor || !anchor.parentNode) return;
        const boxId = anchorId + '-embed-box';
        let box = document.getElementById(boxId);
        const needsEmbed = !!url && !isDirectAudioLink(url) && !url.includes('/storage/v1/object/public/');
        if (needsEmbed) {
            if (!box) {
                box = document.createElement('div');
                box.id = boxId;
                box.className = 'spk-model-embed-box';
                anchor.parentNode.insertBefore(box, anchor.nextSibling);
            }
            box.innerHTML = '';
            if (note) {
                const noteEl = document.createElement('div');
                noteEl.className = 'spk-model-embed-note';
                noteEl.textContent = note;
                box.appendChild(noteEl);
            }
            const node = buildAudioPlaybackEl(url, { autoplay: opts.autoplay });
            if (node) box.appendChild(node);
            box.style.display = '';
        } else if (box) {
            box.style.display = 'none';
            box.innerHTML = '';
        }
    }

    const commentSymbolDisplay = document.getElementById('comment-symbol-display');
    const commentsList = document.getElementById('comments-list');
    // [MỚI] Các phần tử cho bảng thông báo "ghi âm đang chờ chấm" (chỉ giảng viên thấy)
    const phonamTabBadgeEl    = document.getElementById('phonam-tab-badge');
    const phonamGradingPanel  = document.getElementById('phonam-grading-panel');
    const phonamGradingCountEl = document.getElementById('phonam-grading-count');
    const phonamGradingListEl  = document.getElementById('phonam-grading-list');
    const phonamGradingToggleBtn = document.getElementById('phonam-grading-toggle');
    const recordButton = document.getElementById('record-button');
    const stopButton = document.getElementById('stop-button');
    const sendCommentButton = document.getElementById('send-comment-button');
    const recordingPreview = document.getElementById('recording-preview');
    const recordStatus = document.getElementById('record-status');
    const commentToggleHeader = document.getElementById('comment-toggle-header');
    const commentContentWrapper = document.getElementById('comment-content-wrapper');
    const authContainer = document.getElementById('auth-container');
    const insideWrapper = document.getElementById('inside');
    const authStatus = document.getElementById('auth-status');
    const loginForm = document.getElementById('login-form');
    const logoutBtn = document.getElementById('logout-btn');
    const ipaChart = document.querySelector('.ipa-chart'); 
    const guideDisplay = document.getElementById('guide-display'); 

    // --- [MỚI] Khu vực tài khoản (avatar + tên / burger + dropdown + modal hồ sơ) ---
    const accountArea = document.getElementById('account-area');
    const accountTrigger = document.getElementById('account-trigger');
    const accountBurger = document.getElementById('account-burger');
    const accountMenu = document.getElementById('account-menu');
