    // ===== BẮT ĐẦU: TAB "HƯỚNG DẪN" (cách học / chat cộng đồng / liên hệ admin) =====
    // ===================================================================
    (() => {
        const huongDanTabBtn = document.querySelector('.main-tab-btn[data-main-target="tab-huong-dan"]');
        if (!huongDanTabBtn) return;

        // ---------- 1. ĐIỀU HƯỚNG 3 FOLDER (giống các tab khác) ----------
        const hdFolderGrid = document.getElementById('huongdan-folder-grid');
        const hdPanels = {
            'huongdan-cachhoc-card': document.getElementById('huongdan-cachhoc-panel'),
            'huongdan-chat-card':    document.getElementById('huongdan-chat-panel'),
            'huongdan-admin-card':   document.getElementById('huongdan-admin-panel')
        };

        function hdShowPanel(panel) {
            hdFolderGrid.style.display = 'none';
            Object.values(hdPanels).forEach(p => { if (p) p.style.display = 'none'; });
            if (panel) panel.style.display = '';
            if (panel === hdPanels['huongdan-chat-card']) {
                loadCommunityChat();
                subscribeCommunityChat();
            } else {
                unsubscribeCommunityChat();
            }
        }

        function hdShowGrid() {
            unsubscribeCommunityChat();
            Object.values(hdPanels).forEach(p => { if (p) p.style.display = 'none'; });
            hdFolderGrid.style.display = '';
        }

        Object.keys(hdPanels).forEach(cardId => {
            const card = document.getElementById(cardId);
            if (card) card.addEventListener('click', () => hdShowPanel(hdPanels[cardId]));
        });

        document.querySelectorAll('#tab-huong-dan .huongdan-back-btn').forEach(btn => {
            btn.addEventListener('click', hdShowGrid);
        });

        // [MỚI] Cho phép học viên chủ động xem lại vòng tham quan tương tác (spotlight) bất
        // cứ lúc nào, không giới hạn số lần — dùng lại đúng startOnboardTour() đã có sẵn cho
        // lần tự động đầu tiên (định nghĩa ở khu vực "LOGIC XÁC THỰC" phía trên trong cùng
        // file này). Không đụng tới cờ has_seen_onboarding_tour nên không ảnh hưởng gì tới
        // việc tour có tự hiện lại ở lần đăng nhập sau hay không.
        const replayTourBtn = document.getElementById('huongdan-replay-tour-btn');
        if (replayTourBtn) {
            replayTourBtn.addEventListener('click', () => {
                hdShowGrid(); // đóng panel văn bản lại cho đỡ vướng trước khi tour tự mở dropdown
                startOnboardTour();
            });
        }

        // Nếu rời khỏi tab Hướng dẫn (chuyển sang tab chính khác) thì hủy kết nối realtime chat
        mainTabBtns.forEach(btn => {
            if (btn !== huongDanTabBtn) {
                btn.addEventListener('click', unsubscribeCommunityChat);
            }
        });
        logoutBtn.addEventListener('click', unsubscribeCommunityChat);

        // ---------- 2. KHUNG CHAT CỘNG ĐỒNG (Supabase realtime) ----------
        // Bảng cần tạo trong Supabase: community_chat (id, user_id, email, content, created_at)
        // Xem file community_chat_schema.sql để lấy đúng câu lệnh SQL cần chạy 1 lần trong Supabase SQL Editor.
        const chatMessagesBox = document.getElementById('community-chat-messages');
        const chatInput       = document.getElementById('community-chat-input');
        const chatSendBtn     = document.getElementById('community-chat-send-btn');
        const chatStatus      = document.getElementById('community-chat-status');
        let chatChannel = null;
        let chatLoaded = false;

        function chatFormatTime(iso) {
            try {
                const d = new Date(iso);
                return d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
            } catch (e) { return ''; }
        }

        function chatSenderName(row) {
            if (row.email) return row.email.split('@')[0];
            if (row.user_id) return 'HV_' + row.user_id.substring(0, 6);
            return 'Ẩn danh';
        }

        function chatAppendMessage(row, scroll = true) {
            const emptyMsg = chatMessagesBox.querySelector('.chat-empty-msg');
            if (emptyMsg) emptyMsg.remove();

            const div = document.createElement('div');
            div.className = 'chat-message' + (currentUserId && row.user_id === currentUserId ? ' own' : '');

            const senderEl = document.createElement('div');
            senderEl.className = 'chat-sender';
            senderEl.textContent = chatSenderName(row);
            div.appendChild(senderEl);

            const textEl = document.createElement('div');
            textEl.className = 'chat-text';
            textEl.textContent = row.content;
            div.appendChild(textEl);

            if (row.created_at) {
                const timeEl = document.createElement('div');
                timeEl.className = 'chat-time';
                timeEl.textContent = chatFormatTime(row.created_at);
                div.appendChild(timeEl);
            }

            chatMessagesBox.appendChild(div);
            if (scroll) chatMessagesBox.scrollTop = chatMessagesBox.scrollHeight;
        }

        async function loadCommunityChat() {
            if (chatLoaded) return; // đã tải rồi thì không tải lại mỗi lần mở panel
            chatMessagesBox.innerHTML = '<p class="chat-empty-msg">Đang tải tin nhắn...</p>';
            chatStatus.textContent = '';

            const { data, error } = await sb
                .from('community_chat')
                .select('*')
                .order('created_at', { ascending: true })
                .limit(200);

            if (error) {
                chatMessagesBox.innerHTML = '';
                chatStatus.textContent = '⚠️ Chưa tải được chat (' + error.message + '). Bạn đã chạy file community_chat_schema.sql trong Supabase SQL Editor chưa?';
                return;
            }

            chatMessagesBox.innerHTML = '';
            if (!data || data.length === 0) {
                chatMessagesBox.innerHTML = '<p class="chat-empty-msg">Chưa có tin nhắn nào. Hãy là người đầu tiên trao đổi nhé!</p>';
            } else {
                data.forEach(row => chatAppendMessage(row, false));
                chatMessagesBox.scrollTop = chatMessagesBox.scrollHeight;
            }
            chatLoaded = true;
        }

        function subscribeCommunityChat() {
            if (chatChannel) return;
            chatChannel = sb
                .channel('community-chat-channel')
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'community_chat' }, payload => {
                    if (payload.new) chatAppendMessage(payload.new, true);
                })
                .subscribe();
        }

        function unsubscribeCommunityChat() {
            if (chatChannel) { sb.removeChannel(chatChannel); chatChannel = null; }
        }
        window.unsubscribeCommunityChat = unsubscribeCommunityChat; // để có thể gọi từ ngoài nếu cần

        async function chatSendMessage() {
            const content = chatInput.value.trim();
            if (!content) return;
            if (!currentUserId) {
                chatStatus.textContent = 'Vui lòng đăng nhập để gửi tin nhắn.';
                return;
            }
            chatSendBtn.disabled = true;
            chatStatus.textContent = '';

            const { error } = await sb.from('community_chat').insert([{
                user_id: currentUserId,
                email: currentEmail,
                content: content,
                created_at: new Date().toISOString()
            }]);

            chatSendBtn.disabled = false;

            if (error) {
                chatStatus.textContent = 'Gửi thất bại: ' + error.message;
                return;
            }
            chatInput.value = '';
            chatInput.style.height = 'auto';
        }

        if (chatSendBtn) chatSendBtn.addEventListener('click', chatSendMessage);
        if (chatInput) {
            chatInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    chatSendMessage();
                }
            });
            // Tự giãn chiều cao ô nhập theo nội dung
            chatInput.addEventListener('input', () => {
                chatInput.style.height = 'auto';
                chatInput.style.height = Math.min(chatInput.scrollHeight, 120) + 'px';
            });
        }

    })();
    // ===== KẾT THÚC TAB "HƯỚNG DẪN" =====

    // ===== TAB "MẤT GỐC" — chuyển đổi Lộ trình phiên âm ⇄ Lộ trình ngữ pháp =====
    (function() {
        const track = document.getElementById('roadmap-track');
        if (!track) return; // Tab chưa render hoặc không tồn tại trên trang này

        const prevBtn = document.getElementById('roadmap-prev-btn');
        const nextBtn = document.getElementById('roadmap-next-btn');
        const tabs = Array.from(document.querySelectorAll('.roadmap-switcher-tab'));
        const dots = Array.from(document.querySelectorAll('#roadmap-dots .roadmap-dot'));
        const pageCount = track.querySelectorAll('.roadmap-page').length;
        let currentPage = 0;

        function renderRoadmapPage(index) {
            currentPage = Math.max(0, Math.min(index, pageCount - 1));
            track.style.transform = `translateX(-${currentPage * 100}%)`;

            tabs.forEach(tab => {
                tab.classList.toggle('active', Number(tab.dataset.roadmapPage) === currentPage);
            });
            dots.forEach(dot => {
                dot.classList.toggle('active', Number(dot.dataset.dot) === currentPage);
            });
            if (prevBtn) prevBtn.disabled = currentPage === 0;
            if (nextBtn) nextBtn.disabled = currentPage === pageCount - 1;
        }

        if (prevBtn) prevBtn.addEventListener('click', () => renderRoadmapPage(currentPage - 1));
        if (nextBtn) nextBtn.addEventListener('click', () => renderRoadmapPage(currentPage + 1));
        tabs.forEach(tab => {
            tab.addEventListener('click', () => renderRoadmapPage(Number(tab.dataset.roadmapPage)));
        });
        dots.forEach(dot => {
            dot.addEventListener('click', () => renderRoadmapPage(Number(dot.dataset.dot)));
        });

        // Vuốt (swipe) trái/phải trên di động
        let touchStartX = null;
        let touchStartY = null;
        const pagerEl = document.getElementById('roadmap-pager');
        if (pagerEl) {
            pagerEl.addEventListener('touchstart', (e) => {
                touchStartX = e.touches[0].clientX;
                touchStartY = e.touches[0].clientY;
            }, { passive: true });

            pagerEl.addEventListener('touchend', (e) => {
                if (touchStartX === null) return;
                const deltaX = e.changedTouches[0].clientX - touchStartX;
                const deltaY = e.changedTouches[0].clientY - touchStartY;
                touchStartX = null;
                touchStartY = null;
                // Chỉ tính là vuốt ngang khi di chuyển ngang đủ lớn và trội hơn di chuyển dọc
                if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY)) {
                    if (deltaX < 0) renderRoadmapPage(currentPage + 1);
                    else renderRoadmapPage(currentPage - 1);
                }
            }, { passive: true });
        }

        renderRoadmapPage(0);

        // --- Accordion 4 giai đoạn của lộ trình ngữ pháp ---
        const gstageBlocks = Array.from(document.querySelectorAll('.gstage-block'));
        function setGstageBodyHeight(block, open) {
            const body = block.querySelector('.gstage-body');
            if (!body) return;
            body.style.maxHeight = open ? (body.scrollHeight + 'px') : '0px';
        }
        gstageBlocks.forEach(block => {
            const header = block.querySelector('[data-gstage-toggle]');
            if (!header) return;
            // Thiết lập trạng thái ban đầu (giai đoạn 1 mở sẵn)
            setGstageBodyHeight(block, block.classList.contains('open'));

            header.addEventListener('click', () => {
                const isOpen = block.classList.contains('open');
                block.classList.toggle('open', !isOpen);
                setGstageBodyHeight(block, !isOpen);
            });
        });
        // Đảm bảo chiều cao khối đang mở tính đúng sau khi web-font/hình ảnh load xong
        window.addEventListener('load', () => {
            gstageBlocks.forEach(block => {
                if (block.classList.contains('open')) setGstageBodyHeight(block, true);
            });
        });
    })();
    // ===== KẾT THÚC TAB "MẤT GỐC" =====

    // ===== TAB "ĐI LÀM" — chuyển đổi Lộ trình chung ⇄ 4 lộ trình kỹ năng riêng =====
    (function() {
        const track = document.getElementById('worklife-track');
        if (!track) return; // Tab chưa render hoặc không tồn tại trên trang này

        const prevBtn = document.getElementById('worklife-prev-btn');
        const nextBtn = document.getElementById('worklife-next-btn');
        const tabs = Array.from(document.querySelectorAll('.worklife-switcher-tab'));
        const dots = Array.from(document.querySelectorAll('#worklife-dots .worklife-dot'));
        const pageCount = track.querySelectorAll('.roadmap-page').length;
        let currentPage = 0;

        function renderWorklifePage(index) {
            currentPage = Math.max(0, Math.min(index, pageCount - 1));
            track.style.transform = `translateX(-${currentPage * 100}%)`;

            tabs.forEach(tab => {
                tab.classList.toggle('active', Number(tab.dataset.worklifePage) === currentPage);
            });
            dots.forEach(dot => {
                dot.classList.toggle('active', Number(dot.dataset.dot) === currentPage);
            });
            if (prevBtn) prevBtn.disabled = currentPage === 0;
            if (nextBtn) nextBtn.disabled = currentPage === pageCount - 1;
        }

        if (prevBtn) prevBtn.addEventListener('click', () => renderWorklifePage(currentPage - 1));
        if (nextBtn) nextBtn.addEventListener('click', () => renderWorklifePage(currentPage + 1));
        tabs.forEach(tab => {
            tab.addEventListener('click', () => renderWorklifePage(Number(tab.dataset.worklifePage)));
        });
        dots.forEach(dot => {
            dot.addEventListener('click', () => renderWorklifePage(Number(dot.dataset.dot)));
        });

        // Vuốt (swipe) trái/phải trên di động
        let touchStartX = null;
        let touchStartY = null;
        const pagerEl = document.getElementById('worklife-pager');
        if (pagerEl) {
            pagerEl.addEventListener('touchstart', (e) => {
                touchStartX = e.touches[0].clientX;
                touchStartY = e.touches[0].clientY;
            }, { passive: true });

            pagerEl.addEventListener('touchend', (e) => {
                if (touchStartX === null) return;
                const deltaX = e.changedTouches[0].clientX - touchStartX;
                const deltaY = e.changedTouches[0].clientY - touchStartY;
                touchStartX = null;
                touchStartY = null;
                if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY)) {
                    if (deltaX < 0) renderWorklifePage(currentPage + 1);
                    else renderWorklifePage(currentPage - 1);
                }
            }, { passive: true });
        }

        renderWorklifePage(0);
    })();
    // ===== KẾT THÚC TAB "ĐI LÀM" =====

    // ===== TAB "IELTS" — chuyển đổi 4 chặng lộ trình =====
    (function() {
        const track = document.getElementById('ielts-track');
        if (!track) return; // Tab chưa render hoặc không tồn tại trên trang này

        const prevBtn = document.getElementById('ielts-prev-btn');
        const nextBtn = document.getElementById('ielts-next-btn');
        const tabs = Array.from(document.querySelectorAll('.ielts-switcher-tab'));
        const dots = Array.from(document.querySelectorAll('#ielts-dots .ielts-dot'));
        const pageCount = track.querySelectorAll('.roadmap-page').length;
        let currentPage = 0;

        function renderIeltsPage(index) {
            currentPage = Math.max(0, Math.min(index, pageCount - 1));
            track.style.transform = `translateX(-${currentPage * 100}%)`;

            tabs.forEach(tab => {
                tab.classList.toggle('active', Number(tab.dataset.ieltsPage) === currentPage);
            });
            dots.forEach(dot => {
                dot.classList.toggle('active', Number(dot.dataset.dot) === currentPage);
            });
            if (prevBtn) prevBtn.disabled = currentPage === 0;
            if (nextBtn) nextBtn.disabled = currentPage === pageCount - 1;
        }

        if (prevBtn) prevBtn.addEventListener('click', () => renderIeltsPage(currentPage - 1));
        if (nextBtn) nextBtn.addEventListener('click', () => renderIeltsPage(currentPage + 1));
        tabs.forEach(tab => {
            tab.addEventListener('click', () => renderIeltsPage(Number(tab.dataset.ieltsPage)));
        });
        dots.forEach(dot => {
            dot.addEventListener('click', () => renderIeltsPage(Number(dot.dataset.dot)));
        });

        // Vuốt (swipe) trái/phải trên di động
        let touchStartX = null;
        let touchStartY = null;
        const pagerEl = document.getElementById('ielts-pager');
        if (pagerEl) {
            pagerEl.addEventListener('touchstart', (e) => {
                touchStartX = e.touches[0].clientX;
                touchStartY = e.touches[0].clientY;
            }, { passive: true });

            pagerEl.addEventListener('touchend', (e) => {
                if (touchStartX === null) return;
                const deltaX = e.changedTouches[0].clientX - touchStartX;
                const deltaY = e.changedTouches[0].clientY - touchStartY;
                touchStartX = null;
                touchStartY = null;
                if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY)) {
                    if (deltaX < 0) renderIeltsPage(currentPage + 1);
                    else renderIeltsPage(currentPage - 1);
                }
            }, { passive: true });
        }

        renderIeltsPage(0);
    })();
    // ===== KẾT THÚC TAB "IELTS" =====

    // ===== TAB "THI THCS" — chọn khối lớp (Lớp 6/7/8/9) =====
    (function() {
        const gradeTabs = Array.from(document.querySelectorAll('.grade-tab-btn'));
        if (!gradeTabs.length) return;

        const gradePanels = {
            'grade-panel-6': document.getElementById('grade-panel-6'),
            'grade-panel-7': document.getElementById('grade-panel-7'),
            'grade-panel-8': document.getElementById('grade-panel-8'),
            'grade-panel-9': document.getElementById('grade-panel-9'),
        };

        gradeTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const target = tab.dataset.gradeTarget;
                gradeTabs.forEach(t => t.classList.toggle('active', t === tab));
                Object.keys(gradePanels).forEach(key => {
                    const panel = gradePanels[key];
                    if (panel) panel.style.display = (key === target) ? '' : 'none';
                });
            });
        });
    })();
    // ===== KẾT THÚC CHỌN KHỐI LỚP =====

    // ===== KHỐI LỚP 6 — chuyển đổi Tổng quan ⇄ Phiên âm ⇄ Ngữ pháp ⇄ Từ vựng ⇄ Lịch 35 tuần =====
    (function() {
        const track = document.getElementById('g6-track');
        if (!track) return;

        const prevBtn = document.getElementById('g6-prev-btn');
        const nextBtn = document.getElementById('g6-next-btn');
        const tabs = Array.from(document.querySelectorAll('.g6-switcher-tab'));
        const dots = Array.from(document.querySelectorAll('#g6-dots .g6-dot'));
        const pageCount = track.querySelectorAll('.roadmap-page').length;
        let currentPage = 0;

        function renderG6Page(index) {
            currentPage = Math.max(0, Math.min(index, pageCount - 1));
            track.style.transform = `translateX(-${currentPage * 100}%)`;

            tabs.forEach(tab => {
                tab.classList.toggle('active', Number(tab.dataset.g6Page) === currentPage);
            });
            dots.forEach(dot => {
                dot.classList.toggle('active', Number(dot.dataset.dot) === currentPage);
            });
            if (prevBtn) prevBtn.disabled = currentPage === 0;
            if (nextBtn) nextBtn.disabled = currentPage === pageCount - 1;
        }

        if (prevBtn) prevBtn.addEventListener('click', () => renderG6Page(currentPage - 1));
        if (nextBtn) nextBtn.addEventListener('click', () => renderG6Page(currentPage + 1));
        tabs.forEach(tab => {
            tab.addEventListener('click', () => renderG6Page(Number(tab.dataset.g6Page)));
        });
        dots.forEach(dot => {
            dot.addEventListener('click', () => renderG6Page(Number(dot.dataset.dot)));
        });

        // Vuốt (swipe) trái/phải trên di động
        let touchStartX = null;
        let touchStartY = null;
        const pagerEl = document.getElementById('g6-pager');
        if (pagerEl) {
            pagerEl.addEventListener('touchstart', (e) => {
                touchStartX = e.touches[0].clientX;
                touchStartY = e.touches[0].clientY;
            }, { passive: true });

            pagerEl.addEventListener('touchend', (e) => {
                if (touchStartX === null) return;
                const deltaX = e.changedTouches[0].clientX - touchStartX;
                const deltaY = e.changedTouches[0].clientY - touchStartY;
                touchStartX = null;
                touchStartY = null;
                if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY)) {
                    if (deltaX < 0) renderG6Page(currentPage + 1);
                    else renderG6Page(currentPage - 1);
                }
            }, { passive: true });
        }

        renderG6Page(0);
    })();
    // ===== KẾT THÚC KHỐI LỚP 6 =====

    // ===== KHỐI LỚP 8 — chuyển đổi Tổng quan ⇄ Phiên âm ⇄ Ngữ pháp ⇄ Từ vựng =====
    (function() {
        const track = document.getElementById('g8-track');
        if (!track) return;

        const prevBtn = document.getElementById('g8-prev-btn');
        const nextBtn = document.getElementById('g8-next-btn');
        const tabs = Array.from(document.querySelectorAll('.g8-switcher-tab'));
        const dots = Array.from(document.querySelectorAll('#g8-dots .g8-dot'));
        const pageCount = track.querySelectorAll('.roadmap-page').length;
        let currentPage = 0;

        function renderG8Page(index) {
            currentPage = Math.max(0, Math.min(index, pageCount - 1));
            track.style.transform = `translateX(-${currentPage * 100}%)`;

            tabs.forEach(tab => {
                tab.classList.toggle('active', Number(tab.dataset.g8Page) === currentPage);
            });
            dots.forEach(dot => {
                dot.classList.toggle('active', Number(dot.dataset.dot) === currentPage);
            });
            if (prevBtn) prevBtn.disabled = currentPage === 0;
            if (nextBtn) nextBtn.disabled = currentPage === pageCount - 1;
        }

        if (prevBtn) prevBtn.addEventListener('click', () => renderG8Page(currentPage - 1));
        if (nextBtn) nextBtn.addEventListener('click', () => renderG8Page(currentPage + 1));
        tabs.forEach(tab => {
            tab.addEventListener('click', () => renderG8Page(Number(tab.dataset.g8Page)));
        });
        dots.forEach(dot => {
            dot.addEventListener('click', () => renderG8Page(Number(dot.dataset.dot)));
        });

        // Vuốt (swipe) trái/phải trên di động
        let touchStartX = null;
        let touchStartY = null;
        const pagerEl = document.getElementById('g8-pager');
        if (pagerEl) {
            pagerEl.addEventListener('touchstart', (e) => {
                touchStartX = e.touches[0].clientX;
                touchStartY = e.touches[0].clientY;
            }, { passive: true });

            pagerEl.addEventListener('touchend', (e) => {
                if (touchStartX === null) return;
                const deltaX = e.changedTouches[0].clientX - touchStartX;
                const deltaY = e.changedTouches[0].clientY - touchStartY;
                touchStartX = null;
                touchStartY = null;
                if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY)) {
                    if (deltaX < 0) renderG8Page(currentPage + 1);
                    else renderG8Page(currentPage - 1);
                }
            }, { passive: true });
        }

        renderG8Page(0);
    })();
    // ===== KẾT THÚC KHỐI LỚP 8 =====

    // ===== KHỐI LỚP 7 — chuyển đổi Tổng quan ⇄ Phiên âm ⇄ Ngữ pháp ⇄ Từ vựng ⇄ Lịch 35 tuần =====
    (function() {
        const track = document.getElementById('g7-track');
        if (!track) return;

        const prevBtn = document.getElementById('g7-prev-btn');
        const nextBtn = document.getElementById('g7-next-btn');
        const tabs = Array.from(document.querySelectorAll('.g7-switcher-tab'));
        const dots = Array.from(document.querySelectorAll('#g7-dots .g7-dot'));
        const pageCount = track.querySelectorAll('.roadmap-page').length;
        let currentPage = 0;

        function renderG7Page(index) {
            currentPage = Math.max(0, Math.min(index, pageCount - 1));
            track.style.transform = `translateX(-${currentPage * 100}%)`;

            tabs.forEach(tab => {
                tab.classList.toggle('active', Number(tab.dataset.g7Page) === currentPage);
            });
            dots.forEach(dot => {
                dot.classList.toggle('active', Number(dot.dataset.dot) === currentPage);
            });
            if (prevBtn) prevBtn.disabled = currentPage === 0;
            if (nextBtn) nextBtn.disabled = currentPage === pageCount - 1;
        }

        if (prevBtn) prevBtn.addEventListener('click', () => renderG7Page(currentPage - 1));
        if (nextBtn) nextBtn.addEventListener('click', () => renderG7Page(currentPage + 1));
        tabs.forEach(tab => {
            tab.addEventListener('click', () => renderG7Page(Number(tab.dataset.g7Page)));
        });
        dots.forEach(dot => {
            dot.addEventListener('click', () => renderG7Page(Number(dot.dataset.dot)));
        });

        // Vuốt (swipe) trái/phải trên di động
        let touchStartX = null;
        let touchStartY = null;
        const pagerEl = document.getElementById('g7-pager');
        if (pagerEl) {
            pagerEl.addEventListener('touchstart', (e) => {
                touchStartX = e.touches[0].clientX;
                touchStartY = e.touches[0].clientY;
            }, { passive: true });

            pagerEl.addEventListener('touchend', (e) => {
                if (touchStartX === null) return;
                const deltaX = e.changedTouches[0].clientX - touchStartX;
                const deltaY = e.changedTouches[0].clientY - touchStartY;
                touchStartX = null;
                touchStartY = null;
                if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY)) {
                    if (deltaX < 0) renderG7Page(currentPage + 1);
                    else renderG7Page(currentPage - 1);
                }
            }, { passive: true });
        }

        renderG7Page(0);
    })();
    // ===== KẾT THÚC KHỐI LỚP 7 =====

    // ===== KHỐI LỚP 9 — chuyển đổi Tổng quan ⇄ Phiên âm ⇄ Ngữ pháp ⇄ Từ vựng ⇄ Lịch 35 tuần =====
    (function() {
        const track = document.getElementById('g9-track');
        if (!track) return;

        const prevBtn = document.getElementById('g9-prev-btn');
        const nextBtn = document.getElementById('g9-next-btn');
        const tabs = Array.from(document.querySelectorAll('.g9-switcher-tab'));
        const dots = Array.from(document.querySelectorAll('#g9-dots .g9-dot'));
        const pageCount = track.querySelectorAll('.roadmap-page').length;
        let currentPage = 0;

        function renderG9Page(index) {
            currentPage = Math.max(0, Math.min(index, pageCount - 1));
            track.style.transform = `translateX(-${currentPage * 100}%)`;

            tabs.forEach(tab => {
                tab.classList.toggle('active', Number(tab.dataset.g9Page) === currentPage);
            });
            dots.forEach(dot => {
                dot.classList.toggle('active', Number(dot.dataset.dot) === currentPage);
            });
            if (prevBtn) prevBtn.disabled = currentPage === 0;
            if (nextBtn) nextBtn.disabled = currentPage === pageCount - 1;
        }

        if (prevBtn) prevBtn.addEventListener('click', () => renderG9Page(currentPage - 1));
        if (nextBtn) nextBtn.addEventListener('click', () => renderG9Page(currentPage + 1));
        tabs.forEach(tab => {
            tab.addEventListener('click', () => renderG9Page(Number(tab.dataset.g9Page)));
        });
        dots.forEach(dot => {
            dot.addEventListener('click', () => renderG9Page(Number(dot.dataset.dot)));
        });

        // Vuốt (swipe) trái/phải trên di động
        let touchStartX = null;
        let touchStartY = null;
        const pagerEl = document.getElementById('g9-pager');
        if (pagerEl) {
            pagerEl.addEventListener('touchstart', (e) => {
                touchStartX = e.touches[0].clientX;
                touchStartY = e.touches[0].clientY;
            }, { passive: true });

            pagerEl.addEventListener('touchend', (e) => {
                if (touchStartX === null) return;
                const deltaX = e.changedTouches[0].clientX - touchStartX;
                const deltaY = e.changedTouches[0].clientY - touchStartY;
                touchStartX = null;
                touchStartY = null;
                if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY)) {
                    if (deltaX < 0) renderG9Page(currentPage + 1);
                    else renderG9Page(currentPage - 1);
                }
            }, { passive: true });
        }

        renderG9Page(0);
    })();
    // ===== KẾT THÚC KHỐI LỚP 9 =====

    // ===== TAB "THI THPT" — chọn khối lớp (Lớp 10/11/12) =====
    (function() {
        const gradeTabs = Array.from(document.querySelectorAll('.thpt-grade-tab-btn'));
        if (!gradeTabs.length) return;

        const gradePanels = {
            'grade-panel-10': document.getElementById('grade-panel-10'),
            'grade-panel-11': document.getElementById('grade-panel-11'),
            'grade-panel-12': document.getElementById('grade-panel-12'),
        };

        gradeTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const target = tab.dataset.thptGradeTarget;
                gradeTabs.forEach(t => t.classList.toggle('active', t === tab));
                Object.keys(gradePanels).forEach(key => {
                    const panel = gradePanels[key];
                    if (panel) panel.style.display = (key === target) ? '' : 'none';
                });
            });
        });
    })();
    // ===== KẾT THÚC CHỌN KHỐI LỚP (THPT) =====

    // ===== KHỐI LỚP 10 / 11 / 12 — chuyển đổi Tổng quan ⇄ Phiên âm ⇄ Ngữ pháp ⇄ Từ vựng ⇄ Lịch 35 tuần =====
    // Dùng chung 1 hàm khởi tạo cho cả 3 khối lớp (g10 / g11 / g12) vì cấu trúc trang giống hệt nhau.
    function initThptGradePager(prefix) {
        const track = document.getElementById(prefix + '-track');
        if (!track) return;

        const prevBtn = document.getElementById(prefix + '-prev-btn');
        const nextBtn = document.getElementById(prefix + '-next-btn');
        const tabs = Array.from(document.querySelectorAll('.' + prefix + '-switcher-tab'));
        const dots = Array.from(document.querySelectorAll('#' + prefix + '-dots .' + prefix + '-dot'));
        const pageCount = track.querySelectorAll('.roadmap-page').length;
        let currentPage = 0;

        function renderPage(index) {
            currentPage = Math.max(0, Math.min(index, pageCount - 1));
            track.style.transform = `translateX(-${currentPage * 100}%)`;

            tabs.forEach(tab => {
                tab.classList.toggle('active', Number(tab.dataset[prefix + 'Page']) === currentPage);
            });
            dots.forEach(dot => {
                dot.classList.toggle('active', Number(dot.dataset.dot) === currentPage);
            });
            if (prevBtn) prevBtn.disabled = currentPage === 0;
            if (nextBtn) nextBtn.disabled = currentPage === pageCount - 1;
        }

        if (prevBtn) prevBtn.addEventListener('click', () => renderPage(currentPage - 1));
        if (nextBtn) nextBtn.addEventListener('click', () => renderPage(currentPage + 1));
        tabs.forEach(tab => {
            tab.addEventListener('click', () => renderPage(Number(tab.dataset[prefix + 'Page'])));
        });
        dots.forEach(dot => {
            dot.addEventListener('click', () => renderPage(Number(dot.dataset.dot)));
        });

        // Vuốt (swipe) trái/phải trên di động
        let touchStartX = null;
        let touchStartY = null;
        const pagerEl = document.getElementById(prefix + '-pager');
        if (pagerEl) {
            pagerEl.addEventListener('touchstart', (e) => {
                touchStartX = e.touches[0].clientX;
                touchStartY = e.touches[0].clientY;
            }, { passive: true });

            pagerEl.addEventListener('touchend', (e) => {
                if (touchStartX === null) return;
                const deltaX = e.changedTouches[0].clientX - touchStartX;
                const deltaY = e.changedTouches[0].clientY - touchStartY;
                touchStartX = null;
                touchStartY = null;
                if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY)) {
                    if (deltaX < 0) renderPage(currentPage + 1);
                    else renderPage(currentPage - 1);
                }
            }, { passive: true });
        }

        renderPage(0);
    }

    ['g10', 'g11', 'g12'].forEach(initThptGradePager);
    // ===== KẾT THÚC KHỐI LỚP 10 / 11 / 12 =====

