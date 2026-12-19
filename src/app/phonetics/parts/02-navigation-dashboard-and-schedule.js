    // Trạng thái "đã xem" được lưu trong user_metadata.has_seen_onboarding_tour
    // (dùng đúng cách sb.auth.updateUser({data:{...}}) như display_name/avatar_url
    // ở trên) nên theo sát TÀI KHOẢN, không phụ thuộc trình duyệt/máy đang dùng.
    // Sau khi xem xong tour, toàn bộ nội dung tương ứng vẫn còn ở dạng văn bản
    // trong tab "📖 Hướng dẫn" → mục "Cách học trên web" để xem lại bất cứ lúc nào.
    // ============================================================
    let onboardTourActive = false;
    let onboardTourTriggeredForUserId = null; // tránh kích hoạt lặp trong cùng 1 lần tải trang
    let onboardStepIndex = 0;
    let onboardEls = null; // { catcher, spotlight, tooltip }
    let onboardResizeHandler = null;

    // Nút tài khoản đang HIỂN THỊ thực tế (desktop dùng accountTrigger, mobile dùng
    // accountBurger) — cùng cách xác định với positionAccountMenu() ở trên.
    function onboardGetVisibleAccountTrigger() {
        if (!accountBurger) return accountTrigger;
        return window.getComputedStyle(accountBurger).display !== 'none' ? accountBurger : accountTrigger;
    }

    // Mở 1 dropdown tab-mẹ (Nền tảng / Lộ trình / Luyện kỹ năng) để phục vụ tour —
    // viết lại độc lập ở đây (không đụng vào IIFE "initHeaderDropdowns" phía trên)
    // nhưng dùng đúng cách canh vị trí tương tự (menu đã được dời ra <body>).
    function onboardOpenHeaderDropdown(ddId) {
        const dd = document.getElementById(ddId);
        if (!dd) return null;
        const btn = dd.querySelector('.main-tab-dropdown-btn');
        const menu = dd._dropdownMenuEl || dd.querySelector('.header-tab-dropdown-menu');
        if (!btn || !menu) return null;
        closeAllHeaderTabDropdowns();
        dd.classList.add('open');
        menu.classList.add('open');
        const rect = btn.getBoundingClientRect();
        menu.style.top = (rect.bottom + 6) + 'px';
        let left = rect.left;
        const menuWidth = menu.offsetWidth || 180;
        if (left + menuWidth > window.innerWidth - 8) left = Math.max(8, window.innerWidth - menuWidth - 8);
        menu.style.left = left + 'px';
        return { btn, menu };
    }

    // Gộp 2 hình chữ nhật (vd: nút bấm + menu xổ xuống của nó) thành 1 khung bao quanh cả 2
    function onboardUnionRect(a, b) {
        if (!a) return b;
        if (!b) return a;
        const left = Math.min(a.left, b.left);
        const top = Math.min(a.top, b.top);
        const right = Math.max(a.right, b.right);
        const bottom = Math.max(a.bottom, b.bottom);
        return { left, top, right, bottom, width: right - left, height: bottom - top };
    }

    // Danh sách các bước tour, đi theo đúng thứ tự các mục trên thanh menu (trái -> phải)
    const ONBOARD_STEPS = [
        {
            centered: true,
            title: 'Chào mừng bạn đến với LDD English! 👋',
            desc: 'Trước khi bắt đầu, mình dẫn bạn đi một vòng nhanh qua các khu vực chính trên web nhé — chỉ mất khoảng 30 giây thôi.',
            nextLabel: 'Bắt đầu'
        },
        {
            title: '📘 Nền tảng',
            desc: 'Nơi học 3 kỹ năng gốc: Phiên âm IPA, Từ vựng theo chủ đề và Ngữ pháp cơ bản — điểm khởi đầu tốt nhất nếu bạn mới học.',
            getTarget: () => {
                const parts = onboardOpenHeaderDropdown('dropdown-nen-tang');
                return parts ? onboardUnionRect(parts.btn.getBoundingClientRect(), parts.menu.getBoundingClientRect()) : null;
            }
        },
        {
            title: '🧭 Lộ trình',
            desc: 'Chọn lộ trình phù hợp với mục tiêu của bạn: Mất gốc, ôn thi THCS/THPT, tiếng Anh đi làm, hoặc luyện IELTS.',
            getTarget: () => {
                const parts = onboardOpenHeaderDropdown('dropdown-chuyen-sau');
                return parts ? onboardUnionRect(parts.btn.getBoundingClientRect(), parts.menu.getBoundingClientRect()) : null;
            }
        },
        {
            title: '🎧 Luyện kỹ năng',
            desc: 'Rèn 4 kỹ năng Nghe – Nói – Đọc – Viết qua các bài luyện tập thực hành riêng cho từng kỹ năng.',
            getTarget: () => {
                const parts = onboardOpenHeaderDropdown('dropdown-luyen-ky-nang');
                return parts ? onboardUnionRect(parts.btn.getBoundingClientRect(), parts.menu.getBoundingClientRect()) : null;
            }
        },
        {
            title: '📝 Kiểm tra',
            desc: 'Làm đề kiểm tra tổng hợp hoặc bài kiểm tra riêng do giảng viên giao, để tự đánh giá năng lực của mình.',
            getTarget: () => {
                closeAllHeaderTabDropdowns();
                const el = document.querySelector('.main-tab-btn[data-main-target="tab-kiem-tra"]');
                if (el) el.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
                return el ? el.getBoundingClientRect() : null;
            }
        },
        {
            title: '🎮 Giải trí',
            desc: 'Vừa học vừa chơi với các trò chơi tiếng Anh nhẹ nhàng cùng bạn học.',
            getTarget: () => {
                closeAllHeaderTabDropdowns();
                const el = document.querySelector('.main-tab-btn[data-main-target="tab-giai-tri"]');
                if (el) el.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
                return el ? el.getBoundingClientRect() : null;
            }
        },
        {
            title: '👤 Tài khoản của bạn',
            desc: 'Bấm vào đây để xem Hồ sơ, thành tựu học tập, bảng xếp hạng chăm chỉ, Lịch học và mục Hướng dẫn chi tiết bất cứ lúc nào.',
            getTarget: () => {
                closeAllHeaderTabDropdowns();
                const trigger = onboardGetVisibleAccountTrigger();
                if (!trigger) return null;
                if (!accountMenu) return trigger.getBoundingClientRect();
                accountMenu.classList.add('open');
                positionAccountMenu();
                return onboardUnionRect(trigger.getBoundingClientRect(), accountMenu.getBoundingClientRect());
            }
        },
        {
            centered: true,
            title: 'Vậy là xong! 🎉',
            desc: 'Bạn có thể xem lại toàn bộ nội dung này dưới dạng văn bản, hoặc bấm nút "🔄 Xem hướng dẫn dùng website" để xem lại đúng như thế này, trong mục 📖 Hướng dẫn ở menu tài khoản — bất cứ lúc nào. Chúc bạn học tốt!',
            nextLabel: 'Hoàn tất'
        }
    ];

    function onboardBuildDom() {
        if (onboardEls) return onboardEls;
        const catcher = document.createElement('div');
        catcher.className = 'onboard-tour-catcher';
        // Chặn MỌI click trong lúc tour đang chạy (kể cả click lên vùng đang tối) để
        // tránh học viên vô tình mở dropdown/chuyển tab/đóng dropdown đang minh họa.
        catcher.addEventListener('click', (e) => e.stopPropagation());

        const spotlight = document.createElement('div');
        spotlight.className = 'onboard-tour-spotlight';

        const tooltip = document.createElement('div');
        tooltip.className = 'onboard-tour-tooltip';
        tooltip.innerHTML = `
            <span class="onboard-tour-badge">Hướng dẫn nhanh</span>
            <div class="onboard-tour-title"></div>
            <div class="onboard-tour-desc"></div>
            <div class="onboard-tour-footer">
                <div class="onboard-tour-dots"></div>
                <div class="onboard-tour-actions">
                    <button type="button" class="onboard-tour-skip">Bỏ qua</button>
                    <button type="button" class="onboard-tour-next">Tiếp theo</button>
                </div>
            </div>
        `;

        document.body.appendChild(catcher);
        document.body.appendChild(spotlight);
        document.body.appendChild(tooltip);
        onboardEls = { catcher, spotlight, tooltip };

        // stopPropagation trên 2 nút để KHÔNG bị các listener click-toàn-trang (đóng
        // dropdown tab-mẹ / đóng menu tài khoản) can thiệp giữa chừng khi tour tự mở
        // dropdown cho bước kế tiếp trong cùng 1 lần click.
        tooltip.querySelector('.onboard-tour-skip').addEventListener('click', (e) => {
            e.stopPropagation();
            endOnboardTour();
        });
        tooltip.querySelector('.onboard-tour-next').addEventListener('click', (e) => {
            e.stopPropagation();
            if (onboardStepIndex >= ONBOARD_STEPS.length - 1) {
                endOnboardTour();
            } else {
                onboardStepIndex++;
                showOnboardStep(onboardStepIndex);
            }
        });
        return onboardEls;
    }

    function onboardComputeTooltipPos(rect, tooltip) {
        const margin = 16;
        const vw = window.innerWidth, vh = window.innerHeight;
        const tw = tooltip.offsetWidth || 300;
        const th = tooltip.offsetHeight || 140;
        let top;
        if (rect.bottom + margin + th <= vh) {
            top = rect.bottom + margin;
        } else if (rect.top - margin - th >= 0) {
            top = rect.top - margin - th;
        } else {
            top = Math.max(margin, Math.min(vh - th - margin, rect.top));
        }
        let left = rect.left + rect.width / 2 - tw / 2;
        left = Math.max(margin, Math.min(vw - tw - margin, left));
        top = Math.max(margin, Math.min(vh - th - margin, top));
        return { top, left };
    }

    function showOnboardStep(index) {
        const step = ONBOARD_STEPS[index];
        if (!step || !onboardEls) return;
        const { spotlight, tooltip } = onboardEls;

        const rect = step.centered ? null : (typeof step.getTarget === 'function' ? step.getTarget() : null);

        tooltip.querySelector('.onboard-tour-title').textContent = step.title;
        tooltip.querySelector('.onboard-tour-desc').textContent = step.desc;
        tooltip.querySelector('.onboard-tour-next').textContent = step.nextLabel || (index === ONBOARD_STEPS.length - 1 ? 'Hoàn tất' : 'Tiếp theo');
        tooltip.querySelector('.onboard-tour-skip').style.display = index === ONBOARD_STEPS.length - 1 ? 'none' : '';
        tooltip.querySelector('.onboard-tour-dots').innerHTML =
            ONBOARD_STEPS.map((_, i) => `<span class="onboard-tour-dot${i === index ? ' active' : ''}"></span>`).join('');

        if (!rect) {
            // Bước chào mừng / kết thúc: không có mục cụ thể để rọi đèn -> phủ tối toàn
            // màn hình, hộp thoại canh giữa.
            spotlight.classList.add('is-centered');
            tooltip.classList.add('is-welcome');
            tooltip.style.top = '50%';
            tooltip.style.left = '50%';
            tooltip.style.transform = 'translate(-50%, -50%)';
            tooltip.style.opacity = '1';
        } else {
            spotlight.classList.remove('is-centered');
            tooltip.classList.remove('is-welcome');
            tooltip.style.transform = 'none';
            const pad = 8;
            spotlight.style.top = (rect.top - pad) + 'px';
            spotlight.style.left = (rect.left - pad) + 'px';
            spotlight.style.width = (rect.width + pad * 2) + 'px';
            spotlight.style.height = (rect.height + pad * 2) + 'px';

            // Ẩn tạm hộp thoại rồi mới canh vị trí ở khung hình kế tiếp (tránh chớp
            // hình tại vị trí mặc định 0x0 ngay lần đo kích thước đầu tiên).
            tooltip.style.opacity = '0';
            requestAnimationFrame(() => {
                const pos = onboardComputeTooltipPos(rect, tooltip);
                tooltip.style.top = pos.top + 'px';
                tooltip.style.left = pos.left + 'px';
                tooltip.style.opacity = '1';
            });
        }
    }

    function startOnboardTour() {
        if (onboardTourActive) return;
        onboardTourActive = true;
        onboardStepIndex = 0;
        onboardBuildDom();
        showOnboardStep(0);
        onboardResizeHandler = () => { if (onboardTourActive) showOnboardStep(onboardStepIndex); };
        window.addEventListener('resize', onboardResizeHandler);
    }

    function endOnboardTour() {
        if (!onboardTourActive) return;
        onboardTourActive = false;
        closeAllHeaderTabDropdowns();
        closeAccountMenu();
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
        // Ghi nhớ VĨNH VIỄN vào tài khoản (user_metadata, giống display_name/avatar_url)
        // rằng học viên này đã xem tour — để các lần đăng nhập sau, kể cả trên máy/trình
        // duyệt khác, không tự động hiện lại nữa.
        sb.auth.updateUser({ data: { has_seen_onboarding_tour: true } })
            .then(({ error }) => { if (error) console.error('Lỗi khi lưu trạng thái đã xem hướng dẫn:', error.message); })
            .catch(err => console.error('Lỗi ngoại lệ khi lưu trạng thái đã xem hướng dẫn:', err.message));
    }

    // Gọi ngay sau khi đăng nhập/khôi phục phiên thành công (xem updateUIForUser bên
    // dưới) — chỉ chạy cho học viên thật sự (KHÔNG chạy cho giảng viên, và KHÔNG chạy
    // khi giảng viên đang "xem như học viên"), và chỉ khi tài khoản CHƯA có cờ
    // has_seen_onboarding_tour trong user_metadata.
    async function maybeStartOnboardTour(user) {
        if (!user || isTeacher || isImpersonating) return;
        if (onboardTourTriggeredForUserId === user.id) return; // đã kiểm tra/kích hoạt trong lần tải trang này rồi
        onboardTourTriggeredForUserId = user.id;

        // [SỬA LỖI] TRƯỚC ĐÂY: chỉ đọc user_metadata ngay trên đối tượng `user` được truyền vào
        // (lấy từ sb.auth.getSession(), tức là dữ liệu phiên đăng nhập được KHÔI PHỤC từ bộ nhớ
        // trình duyệt / access token cũ). Nếu access token này được cấp TRƯỚC lúc học viên bấm
        // "Bỏ qua"/"Hoàn tất" ở lần trước (và chưa kịp tự làm mới), nó vẫn còn mang cờ
        // has_seen_onboarding_tour CŨ (chưa có/false) -> tour cứ hiện lại mỗi lần vào web dù đã
        // xem/bỏ qua rồi. Gọi thẳng getUser() để hỏi trực tiếp Supabase Auth server lấy đúng
        // trạng thái mới nhất (không dùng dữ liệu đọc từ bộ nhớ đệm) trước khi quyết định.
        let freshUser = user;
        try {
            const { data, error } = await sb.auth.getUser();
            if (!error && data && data.user) freshUser = data.user;
        } catch (err) {
            console.error('Lỗi khi kiểm tra trạng thái đã xem hướng dẫn tham quan (tạm dùng dữ liệu phiên hiện có):', err.message);
        }
        if (freshUser.user_metadata && freshUser.user_metadata.has_seen_onboarding_tour) return;

        setTimeout(() => startOnboardTour(), 700); // đợi giao diện chính ổn định rồi mới hiện
    }
    // --- KẾT THÚC LOGIC HƯỚNG DẪN THAM QUAN LẦN ĐẦU ---

    // --- [MỚI] MODAL HỒ SƠ: hiển thị/đóng + nạp dữ liệu ---
    function openProfileModal() {
        closeAccountMenu();
        if (profileDisplayNameInput) profileDisplayNameInput.value = currentDisplayName || '';
        if (profileAccountEmailDisplay) profileAccountEmailDisplay.textContent = currentEmail || '';
        if (profileSaveStatus) { profileSaveStatus.textContent = ''; profileSaveStatus.className = 'profile-save-status'; }
        applyAccountIdentityToUI();
        renderProfileAchievements();
        if (profileModal) profileModal.style.display = 'flex';
    }
    function closeProfileModal() {
        if (profileModal) profileModal.style.display = 'none';
    }
    if (openProfileBtn) openProfileBtn.addEventListener('click', openProfileModal);
    if (profileModalClose) profileModalClose.addEventListener('click', closeProfileModal);
    if (profileModal) profileModal.addEventListener('click', (e) => { if (e.target === profileModal) closeProfileModal(); });

    // [MỚI] Tự động lưu tên hiển thị (không ảnh hưởng đến email tài khoản đăng nhập) — không
    // còn nút "Lưu thay đổi" thủ công: lưu ngay sau khi học viên ngừng gõ khoảng 700ms, và
    // lưu ngay lập tức nếu họ rời khỏi ô nhập (blur) trước khi hết thời gian chờ đó.
    let profileNameAutosaveTimer = null;

    async function saveProfileDisplayName(newName) {
        if (!currentUserId) return;
        if (!newName) {
            profileSaveStatus.textContent = 'Vui lòng nhập tên hiển thị.';
            profileSaveStatus.className = 'profile-save-status error';
            return;
        }
        if (newName.length > 40) {
            profileSaveStatus.textContent = 'Tên hiển thị tối đa 40 ký tự.';
            profileSaveStatus.className = 'profile-save-status error';
            return;
        }
        if (newName === currentDisplayName) return; // không có gì thay đổi thì thôi, khỏi gọi API
        profileSaveStatus.textContent = 'Đang lưu...';
        profileSaveStatus.className = 'profile-save-status';
        try {
            const { error } = await sb.auth.updateUser({ data: { display_name: newName } });
            if (error) throw error;

            currentDisplayName = newName;
            applyAccountIdentityToUI();

            // The public leaderboard reads diligence_scores.display_name, not auth metadata.
            // Update that mirror immediately so the new name appears without waiting for
            // the next full achievement recalculation or the 30-second dashboard refresh.
            let leaderboardSynced = isTeacher;
            try {
                const { data: updatedScoreRows, error: scoreSyncError } = await sb
                    .from('diligence_scores')
                    .update({ display_name: newName, updated_at: new Date().toISOString() })
                    .eq('user_id', currentUserId)
                    .select('user_id');
                if (scoreSyncError) throw scoreSyncError;
                leaderboardSynced = isTeacher || !!(updatedScoreRows && updatedScoreRows.length);
            } catch (scoreSyncError) {
                console.warn('Tên đã lưu nhưng chưa đồng bộ được tên trên bảng chăm chỉ:', scoreSyncError);
            }

            // A newly registered learner may not have a score row yet. Build it once,
            // then verify that the public name mirror now matches the profile.
            if (!leaderboardSynced && !isTeacher) {
                try {
                    await renderProfileAchievements();
                    const { data: scoreRow, error: verifyError } = await sb
                        .from('diligence_scores')
                        .select('display_name')
                        .eq('user_id', currentUserId)
                        .maybeSingle();
                    if (verifyError) throw verifyError;
                    leaderboardSynced = !!scoreRow && scoreRow.display_name === newName;
                } catch (syncFallbackError) {
                    console.warn('Không thể tạo/đồng bộ hồ sơ điểm chăm chỉ sau khi đổi tên:', syncFallbackError);
                }
            }

            // Refresh the profile leaderboard (and its Top 3 observer) plus the Home Top 10.
            const boardEl = document.getElementById('profile-leaderboard-list');
            if (boardEl) await renderDiligenceLeaderboard(boardEl);
            document.dispatchEvent(new CustomEvent('ldd:today-refresh'));

            if (leaderboardSynced) {
                profileSaveStatus.textContent = 'Đã lưu ✓';
                profileSaveStatus.className = 'profile-save-status success';
            } else {
                profileSaveStatus.textContent = 'Đã lưu tên; bảng chăm chỉ chưa đồng bộ được hồ sơ điểm.';
                profileSaveStatus.className = 'profile-save-status error';
            }
        } catch (err) {
            console.error('Lỗi khi lưu tên hiển thị:', err);
            profileSaveStatus.textContent = 'Lỗi khi lưu, vui lòng thử lại.';
            profileSaveStatus.className = 'profile-save-status error';
        }
    }

    if (profileDisplayNameInput) {
        profileDisplayNameInput.addEventListener('input', () => {
            profileSaveStatus.textContent = 'Đang gõ...';
            profileSaveStatus.className = 'profile-save-status';
            clearTimeout(profileNameAutosaveTimer);
            profileNameAutosaveTimer = setTimeout(() => {
                saveProfileDisplayName((profileDisplayNameInput.value || '').trim());
            }, 700);
        });
        profileDisplayNameInput.addEventListener('blur', () => {
            clearTimeout(profileNameAutosaveTimer);
            saveProfileDisplayName((profileDisplayNameInput.value || '').trim());
        });
    }

    // --- [MỚI] THÀNH TỰU: tổng hợp tiến độ học tập từ mọi khu vực của web + tính "điểm
    // chăm chỉ" tổng hợp để xếp hạng. Mốc "100%" cho Thời gian học (phần vốn không có giới
    // hạn trên tự nhiên) được đặt tạm ở TIME_TARGET_MINUTES bên dưới — có thể chỉnh số này
    // bất cứ lúc nào mà không ảnh hưởng chỗ khác. [SỬA] "Kho từ vựng" không còn tính theo %
    // (số từ đã lưu) nữa — xem vocabTestPoints (điểm bài kiểm tra từ vựng hàng tuần) thay thế.
    // [SỬA] Trước đây tính "phút/ngày" (chia trung bình theo số ngày có log) — nay đổi thành
    // TỔNG số phút học cộng dồn từ trước đến nay (không chia theo ngày nữa). 1200 phút = 20
    // giờ tổng cộng = 100%; chỉnh số này bất cứ lúc nào cho phù hợp.
    const DILIGENCE_TOTAL_TIME_TARGET_MINUTES = 1200;

    function escapeHtmlForAchievements(str) {
        const div = document.createElement('div');
        div.textContent = String(str == null ? '' : str);
        return div.innerHTML;
    }

    // [MỚI] Đổi tổng số phút học thành chuỗi dễ đọc, vd: "12 giờ 30 phút" / "45 phút"
    function formatStudyMinutesForAchievements(totalMinutes) {
        const h = Math.floor(totalMinutes / 60);
        const m = totalMinutes % 60;
        if (h > 0 && m > 0) return `${h} giờ ${m} phút`;
        if (h > 0) return `${h} giờ`;
        return `${m} phút`;
    }

    // [MỚI] Đổi số ngày thành chuỗi dễ đọc, vd: "1 năm 2 tháng 5 ngày" / "18 ngày"
    function formatEnrollmentDuration(totalDays) {
        if (totalDays <= 0) return 'Hôm nay';
        const years = Math.floor(totalDays / 365);
        const afterYears = totalDays % 365;
        const months = Math.floor(afterYears / 30);
        const days = afterYears % 30;
        const parts = [];
        if (years > 0) parts.push(`${years} năm`);
        if (months > 0) parts.push(`${months} tháng`);
        if (days > 0 || parts.length === 0) parts.push(`${days} ngày`);
        return parts.join(' ');
    }

    // --- [MỚI] THỜI GIAN ĐỒNG HÀNH: hiển thị học viên đã học trên web bao lâu, tính từ
    // 1 "ngày bắt đầu" cho tới nay. Ngày bắt đầu ưu tiên lấy từ bảng "student_start_dates"
    // nếu giảng viên đã set riêng cho học viên này; nếu chưa có thì tự động dùng ngày tạo
    // tài khoản (auth.users.created_at). Bảng "student_start_dates" cần được tạo trên
    // Supabase trước (xem file "student_start_dates_setup.sql" đi kèm).
    // Giảng viên CHỈ chỉnh được ngày này khi đang "xem như học viên" (isImpersonating) —
    // vì lúc đó phiên đăng nhập trình duyệt đã CHUYỂN HẲN sang tài khoản học viên (xem phần
    // "XEM NHƯ HỌC VIÊN" phía dưới), nên ghi vào đúng dòng của chính học viên đó là hợp lệ
    // theo RLS (mỗi người chỉ ghi được dòng của mình).
    async function renderStudentEnrollmentInfo() {
        const sectionEl = document.getElementById('profile-enrollment-section');
        const contentEl = document.getElementById('profile-enrollment-content');
        if (!contentEl || !currentUserId) return;

        // Giảng viên xem HỒ SƠ CỦA CHÍNH MÌNH (không phải đang "xem như học viên") thì ẩn hẳn,
        // vì khái niệm "ngày bắt đầu học" không áp dụng cho tài khoản giảng viên.
        if (isTeacher && !isImpersonating) {
            if (sectionEl) sectionEl.style.display = 'none';
            return;
        }
        if (sectionEl) sectionEl.style.display = '';
        contentEl.innerHTML = '<p class="profile-ach-loading">Đang tải...</p>';

        try {
            const { data: overrideRow, error: eOverride } = await sb
                .from('student_start_dates')
                .select('start_date')
                .eq('user_id', currentUserId)
                .maybeSingle();
            if (eOverride) throw eOverride;

            let startDate = null;
            let isOverride = false;
            if (overrideRow && overrideRow.start_date) {
                startDate = new Date(overrideRow.start_date + 'T00:00:00');
                isOverride = true;
            } else if (currentAccountCreatedAt) {
                startDate = new Date(currentAccountCreatedAt);
            }

            let mainText = 'Chưa xác định được ngày bắt đầu học.';
            let subText = 'Giảng viên có thể đặt ngày bắt đầu riêng cho học viên này ở bên dưới.';
            if (startDate) {
                const now = new Date();
                const diffDays = Math.max(0, Math.floor((now - startDate) / (1000 * 60 * 60 * 24)));
                mainText = `Đã đồng hành cùng web: ${formatEnrollmentDuration(diffDays)}`;
                const startDateStr = startDate.toLocaleDateString('vi-VN');
                subText = isOverride
                    ? `Bắt đầu từ ${startDateStr} (do giảng viên đặt)`
                    : `Bắt đầu từ ${startDateStr} (tính theo ngày tạo tài khoản)`;
            }

            const dateInputValue = startDate ? startDate.toISOString().slice(0, 10) : '';
            const editableRowHtml = isImpersonating ? `
                <div class="enrollment-edit-row">
                    <input type="date" id="enrollment-start-date-input" value="${dateInputValue}">
                    <button type="button" id="enrollment-save-btn" class="enrollment-save-btn">Lưu ngày bắt đầu</button>
                </div>
            ` : '';

            contentEl.innerHTML = `
                <div class="enrollment-card">
                    <div class="enrollment-icon">⏳</div>
                    <div class="enrollment-info">
                        <div class="enrollment-main">${escapeHtmlForAchievements(mainText)}</div>
                        <div class="enrollment-sub">${escapeHtmlForAchievements(subText)}</div>
                        ${editableRowHtml}
                    </div>
                </div>
            `;

            if (isImpersonating) {
                const saveBtn = document.getElementById('enrollment-save-btn');
                const dateInput = document.getElementById('enrollment-start-date-input');
                if (saveBtn && dateInput) {
                    saveBtn.addEventListener('click', async () => {
                        const newDate = dateInput.value;
                        if (!newDate) { alert('Vui lòng chọn ngày.'); return; }
                        saveBtn.disabled = true;
                        saveBtn.textContent = 'Đang lưu...';
                        try {
                            const { error } = await sb.from('student_start_dates').upsert({
                                user_id: currentUserId,
                                start_date: newDate,
                                updated_at: new Date().toISOString()
                            }, { onConflict: 'user_id' });
                            if (error) throw error;
                            await renderStudentEnrollmentInfo();
                        } catch (err) {
                            console.error('Lỗi khi lưu ngày bắt đầu học:', err.message);
                            alert('Không thể lưu ngày bắt đầu (kiểm tra bảng "student_start_dates" đã được tạo trên Supabase chưa). ' + err.message);
                            saveBtn.disabled = false;
                            saveBtn.textContent = 'Lưu ngày bắt đầu';
                        }
                    });
                }
            }
        } catch (e) {
            console.error('Lỗi khi tải thời gian đồng hành:', e.message);
            contentEl.innerHTML = '<p class="profile-ach-error">Không thể tải thông tin thời gian học (kiểm tra bảng "student_start_dates" đã được tạo trên Supabase chưa).</p>';
        }
    }

    async function renderProfileAchievements() {
        const listEl = document.getElementById('profile-achievements-list');
        const boardEl = document.getElementById('profile-leaderboard-list');
        const achievementsSectionEl = document.getElementById('profile-achievements-section');
        const leaderboardSectionEl = document.getElementById('profile-leaderboard-section');
        if (!listEl || !currentUserId) return;
        renderStudentEnrollmentInfo(); // [MỚI] "Thời gian đồng hành" - chạy song song, tự ẩn/hiện tùy vai trò bên trong hàm

        // [MỚI] Giảng viên không cần "Thành tựu" (phần này chỉ dành cho học viên) nhưng VẪN
        // được xem "Bảng xếp hạng" — để có thể loại/khôi phục học viên khỏi bảng xếp hạng
        // (xem renderDiligenceLeaderboard bên dưới, phần nút 🚫/↩️ chỉ hiện khi isTeacher).
        if (isTeacher) {
            if (achievementsSectionEl) achievementsSectionEl.style.display = 'none';
            if (leaderboardSectionEl) leaderboardSectionEl.style.display = '';
            // Dọn luôn điểm cũ (nếu trót có từ trước, vd: tài khoản giảng viên từng học thử)
            // để chắc chắn không còn xuất hiện ở bảng xếp hạng của học viên khác.
            sb.from('diligence_scores').update({ excluded: true }).eq('user_id', currentUserId)
                .then(({ error }) => { if (error) console.error('Lỗi khi ẩn tài khoản giảng viên khỏi bảng xếp hạng:', error.message); });
            if (boardEl) {
                boardEl.innerHTML = '<p class="profile-ach-loading">Đang tải...</p>';
                await renderDiligenceLeaderboard(boardEl);
            }
            return;
        }
        if (achievementsSectionEl) achievementsSectionEl.style.display = '';
        if (leaderboardSectionEl) leaderboardSectionEl.style.display = '';

        listEl.innerHTML = '<p class="profile-ach-loading">Đang tải...</p>';
        if (boardEl) boardEl.innerHTML = '<p class="profile-ach-loading">Đang tải...</p>';

        try {
            // ----- 1) Phiên âm: số ký tự IPA đã tick hoàn thành / tổng số -----
            const totalSymbols = symbols.length;
            const { data: completions, error: e1 } = await sb
                .from('ipa_completions')
                .select('symbol')
                .eq('user_id', currentUserId)
                .eq('completed', true);
            if (e1) throw e1;
            const completedCount = completions.length;
            const phoneticsPct = totalSymbols ? Math.round((completedCount / totalSymbols) * 100) : 0;

            // ----- 2) Tin ngắn: tính là "đã xem" khi hoàn thành phần dịch -----
            const { count: newsCompletedCountRaw, error: e2a } = await sb
                .from('news_completions')
                .select('article_id', { count: 'exact', head: true })
                .eq('user_id', currentUserId);
            if (e2a) throw e2a;
            const newsCompletedCount = newsCompletedCountRaw || 0;
            const { count: totalNewsArticlesRaw, error: e2b } = await sb
                .from('news_articles')
                .select('id', { count: 'exact', head: true });
            if (e2b) throw e2b;
            const totalNewsArticles = totalNewsArticlesRaw || 0;
            const newsPct = totalNewsArticles ? Math.round((newsCompletedCount / totalNewsArticles) * 100) : 0;

            // ----- 3) Chủ đề từ vựng (mục "Cho bé"): đã hoàn thành / 20 chủ đề -----
            let totalTopics = 20;
            let completedTopics = 0;
            let topicRedoCount = 0; // [MỚI] số lần hoàn thành LẠI (sau khi bị mất hoàn thành), dùng để cộng điểm thưởng bên dưới
            if (window.kidTopicsAPI) {
                await window.kidTopicsAPI.ensureProgressMapLoaded();
                const topics = window.kidTopicsAPI.getTopics() || [];
                if (topics.length) totalTopics = topics.length;
                completedTopics = topics.filter(t => window.kidTopicsAPI.isTopicCompleted(t)).length;
                topicRedoCount = window.kidTopicsAPI.getTotalRedoCount ? window.kidTopicsAPI.getTotalRedoCount() : 0;
            }
            const topicsPct = totalTopics ? Math.round((completedTopics / totalTopics) * 100) : 0;
            // [MỚI] Điểm thưởng "làm lại": mỗi lần học viên hoàn thành lại 1 chủ đề đã từng bị
            // mất trạng thái hoàn thành thì được cộng thêm số điểm này (đọc qua kidTopicsAPI vì
            // hằng số KID_TOPIC_REDO_BONUS_POINTS nằm trong 1 IIFE riêng, hàm này ở phạm vi
            // global không đọc thẳng được). Đây là điểm CỘNG THÊM, không nằm trong các yếu tố
            // chia đều bên dưới, để không làm loãng tỷ trọng của các yếu tố khác.
            const kidRedoBonusPerTime = (window.kidTopicsAPI && window.kidTopicsAPI.REDO_BONUS_POINTS) || 0;
            const topicRedoBonusPoints = topicRedoCount * kidRedoBonusPerTime;

            // ----- 3c) [MỚI] Từ vựng THCS/THPT: Unit đã hoàn thành / tổng số Unit (mọi khối lớp
            // 6-12) — tương tự mục "Cho bé" ở trên, kèm điểm thưởng "làm lại" riêng.
            let totalThcsUnits = 0;
            let completedThcsUnits = 0;
            let thcsRedoCount = 0;
            if (window.thcsUnitsAPI) {
                await window.thcsUnitsAPI.ensureProgressLoaded();
                const thcsUnits = window.thcsUnitsAPI.getAllUnits() || [];
                totalThcsUnits = thcsUnits.length;
                completedThcsUnits = thcsUnits.filter(u => window.thcsUnitsAPI.isUnitCompleted(u.gradeNum, u.unit)).length;
                thcsRedoCount = window.thcsUnitsAPI.getTotalRedoCount ? window.thcsUnitsAPI.getTotalRedoCount() : 0;
            }
            const thcsPct = totalThcsUnits ? Math.round((completedThcsUnits / totalThcsUnits) * 100) : 0;
            const thcsRedoBonusPerTime = (window.thcsUnitsAPI && window.thcsUnitsAPI.REDO_BONUS_POINTS) || 0;
            const thcsRedoBonusPoints = thcsRedoCount * thcsRedoBonusPerTime;

            // [MỚI] Tổng điểm thưởng "làm lại" từ cả 2 nguồn (Cho bé + THCS/THPT), dùng chung
            // khi cộng vào diligenceScore và khi hiện thẻ Thành tựu bên dưới.
            const totalRedoCount = topicRedoCount + thcsRedoCount;
            const totalRedoBonusPoints = topicRedoBonusPoints + thcsRedoBonusPoints;

            // ----- 3b) [MỚI] Ngữ pháp: 1 folder được tính "đã hoàn thành" khi học viên đã bấm
            // PHÁT video bài học VÀ đã bấm nút "Làm bài kiểm tra" của folder đó -----
            const { count: totalGrammarFoldersRaw, error: eGa } = await sb
                .from('grammar_folders')
                .select('id', { count: 'exact', head: true });
            if (eGa) throw eGa;
            const totalGrammarFolders = totalGrammarFoldersRaw || 0;
            const { data: grammarProgressRows, error: eGb } = await sb
                .from('grammar_completions')
                .select('folder_id, quiz_opened, quiz_engaged')
                .eq('user_id', currentUserId);
            if (eGb) throw eGb;
            const completedGrammarFolders = (grammarProgressRows || []).filter(r => r.quiz_opened && r.quiz_engaged).length;
            const grammarPct = totalGrammarFolders ? Math.round((completedGrammarFolders / totalGrammarFolders) * 100) : 0;

            // ----- 4) [SỬA] KHÔNG còn tính % theo số từ đã lưu trong "Kho từ vựng của tôi" nữa
            // (đã bỏ vocabPct khỏi công thức điểm chăm chỉ). Thay bằng ĐIỂM CỘNG DỒN dựa trên
            // kết quả BÀI KIỂM TRA TỪ VỰNG HÀNG TUẦN:
            //   +2 điểm / mỗi từ đã "đã học" (hoàn thành đúng liên tiếp 3 lần)
            //   +1 điểm / mỗi LƯỢT trả lời ĐÚNG trong bất kỳ bài kiểm tra hàng tuần nào (cộng
            //     dồn theo từng lượt, không chỉ tính lượt cuối cùng khi từ đạt "đã học")
            //   -0.5 điểm / mỗi lượt trả lời SAI khi bấm vào 1 từ ĐÃ HỌC để ôn lại nghĩa (trong
            //     "Kho từ vựng của tôi") — xem openVocabWordReviewCheck() bên dưới.
            // Điểm này được CỘNG THẲNG vào điểm chăm chỉ (giống điểm thưởng "làm lại"), không
            // phải % nên không nằm trong công thức chia đều 7 yếu tố còn lại.
            // Điểm này được CỘNG THẲNG vào điểm chăm chỉ (giống điểm thưởng "làm lại"), không
            // phải % nên không nằm trong công thức chia đều 7 yếu tố còn lại.
            // [MỚI] Bọc riêng try/catch: nếu 1 trong các bảng liên quan (đặc biệt bảng mới
            // "vocab_review_checks") CHƯA được tạo trên Supabase, chỉ phần điểm này về 0 —
            // không làm hỏng toàn bộ trang Thành tựu.
            let learnedWordCount = 0, correctAnswerCount = 0, reviewWrongCount = 0, pronBonusPoints = 0;
            try {
                const { count: learnedWordCountRaw, error: eVw1 } = await sb
                    .from('vocab_word_progress')
                    .select('vocab_id', { count: 'exact', head: true })
                    .eq('user_id', currentUserId)
                    .eq('learned', true);
                if (eVw1) throw eVw1;
                learnedWordCount = learnedWordCountRaw || 0;

                const { count: correctAnswerCountRaw, error: eVw2 } = await sb
                    .from('vocab_weekly_test_items')
                    .select('id', { count: 'exact', head: true })
                    .eq('user_id', currentUserId)
                    .eq('is_correct', true);
                if (eVw2) throw eVw2;
                correctAnswerCount = correctAnswerCountRaw || 0;

                const { count: reviewWrongCountRaw, error: eVw3 } = await sb
                    .from('vocab_review_checks')
                    .select('id', { count: 'exact', head: true })
                    .eq('user_id', currentUserId)
                    .eq('is_correct', false);
                if (eVw3) throw eVw3;
                reviewWrongCount = reviewWrongCountRaw || 0;

                // [MỚI - Cloudflare Workers AI] Điểm chăm chỉ thưởng từ LẦN ĐỌC ĐẦU TIÊN của
                // mỗi từ (chốt 1 lần duy nhất/từ — xem pronBonusForScore() ở khối code chấm
                // phát âm): <50% -> +0, 50-<75% -> +1, 75-100% -> +2.
                const { data: pronBonusRows, error: eVw4 } = await sb
                    .from('vocab_word_progress')
                    .select('pron_bonus_points')
                    .eq('user_id', currentUserId);
                if (eVw4) throw eVw4;
                pronBonusPoints = (pronBonusRows || []).reduce((sum, r) => sum + (r.pron_bonus_points || 0), 0);
            } catch (errVw) {
                console.error('Lỗi khi tính điểm bài kiểm tra từ vựng (có thể do bảng "vocab_review_checks" chưa được tạo, hoặc cột "pron_bonus_points" chưa được tạo — xem SQL bàn giao):', errVw.message);
            }

            const vocabTestPoints = (learnedWordCount * 2) + (correctAnswerCount * 1) - (reviewWrongCount * 0.5) + pronBonusPoints;

            // ----- [MỚI] 4b) Điểm từ mục "🎧 Podcast" (Từ vựng > Podcast — học từ vựng bằng
            // dictation): mỗi Ô TRỐNG điền ĐÚNG trong bảng "podcast_fill_progress" được cộng
            // +1đ nếu ở Giai đoạn 1 (có box gợi ý), +2đ nếu ở Giai đoạn 2 (tự điền, ẩn box) —
            // đúng yêu cầu ban đầu. Cộng THẲNG vào điểm chăm chỉ, giống vocabTestPoints ở trên,
            // không nằm trong công thức chia đều 7 yếu tố. Bọc try/catch riêng: nếu bảng
            // "podcast_fill_progress" CHƯA được tạo trên Supabase thì phần điểm này về 0,
            // không làm hỏng toàn bộ trang Thành tựu.
            let podcastStage1Count = 0, podcastStage2Count = 0;
            try {
                const { data: podcastProgressRows, error: eVp } = await sb
                    .from('podcast_fill_progress')
                    .select('stage')
                    .eq('user_id', currentUserId);
                if (eVp) throw eVp;
                (podcastProgressRows || []).forEach(r => {
                    if (r.stage === 1) podcastStage1Count++;
                    else if (r.stage === 2) podcastStage2Count++;
                });
            } catch (errVp) {
                console.error('Lỗi khi tính điểm podcast dictation (có thể do bảng "podcast_fill_progress" chưa được tạo — xem file SQL "podcast_content_setup.sql"):', errVp.message);
            }
            const podcastPoints = (podcastStage1Count * 1) + (podcastStage2Count * 2);

            // ----- [MỚI] 4c) Điểm từ mục "🔗 Liên từ" (Từ vựng > Liên từ > Luyện tập): +1 điểm
            // chăm chỉ / mỗi câu trả lời ĐÚNG trong bất kỳ lượt luyện tập nào đã hoàn thành (cộng
            // dồn "correct_count" trên toàn bộ các dòng "conj_practice_sessions" của học viên).
            // Cộng THẲNG vào điểm chăm chỉ, giống vocabTestPoints/podcastPoints ở trên, không nằm
            // trong công thức chia đều 7 yếu tố. Bọc try/catch riêng: nếu bảng
            // "conj_practice_sessions" CHƯA được tạo trên Supabase thì phần điểm này về 0, không
            // làm hỏng toàn bộ trang Thành tựu.
            let conjPracticePoints = 0;
            try {
                const { data: conjSessionRows, error: eCj } = await sb
                    .from('conj_practice_sessions')
                    .select('correct_count')
                    .eq('user_id', currentUserId);
                if (eCj) throw eCj;
                conjPracticePoints = (conjSessionRows || []).reduce((sum, r) => sum + (r.correct_count || 0), 0);
            } catch (errCj) {
                console.error('Lỗi khi tính điểm luyện tập liên từ (có thể do bảng "conj_practice_sessions" chưa được tạo — xem file SQL "conj_practice_setup.sql"):', errCj.message);
            }

            // ----- Điểm Đua xe từ vựng: thưởng/phạt được lưu riêng để không bị mất khi
            // Thành tựu tính lại diligence_score. Nếu chưa chạy vocab_race_setup.sql thì mặc định 0.
            let raceGamePoints = 0;
            try {
                const { data: racePointRow, error: eRacePoint } = await sb
                    .from('vocab_race_points')
                    .select('points')
                    .eq('user_id', currentUserId)
                    .maybeSingle();
                if (eRacePoint) throw eRacePoint;
                raceGamePoints = Number((racePointRow && racePointRow.points) || 0);
            } catch (errRacePoint) {
                console.warn('Chưa đọc được điểm Đua xe từ vựng (có thể chưa chạy vocab_race_setup.sql):', errRacePoint.message);
            }

            // ----- 5) Điểm trung bình bài kiểm tra: CHỈ tính những bài đang giao (hiện) cho
            // học viên này (status = published + có tên trong student_emails), và chỉ tính
            // những bài đã nộp (status = submitted) trong số đó -----
            let avgTestScorePct = null;
            let testsTakenCount = 0;
            const { data: visibleTests, error: e5a } = await sb
                .from('custom_tests')
                .select('id')
                .eq('status', 'published')
                .contains('student_emails', [currentEmail]);
            if (e5a) throw e5a;
            if (visibleTests && visibleTests.length) {
                const testIds = visibleTests.map(t => t.id);
                const { data: subs, error: e5b } = await sb
                    .from('custom_test_submissions')
                    .select('score_correct, score_total')
                    .eq('student_email', currentEmail)
                    .eq('status', 'submitted')
                    .in('test_id', testIds);
                if (e5b) throw e5b;
                const scored = (subs || []).filter(s => s.score_total > 0);
                if (scored.length) {
                    const sumPct = scored.reduce((sum, s) => sum + (s.score_correct / s.score_total) * 100, 0);
                    avgTestScorePct = Math.round(sumPct / scored.length);
                    testsTakenCount = scored.length;
                }
            }

            // ----- 6) [SỬA] TỔNG thời gian học trên web tự học (không chia theo ngày nữa,
            // chỉ cộng dồn toàn bộ các dòng "seconds" của học viên này từ trước đến nay) -----
            const { data: timeRows, error: e6 } = await sb
                .from('study_time_log')
                .select('seconds')
                .eq('user_id', currentUserId);
            if (e6) throw e6;
            let totalStudySeconds = 0;
            if (timeRows && timeRows.length) {
                totalStudySeconds = timeRows.reduce((sum, r) => sum + (r.seconds || 0), 0);
            }
            const totalStudyMinutes = Math.round(totalStudySeconds / 60);
            const timePct = Math.min(100, Math.round((totalStudyMinutes / DILIGENCE_TOTAL_TIME_TARGET_MINUTES) * 100));

            // ----- [SỬA] Điểm chăm chỉ tổng hợp: chia ĐỀU cho 7 yếu tố % (mỗi yếu tố ~14.3%) —
            // Phiên âm, Tin ngắn, Chủ đề từ vựng (Cho bé), Từ vựng THCS/THPT, Ngữ pháp, Điểm TB
            // bài kiểm tra, Thời gian học. [SỬA] "Kho từ vựng" (vocabPct) KHÔNG còn nằm trong
            // công thức % này nữa — thay vào đó, kết quả BÀI KIỂM TRA TỪ VỰNG HÀNG TUẦN được
            // cộng THẲNG vào điểm chăm chỉ dưới dạng điểm số (vocabTestPoints, xem tính ở trên),
            // y hệt cách "điểm thưởng làm lại" (totalRedoBonusPoints) đang được cộng.
            // Nếu học viên CHƯA nộp bài kiểm tra nào (avgTestScorePct == null) thì phần này tính
            // là 0% — vẫn giữ nguyên yếu tố trong công thức (chia cho 7) thay vì loại hẳn ra, để
            // không làm lệch tỷ trọng của các yếu tố còn lại. -----
            const testPctForScore = avgTestScorePct != null ? avgTestScorePct : 0;
            const diligenceScore = Math.round(
                (phoneticsPct + newsPct + topicsPct + thcsPct + grammarPct + testPctForScore + timePct) / 7
                + totalRedoBonusPoints + vocabTestPoints + podcastPoints + conjPracticePoints + raceGamePoints
            ); // [MỚI] cộng thêm điểm thưởng "làm lại" + điểm bài kiểm tra từ vựng hàng tuần + điểm podcast dictation + điểm luyện tập liên từ

            // ----- [SỬA] KHÔNG RESET ĐIỂM CHUYÊN CẦN THEO THÁNG NỮA -----
            // Trước đây mỗi khi sang tháng mới, hệ thống tự "chốt mốc" (baseline_score) rồi chỉ
            // hiển thị phần điểm TĂNG THÊM kể từ mốc đó, khiến điểm hiển thị trên bảng xếp hạng
            // bị đưa gần về 0 mỗi khi mốc được chốt lại ("set ngày" mới). Giờ điểm chuyên cần =
            // đúng điểm chăm chỉ tính được từ thành tựu đã ghi nhận (diligenceScore ở trên),
            // không trừ đi mốc nào cả, nên khi sang tháng mới học viên KHÔNG bị mất điểm đã tích
            // lũy. (Không cần cột baseline_score/reset_month nữa, nhưng vẫn để nguyên trong bảng
            // Supabase nếu đã tạo từ trước — không dùng tới thì không ảnh hưởng gì.)
            const monthlyDiligenceScore = diligenceScore;

            // ----- Vẽ danh sách Thành tựu -----
            const badges = [];
            if (totalSymbols > 0 && completedCount === totalSymbols) {
                badges.push({
                    icon: '🏆',
                    title: 'Hoàn thành bảng phiên âm',
                    desc: 'Đã tick hoàn thành toàn bộ ký tự IPA',
                    progress: 100,
                    special: true
                });
            }
            badges.push({
                icon: '🔤',
                title: 'Bảng phiên âm',
                desc: `${completedCount}/${totalSymbols} âm đã hoàn thành`,
                progress: phoneticsPct
            });
            badges.push({
                icon: '📰',
                title: 'Tin ngắn đã xem',
                desc: `${newsCompletedCount} tin ngắn đã hoàn thành phần dịch`,
                progress: newsPct
            });
            badges.push({
                icon: '📚',
                title: 'Chủ đề từ vựng',
                desc: `${completedTopics}/${totalTopics} chủ đề đã hoàn thành`,
                progress: topicsPct
            });
            badges.push({
                icon: '🏫',
                title: 'Từ vựng THCS/THPT',
                desc: `${completedThcsUnits}/${totalThcsUnits} Unit đã hoàn thành`,
                progress: thcsPct
            });
            // [MỚI] Chỉ hiện thẻ thưởng "làm lại" khi học viên đã từng được thưởng (từ cả 2
            // nguồn: chủ đề "Cho bé" và Unit THCS/THPT), tránh làm rối danh sách Thành tựu với
            // những học viên chưa từng bị mất hoàn thành mục nào.
            if (totalRedoCount > 0) {
                badges.push({
                    icon: '🔥',
                    title: 'Điểm thưởng làm lại',
                    desc: `Đã hoàn thành lại ${totalRedoCount} lượt mục bị mất hoàn thành (+${totalRedoBonusPoints} điểm)`,
                    progress: 100,
                    special: true
                });
            }
            badges.push({
                icon: '📖',
                title: 'Ngữ pháp đã hoàn thành',
                desc: `${completedGrammarFolders}/${totalGrammarFolders} bài đã làm bài kiểm tra`,
                progress: grammarPct
            });
            badges.push({
                icon: '📒',
                title: 'Điểm bài kiểm tra từ vựng',
                desc: `${learnedWordCount} từ đã học (+${learnedWordCount * 2}đ) · ${correctAnswerCount} lượt trả lời đúng (+${correctAnswerCount}đ)${reviewWrongCount ? ` · ${reviewWrongCount} lượt ôn sai (-${(reviewWrongCount * 0.5).toFixed(1)}đ)` : ''} → +${vocabTestPoints.toFixed(1)} điểm`,
                progress: 100,
                special: true
            });
            // [MỚI] Chỉ hiện thẻ này khi học viên đã từng điền đúng ít nhất 1 ô trống trong
            // mục Podcast, tránh làm rối danh sách Thành tựu với học viên chưa dùng mục này.
            if (podcastStage1Count > 0 || podcastStage2Count > 0) {
                badges.push({
                    icon: '🎧',
                    title: 'Podcast — Dictation',
                    desc: `${podcastStage1Count} ô trống đúng ở Giai đoạn 1 (+${podcastStage1Count}đ) · ${podcastStage2Count} ô trống đúng ở Giai đoạn 2 (+${podcastStage2Count * 2}đ) → +${podcastPoints} điểm`,
                    progress: 100,
                    special: true
                });
            }
            badges.push({
                icon: '🎯',
                title: 'Điểm trung bình bài kiểm tra',
                desc: avgTestScorePct != null
                    ? `${avgTestScorePct}% (trung bình ${testsTakenCount} bài đã nộp)`
                    : 'Chưa nộp bài kiểm tra nào',
                progress: avgTestScorePct != null ? avgTestScorePct : 0,
                special: true
            });
            badges.push({
                icon: '⏱️',
                title: 'Tổng thời gian học',
                desc: `${formatStudyMinutesForAchievements(totalStudyMinutes)} trên web tự học (tính từ trước đến nay)`,
                progress: timePct
            });

            listEl.innerHTML = badges.map(b => `
                <div class="ach-badge${b.special ? ' ach-badge-special' : ''}">
                    <div class="ach-badge-icon">${b.icon}</div>
                    <div class="ach-badge-info">
                        <div class="ach-badge-title">${b.title}</div>
                        <div class="ach-badge-desc">${b.desc}</div>
                        <div class="ach-progress-track"><div class="ach-progress-fill" style="width:${b.progress}%"></div></div>
                    </div>
                </div>
            `).join('');

            // ----- Ghi điểm chăm chỉ của CHÍNH học viên này lên bảng dùng chung, để mọi
            // người có thể xếp hạng lẫn nhau (mỗi người chỉ được ghi đúng dòng của mình —
            // xem chính sách RLS trong "profile_achievements_setup.sql"). Giảng viên không
            // bao giờ chạy tới đoạn này vì đã return sớm ở đầu hàm (xem phía trên). -----
            try {
                const { error: eScore } = await sb.from('diligence_scores').upsert({
                    user_id: currentUserId,
                    display_name: currentDisplayName || (currentEmail ? currentEmail.split('@')[0] : 'Học viên'),
                    avatar_url: currentAvatarUrl || null,
                    phonetics_pct: phoneticsPct,
                    news_pct: newsPct,
                    topics_pct: topicsPct,
                    thcs_pct: thcsPct, // [MỚI] % Unit THCS/THPT đã hoàn thành — xem cột mới trong diligence_scores_redo_bonus_setup.sql
                    grammar_pct: grammarPct,
                    // [SỬA] Cột "vocab_pct" giờ lưu ĐIỂM (không còn là %) từ bài kiểm tra từ
                    // vựng hàng tuần — giữ tên cột cũ để khỏi phải đổi schema, không ảnh hưởng
                    // gì vì cột này chưa được đọc/hiển thị ở đâu khác ngoài đây.
                    vocab_pct: Math.round(vocabTestPoints),
                    test_pct: testPctForScore,
                    time_pct: timePct,
                    redo_bonus_points: totalRedoBonusPoints, // [MỚI] tổng điểm thưởng "làm lại" (Cho bé + THCS/THPT) — xem cột mới trong diligence_scores_redo_bonus_setup.sql
                    podcast_points: Math.round(podcastPoints), // [MỚI] điểm từ mục Podcast dictation — cần cột mới, xem "podcast_content_setup.sql"
                    diligence_score: monthlyDiligenceScore,
                    updated_at: new Date().toISOString()
                }, { onConflict: 'user_id' });
                if (eScore) console.error('Lỗi khi cập nhật điểm chăm chỉ:', eScore.message);
                else document.dispatchEvent(new CustomEvent('ldd:leaderboard-score-row-saved'));
            } catch (errScore) {
                console.error('Lỗi ngoại lệ khi cập nhật điểm chăm chỉ:', errScore.message);
            }

            // ----- Tải & vẽ bảng xếp hạng học viên chăm chỉ -----
            if (boardEl) await renderDiligenceLeaderboard(boardEl);

        } catch (e) {
            console.error('Lỗi khi tải thành tựu:', e);
            listEl.innerHTML = '<p class="profile-ach-error">Không thể tải thành tựu lúc này.</p>';
            if (boardEl) boardEl.innerHTML = '<p class="profile-ach-error">Không thể tải bảng xếp hạng lúc này.</p>';
        }
    }

    // --- [MỚI] BẢNG XẾP HẠNG HỌC VIÊN CHĂM CHỈ: đọc top 10 điểm cao nhất từ bảng dùng
    // chung "diligence_scores" (bảng này ai đăng nhập cũng đọc được toàn bộ, nhưng chỉ
    // ghi/sửa được đúng dòng của chính mình — xem RLS trong file SQL đi kèm) -----
    //
    // [MỚI] GIẢNG VIÊN CÓ QUYỀN LOẠI HỌC VIÊN KHỎI BẢNG XẾP HẠNG: mỗi dòng học viên trong
    // "diligence_scores" có thêm cột "excluded" (boolean, mặc định false — xem file SQL đi
    // kèm "diligence_scores_exclude_setup.sql"). Học viên bị loại (excluded = true) sẽ:
    //   - KHÔNG hiển thị trên bảng xếp hạng (bị lọc ngay từ câu truy vấn bên dưới)
    //   - Điểm chăm chỉ của họ vẫn được tính ở phần "Thành tựu" của chính họ như bình thường,
    //     nhưng KHÔNG còn được cập nhật/hiển thị trên bảng xếp hạng dùng chung nữa, tức là
    //     không được "ghi nhận" vào cuộc đua xếp hạng cho tới khi giảng viên khôi phục lại.
    // Thao tác loại/khôi phục chỉ dành cho tài khoản giáo viên; Supabase RLS cũng xác thực
    // email giáo viên từ JWT trước khi chấp nhận cập nhật.
    async function renderDiligenceLeaderboard(boardEl) {
        try {
            const { data: rows, error } = await sb
                .from('diligence_scores')
                .select('user_id, display_name, avatar_url, diligence_score, excluded')
                .eq('excluded', false)
                .order('diligence_score', { ascending: false })
                .limit(10);
            if (error) throw error;

            // Giảng viên mới cần thấy thêm danh sách học viên đã bị loại (để khôi phục nếu lỡ
            // loại nhầm) — học viên bình thường không cần và cũng không nên thấy danh sách này.
            let excludedRows = [];
            if (isTeacher) {
                const { data: exRows, error: exErr } = await sb
                    .from('diligence_scores')
                    .select('user_id, display_name, avatar_url, diligence_score')
                    .eq('excluded', true)
                    .order('display_name', { ascending: true });
                if (exErr) console.error('Lỗi khi tải danh sách học viên đã bị loại:', exErr.message);
                excludedRows = exRows || [];
            }

            const medals = ['🥇', '🥈', '🥉'];
            let mainHtml;
            if (!rows || !rows.length) {
                mainHtml = '<p class="profile-ach-loading">Chưa có dữ liệu xếp hạng.</p>';
            } else {
                mainHtml = rows.map((r, i) => {
                    const isMe = r.user_id === currentUserId;
                    const name = r.display_name || 'Học viên';
                    const initial = name.trim() ? name.trim()[0].toUpperCase() : '?';
                    const avatarSource = String(r.avatar_url || '').trim() || 'assets/shop/avatars/avatar-study.svg';
                    const avatarHtml = `<img src="${escapeHtmlForAchievements(avatarSource)}" class="leaderboard-avatar-img" alt=""><span class="leaderboard-avatar-fallback" hidden>${initial}</span>`;
                    const excludeBtnHtml = isTeacher
                        ? `<button type="button" class="leaderboard-exclude-btn" data-user-id="${r.user_id}" data-name="${escapeHtmlForAchievements(name)}" title="Loại học viên này khỏi bảng xếp hạng">🚫</button>`
                        : '';
                    return `
                        <div class="leaderboard-row${isMe ? ' is-me' : ''}" data-user-id="${r.user_id}">
                            <div class="leaderboard-rank">${medals[i] || (i + 1)}</div>
                            <div class="leaderboard-avatar">${avatarHtml}</div>
                            <div class="leaderboard-name">${escapeHtmlForAchievements(name)}${isMe ? ' <span class="leaderboard-me-tag">(Bạn)</span>' : ''}</div>
                            <div class="leaderboard-score">${Math.round(r.diligence_score || 0)} điểm</div>
                            ${excludeBtnHtml}
                        </div>
                    `;
                }).join('');
            }

            let excludedSectionHtml = '';
            if (isTeacher) {
                const excludedListHtml = excludedRows.length
                    ? excludedRows.map(r => {
                        const name = r.display_name || 'Học viên';
                        return `
                            <div class="leaderboard-row leaderboard-row-excluded">
                                <div class="leaderboard-name">${escapeHtmlForAchievements(name)}</div>
                                <button type="button" class="leaderboard-restore-btn" data-user-id="${r.user_id}" data-name="${escapeHtmlForAchievements(name)}" title="Khôi phục học viên này vào bảng xếp hạng">↩️ Khôi phục</button>
                            </div>
                        `;
                    }).join('')
                    : '<p class="profile-ach-loading">Không có học viên nào bị loại.</p>';
                excludedSectionHtml = `
                    <div class="leaderboard-excluded-section">
                        <h5>🚫 Học viên đã bị loại khỏi bảng xếp hạng</h5>
                        ${excludedListHtml}
                    </div>
                `;
            }

            boardEl.innerHTML = mainHtml + excludedSectionHtml;
            boardEl.querySelectorAll('.leaderboard-avatar-img').forEach(function (img) {
                img.addEventListener('error', function () {
                    const fallbackUrl = 'assets/shop/avatars/avatar-study.svg';
                    if (img.dataset.lddFallbackAttempted !== '1' && img.getAttribute('src') !== fallbackUrl) {
                        img.dataset.lddFallbackAttempted = '1';
                        img.src = fallbackUrl;
                        return;
                    }
                    img.hidden = true;
                    const fallback = img.parentElement && img.parentElement.querySelector('.leaderboard-avatar-fallback');
                    if (fallback) fallback.hidden = false;
                });
            });
            wireLeaderboardAdminEvents(boardEl);
            // Show each learner's equipped avatar and frame on the shared profile leaderboard.
            if (window.LDDRewardShop && typeof window.LDDRewardShop.applyLeaderboardLooks === 'function') {
                window.LDDRewardShop.applyLeaderboardLooks(boardEl, rows || []);
            }
        } catch (err) {
            console.error('Lỗi khi tải bảng xếp hạng:', err.message);
            boardEl.innerHTML = '<p class="profile-ach-error">Không thể tải bảng xếp hạng lúc này.</p>';
        }
    }

    // Keep the leaderboard inside the profile modal in sync with the shop's
    // saved avatar URL/crop settings, just like the Home leaderboard.
    document.addEventListener('ldd:shop-cosmetics-changed', function () {
        const modal = document.getElementById('profile-modal');
        const boardEl = document.getElementById('profile-leaderboard-list');
        if (!modal || !boardEl || !boardEl.isConnected) return;
        if (window.getComputedStyle(modal).display === 'none') return;
        void renderDiligenceLeaderboard(boardEl);
    });

    // [MỚI] Gắn (một lần) sự kiện click cho nút "🚫 loại" / "↩️ khôi phục" trên bảng xếp
    // hạng — dùng event delegation trên chính boardEl để không phải gắn lại mỗi lần render,
    // tránh tình trạng bấm 1 lần mà hộp thoại mật khẩu hiện ra nhiều lần chồng nhau.
    const leaderboardAdminWiredEls = new WeakSet();
    function wireLeaderboardAdminEvents(boardEl) {
        if (!boardEl || leaderboardAdminWiredEls.has(boardEl)) return;
        leaderboardAdminWiredEls.add(boardEl);
        boardEl.addEventListener('click', async (e) => {
            const exBtn = e.target.closest('.leaderboard-exclude-btn');
            const resBtn = e.target.closest('.leaderboard-restore-btn');
            if (!exBtn && !resBtn) return;

            const userId = (exBtn || resBtn).dataset.userId;
            const name = (exBtn || resBtn).dataset.name || 'học viên này';

            if (!requireTeacherAccess()) return;
            if (exBtn && !confirm(`Xác nhận loại "${name}" khỏi bảng xếp hạng chăm chỉ?\n\nHọc viên này sẽ không còn hiển thị hay được ghi nhận trên bảng xếp hạng cho tới khi được khôi phục.`)) {
                return;
            }

            try {
                const { error } = await sb
                    .from('diligence_scores')
                    .update({ excluded: !!exBtn })
                    .eq('user_id', userId);
                if (error) throw error;
                await renderDiligenceLeaderboard(boardEl);
            } catch (err) {
                alert((exBtn ? 'Loại học viên thất bại: ' : 'Khôi phục thất bại: ') + err.message);
            }
        });
    }


    // --- [MỚI] ĐỔI ẢNH ĐẠI DIỆN: chọn file -> cắt/căn chỉnh -> tải lên Supabase Storage ---
    const cropModal = document.getElementById('avatar-crop-modal');
    const cropCanvas = document.getElementById('avatar-crop-canvas');
    const cropCtx = cropCanvas ? cropCanvas.getContext('2d') : null;
    const cropZoomSlider = document.getElementById('avatar-crop-zoom');
    const cropCancelBtn = document.getElementById('avatar-crop-cancel');
    const cropConfirmBtn = document.getElementById('avatar-crop-confirm');
    const CROP_VP = 280;      // kích thước khung xem trước (phải khớp canvas width/height trong HTML)
    const CROP_OUTPUT = 512;  // kích thước ảnh xuất ra khi lưu

    let cropImage = null;
    let cropObjectUrl = null;
    let cropState = { zoom: 1, offsetX: 0, offsetY: 0 };
    let cropDragging = false;
    let cropDragStart = null;

    if (profileAvatarChangeBtn) profileAvatarChangeBtn.addEventListener('click', () => profileAvatarInput.click());

    if (profileAvatarInput) {
        profileAvatarInput.addEventListener('change', () => {
            const file = profileAvatarInput.files && profileAvatarInput.files[0];
            profileAvatarInput.value = ''; // cho phép chọn lại cùng 1 file lần sau
            if (!file) return;
            if (!file.type.startsWith('image/')) {
                alert('Vui lòng chọn một tệp hình ảnh.');
                return;
            }
            if (file.size > AVATAR_MAX_BYTES) {
                alert('Ảnh vượt quá 15MB. Vui lòng chọn ảnh nhỏ hơn.');
                return;
            }
            if (cropObjectUrl) URL.revokeObjectURL(cropObjectUrl);
            cropObjectUrl = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => {
                cropImage = img;
                cropState = { zoom: 1, offsetX: 0, offsetY: 0 };
                if (cropZoomSlider) cropZoomSlider.value = 1;
                drawCropCanvas();
                if (cropModal) cropModal.style.display = 'flex';
            };
            img.onerror = () => alert('Không thể đọc ảnh này. Vui lòng thử ảnh khác.');
            img.src = cropObjectUrl;
        });
    }

    // Tính vùng vẽ (dx, dy, dw, dh) của ảnh trên canvas kích thước `size`, dựa theo trạng thái pan/zoom
    function getCropRect(size) {
        const ratio = size / CROP_VP;
        const baseScale = Math.max(size / cropImage.width, size / cropImage.height);
        const scale = baseScale * cropState.zoom;
        const dw = cropImage.width * scale;
        const dh = cropImage.height * scale;
        const dx = size / 2 - dw / 2 + cropState.offsetX * ratio;
        const dy = size / 2 - dh / 2 + cropState.offsetY * ratio;
        return { dx, dy, dw, dh };
    }

    // Giới hạn pan để ảnh luôn phủ kín khung tròn, không để lộ khoảng trống
    function clampCropOffsets() {
        const baseScale = Math.max(CROP_VP / cropImage.width, CROP_VP / cropImage.height);
        const scale = baseScale * cropState.zoom;
        const dw = cropImage.width * scale;
        const dh = cropImage.height * scale;
        const maxX = Math.max(0, (dw - CROP_VP) / 2);
        const maxY = Math.max(0, (dh - CROP_VP) / 2);
        cropState.offsetX = Math.min(maxX, Math.max(-maxX, cropState.offsetX));
        cropState.offsetY = Math.min(maxY, Math.max(-maxY, cropState.offsetY));
    }

    function drawCropCanvas() {
        if (!cropImage || !cropCtx) return;
        clampCropOffsets();
        const { dx, dy, dw, dh } = getCropRect(CROP_VP);
        cropCtx.clearRect(0, 0, CROP_VP, CROP_VP);
        cropCtx.drawImage(cropImage, dx, dy, dw, dh);
    }

    if (cropZoomSlider) {
        cropZoomSlider.addEventListener('input', () => {
            cropState.zoom = parseFloat(cropZoomSlider.value);
            drawCropCanvas();
        });
    }

    if (cropCanvas) {
        cropCanvas.addEventListener('pointerdown', (e) => {
            cropDragging = true;
            cropDragStart = { x: e.clientX, y: e.clientY, offsetX: cropState.offsetX, offsetY: cropState.offsetY };
            cropCanvas.setPointerCapture(e.pointerId);
        });
        cropCanvas.addEventListener('pointermove', (e) => {
            if (!cropDragging) return;
            cropState.offsetX = cropDragStart.offsetX + (e.clientX - cropDragStart.x);
            cropState.offsetY = cropDragStart.offsetY + (e.clientY - cropDragStart.y);
            drawCropCanvas();
        });
        const endCropDrag = () => { cropDragging = false; };
        cropCanvas.addEventListener('pointerup', endCropDrag);
        cropCanvas.addEventListener('pointercancel', endCropDrag);
        cropCanvas.addEventListener('pointerleave', endCropDrag);
    }

    if (cropCancelBtn) {
        cropCancelBtn.addEventListener('click', () => { if (cropModal) cropModal.style.display = 'none'; });
    }

    if (cropConfirmBtn) {
        cropConfirmBtn.addEventListener('click', async () => {
            if (!cropImage || !currentUserId) return;
            cropConfirmBtn.disabled = true;
            cropConfirmBtn.textContent = 'Đang lưu...';
            try {
                const outputCanvas = document.createElement('canvas');
                outputCanvas.width = CROP_OUTPUT;
                outputCanvas.height = CROP_OUTPUT;
                const outCtx = outputCanvas.getContext('2d');
                const { dx, dy, dw, dh } = getCropRect(CROP_OUTPUT);
                outCtx.drawImage(cropImage, dx, dy, dw, dh);

                const blob = await new Promise(resolve => outputCanvas.toBlob(resolve, 'image/jpeg', 0.9));
                if (!blob) throw new Error('Không thể xử lý ảnh.');

                const avatarPath = `${currentUserId}/avatar.jpg`;
                const { error: uploadError } = await sb.storage
                    .from(AVATAR_BUCKET_NAME)
                    .upload(avatarPath, blob, { cacheControl: '3600', upsert: true, contentType: 'image/jpeg' });
                if (uploadError) throw uploadError;

                const supabaseRef = SUPABASE_URL.split('://')[1].split('.')[0];
                const publicUrl = `https://${supabaseRef}.supabase.co/storage/v1/object/public/${AVATAR_BUCKET_NAME}/${avatarPath}?t=${Date.now()}`;

                const { error: updateError } = await sb.auth.updateUser({ data: { avatar_url: publicUrl } });
                if (updateError) throw updateError;

                currentAvatarUrl = publicUrl;
                // Keep the shared leaderboard's public avatar mirror in sync with the profile.
                try {
                    const { error: leaderboardAvatarError } = await sb
                        .from('diligence_scores')
                        .update({ avatar_url: publicUrl })
                        .eq('user_id', currentUserId);
                    if (leaderboardAvatarError) {
                        console.warn('Không thể đồng bộ ảnh đại diện lên bảng xếp hạng:', leaderboardAvatarError.message);
                    } else {
                        const leaderboardEl = document.getElementById('profile-leaderboard-list');
                        if (leaderboardEl && leaderboardEl.querySelector('.leaderboard-row')) {
                            await renderDiligenceLeaderboard(leaderboardEl);
                        }
                        // Refresh the Home Top 10 as soon as the shared avatar mirror is updated.
                        document.dispatchEvent(new CustomEvent('ldd:today-refresh'));
                    }
                } catch (leaderboardAvatarError) {
                    console.warn('Lỗi khi đồng bộ ảnh đại diện lên bảng xếp hạng:', leaderboardAvatarError);
                }
                applyAccountIdentityToUI();
                if (cropModal) cropModal.style.display = 'none';

                if (profileSaveStatus) {
                    profileSaveStatus.textContent = 'Đã cập nhật ảnh đại diện ✓';
                    profileSaveStatus.className = 'profile-save-status success';
                }
            } catch (err) {
                console.error('Lỗi khi tải ảnh đại diện lên (kiểm tra bucket "avatars" và policy Storage):', err);
                alert('Lỗi khi lưu ảnh đại diện. Vui lòng thử lại.');
            } finally {
                cropConfirmBtn.disabled = false;
                cropConfirmBtn.textContent = 'Dùng ảnh này';
            }
        });
    }
    // --- KẾT THÚC KHU VỰC TÀI KHOẢN ---

    // --- [MỚI] GIẢNG VIÊN "XEM NHƯ HỌC VIÊN": chuyển hẳn phiên đăng nhập của trình duyệt
    // sang tài khoản học viên (để xem đúng y hệt những gì học viên thấy, kể cả RLS), nhưng
    // KHÔNG tính vào thời gian tự học của học viên đó (xem cờ isImpersonating ở heartbeat).
    // Cần 1 Edge Function trên Supabase để cấp phiên đăng nhập học viên một cách an toàn
    // (giữ service role key ở phía server, không lộ ra trình duyệt) — xem file
    // "impersonate-student-edge-function.ts" + hướng dẫn triển khai đi kèm.
    const IMPERSONATION_STORAGE_KEY = 'ldd_teacher_impersonation';

    function saveImpersonationState(teacherSession, targetEmail) {
        try {
            sessionStorage.setItem(IMPERSONATION_STORAGE_KEY, JSON.stringify({ teacherSession, targetEmail }));
        } catch (e) { /* sessionStorage có thể bị chặn - bỏ qua, mất khả năng "quay lại" tự động */ }
    }
    function loadImpersonationState() {
        try {
            const raw = sessionStorage.getItem(IMPERSONATION_STORAGE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (e) { return null; }
    }
    function clearImpersonationState() {
        try { sessionStorage.removeItem(IMPERSONATION_STORAGE_KEY); } catch (e) { /* bỏ qua */ }
    }
    function showImpersonationBanner(email) {
        if (impersonationTargetEmailEl) impersonationTargetEmailEl.textContent = email;
        if (impersonationBanner) impersonationBanner.style.display = 'flex';
        document.body.classList.add('has-impersonation-banner');
    }
    function hideImpersonationBanner() {
        if (impersonationBanner) impersonationBanner.style.display = 'none';
        document.body.classList.remove('has-impersonation-banner');
    }

    async function startImpersonation(rawEmail) {
        const targetEmail = (rawEmail || '').trim().toLowerCase();
        if (!targetEmail) return;
        if (!isTeacher) { alert('Chỉ giảng viên mới dùng được chức năng này.'); return; }
        if (targetEmail === (currentEmail || '').toLowerCase()) { alert('Đây đã là tài khoản đang đăng nhập.'); return; }
        try {
            const { data: sessionData } = await sb.auth.getSession();
            const session = sessionData && sessionData.session;
            if (!session) { alert('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.'); return; }

            const resp = await fetch(IMPERSONATE_FUNCTION_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session.access_token}`,
                    'apikey': SUPABASE_ANON_KEY
                },
                body: JSON.stringify({ targetEmail })
            });
            const result = await resp.json().catch(() => ({}));
            if (!resp.ok) {
                alert('Không thể chuyển sang tài khoản này: ' + (result.error || 'Vui lòng kiểm tra lại email học viên.'));
                return;
            }

            // Lưu lại phiên của giảng viên TRƯỚC khi đổi, để còn đường quay lại
            const teacherSessionBackup = {
                access_token: session.access_token,
                refresh_token: session.refresh_token
            };

            // [SỬA] hashed_token từ generateLink phải xác thực bằng "token_hash", KHÔNG phải
            // cặp "email"+"token" (cặp đó chỉ dùng cho mã OTP 6 số) — dùng sai sẽ luôn báo
            // "Token has expired or is invalid" dù token còn mới nguyên.
            const { error: otpErr } = await sb.auth.verifyOtp({ token_hash: result.token, type: 'magiclink' });
            if (otpErr) { alert('Không thể đăng nhập vào tài khoản học viên: ' + otpErr.message); return; }

            isImpersonating = true;
            impersonationTargetEmail = result.email;
            saveImpersonationState(teacherSessionBackup, result.email);
            showImpersonationBanner(result.email);
        } catch (err) {
            console.error('Lỗi khi chuyển sang tài khoản học viên:', err);
            alert('Có lỗi xảy ra, vui lòng thử lại. (' + (err.message || '') + ')');
        }
    }

    async function returnFromImpersonation() {
        const state = loadImpersonationState();
        if (!state || !state.teacherSession) {
            // Không còn thông tin phiên giảng viên (vd: mở tab mới) -> chỉ còn cách đăng xuất
            isImpersonating = false;
            impersonationTargetEmail = '';
            clearImpersonationState();
            hideImpersonationBanner();
            await sb.auth.signOut({ scope: 'local' });
            return;
        }
        try {
            const { error } = await sb.auth.setSession({
                access_token: state.teacherSession.access_token,
                refresh_token: state.teacherSession.refresh_token
            });
            if (error) throw error;
        } catch (err) {
            console.error('Lỗi khi khôi phục phiên giảng viên, cần đăng nhập lại:', err);
            alert('Không thể tự động khôi phục phiên giảng viên (có thể đã hết hạn). Vui lòng đăng nhập lại.');
            await sb.auth.signOut({ scope: 'local' });
        } finally {
            isImpersonating = false;
            impersonationTargetEmail = '';
            clearImpersonationState();
            hideImpersonationBanner();
        }
    }

    if (teacherImpersonateBtn) {
        teacherImpersonateBtn.addEventListener('click', () => {
            closeAccountMenu();
            const email = prompt('Nhập email học viên muốn xem (tài khoản phải đã tồn tại trên hệ thống):');
            if (email) startImpersonation(email);
        });
    }
    if (impersonationReturnBtn) impersonationReturnBtn.addEventListener('click', returnFromImpersonation);

    // Nếu trang được tải lại trong lúc đang "xem như học viên" (sessionStorage vẫn còn),
    // khôi phục lại banner ngay lập tức (phiên đăng nhập học viên tự Supabase khôi phục qua
    // onAuthStateChange như bình thường, chỉ cần khôi phục cờ + banner ở đây).
    (function restoreImpersonationOnLoad() {
        const state = loadImpersonationState();
        if (state && state.targetEmail) {
            isImpersonating = true;
            impersonationTargetEmail = state.targetEmail;
            showImpersonationBanner(state.targetEmail);
        }
    })();
    // --- KẾT THÚC PHẦN "XEM NHƯ HỌC VIÊN" ---

    // --- [MỚI] BADGE + THÔNG BÁO "BÀI KIỂM TRA CHƯA LÀM" ---
    // Khi giảng viên giao (publish) 1 bài kiểm tra riêng cho học viên, học viên sẽ thấy:
    // 1) Số bài chưa làm hiện thành 1 chấm đỏ trên tab "Kiểm tra" và thẻ "Bài kiểm tra riêng".
    // 2) 1 thông báo (toast) nếu đây là lần đầu tính trong phiên này mà có bài chưa làm,
    //    hoặc nếu số bài chưa làm tăng lên so với lần kiểm tra gần nhất (tức vừa có bài mới).
    const kiemtraTabBadgeEl  = document.getElementById('kiemtra-tab-badge');
    const ctestFolderBadgeEl = document.getElementById('ctest-folder-badge');
    const vocabTestFolderBadgeEl = document.getElementById('vocab-test-folder-badge'); // [MỚI] badge bài kiểm tra từ vựng
    let lastKnownUnfinishedCtestCount = null; // null = chưa tính lần nào trong phiên này
    let lastKnownNewsUnreadCount = null; // [MỚI] null = chưa tính lần nào trong phiên này (badge "tin ngắn chưa đọc")
    let newsUnreadToastShownThisSession = false; // [MỚI] chỉ hiện toast "tin tức chưa đọc" 1 LẦN DUY NHẤT mỗi phiên đăng nhập
    let ctestUnfinishedCountCache = 0;   // [MỚI] tách riêng để cộng chung với badge bài kiểm tra từ vựng ở tab "Kiểm tra"
    let vocabTestPendingCountCache = 0;  // [MỚI] 0 hoặc 1 — có đang có bài kiểm tra từ vựng chờ làm hay không

    // [MỚI] Badge trên tab "Kiểm tra" = TỔNG số bài kiểm tra riêng chưa làm + (1 nếu đang có
    // bài kiểm tra từ vựng chờ làm) — cho học viên biết ngay cả 2 loại bài kiểm tra cộng lại.
    function updateKiemtraTabBadgeTotal() {
        if (!kiemtraTabBadgeEl) return;
        const total = ctestUnfinishedCountCache + vocabTestPendingCountCache;
        // [MỚI] Tab CHA ("Kiểm tra") chỉ hiện CHẤM TRÒN (không số) — số cụ thể đã hiện sẵn ở
        // từng thẻ folder con (ctest-folder-badge / vocab-test-folder-badge) rồi, không lặp lại.
        kiemtraTabBadgeEl.classList.add('tab-badge-dot');
        kiemtraTabBadgeEl.textContent = '';
        kiemtraTabBadgeEl.style.display = total > 0 ? 'inline-flex' : 'none';
    }

    function setCtestBadgeCount(n) {
        ctestUnfinishedCountCache = n;
        if (ctestFolderBadgeEl) {
            if (n > 0) { ctestFolderBadgeEl.textContent = n > 99 ? '99+' : String(n); ctestFolderBadgeEl.style.display = 'inline-flex'; }
            else { ctestFolderBadgeEl.style.display = 'none'; }
        }
        updateKiemtraTabBadgeTotal();
    }

    // [MỚI] Bật/tắt badge số trên thẻ "📁 từ vựng" (tab Kiểm tra) khi có/không có bài kiểm
    // tra từ vựng đang chờ làm. Được gọi từ checkVocabWeeklyTestState() (khối "LOGIC TIN NGẮN").
    function setVocabTestFolderBadge(hasPending) {
        vocabTestPendingCountCache = hasPending ? 1 : 0;
        if (vocabTestFolderBadgeEl) {
            if (hasPending) { vocabTestFolderBadgeEl.textContent = '1'; vocabTestFolderBadgeEl.style.display = 'inline-flex'; }
            else { vocabTestFolderBadgeEl.style.display = 'none'; }
        }
        updateKiemtraTabBadgeTotal();
    }
    window.setVocabTestFolderBadge = setVocabTestFolderBadge;

    async function refreshCtestBadge(opts) {
        const notify = !opts || opts.notify !== false;
        if (!currentUserId || isTeacher || isImpersonating) { setCtestBadgeCount(0); return; }
        try {
            const { data: tests, error } = await sb.from('custom_tests')
                .select('id').eq('status', 'published').contains('student_emails', [currentEmail]);
            if (error) throw error;
            let unfinished = 0;
            if (tests && tests.length) {
                const testIds = tests.map(t => t.id);
                const { data: subs, error: e2 } = await sb.from('custom_test_submissions')
                    .select('test_id, status').eq('student_email', currentEmail).in('test_id', testIds);
                if (e2) throw e2;
                const submittedIds = new Set((subs || []).filter(s => s.status === 'submitted').map(s => s.test_id));
                unfinished = testIds.filter(id => !submittedIds.has(id)).length;
            }
            setCtestBadgeCount(unfinished);
            if (notify && window.vocabTap && window.vocabTap.toast) {
                if (lastKnownUnfinishedCtestCount === null && unfinished > 0) {
                    window.vocabTap.toast('📝 Bạn có ' + unfinished + ' bài kiểm tra chưa làm.', 'info');
                } else if (lastKnownUnfinishedCtestCount !== null && unfinished > lastKnownUnfinishedCtestCount) {
                    window.vocabTap.toast('📝 Bạn vừa được giao bài kiểm tra mới!', 'info');
                }
            }
            lastKnownUnfinishedCtestCount = unfinished;
        } catch (err) {
            console.error('Lỗi khi kiểm tra số bài kiểm tra chưa làm:', err.message);
        }
    }
    window.refreshCtestBadge = refreshCtestBadge; // để module "Bài kiểm tra riêng" gọi lại sau khi nộp bài / mở danh sách

    // Kiểm tra định kỳ (mỗi 5 phút) để phát hiện bài mới được giao trong lúc đang dùng web,
    // không cần tải lại trang hay bấm vào tab Kiểm tra.
    setInterval(() => {
        if (currentUserId && !isTeacher && !isImpersonating && document.visibilityState === 'visible') {
            refreshCtestBadge();
        }
    }, 5 * 60 * 1000);

    // --- [MỚI] BADGE + THÔNG BÁO "GHI ÂM PHIÊN ÂM ĐANG CHỜ CHẤM" (chỉ giảng viên) ---
    // Khi học viên gửi 1 ghi âm luyện phát âm (bảng "comments", cột "graded"), giảng viên sẽ thấy:
    // 1) Số ghi âm chưa chấm hiện thành 1 chấm đỏ trên tab "Phiên âm".
    // 2) 1 bảng thông báo màu cam ngay đầu tab "Phiên âm" liệt kê từng ghi âm đang chờ, bấm vào
    //    là điều hướng thẳng tới đúng ký tự + đúng ô ghi âm của học viên đó để nghe & chấm.
    // 3) 1 thông báo (toast) khi có ghi âm mới cần chấm, giống hệt cơ chế "bài kiểm tra chưa làm"
    //    ở phía trên.
    // ⚠️ CẦN CHẠY FILE SQL "comments_grading_setup.sql" ĐI KÈM trên Supabase trước (để tạo cột
    // "graded"/"graded_at"/"graded_by" trên bảng "comments" + policy UPDATE cho giảng viên),
    // nếu chưa chạy thì mọi ghi âm sẽ luôn hiện "⏳ Chờ chấm" (vì cột "graded" mặc định coi như
    // false) và bấm "Đánh dấu đã chấm" sẽ báo lỗi.
    let lastKnownPendingGradingCount = null; // null = chưa tính lần nào trong phiên này
    let phonamGradingSetupWarned = false; // chỉ cảnh báo thiếu cột "graded" 1 lần / phiên, tránh spam

    // [MỚI] Badge "chấm tròn" cho nút DROPDOWN CHA-CỦA-CHA ("Nền tảng ▾", "Luyện kỹ năng ▾") —
    // hiện chấm khi BẤT KỲ tab con nào bên trong dropdown đó đang có badge (số hoặc chấm).
    // Không tự tính toán gì cả, chỉ ĐỌC LẠI trạng thái hiện có của các badge con trên DOM, nên
    // có thể gọi lại thoải mái từ bất cứ đâu (kể cả từ các IIFE khác) mà không cần truyền số.
    function updateDropdownGroupBadges() {
        const isBadgeOn = (id) => {
            const el = document.getElementById(id);
            return !!(el && el.style.display !== 'none');
        };
        const nenTangBadgeEl = document.getElementById('nen-tang-dropdown-badge');
        if (nenTangBadgeEl) {
            const on = isBadgeOn('phonam-tab-badge') || isBadgeOn('news-tab-badge');
            nenTangBadgeEl.style.display = on ? 'inline-flex' : 'none';
        }
        const luyenKyNangBadgeEl = document.getElementById('luyen-ky-nang-dropdown-badge');
        if (luyenKyNangBadgeEl) {
            const on = isBadgeOn('speaking-tab-badge');
            luyenKyNangBadgeEl.style.display = on ? 'inline-flex' : 'none';
        }
    }
    window.updateDropdownGroupBadges = updateDropdownGroupBadges;

    function setPhonamGradingBadgeCount(n) {
        if (phonamTabBadgeEl) {
            if (n > 0) { phonamTabBadgeEl.textContent = n > 99 ? '99+' : String(n); phonamTabBadgeEl.style.display = 'inline-flex'; }
            else { phonamTabBadgeEl.style.display = 'none'; }
        }
        updateDropdownGroupBadges();
    }

    async function refreshPhoneticsGradingBadge(opts) {
        const notify = !opts || opts.notify !== false;
        if (!currentUserId || !isTeacher || isImpersonating) {
            setPhonamGradingBadgeCount(0);
            if (phonamGradingPanel) phonamGradingPanel.style.display = 'none';
            return;
        }
        try {
            const { data, error } = await sb
                .from('comments')
                .select('id, symbol, user_id, created_at')
                .eq('graded', false)
                .not('audio_url', 'is', null)
                .order('created_at', { ascending: true });
            if (error) throw error;

            // Bỏ qua ghi âm demo của chính tài khoản giảng viên đang đăng nhập (nếu có) — không
            // tính là "bài của học viên đang chờ chấm". Đồng thời BỎ QUA luôn những ghi âm ứng
            // với ký tự phiên âm đã bị ĐỔI TÊN hoặc XÓA khỏi bảng IPA hiện tại (không còn tồn
            // tại trong ".ipa-symbol" nữa) — vì lúc này không còn cách nào điều hướng tới đúng ô
            // để chấm, nên không cần hiện trong danh sách của giảng viên nữa.
            const currentValidSymbols = new Set(Array.from(symbols).map(s => s.dataset.symbol));
            const pending = (data || []).filter(c => c.user_id !== currentUserId && currentValidSymbols.has(c.symbol));

            setPhonamGradingBadgeCount(pending.length);

            if (phonamGradingPanel && phonamGradingCountEl && phonamGradingListEl) {
                if (!pending.length) {
                    phonamGradingPanel.style.display = 'none';
                    phonamGradingListEl.innerHTML = '';
                } else {
                    phonamGradingPanel.style.display = 'block';
                    phonamGradingCountEl.textContent = String(pending.length);

                    // Tra tên hiển thị của học viên từ bảng "diligence_scores" (bảng dùng chung,
                    // ai đăng nhập cũng đọc được) để danh sách dễ đọc hơn là chỉ có ID.
                    let namesByUserId = {};
                    const uniqueUserIds = [...new Set(pending.map(p => p.user_id).filter(Boolean))];
                    if (uniqueUserIds.length) {
                        const { data: names } = await sb
                            .from('diligence_scores')
                            .select('user_id, display_name')
                            .in('user_id', uniqueUserIds);
                        (names || []).forEach(n => { namesByUserId[n.user_id] = n.display_name; });
                    }

                    phonamGradingListEl.innerHTML = '';
                    pending.forEach(p => {
                        const displayName = namesByUserId[p.user_id] || ('Học viên ID ' + (p.user_id ? p.user_id.substring(0, 8) : '???') + '...');
                        const timeStr = p.created_at ? new Date(p.created_at).toLocaleString('vi-VN') : '';

                        const item = document.createElement('button');
                        item.type = 'button';
                        item.className = 'phonam-grading-item';
                        item.dataset.symbol = p.symbol;
                        item.dataset.commentId = p.id;

                        const symbolEl = document.createElement('span');
                        symbolEl.className = 'phonam-grading-item-symbol';
                        symbolEl.textContent = '/' + p.symbol + '/';

                        const nameEl = document.createElement('span');
                        nameEl.className = 'phonam-grading-item-name';
                        nameEl.textContent = displayName;

                        const timeEl = document.createElement('span');
                        timeEl.className = 'phonam-grading-item-time';
                        timeEl.textContent = timeStr;

                        item.appendChild(symbolEl);
                        item.appendChild(nameEl);
                        item.appendChild(timeEl);
                        phonamGradingListEl.appendChild(item);
                    });
                }
            }

            if (notify && window.vocabTap && window.vocabTap.toast) {
                if (lastKnownPendingGradingCount === null && pending.length > 0) {
                    window.vocabTap.toast('🎙️ Có ' + pending.length + ' ghi âm phiên âm đang chờ bạn chấm.', 'info');
                } else if (lastKnownPendingGradingCount !== null && pending.length > lastKnownPendingGradingCount) {
                    window.vocabTap.toast('🎙️ Học viên vừa gửi thêm ghi âm phiên âm mới cần chấm!', 'info');
                }
            }
            lastKnownPendingGradingCount = pending.length;
        } catch (err) {
            console.error('Lỗi khi kiểm tra ghi âm đang chờ chấm (kiểm tra đã chạy comments_grading_setup.sql chưa):', err.message);
            // [MỚI] Nếu lỗi là do cột "graded" chưa tồn tại (chưa chạy file SQL đi kèm), hiện
            // hẳn 1 cảnh báo dễ thấy thay vì chỉ ghi log âm thầm trong Console — vì lỗi này khiến
            // giảng viên KHÔNG NHẬN ĐƯỢC bất kỳ thông báo nào mà không rõ lý do tại sao.
            const msg = (err && err.message) ? err.message.toLowerCase() : '';
            const missingColumn = msg.includes('graded') && (msg.includes('does not exist') || msg.includes('column') || msg.includes('42703'));
            if (missingColumn && !phonamGradingSetupWarned) {
                phonamGradingSetupWarned = true;
                if (window.vocabTap && window.vocabTap.toast) {
                    window.vocabTap.toast('⚠️ Chưa bật được thông báo "chờ chấm": hãy chạy file comments_grading_setup.sql trên Supabase trước (xem Console F12 để biết chi tiết).', 'error');
                } else {
                    alert('⚠️ Chưa bật được thông báo "ghi âm đang chờ chấm": bảng "comments" chưa có cột "graded". Hãy chạy file comments_grading_setup.sql trong Supabase SQL Editor rồi tải lại trang.');
                }
            }
        }
    }
    window.refreshPhoneticsGradingBadge = refreshPhoneticsGradingBadge; // để displayComment() gọi lại sau khi bấm "Đánh dấu đã chấm"

    // Mở/thu gọn danh sách chi tiết trong bảng thông báo
    if (phonamGradingToggleBtn && phonamGradingListEl) {
        phonamGradingToggleBtn.addEventListener('click', () => {
            const expanded = phonamGradingListEl.classList.toggle('expanded');
            phonamGradingToggleBtn.textContent = expanded ? 'Ẩn danh sách ▴' : 'Xem danh sách ▾';
        });
    }

    // Chờ tối đa vài giây để đúng ô ghi âm (theo id) xuất hiện trong DOM sau khi loadComments()
    // chạy xong (loadComments là async nên không thể biết chính xác lúc nào nó hoàn tất).
    function waitForCommentElement(commentId, maxWaitMs) {
        return new Promise(resolve => {
            const start = Date.now();
            (function poll() {
                const el = document.getElementById('phonam-comment-' + commentId);
                if (el || Date.now() - start > maxWaitMs) { resolve(el); return; }
                setTimeout(poll, 150);
            })();
        });
    }

    // [MỚI] Điều hướng nhanh: chọn đúng ký tự IPA, mở đúng ô bình luận của học viên đó, cuộn tới
    // và làm nổi bật tạm thời để giảng viên thấy ngay ghi âm nào cần chấm.
    async function jumpToPendingGradingItem(symbol, commentId) {
        const targetTabBtn = document.querySelector('.main-tab-btn[data-main-target="tab-phien-am"]');
        if (targetTabBtn && !targetTabBtn.classList.contains('active')) targetTabBtn.click();

        const symbolEl = Array.from(symbols).find(s => s.dataset.symbol === symbol);
        if (!symbolEl) {
            alert('Không tìm thấy ký tự phiên âm "' + symbol + '" trên bảng IPA (có thể đã bị đổi/xoá).');
            return;
        }
        symbolEl.click(); // chọn ký tự -> tự động gọi loadComments(symbol) bên trong

        const el = await waitForCommentElement(commentId, 4000);
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.classList.add('phonam-comment-highlight');
            setTimeout(() => el.classList.remove('phonam-comment-highlight'), 2800);
        } else {
            const commentsSection = document.getElementById('comments-section');
            if (commentsSection) commentsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }

    if (phonamGradingListEl) {
        phonamGradingListEl.addEventListener('click', (e) => {
            const item = e.target.closest('.phonam-grading-item');
            if (!item) return;
            jumpToPendingGradingItem(item.dataset.symbol, item.dataset.commentId);
        });
    }

    // Kiểm tra định kỳ (mỗi 5 phút) để giảng viên phát hiện ghi âm mới cần chấm trong lúc
    // đang dùng web, không cần tải lại trang hay bấm ra vào tab Phiên âm.
    setInterval(() => {
        if (currentUserId && isTeacher && !isImpersonating && document.visibilityState === 'visible') {
            refreshPhoneticsGradingBadge();
        }
    }, 5 * 60 * 1000);
    // --- KẾT THÚC BADGE "GHI ÂM ĐANG CHỜ CHẤM" ---

    // [EGRESS] Thành tựu là phép tính nặng vì đọc nhiều bảng. Các thao tác tạo tiến độ vẫn
    // cập nhật ngay tại chỗ; nhịp nền chỉ cần 30 phút/lần để đồng bộ phần điểm thời gian học.
    setInterval(() => {
        if (
            currentUserId && !isTeacher && !isImpersonating &&
            document.visibilityState === 'visible' &&
            Date.now() - lastActivityAt <= STUDY_TIME_IDLE_LIMIT_MS
        ) {
            renderProfileAchievements();
        }
    }, 30 * 60 * 1000);

    // Badge bài kiểm tra từ vựng vẫn kiểm tra 5 phút/lần vì đây là truy vấn nhẹ và có ý nghĩa
    // thông báo; tách khỏi phép tính Thành tựu để không kéo theo hàng loạt query khác.
    setInterval(() => {
        if (currentUserId && document.visibilityState === 'visible') {
            if (typeof window.checkVocabWeeklyTestState === 'function') window.checkVocabWeeklyTestState();
        }
    }, 5 * 60 * 1000);


    // [HÀM VIDEO CŨ] 
    function buildVimeoUrl(src, autoplay = '1') {
        if (!src) return null;
        
        const baseUrl = src.split('?')[0];
        const urlParams = new URLSearchParams(src.split('?')[1]);
        const hParam = urlParams.get('h');

        const videoUrl = new URL(baseUrl);
        if (hParam) {
             videoUrl.searchParams.set('h', hParam);
        }

        videoUrl.searchParams.set('loop', '1');
        videoUrl.searchParams.set('autoplay', autoplay); 
        videoUrl.searchParams.set('controls', '0');
        videoUrl.searchParams.set('title', '0');    
        videoUrl.searchParams.set('byline', '0'); 
        videoUrl.searchParams.set('api', '1');          
        videoUrl.searchParams.set('player_id', 'vimeo-ifr'); 
        
        return videoUrl.href;
    }

    function loadOrUpdateIframe(src, autoplay = '1') {
        if (!src) return;
        
        const finalUrl = buildVimeoUrl(src, autoplay);
        
        let iframe = iframeTarget.querySelector('iframe');
        
        if (!iframe) {
            iframeTarget.innerHTML = ''; 
            iframe = document.createElement('iframe');
            iframe.title = "Video hướng dẫn";
            iframe.frameBorder = "0";
            iframe.allow = "autoplay; fullscreen; picture-in-picture; web-share";
            iframe.allowFullscreen = true;
            iframeTarget.appendChild(iframe);
        }
        
        iframe.src = finalUrl;
    }

    function hideVideoAndShowPlaceholder() {
        let iframe = iframeTarget.querySelector('iframe');
        if (iframe && currentVideoSrc) {
            iframe.src = buildVimeoUrl(currentVideoSrc, '0'); 
        } else {
             iframeTarget.innerHTML = '';
        }
        
        iframeTarget.appendChild(videoPlaceholder);
        vimeoPlayerContainer.classList.add('video-hidden');
    }

    videoPlayBtn.addEventListener('click', () => {
        if (currentVideoSrc) {
            vimeoPlayerContainer.classList.remove('video-hidden'); 
            loadOrUpdateIframe(currentVideoSrc, '1'); 
            videoPlayBtn.disabled = true;
            videoPauseBtn.disabled = false;
            videoPlaceholder.style.display = 'none'; 
            videoManuallyPaused = false; // [MỚI] người dùng chủ động bấm "Tiếp tục" -> cho phép tự động phát lại bình thường
        }
    });
    
    videoPauseBtn.addEventListener('click', () => {
        if (currentVideoSrc) {
            vimeoPlayerContainer.classList.remove('video-hidden'); 
            loadOrUpdateIframe(currentVideoSrc, '0'); 
            videoPlayBtn.disabled = false;
            videoPauseBtn.disabled = true;
            videoPlaceholder.style.display = 'block'; 
            videoManuallyPaused = true; // [MỚI] người dùng chủ động bấm "Dừng" -> không tự động phát lại nữa cho tới khi bấm "Tiếp tục"
        }
    });

    videoPlayBtn.disabled = true;
    videoPauseBtn.disabled = true;
    vimeoPlayerContainer.classList.add('video-hidden');

    function getSafeSymbolName(symbol) {
        let safeName = symbol.replace(/:/g, 'L');
        
        safeName = safeName.replace(/ʃ/g, 'sh');
        safeName = safeName.replace(/ʒ/g, 'zh');
        safeName = safeName.replace(/θ/g, 'th');
        safeName = safeName.replace(/ð/g, 'dh');
        safeName = safeName.replace(/ŋ/g, 'ng');
        safeName = safeName.replace(/tʃ/g, 'ch');
        safeName = safeName.replace(/dʒ/g, 'j');
        safeName = safeName.replace(/ʌ/g, 'A');
        safeName = safeName.replace(/ə/g, 'schwa');
        safeName = safeName.replace(/ɪ/g, 'I'); 
        safeName = safeName.replace(/ʊ/g, 'U'); 
        safeName = safeName.replace(/ɜ/g, 'er');
        safeName = safeName.replace(/ɔ/g, 'aw');
        safeName = safeName.replace(/æ/g, 'aE');
        safeName = safeName.replace(/ɑ/g, 'aLong');
        safeName = safeName.replace(/ɒ/g, 'oShort');
        safeName = safeName.replace(/\//g, '');
        safeName = safeName.replace(/ /g, '_');
        return safeName;
    }


    symbols.forEach(symbol => {
        symbol.addEventListener('click', () => {
            
            if (ipaChart.style.display === 'none') {
                 alert("Vui lòng đăng nhập để xem hướng dẫn phát âm.");
                 return;
            }

            // [MỚI] Dừng audio đang phát khi chuyển sang ký tự khác
            pauseAllAudio();

            const videoSrc = symbol.dataset.videoSrc;
            currentVideoSrc = videoSrc; 
            videoManuallyPaused = false; // [MỚI] chọn ký tự mới -> video của ký tự mới luôn được phát bình thường (không bị khoá bởi trạng thái "đã dừng" của ký tự trước đó)
            
            const guideText = symbol.dataset.guide;

            if (videoSrc) {
                vimeoPlayerContainer.classList.remove('video-hidden');
                loadOrUpdateIframe(currentVideoSrc, '1'); 
                videoPlaceholder.style.display = 'none'; 
                
                videoPlayBtn.disabled = true; 
                videoPauseBtn.disabled = false;
                
                guideTextElement.textContent = guideText || "Chưa có hướng dẫn cho ký tự này.";
                
            } else {
                hideVideoAndShowPlaceholder(); 
                guideTextElement.textContent = guideText || "Chưa có hướng dẫn cho ký tự này.";
                
                videoPlayBtn.disabled = true; 
                videoPauseBtn.disabled = true;
            }

            symbols.forEach(s => s.classList.remove('active'));
            symbol.classList.add('active');
            
            const originalSymbol = symbol.dataset.symbol; 
            currentSymbol = originalSymbol; 
            commentSymbolDisplay.textContent = originalSymbol;
            
            commentToggleHeader.classList.remove('collapsed');
            commentContentWrapper.classList.remove('collapsed');

            loadComments(currentSymbol); 
            resetCommentForm();
            
            // [BỔ SUNG] Chức năng cuộn lên đầu khu vực hướng dẫn cho điện thoại
            if (window.innerWidth < 768) {
                const guideDisplay = document.getElementById('guide-display');
                if (guideDisplay) {
                    guideDisplay.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            }
        });
    });

    commentToggleHeader.addEventListener('click', () => {
        commentToggleHeader.classList.toggle('collapsed');
        commentContentWrapper.classList.toggle('collapsed');
    });
// --- LOGIC CHUYỂN MAIN TABS (MENU CHÍNH) ---
    const mainTabBtns = document.querySelectorAll('.main-tab-btn');
    const mainTabContents = document.querySelectorAll('.main-tab-content');

    mainTabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            // [MỚI] Dừng mọi audio/video (ghi âm, YouTube, Vimeo) trước khi chuyển sang tab khác
            pauseAllMedia();

            // [MỚI] Đang làm dở phần "Dịch câu" (THCS/THPT) mà chuyển sang tab chính khác của
            // trang -> coi như bỏ dở, phải làm lại từ câu đầu tiên khi quay lại.
            if (typeof window.thcsResetTranslateIfMidProgress === 'function') window.thcsResetTranslateIfMidProgress();

            // Xóa class active của tất cả các nút và nội dung
            mainTabBtns.forEach(b => b.classList.remove('active'));
            mainTabContents.forEach(c => c.classList.remove('active'));

            // Thêm class active cho nút vừa click
            btn.classList.add('active');
            
            // Tìm và hiển thị nội dung tab tương ứng
            const targetId = btn.getAttribute('data-main-target');
            const targetContent = document.getElementById(targetId);
            if (targetContent) {
                targetContent.classList.add('active');
            }

            // [EGRESS] Trạng thái IPA + ghi âm chỉ được tải lần đầu khi người dùng thực sự
            // mở tab Phiên âm trong phiên đăng nhập này.
            if (targetId === 'tab-phien-am') {
                ensureCompletionStatusLoaded();
            }

            // [MỚI] Chuyển sang tab "Phiên âm" -> kiểm tra ngay (không chờ tới lượt quét 90 giây
            // tiếp theo) xem có ghi âm nào đang chờ chấm, để giảng viên luôn thấy số mới nhất
            // ngay khi mở tab này.
            if (targetId === 'tab-phien-am' && typeof window.refreshPhoneticsGradingBadge === 'function') {
                refreshPhoneticsGradingBadge();
            }
            // [MỚI] Chuyển sang tab "🗣️ Nói" -> kiểm tra ngay ghi âm luyện nói đang chờ chấm,
            // tương tự cơ chế của tab "Phiên âm" ở trên.
            if (targetId === 'tab-luyen-noi' && typeof window.refreshSpeakingGradingBadge === 'function') {
                window.refreshSpeakingGradingBadge();
            }

            // [MỚI] Ghi nhớ tab đang chọn để khôi phục khi tải lại trang
            try {
                localStorage.setItem(MAIN_TAB_STORAGE_KEY, targetId);
            } catch (e) { /* bỏ qua nếu localStorage bị chặn */ }

            // [MỚI] Tô sáng đúng tab mẹ dạng dropdown ("Nền tảng"/"Chuyên sâu") tương ứng
            if (typeof window.syncHeaderDropdownActiveState === 'function') window.syncHeaderDropdownActiveState();
        });
    });
    // --- KẾT THÚC LOGIC CHUYỂN MAIN TABS ---

    // [MỚI] Học viên chuyển sang TAB TRÌNH DUYỆT KHÁC (hoặc thu nhỏ cửa sổ, chuyển sang ứng
    // dụng khác) trong lúc đang làm dở phần "Dịch câu" (THCS/THPT) — cũng coi như bỏ dở giữa
    // chừng, phải làm lại từ câu đầu tiên khi quay lại, giống hệt khi chuyển tab/subtab trong
    // chính trang này. Dùng Page Visibility API (document.hidden) vì đây là cách chuẩn và đáng
    // tin cậy nhất để phát hiện việc rời khỏi tab trình duyệt hiện tại.
    // [SỬA] Trước đây cứ mỗi lần quay lại tab là gọi lại NGAY LẬP TỨC, dù mới rời đi 1-2 giây —
    // đổi tab qua lại nhanh nhiều lần (vd bấm sang xem gmail rồi quay lại) sẽ gọi query lặp đi
    // lặp lại không cần thiết. Thêm mốc thời gian, chỉ thực sự gọi lại nếu đã CÁCH LẦN KIỂM TRA
    // GẦN NHẤT ít nhất 20 giây — vẫn giữ được lợi ích "quay lại sau một lúc thấy số mới ngay",
    // chỉ bỏ bớt các lần gọi lại dư thừa khi đổi tab dồn dập.
    const VISIBILITY_REFRESH_MIN_GAP_MS = 20 * 1000;
    let lastGradingBadgeRefreshAt = 0;
    document.addEventListener('visibilitychange', () => {
        // Thông báo hệ thống / Zalo có thể thay đổi visibility: không reset Dịch câu.
        // [MỚI] Vừa quay lại tab trình duyệt này (ví dụ vừa chuyển qua ứng dụng khác rồi quay
        // lại) -> kiểm tra ngay số ghi âm phiên âm đang chờ chấm, thay vì phải đợi tới lượt
        // quét định kỳ tiếp theo (tối đa 90 giây) mới thấy số mới nhất.
        if (!document.hidden && Date.now() - lastGradingBadgeRefreshAt >= VISIBILITY_REFRESH_MIN_GAP_MS) {
            lastGradingBadgeRefreshAt = Date.now();
            if (typeof window.refreshPhoneticsGradingBadge === 'function') {
                refreshPhoneticsGradingBadge();
            }
            if (typeof window.refreshSpeakingGradingBadge === 'function') {
                window.refreshSpeakingGradingBadge();
            }
        }
    });

    // [SỬA LỖI] Chỉ dùng "visibilitychange" là CHƯA ĐỦ để chống gian lận: document.hidden chỉ
    // chuyển sang true khi học viên chuyển TAB khác hoặc THU NHỎ cửa sổ. Nếu học viên mở một
    // CỬA SỔ TRÌNH DUYỆT KHÁC (vd: mở Google Dịch ở cửa sổ riêng, đặt cạnh nhau hoặc đè lên
    // cửa sổ đang làm bài) thì trang web của mình vẫn đang hiển thị trên màn hình (không
    // "hidden"), nên visibilitychange sẽ KHÔNG bắt được — học viên gian lận mà phần Dịch câu
    // không bị reset. Bắt thêm sự kiện "blur" của window (cửa sổ mất focus) để bao quát đúng
    // trường hợp này; window blur xảy ra bất kể cửa sổ có còn hiển thị hay không, miễn là
    // không còn là cửa sổ đang được thao tác.
    // Không reset Dịch câu khi cửa sổ mất focus vì thông báo, cấp quyền micro hoặc cuộc gọi.

    // --- LOGIC HOÀN THÀNH KÝ TỰ ---
    
async function loadCompletionStatus(user) {
        if (!user) {
            symbols.forEach(symbolElement => {
                symbolElement.classList.remove('completed', 'submitted', 'graded-done', 'needs-redo');
                const iconElement = symbolElement.querySelector('.completion-status-icon');
                if (iconElement) iconElement.textContent = '☐';
            });
            return;
        }
        
        const userId = user.id;

        try {
            // 1. Lấy dữ liệu các âm ĐÃ TICK
            const { data: completions, error: err1 } = await sb
                .from('ipa_completions')
                .select('symbol, completed')
                .eq('user_id', userId);
            if (err1) throw err1;

            // 2. Lấy dữ liệu các âm ĐÃ NỘP GHI ÂM — lấy thêm "graded"/"is_correct"/"created_at" để
            //    biết ghi âm GẦN NHẤT của mỗi ký tự đang ở trạng thái nào (dùng để tô nền
            //    vàng/đỏ/xanh lá theo trạng thái chấm của LẦN GHI ÂM MỚI NHẤT).
            const { data: submittedAudio, error: err2 } = await sb
                .from('comments')
                .select('symbol, graded, is_correct, created_at')
                .eq('user_id', userId)
                .not('audio_url', 'is', null);
            if (err2) throw err2;

            // [MỚI] Với mỗi ký tự, chỉ xét ghi âm GẦN NHẤT (theo created_at) để quyết định màu nền:
            // - chưa chấm -> vàng (chờ chấm)
            // - đã chấm, giảng viên để lại bình luận yêu cầu sửa (is_correct = false) -> đỏ (cần ghi âm lại)
            // - đã chấm đúng / đã chấm xong (kể cả dữ liệu cũ trước khi có is_correct) -> xanh lá
            const latestBySymbol = {}; // symbol -> row ghi âm mới nhất
            submittedAudio.forEach(item => {
                const existing = latestBySymbol[item.symbol];
                if (!existing || new Date(item.created_at) > new Date(existing.created_at)) {
                    latestBySymbol[item.symbol] = item;
                }
            });

            symbols.forEach(symbolElement => {
                const ipaKey = symbolElement.dataset.symbol;
                const matchCompletion = completions.find(item => item.symbol === ipaKey && item.completed);
                const latest = latestBySymbol[ipaKey]; // undefined nếu chưa từng gửi ghi âm nào
                const iconElement = symbolElement.querySelector('.completion-status-icon');

                // Reset toàn bộ class và icon
                symbolElement.classList.remove('completed', 'submitted', 'graded-done', 'needs-redo');
                if (iconElement) iconElement.textContent = '☐';
                
                // Áp dụng trạng thái
                if (matchCompletion) {
                    // Nếu đã tick -> Màu xanh dương/lá (class completed) — không liên quan tới chấm bài
                    symbolElement.classList.add('completed');
                    if (iconElement) iconElement.textContent = '✔';
                } else if (latest) {
                    if (!latest.graded) {
                        // Ghi âm mới nhất CHƯA được giảng viên xem -> nền vàng (chờ chấm)
                        symbolElement.classList.add('submitted');
                    } else if (latest.is_correct === false) {
                        // [MỚI] Giảng viên đã để lại bình luận yêu cầu sửa -> nền đỏ (cần ghi âm lại)
                        symbolElement.classList.add('needs-redo');
                    } else {
                        // Giảng viên đã chấm đúng/hoàn thành -> nền xanh lá
                        symbolElement.classList.add('graded-done');
                    }
                }
            });

        } catch (e) {
            console.error('Lỗi khi tải trạng thái (Tick/Vàng/Đỏ/Xanh lá):', e);
        }
    }

    async function saveCompletionStatus(symbol, isCompleted) {
        const userId = currentUserId; 
        
        if (!userId) {
            alert("Vui lòng đăng nhập để đánh dấu hoàn thành!");
            return;
        }
        
        const statusData = {
            user_id: userId,
            symbol: symbol,
            completed: isCompleted,
            updated_at: new Date().toISOString()
        };

        try {
            const { error } = await sb
                .from('ipa_completions')
                .upsert(statusData, { onConflict: 'user_id,symbol' }); 

            if (error) {
                console.error('Lỗi khi lưu trạng thái hoàn thành vào Supabase (Kiểm tra chính sách RLS UPDATE/INSERT trên ipa_completions):', error);
            } else {
                renderProfileAchievements(); // [MỚI] cập nhật ngay điểm chuyên cần, không cần đợi mở hồ sơ
            }
        } catch (e) {
            console.error('Lỗi ngoại lệ khi lưu trạng thái hoàn thành:', e);
        }
    }

function toggleCompletion(symbolElement) {
        const ipaKey = symbolElement.dataset.symbol;
        const icon = symbolElement.querySelector('.completion-status-icon');
        
        if (!currentUserId) {
            alert("Vui lòng đăng nhập để đánh dấu hoàn thành!");
            return;
        }
        
        const isCompleted = symbolElement.classList.contains('completed');
        const newCompletedState = !isCompleted;
        
        if (newCompletedState) {
            symbolElement.classList.add('completed');
            symbolElement.classList.remove('submitted'); // Đã tick thì bỏ màu vàng đi
            if (icon) icon.textContent = '✔';
        } else {
            symbolElement.classList.remove('completed');
            if (icon) icon.textContent = '☐';
        }
        
        saveCompletionStatus(ipaKey, newCompletedState);
    }
    completionIcons.forEach(iconContainer => {
        
        const parentSymbol = iconContainer.closest('.ipa-symbol');
        if (!parentSymbol) return;

        // [FIX iPhone] Trước đây chỉ có mousedown/mouseup/mouseleave. Trên màn hình cảm ứng
        // (iPhone/Android), trình duyệt chỉ phát sinh mousedown "giả lập" SAU KHI đã nhấc ngón
        // tay ra (touchend) — tức là mousedown và mouseup gần như xảy ra cùng lúc, không có
        // khoảng thời gian giữ thật sự -> giữ bao lâu cũng không bao giờ đủ 3 giây để kích hoạt.
        // Cách sửa: xử lý logic giữ trong 2 hàm dùng chung, gắn cho cả mouse lẫn touch.
        function startHoldComplete(e) {
            e.stopPropagation();
            if (holdTimer) clearTimeout(holdTimer);
            holdTimer = setTimeout(() => {
                holdTimer = null;
                toggleCompletion(parentSymbol);
                iconContainer.style.pointerEvents = 'none';
                setTimeout(() => {
                    iconContainer.style.pointerEvents = 'auto';
                }, 500);
            }, 3000);
        }
        function cancelHoldComplete(e) {
            e.stopPropagation();
            if (holdTimer) {
                clearTimeout(holdTimer);
                holdTimer = null;
            }
        }

        // Bắt đầu giữ chuột
        iconContainer.addEventListener('mousedown', startHoldComplete);
        // Nhả chuột (ngắt quá trình giữ)
        iconContainer.addEventListener('mouseup', cancelHoldComplete);
        // Rê chuột ra khỏi khu vực (ngắt quá trình giữ)
        iconContainer.addEventListener('mouseleave', cancelHoldComplete);
        // Bắt đầu/kết thúc giữ ngón tay (iPhone/Android)
        iconContainer.addEventListener('touchstart', startHoldComplete, { passive: true });
        iconContainer.addEventListener('touchend', cancelHoldComplete);
        iconContainer.addEventListener('touchcancel', cancelHoldComplete);
    });

    // --- CÁC HÀM XỬ LÝ GHI ÂM/SUPABASE ---

    // 1. BẮT ĐẦU GHI ÂM
    recordButton.addEventListener('click', async () => {
        if (!currentUserId) {
             alert("Vui lòng đăng nhập để gửi ghi âm.");
             return;
        }

        // [MỚI] Học viên bấm ghi âm -> tự động dừng video hướng dẫn (Vimeo) đang phát,
        // tránh tiếng video lẫn vào bản ghi âm và để học viên tập trung nói.
        pauseGuideVideo();

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const chosenMime = pickSupportedAudioMime();
            mediaRecorder = chosenMime ? new MediaRecorder(stream, { mimeType: chosenMime }) : new MediaRecorder(stream);
            mediaRecorder.ondataavailable = event => audioChunks.push(event.data);

            mediaRecorder.onstop = () => {
                // Dùng ĐÚNG định dạng mediaRecorder thực sự đã ghi (mediaRecorder.mimeType),
                // không hard-code 'audio/webm' — trên iPhone giá trị này sẽ là audio/mp4.
                recordedAudioMime = mediaRecorder.mimeType || chosenMime || 'audio/webm';
                recordedAudioBlob = new Blob(audioChunks, { type: recordedAudioMime }); 
                const audioUrl = URL.createObjectURL(recordedAudioBlob);
                recordingPreview.src = audioUrl; 
                recordingPreview.style.display = 'block';

                recordButton.disabled = false;
                stopButton.disabled = true;
                sendCommentButton.disabled = false;
                recordStatus.textContent = "Sẵn sàng để gửi! Bạn có thể nghe thử ở trên.";
            };

            audioChunks = []; 
            recordedAudioBlob = null;
            mediaRecorder.start();

            recordButton.disabled = true;
            stopButton.disabled = false;
            sendCommentButton.disabled = true;
            recordingPreview.style.display = 'none';
            recordStatus.textContent = "🔴 Đang ghi âm... Bấm 'Dừng' khi xong.";

        } catch (err) {
            console.error("Lỗi khi lấy micro:", err);
            recordStatus.textContent = "Không thể truy cập micro. Vui lòng cho phép quyền truy cập.";
        }
    });

    // 2. DỪNG GHI ÂM
    stopButton.addEventListener('click', () => {
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
            mediaRecorder.stop();
        }
    });

    // 3. GỬI ghi âm VÀ UPLOAD
    sendCommentButton.addEventListener('click', async () => {
        if (!currentUserId) {
            alert("Vui lòng đăng nhập để gửi ghi âm.");
            return;
        }
        
        if (!recordedAudioBlob) {
            alert("Bạn chưa ghi âm.");
            return;
        }

        const MAX_FILE_SIZE_BYTES = 500 * 1024; 
        
        if (recordedAudioBlob.size > MAX_FILE_SIZE_BYTES) {
            alert(`File ghi âm quá lớn (${(recordedAudioBlob.size / 1024).toFixed(1)} KB). Kích thước tối đa là 500 KB.`);
            recordStatus.textContent = "❌ File quá lớn. Vui lòng ghi âm ngắn hơn.";
            sendCommentButton.disabled = false;
            return;
        }

        sendCommentButton.disabled = true;
        recordStatus.textContent = "Đang tải lên Supabase, vui lòng chờ...";
        let audioURL = null;
        let audioPath = null;
        
        const safeSymbolName = getSafeSymbolName(currentSymbol); 

        // [MỚI] Ghi âm LẠI cho CÙNG 1 ký tự phiên âm: ghi nhớ trước các bản ghi âm CŨ của CHÍNH
        // học viên này cho ký tự này, để dọn đi SAU KHI bản mới gửi thành công (không dọn trước,
        // để nếu bước gửi bản mới bị lỗi thì học viên không bị mất trắng bản ghi âm cũ).
        let oldRowsToClean = [];
        try {
            const { data: oldRows, error: oldRowsErr } = await sb
                .from('comments')
                .select('id, audio_url')
                .eq('symbol', currentSymbol)
                .eq('user_id', currentUserId)
                .not('audio_url', 'is', null);
            // [SỬA LỖI] Trước đây không kiểm tra "error" ở bước này — nếu bị lỗi (mạng, RLS...)
            // sẽ ÂM THẦM bỏ qua việc dọn bản cũ mà không ai biết, khiến bản ghi âm cũ tích tụ dần
            // theo thời gian dù có logic tự dọn. Giờ ghi log rõ ràng để dễ phát hiện nếu tái diễn.
            if (oldRowsErr) throw oldRowsErr;
            oldRowsToClean = oldRows || [];
        } catch (e) {
            console.error('Lỗi khi tìm bản ghi âm phiên âm cũ để dọn (KHÔNG chặn việc gửi bản ghi âm mới, nhưng bản cũ có thể chưa được dọn):', e.message);
        }

        try {
            const fileExt = extFromAudioMime(recordedAudioMime);
            const uniqueFileName = `${currentUserId.substring(0, 8)}_${Date.now()}.${fileExt}`; 
            audioPath = `${safeSymbolName}/${uniqueFileName}`; 
            
            // 1. Tải file lên Storage
            const { error: uploadError } = await sb.storage
                .from(AUDIO_BUCKET_NAME)
                .upload(audioPath, recordedAudioBlob, {
                    cacheControl: '3600',
                    upsert: false,
                    contentType: recordedAudioMime || 'audio/webm'
                });

            if (uploadError) throw uploadError;

            // Lấy URL công khai
            const supabaseRef = SUPABASE_URL.split('://')[1].split('.')[0]; 
            audioURL = `https://${supabaseRef}.supabase.co/storage/v1/object/public/${AUDIO_BUCKET_NAME}/${audioPath}`;

            if (!audioURL || audioURL.includes('null')) {
                throw new Error("Lỗi: Không thể xây dựng URL hợp lệ.");
            }

            // 2. Chèn URL vào DB
            const { error: dbError } = await sb
                .from('comments')
                .insert([
                    { 
                        symbol: currentSymbol, 
                        audio_url: audioURL,
                        user_id: currentUserId, 
                        created_at: new Date().toISOString()
                    }
                ]);

            if (dbError) throw dbError;

            recordStatus.textContent = "Gửi thành công!";
            resetCommentForm();

            // [MỚI] Bản mới đã gửi thành công — giờ mới dọn các bản ghi âm CŨ (đã ghi nhớ ở
            // trên) của CHÍNH học viên này cho CÙNG ký tự này: xóa cả dòng trong bảng "comments"
            // lẫn file trong Storage, để chỉ còn đúng 1 bản ghi âm đang hoạt động — tránh dồn
            // nhiều bản cũ gây rối và làm sai trạng thái "đã hoàn thành / chưa hoàn thành".
            if (oldRowsToClean.length) {
                try {
                    const oldPaths = oldRowsToClean
                        .map(r => {
                            const marker = `/public/${AUDIO_BUCKET_NAME}/`;
                            const idx = (r.audio_url || '').indexOf(marker);
                            return idx !== -1 ? r.audio_url.substring(idx + marker.length) : null;
                        })
                        .filter(Boolean);
                    if (oldPaths.length) await sb.storage.from(AUDIO_BUCKET_NAME).remove(oldPaths);
                    await sb.from('comments').delete().in('id', oldRowsToClean.map(r => r.id));
                } catch (cleanupErr) {
                    console.error('Lỗi khi dọn bản ghi âm cũ (không ảnh hưởng bản MỚI vừa gửi):', cleanupErr.message);
                }
            }

            loadComments(currentSymbol); 

            // [THÊM MỚI] Đổi màu vàng nhạt nếu chưa được tick hoàn thành — ghi âm vừa gửi luôn
            // đang ở trạng thái "chờ chấm", nên bỏ nền xanh lá/đỏ cũ (nếu ghi âm trước đó của ký
            // tự này đã từng được chấm xong hoặc bị yêu cầu ghi âm lại) để hiện đúng màu vàng.
            const activeSymbolEl = document.querySelector(`.ipa-symbol[data-symbol="${currentSymbol}"]`);
            if (activeSymbolEl && !activeSymbolEl.classList.contains('completed')) {
                activeSymbolEl.classList.remove('graded-done', 'needs-redo');
                activeSymbolEl.classList.add('submitted');
            }

        } catch (err) {
            console.error("Lỗi khi gửi ghi âm (Kiểm tra RLS INSERT và cột user_id trên comments):", err.message);
            recordStatus.textContent = `Gửi thất bại: ${err.message}`;
            sendCommentButton.disabled = false; 
            
            if (audioPath) {
                 sb.storage.from(AUDIO_BUCKET_NAME).remove([audioPath]);
            }
        }
    });

    // 4. HÀM TẢI ghi âm TỪ SUPABASE (Đã bỏ chặn kiểm tra đăng nhập)
    async function loadComments(symbol) {
        
        if (!symbol) return; 

        commentsList.innerHTML = 'Đang tải ghi âm...'; 
        
        // Hiển thị cảnh báo gửi, nhưng vẫn cho phép tải
        if (!currentUserId) {
            commentsList.innerHTML = '<p>Ghi âm đang tải (Vui lòng đăng nhập để gửi).</p>';
        }

        try {
            const { data, error } = await sb
                .from('comments')
                .select('*')
                .eq('symbol', symbol)
                .order('created_at', { ascending: false }); 
            
            if (error) throw error;
            
            commentsList.innerHTML = ''; 
            
            if (data.length === 0) {
                commentsList.innerHTML = '<p>Chưa có ghi âm nào. Practice makes perfect</p>';
                return;
            }

            data.forEach(comment => {
                displayComment(comment);
            });

        } catch (err) {
            console.error("Lỗi khi tải ghi âm:", err.message);
            commentsList.innerHTML = '<p>Không thể tải ghi âm. Kiểm tra RLS SELECT trên comments.</p>';
        }
    }

    // 5. HÀM HIỂN THỊ 1 ghi âm (Đã kiểm tra URL)
    function displayComment(data) {
        const commentDiv = document.createElement('div');
        commentDiv.className = 'comment-item';
        // [MỚI] Gắn id riêng cho từng ghi âm để có thể cuộn/điều hướng thẳng tới đây — dùng
        // bởi bảng thông báo "ghi âm đang chờ chấm" của giảng viên (xem jumpToPendingGradingItem).
        if (data.id !== undefined && data.id !== null) {
            commentDiv.id = 'phonam-comment-' + data.id;
        }

        // [MỚI] Ghi âm nào chưa được giảng viên chấm (cột "graded" trên bảng "comments" — cần
        // chạy file SQL "comments_grading_setup.sql" đi kèm nếu bảng chưa có cột này) sẽ có nền
        // VÀNG + đánh dấu "⏳ Chờ chấm". Khi giảng viên chấm xong có 2 khả năng (cột "is_correct"
        // — xem file SQL "comments_teacher_feedback_setup.sql" đi kèm):
        // - is_correct = false: giảng viên để lại bình luận yêu cầu học viên GHI ÂM LẠI -> nền ĐỎ
        // - is_correct = true (hoặc null với dữ liệu cũ trước khi có cột này): đã chấm đúng/hoàn
        //   thành -> nền XANH LÁ
        const isPendingGrading = !!data.audio_url && !data.graded;
        const isNeedsRedo = !!data.audio_url && !!data.graded && data.is_correct === false;
        if (data.audio_url) {
            commentDiv.classList.add(
                isPendingGrading ? 'comment-item-pending-grading' :
                isNeedsRedo ? 'comment-item-needs-redo' :
                'comment-item-graded'
            );
        }

        // [MỚI] Hàng đầu: tên người gửi + nhãn trạng thái chấm + nút xóa theo quyền sở hữu/RLS
        const headerRow = document.createElement('div');
        headerRow.className = 'comment-header-row';

        const senderInfo = document.createElement('div');
        senderInfo.className = 'comment-sender';
        
        let senderDisplay = 'Ẩn danh';
        if (data.user_id) {
             senderDisplay = `Người dùng: ID ${data.user_id.substring(0, 8)}...`; 
        }
        senderInfo.textContent = senderDisplay;
        headerRow.appendChild(senderInfo);

        // [MỚI] Nhãn "⏳ Chờ chấm" / "🔴 Cần ghi âm lại" / "✅ Đã chấm" — chỉ hiện với ghi âm
        // (không hiện với ghi chú chữ)
        let gradeTag = null;
        let undoGradeBtn = null;
        if (data.audio_url) {
            gradeTag = document.createElement('span');
            if (isPendingGrading) {
                gradeTag.className = 'phonam-grade-tag phonam-grade-tag-pending';
                gradeTag.textContent = '⏳ Chờ chấm';
            } else if (isNeedsRedo) {
                gradeTag.className = 'phonam-grade-tag phonam-grade-tag-needs-redo';
                gradeTag.textContent = '🔴 Cần ghi âm lại';
            } else {
                gradeTag.className = 'phonam-grade-tag phonam-grade-tag-done';
                gradeTag.textContent = '✅ Đã chấm';
            }
            headerRow.appendChild(gradeTag);
            // [MỚI] Ghi âm đã chấm xong rồi -> hiện nút "↺ Chấm lại" phòng khi giảng viên lỡ
            // bấm nhầm Đúng/Sai. Không hiện lúc còn "Chờ chấm" (lúc đó đã có sẵn 2 nút chấm rồi).
            if (isTeacher && !isPendingGrading) addUndoGradeButton();
        }

        // [MỚI] Nút "↺ Chấm lại" — bấm vào sẽ đưa ghi âm về trạng thái "Chờ chấm" (xoá is_correct
        // vừa chấm) và hiện lại khung 2 nút Đúng/Cần ghi âm lại để giảng viên chấm lại từ đầu.
        // Tách thành hàm riêng vì cần gọi được cả lúc hiển thị ban đầu (ghi âm đã có sẵn trạng
        // thái chấm) lẫn ngay sau khi vừa chấm xong trong phiên hiện tại (xem renderReviewBox).
        function addUndoGradeButton() {
            if (undoGradeBtn) return; // đã có sẵn rồi, tránh tạo trùng
            undoGradeBtn = document.createElement('button');
            undoGradeBtn.type = 'button';
            undoGradeBtn.className = 'phonam-undo-grade-btn';
            undoGradeBtn.title = 'Hoàn tác lượt chấm trước đó để chấm lại';
            undoGradeBtn.textContent = '↺ Chấm lại';
            undoGradeBtn.style.marginLeft = '6px';
            undoGradeBtn.addEventListener('click', async () => {
                if (!confirm('Chấm lại ghi âm này? Trạng thái sẽ quay về "Chờ chấm" để bạn chọn lại Đúng/Sai.')) return;
                undoGradeBtn.disabled = true;
                undoGradeBtn.textContent = 'Đang hoàn tác...';
                try {
                    const { error } = await sb
                        .from('comments')
                        .update({ graded: false, is_correct: null, graded_at: null, graded_by: null })
                        .eq('id', data.id);
                    if (error) throw error;

                    data.graded = false;
                    data.is_correct = null;

                    commentDiv.classList.remove('comment-item-graded', 'comment-item-needs-redo');
                    commentDiv.classList.add('comment-item-pending-grading');
                    if (gradeTag) {
                        gradeTag.className = 'phonam-grade-tag phonam-grade-tag-pending';
                        gradeTag.textContent = '⏳ Chờ chấm';
                    }
                    undoGradeBtn.remove();
                    undoGradeBtn = null;
                    renderReviewBox();
                    if (typeof refreshPhoneticsGradingBadge === 'function') refreshPhoneticsGradingBadge({ notify: false });
                } catch (err) {
                    console.error('Lỗi khi hoàn tác chấm ghi âm (kiểm tra cột "graded"/"is_correct" trên bảng "comments"):', err.message);
                    alert(`Không thể hoàn tác: ${err.message}`);
                    if (undoGradeBtn) {
                        undoGradeBtn.disabled = false;
                        undoGradeBtn.textContent = '↺ Chấm lại';
                    }
                }
            });
            headerRow.appendChild(undoGradeBtn);
        }

        // [MỚI] Nút xóa ghi âm — Supabase RLS chỉ cho chủ bản ghi hoặc giáo viên xóa
        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'comment-delete-btn';
        deleteBtn.title = 'Xóa ghi âm của bạn hoặc bản ghi được phép quản lý';
        deleteBtn.textContent = '🗑️';
        deleteBtn.addEventListener('click', async () => {
            if (!canDeleteOwnOrTeacherRecord(data.user_id)) {
                alert('Bạn chỉ có thể xóa ghi âm do chính mình gửi.');
                return;
            }
            if (!confirm('Bạn có chắc muốn xóa ghi âm này? Hành động này không thể hoàn tác.')) return;

            deleteBtn.disabled = true;
            try {
                if (data.id === undefined || data.id === null) {
                    throw new Error('Không tìm thấy ID của ghi âm này trong dữ liệu trả về (kiểm tra bảng "comments" có cột "id" không).');
                }

                // [SỬA LỖI] Thêm .select() để biết CHÍNH XÁC có bao nhiêu dòng thực sự bị xóa.
                // Nếu bảng "comments" chưa có policy RLS cho phép DELETE, Supabase sẽ KHÔNG
                // báo lỗi — request vẫn trả về "thành công" nhưng không xóa được dòng nào cả
                // (0 dòng khớp theo RLS). Đây chính là lý do ghi âm "xóa xong" vẫn hiện lại
                // y nguyên sau khi tải lại trang: trước đây code không kiểm tra số dòng trả
                // về nên vẫn xóa trên giao diện dù dữ liệu gốc trên Supabase chưa hề mất.
                const { data: deletedRows, error: delError } = await sb
                    .from('comments')
                    .delete()
                    .eq('id', data.id)
                    .select();

                if (delError) throw delError;

                if (!deletedRows || deletedRows.length === 0) {
                    throw new Error('Xóa không thành công do thiếu quyền (RLS): hãy thêm policy DELETE cho bảng "comments" trên Supabase, nếu không ghi âm sẽ tiếp tục hiện lại sau khi tải lại trang.');
                }

                // Xóa luôn file audio trong Storage (nếu có) để không tồn file rác
                if (data.audio_url) {
                    const marker = `/public/${AUDIO_BUCKET_NAME}/`;
                    const idx = data.audio_url.indexOf(marker);
                    if (idx !== -1) {
                        const storagePath = data.audio_url.substring(idx + marker.length);
                        sb.storage.from(AUDIO_BUCKET_NAME).remove([storagePath]);
                    }
                }

                commentDiv.remove();
            } catch (err) {
                console.error('Lỗi khi xóa ghi âm (kiểm tra RLS DELETE trên bảng comments):', err.message);
                alert(`Xóa thất bại: ${err.message}`);
                deleteBtn.disabled = false;
            }
        });
        headerRow.appendChild(deleteBtn);

        commentDiv.appendChild(headerRow);


        // [MỚI] Bình luận/nhận xét của giảng viên cho ghi âm này — học viên (và mọi người xem
        // ký tự này) đều thấy được, hiển thị ngay dưới tên người gửi.
        if (data.text && data.text.trim() !== "") {
            const textEl = document.createElement('p');
            textEl.className = 'phonam-feedback-text';
            textEl.textContent = (data.audio_url ? '💬 Giảng viên: ' : '') + data.text;
            commentDiv.appendChild(textEl);
        }

        // [QUAN TRỌNG] Logic hiển thị audio
        // [QUAN TRỌNG] Logic hiển thị audio (Có kiểm soát Egress)
        if (data.audio_url) {
            const audioEl = document.createElement('audio');
            audioEl.controls = true;
            audioEl.src = data.audio_url; // Giữ tạm URL public để trình duyệt render cái khung audio
            audioEl.preload = "none";     // Chặn tải file trước khi bấm Play
            
            audioEl.addEventListener('play', async (e) => {
                // Nếu file chưa được xác thực Signed URL
                if (!audioEl.dataset.loaded) {
                    e.preventDefault(); // Chặn việc phát nhạc
                    audioEl.pause();    // Dừng ngay lập tức
                    try {
                        const { data: { session } } = await sb.auth.getSession();
                        const resp = await fetch(`${SUPABASE_URL}/functions/v1/get-secure-media`, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'Authorization': `Bearer ${session.access_token}`,
                                'apikey': SUPABASE_ANON_KEY
                            },
                            body: JSON.stringify({ publicUrl: data.audio_url })
                        });
                        const result = await resp.json();
                        
                        if (!resp.ok) throw new Error(result.error);
                        
                        // Nếu server trả về cảnh báo (50% hoặc 75%), hiện thông báo cho học viên
                        if (result.warning) {
                            if (window.vocabTap && window.vocabTap.toast) {
                                window.vocabTap.toast('⚠️ ' + result.warning, 'warning');
                            } else {
                                alert(result.warning);
                            }
                        }

                        // Thay link cũ bằng Signed URL an toàn và tự động phát
                        audioEl.src = result.signedUrl;
                        audioEl.dataset.loaded = 'true'; // Đánh dấu là đã xác thực
                        audioEl.play();
                    } catch (err) {
                        alert(err.message); // Hiển thị lỗi nếu hết 100% dung lượng
                    }
                } else {
                    // [MỚI] Khi bấm nghe ghi âm này, tự động phát luôn video hướng dẫn phát âm
                    // (Chỉ chạy khi audio đã được load thành công qua bước kiểm duyệt)
                    if (currentVideoSrc && !videoManuallyPaused) {
                        vimeoPlayerContainer.classList.remove('video-hidden');
                        loadOrUpdateIframe(currentVideoSrc, '1');
                        videoPlaceholder.style.display = 'none';
                        videoPlayBtn.disabled = true;
                        videoPauseBtn.disabled = false;
                    }
                }
            });
            
            // Kiểm tra URL có bị hỏng không (tùy chọn)
            if (data.audio_url.length > 5) {
                commentDiv.appendChild(audioEl);
            } else {
                 // Ghi nhận lỗi hiển thị audio
                 const errorEl = document.createElement('div');
                 errorEl.textContent = "(Lỗi: URL ghi âm bị hỏng)";
                 errorEl.style.color = 'red';
                 commentDiv.appendChild(errorEl);
            }
        }

        if (data.created_at) { 
            const timeEl = document.createElement('div');
            timeEl.className = 'comment-timestamp';
            timeEl.textContent = new Date(data.created_at).toLocaleString("vi-VN");
            commentDiv.appendChild(timeEl);
        }

        // [MỚI] Chỉ giảng viên mới thấy khung này — nghe ghi âm xong thì:
        // - Nếu SAI: bắt buộc gõ nhận xét rồi bấm "Cần ghi âm lại" -> lưu nhận xét (cột "text",
        //   học viên sẽ thấy được) + is_correct = false -> ô phiên âm của học viên đó chuyển ĐỎ,
        //   cần ghi âm lại. Học viên ghi âm lại thì lại quay về trạng thái "chờ chấm" (vàng); nếu
        //   giảng viên nghe vẫn còn sai thì lặp lại bước này (bình luận tiếp).
        // - Nếu ĐÚNG: bấm "Đúng - Hoàn thành" (nhận xét không bắt buộc) -> is_correct = true ->
        //   ô phiên âm của học viên đó chuyển XANH LÁ.
        // ⚠️ CẦN CHẠY FILE SQL "comments_teacher_feedback_setup.sql" ĐI KÈM trên Supabase trước
        // (để tạo cột "is_correct" trên bảng "comments", cùng cột "text" nếu bảng chưa có sẵn).
        // [MỚI] Khung chấm (nhận xét + 2 nút Đúng/Cần ghi âm lại) — tách thành hàm riêng để có
        // thể gọi lại sau khi giảng viên bấm "↺ Chấm lại" (undo) ở trên, chứ không chỉ hiện
        // đúng 1 lần lúc ghi âm còn "Chờ chấm" như trước đây.
        function renderReviewBox() {
            const reviewBox = document.createElement('div');
            reviewBox.className = 'phonam-review-box';

            const feedbackInput = document.createElement('textarea');
            feedbackInput.className = 'phonam-feedback-input';
            feedbackInput.rows = 2;
            feedbackInput.placeholder = 'Nhận xét cho học viên (bắt buộc nếu yêu cầu ghi âm lại)...';
            reviewBox.appendChild(feedbackInput);

            const btnRow = document.createElement('div');
            btnRow.className = 'phonam-review-btn-row';

            const redoBtn = document.createElement('button');
            redoBtn.type = 'button';
            redoBtn.className = 'phonam-redo-btn';
            redoBtn.textContent = '🔴 Cần ghi âm lại';

            const correctBtn = document.createElement('button');
            correctBtn.type = 'button';
            correctBtn.className = 'phonam-mark-graded-btn';
            correctBtn.textContent = '✅ Đúng - Hoàn thành';

            async function submitReview(isCorrect) {
                const feedbackText = feedbackInput.value.trim();
                if (!isCorrect && !feedbackText) {
                    alert('Vui lòng nhập nhận xét để học viên biết cần sửa gì trước khi ghi âm lại.');
                    return;
                }

                redoBtn.disabled = true;
                correctBtn.disabled = true;
                const savingBtn = isCorrect ? correctBtn : redoBtn;
                const savingLabel = savingBtn.textContent;
                savingBtn.textContent = 'Đang lưu...';

                try {
                    const updatePayload = {
                        graded: true,
                        graded_at: new Date().toISOString(),
                        graded_by: currentUserId,
                        is_correct: isCorrect
                    };
                    if (feedbackText) updatePayload.text = feedbackText;

                    const { error } = await sb
                        .from('comments')
                        .update(updatePayload)
                        .eq('id', data.id);
                    if (error) throw error;

                    data.graded = true;
                    data.is_correct = isCorrect;
                    if (feedbackText) data.text = feedbackText;

                    // [MỚI] Giảng viên duyệt ĐÚNG -> tự động tick "hoàn thành" ký tự này cho
                    // học viên luôn (bảng ipa_completions), để "Thành tựu → Bảng phiên âm" của
                    // học viên tăng ngay lập tức, không cần học viên tự tay tick lại. Trước đây
                    // 2 bảng này không liên thông nên duyệt đúng rồi mà thành tựu vẫn không tăng.
                    if (isCorrect && data.user_id && data.symbol) {
                        try {
                            const { error: compErr } = await sb.from('ipa_completions').upsert({
                                user_id: data.user_id,
                                symbol: data.symbol,
                                completed: true,
                                updated_at: new Date().toISOString()
                            }, { onConflict: 'user_id,symbol' });
                            if (compErr) console.error('Lỗi khi tự động tick hoàn thành sau khi duyệt đúng:', compErr.message);
                        } catch (compErrEx) {
                            console.error('Lỗi ngoại lệ khi tự động tick hoàn thành sau khi duyệt đúng:', compErrEx.message);
                        }
                    }

                    commentDiv.classList.remove('comment-item-pending-grading');
                    commentDiv.classList.add(isCorrect ? 'comment-item-graded' : 'comment-item-needs-redo');

                    if (gradeTag) {
                        if (isCorrect) {
                            gradeTag.className = 'phonam-grade-tag phonam-grade-tag-done';
                            gradeTag.textContent = '✅ Đã chấm';
                        } else {
                            gradeTag.className = 'phonam-grade-tag phonam-grade-tag-needs-redo';
                            gradeTag.textContent = '🔴 Cần ghi âm lại';
                        }
                    }

                    if (feedbackText) {
                        let textEl = commentDiv.querySelector('.phonam-feedback-text');
                        if (!textEl) {
                            textEl = document.createElement('p');
                            textEl.className = 'phonam-feedback-text';
                            commentDiv.insertBefore(textEl, headerRow.nextSibling);
                        }
                        textEl.textContent = '💬 Giảng viên: ' + feedbackText;
                    }

                    reviewBox.remove();
                    addUndoGradeButton(); // [MỚI] Vừa chấm xong -> hiện luôn nút "↺ Chấm lại" phòng khi bấm nhầm
                    // Cập nhật lại badge + danh sách "đang chờ chấm" ngay lập tức, không cần toast.
                    if (typeof refreshPhoneticsGradingBadge === 'function') refreshPhoneticsGradingBadge({ notify: false });
                } catch (err) {
                    console.error('Lỗi khi chấm ghi âm (kiểm tra cột "is_correct"/"text" trên bảng "comments" — xem file comments_teacher_feedback_setup.sql):', err.message);
                    alert(`Không thể lưu: ${err.message}`);
                    redoBtn.disabled = false;
                    correctBtn.disabled = false;
                    savingBtn.textContent = savingLabel;
                }
            }

            redoBtn.addEventListener('click', () => submitReview(false));
            correctBtn.addEventListener('click', () => submitReview(true));

            btnRow.appendChild(redoBtn);
            btnRow.appendChild(correctBtn);
            reviewBox.appendChild(btnRow);
            commentDiv.appendChild(reviewBox);
        }
        if (isTeacher && isPendingGrading) renderReviewBox();

        if (data.audio_url || (data.text && data.text.trim() !== "")) {
             commentsList.appendChild(commentDiv);
        }
    }

    // 6. HÀM RESET FORM
    function resetCommentForm() {
        recordingPreview.style.display = 'none';
        recordingPreview.src = '';
        recordStatus.textContent = '';
        
        audioChunks = [];
        recordedAudioBlob = null;
        recordedAudioMime = '';
        
        recordButton.disabled = false;
        stopButton.disabled = true;
        sendCommentButton.disabled = true; 
    }
    
    // --- KHỞI TẠO VÀ TẢI TRẠNG THÁI NGAY LẬP TỨC ---
    // Giữ lại hàm initialLoad nhưng đảm bảo nó được gọi.
    async function initialLoad() {
        const { data: { session } } = await sb.auth.getSession();
        handleSessionChange(session);
    }

    // --- LOGIC TAB/SWIPE NGANG (MOBILE) ---
    const tabButtons = document.querySelectorAll('.tab-button');
    const ipaTabsContainer = document.querySelector('.ipa-tabs-container');
    const ipaTabContents = document.querySelectorAll('.ipa-tab-content');

    function activateTab(targetId) {
        tabButtons.forEach(btn => btn.classList.remove('active'));
        ipaTabContents.forEach(content => content.classList.remove('active'));

        const activeButton = document.querySelector(`.tab-button[data-target="${targetId}"]`);
        const activeContent = document.getElementById(targetId);

        if (activeButton) activeButton.classList.add('active');
        if (activeContent) activeContent.classList.add('active');
        
        // Cuộn ngang container để hiển thị tab tương ứng (Dùng scrollLeft cho hiệu ứng)
        const contentIndex = Array.from(ipaTabContents).findIndex(el => el.id === targetId);
        if (contentIndex !== -1) {
            ipaTabsContainer.scrollLeft = contentIndex * ipaTabsContainer.clientWidth;
        }

        // [MỚI] Ghi nhớ mục đang xem để khôi phục khi tải lại trang
        try {
            localStorage.setItem(IPA_SUBTAB_STORAGE_KEY, targetId);
        } catch (e) { /* bỏ qua nếu localStorage bị chặn */ }
    }

    tabButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            // [MỚI] Dừng mọi audio/video (ghi âm, video hướng dẫn) trước khi chuyển mục
            pauseAllMedia();
            const targetId = e.target.dataset.target;
            activateTab(targetId);
        });
    });
    
    // [CẬP NHẬT] Khôi phục đúng mục đã xem lần trước khi tải lại trang
    // (mặc định là "Nguyên âm đơn" nếu chưa từng chọn)
    let savedIpaSubtab = 'monophthongs';
    try {
        savedIpaSubtab = localStorage.getItem(IPA_SUBTAB_STORAGE_KEY) || 'monophthongs';
    } catch (e) { /* bỏ qua nếu localStorage bị chặn */ }
    activateTab(savedIpaSubtab);
    
    // Chú ý: Hàm loadCompletionStatus đã được cập nhật logic ở trên không cần thay đổi thêm gì.

    // --- KẾT THÚC LOGIC TAB/SWIPE NGANG ---
    // Gọi hàm initialLoad để kiểm tra session ngay khi DOMContentLoaded
