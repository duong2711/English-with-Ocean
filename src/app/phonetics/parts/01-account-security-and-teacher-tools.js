    // Portal the account dropdown to <body>: the header and tab strip create
    // their own stacking/overflow contexts, so a child z-index cannot escape them.
    if (accountMenu && document.body && accountMenu.parentNode !== document.body) {
        document.body.appendChild(accountMenu);
    }
    const openProfileBtn = document.getElementById('open-profile-btn');
    const profileModal = document.getElementById('profile-modal');
    const profileModalClose = document.getElementById('profile-modal-close');
    const profileDisplayNameInput = document.getElementById('profile-display-name-input');
    const profileAccountEmailDisplay = document.getElementById('profile-account-email-display');
    const profileSaveStatus = document.getElementById('profile-save-status');
    const profileAvatarChangeBtn = document.getElementById('profile-avatar-change-btn');
    const profileAvatarInput = document.getElementById('profile-avatar-input');

    // [MỚI] Giảng viên "xem như học viên" — nút mở, banner cảnh báo cố định trên cùng
    const teacherImpersonateBtn = document.getElementById('teacher-impersonate-btn');
    const impersonationBanner = document.getElementById('impersonation-banner');
    const impersonationTargetEmailEl = document.getElementById('impersonation-target-email');
    const impersonationReturnBtn = document.getElementById('impersonation-return-btn');

    // [MỚI] Khu vực Lịch học: nút Mở khóa/Lưu/Đặt lại + badge trạng thái CHỈ dành cho
    // giảng viên. Học viên chỉ xem lịch, không thấy các điều khiển chỉnh sửa này.
    const lichHocAdminControls = document.getElementById('lich-hoc-admin-controls');
    const lichHocStatusBadge = document.getElementById('status-badge');

    let currentUserId = null; 
    // [EGRESS] Giữ user hiện tại trong RAM để các module chỉ tải dữ liệu khi người dùng
    // thực sự mở đúng khu vực, thay vì gọi Auth/API lại chỉ để lấy user.
    let currentAuthUser = null;
    let completionStatusLoadedUserId = null;
    let completionStatusLoadPromise = null;

    function ensureCompletionStatusLoaded() {
        if (!currentAuthUser) return;
        if (completionStatusLoadedUserId === currentAuthUser.id || completionStatusLoadPromise) return;
        const userToLoad = currentAuthUser;
        completionStatusLoadPromise = Promise.resolve(loadCompletionStatus(userToLoad))
            .then(() => { completionStatusLoadedUserId = userToLoad.id; })
            .catch(err => console.error('Lỗi khi tải trạng thái phiên âm:', err && err.message ? err.message : err))
            .finally(() => { completionStatusLoadPromise = null; });
    }
    let currentEmail = ''; 
    let currentDisplayName = ''; // [MỚI] tên hiển thị tùy chỉnh (user_metadata.display_name)
    let currentAvatarUrl = '';   // [MỚI] URL ảnh đại diện (user_metadata.avatar_url)
    let currentAccountCreatedAt = null; // [MỚI] ngày tạo tài khoản (auth.users.created_at) - dùng làm mốc "bắt đầu học" mặc định khi giảng viên chưa set riêng
    let isTeacher = false; // true nếu email đăng nhập nằm trong TEACHER_EMAILS

    // Keep every open leaderboard in sync when any permitted diligence-score row changes.
    // The database publication and SELECT RLS policy decide which rows each session receives.
    let diligenceLeaderboardRealtimeChannel = null;
    let diligenceLeaderboardRealtimeUserId = null;
    let diligenceLeaderboardRealtimeRefreshTimer = null;

    function stopDiligenceLeaderboardRealtime() {
        if (diligenceLeaderboardRealtimeRefreshTimer) {
            clearTimeout(diligenceLeaderboardRealtimeRefreshTimer);
            diligenceLeaderboardRealtimeRefreshTimer = null;
        }
        if (diligenceLeaderboardRealtimeChannel) {
            const channel = diligenceLeaderboardRealtimeChannel;
            diligenceLeaderboardRealtimeChannel = null;
            diligenceLeaderboardRealtimeUserId = null;
            void sb.removeChannel(channel);
        }
    }

    function ensureDiligenceLeaderboardRealtime() {
        if (!currentUserId || typeof sb.channel !== 'function') return;
        if (diligenceLeaderboardRealtimeChannel &&
            diligenceLeaderboardRealtimeUserId === currentUserId) return;

        stopDiligenceLeaderboardRealtime();
        diligenceLeaderboardRealtimeUserId = currentUserId;
        diligenceLeaderboardRealtimeChannel = sb
            .channel('ldd-diligence-leaderboard-' + currentUserId)
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'diligence_scores'
            }, function () {
                if (!currentUserId) return;
                clearTimeout(diligenceLeaderboardRealtimeRefreshTimer);
                diligenceLeaderboardRealtimeRefreshTimer = setTimeout(function () {
                    diligenceLeaderboardRealtimeRefreshTimer = null;
                    if (!currentUserId) return;

                    // Refresh the Home Top 10 on every connected device.
                    document.dispatchEvent(new CustomEvent('ldd:today-refresh'));

                    // Refresh the profile leaderboard immediately when its modal is open.
                    const modal = document.getElementById('profile-modal');
                    const boardEl = document.getElementById('profile-leaderboard-list');
                    if (modal && boardEl && boardEl.isConnected &&
                        window.getComputedStyle(modal).display !== 'none') {
                        void renderDiligenceLeaderboard(boardEl);
                    }
                }, 180);
            })
            .subscribe(function (status) {
                if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
                    console.warn('[LDD leaderboard] Realtime subscription status:', status);
                }
            });
    }

    // Đây chỉ là chốt tiện ích ở giao diện; quyền thực tế luôn do Supabase RLS kiểm tra
    // bằng JWT đã xác thực, không dựa vào mật khẩu hay biến JavaScript phía trình duyệt.
    function requireTeacherAccess() {
        if (isTeacher) return true;
        alert('Chức năng này chỉ dành cho tài khoản giảng viên đã đăng nhập.');
        return false;
    }

    // RLS trên comments/speaking_comments chỉ cho chủ bản ghi hoặc giáo viên xóa.
    function canDeleteOwnOrTeacherRecord(ownerUserId) {
        return Boolean(isTeacher || (
            currentUserId &&
            ownerUserId &&
            String(ownerUserId) === String(currentUserId)
        ));
    }
    let holdTimer = null; // Thêm biến này

    // [MỚI] true khi giảng viên đang "xem như học viên" (đã chuyển phiên đăng nhập sang tài
    // khoản học viên) — dùng để: (1) hiện banner cảnh báo, (2) KHÔNG tính thời gian tự học
    // cho học viên trong lúc này (xem startStudyTimeHeartbeat bên dưới).
    let isImpersonating = false;
    let impersonationTargetEmail = '';

    // --- [MỚI] THEO DÕI THỜI GIAN TỰ HỌC: gửi nhịp lên Supabase mỗi khi tab đang mở & đang
    // đăng nhập, để tính "thời gian học trung bình" hiển thị trong Thành tựu + bảng xếp hạng.
    // Bảng "study_time_log" + hàm "increment_study_time" cần được tạo trên Supabase trước
    // (xem file "profile_achievements_setup.sql" đi kèm).
    let studyTimeHeartbeatId = null;
    const STUDY_TIME_PING_SECONDS = 60; // mỗi 60 giây gửi 1 nhịp (giảm 50% RPC, chỉ khi tab đang hiển thị)

    // [MỚI] THEO DÕI THAO TÁC CỦA HỌC VIÊN: nếu để màn hình quá 30 phút mà không di
    // chuyển chuột / lướt / bấm thì tạm dừng tính thời gian học, cho tới khi có thao tác
    // trở lại (ping tiếp theo sẽ tự tính lại bình thường, không cần làm gì thêm).
    const STUDY_TIME_IDLE_LIMIT_MS = 30 * 60 * 1000; // 30 phút không thao tác = tạm dừng
    let lastActivityAt = Date.now();
    function markUserActivity() { lastActivityAt = Date.now(); }
    ['mousemove', 'mousedown', 'keydown', 'wheel', 'scroll', 'touchstart', 'click'].forEach(evt => {
        document.addEventListener(evt, markUserActivity, { passive: true });
    });

    function startStudyTimeHeartbeat() {
        lastActivityAt = Date.now(); // reset mốc hoạt động ngay khi bắt đầu phiên học mới
        if (studyTimeHeartbeatId) return; // đã chạy rồi, tránh chạy trùng
        studyTimeHeartbeatId = setInterval(async () => {
            if (!currentUserId || document.visibilityState !== 'visible') return; // chỉ tính khi đang thực sự xem trang
            // [MỚI] Giảng viên đang xem như học viên -> không ghi nhận vào thời gian học của học viên
            if (isImpersonating) return;
            // [MỚI] Quá 30 phút không có thao tác gì (chuột/lướt/bấm) -> tạm dừng tính giờ
            if (Date.now() - lastActivityAt > STUDY_TIME_IDLE_LIMIT_MS) return;
            try {
                await sb.rpc('increment_study_time', { p_seconds: STUDY_TIME_PING_SECONDS });
            } catch (err) {
                console.error('Lỗi khi ghi nhận thời gian học:', err.message);
            }
        }, STUDY_TIME_PING_SECONDS * 1000);
    }
    function stopStudyTimeHeartbeat() {
        if (studyTimeHeartbeatId) { clearInterval(studyTimeHeartbeatId); studyTimeHeartbeatId = null; }
    }

    // --- [MỚI] GHI NHỚ VỊ TRÍ ĐANG XEM + TỰ DỪNG AUDIO KHI CHUYỂN TAB ---
    const MAIN_TAB_STORAGE_KEY = 'ldd_active_main_tab';
    const IPA_SUBTAB_STORAGE_KEY = 'ldd_active_ipa_subtab';

    // Dừng toàn bộ audio (ghi âm) đang phát trên trang
    function pauseAllAudio() {
        document.querySelectorAll('audio').forEach(audioEl => {
            if (!audioEl.paused) audioEl.pause();
        });
    }

    // [MỚI] Dừng toàn bộ video YouTube đang nhúng trong trang (tab Ngữ pháp...)
    // Các iframe YouTube đã được bật enablejsapi=1 nên có thể điều khiển qua postMessage.
    function pauseAllYoutubeVideos() {
        document.querySelectorAll('iframe[src*="youtube.com/embed"]').forEach(iframe => {
            try {
                iframe.contentWindow.postMessage(
                    JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
                    '*'
                );
            } catch (e) { /* bỏ qua nếu trình duyệt chặn cross-origin */ }
        });
    }

    // [MỚI] Dừng video hướng dẫn phát âm (Vimeo) nếu đang phát
    function pauseGuideVideo() {
        try {
            if (currentVideoSrc && videoPauseBtn && !videoPauseBtn.disabled) {
                videoPauseBtn.click();
            }
        } catch (e) { /* bỏ qua nếu có lỗi */ }
    }

    // [MỚI] Dừng TẤT CẢ media (audio ghi âm + video YouTube + video Vimeo hướng dẫn)
    function pauseAllMedia() {
        pauseAllAudio();
        pauseAllYoutubeVideos();
        pauseGuideVideo();
        // [MỚI] Dừng luôn phiên "đang nghe micro" của tính năng chấm phát âm tự động
        // (Flashcard/tra từ) — tránh micro treo lắng nghe khi học viên đã chuyển tab/thoát ra.
        if (window.pronounceGate && window.pronounceGate.stop) window.pronounceGate.stop();
    }

    // Khi tab trình duyệt bị chuyển đi/ẩn đi (sang tab khác, thu nhỏ, khóa máy...)
    // thì mọi audio/video đang phát sẽ tự động dừng lại.
    // Đồng thời huỷ mọi thao tác "giữ 5 giây" dành cho Admin. Nếu không huỷ,
    // timer có thể bị trình duyệt tạm dừng khi tab ở nền rồi chạy bù ngay lúc quay lại,
    // tránh thao tác giữ lâu bị kích hoạt muộn sau khi người dùng quay lại tab.
    let lddAdminHoldEpoch = 0;
    const invalidateAdminHolds = () => { lddAdminHoldEpoch += 1; };
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            invalidateAdminHolds();
            pauseAllMedia();
        }
    });
    window.addEventListener('blur', invalidateAdminHolds);

    // Khôi phục tab chính (Phiên âm / Từ vựng / ...) đã xem lần trước
    function restoreActiveMainTab() {
        try {
            const savedTarget = localStorage.getItem(MAIN_TAB_STORAGE_KEY);
            if (!savedTarget) return;

            const savedBtn = document.querySelector(`.main-tab-btn[data-main-target="${savedTarget}"]`);
            const savedContent = document.getElementById(savedTarget);
            if (!savedBtn || !savedContent) return;

            document.querySelectorAll('.main-tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.main-tab-content').forEach(c => c.classList.remove('active'));

            savedBtn.classList.add('active');
            savedContent.classList.add('active');
            if (typeof window.syncHeaderDropdownActiveState === 'function') window.syncHeaderDropdownActiveState();
        } catch (e) { /* localStorage có thể bị chặn (chế độ ẩn danh...) - bỏ qua */ }
    }
    // --- KẾT THÚC PHẦN GHI NHỚ VỊ TRÍ ---

    // --- [MỚI] LOGIC 2 TAB MẸ DẠNG DROPDOWN: "Nền tảng" (Phiên âm/Từ vựng/Ngữ pháp)
    // và "Chuyên sâu" (Mất gốc/Đi làm/IELTS/TOEIC/Thi THPT/Thi THCS). Bấm vào tab mẹ sẽ
    // xổ xuống danh sách tab con; bấm 1 tab con sẽ chuyển nội dung như các tab thường
    // (dùng chung logic ở khối "LOGIC CHUYỂN MAIN TABS" bên dưới) và tự đóng menu lại.
    (function initHeaderDropdowns() {
        const dropdowns = document.querySelectorAll('.header-tab-dropdown');
        if (!dropdowns.length) return;

        // [FIX Safari/iPhone] .header-tabs có overflow-x:auto + -webkit-overflow-scrolling:touch.
        // Trên iOS, thuộc tính -webkit-overflow-scrolling:touch khiến WebKit tạo 1 lớp compositing
        // cho phần tử cha, và lớp này vô tình trở thành containing block mới — khiến các phần tử
        // con position:fixed (menu xổ xuống) bị GIAM/CẮT trong vùng của thanh tab thay vì "dính"
        // theo viewport như bình thường. Đây là lý do trên iPhone menu không xổ xuống được dù
        // desktop/Android vẫn ổn. Cách sửa: dời hẳn menu ra khỏi thanh tab, gắn thẳng vào <body>
        // (chỉ giữ nút bấm ở lại trong thanh tab), để menu không còn là con cháu của vùng overflow
        // đó nữa. Vị trí menu vẫn được tính bằng JS dựa trên getBoundingClientRect() của nút nên
        // việc dời sang body không ảnh hưởng gì đến cách canh vị trí.
        dropdowns.forEach(dd => {
            const menu = dd.querySelector('.header-tab-dropdown-menu');
            if (menu) {
                document.body.appendChild(menu);
                dd._dropdownMenuEl = menu; // lưu tham chiếu vì menu không còn nằm trong dd nữa
            }
        });
        function getMenu(dd) { return dd._dropdownMenuEl || dd.querySelector('.header-tab-dropdown-menu'); }

        function closeAllDropdowns() {
            dropdowns.forEach(dd => {
                dd.classList.remove('open');
                const menu = getMenu(dd);
                if (menu) menu.classList.remove('open');
            });
        }

        // Canh vị trí menu bằng JS (position:fixed) thay vì absolute, để menu không bị
        // thanh tab (overflow-x:auto trên mobile) cắt mất phần tràn theo chiều dọc.
        function positionMenu(dd) {
            const btn = dd.querySelector('.main-tab-dropdown-btn');
            const menu = getMenu(dd);
            if (!btn || !menu) return;
            const rect = btn.getBoundingClientRect();
            menu.style.top = (rect.bottom + 6) + 'px';
            let left = rect.left;
            const menuWidth = menu.offsetWidth || 180;
            if (left + menuWidth > window.innerWidth - 8) {
                left = Math.max(8, window.innerWidth - menuWidth - 8);
            }
            menu.style.left = left + 'px';
        }

        dropdowns.forEach(dd => {
            const btn = dd.querySelector('.main-tab-dropdown-btn');
            const menu = getMenu(dd);
            if (!btn || !menu) return;

            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const isOpen = dd.classList.contains('open');
                closeAllDropdowns();
                if (!isOpen) {
                    dd.classList.add('open');
                    menu.classList.add('open');
                    positionMenu(dd);
                }
            });

            // Bấm 1 mục con -> đóng dropdown lại (việc đổi tab do listener chung xử lý)
            menu.querySelectorAll('.main-tab-btn').forEach(item => {
                item.addEventListener('click', () => closeAllDropdowns());
            });
        });

        // Bấm ra ngoài / cuộn thanh tab / đổi kích thước màn hình -> đóng dropdown đang mở
        document.addEventListener('click', closeAllDropdowns);
        const headerTabsNav = document.getElementById('header-tabs-nav');
        if (headerTabsNav) headerTabsNav.addEventListener('scroll', closeAllDropdowns);
        window.addEventListener('resize', closeAllDropdowns);

        // Tô sáng tab mẹ tương ứng khi 1 tab con của nó đang được chọn
        function syncDropdownActiveState() {
            dropdowns.forEach(dd => {
                const parentBtn = dd.querySelector('.main-tab-dropdown-btn');
                const hasActiveChild = !!dd.querySelector('.main-tab-btn.active');
                if (parentBtn) parentBtn.classList.toggle('active', hasActiveChild);
            });
        }
        window.syncHeaderDropdownActiveState = syncDropdownActiveState;
        syncDropdownActiveState();
    })();
    // --- KẾT THÚC LOGIC TAB MẸ DẠNG DROPDOWN ---

    // --- LOGIC XÁC THỰC (ĐĂNG NHẬP BẮT BUỘC) ---
    async function handleLogin(e) {
        e.preventDefault();
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;

        authStatus.textContent = 'Đang đăng nhập...';
        
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        
        if (error) {
            if (error.message.includes('Invalid login credentials')) {
                 authStatus.textContent = 'Đăng nhập thất bại: Tài khoản hoặc mật khẩu không đúng.';
            } else if (error.message.includes('Email not confirmed')) {
                 authStatus.textContent = 'Lỗi: Email chưa được xác thực. Vui lòng kiểm tra email của bạn.';
            } else {
                 authStatus.textContent = `Lỗi đăng nhập: ${error.message}`;
            }
            return;
        }

        if (data.user) {
            authStatus.textContent = `Đăng nhập thành công! Đang tải dữ liệu...`;
        }
    }

    let logoutInProgress = false;
    let logoutCleanupVersion = 0;

    function resetLogoutButtonState() {
        logoutInProgress = false;
        if (logoutBtn) {
            logoutBtn.disabled = false;
            logoutBtn.removeAttribute('aria-busy');
            logoutBtn.textContent = '⏻ Đăng xuất';
        }
    }

    async function handleLogout() {
        if (logoutInProgress) return;
        logoutInProgress = true;

        if (logoutBtn) {
            logoutBtn.disabled = true;
            logoutBtn.setAttribute('aria-busy', 'true');
            logoutBtn.textContent = '⏳ Đang đăng xuất…';
        }
        if (accountMenu) accountMenu.classList.remove('open');

        try {
            const { error } = await sb.auth.signOut({ scope: 'local' });
            if (error) throw error;
            // The SIGNED_OUT listener owns the UI transition. Do not reload
            // the page or synchronously clear every learning widget on click.
        } catch (error) {
            resetLogoutButtonState();
            if (authStatus) authStatus.textContent =
                'Không thể đăng xuất: ' + (error && error.message ? error.message : 'Vui lòng thử lại.');
            console.error('[LDD logout] Sign-out failed:', error);
        }
    }

    // [MỚI] Đăng nhập bằng Google (OAuth) — trình duyệt sẽ chuyển sang trang đăng nhập Google,
    // sau khi xong sẽ tự quay lại đúng trang này với phiên đăng nhập đã sẵn sàng. isTeacher vẫn
    // được xác định như cũ dựa trên email (TEACHER_EMAILS), không cần sửa gì thêm ở đó — dù đăng
    // nhập bằng mật khẩu hay bằng Google, hễ đúng email trong danh sách là được coi là giảng viên.
    // ⚠️ Cần bật provider "Google" trong Supabase Dashboard (Authentication → Providers → Google,
    // dán Client ID/Client Secret lấy từ Google Cloud Console) thì nút này mới đăng nhập được.
    async function handleGoogleLogin() {
        authStatus.textContent = 'Đang chuyển sang trang đăng nhập Google...';
        const { error } = await sb.auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo: window.location.origin + window.location.pathname }
        });
        if (error) {
            authStatus.textContent = `Lỗi đăng nhập Google: ${error.message}`;
        }
        // Không cần xử lý gì thêm sau dòng này — trình duyệt sẽ điều hướng sang Google ngay lập
        // tức nếu không có lỗi, rồi quay lại trang với phiên đăng nhập đã có qua onAuthStateChange.
    }

    function updateCommentFormVisibility(user) {
        const commentForm = document.getElementById('new-comment-form');
        if (commentForm) {
            commentForm.style.display = user ? 'flex' : 'none';
        }
        recordStatus.textContent = user ? '' : 'Vui lòng đăng nhập để gửi ghi âm.';
    }

    // ================== Giảng viên tạo tài khoản học viên ==================
    // Nút nổi chỉ hiện với tài khoản giảng viên. Việc tạo Auth user thực hiện tại
    // Edge Function verify-device; service-role key tuyệt đối không gửi xuống trình duyệt.
    let createAccountBtn = null;
    let createAccountModal = null;

    function ensureCreateAccountUI() {
        if (createAccountBtn) return;

        createAccountBtn = document.createElement('button');
        createAccountBtn.id = 'create-student-account-btn';
        createAccountBtn.textContent = '＋ Tạo tài khoản';
        createAccountBtn.className = 'kid-btn kid-btn-primary';
        createAccountBtn.style.cssText = 'position:fixed; bottom:16px; right:16px; z-index:9998; display:none; box-shadow:0 2px 10px rgba(0,0,0,.25);';
        createAccountBtn.addEventListener('click', openCreateAccountModal);
        document.body.appendChild(createAccountBtn);

        createAccountModal = document.createElement('div');
        createAccountModal.id = 'create-student-account-modal';
        createAccountModal.style.cssText = 'display:none; position:fixed; inset:0; background:rgba(15,23,42,.62); z-index:99999; align-items:center; justify-content:center; padding:16px; box-sizing:border-box;';
        createAccountModal.innerHTML = `
            <section role="dialog" aria-modal="true" aria-labelledby="create-account-title"
                style="background:var(--ldd-dk-surface,#fff);color:var(--ldd-dk-ink,#172033);border-radius:18px;padding:24px;max-width:440px;width:100%;max-height:90vh;overflow-y:auto;box-shadow:0 22px 70px rgba(0,0,0,.24);box-sizing:border-box;">
                <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:14px;margin-bottom:8px;">
                    <div>
                        <div style="font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--ldd-dk-muted,#64748b);">Quản lý học viên</div>
                        <h3 id="create-account-title" style="margin:5px 0 0;font-size:22px;color:var(--ldd-dk-ink,#172033);">＋ Tạo tài khoản</h3>
                    </div>
                    <button type="button" id="create-account-x" aria-label="Đóng"
                        style="border:0;background:var(--ldd-dk-raised,#f1f5f9);border-radius:10px;width:34px;height:34px;font-size:20px;cursor:pointer;color:var(--ldd-dk-muted,#475569);">×</button>
                </div>
                <p style="font-size:13px;line-height:1.6;color:var(--ldd-dk-muted,#64748b);margin:8px 0 18px;">
                    Điền tên hiển thị, Gmail và mật khẩu do giảng viên đặt. Tên này sẽ hiện trên website thay cho địa chỉ email. Tài khoản được xác thực tự động để học viên đăng nhập ngay.
                </p>
                <form id="create-account-form" style="display:grid;gap:12px;">
                    <label style="display:grid;gap:6px;font-size:13px;font-weight:700;color:var(--ldd-dk-muted,#334155);">
                        Tên hiển thị của học viên
                        <input type="text" id="create-account-display-name" placeholder="Ví dụ: Nguyễn Minh Anh"
                            autocomplete="off" required
                            style="width:100%;box-sizing:border-box;padding:12px 13px;border:1px solid var(--ldd-dk-line,#cbd5e1);border-radius:11px;font:inherit;font-size:15px;outline:none;">
                    </label>
                    <label style="display:grid;gap:6px;font-size:13px;font-weight:700;color:var(--ldd-dk-muted,#334155);">
                        Email đăng nhập
                        <input type="email" id="create-account-email" placeholder="tenhocvien@example.com"
                            autocomplete="off" autocapitalize="none" required
                            style="width:100%;box-sizing:border-box;padding:12px 13px;border:1px solid var(--ldd-dk-line,#cbd5e1);border-radius:11px;font:inherit;font-size:15px;outline:none;">
                    </label>
                    <label style="display:grid;gap:6px;font-size:13px;font-weight:700;color:var(--ldd-dk-muted,#334155);">
                        Mật khẩu do giảng viên đặt
                        <input type="text" id="create-account-password" placeholder="Nhập mật khẩu"
                            autocomplete="new-password" required
                            style="width:100%;box-sizing:border-box;padding:12px 13px;border:1px solid var(--ldd-dk-line,#cbd5e1);border-radius:11px;font:inherit;font-size:15px;outline:none;">
                    </label>
                    <p style="font-size:12px;color:var(--ldd-dk-muted,#64748b);line-height:1.55;margin:-2px 0 0;">
                        Có thể sử dụng địa chỉ email thuộc bất kỳ nhà cung cấp nào. Hãy gửi lại email và mật khẩu này cho học viên sau khi tạo.
                    </p>
                    <p id="create-account-status" role="status" aria-live="polite"
                        style="font-size:13px;line-height:1.5;min-height:18px;margin:0;color:var(--ldd-dk-muted,#475569);"></p>
                    <div style="display:flex;gap:9px;justify-content:flex-end;flex-wrap:wrap;margin-top:2px;">
                        <button type="button" id="create-account-cancel" class="kid-btn">Đóng</button>
                        <button type="submit" id="create-account-submit" class="kid-btn kid-btn-primary">Tạo tài khoản</button>
                    </div>
                </form>
            </section>
        `;
        document.body.appendChild(createAccountModal);

        document.getElementById('create-account-form').addEventListener('submit', createStudentAccount);
        document.getElementById('create-account-cancel').addEventListener('click', closeCreateAccountModal);
        document.getElementById('create-account-x').addEventListener('click', closeCreateAccountModal);
        createAccountModal.addEventListener('click', (event) => {
            if (event.target === createAccountModal) closeCreateAccountModal();
        });
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && createAccountModal && createAccountModal.style.display === 'flex') {
                closeCreateAccountModal();
            }
        });
    }

    function openCreateAccountModal() {
        if (!isTeacher || isImpersonating) return;
        ensureCreateAccountUI();
        createAccountModal.style.display = 'flex';
        const status = document.getElementById('create-account-status');
        if (status) {
            status.textContent = '';
            status.style.color = '#475569';
        }
        const email = document.getElementById('create-account-email');
        if (email) email.focus();
    }

    function closeCreateAccountModal() {
        if (createAccountModal) createAccountModal.style.display = 'none';
    }

    async function createStudentAccount(event) {
        event.preventDefault();
        if (!isTeacher || isImpersonating) return;

        const nameInput = document.getElementById('create-account-display-name');
        const emailInput = document.getElementById('create-account-email');
        const passwordInput = document.getElementById('create-account-password');
        const status = document.getElementById('create-account-status');
        const submit = document.getElementById('create-account-submit');
        const displayName = String(nameInput.value || '').trim();
        const email = String(emailInput.value || '').trim().toLowerCase();
        const password = String(passwordInput.value || '');

        if (!displayName) {
            status.textContent = 'Vui lòng nhập tên hiển thị của học viên.';
            status.style.color = '#b91c1c';
            nameInput.focus();
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            status.textContent = 'Vui lòng nhập địa chỉ email hợp lệ.';
            status.style.color = '#b91c1c';
            emailInput.focus();
            return;
        }
        if (!password) {
            status.textContent = 'Vui lòng nhập mật khẩu.';
            status.style.color = '#b91c1c';
            passwordInput.focus();
            return;
        }

        submit.disabled = true;
        status.textContent = 'Đang tạo tài khoản…';
        status.style.color = '#475569';

        try {
            const { data: sessionData, error: sessionError } = await sb.auth.getSession();
            const session = sessionData && sessionData.session;
            if (sessionError || !session || !session.access_token) {
                throw new Error('Phiên giảng viên đã hết hạn. Vui lòng đăng nhập lại.');
            }

            const response = await fetch(SUPABASE_URL + '/functions/v1/verify-device', {
                method: 'POST',
                headers: {
                    'Authorization': 'Bearer ' + session.access_token,
                    'apikey': SUPABASE_ANON_KEY,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ mode: 'teacher_create_user', email, password, displayName })
            });
            const result = await response.json().catch(() => ({}));

            if (!response.ok || !result.ok) {
                const message = result.error || (response.status === 401
                    ? 'Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.'
                    : 'Không thể tạo tài khoản. Vui lòng thử lại.');
                throw new Error(message);
            }

            status.textContent = result.legacyAllowlistSynced === false
                ? '✅ Đã tạo tài khoản. Lưu ý: phần tương thích xác minh Gmail trên trình duyệt cũ chưa được đồng bộ.'
                : '✅ Đã tạo tài khoản thành công. Email đã xác thực, học viên có thể đăng nhập ngay.';
            status.style.color = result.legacyAllowlistSynced === false ? '#a16207' : '#15803d';
            nameInput.value = '';
            emailInput.value = '';
            passwordInput.value = '';
        } catch (error) {
            status.textContent = error && error.message ? error.message : 'Có lỗi xảy ra khi tạo tài khoản.';
            status.style.color = '#b91c1c';
        } finally {
            submit.disabled = false;
        }
    }
    // ================== Kết thúc tạo tài khoản học viên ==================


    // ================== [MỚI] Giảng viên theo dõi Egress (Băng thông) ==================
    let bandwidthBtn = null;
    let bandwidthModal = null;

    function ensureBandwidthUI() {
        if (bandwidthBtn) return; // đã tạo rồi thì bỏ qua

        // 1. Tạo nút nổi
        bandwidthBtn = document.createElement('button');
        bandwidthBtn.id = 'bandwidth-manager-btn';
        bandwidthBtn.textContent = '📊 Hạn mức';
        bandwidthBtn.className = 'kid-btn';
        // Đặt nút này ở góc dưới bên phải, dịch sang trái một chút để không đè lên nút Quyền đăng nhập
        bandwidthBtn.style.cssText = 'position:fixed; bottom:16px; right:160px; z-index:9998; display:none; box-shadow:0 2px 10px rgba(0,0,0,.25);';
        bandwidthBtn.addEventListener('click', openBandwidthModal);
        document.body.appendChild(bandwidthBtn);

        // 2. Tạo khung Modal (Popup)
        bandwidthModal = document.createElement('div');
        bandwidthModal.id = 'bandwidth-manager-modal';
        bandwidthModal.style.cssText = 'display:none; position:fixed; inset:0; background:rgba(0,0,0,.55); z-index:9999; align-items:center; justify-content:center;';
        bandwidthModal.innerHTML = `
            <div style="background:var(--ldd-dk-surface,#fff); color:var(--ldd-dk-ink,#222); border-radius:14px; padding:22px; max-width:500px; width:92%; max-height:80vh; overflow-y:auto; font-family:inherit;">
                <section style="padding:16px;border:1px solid var(--ldd-dk-line,#cbd5e1);border-radius:12px;margin-bottom:20px;background:var(--ldd-dk-raised,#f8fafc);" aria-labelledby="azure-usage-heading">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
                        <h3 id="azure-usage-heading" style="margin:0;">🎙️ Hạn mức Azure</h3>
                        <button type="button" id="azure-usage-refresh" class="kid-btn">Làm mới</button>
                    </div>
                    <div id="azure-usage-content" role="status" aria-live="polite" style="margin-top:12px;"></div>
                    <p style="font-size:12px;color:var(--ldd-dk-muted,#64748b);margin:12px 0 0;">Hạn mức dùng chung toàn website. Bộ đếm có thời gian dự phòng và lượt gọi lỗi; không phải hóa đơn Azure.</p>
                </section>
                <h3 style="margin-top:0; color:var(--primary-dark);">📊 Băng thông học viên (Tuần)</h3>
                <p style="font-size:13px; color:var(--ldd-dk-muted,#555); margin-bottom:14px;">Hiển thị lượng Egress (tải audio) học viên đã dùng. Cập nhật theo thời gian thực (Giới hạn: 200MB/tuần).</p>
                <div id="bandwidth-list" style="display:flex; flex-direction:column; gap:10px;"></div>
                <button type="button" id="bandwidth-close-btn" class="kid-btn" style="margin-top:16px; width:100%;">Đóng</button>
            </div>
        `;
        document.body.appendChild(bandwidthModal);

        document.getElementById('azure-usage-refresh').addEventListener('click', loadAzureUsage);
        document.getElementById('bandwidth-close-btn').addEventListener('click', () => {
            bandwidthModal.style.display = 'none';
        });
    }

    async function loadAzureUsage() {
        if (!isTeacher || isImpersonating) return;
        const box = document.getElementById('azure-usage-content');
        const button = document.getElementById('azure-usage-refresh');
        if (!box || !button || button.disabled) return;
        button.disabled = true;
        box.textContent = 'Đang tải hạn mức Azure…';
        try {
            const { data: { session } } = await sb.auth.getSession();
            if (!session) throw new Error('Vui lòng đăng nhập lại.');
            const result = await fetch(SUPABASE_URL + '/functions/v1/azure-pronounce-sentence?view=usage', {
                headers: { Authorization:'Bearer ' + session.access_token, apikey:SUPABASE_ANON_KEY },
                cache:'no-store', signal:AbortSignal.timeout(15000)
            });
            if (!result.ok) throw new Error(result.status === 403 ? 'Chỉ giáo viên được xem hạn mức.' : 'Chưa tải được hạn mức. Bấm Làm mới để thử lại.');
            const data = await result.json();
            if (!isTeacher || isImpersonating) { box.textContent = ''; return; }
            const time = value => { const seconds = Math.max(0,Math.floor(Number(value)||0)); return Math.floor(seconds/60) + ' phút ' + seconds%60 + ' giây'; };
            const used = Number(data.used_seconds), limit = Number(data.limit_seconds);
            if (!Number.isFinite(used) || !Number.isFinite(limit) || limit <= 0) throw new Error('Dữ liệu hạn mức chưa hợp lệ.');
            const percent = Math.min(100,Math.max(0,used/limit*100));
            const title = document.createElement('strong');
            title.style.cssText = 'display:block;font-size:22px;color:var(--ldd-dk-ok-ink,#0f766e);margin-bottom:10px;';
            title.textContent = 'Còn ' + time(data.remaining_seconds);
            const progress = document.createElement('progress');
            progress.max = limit; progress.value = used;
            progress.setAttribute('aria-label','Thời gian Azure đã sử dụng');
            progress.style.cssText = 'width:100%;height:12px;accent-color:' + (percent>=90?'#dc2626':'#0f766e');
            const detail = document.createElement('p');
            detail.style.cssText = 'font-size:14px;line-height:1.7;margin:10px 0;white-space:pre-line;';
            detail.textContent = 'Tháng ' + String(data.month).split('-').reverse().join('/') +
                '\nĐã dùng: ' + time(used) + ' / ' + Math.floor(limit/60) + ' phút (' + percent.toFixed(2) + '%)' +
                '\nSố lượt gọi: ' + Number(data.request_count || 0) +
                '\nĐặt lại: ' + new Date(data.resets_at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}) + ' (giờ Việt Nam)' +
                '\n' + (!data.enabled ? 'Azure chưa bật.' : Number(data.remaining_seconds)<=0 ? 'Đã hết hạn mức — tạm ngừng chấm.' : 'Azure đang bật.') +
                '\nCập nhật lúc: ' + new Date(data.checked_at).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
            box.replaceChildren(title,progress,detail);
        } catch (error) {
            box.textContent = isTeacher ? (error.message || 'Chưa tải được hạn mức.') : '';
        } finally { button.disabled = false; }
    }

    async function openBandwidthModal() {
        if (!isTeacher || isImpersonating) return;
        ensureBandwidthUI();
        void loadAzureUsage();
        bandwidthModal.style.display = 'flex';
        const listEl = document.getElementById('bandwidth-list');
        listEl.innerHTML = '<p style="text-align:center; opacity:0.7;">⏳ Đang tải dữ liệu...</p>';

        try {
            // Lấy dữ liệu từ bảng user_bandwidth, xếp người dùng nhiều nhất lên đầu
            const { data, error } = await sb.from('user_bandwidth')
                                            .select('*')
                                            .order('used_bytes', { ascending: false });
            if (error) throw error;

            if (!data || data.length === 0) {
                listEl.innerHTML = '<p style="text-align:center; opacity:0.6;">Chưa có dữ liệu tải file của học viên nào.</p>';
                return;
            }

            // Vẽ danh sách
            listEl.innerHTML = data.map(row => {
                const usedMB = (row.used_bytes / (1024 * 1024)).toFixed(2);
                const limitMB = (row.limit_bytes / (1024 * 1024)).toFixed(0);
                const pct = Math.min(100, Math.round((row.used_bytes / row.limit_bytes) * 100));

                let color = 'var(--success)';
                if (pct >= 100) color = 'var(--danger)';
                else if (pct >= 75) color = '#ea580c'; // Cam đậm
                else if (pct >= 50) color = 'var(--warning)';

                const startDate = new Date(row.week_start).toLocaleDateString('vi-VN');

                return `
                    <div style="padding:12px; border:1px solid var(--border); border-radius:10px; background:var(--surface-2);">
                        <div style="display:flex; justify-content:space-between; margin-bottom:8px; font-weight:700; font-size:14px; color:var(--text);">
                            <span>${row.email}</span>
                            <span style="color:${color}">${usedMB} / ${limitMB} MB</span>
                        </div>
                        <div style="height:8px; background:var(--border-strong); border-radius:4px; overflow:hidden;">
                            <div style="height:100%; width:${pct}%; background:${color}; transition: width 0.3s ease;"></div>
                        </div>
                        <div style="font-size:11.5px; color:var(--text-muted); margin-top:6px; display:flex; justify-content:space-between;">
                            <span>Đã dùng: ${pct}%</span>
                            <span>Chu kỳ từ: ${startDate}</span>
                        </div>
                    </div>
                `;
            }).join('');
        } catch (err) {
            listEl.innerHTML = '<p style="color:red; text-align:center;">Lỗi: ' + err.message + '</p>';
        }
    }
    // ==================================================================================

    /**
     * @description Cập nhật giao diện người dùng dựa trên trạng thái đăng nhập.
     * @param {object | null} user - Đối tượng người dùng Supabase
     */
    /**
/**
     * @description Cập nhật giao diện người dùng dựa trên trạng thái đăng nhập.
     * @param {object | null} user - Đối tượng người dùng Supabase
     */
    function updateUIForUser(user) {
        // [THÊM MỚI] Lấy các phần tử Menu và Tab
        const mainMenu = document.querySelector('.main-menu');
        const mainTabContents = user ? document.querySelectorAll('.main-tab-content') : null;

        if (user) {
            ++logoutCleanupVersion;
            currentAuthUser = user;
            currentUserId = user.id;
            currentEmail = user.email;
            isTeacher = TEACHER_EMAILS.includes((user.email || '').toLowerCase());
            ensureDiligenceLeaderboardRealtime();
            // [MỚI] Giảng viên không tham gia bảng xếp hạng — dọn luôn điểm cũ (nếu trót có
            // từ trước) ngay khi đăng nhập, không cần đợi họ mở hồ sơ mới dọn.
            if (isTeacher) {
                sb.from('diligence_scores').update({ excluded: true }).eq('user_id', user.id)
                    .then(({ error }) => { if (error) console.error('Lỗi khi ẩn tài khoản giảng viên khỏi bảng xếp hạng:', error.message); });
            }
            authContainer.style.display = 'none';
            if (insideWrapper) insideWrapper.style.display = 'block';
            // [MỚI] Nạp tên hiển thị + ảnh đại diện từ user_metadata, hiện khu vực tài khoản
            currentDisplayName = (user.user_metadata && user.user_metadata.display_name) || '';
            currentAvatarUrl = (user.user_metadata && user.user_metadata.avatar_url) || '';
            currentAccountCreatedAt = user.created_at || null; // [MỚI] mốc tạo tài khoản, dùng cho "thời gian đồng hành" khi chưa có ngày do giảng viên đặt
            if (accountArea) accountArea.style.display = 'flex';
            applyAccountIdentityToUI();
            authStatus.textContent = `Đã đăng nhập: ${user.email} (ID: ${user.id.substring(0, 8)}...)`;
            // [MỚI] Chỉ giảng viên mới thấy mục "Xem tài khoản học viên" (và không thấy khi
            // đang tự mình bị "xem" — trường hợp này không xảy ra vì isTeacher sẽ là false
            // ngay khi phiên đăng nhập là của học viên đang bị xem).
            if (teacherImpersonateBtn) teacherImpersonateBtn.style.display = isTeacher ? 'block' : 'none';
            // Nút tạo tài khoản học viên — chỉ giảng viên chính mới được sử dụng.
            ensureCreateAccountUI();
            if (createAccountBtn) createAccountBtn.style.display = isTeacher && !isImpersonating ? 'block' : 'none';
            // [MỚI] Nút Quản lý Băng thông Egress
            ensureBandwidthUI();
            if (bandwidthBtn) bandwidthBtn.style.display = isTeacher ? 'block' : 'none';
            // [MỚI] Học viên: ẩn hẳn cụm nút Mở khóa/Lưu lịch/Đặt lại ô trống + badge
            // trạng thái (CHỈ XEM / ĐANG CHỈNH SỬA) — các điều khiển này chỉ giảng viên dùng.
            if (lichHocAdminControls) lichHocAdminControls.style.display = isTeacher ? 'flex' : 'none';
            if (lichHocStatusBadge) lichHocStatusBadge.style.display = isTeacher ? '' : 'none';
            if (!isTeacher) {
                // Học viên không có khái niệm "khóa/mở khóa" nên bỏ luôn hiệu ứng mờ (opacity)
                // của chế độ khóa để lịch hiển thị rõ ràng, dễ đọc.
                const lichHocGrid = document.getElementById('schedule-grid');
                if (lichHocGrid) lichHocGrid.classList.remove('locked');
            }
            // [MỚI] Vẽ lại lịch theo đúng chế độ xem (giảng viên thấy đầy đủ, học viên thấy
            // đã thu gọn khung giờ trống) ngay khi biết chắc đây là tài khoản giảng viên hay
            // học viên (isTeacher vừa được xác định ở trên).
            // Heavy secondary redraw is deferred so the login screen can appear first.
            setTimeout(() => {
                if (typeof window.__lichHocRedraw === 'function') window.__lichHocRedraw();
            }, 0);
            // [MỚI] Kiểm tra ngay xem có bài kiểm tra riêng nào chưa làm để hiện badge + thông báo
            lastKnownUnfinishedCtestCount = null; // mỗi lần đăng nhập mới, tính lại từ đầu
            refreshCtestBadge();
            // [MỚI] Nếu đây là tài khoản giảng viên, kiểm tra ngay xem có ghi âm phiên âm nào
            // đang chờ chấm để hiện badge + bảng thông báo (học viên bình thường sẽ tự ẩn đi).
            lastKnownPendingGradingCount = null; // mỗi lần đăng nhập mới, tính lại từ đầu
            refreshPhoneticsGradingBadge();
            // [MỚI] Tương tự cho ghi âm luyện nói (5 dạng bài ở tab "🗣️ Nói") — xem khối
            // "HỆ THỐNG GỬI GHI ÂM LUYỆN NÓI CHO GIẢNG VIÊN CHẤM".
            // Badge refresh is non-critical to logout; defer it off the auth callback.
            setTimeout(() => {
                if (typeof window.refreshSpeakingGradingBadge === 'function') {
                    window.refreshSpeakingGradingBadge();
                }
            }, 0);
            // [EGRESS] Không chạy toàn bộ phép tính Thành tựu ngay lúc đăng nhập. Hàm này
            // đọc nhiều bảng cùng lúc; Hồ sơ và các thao tác làm thay đổi tiến độ vẫn gọi nó
            // đúng lúc cần, còn một nhịp nền thưa hơn sẽ đồng bộ điểm theo thời gian học.

            // [MỚI] Học viên đăng nhập lần đầu (chưa có cờ has_seen_onboarding_tour) sẽ được
            // tự động dẫn đi 1 vòng tham quan nhanh qua các mục chính trên web (xem định
            // nghĩa maybeStartOnboardTour/ONBOARD_STEPS ở phía trên).
            maybeStartOnboardTour(user);

            // [MỚI] Kiểm tra ngay số bài tin (tin ngắn) HỌC VIÊN CHƯA ĐỌC để hiện badge số +
            // thông báo (xem refreshNewsUnreadBadge() trong khối "LOGIC TIN NGẮN").
            lastKnownNewsUnreadCount = null; // mỗi lần đăng nhập mới, tính lại từ đầu
            newsUnreadToastShownThisSession = false; // [MỚI] cho phép toast hiện lại đúng 1 lần ở phiên đăng nhập mới này
            if (typeof window.refreshNewsUnreadBadge === 'function') window.refreshNewsUnreadBadge();

            // [MỚI] Kiểm tra ngay xem có bài kiểm tra từ vựng nào đang chờ làm để hiện badge số
            // trên thẻ "📁 từ vựng" (tab Kiểm tra) — không cần mở panel ra mới thấy được báo.
            if (typeof window.checkVocabWeeklyTestState === 'function') window.checkVocabWeeklyTestState();
            
            // [CẬP NHẬT] Hiển thị Menu và xóa trạng thái ẩn của các Tab
            if (mainMenu) mainMenu.style.display = 'flex';
            mainTabContents.forEach(tab => tab.style.display = ''); // Để CSS tự quản lý bằng class .active
            
            // Xóa inline style cũ để CSS Grid mới tự hoạt động chuẩn xác
            if (ipaChart) ipaChart.style.display = ''; 
            if (guideDisplay) guideDisplay.style.display = ''; 

            // [MỚI] Khôi phục tab đang xem lần trước (nếu có), để khi tải lại trang
            // người dùng vẫn ở đúng nơi họ đang xem thay vì quay về tab đầu tiên.
            restoreActiveMainTab();
            window.dispatchEvent(new Event('ldd-main-tab-ready'));

            // [EGRESS] Chỉ tải ipa_completions + comments khi tab Phiên âm thực sự đang mở.
            // Nếu người dùng khôi phục vào tab khác, dữ liệu Phiên âm sẽ được lazy-load khi bấm vào.
            const activePhoneticsTab = document.getElementById('tab-phien-am');
            if (activePhoneticsTab && activePhoneticsTab.classList.contains('active')) {
                ensureCompletionStatusLoaded();
            }

            // [MỚI] Bắt đầu tính thời gian tự học trên web (dùng cho Thành tựu + xếp hạng)
            startStudyTimeHeartbeat();

            // Làm sạch danh sách ghi âm khi mới vừa đăng nhập
            commentsList.innerHTML = '<p>Hãy chọn một ký tự IPA để bắt đầu học và gửi ghi âm.</p>';
            commentSymbolDisplay.textContent = '...';
            currentSymbol = ''; // Reset ký tự đang chọn

        } else {
            stopDiligenceLeaderboardRealtime();
            currentAuthUser = null;
            completionStatusLoadedUserId = null;
            completionStatusLoadPromise = null;
            currentUserId = null;
            currentEmail = '';
            currentDisplayName = '';
            currentAvatarUrl = '';
            currentAccountCreatedAt = null;
            isTeacher = false;
            if (teacherImpersonateBtn) teacherImpersonateBtn.style.display = 'none';
            if (createAccountBtn) { createAccountBtn.style.display = 'none'; closeCreateAccountModal(); }
            if (bandwidthBtn) { bandwidthBtn.style.display = 'none'; if (bandwidthModal) bandwidthModal.style.display = 'none'; }
            if (lichHocAdminControls) lichHocAdminControls.style.display = 'none';
            if (lichHocStatusBadge) lichHocStatusBadge.style.display = 'none';
            // [MỚI] Không còn phiên đăng nhập nào -> chắc chắn không còn đang "xem như học viên"
            isImpersonating = false;
            impersonationTargetEmail = '';
            clearImpersonationState();
            hideImpersonationBanner();
            stopStudyTimeHeartbeat(); // [MỚI] ngừng tính thời gian tự học khi đăng xuất
            // [MỚI] Đăng xuất giữa chừng khi tour đang chạy -> dọn giao diện tour ngay,
            // KHÔNG gọi sb.auth.updateUser (phiên đã mất) để lần đăng nhập lại vẫn hiện tour.
            if (onboardTourActive) {
                onboardTourActive = false;
                closeAllHeaderTabDropdowns();
                if (onboardEls) {
                    onboardEls.catcher.remove();
                    onboardEls.spotlight.remove();
                    onboardEls.tooltip.remove();
                    onboardEls = null;
                }
                if (onboardResizeHandler) {
                    window.removeEventListener('resize', onboardResizeHandler);
                    onboardResizeHandler = null;
                }
            }
            onboardTourTriggeredForUserId = null;
            // [MỚI] Không còn đăng nhập -> ẩn badge bài kiểm tra chưa làm, tính lại từ đầu lần sau
            lastKnownUnfinishedCtestCount = null;
            setCtestBadgeCount(0);
            // [MỚI] Không còn đăng nhập -> ẩn badge + bảng "ghi âm đang chờ chấm", tính lại từ đầu lần sau
            lastKnownPendingGradingCount = null;
            setPhonamGradingBadgeCount(0);
            // [MỚI] Không còn đăng nhập -> ẩn badge "tin ngắn chưa đọc", tính lại từ đầu lần sau
            lastKnownNewsUnreadCount = null;
            newsUnreadToastShownThisSession = false;
            if (typeof window.setNewsUnreadBadgeCount === 'function') window.setNewsUnreadBadgeCount(0);
            // [MỚI] Không còn đăng nhập -> ẩn badge bài kiểm tra từ vựng
            setVocabTestFolderBadge(false);
            if (phonamGradingPanel) phonamGradingPanel.style.display = 'none';
            authContainer.style.display = 'block';
            if (insideWrapper) insideWrapper.style.display = 'none';
            if (accountArea) accountArea.style.display = 'none';
            if (accountMenu) accountMenu.classList.remove('open');
            authStatus.innerText = 'Liên hệ zalo: 0988007529 để được cấp tài khoản';

            // Chỉ ẩn khung ứng dụng cha. Không lặp qua toàn bộ tab con vì chúng
            // đã nằm trong insideWrapper và sẽ được khôi phục ở nhánh đăng nhập.
            if (mainMenu) mainMenu.style.display = 'none';

            // Dọn media và trạng thái IPA sau khi callback xác thực đã kết thúc.
            // Chia nhỏ danh sách để không chiếm một lượt main-thread dài trên mọi thiết bị.
            const cleanupVersion = ++logoutCleanupVersion;
            setTimeout(function runLogoutCleanup() {
                if (cleanupVersion !== logoutCleanupVersion || currentAuthUser) return;
                try { pauseAllAudio(); } catch (_) {}
                try { pauseAllYoutubeVideos(); } catch (_) {}
                try { hideVideoAndShowPlaceholder(); } catch (_) {}

                let index = 0;
                function resetSymbolBatch() {
                    if (cleanupVersion !== logoutCleanupVersion || currentAuthUser) return;
                    const end = Math.min(index + 80, symbols.length);
                    for (; index < end; index++) {
                        const symbolElement = symbols[index];
                        symbolElement.classList.remove('completed');
                        const iconElement = symbolElement.querySelector('.completion-status-icon');
                        if (iconElement) iconElement.textContent = '☐';
                    }
                    if (index < symbols.length) setTimeout(resetSymbolBatch, 16);
                }
                resetSymbolBatch();
            }, 0);

            // Dọn sạch dữ liệu ghi âm cũ trên màn hình khi đăng xuất
            commentsList.innerHTML = '';
            commentSymbolDisplay.textContent = '...';
            currentSymbol = ''; 
        }
        
        updateCommentFormVisibility(user); 
    }

    // ================== XÁC THỰC THIẾT BỊ MỚI QUA HÀNG CHỜ GIÁO VIÊN ==================
    // Máy đã có device_token hợp lệ vẫn vào thẳng như trước. Máy mới tạo một yêu cầu chờ duyệt
    // trên server; giáo viên có thể duyệt sau, không cần online đúng lúc học viên đăng nhập.
    const DEVICE_REQUEST_STORAGE_PREFIX = 'ldd_device_request::';
    const DEVICE_CANDIDATE_STORAGE_PREFIX = 'ldd_device_candidate::';
    let deviceGateOverlayEl = null;
    let pendingGateUser = null;
    let pendingGateEmail = '';
    let activeDeviceRequestToken = '';
    let deviceGatePollTimer = null;
    let deviceGateRunSeq = 0;
    let deviceGateCloseTimer = null;

    function ensureDeviceGateUI() {
        if (deviceGateOverlayEl) return;
        deviceGateOverlayEl = document.createElement('div');
        deviceGateOverlayEl.id = 'device-gate-overlay';
        deviceGateOverlayEl.style.cssText = 'display:none; position:fixed; inset:0; background:#101820; z-index:999999; align-items:center; justify-content:center; padding:16px;';
        deviceGateOverlayEl.innerHTML = `
            <div class="device-gate-card" style="background:var(--ldd-dk-surface,#fff); color:var(--ldd-dk-ink,#222); border-radius:16px; padding:30px 24px; max-width:440px; width:100%; text-align:center; box-shadow:0 10px 40px rgba(0,0,0,.35); font-family:inherit;">
                <div style="font-size:40px; margin-bottom:6px;">🔐</div>
                <h2 id="device-gate-title" style="margin:0 0 10px; font-size:20px;">Kiểm tra thiết bị</h2>
                <p style="font-size:14px; color:var(--ldd-dk-muted,#555); margin:0 0 14px;">Tài khoản: <strong id="device-gate-email"></strong></p>
                <p id="device-gate-explain" style="font-size:13.5px; color:var(--ldd-dk-muted,#666); line-height:1.55; margin:0 0 16px;">
                    Máy mới cần được giáo viên phê duyệt một lần. Sau khi được duyệt, những lần đăng nhập sau trên đúng trình duyệt này sẽ vào thẳng.
                </p>
                <p id="device-gate-checking" style="font-size:14px; color:var(--ldd-dk-muted,#777); margin:0 0 10px;">⏳ Đang kiểm tra thiết bị...</p>
                <div id="device-gate-waiting" style="display:none; margin:6px 0 10px;">
                    <div style="font-size:30px; margin-bottom:6px;">⏳</div>
                    <strong style="display:block; margin-bottom:5px;">Đang chờ giáo viên duyệt</strong>
                    <span style="font-size:13px; color:var(--ldd-dk-muted,#666); line-height:1.5;">Bạn có thể để trang này mở hoặc quay lại sau. Nếu trang đang mở, hệ thống sẽ tự vào ngay khi được duyệt.</span>
                </div>
                <p id="device-gate-status" style="font-size:13px; min-height:18px; color:var(--ldd-dk-muted,#555); line-height:1.5; margin:8px 0;"></p>
                <div id="device-gate-actions" style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap; margin-top:10px;">
                    <button type="button" id="device-gate-refresh-btn" class="kid-btn" style="display:none;">↻ Kiểm tra lại</button>
                    <button type="button" id="device-gate-resend-btn" class="kid-btn kid-btn-primary" style="display:none;">Gửi yêu cầu mới</button>
                    <button type="button" id="device-gate-retry-btn" class="kid-btn kid-btn-primary" style="display:none;">Thử lại</button>
                </div>
                <button type="button" id="device-gate-logout-btn" style="margin-top:16px; background:none; border:none; color:#888; text-decoration:underline; font-size:13px; cursor:pointer;">Đăng xuất, dùng tài khoản khác</button>
            </div>
        `;
        document.body.appendChild(deviceGateOverlayEl);

        document.getElementById('device-gate-logout-btn').addEventListener('click', async () => {
            hideDeviceGateUI();
            await sb.auth.signOut({ scope: 'local' });
        });
        document.getElementById('device-gate-refresh-btn').addEventListener('click', () => {
            if (activeDeviceRequestToken && pendingGateUser) pollDeviceApproval(activeDeviceRequestToken, pendingGateUser, true);
        });
        document.getElementById('device-gate-resend-btn').addEventListener('click', () => {
            if (pendingGateUser) createOrResumeApprovalRequest(pendingGateUser, null, true);
        });
        document.getElementById('device-gate-retry-btn').addEventListener('click', async () => {
            const { data } = await sb.auth.getSession();
            if (data && data.session && data.session.user) gateDeviceOrProceed(data.session.user, data.session);
        });
    }

    function stopDeviceGatePolling() {
        if (deviceGatePollTimer) {
            clearInterval(deviceGatePollTimer);
            deviceGatePollTimer = null;
        }
    }

    function showDeviceGateOverlay() {
        ensureDeviceGateUI();
        if (!deviceGateOverlayEl) return;

        if (deviceGateCloseTimer) {
            clearTimeout(deviceGateCloseTimer);
            deviceGateCloseTimer = null;
        }

        const wasHidden = deviceGateOverlayEl.style.display === 'none' ||
            getComputedStyle(deviceGateOverlayEl).display === 'none';

        deviceGateOverlayEl.classList.remove('is-closing');
        deviceGateOverlayEl.style.display = 'flex';

        if (wasHidden || !deviceGateOverlayEl.classList.contains('is-open')) {
            deviceGateOverlayEl.classList.remove('is-open');
            void deviceGateOverlayEl.offsetWidth;
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    if (deviceGateOverlayEl) deviceGateOverlayEl.classList.add('is-open');
                });
            });
        }
    }

    function hideDeviceGateUI() {
        stopDeviceGatePolling();
        activeDeviceRequestToken = '';
        if (!deviceGateOverlayEl) return;

        if (deviceGateCloseTimer) clearTimeout(deviceGateCloseTimer);

        deviceGateOverlayEl.classList.remove('is-open');
        deviceGateOverlayEl.classList.add('is-closing');

        deviceGateCloseTimer = setTimeout(() => {
            if (!deviceGateOverlayEl) return;
            if (!deviceGateOverlayEl.classList.contains('is-open')) {
                deviceGateOverlayEl.style.display = 'none';
                deviceGateOverlayEl.classList.remove('is-closing');
            }
            deviceGateCloseTimer = null;
        }, 430);
    }

    function resetDeviceGateActions() {
        ['device-gate-refresh-btn','device-gate-resend-btn','device-gate-retry-btn'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.display = 'none';
        });
    }

    function showDeviceGateChecking(email) {
        showDeviceGateOverlay();
        resetDeviceGateActions();
        const title = document.getElementById('device-gate-title');
        const emailEl = document.getElementById('device-gate-email');
        const checking = document.getElementById('device-gate-checking');
        const waiting = document.getElementById('device-gate-waiting');
        const status = document.getElementById('device-gate-status');
        if (title) title.textContent = 'Kiểm tra thiết bị';
        if (emailEl) emailEl.textContent = email || pendingGateEmail || '';
        if (checking) checking.style.display = 'block';
        if (waiting) waiting.style.display = 'none';
        if (status) { status.style.color = '#555'; status.textContent = ''; }
    }

    function showDeviceGatePending(email, message) {
        showDeviceGateOverlay();
        resetDeviceGateActions();
        const title = document.getElementById('device-gate-title');
        const emailEl = document.getElementById('device-gate-email');
        const checking = document.getElementById('device-gate-checking');
        const waiting = document.getElementById('device-gate-waiting');
        const status = document.getElementById('device-gate-status');
        const refresh = document.getElementById('device-gate-refresh-btn');
        if (title) title.textContent = 'Thiết bị đang chờ duyệt';
        if (emailEl) emailEl.textContent = email || pendingGateEmail || '';
        if (checking) checking.style.display = 'none';
        if (waiting) waiting.style.display = 'block';
        if (status) { status.style.color = '#555'; status.textContent = message || 'Yêu cầu đã được gửi tới tài khoản giáo viên.'; }
        if (refresh) refresh.style.display = '';
    }

    function showDeviceGateDecision(statusName) {
        showDeviceGateOverlay();
        stopDeviceGatePolling();
        resetDeviceGateActions();
        const title = document.getElementById('device-gate-title');
        const checking = document.getElementById('device-gate-checking');
        const waiting = document.getElementById('device-gate-waiting');
        const status = document.getElementById('device-gate-status');
        const resend = document.getElementById('device-gate-resend-btn');
        if (checking) checking.style.display = 'none';
        if (waiting) waiting.style.display = 'none';
        if (resend) resend.style.display = '';
        if (statusName === 'rejected') {
            if (title) title.textContent = 'Yêu cầu đã bị từ chối';
            if (status) { status.style.color = '#c0392b'; status.textContent = 'Giáo viên đã từ chối thiết bị này. Nếu cần, bạn có thể gửi một yêu cầu mới.'; }
        } else {
            if (title) title.textContent = 'Yêu cầu đã hết hạn';
            if (status) { status.style.color = '#b26a00'; status.textContent = 'Yêu cầu chờ duyệt đã hết hạn. Hãy gửi yêu cầu mới.'; }
        }
    }

    function showDeviceGateCheckError(message) {
        showDeviceGateOverlay();
        stopDeviceGatePolling();
        resetDeviceGateActions();
        const checking = document.getElementById('device-gate-checking');
        const waiting = document.getElementById('device-gate-waiting');
        const status = document.getElementById('device-gate-status');
        const retry = document.getElementById('device-gate-retry-btn');
        if (checking) checking.style.display = 'none';
        if (waiting) waiting.style.display = 'none';
        if (status) {
            status.style.color = '#c0392b';
            status.textContent = message || 'Không thể kiểm tra thiết bị lúc này. Chứng nhận trên máy vẫn được giữ; hãy thử lại.';
        }
        if (retry) retry.style.display = '';
    }

    let deviceAuthRefreshPromise = null;

    async function getLatestDeviceSession(preferredSession) {
        try {
            const { data } = await sb.auth.getSession();
            const latest = data && data.session;
            return (latest && latest.access_token) ? latest : preferredSession;
        } catch (_) {
            return preferredSession;
        }
    }

    async function refreshDeviceAuthSession() {
        if (deviceAuthRefreshPromise) return deviceAuthRefreshPromise;

        deviceAuthRefreshPromise = (async () => {
            try {
                const { data, error } = await sb.auth.refreshSession();
                if (!error && data && data.session && data.session.access_token) {
                    return data.session;
                }

                // Another tab may have refreshed while this tab was waiting.
                const { data: latestData } = await sb.auth.getSession();
                return latestData && latestData.session && latestData.session.access_token
                    ? latestData.session
                    : null;
            } catch (_) {
                try {
                    const { data } = await sb.auth.getSession();
                    return data && data.session && data.session.access_token ? data.session : null;
                } catch (_) {
                    return null;
                }
            }
        })();

        try {
            return await deviceAuthRefreshPromise;
        } finally {
            deviceAuthRefreshPromise = null;
        }
    }

    async function fetchVerifyDevice(body, activeSession) {
        const resp = await fetch(VERIFY_DEVICE_FUNCTION_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${activeSession.access_token}`,
                'apikey': SUPABASE_ANON_KEY
            },
            body: JSON.stringify(body)
        });
        const result = await resp.json().catch(() => ({}));
        return { resp, result };
    }

    async function callVerifyDeviceFunction(body, session) {
        try {
            // Always prefer the SDK's current session. A session object captured by
            // INITIAL_SESSION/SIGNED_IN can already be stale if another tab refreshed it.
            let activeSession = await getLatestDeviceSession(session);
            if (!activeSession || !activeSession.access_token) {
                activeSession = await refreshDeviceAuthSession();
            }
            if (!activeSession || !activeSession.access_token) {
                return { authExpired: true, error: 'Phiên đăng nhập đã kết thúc.' };
            }

            let attempt = await fetchVerifyDevice(body, activeSession);
            if (attempt.resp.status === 401) {
                // Important: a JWT can still be inside its exp time while the underlying
                // Supabase session has been rotated/revoked. Ask the official SDK to
                // refresh, then retry exactly once with the new access token.
                const refreshedSession = await refreshDeviceAuthSession();
                if (refreshedSession && refreshedSession.access_token) {
                    attempt = await fetchVerifyDevice(body, refreshedSession);
                }
            }

            if (attempt.resp.status === 401) {
                return {
                    authExpired: true,
                    error: (attempt.result && attempt.result.error) || 'Phiên đăng nhập đã kết thúc.'
                };
            }

            if (!attempt.resp.ok) {
                return {
                    error: (attempt.result && attempt.result.error) || 'Có lỗi xảy ra, vui lòng thử lại.',
                    status: attempt.result && attempt.result.status
                };
            }
            return attempt.result;
        } catch (err) {
            return { error: 'Không thể kết nối máy chủ: ' + err.message };
        }
    }

    async function recoverExpiredDeviceSession() {
        // Only clear the Supabase session on THIS browser. Never revoke sessions on
        // the student's other approved devices, and never touch the device token.
        stopDeviceGatePolling();
        hideDeviceGateUI();
        try {
            await sb.auth.signOut({ scope: 'local' });
        } catch (_) {
            updateUIForUser(null);
        }
        if (authStatus) {
            authStatus.textContent = 'Phiên đăng nhập đã kết thúc. Vui lòng đăng nhập lại; thiết bị đã duyệt vẫn được giữ.';
        }
    }

    function requestStorageKey(email) {
        return DEVICE_REQUEST_STORAGE_PREFIX + String(email || '').toLowerCase();
    }

    function candidateStorageKey(email) {
        return DEVICE_CANDIDATE_STORAGE_PREFIX + String(email || '').toLowerCase();
    }

    function newSecureUuid() {
        if (window.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
        if (window.crypto && typeof crypto.getRandomValues === 'function') {
            const b = new Uint8Array(16);
            crypto.getRandomValues(b);
            b[6] = (b[6] & 0x0f) | 0x40;
            b[8] = (b[8] & 0x3f) | 0x80;
            const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
            return h.slice(0,8) + '-' + h.slice(8,12) + '-' + h.slice(12,16) + '-' + h.slice(16,20) + '-' + h.slice(20);
        }
        throw new Error('Trình duyệt không hỗ trợ bộ sinh số ngẫu nhiên an toàn.');
    }

    function clearApprovalLocalState(email) {
        try {
            localStorage.removeItem(requestStorageKey(email));
            localStorage.removeItem(candidateStorageKey(email));
        } catch (_) {}
    }

    function getOrCreateRequestToken(email, forceNew) {
        const key = requestStorageKey(email);
        try {
            if (forceNew) clearApprovalLocalState(email);
            let token = localStorage.getItem(key);
            if (!token) {
                token = newSecureUuid();
                localStorage.setItem(key, token);
            }
            return token;
        } catch (_) {
            return newSecureUuid();
        }
    }

    function getOrCreateCandidateToken(email, forceNew) {
        const key = candidateStorageKey(email);
        try {
            if (forceNew) localStorage.removeItem(key);
            let token = localStorage.getItem(key);
            if (!token) {
                token = newSecureUuid();
                localStorage.setItem(key, token);
            }
            return token;
        } catch (_) {
            return newSecureUuid();
        }
    }

    function getCandidateToken(email) {
        try { return localStorage.getItem(candidateStorageKey(email)) || ''; }
        catch (_) { return ''; }
    }

    function saveRequestToken(email, token) {
        if (!token) return;
        try { localStorage.setItem(requestStorageKey(email), token); } catch (_) {}
    }

    function clearRequestToken(email) {
        clearApprovalLocalState(email);
    }

    function isDeviceCandidateMismatch(result) {
        const message = String(result && result.error || '').toLowerCase();
        return message.includes('mã thiết bị chờ duyệt không khớp') ||
            message.includes('mã thiết bị không khớp yêu cầu đang chờ');
    }

    async function repairDeviceApprovalPair(user, session, reason) {
        if (!user) return false;
        const email = (user.email || '').toLowerCase();
        // Xóa CẢ requestToken và candidateToken cục bộ để chúng luôn được tạo lại thành
        // một cặp mới. Backend sẽ tự expire yêu cầu pending cũ trên cùng trình duyệt.
        clearApprovalLocalState(email);
        stopDeviceGatePolling();
        activeDeviceRequestToken = '';
        console.warn('[LDD device] Rebuilding mismatched approval pair:', reason || 'candidate-mismatch');
        await createOrResumeApprovalRequest(user, session || null, true, true);
        return true;
    }

    function acceptApprovedDevice(result, user, candidateToken) {
        if (!user) return false;
        const email = (user.email || '').toLowerCase();
        const approvedToken = (result && result.deviceToken) || candidateToken || getCandidateToken(email);
        if (!approvedToken) return false;

        try { localStorage.setItem(DEVICE_TOKEN_STORAGE_PREFIX + email, approvedToken); } catch (_) {}
        clearApprovalLocalState(email);
        hideDeviceGateUI();
        updateUIForUser(user);
        return true;
    }

    async function pollDeviceApproval(requestToken, user, manual) {
        if (!requestToken || !user) return;
        const email = (user.email || '').toLowerCase();
        const candidateDeviceToken = getCandidateToken(email);
        const result = await callVerifyDeviceFunction({
            mode: 'poll',
            requestToken,
            candidateDeviceToken
        });

        if (result && result.authExpired) {
            await recoverExpiredDeviceSession();
            return;
        }

        // Nếu localStorage từng bị lệch cặp request/candidate (ví dụ do bản cũ hoặc
        // reload đúng lúc đang ghi state), tự bỏ cặp lỗi và tạo cặp mới. Không yêu cầu
        // học viên tự xóa cache, không nới lỏng bước so hash trên backend.
        if (isDeviceCandidateMismatch(result)) {
            await repairDeviceApprovalPair(user, null, 'poll-mismatch');
            return;
        }

        if (result && result.status === 'approved') {
            if (acceptApprovedDevice(result, user, candidateDeviceToken)) return;
            if (manual) showDeviceGateCheckError('Thiếu mã thiết bị cục bộ. Hãy gửi yêu cầu mới.');
            return;
        }
        if (result && result.status === 'pending') {
            if (manual) showDeviceGatePending(user.email || '', 'Vẫn đang chờ giáo viên duyệt.');
            return;
        }
        if (result && (result.status === 'rejected' || result.status === 'expired')) {
            showDeviceGateDecision(result.status);
            return;
        }
        if (result && result.status === 'missing') {
            clearApprovalLocalState(email);
            stopDeviceGatePolling();
            await createOrResumeApprovalRequest(user, null, true);
            return;
        }
        if (result && result.error && manual) {
            const status = document.getElementById('device-gate-status');
            if (status) { status.style.color = '#c0392b'; status.textContent = result.error; }
        }
    }

    function startDeviceGatePolling(requestToken, user) {
        stopDeviceGatePolling();
        activeDeviceRequestToken = requestToken;
        deviceGatePollTimer = setInterval(() => {
            if (document.visibilityState === 'visible') pollDeviceApproval(requestToken, user, false);
        }, 15000);
    }

    async function createOrResumeApprovalRequest(user, session, forceNew, repairAttempt) {
        if (!user) return;
        pendingGateUser = user;
        pendingGateEmail = (user.email || '').toLowerCase();

        let requestToken;
        let candidateDeviceToken;
        try {
            requestToken = getOrCreateRequestToken(pendingGateEmail, !!forceNew);
            candidateDeviceToken = getOrCreateCandidateToken(pendingGateEmail, false);
        } catch (err) {
            showDeviceGateCheckError(err && err.message ? err.message : 'Không thể tạo mã thiết bị an toàn.');
            return;
        }

        showDeviceGateChecking(pendingGateEmail);

        const result = await callVerifyDeviceFunction({
            mode: 'request',
            requestToken,
            candidateDeviceToken
        }, session);

        if (result && result.authExpired) {
            await recoverExpiredDeviceSession();
            return;
        }

        // Tự phục hồi state cũ bị lệch: requestToken A nhưng candidateToken B.
        // Chỉ retry tự động 1 lần để tránh vòng lặp nếu backend gặp lỗi thật.
        if (isDeviceCandidateMismatch(result) && !repairAttempt) {
            await repairDeviceApprovalPair(user, session, 'request-mismatch');
            return;
        }

        if (result && result.status === 'approved') {
            if (acceptApprovedDevice(result, user, candidateDeviceToken)) return;
        }
        if (result && result.status === 'pending' && result.requestToken) {
            saveRequestToken(pendingGateEmail, result.requestToken);
            activeDeviceRequestToken = result.requestToken;
            const msg = result.reused
                ? 'Yêu cầu trước đó vẫn đang chờ giáo viên duyệt.'
                : result.upgradedToHashOnly
                    ? 'Yêu cầu đang chờ đã được nâng cấp bảo mật và tiếp tục chờ giáo viên duyệt.'
                    : 'Yêu cầu đã được gửi tới tài khoản giáo viên.';
            showDeviceGatePending(pendingGateEmail, msg);
            startDeviceGatePolling(result.requestToken, user);
            return;
        }
        if (result && (result.status === 'rejected' || result.status === 'expired')) {
            showDeviceGateDecision(result.status);
            return;
        }

        if (isDeviceCandidateMismatch(result) && repairAttempt) {
            showDeviceGateCheckError('Không thể đồng bộ mã thiết bị sau khi tự sửa. Hãy bấm "Thử lại"; hệ thống sẽ giữ nguyên chứng nhận thiết bị đã có.');
            return;
        }

        showDeviceGateCheckError((result && result.error) || 'Không thể gửi yêu cầu duyệt thiết bị lúc này.');
    }

    async function gateDeviceOrProceed(user, session) {
        const runSeq = ++deviceGateRunSeq;
        pendingGateUser = user;
        pendingGateEmail = (user.email || '').toLowerCase();
        const tokenKey = DEVICE_TOKEN_STORAGE_PREFIX + pendingGateEmail;
        let localToken = null;
        try { localToken = localStorage.getItem(tokenKey); } catch (_) {}

        showDeviceGateChecking(pendingGateEmail);

        if (localToken) {
            const result = await callVerifyDeviceFunction({ mode: 'check', deviceToken: localToken }, session);
            if (runSeq !== deviceGateRunSeq) return;

            if (result && result.authExpired) {
                await recoverExpiredDeviceSession();
                return;
            }

            if (result && result.trusted === true) {
                hideDeviceGateUI();
                updateUIForUser(user);
                return;
            }

            if (result && result.trusted === false && !result.error) {
                try { localStorage.removeItem(tokenKey); } catch (_) {}
                await createOrResumeApprovalRequest(user, session, false);
                return;
            }

            // Lỗi tạm thời không được phép phá chứng nhận cũ.
            showDeviceGateCheckError((result && result.error)
                ? 'Không thể kiểm tra thiết bị: ' + result.error + ' Chứng nhận trên máy vẫn được giữ.'
                : 'Không thể kiểm tra thiết bị lúc này. Chứng nhận trên máy vẫn được giữ.');
            return;
        }

        await createOrResumeApprovalRequest(user, session, false);
    }

    let deviceSessionUserId = null;
    async function handleSessionChange(session) {
        const user = session && session.user;
        // SIGNED_IN also fires when a tab regains focus. Keep an already
        // admitted user and a pending approval flow intact for this session.
        if (user && deviceSessionUserId === user.id) return;
        deviceSessionUserId = user ? user.id : null;
        if (!user) {
            ++deviceGateRunSeq;
            pendingGateUser = null;
            pendingGateEmail = '';
            hideDeviceGateUI();
            updateUIForUser(null);
            return;
        }

        const emailLower = (user.email || '').toLowerCase();
        const loggedInIsTeacher = TEACHER_EMAILS.includes(emailLower);
        if (loggedInIsTeacher || isImpersonating) {
            ++deviceGateRunSeq;
            hideDeviceGateUI();
            updateUIForUser(user);
            return;
        }

        await gateDeviceOrProceed(user, session);
    }
    // ================== [KẾT THÚC] XÁC THỰC THIẾT BỊ MỚI ==================

    /**
     * @description Lắng nghe sự thay đổi trạng thái xác thực để cập nhật giao diện.
     * (Đây là cách Supabase khuyến nghị để kiểm tra session khi tải trang/refresh)
     */
    let authUiEventSequence = 0;
    sb.auth.onAuthStateChange((event, session) => {
        if (event !== 'SIGNED_OUT' && event !== 'SIGNED_IN' && event !== 'INITIAL_SESSION') return;

        const sequence = ++authUiEventSequence;
        // Keep Supabase's auth callback short. Device checks and UI cleanup run
        // only after the callback has returned, avoiding auth-lock contention.
        if (event === 'SIGNED_OUT') resetLogoutButtonState();
        setTimeout(() => {
            if (sequence !== authUiEventSequence) return;
            void handleSessionChange(session);
        }, 0);
    });

    loginForm.addEventListener('submit', handleLogin);
    logoutBtn.addEventListener('click', handleLogout);
    const googleLoginBtn = document.getElementById('google-login-btn');
    if (googleLoginBtn) googleLoginBtn.addEventListener('click', handleGoogleLogin);

    // --- KẾT THÚC LOGIC XÁC THỰC ---

    // --- [MỚI] KHU VỰC TÀI KHOẢN: dropdown avatar/tên (desktop) hoặc burger (mobile) ---
    function getInitial(nameOrEmail) {
        if (!nameOrEmail) return '?';
        const trimmed = String(nameOrEmail).trim();
        return trimmed ? trimmed[0].toUpperCase() : '?';
    }

    // Cập nhật mọi nơi hiển thị avatar/tên (nút trigger, dropdown, modal hồ sơ) cùng lúc
    function applyAccountIdentityToUI() {
        const nameText = currentDisplayName || (currentEmail ? currentEmail.split('@')[0] : 'Học viên');
        const nameEls = [
            document.getElementById('account-display-name'),
            document.getElementById('account-display-name-menu')
        ];
        nameEls.forEach(el => { if (el) el.textContent = nameText; });

        const imgIds = ['account-avatar-img', 'account-avatar-img-menu', 'profile-avatar-img'];
        const fallbackIds = ['account-avatar-fallback', 'account-avatar-fallback-menu', 'profile-avatar-fallback'];
        const initial = getInitial(nameText);

        imgIds.forEach(id => {
            const el = document.getElementById(id);
            if (!el) return;
            if (currentAvatarUrl) {
                el.src = currentAvatarUrl;
                el.style.display = 'block';
            } else {
                el.removeAttribute('src');
                el.style.display = 'none';
            }
        });
        fallbackIds.forEach(id => {
            const el = document.getElementById(id);
            if (!el) return;
            el.textContent = initial;
            el.style.display = currentAvatarUrl ? 'none' : 'flex';
        });
    }

    // Đóng menu dropdown tài khoản
    function closeAccountMenu() {
        if (accountMenu) {
            accountMenu.classList.remove('open');
            accountMenu.setAttribute('aria-hidden', 'true');
        }
        if (document.body) document.body.classList.remove('ldd-account-menu-open');
    }

    // Other teacher/admin modules also close the menu directly by removing
    // .open. Mirror every such state change onto <body> so the icon and
    // fallback CSS cannot become stale in another browser engine.
    function syncAccountMenuOpenState() {
        if (!accountMenu || !document.body) return;
        const open = accountMenu.classList.contains('open');
        document.body.classList.toggle('ldd-account-menu-open', open);
        accountMenu.setAttribute('aria-hidden', open ? 'false' : 'true');
    }
    if (accountMenu && typeof MutationObserver === 'function') {
        const accountMenuStateObserver = new MutationObserver(syncAccountMenuOpenState);
        accountMenuStateObserver.observe(accountMenu, { attributes: true, attributeFilter: ['class'] });
        syncAccountMenuOpenState();
    }

    // [MỚI] "Lịch học" / "Hướng dẫn" giờ nằm chung trong menu tài khoản (vẫn giữ class
    // "main-tab-btn" nên việc chuyển tab vẫn do listener chung ở dưới xử lý) — chỉ cần
    // đóng menu lại ngay sau khi bấm, giống hành vi của "Hồ sơ"/"Đăng xuất".
    if (accountMenu) {
        accountMenu.querySelectorAll('.main-tab-btn').forEach(item => {
            item.addEventListener('click', () => closeAccountMenu());
        });
    }

    // Canh vị trí dropdown ngay dưới nút đang hiển thị (trigger trên desktop, burger trên mobile)
    function positionAccountMenu() {
        if (!accountMenu) return;
        const isMobileTrigger = window.getComputedStyle(accountBurger).display !== 'none';
        const triggerBtn = isMobileTrigger ? accountBurger : accountTrigger;
        if (!triggerBtn) return;
        const rect = triggerBtn.getBoundingClientRect();
        // Mobile browsers can expose a layout viewport larger than the visible
        // area while browser chrome or the on-screen keyboard is changing.
        // Use VisualViewport when available; keep the Window fallback for older
        // engines and embedded webviews.
        const visualViewport = window.visualViewport || null;
        const viewportLeft = visualViewport ? visualViewport.offsetLeft : 0;
        const viewportTop = visualViewport ? visualViewport.offsetTop : 0;
        const viewportWidth = visualViewport ? visualViewport.width : window.innerWidth;
        const viewportHeight = visualViewport ? visualViewport.height : window.innerHeight;
        const visibleRight = viewportLeft + viewportWidth;
        const visibleBottom = viewportTop + viewportHeight;
        const top = Math.max(viewportTop + 8, rect.bottom + 8);
        let left = rect.right - accountMenu.offsetWidth;
        const minLeft = viewportLeft + 8;
        const maxLeft = Math.max(minLeft, visibleRight - accountMenu.offsetWidth - 8);
        if (left < minLeft) left = minLeft;
        if (left > maxLeft) left = maxLeft;

        // The mobile stylesheet intentionally uses !important for fixed menu
        // placement. Override that old "below the whole tab bar" top value with
        // the live trigger coordinates so the menu opens beneath the burger and
        // can overlap the nav row while staying on the top visual layer.
        accountMenu.style.setProperty('top', top + 'px', 'important');
        accountMenu.style.setProperty('left', left + 'px', 'important');
        accountMenu.style.setProperty('right', 'auto', 'important');

        if (isMobileTrigger || window.matchMedia('(max-width: 768px)').matches) {
            const availableHeight = Math.max(120, visibleBottom - top - 12);
            accountMenu.style.setProperty('max-height', availableHeight + 'px', 'important');
        } else {
            accountMenu.style.removeProperty('max-height');
        }
    }

    function toggleAccountMenu(e) {
        e.stopPropagation();
        if (!accountMenu) return;
        const isOpen = accountMenu.classList.contains('open');
        closeAllHeaderTabDropdowns(); // đóng dropdown "Nền tảng/Chuyên sâu" nếu đang mở
        if (isOpen) {
            closeAccountMenu();
        } else {
            accountMenu.classList.add('open');
            accountMenu.setAttribute('aria-hidden', 'false');
            if (document.body) document.body.classList.add('ldd-account-menu-open');
            positionAccountMenu();
        }
    }

    // Hook nhỏ để đóng dropdown tab-mẹ khi mở menu tài khoản (an toàn nếu hàm không tồn tại)
    function closeAllHeaderTabDropdowns() {
        document.querySelectorAll('.header-tab-dropdown.open').forEach(dd => {
            dd.classList.remove('open');
            const menu = dd._dropdownMenuEl || dd.querySelector('.header-tab-dropdown-menu');
            if (menu) menu.classList.remove('open');
        });
    }

    if (accountTrigger) accountTrigger.addEventListener('click', toggleAccountMenu);
    if (accountBurger) accountBurger.addEventListener('click', toggleAccountMenu);
    document.addEventListener('click', (e) => {
        if (!accountMenu) return;
        const clickedInsideMenu = accountMenu.contains(e.target);
        const clickedTrigger = (accountTrigger && accountTrigger.contains(e.target)) || (accountBurger && accountBurger.contains(e.target));
        if (!clickedInsideMenu && !clickedTrigger) closeAccountMenu();
    });
    const repositionOpenAccountMenu = () => {
        if (accountMenu && accountMenu.classList.contains('open')) positionAccountMenu();
    };
    window.addEventListener('resize', repositionOpenAccountMenu, { passive: true });
    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', repositionOpenAccountMenu, { passive: true });
        window.visualViewport.addEventListener('scroll', repositionOpenAccountMenu, { passive: true });
    }

    // ============================================================
    // [MỚI] HƯỚNG DẪN THAM QUAN LẦN ĐẦU (ONBOARDING TOUR) — tự động
    // chạy đúng 1 LẦN, ngay sau lần đăng nhập đầu tiên của MỖI học
    // viên (không áp dụng cho tài khoản giảng viên, cũng không chạy
    // khi giảng viên đang "xem như học viên"). Đi qua từng khu vực
    // chính trên thanh menu, kiểu "spotlight" giống Adobe/Filmora.
    //