// =====================================================================
// ===== BÀI KIỂM TRA RIÊNG (CUSTOM TEST MODULE) ======================
// Giảng viên (lddbaiu@gmail.com) soạn bài kiểm tra riêng cho từng học
// viên: nhiều phần, nhiều dạng câu hỏi, giới hạn thời gian, chống gian
// lận (chụp màn hình / copy / chuyển tab), tự động chấm điểm khi nộp.
// Dữ liệu lưu ở bảng "custom_tests" / "custom_test_submissions" trên
// Supabase — xem file "custom_tests_setup.sql" đi kèm để tạo bảng.
//
// GHI CHÚ QUAN TRỌNG:
// - Trình duyệt KHÔNG có cách nào chặn tuyệt đối việc chụp màn hình ở
//   cấp hệ điều hành (vd Cmd+Shift+4 trên Mac không hề gọi tới trang
//   web). Module này áp dụng mọi biện pháp ngăn chặn khả thi từ phía
//   web (chặn chuột phải/copy/bôi đen, phát hiện phím PrintScreen khi
//   trình duyệt cho phép, phát hiện rời khỏi tab/cửa sổ) và tính đó là
//   "vi phạm" theo đúng yêu cầu, nhưng không thể đảm bảo chặn được
//   100% mọi công cụ chụp màn hình của hệ điều hành.
// =====================================================================
(function initCustomTestModule() {

    const ctestFolderCard   = document.getElementById('ctest-folder-card');
    const kiemtraFolderGrid = document.getElementById('kiemtra-folder-grid');
    const ctestPanel        = document.getElementById('ctest-panel');
    if (!ctestFolderCard || !ctestPanel) return;

    const listView   = document.getElementById('ctest-list-view');
    const editorView = document.getElementById('ctest-editor-view');
    const takeView   = document.getElementById('ctest-take-view');
    const resultView = document.getElementById('ctest-result-view');

    const listContainer = document.getElementById('ctest-list-container');
    const adminBar       = document.getElementById('ctest-admin-bar');
    const createBtn      = document.getElementById('ctest-create-btn');

    const titleInput        = document.getElementById('ctest-title-input');
    const studentsInput     = document.getElementById('ctest-students-input');
    const durationInput     = document.getElementById('ctest-duration-input');
    const notesSlot         = document.getElementById('ctest-notes-editor-slot');
    const sectionsContainer = document.getElementById('ctest-sections-container');
    const addSectionBtn     = document.getElementById('ctest-add-section-btn');
    const saveStatusEl      = document.getElementById('ctest-save-status');
    const publishBtn        = document.getElementById('ctest-publish-btn');
    const deleteBtn         = document.getElementById('ctest-delete-btn');

    const takeTitleEl     = document.getElementById('ctest-take-title');
    const takeTimerEl     = document.getElementById('ctest-take-timer');
    const takeNotesEl     = document.getElementById('ctest-take-notes');
    const violationBanner = document.getElementById('ctest-violation-banner');
    const takeSectionsEl  = document.getElementById('ctest-take-sections');
    const submitBtn       = document.getElementById('ctest-submit-btn');

    const resultTitleEl    = document.getElementById('ctest-result-title');
    const resultScoreEl    = document.getElementById('ctest-result-score');
    const resultSectionsEl = document.getElementById('ctest-result-sections');

    let notesEditor = null;