// --- LỊCH HỌC: biến và logic nằm thẳng trong DOMContentLoaded đầu tiên ---
    let isAdmin = false;
    let isDragging = false;
    let dragMode = null;
    let dragTouchedCells = [];   // các ô .slot vừa được bật 'available' trong lượt kéo hiện tại
    let scheduleBlocks = [];     // { id, day, times:[...], note } - các vùng đã gộp + ghi chú

    // Mở chế độ chỉnh sửa lịch — quyền giảng viên được xác thực bằng phiên Supabase.
    window.xuLyMoKhoa = function() {
        if (!requireTeacherAccess()) return;
        if (isAdmin) { alert("Bảng đã được mở khóa rồi!"); return; }
        isAdmin = true;
        const grid = document.getElementById('schedule-grid');
        const badge = document.getElementById('status-badge');
        if (grid) grid.classList.remove('locked');
        if (badge) { badge.textContent = "ĐANG CHẾ ĐỘ CHỈNH SỬA"; badge.className = "status-badge unlocked-msg"; }
        alert("Đã mở khóa! Kéo để tô một vùng, thả chuột ra sẽ được hỏi ghi chú (VD: tên lớp/nhóm) rồi email học viên (có thể nhập nhiều email cách nhau bằng dấu phẩy để giao 1 khung giờ cho cả nhóm). Chạm vào một vùng đã tô để sửa/xoá ghi chú.");
    };

    // Lưu lịch — RLS cũng bắt buộc JWT thuộc tài khoản giáo viên.
    window.xuLyLuuLich = async function() {
        if (!requireTeacherAccess()) return;
        if (!isAdmin) { alert("Vui lòng mở khóa trước!"); return; }
        const payload = scheduleBlocks.map(b => ({ day: b.day, times: b.times, note: b.note || '', studentEmails: b.studentEmails || [] }));
        const { error } = await sb.from('schedule_data').upsert({ id: 1, slots: payload });
        if (error) alert("Lỗi lưu: " + error.message);
        else alert("Đã lưu lịch thành công!");
    };

    // Tạo bảng lịch
    (function buildSchedule() {
        const grid = document.getElementById('schedule-grid');
        if (!grid) return;

        // Xóa các ô/khối cũ nếu có (giữ lại 8 ô .header)
        Array.from(grid.querySelectorAll('.slot, .time-cell, .schedule-block')).forEach(el => el.remove());

        // Gán vị trí cố định cho các ô tiêu đề (grid tường minh) để không bị xáo trộn
        // khi sau này ta chèn thêm các khối .schedule-block có vị trí tường minh đè lên lưới.
        Array.from(grid.querySelectorAll('.header')).forEach((h, i) => {
            h.style.gridColumn = String(i + 1);
            h.style.gridRow = '1';
        });

        const timeList = [];        // danh sách "HH:MM" theo thứ tự
        const timeRowIndex = {};    // "HH:MM" -> số dòng lưới (grid row line)
        let rowCounter = 2;         // dòng 1 dành cho header

        for (let h = 6; h <= 22; h++) {
            for (let m = 0; m < 60; m += 30) {
                const time = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;
                timeList.push(time);
                timeRowIndex[time] = rowCounter;

                const tc = document.createElement('div');
                tc.className = 'time-cell';
                tc.dataset.time = time; // [MỚI] để có thể truy vấn/ẩn-hiện theo giờ khi thu gọn hàng trống
                tc.textContent = time;
                tc.style.gridColumn = '1';
                tc.style.gridRow = String(rowCounter);
                grid.appendChild(tc);

                for (let d = 0; d < 7; d++) {
                    const slot = document.createElement('div');
                    slot.className = 'slot';
                    slot.dataset.day = d;
                    slot.dataset.time = time;
                    slot.style.gridColumn = String(d + 2);
                    slot.style.gridRow = String(rowCounter);
                    grid.appendChild(slot);
                }
                rowCounter++;
            }
        }

        function cellsOfBlock(block) {
            return block.times
                .map(t => grid.querySelector(`.slot[data-day="${block.day}"][data-time="${t}"]`))
                .filter(Boolean);
        }

        // [MỚI] Tính trước tập các mốc giờ đang bị GỘP lại (không có lịch liên quan đến học viên
        // đang xem, và học viên chưa bấm mở nhóm đó ra) — dùng chung cho cả việc vẽ khối lịch
        // (renderBlock) và việc ẩn/hiện hàng (updateEmptyRowCollapsing) để 2 nơi luôn khớp nhau.
        function computeCollapsedTimes() {
            const collapsedTimes = new Set();
            if (isTeacher) return collapsedTimes; // giảng viên luôn xem đầy đủ, không gộp gì cả

            const occupied = {};
            timeList.forEach(t => { occupied[t] = false; });
            scheduleBlocks.forEach(block => {
            block.times.forEach(t => { occupied[t] = true; }); // có block của bất kỳ ai -> hàng này không thu gọn cả hàng
            });

            let i = 0;
            while (i < timeList.length) {
                if (occupied[timeList[i]]) { i++; continue; }
                let j = i;
                while (j < timeList.length && !occupied[timeList[j]]) j++;
                const run = timeList.slice(i, j);
                const groupKey = `${run[0]}~${run[run.length - 1]}`;
                // Chỉ coi là "đang gộp" khi nhóm có từ 2 khung giờ trở lên VÀ học viên chưa bấm mở
                if (run.length > 1 && !collapsedEmptyGroupsExpanded.has(groupKey)) {
                    run.forEach(t => collapsedTimes.add(t));
                }
                i = j;
            }
            return collapsedTimes;
        }

        // Vẽ 1 khối đã gộp (đè lên các ô .slot tương ứng, gộp thành 1 vùng liền)
        // [MỚI] Màu của ô phụ thuộc vào người đang xem:
        //  - Ô chưa có ghi chú -> luôn mặc định (xanh lá nhạt, chữ nghiêng "Chạm để ghi chú") cho mọi người
        //  - Đang ở chế độ chỉnh sửa (isAdmin) hoặc là giảng viên -> thấy màu trung tính như cũ để dễ quản lý
        //  - Học viên xem (không chỉnh sửa): ô ghi chú gán đúng email của mình -> XANH LÁ
        //  - Học viên xem, ô ghi chú gán cho học viên khác -> XÁM, NHƯNG nếu khung giờ đó đang nằm
        //    trong vùng bị gộp ("Không có lịch — bấm để xem") thì tạm thời không vẽ ở đây; khối sẽ
        //    tự hiện ra khi học viên bấm mở rộng nhóm đó (xem computeCollapsedTimes + redrawBlocks).
        function renderBlock(block, collapsedTimes) {
    const times = block.times.slice().sort();
    block.times = times;
    const startRow = timeRowIndex[times[0]];
    const endRow = timeRowIndex[times[times.length - 1]] + 1;
    if (startRow == null || endRow == null) return;

    const hasNote = block.note && block.note.trim();
    const emailList = Array.isArray(block.studentEmails) ? block.studentEmails.filter(Boolean) : [];
    const isOwn = currentEmail && emailList.some(e => e && e.trim().toLowerCase() === currentEmail.trim().toLowerCase());
    const isOtherStudent = !isAdmin && !isTeacher && hasNote && emailList.length && !isOwn;
    const isHidden = isOtherStudent && !expandedOtherBlocks.has(block.id);

    cellsOfBlock(block).forEach(el => el.classList.add('available'));

    let extraClass = '';
    if (isHidden) {
        extraClass = 'other-hidden';
    } else if (!hasNote) {
        extraClass = 'empty-note';
    } else if (isAdmin || isTeacher) {
        extraClass = '';
    } else if (isOwn) {
        extraClass = 'own-note';
    } else {
        extraClass = 'other-note';
    }

    const div = document.createElement('div');
    div.className = 'schedule-block' + (extraClass ? ' ' + extraClass : '');
    div.dataset.blockId = block.id;
    div.style.gridColumn = String(block.day + 2);
    div.style.gridRow = `${startRow} / ${endRow}`;
    div.textContent = isHidden ? 'Không có lịch (bấm để xem)' : (hasNote ? block.note : 'Chạm để ghi chú');
    div.title = isHidden ? '' : (`${times[0]} - ${times[times.length - 1]}` +
        ((isAdmin || isTeacher) && emailList.length ? `\nHọc viên (${emailList.length}): ${emailList.join(', ')}` : ''));
    div.addEventListener('click', (e) => {
        e.stopPropagation();
        if (isHidden) {
            expandedOtherBlocks.add(block.id);
            redrawBlocks();
            return;
        }
        if (!isAdmin) return;
        editBlock(block);
    });
    grid.appendChild(div);
}

        function redrawBlocks() {
            grid.querySelectorAll('.schedule-block').forEach(el => el.remove());
            grid.querySelectorAll('.slot.available').forEach(el => el.classList.remove('available'));
            const collapsedTimes = computeCollapsedTimes();
            scheduleBlocks.forEach(b => renderBlock(b, collapsedTimes));
            updateEmptyRowCollapsing(); // [MỚI] thu gọn các khung giờ trống (chỉ áp dụng bên học viên)
        }

        // [MỚI] Ghi nhớ các nhóm khung giờ trống mà học viên đã chủ động bấm mở ra xem
        // (để khi vẽ lại lịch — VD sau khi giảng viên sửa 1 ô khác — nhóm đó vẫn giữ trạng thái mở).
        const collapsedEmptyGroupsExpanded = new Set();
        const expandedOtherBlocks = new Set(); // block.id của lịch-học-viên-khác mà người xem đã bấm mở riêng
        // [MỚI] Thu gọn các khung giờ HOÀN TOÀN TRỐNG (không có ô ghi chú nào ở bất kỳ ngày nào
        // trong tuần) thành 1 hàng gọn duy nhất để bảng lịch bên học viên đỡ dài, dễ nhìn tổng
        // quan. Bấm vào hàng gọn đó để mở ra xem chi tiết từng khung giờ trống; khi đã mở, bấm
        // vào ô giờ đầu tiên của nhóm đó để thu gọn lại. Giảng viên (kể cả lúc không chỉnh sửa)
        // luôn thấy đầy đủ mọi hàng để còn kéo-chọn khi cần chỉnh sửa lịch.
        function updateEmptyRowCollapsing() {
            // Dọn dẹp trạng thái của lần thu/mở trước đó trước khi tính lại từ đầu
            grid.querySelectorAll('.row-collapse-summary').forEach(el => el.remove());
            grid.querySelectorAll('.time-cell').forEach(el => {
                el.classList.remove('row-collapse-toggle');
                el.onclick = null;
                el.style.display = '';
            });
            grid.querySelectorAll('.slot').forEach(el => { el.style.display = ''; });

            if (isTeacher) return; // giảng viên luôn xem đầy đủ, không thu gọn

            // [CẬP NHẬT] Hàng chỉ thu gọn khi KHÔNG AI có lịch gì ở khung giờ đó (bất kỳ ngày nào).
            // Việc ẨN RIÊNG từng ô của học viên khác (thành "Không có lịch — bấm để xem") đã được
            // renderBlock() xử lý theo TỪNG Ô, độc lập với việc thu gọn cả hàng ở đây — để tránh vẽ
            // chồng 2 lớp "Không có lịch" (1 theo hàng, 1 theo ô) lên nhau.
            const occupied = {};
            timeList.forEach(t => { occupied[t] = false; });
            scheduleBlocks.forEach(block => {
                block.times.forEach(t => { occupied[t] = true; });
            });

            let i = 0;
            while (i < timeList.length) {
                if (occupied[timeList[i]]) { i++; continue; }
                let j = i;
                while (j < timeList.length && !occupied[timeList[j]]) j++;
                const run = timeList.slice(i, j); // các mốc giờ trống liên tiếp
                const groupKey = `${run[0]}~${run[run.length - 1]}`;

                if (collapsedEmptyGroupsExpanded.has(groupKey)) {
                    // Nhóm này học viên đã bấm mở -> để nguyên các ô, chỉ gắn NÚT thu gọn
                    // vào ô giờ đầu tiên của nhóm để có thể bấm thu gọn lại (xem CSS
                    // .time-cell.row-collapse-toggle để thấy kiểu nút bấm rõ ràng hơn).
                    const startCell = grid.querySelector(`.time-cell[data-time="${run[0]}"]`);
                    if (startCell) {
                        startCell.classList.add('row-collapse-toggle');
                        startCell.title = 'Bấm để thu gọn lại';
                        startCell.onclick = () => {
                            collapsedEmptyGroupsExpanded.delete(groupKey);
                            redrawBlocks();
                        };
                    }
                } else if (run.length > 1) {
                    // Chỉ thu gọn khi có TỪ 2 khung giờ trống liên tiếp trở lên (1 khung lẻ thì
                    // để nguyên cho đỡ rối vì thu gọn 1 hàng cũng không giúp gọn hơn bao nhiêu).
                    run.forEach(t => {
                        grid.querySelectorAll(`.time-cell[data-time="${t}"], .slot[data-time="${t}"]`)
                            .forEach(el => { el.style.display = 'none'; });
                    });
                    const startRow = timeRowIndex[run[0]];
                    const endRow = timeRowIndex[run[run.length - 1]] + 1;
                    const summary = document.createElement('div');
                    summary.className = 'row-collapse-summary';
                    summary.style.gridColumn = '1 / -1';
                    summary.style.gridRow = `${startRow} / ${endRow}`;
                    summary.textContent = `⋯ ${run[0]} - ${run[run.length - 1]} — Không có lịch (bấm để xem) ⋯`;
                    summary.addEventListener('click', () => {
                        collapsedEmptyGroupsExpanded.add(groupKey);
                        redrawBlocks();
                    });
                    grid.appendChild(summary);
                }
                i = j;
            }
        }

        // [MỚI] Cho phép gọi lại việc vẽ lịch (kèm thu/mở hàng trống) từ bên ngoài closure này —
        // dùng khi trạng thái đăng nhập (isTeacher) thay đổi, để cập nhật đúng chế độ xem.
        window.__lichHocRedraw = redrawBlocks;

        // Sửa/xoá ghi chú của 1 vùng đã gộp
        // [MỚI] Sau khi đặt ghi chú, hỏi thêm email tài khoản học viên sở hữu ô này
        // (dùng để tô đúng màu xanh lá khi chính học viên đó xem lịch, màu xám cho học viên khác).
        function editBlock(block) {
            const result = prompt(
                "Ghi chú cho khung giờ này (VD: tên học viên) — xoá hết chữ rồi bấm OK để bỏ gộp vùng này:",
                block.note || ''
            );
            if (result === null) return; // bấm Huỷ -> giữ nguyên
            if (result.trim() === '') {
                if (confirm("Xoá vùng đã gộp này khỏi lịch?")) {
                    scheduleBlocks = scheduleBlocks.filter(b => b.id !== block.id);
                    redrawBlocks();
                }
                return;
            }
            block.note = result.trim();

            const emailResult = prompt(
                "Email tài khoản của (các) học viên sở hữu khung giờ này — cách nhau bằng dấu phẩy nếu giao cho nhiều học viên (để hệ thống tô đúng màu xanh lá khi (các) học viên đó xem lịch; để trống nếu không cần gán):",
                (block.studentEmails || []).join(', ')
            );
            if (emailResult !== null) {
                block.studentEmails = emailResult.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
            }

            redrawBlocks();
        }

        // [MỚI] Đặt lại tất cả các ô/vùng ĐANG CHƯA CÓ GHI CHÚ về mặc định (nền trắng):
        // tức là xoá hẳn các vùng đã tô nhưng chưa từng được ghi chú ra khỏi lịch,
        // trả các ô .slot bên dưới về màu nền trắng mặc định (bỏ class 'available').
        window.xuLyDatLaiOTrong = function() {
            if (!isAdmin) { alert("Vui lòng mở khóa trước!"); return; }
            const emptyIds = new Set(
                scheduleBlocks.filter(b => !b.note || !b.note.trim()).map(b => b.id)
            );
            if (!emptyIds.size) { alert("Không có ô nào đang trống ghi chú."); return; }
            if (!confirm(`Đặt lại ${emptyIds.size} vùng chưa có ghi chú về mặc định (nền trắng)? Các vùng này sẽ bị xoá khỏi lịch.`)) return;
            scheduleBlocks = scheduleBlocks.filter(b => !emptyIds.has(b.id));
            redrawBlocks();
            alert("Đã đặt lại xong! Đừng quên bấm 'Lưu lịch' để lưu thay đổi lên hệ thống.");
        };

        // Khi thả chuột/tay ra sau khi tô: gộp các ô vừa tô (theo từng ngày, từng vùng liền kề) thành khối + hỏi ghi chú
        function finishDrag() {
            isDragging = false;
            dragMode = null;
            const touched = dragTouchedCells;
            dragTouchedCells = [];
            if (!touched.length) return;

            const byDay = {};
            touched.forEach(el => {
                const d = el.dataset.day;
                (byDay[d] = byDay[d] || []).push(el.dataset.time);
            });

            Object.keys(byDay).forEach(d => {
                const times = [...new Set(byDay[d])].sort();
                let runStart = 0;
                for (let i = 1; i <= times.length; i++) {
                    const prevIdx = timeList.indexOf(times[i - 1]);
                    const curIdx = i < times.length ? timeList.indexOf(times[i]) : -1;
                    if (curIdx !== prevIdx + 1) {
                        const runTimes = times.slice(runStart, i);
                        const dayLabel = grid.querySelectorAll('.header')[Number(d) + 1]?.textContent || '';
                        const note = prompt(
                            `Ghi chú cho ${dayLabel} ${runTimes[0]} - ${runTimes[runTimes.length - 1]} (VD: tên học viên):`, ''
                        );
                        if (note === null) {
                            // Huỷ -> bỏ tô các ô vừa chọn trong vùng này
                            runTimes.forEach(t => {
                                const el = grid.querySelector(`.slot[data-day="${d}"][data-time="${t}"]`);
                                if (el) el.classList.remove('available');
                            });
                        } else {
                            // [MỚI] Nếu có ghi chú, hỏi thêm email (các) học viên sở hữu ô này để tô đúng màu.
                            // Có thể nhập nhiều email cách nhau bằng dấu phẩy để giao 1 khung giờ cho cả nhóm.
                            let studentEmails = [];
                            if (note.trim()) {
                                const emailInput = prompt(
                                    "Email tài khoản của (các) học viên sở hữu khung giờ này — cách nhau bằng dấu phẩy nếu giao cho nhiều học viên (để tô đúng màu xanh lá khi (các) học viên đó xem lịch; để trống nếu không cần gán):", ''
                                );
                                studentEmails = (emailInput || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
                            }
                            scheduleBlocks.push({
                                id: `b-${d}-${runTimes[0]}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                                day: Number(d),
                                times: runTimes,
                                note: note.trim(),
                                studentEmails
                            });
                        }
                        runStart = i;
                    }
                }
            });
            redrawBlocks();
        }

        function paint(el) {
            if (!isAdmin || !el || !el.classList.contains('slot')) return;
            if (dragMode === 'add') {
                if (!el.classList.contains('available')) {
                    el.classList.add('available');
                    dragTouchedCells.push(el);
                }
            } else if (dragMode === 'remove') {
                el.classList.remove('available');
            }
        }

        // Mouse drag
        grid.addEventListener('dragstart', e => e.preventDefault());
        grid.addEventListener('mousedown', e => {
            if (!isAdmin || !e.target.classList.contains('slot')) return;
            e.preventDefault();
            isDragging = true;
            dragTouchedCells = [];
            dragMode = e.target.classList.contains('available') ? 'remove' : 'add';
            paint(e.target);
        });
        window.addEventListener('mousemove', e => {
            if (!isDragging) return;
            paint(document.elementFromPoint(e.clientX, e.clientY));
        });
        window.addEventListener('mouseup', () => { if (isDragging) finishDrag(); });

        // Touch drag
        grid.addEventListener('touchstart', e => {
            if (!isAdmin) return;
            const t = e.touches[0];
            const el = document.elementFromPoint(t.clientX, t.clientY);
            if (!el || !el.classList.contains('slot')) return;
            e.preventDefault();
            isDragging = true;
            dragTouchedCells = [];
            dragMode = el.classList.contains('available') ? 'remove' : 'add';
            paint(el);
        }, { passive: false });
        grid.addEventListener('touchmove', e => {
            if (!isDragging) return;
            e.preventDefault();
            const t = e.touches[0];
            paint(document.elementFromPoint(t.clientX, t.clientY));
        }, { passive: false });
        grid.addEventListener('touchend', () => { if (isDragging) finishDrag(); });

        // Tải dữ liệu đã lưu (tương thích cả dữ liệu cũ dạng {day,time} đơn lẻ chưa gộp)
        sb.rpc('get_my_schedule').then(({ data }) => {
    if (data) {
        // [MỚI] Tương thích ngược: lịch cũ lưu 1 email duy nhất ở "studentEmail" (chuỗi),
        // lịch mới lưu nhiều email ở "studentEmails" (mảng). Ưu tiên mảng mới nếu có.
        scheduleBlocks = data.map((s, i) => {
                    const studentEmails = Array.isArray(s.studentEmails)
                        ? s.studentEmails.filter(Boolean)
                        : (s.studentEmail ? [s.studentEmail] : []);
                    if (s.times) {
                        return { id: `load-${i}`, day: Number(s.day), times: s.times, note: s.note || '', studentEmails };
                    }
                    return { id: `load-${i}`, day: Number(s.day), times: [s.time], note: '', studentEmails };
                });
                redrawBlocks();
            }
        });
    })();
// --- [MỚI] FOLDER "📁 từ vựng" TRONG TAB KIỂM TRA — HỌC VIÊN: mở bài kiểm tra từ vựng
// hàng tuần của chính mình (dựa trên "Kho từ vựng của tôi"); GIẢNG VIÊN: giữ nguyên hành
// vi cũ, mở trang web tham khảo ngoài. Các hàm checkVocabWeeklyTestState()/openVocabWeeklyTest()
// được định nghĩa bên trong khối "LOGIC TIN NGẮN" phía dưới và phơi ra qua window.* (IIFE đó
// chạy đồng bộ ngay khi trang tải, nên tới lúc học viên bấm vào folder này, window.* đã sẵn sàng).
    const vocabTestFolder      = document.getElementById('vocab-test-folder');
    const kiemtraFolderGridTV  = document.getElementById('kiemtra-folder-grid');
    const vocabOwnTestPanel    = document.getElementById('vocab-own-test-panel');
    const vocabOwnTestBackBtn  = document.getElementById('vocab-own-test-back-btn');
    const vocabOwnTestStatusEl = document.getElementById('vocab-own-test-status');

    async function renderVocabOwnTestPanel() {
        if (!vocabOwnTestStatusEl) return;
        vocabOwnTestStatusEl.innerHTML = '<p class="news-loading-msg">Đang kiểm tra...</p>';
        if (typeof window.checkVocabWeeklyTestState !== 'function') {
            vocabOwnTestStatusEl.innerHTML = '<p class="news-empty-msg">Không thể tải bài kiểm tra từ vựng lúc này. Hãy thử tải lại trang.</p>';
            return;
        }
        const status = await window.checkVocabWeeklyTestState();
        if (status.pendingTestId) {
            vocabOwnTestStatusEl.innerHTML = `
                <div class="vocab-weekly-banner" style="margin-top:0;">
                    <span>📝 Bạn có bài kiểm tra từ vựng mới! Ôn lại 20 từ để đánh dấu "đã học" nhé.</span>
                    <button type="button" id="vocab-own-test-start-btn" class="vocab-weekly-start-btn">Làm bài kiểm tra</button>
                </div>`;
            const btn = document.getElementById('vocab-own-test-start-btn');
            if (btn) btn.addEventListener('click', () => window.openVocabWeeklyTest(status.pendingTestId));
        } else if (status.daysUntilNextTest) {
            vocabOwnTestStatusEl.innerHTML = `<p class="kid-hint">✅ Bạn đã hoàn thành bài kiểm tra từ vựng gần đây nhất. Bài tiếp theo sẽ có sau khoảng ${status.daysUntilNextTest} ngày nữa.</p>`;
        } else {
            const size = window.VOCAB_TEST_SIZE || 20;
            vocabOwnTestStatusEl.innerHTML = `<p class="kid-hint">Bạn cần có ít nhất <strong>${size}</strong> từ (tiếng Anh khác nhau) đang "chưa học" trong <strong>Kho từ vựng của tôi</strong> để có bài kiểm tra định kỳ.<br>Hiện tại bạn có <strong>${status.notLearnedCount}/${size}</strong> từ chưa học. Hãy chạm vào nhiều từ hơn khi luyện dịch bài đọc (mục "Tin ngắn") nhé!</p>`;
        }
    }
    function renderVocabOwnTestPanelIfOpen() {
        if (vocabOwnTestPanel && vocabOwnTestPanel.style.display !== 'none') renderVocabOwnTestPanel();
    }
    window.refreshVocabOwnTestPanelIfOpen = renderVocabOwnTestPanelIfOpen; // để đóng bài kiểm tra xong tự cập nhật lại trạng thái ở đây

    if (vocabTestFolder) {
        vocabTestFolder.addEventListener('click', () => {
            if (isTeacher) {
                // Giữ nguyên hành vi cũ cho giảng viên: mở trang web tham khảo ngoài
                window.open("https://www.testlanguages.com/", "_blank");
                return;
            }
            if (kiemtraFolderGridTV) kiemtraFolderGridTV.style.display = 'none';
            if (vocabOwnTestPanel) vocabOwnTestPanel.style.display = 'block';
            renderVocabOwnTestPanel();
        });
    }
    if (vocabOwnTestBackBtn) {
        vocabOwnTestBackBtn.addEventListener('click', () => {
            vocabOwnTestPanel.style.display = 'none';
            if (kiemtraFolderGridTV) kiemtraFolderGridTV.style.display = '';
        });
    }

