    // =========================== TIỆN ÍCH CHUNG ===========================
    function ctestUid(prefix) {
        return (prefix || 'x') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
    }

    function ctestEscape(str) {
        const div = document.createElement('div');
        div.textContent = String(str == null ? '' : str);
        return div.innerHTML;
    }

    function ctestShuffle(arr) {
        const a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
        }
        return a;
    }

    function ctestNormalize(s) {
        return String(s || '')
            .trim()
            .replace(/\.+\s*$/, '')
            .trim()
            .toLowerCase()
            .replace(/\s+/g, ' ');
    }

    function ctestTokenize(text) {
        return String(text || '').trim().split(/\s+/).filter(Boolean);
    }

    // Trình soạn thảo mini: đậm / gạch chân / nghiêng (dùng document.execCommand,
    // đủ dùng cho nhu cầu định dạng đơn giản của trang, không cần thư viện ngoài)
    function ctestCreateRichEditor(initialHtml, placeholder, hint, small) {
        const wrap = document.createElement('div');
        wrap.className = 'ctest-rich-wrap';
        wrap.innerHTML =
            '<div class="ctest-rich-toolbar">' +
                '<button type="button" class="ctest-rich-btn" data-cmd="bold" title="In đậm"><b>B</b></button>' +
                '<button type="button" class="ctest-rich-btn" data-cmd="underline" title="Gạch chân"><u>U</u></button>' +
                '<button type="button" class="ctest-rich-btn" data-cmd="italic" title="In nghiêng"><i>I</i></button>' +
                (hint ? '<span class="ctest-rich-hint">' + hint + '</span>' : '') +
            '</div>' +
            '<div class="ctest-rich-editable' + (small ? ' ctest-rich-small' : '') + '" contenteditable="true" data-placeholder="' + ctestEscape(placeholder || '') + '"></div>';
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
    function ctestRichHtml(wrap) {
        const ed = wrap && wrap.querySelector ? wrap.querySelector('.ctest-rich-editable') : null;
        return ed ? ed.innerHTML.trim() : '';
    }

    // Tách các từ IN ĐẬM trong 1 đoạn HTML thành danh sách "chỗ trống" —
    // trả về HTML hiển thị đã thay các từ đó bằng ô đánh dấu (data-blank-idx).
    function ctestParseBlanks(html) {
        const container = document.createElement('div');
        container.innerHTML = html || '';
        const blanks = [];
        Array.from(container.querySelectorAll('b, strong')).forEach((elm, i) => {
            blanks.push(elm.textContent.trim());
            const marker = document.createElement('span');
            marker.className = 'ctest-blank-slot';
            marker.setAttribute('data-blank-idx', String(i));
            elm.replaceWith(marker);
        });
        return { displayHtml: container.innerHTML, blanks };
    }

    function ctestImageField(initialUrl, initialWidth) {
        const wrap = document.createElement('div');
        wrap.className = 'ctest-image-field';
        wrap.dataset.customWidth = initialWidth ? String(initialWidth) : '';
        wrap.innerHTML =
            '<label class="news-quiz-edit-label">Link hình minh hoạ (URL — tuỳ chọn)</label>' +
            '<input type="text" class="news-edit-input ctest-image-url-input" placeholder="https://..." value="' + ctestEscape(initialUrl || '') + '">' +
            '<div class="ctest-image-scale-row">' +
                '<span class="ctest-image-scale-label">Kích thước ảnh:</span>' +
                '<input type="range" class="ctest-image-scale-slider" min="60" max="900" step="10" value="' + (initialWidth || 300) + '">' +
                '<span class="ctest-image-scale-value"></span>' +
                '<button type="button" class="ctest-image-scale-reset">↺ Mặc định</button>' +
            '</div>' +
            '<img class="ctest-image-preview" style="display:none;">';
        const input = wrap.querySelector('.ctest-image-url-input');
        const preview = wrap.querySelector('.ctest-image-preview');
        const slider = wrap.querySelector('.ctest-image-scale-slider');
        const valueLabel = wrap.querySelector('.ctest-image-scale-value');
        const resetBtn = wrap.querySelector('.ctest-image-scale-reset');
        // [MỚI] Cho phép giảng viên tự kéo thanh trượt để chỉnh kích thước ảnh (px) khi soạn
        // câu hỏi — áp dụng cho cả khung xem trước ở đây lẫn màn hình học viên làm bài/xem
        // kết quả (xem hàm ctestApplyImageWidth bên dưới). Không chỉnh gì thì ảnh vẫn hiện
        // theo cỡ mặc định như cũ (không lưu image_width, giữ tương thích bài cũ).
        function applySizeToPreview() {
            if (wrap.dataset.customWidth) {
                preview.style.width = wrap.dataset.customWidth + 'px';
                // [SỬA] Vẫn giữ maxWidth 100% (không phải 'none') để trên màn hình hẹp
                // (mobile) ảnh tự co lại vừa khung thay vì tràn ra ngoài — kích thước
                // giảng viên chọn chỉ là mức TỐI ĐA khi đủ chỗ hiển thị.
                preview.style.maxWidth = '100%';
                preview.style.height = 'auto';
                valueLabel.textContent = wrap.dataset.customWidth + 'px';
            } else {
                preview.style.width = '';
                preview.style.maxWidth = '';
                preview.style.height = '';
                valueLabel.textContent = 'Mặc định';
            }
        }
        function refreshPreview() {
            const url = input.value.trim();
            if (url) { preview.src = url; preview.style.display = 'block'; }
            else { preview.style.display = 'none'; }
        }
        input.addEventListener('input', refreshPreview);
        input.addEventListener('input', () => wrap.dispatchEvent(new Event('ctest-changed', { bubbles: true })));
        slider.addEventListener('input', () => {
            wrap.dataset.customWidth = slider.value;
            applySizeToPreview();
            wrap.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        resetBtn.addEventListener('click', () => {
            wrap.dataset.customWidth = '';
            applySizeToPreview();
            wrap.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        applySizeToPreview();
        refreshPreview();
        return wrap;
    }
    function ctestImageUrl(wrap) {
        const input = wrap && wrap.querySelector ? wrap.querySelector('.ctest-image-url-input') : null;
        return input ? input.value.trim() : '';
    }
    // [MỚI] Đọc kích thước ảnh (px) giảng viên đã chỉnh bằng thanh trượt ở trên — trả về
    // null nếu chưa từng chỉnh (giữ nguyên hành vi mặc định cũ).
    function ctestImageWidth(wrap) {
        const w = wrap && wrap.dataset ? wrap.dataset.customWidth : '';
        return w ? parseInt(w, 10) : null;
    }
    // [MỚI] Ghi đè kích thước <img> hiển thị cho học viên (màn hình làm bài + màn hình xem
    // kết quả) theo đúng kích thước giảng viên đã chọn khi soạn bài — nếu không chỉnh gì thì
    // giữ nguyên cỡ mặc định theo CSS (.ctest-take-image) như trước.
    function ctestApplyImageWidth(img, width) {
        if (width) {
            img.style.width = width + 'px';
            // [SỬA] maxWidth 100% (không phải 'none') — kích thước giảng viên chọn chỉ là
            // mức TỐI ĐA; trên khung làm bài hẹp hơn (mobile), ảnh tự co lại vừa khung thay
            // vì tràn/lòi ra ngoài. object-fit + contain đảm bảo không méo ảnh khi co lại.
            img.style.maxWidth = '100%';
            img.style.height = 'auto';
        }
    }

    // =====================================================================
    // ===== KHUNG SOẠN TỪNG DẠNG CÂU HỎI (giảng viên) ====================
    // Mỗi hàm build...Editor(question) trả về 1 phần tử .ctest-qcard đã có
    // sẵn dữ liệu; hàm collect...(qcardEl) đọc lại DOM để lấy dữ liệu khi lưu.
    // =====================================================================

    const CTEST_TYPE_LABELS = {
        mcq: 'Trắc nghiệm',
        mcq_multi: 'Trắc nghiệm (nhiều đáp án đúng)',
        fill_blank: 'Điền vào chỗ trống',
        reorder: 'Sắp xếp câu',
        reading: 'Bài đọc + trắc nghiệm',
        mixed: 'Câu hỏi hỗn hợp',
        matching: 'Nối từ',
        wordbank: 'Chọn từ trong khung',
        listening: 'Bài nghe',
        essay: 'Tự luận'
    };
    // Các dạng hiện ra làm nút "+ Thêm câu hỏi" cấp PHẦN.
    const CTEST_TOP_LEVEL_TYPES = ['mcq', 'mcq_multi', 'fill_blank', 'reorder', 'reading', 'mixed', 'matching', 'wordbank', 'listening', 'essay'];

    // Tự nhận diện câu Writing bị lưu nhầm là trắc nghiệm, như đề HV2:
    // phải đồng thời là MCQ, có lựa chọn rỗng, và câu dẫn yêu cầu viết.
    const CTEST_WRITING_ALIASES = ['writing', 'written', 'short_answer', 'free_text',
        'open_text', 'open_ended', 'text', 'paragraph', 'essay_question',
        'tu_luan', 'tuluan', 'sentence_ordering', 'sentence_rewriting'];

    function ctestIsBlankOption(option) {
        const html = String(option == null ? '' : option);
        // Không coi đáp án chỉ chứa ảnh / media là lựa chọn rỗng.
        if (/<(?:img|svg|audio|video)\b/i.test(html)) return false;
        return !html
            .replace(/&(?:nbsp|#160|#x0*a0);/gi, ' ')
            .replace(/<[^>]*>/g, ' ')
            .replace(/[\u200b-\u200d\ufeff]/g, '')
            .trim();
    }

    function ctestIsMisclassifiedWriting(q) {
        if (!q || !['mcq', 'mcq_multi'].includes(String(q.type || '').trim().toLowerCase())) return false;
        if (!Array.isArray(q.options) || q.options.length < 2 || !q.options.every(ctestIsBlankOption)) return false;
        const prompt = String(q.prompt || '')
            .replace(/<[^>]*>/g, ' ')
            .replace(/&nbsp;/gi, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        return /^(?:\d+[.)]\s*)?(?:rewrite\s+(?:the|these|each|following)\b|arrange\s+(?:(?:the|these|following|given)\s+)?words\b|put\s+(?:the|these|given)\s+words\s+in\s+(?:the\s+)?(?:correct|right)\s+order\b|combine\s+(?:the|these|following)\s+sentences\b|make\s+(?:a|complete)\s+sentence\b|write\s+(?:a|the|complete)\s+sentence\b)/i.test(prompt);
    }

    function ctestEssayNeedsManualGrading(q) {
        if (ctestIsMisclassifiedWriting(q)) return true;
        if (q && q.manual_grading !== undefined) return !!q.manual_grading;
        return CTEST_WRITING_ALIASES.includes(String((q && q.type) || '').trim().toLowerCase());
    }

    // Nhận diện cả tên dạng Writing cũ; tuyệt đối không mặc định type lạ là MCQ.
    function ctestResolveQuestionType(q) {
        if (!q || typeof q !== 'object') return 'unsupported';
        if (ctestIsMisclassifiedWriting(q)) return 'essay';
        const type = String(q.type || '').trim().toLowerCase();
        if (CTEST_TYPE_LABELS[type]) return type;
        if (CTEST_WRITING_ALIASES.includes(type)) return 'essay';
        if (!type && Array.isArray(q.options)) return 'mcq';
        if ((!type || type === 'mcq') && typeof q.prompt === 'string'
            && !Array.isArray(q.options)
            && (typeof q.answer === 'string' || q.manual_grading === true)) return 'essay';
        return 'unsupported';
    }

    // Di chuyển 1 phần tử lên/xuống trong danh sách các phần tử anh em cùng cấp
    // (dùng chung cho cả "di chuyển câu hỏi" và "di chuyển phần lớn") — chỉ đổi
    // vị trí trong DOM, không cần lưu thêm trường "thứ tự" nào vì lúc lưu bài,
    // dữ liệu luôn được đọc lại đúng theo thứ tự hiện có trong DOM.
    function ctestMoveSibling(el, direction) {
        if (direction < 0) {
            const prev = el.previousElementSibling;
            if (prev) el.parentElement.insertBefore(el, prev);
        } else {
            const next = el.nextElementSibling;
            if (next) el.parentElement.insertBefore(next, el);
        }
    }

    function ctestQcardShell(type, removeLabel) {
        const card = document.createElement('div');
        card.className = 'ctest-qcard';
        card.dataset.qtype = type;
        card.innerHTML =
            '<div class="ctest-qcard-header">' +
                '<span class="ctest-qcard-type-label">' + (CTEST_TYPE_LABELS[type] || type) + '</span>' +
                '<button type="button" class="ctest-qcard-move-up-btn" title="Chuyển câu này lên trên">▲</button>' +
                '<button type="button" class="ctest-qcard-move-down-btn" title="Chuyển câu này xuống dưới">▼</button>' +
                '<button type="button" class="ctest-qcard-remove-btn">🗑️ ' + (removeLabel || 'Xoá câu này') + '</button>' +
            '</div>';
        return card;
    }

    function ctestOptionsEditor(options, correctIndex) {
        const box = document.createElement('div');
        box.className = 'ctest-options-editor';
        // [SỬA] Tạo 1 tên nhóm DUY NHẤT cho cả câu hỏi này (không phải mỗi dòng 1 tên riêng
        // như trước — lỗi đó khiến các nút chọn "đáp án đúng" không loại trừ lẫn nhau, có thể
        // vô tình chọn được nhiều đáp án cùng lúc).
        const groupName = 'ctest-correct-' + ctestUid('');
        (options && options.length ? options : ['', '']).forEach((opt, i) => {
            box.appendChild(ctestOptionRow(opt, i === correctIndex));
        });
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'ctest-add-option-btn';
        addBtn.textContent = '+ Thêm đáp án';
        addBtn.addEventListener('click', () => {
            box.insertBefore(ctestOptionRow('', false), addBtn);
            box.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        box.appendChild(addBtn);
        // đảm bảo addBtn luôn nằm cuối dù thêm dòng ở giữa
        return box;

        function ctestOptionRow(text, isCorrect) {
            const row = document.createElement('div');
            row.className = 'ctest-option-row';
            const radio = document.createElement('input');
            radio.type = 'radio';
            radio.name = groupName;
            radio.className = 'ctest-option-correct-radio';
            radio.checked = !!isCorrect;
            radio.title = 'Đáp án đúng — bấm lại để bỏ chọn';
            // [MỚI] Cho phép bấm lại vào đáp án ĐANG được chọn để BỎ CHỌN hoàn toàn (mặc định
            // radio không cho phép việc này) — còn bấm sang đáp án khác thì vẫn CHỌN LẠI được
            // bình thường như cũ (radio cùng nhóm tự loại trừ lẫn nhau).
            radio.addEventListener('mousedown', () => {
                radio.dataset.wasChecked = radio.checked ? '1' : '';
            });
            radio.addEventListener('click', () => {
                if (radio.dataset.wasChecked === '1') radio.checked = false;
                box.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
            });
            const richWrap = ctestCreateRichEditor(text || '', 'Nhập đáp án...', '', true);
            const rm = document.createElement('button');
            rm.type = 'button';
            rm.className = 'ctest-row-remove-btn';
            rm.textContent = '✕';
            rm.addEventListener('click', () => {
                if (box.querySelectorAll('.ctest-option-row').length <= 2) {
                    alert('Cần ít nhất 2 đáp án.');
                    return;
                }
                row.remove();
                box.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
            });
            row.appendChild(radio);
            row.appendChild(richWrap);
            row.appendChild(rm);
            return row;
        }
    }
    function ctestCollectOptions(box) {
        const rows = Array.from(box.querySelectorAll(':scope > .ctest-option-row'));
        const options = rows.map(r => ctestRichHtml(r.querySelector('.ctest-rich-wrap')));
        // [SỬA] Không còn mặc định về đáp án đầu tiên (0) nếu giảng viên chưa/không chọn đáp án
        // nào — trả về -1 để phản ánh đúng "chưa có đáp án đúng nào được chọn".
        let correct = -1;
        rows.forEach((r, i) => { if (r.querySelector('.ctest-option-correct-radio').checked) correct = i; });
        return { options, correct };
    }

    // Không làm mất dữ liệu của các câu có type chưa hỗ trợ.
    function buildUnsupportedEditor(q) {
        const card = ctestQcardShell('unsupported');
        card._ctestOriginalQuestion = Object.assign({}, q);
        const msg = document.createElement('p');
        msg.className = 'ctest-empty-msg';
        msg.textContent = '⚠️ Dạng câu hỏi chưa hỗ trợ: ' + (q.type || '(thiếu type)')
            + '. Giữ nguyên dữ liệu; nếu là câu viết, bấm “Đổi thành tự luận”.';
        card.appendChild(msg);
        return card;
    }
    function collectUnsupported(card) {
        return Object.assign({}, card._ctestOriginalQuestion);
    }

    // ---- 1) Trắc nghiệm ----
    function buildMcqEditor(q) {
        const card = ctestQcardShell('mcq');
        const promptWrap = ctestCreateRichEditor(q.prompt || '', 'Nhập câu hỏi...', 'Bôi đen rồi bấm B/U/I để định dạng.');
        promptWrap.classList.add('ctest-qprompt-editor');
        card.appendChild(promptWrap);
        const imgField = ctestImageField(q.image_url, q.image_width);
        card.appendChild(imgField);
        const optBox = ctestOptionsEditor(q.options, q.correct);
        card.appendChild(optBox);
        return card;
    }
    function collectMcq(card) {
        const { options, correct } = ctestCollectOptions(card.querySelector(':scope > .ctest-options-editor'));
        return {
            type: 'mcq',
            prompt: ctestRichHtml(card.querySelector(':scope > .ctest-qprompt-editor')),
            image_url: ctestImageUrl(card.querySelector(':scope > .ctest-image-field')),
            image_width: ctestImageWidth(card.querySelector(':scope > .ctest-image-field')),
            options, correct
        };
    }

    // ---- 1b) Trắc nghiệm NHIỀU đáp án đúng (checkbox) ----
    // Giống hệt ctestOptionsEditor ở trên nhưng dùng checkbox (tick được nhiều ô)
    // thay vì radio (chỉ chọn được 1 ô) — nên KHÔNG cần "groupName" loại trừ lẫn nhau.
    function ctestOptionsEditorMulti(options, correctIndices) {
        const box = document.createElement('div');
        box.className = 'ctest-options-editor ctest-options-editor-multi';
        const correctSet = new Set(Array.isArray(correctIndices) ? correctIndices : []);
        (options && options.length ? options : ['', '']).forEach((opt, i) => {
            box.appendChild(ctestOptionRowMulti(opt, correctSet.has(i)));
        });
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'ctest-add-option-btn';
        addBtn.textContent = '+ Thêm đáp án';
        addBtn.addEventListener('click', () => {
            box.insertBefore(ctestOptionRowMulti('', false), addBtn);
            box.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        box.appendChild(addBtn);
        return box;

        function ctestOptionRowMulti(text, isCorrect) {
            const row = document.createElement('div');
            row.className = 'ctest-option-row';
            const check = document.createElement('input');
            check.type = 'checkbox';
            check.className = 'ctest-option-correct-radio ctest-option-correct-checkbox';
            check.checked = !!isCorrect;
            check.title = 'Đánh dấu là (một trong các) đáp án đúng';
            check.addEventListener('click', () => {
                box.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
            });
            const richWrap = ctestCreateRichEditor(text || '', 'Nhập đáp án...', '', true);
            const rm = document.createElement('button');
            rm.type = 'button';
            rm.className = 'ctest-row-remove-btn';
            rm.textContent = '✕';
            rm.addEventListener('click', () => {
                if (box.querySelectorAll('.ctest-option-row').length <= 2) {
                    alert('Cần ít nhất 2 đáp án.');
                    return;
                }
                row.remove();
                box.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
            });
            row.appendChild(check);
            row.appendChild(richWrap);
            row.appendChild(rm);
            return row;
        }
    }
    function ctestCollectOptionsMulti(box) {
        const rows = Array.from(box.querySelectorAll(':scope > .ctest-option-row'));
        const options = rows.map(r => ctestRichHtml(r.querySelector('.ctest-rich-wrap')));
        const correct = [];
        rows.forEach((r, i) => { if (r.querySelector('.ctest-option-correct-checkbox').checked) correct.push(i); });
        return { options, correct };
    }
    function buildMcqMultiEditor(q) {
        const card = ctestQcardShell('mcq_multi');
        const hint = document.createElement('div');
        hint.className = 'ctest-multi-editor-hint';
        hint.textContent = '☑️ Tick vào ô trước MỖI đáp án đúng (được phép tick nhiều ô). Học viên phải chọn đúng TẤT CẢ và không chọn thừa đáp án nào thì mới được điểm câu này.';
        card.appendChild(hint);
        const promptWrap = ctestCreateRichEditor(q.prompt || '', 'Nhập câu hỏi...', 'Bôi đen rồi bấm B/U/I để định dạng.');
        promptWrap.classList.add('ctest-qprompt-editor');
        card.appendChild(promptWrap);
        const imgField = ctestImageField(q.image_url, q.image_width);
        card.appendChild(imgField);
        const optBox = ctestOptionsEditorMulti(q.options, q.correct);
        card.appendChild(optBox);
        return card;
    }
    function collectMcqMulti(card) {
        const { options, correct } = ctestCollectOptionsMulti(card.querySelector(':scope > .ctest-options-editor'));
        return {
            type: 'mcq_multi',
            prompt: ctestRichHtml(card.querySelector(':scope > .ctest-qprompt-editor')),
            image_url: ctestImageUrl(card.querySelector(':scope > .ctest-image-field')),
            image_width: ctestImageWidth(card.querySelector(':scope > .ctest-image-field')),
            options, correct
        };
    }

    // ---- 2) Điền vào chỗ trống ----
    function buildFillBlankEditor(q) {
        const card = ctestQcardShell('fill_blank');
        const editor = ctestCreateRichEditor(q.html || '', 'Nhập câu đầy đủ...', 'Bôi đen từ cần ẩn rồi bấm <b>B</b> để biến thành chỗ trống.');
        editor.classList.add('ctest-fillblank-editor');
        card.appendChild(editor);
        const imgField = ctestImageField(q.image_url, q.image_width);
        card.appendChild(imgField);
        return card;
    }
    function collectFillBlank(card) {
        return {
            type: 'fill_blank',
            html: ctestRichHtml(card.querySelector(':scope > .ctest-fillblank-editor')),
            image_url: ctestImageUrl(card.querySelector(':scope > .ctest-image-field')),
            image_width: ctestImageWidth(card.querySelector(':scope > .ctest-image-field'))
        };
    }

    // ---- 3) Sắp xếp câu ----
    function buildReorderEditor(q) {
        const card = ctestQcardShell('reorder');
        const field = document.createElement('div');
        field.innerHTML =
            '<label class="news-quiz-edit-label">Câu hoàn chỉnh (hệ thống sẽ tự tách từ &amp; xáo trộn cho học viên sắp xếp lại)</label>' +
            '<input type="text" class="news-edit-input ctest-reorder-sentence-input" placeholder="VD: The cat sat on the mat.">';
        card.appendChild(field);
        card.querySelector('.ctest-reorder-sentence-input').value = q.sentence || '';
        return card;
    }
    function collectReorder(card) {
        return { type: 'reorder', sentence: card.querySelector(':scope > div > .ctest-reorder-sentence-input').value.trim() };
    }

    // ---- 4) Bài đọc + trắc nghiệm ----
    function buildReadingEditor(q) {
        const card = ctestQcardShell('reading');
        const passageWrap = ctestCreateRichEditor(q.passage || '', 'Dán/nhập đoạn văn...', 'Bôi đen rồi bấm B/U/I để định dạng.');
        passageWrap.classList.add('ctest-reading-passage-editor');
        card.appendChild(passageWrap);
        const imgField = ctestImageField(q.image_url, q.image_width);
        card.appendChild(imgField);

        const subListLabel = document.createElement('label');
        subListLabel.className = 'news-quiz-edit-label';
        subListLabel.style.marginTop = '10px';
        subListLabel.style.display = 'block';
        subListLabel.textContent = 'Câu hỏi trắc nghiệm gắn liền với bài đọc:';
        card.appendChild(subListLabel);

        const subList = document.createElement('div');
        subList.className = 'ctest-subq-list ctest-reading-sublist';
        (q.sub_questions && q.sub_questions.length ? q.sub_questions : [{ prompt: '', options: ['', ''], correct: 0 }])
            .forEach(sq => subList.appendChild(buildQuestionCard(ctestResolveQuestionType(sq), sq)));
        card.appendChild(subList);

        const addSubBtn = document.createElement('button');
        addSubBtn.type = 'button';
        addSubBtn.className = 'ctest-add-row-btn';
        addSubBtn.textContent = '+ Thêm câu trắc nghiệm cho bài đọc này';
        addSubBtn.addEventListener('click', () => {
            subList.appendChild(buildQuestionCard('mcq', { prompt: '', options: ['', ''], correct: 0 }));
            subList.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        card.appendChild(addSubBtn);
        return card;
    }
    function collectReading(card) {
        const subList = card.querySelector(':scope > .ctest-reading-sublist');
        const subQuestions = Array.from(subList.children).filter(c => c.classList.contains('ctest-qcard')).map(collectQuestionCard);
        return {
            type: 'reading',
            passage: ctestRichHtml(card.querySelector(':scope > .ctest-reading-passage-editor')),
            image_url: ctestImageUrl(card.querySelector(':scope > .ctest-image-field')),
            image_width: ctestImageWidth(card.querySelector(':scope > .ctest-image-field')),
            sub_questions: subQuestions
        };
    }

    // ---- 5) Câu hỏi hỗn hợp (điền khuyết + tự luận) ----
    // ---- 5) Câu hỏi hỗn hợp (container tự do — thêm nhiều phần, lặp lại tuỳ ý) ----
    // Mỗi "phần" bên trong có thể là bất kỳ dạng nào trong: trắc nghiệm, điền
    // khuyết, sắp xếp câu, nối từ, chọn từ trong khung, hoặc tự luận — thêm
    // bao nhiêu phần tuỳ thích, dạng nào cũng có thể lặp lại nhiều lần.
    const CTEST_MIXED_PART_TYPES = ['mcq', 'mcq_multi', 'fill_blank', 'reorder', 'matching', 'wordbank', 'essay'];
    const CTEST_MIXED_PART_LABELS = {
        mcq: 'Trắc nghiệm', mcq_multi: 'Trắc nghiệm (nhiều đáp án đúng)', fill_blank: 'Điền vào chỗ trống', reorder: 'Sắp xếp câu',
        matching: 'Nối từ', wordbank: 'Chọn từ trong khung', essay: 'Tự luận'
    };

    // Chuyển dữ liệu "mixed" kiểu CŨ (html + essay_prompt + essay_answer cố định)
    // sang dạng "parts" mới, để các bài đã lưu trước đây vẫn mở lại được bình thường.
    function ctestNormalizeMixedParts(q) {
        if (q && Array.isArray(q.parts)) return q.parts;
        if (q && (q.html !== undefined || q.essay_prompt !== undefined)) {
            const parts = [];
            if (q.html) parts.push({ type: 'fill_blank', html: q.html });
            parts.push({ type: 'essay', prompt: q.essay_prompt || '', answer: q.essay_answer || '' });
            return parts;
        }
        return [{ type: 'fill_blank', html: '' }, { type: 'essay', prompt: '', answer: '' }];
    }

    function buildMixedEditor(q) {
        const card = ctestQcardShell('mixed');
        const subListLabel = document.createElement('label');
        subListLabel.className = 'news-quiz-edit-label';
        subListLabel.textContent = 'Các phần trong câu hỏi hỗn hợp này (thêm tự do, có thể lặp lại dạng bất kỳ):';
        card.appendChild(subListLabel);

        const subList = document.createElement('div');
        subList.className = 'ctest-subq-list ctest-mixed-sublist';
        ctestNormalizeMixedParts(q).forEach(part => subList.appendChild(buildQuestionCard(part.type, part)));
        card.appendChild(subList);

        const addRow = document.createElement('div');
        addRow.className = 'ctest-add-question-row';
        CTEST_MIXED_PART_TYPES.forEach(type => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ctest-type-btn';
            btn.textContent = '+ ' + CTEST_MIXED_PART_LABELS[type];
            btn.addEventListener('click', () => {
                subList.appendChild(buildQuestionCard(type, CTEST_DEFAULTS[type]()));
                subList.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
            });
            addRow.appendChild(btn);
        });
        card.appendChild(addRow);
        return card;
    }
    function collectMixed(card) {
        const subList = card.querySelector(':scope > .ctest-mixed-sublist');
        const parts = Array.from(subList.children).filter(c => c.classList.contains('ctest-qcard')).map(collectQuestionCard);
        return { type: 'mixed', parts };
    }

    // ---- Phần "Tự luận" — dùng độc lập được, hoặc làm 1 phần bên trong câu hỏi hỗn hợp ----
    function buildEssayEditor(q) {
        const card = ctestQcardShell('essay');
        if (ctestIsMisclassifiedWriting(q)) {
            const notice = document.createElement('div');
            notice.className = 'ctest-empty-msg';
            notice.style.margin = '6px 0 12px';
            notice.textContent = '✍️ Đã nhận diện câu tự luận bị lưu nhầm thành trắc nghiệm. Học viên sẽ thấy ô nhập câu trả lời. Hãy nhập đáp án tham khảo và lưu đề để cập nhật dữ liệu.';
            card.appendChild(notice);
        }
        const label1 = document.createElement('label');
        label1.className = 'news-quiz-edit-label';
        label1.textContent = 'Câu hỏi tự luận:';
        card.appendChild(label1);
        const promptWrap = ctestCreateRichEditor(q.prompt || '', 'Nhập câu hỏi tự luận...', '');
        promptWrap.classList.add('ctest-essay-prompt-editor');
        card.appendChild(promptWrap);
        const imgField = ctestImageField(q.image_url, q.image_width);
        card.appendChild(imgField);

        const manualLabel = document.createElement('label');
        manualLabel.className = 'ctest-essay-manual-row';
        manualLabel.style.cssText = 'display:flex;align-items:center;gap:8px;margin:10px 0;font-weight:600;';
        const manualCheckbox = document.createElement('input');
        manualCheckbox.type = 'checkbox';
        manualCheckbox.className = 'ctest-essay-manual-checkbox';
        manualCheckbox.checked = ctestEssayNeedsManualGrading(q);
        manualLabel.appendChild(manualCheckbox);
        manualLabel.appendChild(document.createTextNode('Chờ giảng viên chấm (không chấm tự động câu này)'));
        card.appendChild(manualLabel);

        const label2 = document.createElement('label');
        label2.className = 'news-quiz-edit-label';
        label2.style.marginTop = '10px';
        label2.style.display = 'block';
        label2.textContent = 'Đáp án chuẩn / tham khảo:';
        card.appendChild(label2);
        const answerInput = document.createElement('input');
        answerInput.type = 'text';
        answerInput.className = 'news-edit-input ctest-essay-answer-input';
        answerInput.placeholder = 'Nhập đáp án chuẩn hoặc đáp án tham khảo...';
        answerInput.value = q.answer || '';
        card.appendChild(answerInput);
        return card;
    }
    function collectEssay(card) {
        return {
            type: 'essay',
            prompt: ctestRichHtml(card.querySelector(':scope > .ctest-essay-prompt-editor')),
            image_url: ctestImageUrl(card.querySelector(':scope > .ctest-image-field')),
            image_width: ctestImageWidth(card.querySelector(':scope > .ctest-image-field')),
            answer: card.querySelector(':scope > .ctest-essay-answer-input').value.trim(),
            manual_grading: !!(card.querySelector(':scope > .ctest-essay-manual-row .ctest-essay-manual-checkbox') || {}).checked
        };
    }

    // ---- 6) Nối từ (matching) ----
    function ctestMatchItemRow(text, rid, isRight) {
        const row = document.createElement('div');
        row.className = 'ctest-match-item-row';
        if (isRight) row.dataset.rid = rid || ctestUid('r');
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'news-edit-input ctest-match-item-input';
        input.placeholder = isRight ? 'Nội dung cột phải...' : 'Nội dung cột trái...';
        input.value = text || '';
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'ctest-row-remove-btn';
        rm.textContent = '✕';
        row.appendChild(input);
        row.appendChild(rm);
        rm.addEventListener('click', () => {
            const col = row.parentElement;
            if (col.querySelectorAll(':scope > .ctest-match-item-row').length <= 2) {
                alert('Cần ít nhất 2 mục.');
                return;
            }
            row.remove();
            col.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        return row;
    }

    function buildMatchingEditor(q) {
        const card = ctestQcardShell('matching');
        const imgField = ctestImageField(q.image_url, q.image_width);
        card.appendChild(imgField);

        const colsWrap = document.createElement('div');
        colsWrap.className = 'ctest-match-cols-editor';

        const leftCol = document.createElement('div');
        leftCol.className = 'ctest-match-col-editor ctest-match-left-editor';
        leftCol.innerHTML = '<h5>Cột trái</h5>';
        const rightCol = document.createElement('div');
        rightCol.className = 'ctest-match-col-editor ctest-match-right-editor';
        rightCol.innerHTML = '<h5>Cột phải</h5>';

        const leftItems = (q.left && q.left.length) ? q.left : ['', ''];
        const rightItems = (q.right && q.right.length) ? q.right : ['', ''];
        leftItems.forEach(t => leftCol.appendChild(ctestMatchItemRow(t, null, false)));
        rightItems.forEach((t, i) => rightCol.appendChild(ctestMatchItemRow(t, (q.right_ids && q.right_ids[i]) || null, true)));

        const addLeftBtn = document.createElement('button');
        addLeftBtn.type = 'button';
        addLeftBtn.className = 'ctest-add-row-btn';
        addLeftBtn.textContent = '+ Thêm mục trái';
        addLeftBtn.addEventListener('click', () => {
            leftCol.appendChild(ctestMatchItemRow('', null, false));
            rebuildPairSelectors();
            card.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        leftCol.appendChild(addLeftBtn);

        const addRightBtn = document.createElement('button');
        addRightBtn.type = 'button';
        addRightBtn.className = 'ctest-add-row-btn';
        addRightBtn.textContent = '+ Thêm mục phải';
        addRightBtn.addEventListener('click', () => {
            rightCol.appendChild(ctestMatchItemRow('', null, true));
            rebuildPairSelectors();
            card.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        rightCol.appendChild(addRightBtn);

        colsWrap.appendChild(leftCol);
        colsWrap.appendChild(rightCol);
        card.appendChild(colsWrap);

        const pairLabel = document.createElement('label');
        pairLabel.className = 'news-quiz-edit-label ctest-match-pair-select';
        pairLabel.textContent = 'Chọn đáp án đúng cho từng mục trái:';
        card.appendChild(pairLabel);
        const pairBox = document.createElement('div');
        pairBox.className = 'ctest-match-pair-box';
        card.appendChild(pairBox);

        function rebuildPairSelectors() {
            const rightRows = Array.from(rightCol.querySelectorAll(':scope > .ctest-match-item-row'));
            const leftRows = Array.from(leftCol.querySelectorAll(':scope > .ctest-match-item-row'));
            const prevSelections = Array.from(pairBox.querySelectorAll('select')).map(s => s.value);
            pairBox.innerHTML = '';
            leftRows.forEach((lr, li) => {
                const row = document.createElement('div');
                row.className = 'ctest-match-pair-row';
                row.dataset.leftIndex = String(li);
                const span = document.createElement('span');
                span.textContent = (li + 1) + '.';
                const select = document.createElement('select');
                select.className = 'ctest-match-pair-select-input';
                rightRows.forEach(rr => {
                    const opt = document.createElement('option');
                    opt.value = rr.dataset.rid;
                    opt.textContent = rr.querySelector('.ctest-match-item-input').value || '(chưa nhập)';
                    select.appendChild(opt);
                });
                if (prevSelections[li] && rightRows.some(rr => rr.dataset.rid === prevSelections[li])) {
                    select.value = prevSelections[li];
                } else if (q.correct_pairs && q.right_ids && q.correct_pairs[li] != null) {
                    const rid = q.right_ids[q.correct_pairs[li]];
                    if (rid) select.value = rid;
                }
                row.appendChild(span);
                row.appendChild(select);
                pairBox.appendChild(row);
            });
        }
        rebuildPairSelectors();

        // Cập nhật tên hiển thị trong dropdown + số lượng dòng mỗi khi gõ nội dung cột trái/phải
        card.addEventListener('input', (e) => {
            if (e.target.classList && e.target.classList.contains('ctest-match-item-input')) {
                rebuildPairSelectors();
            }
        });

        return card;
    }
    function collectMatching(card) {
        const leftRows = Array.from(card.querySelectorAll(':scope > .ctest-match-cols-editor > .ctest-match-left-editor > .ctest-match-item-row'));
        const rightRows = Array.from(card.querySelectorAll(':scope > .ctest-match-cols-editor > .ctest-match-right-editor > .ctest-match-item-row'));
        const left = leftRows.map(r => r.querySelector('.ctest-match-item-input').value.trim());
        const right = rightRows.map(r => r.querySelector('.ctest-match-item-input').value.trim());
        const rightIds = rightRows.map(r => r.dataset.rid);
        const pairRows = Array.from(card.querySelectorAll(':scope > .ctest-match-pair-box > .ctest-match-pair-row'));
        const correctPairs = pairRows.map(row => {
            const rid = row.querySelector('select').value;
            const idx = rightIds.indexOf(rid);
            return idx === -1 ? 0 : idx;
        });
        return {
            type: 'matching',
            image_url: ctestImageUrl(card.querySelector(':scope > .ctest-image-field')),
            image_width: ctestImageWidth(card.querySelector(':scope > .ctest-image-field')),
            left, right, right_ids: rightIds, correct_pairs: correctPairs
        };
    }

    // ---- 7) Chọn từ trong khung điền vào đoạn văn (word bank cloze) ----
    function buildWordbankEditor(q) {
        const card = ctestQcardShell('wordbank');
        const editor = ctestCreateRichEditor(q.html || '', 'Nhập đoạn văn...', 'Bôi đen từ cần ẩn rồi bấm <b>B</b> — các từ này sẽ được đưa vào khung lớn cho học viên chọn.');
        editor.classList.add('ctest-wordbank-editor');
        card.appendChild(editor);
        return card;
    }
    function collectWordbank(card) {
        return { type: 'wordbank', html: ctestRichHtml(card.querySelector(':scope > .ctest-wordbank-editor')) };
    }

    // ---- 8) Bài nghe ----
    function buildListeningEditor(q) {
        const card = ctestQcardShell('listening');
        const field = document.createElement('div');
        field.innerHTML =
            '<label class="news-quiz-edit-label">Link file nghe (URL — mp3/mp4 tải lên Backblaze B2 hoặc nguồn công khai khác)</label>' +
            '<input type="text" class="news-edit-input ctest-audio-url-input" placeholder="https://...">';
        card.appendChild(field);
        field.querySelector('.ctest-audio-url-input').value = q.audio_url || '';

        const subListLabel = document.createElement('label');
        subListLabel.className = 'news-quiz-edit-label';
        subListLabel.style.marginTop = '10px';
        subListLabel.style.display = 'block';
        subListLabel.textContent = 'Câu hỏi cho bài nghe (trắc nghiệm hoặc điền vào chỗ trống):';
        card.appendChild(subListLabel);

        const subList = document.createElement('div');
        subList.className = 'ctest-subq-list ctest-listening-sublist';
        (q.sub_questions && q.sub_questions.length ? q.sub_questions : [{ type: 'mcq', prompt: '', options: ['', ''], correct: 0 }])
            .forEach(sq => subList.appendChild(buildQuestionCard(ctestResolveQuestionType(sq), sq)));
        card.appendChild(subList);

        const addRow = document.createElement('div');
        addRow.className = 'ctest-add-question-row';
        const addMcqBtn = document.createElement('button');
        addMcqBtn.type = 'button';
        addMcqBtn.className = 'ctest-type-btn';
        addMcqBtn.textContent = '+ Câu trắc nghiệm';
        addMcqBtn.addEventListener('click', () => {
            subList.appendChild(buildQuestionCard('mcq', { prompt: '', options: ['', ''], correct: 0 }));
            subList.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        const addFillBtn = document.createElement('button');
        addFillBtn.type = 'button';
        addFillBtn.className = 'ctest-type-btn';
        addFillBtn.textContent = '+ Câu điền khuyết';
        addFillBtn.addEventListener('click', () => {
            subList.appendChild(buildQuestionCard('fill_blank', { html: '' }));
            subList.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        addRow.appendChild(addMcqBtn);
        addRow.appendChild(addFillBtn);
        card.appendChild(addRow);
        return card;
    }
    function collectListening(card) {
        const subList = card.querySelector(':scope > .ctest-listening-sublist');
        const subQuestions = Array.from(subList.children).filter(c => c.classList.contains('ctest-qcard')).map(collectQuestionCard);
        return {
            type: 'listening',
            audio_url: card.querySelector(':scope > div > .ctest-audio-url-input').value.trim(),
            sub_questions: subQuestions
        };
    }

    const CTEST_BUILDERS = {
        mcq: buildMcqEditor, mcq_multi: buildMcqMultiEditor, fill_blank: buildFillBlankEditor, reorder: buildReorderEditor,
        reading: buildReadingEditor, mixed: buildMixedEditor, matching: buildMatchingEditor,
        wordbank: buildWordbankEditor, listening: buildListeningEditor, essay: buildEssayEditor, unsupported: buildUnsupportedEditor
    };
    const CTEST_COLLECTORS = {
        mcq: collectMcq, mcq_multi: collectMcqMulti, fill_blank: collectFillBlank, reorder: collectReorder,
        reading: collectReading, mixed: collectMixed, matching: collectMatching,
        wordbank: collectWordbank, listening: collectListening, essay: collectEssay, unsupported: collectUnsupported
    };
    const CTEST_DEFAULTS = {
        mcq: () => ({ prompt: '', options: ['', ''], correct: 0 }),
        mcq_multi: () => ({ prompt: '', options: ['', ''], correct: [] }),
        fill_blank: () => ({ html: '', image_url: '' }),
        reorder: () => ({ sentence: '' }),
        reading: () => ({ passage: '', sub_questions: [{ prompt: '', options: ['', ''], correct: 0 }] }),
        mixed: () => ({ parts: [{ type: 'fill_blank', html: '', image_url: '' }, { type: 'essay', prompt: '', answer: '', image_url: '' }] }),
        matching: () => ({ left: ['', ''], right: ['', ''] }),
        wordbank: () => ({ html: '' }),
        listening: () => ({ audio_url: '', sub_questions: [{ type: 'mcq', prompt: '', options: ['', ''], correct: 0 }] }),
        essay: () => ({ prompt: '', answer: '', image_url: '', manual_grading: true })
    };

    function buildQuestionCard(type, question) {
        const q = question || (CTEST_DEFAULTS[type] ? CTEST_DEFAULTS[type]() : {});
        const resolvedType = ctestResolveQuestionType(Object.assign({}, q, { type: q.type || type }));
        const card = CTEST_BUILDERS[resolvedType](q);
        if (!LDDTestSkills.groupQuestion(resolvedType) && resolvedType !== 'unsupported') card.appendChild(LDDTestSkills.controls(q));
        card.dataset.qid = q.id || ctestUid('q');
        const header = card.querySelector(':scope > .ctest-qcard-header');
        header.querySelector('.ctest-qcard-remove-btn').addEventListener('click', () => {
            const list = card.parentElement;
            if (list.querySelectorAll(':scope > .ctest-qcard').length <= 1 && !list.classList.contains('ctest-subq-list')) {
                if (!confirm('Xoá câu hỏi cuối cùng của phần này?')) return;
            }
            card.remove();
            list.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        header.querySelector('.ctest-qcard-move-up-btn').addEventListener('click', () => {
            ctestMoveSibling(card, -1);
            card.parentElement.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        header.querySelector('.ctest-qcard-move-down-btn').addEventListener('click', () => {
            ctestMoveSibling(card, 1);
            card.parentElement.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        // Chỉ thay loại khi giáo viên chủ động, không âm thầm đổi đề đang được giao.
        if (['mcq', 'mcq_multi', 'reorder', 'unsupported'].includes(resolvedType)) {
            const convertBtn = document.createElement('button');
            convertBtn.type = 'button';
            convertBtn.className = 'ctest-type-btn';
            convertBtn.textContent = '✍️ Đổi thành tự luận';
            convertBtn.title = 'Giữ ID câu hỏi, thay lựa chọn bằng ô nhập chữ';
            header.insertBefore(convertBtn, header.querySelector('.ctest-qcard-remove-btn'));
            convertBtn.addEventListener('click', () => {
                if (!confirm('Đổi câu này sang TỰ LUẬN? Nếu đã có học viên làm/nộp, thay đổi loại có thể ảnh hưởng bài làm và điểm cũ. Nên tạo bản sao đề đã giao trước khi đổi.')) return;
                const current = collectQuestionCard(card);
                let prompt = current.prompt || '', answer = '';
                if (resolvedType === 'reorder') {
                    prompt = 'Arrange the words to make a complete sentence: '
                        + ctestEscape(ctestShuffle(ctestTokenize(current.sentence)).join(' / '));
                    answer = current.sentence || '';
                }
                const replacement = buildQuestionCard('essay', {
                    id: card.dataset.qid, type: 'essay', prompt, answer, skill: current.skill,
                    image_url: current.image_url || '', image_width: current.image_width || null,
                    manual_grading: true
                });
                card.replaceWith(replacement);
                replacement.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
            });
        }
        return card;
    }
    function collectQuestionCard(card) {
        const fn = CTEST_COLLECTORS[card.dataset.qtype] || collectMcq;
        const data = fn(card);
        data.id = card.dataset.qid;
        const skill = LDDTestSkills.read(card);
        if (skill) data.skill = skill;
        return data;
    }

    // =====================================================================
    // ===== PHẦN (SECTION) trong khung soạn bài ==========================
    // =====================================================================
    function buildSectionCard(section) {
        const card = document.createElement('div');
        card.className = 'ctest-section-card';
        card.dataset.sectionId = section.id || ctestUid('sec');
        // Preserve exam-paper formatting when the teacher edits/autosaves the test.
        card.dataset.paperStyle = section.paper_style || '';

        const headerRow = document.createElement('div');
        headerRow.className = 'ctest-section-header-row';
        const titleInputEl = document.createElement('input');
        titleInputEl.type = 'text';
        titleInputEl.className = 'news-edit-input ctest-section-title-input';
        titleInputEl.placeholder = 'Tên phần (VD: Phần 1 - Ngữ pháp)';
        titleInputEl.value = section.title || '';
        const moveUpBtn = document.createElement('button');
        moveUpBtn.type = 'button';
        moveUpBtn.className = 'ctest-section-move-up-btn';
        moveUpBtn.title = 'Chuyển cả phần này lên trên';
        moveUpBtn.textContent = '▲';
        moveUpBtn.addEventListener('click', () => {
            ctestMoveSibling(card, -1);
            scheduleAutosave();
        });
        const moveDownBtn = document.createElement('button');
        moveDownBtn.type = 'button';
        moveDownBtn.className = 'ctest-section-move-down-btn';
        moveDownBtn.title = 'Chuyển cả phần này xuống dưới';
        moveDownBtn.textContent = '▼';
        moveDownBtn.addEventListener('click', () => {
            ctestMoveSibling(card, 1);
            scheduleAutosave();
        });
        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'ctest-section-remove-btn';
        removeBtn.textContent = '🗑️ Xoá phần này';
        removeBtn.addEventListener('click', () => {
            if (sectionsContainer.querySelectorAll(':scope > .ctest-section-card').length <= 1) {
                alert('Cần giữ lại ít nhất 1 phần.');
                return;
            }
            if (!confirm('Xoá cả phần này (gồm mọi câu hỏi bên trong)?')) return;
            card.remove();
            scheduleAutosave();
        });
        headerRow.appendChild(titleInputEl);
        headerRow.appendChild(moveUpBtn);
        headerRow.appendChild(moveDownBtn);
        headerRow.appendChild(removeBtn);
        card.appendChild(headerRow);

        const instrLabel = document.createElement('label');
        instrLabel.className = 'news-quiz-edit-label';
        instrLabel.textContent = 'Yêu cầu / lưu ý cho phần này:';
        card.appendChild(instrLabel);
        const instrEditor = ctestCreateRichEditor(section.instructions || '', 'VD: Chọn đáp án đúng nhất...', '');
        instrEditor.classList.add('ctest-section-instructions-editor');
        card.appendChild(instrEditor);

        const qList = document.createElement('div');
        qList.className = 'ctest-question-list';
        (section.questions && section.questions.length ? section.questions : []).forEach(q => {
            qList.appendChild(buildQuestionCard(q.type, q));
        });
        card.appendChild(qList);

        const addRow = document.createElement('div');
        addRow.className = 'ctest-add-question-row';
        CTEST_TOP_LEVEL_TYPES.forEach(type => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ctest-type-btn';
            btn.textContent = '+ ' + CTEST_TYPE_LABELS[type];
            btn.addEventListener('click', () => {
                qList.appendChild(buildQuestionCard(type, CTEST_DEFAULTS[type]()));
                scheduleAutosave();
            });
            addRow.appendChild(btn);
        });
        card.appendChild(addRow);

        return card;
    }
    function collectSectionCard(card) {
        const questions = Array.from(card.querySelectorAll(':scope > .ctest-question-list > .ctest-qcard')).map(collectQuestionCard);
        const section = {
            id: card.dataset.sectionId,
            title: card.querySelector(':scope > .ctest-section-header-row > .ctest-section-title-input').value.trim(),
            instructions: ctestRichHtml(card.querySelector(':scope > .ctest-section-instructions-editor')),
            questions
        };
        if (card.dataset.paperStyle) section.paper_style = card.dataset.paperStyle;
        return section;
    }

    function renderSectionsEditor(sections) {
        sectionsContainer.innerHTML = '';
        (sections && sections.length ? sections : [{ id: ctestUid('sec'), title: 'Phần 1', instructions: '', questions: [] }])
            .forEach(sec => sectionsContainer.appendChild(buildSectionCard(sec)));
    }
    function collectAllSections() {
        return Array.from(sectionsContainer.querySelectorAll(':scope > .ctest-section-card')).map(collectSectionCard);
    }

    if (addSectionBtn) {
        addSectionBtn.addEventListener('click', () => {
            sectionsContainer.appendChild(buildSectionCard({ id: ctestUid('sec'), title: 'Phần ' + (sectionsContainer.children.length + 1), instructions: '', questions: [] }));
            scheduleAutosave();
        });
    }

    // =====================================================================
    // ===== TẢI / LƯU / XUẤT BẢN BÀI KIỂM TRA (giảng viên) ===============
    // =====================================================================
    let currentEditingTestId = null;
    let autosaveTimer = null;
    let myTestsCache = []; // danh sách bài kiểm tra do giảng viên đang đăng nhập tạo

    function collectEditorPayload() {
        const emails = studentsInput.value.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
        const duration = durationInput.value.trim() ? parseInt(durationInput.value.trim(), 10) : null;
        return {
            title: titleInput.value.trim(),
            student_emails: emails,
            duration_minutes: (duration && duration > 0) ? duration : null,
            notes_html: ctestRichHtml(notesEditor),
            sections: collectAllSections()
        };
    }

    function scheduleAutosave() {
        if (!currentEditingTestId) return;
        saveStatusEl.textContent = 'Đang gõ...';
        clearTimeout(autosaveTimer);
        autosaveTimer = setTimeout(async () => {
            try {
                const payload = collectEditorPayload();
                const { error } = await sb.from('custom_tests').update(payload).eq('id', currentEditingTestId);
                if (error) throw error;
                saveStatusEl.textContent = '💾 Đã lưu lúc ' + new Date().toLocaleTimeString('vi-VN');
                const cached = myTestsCache.find(t => t.id === currentEditingTestId);
                if (cached) Object.assign(cached, payload);
            } catch (err) {
                saveStatusEl.textContent = '❌ Lưu thất bại: ' + err.message;
            }
        }, 800);
    }
    sectionsContainer.addEventListener('input', scheduleAutosave);
    sectionsContainer.addEventListener('change', scheduleAutosave);
    sectionsContainer.addEventListener('ctest-changed', scheduleAutosave);
    [titleInput, studentsInput, durationInput].forEach(el => el && el.addEventListener('input', scheduleAutosave));

    async function openEditorForTest(testRow) {
        currentEditingTestId = testRow.id;
        titleInput.value = testRow.title || '';
        studentsInput.value = (testRow.student_emails || []).join(', ');
        durationInput.value = testRow.duration_minutes || '';
        notesSlot.innerHTML = '';
        notesEditor = ctestCreateRichEditor(testRow.notes_html || '', 'VD: Làm bài nghiêm túc, không dùng tài liệu...', '');
        notesSlot.appendChild(notesEditor);
        notesEditor.addEventListener('input', scheduleAutosave);
        renderSectionsEditor(testRow.sections && testRow.sections.length ? testRow.sections : null);

        const previousBanner = editorView.querySelector('.ctest-editor-version-banner');
        if (previousBanner) previousBanner.remove();
        const isBackup = ctestIsArchivedBackup(testRow);
        const isPaperExam = (testRow.sections || []).some(s => s.paper_style === 'exam');
        if (isBackup || isPaperExam) {
            const banner = document.createElement('div');
            banner.className = 'ctest-editor-version-banner' + (isBackup ? ' ctest-editor-backup-warning' : '');
            banner.textContent = isBackup
                ? '⚠️ BẢN SAO LƯU — Đây là bản đề cũ, KHÔNG giao cho học viên. Quay lại danh sách và chọn bài trong mục “BÀI ĐANG GIAO” để sửa đúng đề HV2.'
                : '✅ ĐỀ ĐANG GIAO — Phiên bản trình bày theo đề giấy. Khi học viên làm bài, câu hỏi được hiển thị gọn với đáp án A–D và dòng viết tự luận.';
            editorView.insertBefore(banner, editorView.firstChild);
        }
        deleteBtn.style.display = 'inline-block';
        publishBtn.textContent = testRow.status === 'published' ? '🔓 Đang giao bài (bấm để ẩn tạm)' : '📤 Lưu & Giao bài';
        saveStatusEl.textContent = '';
        showView('editor');
    }

    async function createNewTest() {
        try {
            const payload = {
                teacher_email: currentEmail,
                student_emails: [],
                title: 'Bài kiểm tra mới',
                notes_html: '',
                duration_minutes: null,
                sections: [{ id: ctestUid('sec'), title: 'Phần 1', instructions: '', questions: [] }],
                status: 'draft'
            };
            const { data, error } = await sb.from('custom_tests').insert(payload).select().single();
            if (error) throw error;
            myTestsCache.unshift(data);
            openEditorForTest(data);
        } catch (err) {
            alert('Không thể tạo bài kiểm tra mới: ' + err.message);
        }
    }
    if (createBtn) createBtn.addEventListener('click', createNewTest);

    if (publishBtn) {
        publishBtn.addEventListener('click', async () => {
            if (!currentEditingTestId) return;
            const payload = collectEditorPayload();
            if (!payload.student_emails.length) { alert('Hãy nhập ít nhất 1 email học viên trước khi giao bài.'); return; }
            const totalQuestions = payload.sections.reduce((sum, s) => sum + s.questions.length, 0);
            if (!totalQuestions) { alert('Hãy thêm ít nhất 1 câu hỏi trước khi giao bài.'); return; }
            const cached = myTestsCache.find(t => t.id === currentEditingTestId);
            const newStatus = (cached && cached.status === 'published') ? 'draft' : 'published';
            if (newStatus === 'published' && !LDDTestSkills.check(sectionsContainer)) return;
            try {
                const { error } = await sb.from('custom_tests').update(Object.assign({}, payload, { status: newStatus })).eq('id', currentEditingTestId);
                if (error) throw error;
                if (cached) Object.assign(cached, payload, { status: newStatus });
                publishBtn.textContent = newStatus === 'published' ? '🔓 Đang giao bài (bấm để ẩn tạm)' : '📤 Lưu & Giao bài';
                saveStatusEl.textContent = newStatus === 'published' ? '✅ Đã giao bài cho học viên.' : '⏸️ Đã ẩn bài (học viên không còn thấy).';
            } catch (err) {
                alert('Lưu thất bại: ' + err.message);
            }
        });
    }

    if (deleteBtn) {
        deleteBtn.addEventListener('click', async () => {
            if (!currentEditingTestId) return;
            try {
                // Never cascade-delete an attempt while a learner is still working.
                const { count, error: countError } = await sb
                    .from('custom_test_submissions')
                    .select('id', { count: 'exact', head: true })
                    .eq('test_id', currentEditingTestId)
                    .eq('status', 'in_progress');
                if (countError) throw countError;
                if ((count || 0) > 0) {
                    alert('Không thể xóa đề này vì vẫn có học viên đang làm bài. Hãy quay lại danh sách và dùng nút Ẩn bài để ngừng giao đề; bài làm đang thực hiện sẽ được giữ lại.');
                    return;
                }
                if (!confirm('Xoá vĩnh viễn bài kiểm tra này (kèm mọi bài nộp đã có)?')) return;
                const { error } = await sb.from('custom_tests').delete().eq('id', currentEditingTestId);
                if (error) throw error;
                myTestsCache = myTestsCache.filter(t => t.id !== currentEditingTestId);
                currentEditingTestId = null;
                showView('list');
                renderTeacherList();
            } catch (err) {
                alert('Xoá thất bại: ' + err.message);
            }
        });
    }

    // =====================================================================
    // ===== CHUYỂN ĐỔI GIỮA CÁC MÀN HÌNH ==================================
    // =====================================================================
    function showView(name) {
        listView.style.display   = name === 'list'   ? 'block' : 'none';
        editorView.style.display = name === 'editor' ? 'block' : 'none';
        takeView.style.display   = name === 'take'   ? 'block' : 'none';
        resultView.style.display = name === 'result' ? 'block' : 'none';
        if (name !== 'take') ctestTeardownAntiCheat();
    }

    if (ctestFolderCard) {
        ctestFolderCard.addEventListener('click', () => {
            kiemtraFolderGrid.style.display = 'none';
            ctestPanel.style.display = 'block';
            showView('list');
            loadAndRenderList();
        });
    }
    function backToFolders() {
        ctestPanel.style.display = 'none';
        kiemtraFolderGrid.style.display = '';
    }
    const listBackBtn = document.getElementById('ctest-list-back-btn');
    if (listBackBtn) listBackBtn.addEventListener('click', backToFolders);
    const editorBackBtn = document.getElementById('ctest-editor-back-btn');
    if (editorBackBtn) editorBackBtn.addEventListener('click', () => { showView('list'); loadAndRenderList(); });
    const takeBackBtn = document.getElementById('ctest-take-back-btn');
    if (takeBackBtn) takeBackBtn.addEventListener('click', () => {
        if (!confirm('Thoát khỏi bài làm? Tiến độ hiện tại đã được lưu, nhưng ĐỒNG HỒ ĐẾM GIỜ VẪN TIẾP TỤC CHẠY dù bạn không ở trong bài — hãy quay lại sớm để không bị hết giờ.')) return;
        showView('list'); loadAndRenderList();
    });
    const resultBackBtn = document.getElementById('ctest-result-back-btn');
    if (resultBackBtn) resultBackBtn.addEventListener('click', () => { showView('list'); loadAndRenderList(); });

    // =====================================================================
    // ===== DANH SÁCH BÀI KIỂM TRA ========================================
    // =====================================================================
    async function loadAndRenderList() {
        listContainer.innerHTML = '<p class="ctest-loading-msg">Đang tải danh sách bài kiểm tra...</p>';
        adminBar.style.display = isTeacher ? 'flex' : 'none';
        if (isTeacher) await renderTeacherList();
        else await renderStudentList();
    }

    // Bản sao lưu không phải bài đang giao. Giữ chúng để khôi phục nhưng
    // để trong mục thu gọn, tránh giáo viên mở nhầm bài cũ.
    function ctestIsArchivedBackup(test) {
        return /^\s*\[(?:BẢN SAO|SAO LƯU)(?:\s|\])/i.test(String((test && test.title) || ''));
    }

    async function renderTeacherList() {
        try {
            const { data: tests, error } = await sb.from('custom_tests')
                .select('*').eq('teacher_email', currentEmail).order('created_at', { ascending: false });
            if (error) throw error;
            myTestsCache = tests || [];
            if (!myTestsCache.length) {
                listContainer.innerHTML = '<p class="ctest-empty-msg">Chưa có bài kiểm tra nào. Bấm "➕ Tạo bài kiểm tra mới" để bắt đầu.</p>';
                return;
            }
            const testIds = myTestsCache.map(t => t.id);
            const { data: subs } = await sb.from('custom_test_submissions').select('*').in('test_id', testIds);
            const subsByTest = {};
            (subs || []).forEach(s => { (subsByTest[s.test_id] = subsByTest[s.test_id] || []).push(s); });

            listContainer.innerHTML = '';
            const submitted = (subs || []).filter(sub => sub.status === 'submitted');
            if (submitted.length) {
                const picker = document.createElement('select');
                picker.className = 'news-edit-input';
                picker.setAttribute('aria-label', 'Tổng hợp kiến thức theo học viên');
                picker.add(new Option('Tổng hợp kiến thức · Chọn học viên', ''));
                [...new Set(submitted.map(sub => sub.student_email))].sort().forEach(email => picker.add(new Option(email,email)));
                const reportHost = document.createElement('div');
                listContainer.append(picker, reportHost);
                picker.onchange = () => {
                    reportHost.replaceChildren();
                    if (!picker.value) return;
                    const rows = [];
                    myTestsCache.forEach(test => {
                        if (ctestIsArchivedBackup(test)) return;
                        const sub = (subsByTest[test.id] || []).filter(s => s.status === 'submitted' && s.student_email === picker.value)
                            .sort((a,b) => Date.parse(b.submitted_at) - Date.parse(a.submitted_at))[0];
                        if (!sub) return;
                        let number = 0;
                        const ctx = {overrides:sub.teacher_overrides || {}, skillRows:rows, testLabel:test.title + ' · '};
                        (test.sections || []).forEach(section => {
                            ctx.sectionTitle = section.title || '';
                            (section.questions || []).forEach(q => {
                                ctestResultQuestion(q, keyFor(section.id, q.id), sub.answers || {}, 'Câu ' + (++number) + '.', ctx);
                            });
                        });
                    });
                    reportHost.appendChild(LDDTestSkills.report(rows,'Tổng hợp các bài đã nộp · ' + picker.value));
                };
            }

            // Teacher-facing test library: group assignments by learner.
            // A test assigned to multiple learners appears in both groups,
            // but its original test ID and all submissions remain unchanged.
            const learnerGroups = new Map();
            const unassignedGroup = document.createElement('div');
            const archiveGroup = document.createElement('div');
            // "Newest first" uses created_at (not updated_at): editing an older
            // test must not unexpectedly move it ahead of newly assigned tests.
            const orderedTests = myTestsCache.slice().sort((a,b) =>
                (Date.parse(b.created_at || '') || 0) - (Date.parse(a.created_at || '') || 0)
                || String(b.id || '').localeCompare(String(a.id || '')));
            orderedTests.forEach(test => {
                const archived = ctestIsArchivedBackup(test);
                const recipients = [...new Set((test.student_emails || []).map(e =>
                    String(e || '').trim().toLowerCase()).filter(Boolean))];
                const targets = archived ? [null] : (recipients.length ? recipients : [null]);
                targets.forEach(studentEmail => {
                    const assignedEmails = studentEmail ? [studentEmail] : (archived ? recipients : []);
                    const createdAt = test.created_at ? new Date(test.created_at) : null;
                    const createdLabel = createdAt && Number.isFinite(createdAt.getTime())
                        ? 'Tạo ' + new Intl.DateTimeFormat('vi-VN', {day:'2-digit',month:'2-digit',year:'numeric',
                            timeZone:'Asia/Ho_Chi_Minh'}).format(createdAt)
                        : '';
                const row = document.createElement('div');
                row.className = 'ctest-test-row';
                const totalQ = (test.sections || []).reduce((sum, s) => sum + (s.questions || []).length, 0);
                const statusBadge = test.status === 'published'
                    ? '<span class="ctest-status-badge ctest-status-submitted">Đang giao bài</span>'
                    : '<span class="ctest-status-badge ctest-status-draft">Nháp</span>';
                const main = document.createElement('div');
                main.className = 'ctest-test-row-main';
                main.innerHTML =
                    '<div><div class="ctest-test-title">' + ctestEscape(test.title || '(chưa có tiêu đề)') + '</div>' +
                    '<div class="ctest-test-meta">' + totalQ + ' câu hỏi · ' +
                    (test.duration_minutes ? test.duration_minutes + ' phút' : 'không giới hạn giờ') + ' · ' +
                    (test.student_emails || []).length + ' học viên được giao · ' + createdLabel + '</div></div>' +
                    statusBadge;
                main.addEventListener('click', () => openEditorForTest(test));
                row.appendChild(main);

                const studentSubs = subsByTest[test.id] || [];
                if (assignedEmails.length) {
                    const statusList = document.createElement('div');
                    statusList.className = 'ctest-student-status-list';
                    assignedEmails.forEach(email => {
                        const sub = studentSubs.filter(s => s.student_email === email).sort((a,b) => Date.parse(b.updated_at || b.submitted_at || b.started_at || 0) - Date.parse(a.updated_at || a.submitted_at || a.started_at || 0))[0];
                        const item = document.createElement('div');
                        item.className = 'ctest-student-status-item';

                        const emailEl = document.createElement('span');
                        emailEl.className = 'ctest-student-email';
                        emailEl.textContent = email;
                        item.appendChild(emailEl);

                        const rightWrap = document.createElement('span');

                        let badgeEl;
                        if (!sub) {
                            badgeEl = document.createElement('span');
                            badgeEl.className = 'ctest-status-badge ctest-status-not-started';
                            badgeEl.textContent = 'Chưa làm';
                        } else if (sub.status === 'submitted') {
                            // [MỚI] Bấm vào huy hiệu điểm số để giảng viên xem chi tiết bài làm +
                            // chấm lại từng câu (sửa Đúng/Sai hoặc loại câu khỏi bài chấm).
                            badgeEl = document.createElement('button');
                            badgeEl.type = 'button';
                            badgeEl.className = 'ctest-status-badge ctest-status-submitted ctest-status-badge-clickable';
                            const pendingManual = ctestManualPendingCount(test, sub.teacher_overrides || {});
                            badgeEl.textContent = pendingManual > 0
                                ? 'Đã nộp — chờ chấm ' + pendingManual + ' câu'
                                : 'Đã nộp — ' + sub.score_correct + '/' + sub.score_total + (sub.teacher_graded_at ? ' 👨‍🏫' : '');
                            badgeEl.title = 'Bấm để xem & chấm lại bài này';
                            badgeEl.addEventListener('click', (e) => {
                                e.stopPropagation();
                                openResultView(test, sub, { editable: true });
                            });
                        } else {
                            badgeEl = document.createElement('span');
                            badgeEl.className = 'ctest-status-badge ctest-status-in-progress';
                            badgeEl.textContent = 'Đang làm bài';
                        }
                        rightWrap.appendChild(badgeEl);

                        if (sub && sub.status === 'submitted') {
                            const retryBtn = document.createElement('button');
                            retryBtn.type = 'button';
                            retryBtn.className = 'ctest-retry-btn';
                            retryBtn.textContent = '🔄 Cho làm lại';
                            retryBtn.addEventListener('click', async (e) => {
                                e.stopPropagation();
                                if (!confirm('Cho phép ' + email + ' làm lại bài này? Kết quả cũ sẽ bị xoá.')) return;
                                await sb.from('custom_test_submissions').delete().eq('id', sub.id);
                                renderTeacherList();
                            });
                            rightWrap.appendChild(retryBtn);
                        }

                        item.appendChild(rightWrap);
                        statusList.appendChild(item);
                    });
                    row.appendChild(statusList);
                }
                    if (archived) {
                        archiveGroup.appendChild(row);
                    } else if (!studentEmail) {
                        unassignedGroup.appendChild(row);
                    } else {
                        let group = learnerGroups.get(studentEmail);
                        if (!group) {
                            group = { rows: document.createElement('div'), total:0, completed:0, pending:0, drafts:0 };
                            learnerGroups.set(studentEmail, group);
                        }
                        group.rows.appendChild(row);
                        group.total++;
                        if (test.status === 'published') {
                            const sub = (subsByTest[test.id] || []).filter(s => s.student_email === studentEmail)
                                .sort((a,b) => Date.parse(b.updated_at || b.submitted_at || b.started_at || 0) -
                                    Date.parse(a.updated_at || a.submitted_at || a.started_at || 0))[0];
                            if (sub && sub.status === 'submitted') group.completed++;
                            else group.pending++;
                        } else group.drafts++;
                    }
                });
            });

            const learnerFilter = document.createElement('select');
            learnerFilter.className = 'news-edit-input ctest-student-group-filter';
            learnerFilter.setAttribute('aria-label', 'Lọc bài kiểm tra riêng theo học viên');
            learnerFilter.add(new Option('Tất cả học viên · Bài mới nhất ở trên', ''));
            const groupNodes = [];
            [...learnerGroups.entries()].forEach(([email,info],index) => {
                learnerFilter.add(new Option(email,email));
                const folder = document.createElement('details');
                folder.className = 'ctest-student-group';
                folder.dataset.studentEmail = email;
                folder.open = index === 0;
                const summary = document.createElement('summary');
                summary.className = 'ctest-student-group-summary';
                const name = document.createElement('strong');
                name.textContent = /^hv\d+@/i.test(email)
                    ? email.split('@')[0].toUpperCase() + ' · ' + email : email;
                const counts = document.createElement('span');
                counts.className = 'ctest-student-group-counts';
                counts.textContent = info.total + ' bài · ' + info.completed +
                    ' đã nộp · ' + info.pending + ' chưa xong' +
                    (info.drafts ? ' · ' + info.drafts + ' nháp' : '');
                summary.append(name,counts);
                info.rows.className = 'ctest-student-group-tests';
                folder.append(summary,info.rows);
                listContainer.appendChild(folder);
                groupNodes.push(folder);
            });
            if (learnerGroups.size) {
                listContainer.insertBefore(learnerFilter, groupNodes[0]);
                learnerFilter.addEventListener('change', () => {
                    groupNodes.forEach(folder => {
                        folder.hidden = Boolean(learnerFilter.value && folder.dataset.studentEmail !== learnerFilter.value);
                        if (learnerFilter.value === folder.dataset.studentEmail) folder.open = true;
                    });
                    if (unassignedFolder) unassignedFolder.hidden = Boolean(learnerFilter.value);
                });
            }
            let unassignedFolder = null;
            if (unassignedGroup.children.length) {
                unassignedFolder = document.createElement('details');
                unassignedFolder.className = 'ctest-student-group';
                const summary = document.createElement('summary');
                summary.className = 'ctest-student-group-summary';
                summary.textContent = '📝 Chưa gán học viên · ' + unassignedGroup.children.length + ' bài';
                unassignedFolder.append(summary,unassignedGroup);
                listContainer.appendChild(unassignedFolder);
            }
            if (archiveGroup.children.length) {
                const archive = document.createElement('details');
                archive.className = 'ctest-archive-group';
                const summary = document.createElement('summary');
                summary.textContent = '🗃️ BẢN SAO LƯU (' + archiveGroup.children.length +
                    ') — Nhấn để xem đề cũ, không phải bài đang giao';
                archive.appendChild(summary);
                const info = document.createElement('p');
                info.className = 'ctest-archive-note';
                info.textContent = 'Các bản sao lưu chỉ dùng để khôi phục, không tính vào danh sách bài đang giao của học viên.';
                archive.append(info,archiveGroup);
                listContainer.appendChild(archive);
            }
        } catch (err) {
            listContainer.innerHTML = '<p class="ctest-empty-msg">❌ Lỗi tải danh sách: ' + ctestEscape(err.message) + '</p>';
        }
    }

    async function renderStudentList() {
        try {
            const { data: tests, error } = await sb.from('custom_tests')
                .select('*').eq('status', 'published').contains('student_emails', [currentEmail])
                .order('created_at', { ascending: false });
            if (error) throw error;
            if (!tests || !tests.length) {
                listContainer.innerHTML = '<p class="ctest-empty-msg">Bạn chưa được giao bài kiểm tra riêng nào.</p>';
                return;
            }
            const testIds = tests.map(t => t.id);
            const { data: subs } = await sb.from('custom_test_submissions').select('*')
                .eq('student_email', currentEmail).in('test_id', testIds);
            const subByTest = {};
            (subs || []).forEach(s => { subByTest[s.test_id] = s; });

            listContainer.innerHTML = '';
            tests.forEach(test => {
                const sub = subByTest[test.id];
                const row = document.createElement('div');
                row.className = 'ctest-test-row';
                const totalQ = (test.sections || []).reduce((sum, s) => sum + (s.questions || []).length, 0);
                let badge;
                if (!sub) badge = '<span class="ctest-status-badge ctest-status-not-started">Chưa làm</span>';
                else if (sub.status === 'submitted') badge = '<span class="ctest-status-badge ctest-status-submitted">Đã nộp — ' + sub.score_correct + '/' + sub.score_total + '</span>';
                else {
                    // [MỚI] Đồng hồ đếm giờ chạy theo started_at, không dừng khi thoát ra ngoài,
                    // nên hiển thị rõ thời gian còn lại để học viên biết trước khi bấm vào làm tiếp,
                    // tránh trường hợp mở lại và bị tự động nộp gần như ngay lập tức mà không hiểu vì sao.
                    let remainLabel = 'Đang làm dở';
                    if (test.duration_minutes && sub.started_at) {
                        const elapsedSec = Math.floor((Date.now() - new Date(sub.started_at).getTime()) / 1000);
                        const remainSec = test.duration_minutes * 60 - elapsedSec;
                        remainLabel = remainSec > 0
                            ? 'Đang làm dở — còn ' + Math.ceil(remainSec / 60) + ' phút'
                            : 'Đang làm dở — đã hết giờ, sẽ tự nộp khi mở lại';
                    }
                    badge = '<span class="ctest-status-badge ctest-status-in-progress">' + remainLabel + '</span>';
                }
                const main = document.createElement('div');
                main.className = 'ctest-test-row-main';
                main.innerHTML =
                    '<div><div class="ctest-test-title">' + ctestEscape(test.title || '(chưa có tiêu đề)') + '</div>' +
                    '<div class="ctest-test-meta">' + totalQ + ' câu hỏi · ' +
                    (test.duration_minutes ? test.duration_minutes + ' phút' : 'không giới hạn giờ') + '</div></div>' +
                    badge;
                main.addEventListener('click', () => {
                    if (sub && sub.status === 'submitted') openResultView(test, sub);
                    else startOrResumeTest(test, sub);
                });
                row.appendChild(main);
                listContainer.appendChild(row);
            });
        } catch (err) {
            listContainer.innerHTML = '<p class="ctest-empty-msg">❌ Lỗi tải danh sách: ' + ctestEscape(err.message) + '</p>';
        } finally {
            // [MỚI] Học viên vừa xem qua danh sách -> đồng bộ lại badge số bài chưa làm
            // (không cần toast thông báo vì họ đang nhìn thấy danh sách ngay trước mắt)
            refreshCtestBadge({ notify: false });
        }
    }

    // =====================================================================
    // ===== HỌC VIÊN LÀM BÀI ==============================================
    // =====================================================================
    let currentTest = null;
    let currentSubmission = null;
    let currentAnswers = {};
    let violationCount = 0;
    let testTimerInterval = null;
    let remainingSeconds = null;
    let answerSaveTimer = null;
    let testStartedAtMs = null;

    function keyFor(sectionId, questionId, suffix) {
        return sectionId + ':' + questionId + (suffix ? ':' + suffix : '');
    }

    let ctestNavigationEntries = [];

    function scheduleAnswerAutosave() {
        if (window.LDDExamUI) window.LDDExamUI.refresh('ctest');
        clearTimeout(answerSaveTimer);
        answerSaveTimer = setTimeout(persistAnswers, 600);
    }
    async function persistAnswers() {
        if (!currentSubmission) return;
        try {
            await sb.from('custom_test_submissions').update({
                answers: currentAnswers,
                violation_count: violationCount
            }).eq('id', currentSubmission.id);
        } catch (err) { /* im lặng — sẽ thử lại ở lần gõ tiếp theo */ }
    }

    // ---- Render 1 câu hỏi cho màn hình LÀM BÀI (trả về .ctest-take-qblock) ----
    function renderTakeMcq(q, keyBase, labelPrefix) {
        const block = document.createElement('div');
        block.className = 'ctest-take-qblock';
        const promptHtml = '<span class="ctest-take-qnum">' + labelPrefix + '</span>' + (q.prompt || '');
        block.innerHTML = '<div class="ctest-take-qprompt">' + promptHtml + '</div>';
        if (q.image_url) {
            const img = document.createElement('img');
            img.className = 'ctest-take-image';
            img.src = q.image_url;
            ctestApplyImageWidth(img, q.image_width);
            block.appendChild(img);
        }
        const optWrap = document.createElement('div');
        optWrap.className = 'ctest-take-options';
        (q.options || []).forEach((opt, i) => {
            const label = document.createElement('label');
            label.className = 'ctest-take-option-label';
            const radio = document.createElement('input');
            radio.type = 'radio';
            radio.name = keyBase;
            radio.value = String(i);
            if (currentAnswers[keyBase] !== undefined && Number(currentAnswers[keyBase]) === i) radio.checked = true;
            radio.addEventListener('change', () => { currentAnswers[keyBase] = i; scheduleAnswerAutosave(); });
            const span = document.createElement('span');
            span.innerHTML = opt;
            label.appendChild(radio);
            label.appendChild(span);
            optWrap.appendChild(label);
        });
        block.appendChild(optWrap);
        return block;
    }

    function renderTakeMcqMulti(q, keyBase, labelPrefix) {
        const block = document.createElement('div');
        block.className = 'ctest-take-qblock';
        const promptHtml = '<span class="ctest-take-qnum">' + labelPrefix + '</span>' + (q.prompt || '');
        block.innerHTML = '<div class="ctest-take-qprompt">' + promptHtml + '</div>' +
            '<div class="ctest-multi-take-hint">👉 Câu này có thể có nhiều đáp án đúng — chọn tất cả đáp án em cho là đúng.</div>';
        if (q.image_url) {
            const img = document.createElement('img');
            img.className = 'ctest-take-image';
            img.src = q.image_url;
            ctestApplyImageWidth(img, q.image_width);
            block.appendChild(img);
        }
        const optWrap = document.createElement('div');
        optWrap.className = 'ctest-take-options';
        const saved = Array.isArray(currentAnswers[keyBase]) ? currentAnswers[keyBase] : [];
        const selectedSet = new Set(saved.map(Number));
        (q.options || []).forEach((opt, i) => {
            const label = document.createElement('label');
            label.className = 'ctest-take-option-label';
            const check = document.createElement('input');
            check.type = 'checkbox';
            check.value = String(i);
            check.checked = selectedSet.has(i);
            check.addEventListener('change', () => {
                const cur = new Set((Array.isArray(currentAnswers[keyBase]) ? currentAnswers[keyBase] : []).map(Number));
                if (check.checked) cur.add(i); else cur.delete(i);
                currentAnswers[keyBase] = Array.from(cur).sort((a, b) => a - b);
                scheduleAnswerAutosave();
            });
            const span = document.createElement('span');
            span.innerHTML = opt;
            label.appendChild(check);
            label.appendChild(span);
            optWrap.appendChild(label);
        });
        block.appendChild(optWrap);
        return block;
    }

    function renderTakeFillBlank(html, keyBase) {
        const { displayHtml, blanks } = ctestParseBlanks(html);
        const holder = document.createElement('div');
        holder.className = 'ctest-blank-render';
        holder.innerHTML = displayHtml;
        holder.querySelectorAll('.ctest-blank-slot').forEach(slot => {
            const idx = slot.getAttribute('data-blank-idx');
            const key = keyBase + ':blank:' + idx;
            const input = document.createElement('input');
            input.type = 'text';
            input.className = 'ctest-blank-input';
            input.autocomplete = 'off';
            input.autocapitalize = 'off';
            input.spellcheck = false;
            input.value = currentAnswers[key] || '';
            input.addEventListener('input', () => { currentAnswers[key] = input.value; scheduleAnswerAutosave(); });
            slot.replaceWith(input);
        });
        return { el: holder, blanks };
    }

    function renderTakeFillBlankBlock(q, keyBase, labelPrefix) {
        const block = document.createElement('div');
        block.className = 'ctest-take-qblock';
        const numEl = document.createElement('div');
        numEl.className = 'ctest-take-qprompt';
        numEl.innerHTML = '<span class="ctest-take-qnum">' + labelPrefix + '</span>Điền từ còn thiếu vào chỗ trống:';
        block.appendChild(numEl);
        if (q.image_url) {
            const img = document.createElement('img');
            img.className = 'ctest-take-image';
            img.src = q.image_url;
            ctestApplyImageWidth(img, q.image_width);
            block.appendChild(img);
        }
        const { el } = renderTakeFillBlank(q.html, keyBase);
        block.appendChild(el);
        return block;
    }

    function renderTakeReorder(q, keyBase, labelPrefix) {
        const block = document.createElement('div');
        block.className = 'ctest-take-qblock';
        const tokens = ctestTokenize(q.sentence);
        const numEl = document.createElement('div');
        numEl.className = 'ctest-take-qprompt';
        numEl.innerHTML = '<span class="ctest-take-qnum">' + labelPrefix + '</span>Sắp xếp lại các từ sau cho đúng thứ tự:';
        block.appendChild(numEl);

        const strip = document.createElement('div');
        strip.className = 'ctest-reorder-strip';
        const pool = document.createElement('div');
        pool.className = 'ctest-reorder-pool';
        block.appendChild(strip);
        block.appendChild(pool);

        const orderKey = keyBase + ':order';
        let stripIdx = Array.isArray(currentAnswers[orderKey]) ? currentAnswers[orderKey].slice() : [];
        let poolIdx = tokens.map((_, i) => i).filter(i => !stripIdx.includes(i));
        poolIdx = ctestShuffle(poolIdx);

        function render() {
            strip.innerHTML = '';
            pool.innerHTML = '';
            stripIdx.forEach(i => {
                const chip = document.createElement('span');
                chip.className = 'ctest-reorder-chip';
                chip.textContent = tokens[i];
                chip.addEventListener('click', () => {
                    stripIdx = stripIdx.filter(x => x !== i);
                    poolIdx.push(i);
                    currentAnswers[orderKey] = stripIdx.slice();
                    scheduleAnswerAutosave();
                    render();
                });
                strip.appendChild(chip);
            });
            poolIdx.forEach(i => {
                const chip = document.createElement('span');
                chip.className = 'ctest-reorder-chip';
                chip.textContent = tokens[i];
                chip.addEventListener('click', () => {
                    poolIdx = poolIdx.filter(x => x !== i);
                    stripIdx.push(i);
                    currentAnswers[orderKey] = stripIdx.slice();
                    scheduleAnswerAutosave();
                    render();
                });
                pool.appendChild(chip);
            });
        }
        render();
        currentAnswers[orderKey] = stripIdx.slice();
        return block;
    }

    function renderTakeReading(q, keyBase, labelPrefix) {
        const block = document.createElement('div');
        block.className = 'ctest-take-qblock';
        const numEl = document.createElement('div');
        numEl.className = 'ctest-take-qprompt';
        numEl.innerHTML = '<span class="ctest-take-qnum">' + labelPrefix + '</span>Đọc đoạn văn sau và trả lời câu hỏi:';
        block.appendChild(numEl);
        if (q.image_url) {
            const img = document.createElement('img');
            img.className = 'ctest-take-image';
            img.src = q.image_url;
            ctestApplyImageWidth(img, q.image_width);
            block.appendChild(img);
        }
        const passage = document.createElement('div');
        passage.className = 'ctest-take-instructions ctest-take-passage';
        passage.innerHTML = q.passage || '';
        block.appendChild(passage);
        (q.sub_questions || []).forEach((sq, i) => {
            block.appendChild(renderTakeQuestion(sq, keyBase + ':sub:' + i, labelPrefix.replace(/\.$/, '') + String.fromCharCode(97 + i) + ') '));
        });
        return block;
    }

    function renderTakeEssay(part, keyBase, labelPrefix) {
        const block = document.createElement('div');
        block.className = 'ctest-take-qblock';
        const numEl = document.createElement('div');
        numEl.className = 'ctest-take-qprompt';
        numEl.innerHTML = '<span class="ctest-take-qnum">' + labelPrefix + '</span>' + (part.prompt || '');
        block.appendChild(numEl);
        if (part.image_url) {
            const img = document.createElement('img');
            img.className = 'ctest-take-image';
            img.src = part.image_url;
            ctestApplyImageWidth(img, part.image_width);
            block.appendChild(img);
        }
        const textarea = document.createElement('textarea');
        textarea.className = 'news-edit-input';
        const paperMode = currentTest && (currentTest.sections || []).some(sec => sec.paper_style === 'exam');
        textarea.rows = paperMode ? 2 : 3;
        textarea.style.width = '100%';
        if (paperMode) {
            textarea.classList.add('ctest-paper-writing-input');
            textarea.placeholder = 'Viết cả câu hoàn chỉnh vào đây...';
            textarea.setAttribute('aria-label', 'Câu trả lời tự luận: ' + labelPrefix);
        }
        textarea.value = typeof currentAnswers[keyBase] === 'string' ? currentAnswers[keyBase] : '';
        textarea.addEventListener('input', () => { currentAnswers[keyBase] = textarea.value; scheduleAnswerAutosave(); });
        block.appendChild(textarea);
        return block;
    }

    function renderTakeMixed(q, keyBase, labelPrefix) {
        const block = document.createElement('div');
        block.className = 'ctest-take-qblock';
        const numEl = document.createElement('div');
        numEl.className = 'ctest-take-qprompt';
        numEl.innerHTML = '<span class="ctest-take-qnum">' + labelPrefix + '</span>Hoàn thành các phần sau:';
        block.appendChild(numEl);
        ctestNormalizeMixedParts(q).forEach((part, i) => {
            const subKey = keyBase + ':part:' + i;
            const subLabel = labelPrefix.replace(/\.$/, '') + String.fromCharCode(97 + i) + ') ';
            block.appendChild(renderTakeQuestion(part, subKey, subLabel));
        });
        return block;
    }

    function renderTakeMatching(q, keyBase, labelPrefix) {
        const block = document.createElement('div');
        block.className = 'ctest-take-qblock';
        const numEl = document.createElement('div');
        numEl.className = 'ctest-take-qprompt';
        numEl.innerHTML = '<span class="ctest-take-qnum">' + labelPrefix + '</span>Nối cột trái với cột phải tương ứng:';
        block.appendChild(numEl);
        if (q.image_url) {
            const img = document.createElement('img');
            img.className = 'ctest-take-image';
            img.src = q.image_url;
            ctestApplyImageWidth(img, q.image_width);
            block.appendChild(img);
        }
        const wrap = document.createElement('div');
        wrap.className = 'ctest-match-take-wrap';
        const leftCol = document.createElement('div');
        leftCol.className = 'ctest-match-take-col';
        const rightCol = document.createElement('div');
        rightCol.className = 'ctest-match-take-col';
        wrap.appendChild(leftCol);
        wrap.appendChild(rightCol);
        block.appendChild(wrap);

        const pairsKey = keyBase + ':pairs';
        const pairs = currentAnswers[pairsKey] && typeof currentAnswers[pairsKey] === 'object' ? Object.assign({}, currentAnswers[pairsKey]) : {};
        const shuffledRightOrder = ctestShuffle((q.right || []).map((_, i) => i));
        let selectedLeft = null;
        const leftEls = [], rightEls = [];

        function badgeFor(leftIndex) {
            return leftIndex + 1;
        }
        function refreshVisuals() {
            leftEls.forEach((el, li) => {
                el.classList.toggle('ctest-match-selected', selectedLeft === li);
                el.classList.toggle('ctest-match-paired', pairs[li] !== undefined);
                el.querySelector('.ctest-match-badge-slot').textContent = pairs[li] !== undefined ? '✓ ' : '';
            });
            rightEls.forEach(({ el, rIdx }) => {
                const pairedLeft = Object.keys(pairs).find(li => pairs[li] === rIdx);
                el.classList.toggle('ctest-match-paired', pairedLeft !== undefined);
                el.querySelector('.ctest-match-badge-slot').textContent = pairedLeft !== undefined ? (Number(pairedLeft) + 1) + '↔ ' : '';
            });
        }
        (q.left || []).forEach((text, li) => {
            const item = document.createElement('div');
            item.className = 'ctest-match-take-item';
            item.innerHTML = '<span class="ctest-match-badge-slot"></span>' + (li + 1) + '. ' + text;
            item.addEventListener('click', () => { selectedLeft = li; refreshVisuals(); });
            leftCol.appendChild(item);
            leftEls.push(item);
        });
        shuffledRightOrder.forEach(rIdx => {
            const item = document.createElement('div');
            item.className = 'ctest-match-take-item';
            item.innerHTML = '<span class="ctest-match-badge-slot"></span>' + (q.right || [])[rIdx];
            item.addEventListener('click', () => {
                if (selectedLeft === null) return;
                pairs[selectedLeft] = rIdx;
                currentAnswers[pairsKey] = Object.assign({}, pairs);
                scheduleAnswerAutosave();
                selectedLeft = null;
                refreshVisuals();
            });
            rightCol.appendChild(item);
            rightEls.push({ el: item, rIdx });
        });
        refreshVisuals();
        currentAnswers[pairsKey] = Object.assign({}, pairs);
        return block;
    }

    function renderTakeWordbank(q, keyBase, labelPrefix) {
        const block = document.createElement('div');
        block.className = 'ctest-take-qblock';
        const numEl = document.createElement('div');
        numEl.className = 'ctest-take-qprompt';
        numEl.innerHTML = '<span class="ctest-take-qnum">' + labelPrefix + '</span>Chọn từ thích hợp trong khung để điền vào đoạn văn:';
        block.appendChild(numEl);

        const { blanks } = ctestParseBlanks(q.html);
        const bankWords = ctestShuffle(blanks);
        const bankBox = document.createElement('div');
        bankBox.className = 'ctest-wordbank-box';
        bankWords.forEach(w => {
            const chip = document.createElement('span');
            chip.className = 'ctest-wordbank-word';
            chip.textContent = w;
            bankBox.appendChild(chip);
        });
        block.appendChild(bankBox);

        const { displayHtml } = ctestParseBlanks(q.html);
        const holder = document.createElement('div');
        holder.className = 'ctest-blank-render';
        holder.innerHTML = displayHtml;
        holder.querySelectorAll('.ctest-blank-slot').forEach(slot => {
            const idx = slot.getAttribute('data-blank-idx');
            const key = keyBase + ':blank:' + idx;
            const select = document.createElement('select');
            select.className = 'ctest-blank-select';
            const emptyOpt = document.createElement('option');
            emptyOpt.value = '';
            emptyOpt.textContent = '— chọn —';
            select.appendChild(emptyOpt);
            bankWords.forEach(w => {
                const opt = document.createElement('option');
                opt.value = w;
                opt.textContent = w;
                select.appendChild(opt);
            });
            select.value = currentAnswers[key] || '';
            select.addEventListener('change', () => { currentAnswers[key] = select.value; scheduleAnswerAutosave(); });
            slot.replaceWith(select);
        });
        block.appendChild(holder);
        return block;
    }

    function renderTakeListening(q, keyBase, labelPrefix) {
        const block = document.createElement('div');
        block.className = 'ctest-take-qblock';
        const numEl = document.createElement('div');
        numEl.className = 'ctest-take-qprompt';
        numEl.innerHTML = '<span class="ctest-take-qnum">' + labelPrefix + '</span>Nghe đoạn ghi âm sau và trả lời câu hỏi:';
        block.appendChild(numEl);
        if (q.audio_url) {
            const audio = document.createElement('audio');
            audio.controls = true;
            wireSecureAudioEl(audio); // [MỚI] kiểm tra băng thông lúc bấm Play
            audio.src = q.audio_url;
            audio.style.width = '100%';
            audio.style.marginBottom = '10px';
            block.appendChild(audio);
        }
        (q.sub_questions || []).forEach((sq, i) => {
            const subLabel = labelPrefix.replace(/\.$/, '') + String.fromCharCode(97 + i) + ') ';
            const subKey = keyBase + ':sub:' + i;
            block.appendChild(renderTakeQuestion(sq, subKey, subLabel));
        });
        return block;
    }

    function renderTakeUnsupported(q, labelPrefix) {
        const block = document.createElement('div');
        block.className = 'ctest-take-qblock';
        block.textContent = labelPrefix + '⚠️ Câu hỏi chưa được cấu hình đúng. Vui lòng báo giáo viên trước khi nộp.';
        return block;
    }

    function renderTakeQuestion(q, keyBase, labelPrefix) {
        const element = renderTakeQuestionContent(q, keyBase, labelPrefix);
        const type = ctestResolveQuestionType(q);
        if (!['reading', 'listening', 'mixed'].includes(type)) {
            const label = labelPrefix.replace(/^Câu\s*/, '').trim().replace(/\.\s*([a-z])\)$/, '.$1').replace(/[.)]$/, '');
            ctestNavigationEntries.push({
                label, element,
                answered: () => ctestMissingForQuestion(q, keyBase, currentAnswers) === 0
            });
        }
        return element;
    }

    function renderTakeQuestionContent(q, keyBase, labelPrefix) {
        switch (ctestResolveQuestionType(q)) {
            case 'mcq': return renderTakeMcq(q, keyBase, labelPrefix);
            case 'mcq_multi': return renderTakeMcqMulti(q, keyBase, labelPrefix);
            case 'fill_blank': return renderTakeFillBlankBlock(q, keyBase, labelPrefix);
            case 'reorder': return renderTakeReorder(q, keyBase, labelPrefix);
            case 'reading': return renderTakeReading(q, keyBase, labelPrefix);
            case 'mixed': return renderTakeMixed(q, keyBase, labelPrefix);
            case 'matching': return renderTakeMatching(q, keyBase, labelPrefix);
            case 'wordbank': return renderTakeWordbank(q, keyBase, labelPrefix);
            case 'listening': return renderTakeListening(q, keyBase, labelPrefix);
            case 'essay': return renderTakeEssay(q, keyBase, labelPrefix);
            default: return renderTakeUnsupported(q, labelPrefix);
        }
    }

    // =====================================================================
    // ===== CHỐNG GIAN LẬN (chụp màn hình / copy / chuyển tab) ===========
    // Xem ghi chú ở đầu file: không thể chặn tuyệt đối việc chụp màn hình
    // ở cấp hệ điều hành — đây là các biện pháp khả thi tốt nhất từ web.
    // =====================================================================
    const CTEST_RELOAD_FLAG_KEY = 'ctest_reloading_flag';
    let antiCheatActive = false;
    let hiddenSinceMs = null;
    let hiddenCheckTimer = null;

    function ctestRecordViolation(reason) {
        if (!antiCheatActive || !currentSubmission) return;
        violationCount++;
        persistAnswers();
        if (violationCount >= 3) {
            violationBanner.style.display = 'block';
            violationBanner.textContent = '🚫 Bạn đã vi phạm lần thứ 3 (' + reason + '). Bài làm đã được TỰ ĐỘNG NỘP.';
            submitTest(true);
        } else {
            violationBanner.style.display = 'block';
            violationBanner.textContent = '⚠️ Cảnh báo vi phạm lần ' + violationCount + '/3 (' + reason + '). Vi phạm lần thứ 3, bài sẽ tự động được nộp.';
        }
    }

    // [SỬA LỖI] Trước đây CHỈ CẦN document bị "hidden" rồi "visible" lại — dù chỉ
    // trong tích tắc (do thông báo hệ thống, popup xin quyền, trình quản lý mật
    // khẩu tự bật lên, chuyển app rồi quay lại ngay trên điện thoại...) — là đã
    // bị tính 1 lần vi phạm ngay lập tức. Vì vậy có thể bị "TỰ ĐỘNG NỘP" bài dù
    // học viên không hề chủ động chuyển tab/cửa sổ. Nay chỉ tính là vi phạm nếu
    // thời gian bị ẩn đi >= CTEST_HIDDEN_GRACE_MS (mặc định 1.5 giây).
    const CTEST_HIDDEN_GRACE_MS = 1500;
    function ctestOnVisibilityChange() {
        if (document.hidden) {
            hiddenSinceMs = Date.now();
        } else if (hiddenSinceMs !== null) {
            const hiddenDurationMs = Date.now() - hiddenSinceMs;
            let wasReload = false;
            try { wasReload = sessionStorage.getItem(CTEST_RELOAD_FLAG_KEY) === '1'; } catch (e) {}
            hiddenSinceMs = null;
            if (!wasReload && hiddenDurationMs >= CTEST_HIDDEN_GRACE_MS) ctestRecordViolation('chuyển sang tab/cửa sổ khác');
            try { sessionStorage.removeItem(CTEST_RELOAD_FLAG_KEY); } catch (e) {}
        }
    }
    function ctestOnBeforeUnload() {
        try { sessionStorage.setItem(CTEST_RELOAD_FLAG_KEY, '1'); } catch (e) {}
    }
    function ctestOnCopyCut(e) {
        e.preventDefault();
        ctestRecordViolation('cố gắng copy nội dung bài kiểm tra');
    }
    function ctestOnContextMenu(e) {
        e.preventDefault();
    }
    function ctestOnKeyDown(e) {
        if (e.key === 'PrintScreen') { ctestRecordViolation('cố gắng chụp màn hình'); }
        const blockedCombo = (e.key === 'F12') ||
            ((e.ctrlKey || e.metaKey) && e.shiftKey && ['I', 'J', 'C', 'i', 'j', 'c'].includes(e.key)) ||
            ((e.ctrlKey || e.metaKey) && ['u', 'U', 'p', 'P', 's', 'S'].includes(e.key));
        if (blockedCombo) { e.preventDefault(); ctestRecordViolation('cố gắng dùng công cụ không được phép'); }
    }
    function ctestOnKeyUp(e) {
        if (e.key === 'PrintScreen') { ctestRecordViolation('cố gắng chụp màn hình'); }
    }

    function ctestSetupAntiCheat() {
        if (antiCheatActive) return;
        antiCheatActive = true;
        hiddenSinceMs = null;
        takeView.classList.add('ctest-no-select');
        document.addEventListener('visibilitychange', ctestOnVisibilityChange);
        window.addEventListener('beforeunload', ctestOnBeforeUnload);
        takeView.addEventListener('copy', ctestOnCopyCut);
        takeView.addEventListener('cut', ctestOnCopyCut);
        takeView.addEventListener('contextmenu', ctestOnContextMenu);
        document.addEventListener('keydown', ctestOnKeyDown);
        document.addEventListener('keyup', ctestOnKeyUp);
    }
    function ctestTeardownAntiCheat() {
        if (!antiCheatActive) return;
        antiCheatActive = false;
        takeView.classList.remove('ctest-no-select');
        document.removeEventListener('visibilitychange', ctestOnVisibilityChange);
        window.removeEventListener('beforeunload', ctestOnBeforeUnload);
        takeView.removeEventListener('copy', ctestOnCopyCut);
        takeView.removeEventListener('cut', ctestOnCopyCut);
        takeView.removeEventListener('contextmenu', ctestOnContextMenu);
        document.removeEventListener('keydown', ctestOnKeyDown);
        document.removeEventListener('keyup', ctestOnKeyUp);
        clearInterval(testTimerInterval);
        testTimerInterval = null;
    }

    // =====================================================================
    // ===== ĐỒNG HỒ ĐẾM GIỜ ================================================
    // =====================================================================
    function ctestStartTimer(durationMinutes, startedAtIso) {
        clearInterval(testTimerInterval);
        if (!durationMinutes) { takeTimerEl.style.display = 'none'; return; }
        takeTimerEl.style.display = 'inline-block';
        const startedAtMs = startedAtIso ? new Date(startedAtIso).getTime() : Date.now();
        const totalSeconds = durationMinutes * 60;
        function tick() {
            const elapsed = Math.floor((Date.now() - startedAtMs) / 1000);
            const remaining = Math.max(0, totalSeconds - elapsed);
            const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
            const ss = String(remaining % 60).padStart(2, '0');
            takeTimerEl.textContent = '⏱️ ' + mm + ':' + ss;
            takeTimerEl.classList.toggle('ctest-timer-low', remaining <= 60);
            if (remaining <= 0) {
                clearInterval(testTimerInterval);
                violationBanner.style.display = 'block';
                violationBanner.textContent = '⏰ Hết thời gian làm bài — bài làm đã được tự động nộp.';
                submitTest(true);
            }
        }
        tick();
        testTimerInterval = setInterval(tick, 1000);
    }

    // =====================================================================
    // ===== BẮT ĐẦU / TIẾP TỤC LÀM BÀI ====================================
    // =====================================================================
    function renderTakeSections(test) {
        // Only tests explicitly opted in use the exam-paper presentation.
        const paperMode = (test.sections || []).some(sec => sec.paper_style === 'exam');
        takeView.classList.toggle('ctest-paper-mode', paperMode);
        takeTitleEl.textContent = test.title || '';
        // Stable ID for each learner's annotations; never rely on a possibly repeated title.
        takeView.dataset.annotationTestId = String(test.id || '');
        if (test.notes_html && test.notes_html.trim()) {
            takeNotesEl.style.display = 'block';
            takeNotesEl.innerHTML = test.notes_html;
        } else {
            takeNotesEl.style.display = 'none';
        }
        violationBanner.style.display = violationCount > 0 ? 'block' : 'none';
        if (violationCount > 0) violationBanner.textContent = '⚠️ Bạn đã vi phạm ' + violationCount + '/3 lần trước đó trong bài này.';

        takeSectionsEl.innerHTML = '';
        ctestNavigationEntries = [];
        let qNum = 0;
        (test.sections || []).forEach(section => {
            const secEl = document.createElement('div');
            secEl.className = 'ctest-take-section';
            secEl.innerHTML = '<div class="ctest-take-section-title">' + ctestEscape(section.title || '') + '</div>';
            if (section.instructions && section.instructions.trim()) {
                const instr = document.createElement('div');
                instr.className = 'ctest-take-instructions';
                instr.innerHTML = section.instructions;
                secEl.appendChild(instr);
            }
            (section.questions || []).forEach(q => {
                qNum++;
                const keyBase = keyFor(section.id, q.id);
                secEl.appendChild(renderTakeQuestion(q, keyBase, (paperMode ? String(qNum) : 'Câu ' + qNum) + '. '));
            });
            takeSectionsEl.appendChild(secEl);
        });
        if (window.LDDExamUI) window.LDDExamUI.setQuestions('ctest', ctestNavigationEntries);
    }

    async function startOrResumeTest(test, existingSubmission) {
        currentTest = test;
        violationCount = 0;
        currentAnswers = {};
        try {
            if (!existingSubmission) {
                const { data, error } = await sb.from('custom_test_submissions').insert({
                    test_id: test.id, student_email: currentEmail, answers: {}, violation_count: 0,
                    status: 'in_progress', started_at: new Date().toISOString(), attempt_number: 1
                }).select().single();
                if (error) throw error;
                currentSubmission = data;
            } else {
                currentSubmission = existingSubmission;
                currentAnswers = existingSubmission.answers || {};
                violationCount = existingSubmission.violation_count || 0;
            }
        } catch (err) {
            alert('Không thể mở bài kiểm tra: ' + err.message);
            return;
        }
        // [MỚI] Đồng hồ đếm giờ tính theo started_at (thời điểm MỞ ĐẦU TIÊN), không dừng khi
        // thoát ra ngoài. Nếu học viên từng mở bài này trước đó rồi thoát ra, phần lớn (hoặc
        // toàn bộ) thời gian có thể đã trôi qua trong lúc họ không ở trong bài — báo rõ điều
        // này để tránh cảm giác "vừa mới làm đã tự động nộp" mà không hiểu vì sao.
        if (existingSubmission && test.duration_minutes) {
            const elapsedSec = Math.floor((Date.now() - new Date(currentSubmission.started_at).getTime()) / 1000);
            const remainSec = test.duration_minutes * 60 - elapsedSec;
            if (remainSec <= 0) {
                alert('⏰ Bạn đã mở bài này trước đó và thời gian làm bài (' + test.duration_minutes + ' phút) đã hết trong lúc bạn không ở trong bài. Bài sẽ được tự động nộp ngay bây giờ.');
            } else if (remainSec <= 120) {
                alert('⚠️ Bạn đã mở bài này trước đó — chỉ còn khoảng ' + Math.ceil(remainSec / 60) + ' phút trước khi hết giờ (đồng hồ vẫn chạy cả lúc bạn không ở trong bài).');
            }
        }
        showView('take');
        renderTakeSections(test);
        ctestSetupAntiCheat();
        ctestStartTimer(test.duration_minutes, currentSubmission.started_at);
    }

    function ctestValueMissing(v) {
        return v === undefined || v === null || (typeof v === 'string' && !v.trim());
    }

    function ctestMissingForQuestion(q, keyBase, answers) {
        switch (ctestResolveQuestionType(q)) {
            case 'mcq':
                return ctestValueMissing(answers[keyBase]) ? 1 : 0;
            case 'mcq_multi':
                return Array.isArray(answers[keyBase]) && answers[keyBase].length ? 0 : 1;
            case 'fill_blank':
            case 'wordbank': {
                const blanks = ctestParseBlanks(q.html).blanks || [];
                return blanks.reduce((n, _word, i) => n + (ctestValueMissing(answers[keyBase + ':blank:' + i]) ? 1 : 0), 0);
            }
            case 'reorder': {
                const need = ctestTokenize(q.sentence).length;
                const got = Array.isArray(answers[keyBase + ':order']) ? answers[keyBase + ':order'].length : 0;
                return got === need ? 0 : 1;
            }
            case 'reading':
                return (q.sub_questions || []).reduce((n, sq, i) => n + ctestMissingForQuestion(sq, keyBase + ':sub:' + i, answers), 0);
            case 'mixed':
                return ctestNormalizeMixedParts(q).reduce((n, part, i) => n + ctestMissingForQuestion(part, keyBase + ':part:' + i, answers), 0);
            case 'matching': {
                const pairs = answers[keyBase + ':pairs'];
                return (q.left || []).reduce((n, _item, i) => n + (!pairs || pairs[i] === undefined ? 1 : 0), 0);
            }
            case 'listening':
                return (q.sub_questions || []).reduce((n, sq, i) => n + ctestMissingForQuestion(sq, keyBase + ':sub:' + i, answers), 0);
            case 'essay':
                return ctestValueMissing(answers[keyBase]) ? 1 : 0;
            default:
                return 1; // type lỗi: không cho nộp như MCQ
        }
    }

    function ctestCountMissingAnswers(test, answers) {
        let missing = 0;
        (test.sections || []).forEach(section => {
            (section.questions || []).forEach(q => {
                missing += ctestMissingForQuestion(q, keyFor(section.id, q.id), answers || {});
            });
        });
        return missing;
    }

    if (submitBtn) {
        submitBtn.addEventListener('click', () => {
            const missing = ctestCountMissingAnswers(currentTest, currentAnswers);
            if (missing > 0) {
                alert('Bạn còn ' + missing + ' câu/ý chưa trả lời. Hãy hoàn thành tất cả trước khi nộp bài.');
                return;
            }
            if (!confirm('Nộp bài ngay bây giờ? Bạn sẽ không thể sửa lại câu trả lời sau khi nộp.')) return;
            submitTest(false);
        });
    }

    // =====================================================================
    // ===== CHẤM ĐIỂM + HIỂN THỊ KẾT QUẢ ==================================
    // Quy ước hiển thị (theo đúng yêu cầu): đáp án SAI → chữ đỏ + hiện đáp
    // án đúng kế bên; đáp án ĐÚNG → không cần hiện thêm gì.
    // =====================================================================
    // [MỚI] HỆ THỐNG GIẢNG VIÊN CHẤM LẠI TỪNG CÂU (sau khi học viên đã nộp bài) ================
    // "ctx" (nếu có) mang theo:
    //   - overrides: map { [key]: 'force_correct' | 'force_wrong' | 'excluded' } — các chỉnh sửa
    //     giảng viên đã áp cho từng câu/ý nhỏ (key trùng với khoá đáp án dùng để chấm tự động).
    //   - editable: true khi đang ở màn hình GIẢNG VIÊN xem & chấm lại (ẩn khi học viên tự xem).
    //   - onOverrideChange(key, value): gọi khi giảng viên bấm 1 trong các nút chỉnh sửa.
    // key dùng ĐÚNG cấp độ nhỏ nhất đang được tính điểm (1 câu trắc nghiệm, 1 chỗ trống, 1 cặp
    // nối từ...) — nhờ vậy các câu dạng "gộp" (Bài đọc/Bài nghe/Câu hỏi hỗn hợp) tự động có luôn
    // nút chỉnh sửa cho từng ý nhỏ bên trong vì chúng gọi lại đúng các hàm chấm-lá bên dưới.
    function ctestApplyOverride(key, ctx, naturalOk) {
        const ov = ctx && ctx.overrides ? ctx.overrides[key] : null;
        if (ov === 'excluded') return { ok: naturalOk, excluded: true };
        if (ov === 'force_correct') return { ok: true, excluded: false };
        if (ov === 'force_wrong') return { ok: false, excluded: false };
        return { ok: naturalOk, excluded: false };
    }

    function ctestOverrideControl(key, ctx, compact, manualGrading) {
        if (!ctx || !ctx.editable) return null;
        const ov = (ctx.overrides || {})[key] || null;
        const wrap = document.createElement('span');
        wrap.className = 'ctest-override-row' + (compact ? ' ctest-override-compact' : '');
        if (!compact) {
            const stateEl = document.createElement('div');
            stateEl.className = 'ctest-override-state';
            stateEl.textContent = ov === 'excluded' ? '🗑️ Đã loại khỏi bài chấm'
                : ov === 'force_correct' ? '✅ Giảng viên chấm: Đúng'
                : ov === 'force_wrong' ? '❌ Giảng viên chấm: Sai'
                : manualGrading ? '⏳ Chờ giảng viên chấm'
                : '🤖 Đang chấm tự động';
            wrap.appendChild(stateEl);
        }
        const btnRow = document.createElement('span');
        btnRow.className = 'ctest-override-btns';
        [
            { act: 'force_correct', label: compact ? '✅' : 'Đánh dấu Đúng', title: 'Đánh dấu câu này là ĐÚNG', cls: 'ctest-ov-active-correct' },
            { act: 'force_wrong',   label: compact ? '❌' : 'Đánh dấu Sai',  title: 'Đánh dấu câu này là SAI',  cls: 'ctest-ov-active-wrong' },
            { act: 'excluded',      label: compact ? '🗑️' : 'Bỏ câu này',   title: 'Loại câu này khỏi bài chấm (không tính vào tổng điểm)', cls: 'ctest-ov-active-exclude' }
        ].forEach(b => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ctest-ov-btn' + (ov === b.act ? ' ' + b.cls : '');
            btn.title = b.title;
            btn.textContent = b.label;
            btn.addEventListener('click', () => ctx.onOverrideChange(key, b.act));
            btnRow.appendChild(btn);
        });
        if (ov) {
            const resetBtn = document.createElement('button');
            resetBtn.type = 'button';
            resetBtn.className = 'ctest-ov-btn ctest-ov-reset';
            resetBtn.title = manualGrading ? 'Đưa câu này về trạng thái chờ giảng viên chấm' : 'Bỏ chỉnh sửa, quay về chấm tự động';
            resetBtn.textContent = compact ? '↺' : (manualGrading ? '↺ Chờ chấm' : '↺ Tự động');
            resetBtn.addEventListener('click', () => ctx.onOverrideChange(key, null));
            btnRow.appendChild(resetBtn);
        }
        wrap.appendChild(btnRow);
        return wrap;
    }

    function ctestBlankResultNode(html, keyBase, answers, ctx) {
        const { displayHtml, blanks } = ctestParseBlanks(html);
        const holder = document.createElement('div');
        holder.className = 'ctest-blank-render';
        holder.innerHTML = displayHtml;
        let correct = 0, total = 0;
        holder.querySelectorAll('.ctest-blank-slot').forEach(slot => {
            const idx = Number(slot.getAttribute('data-blank-idx'));
            const key = keyBase + ':blank:' + idx;
            const given = answers[key] || '';
            const correctWord = blanks[idx];
            const naturalOk = ctestNormalize(given) === ctestNormalize(correctWord);
            const { ok, excluded } = ctestApplyOverride(key, ctx, naturalOk);
            if (!excluded) { total++; if (ok) correct++; }
            const span = document.createElement('span');
            span.className = 'ctest-blank-result ' + (excluded ? 'ctest-excluded' : (ok ? 'ctest-ok' : 'ctest-wrong'));
            span.textContent = ok ? (given || correctWord) : ((given ? given : '(bỏ trống)') + ' → ' + correctWord);
            const wrap = document.createElement('span');
            wrap.className = 'ctest-blank-wrap';
            wrap.appendChild(span);
            const ctrl = ctestOverrideControl(key, ctx, true);
            if (ctrl) wrap.appendChild(ctrl);
            slot.replaceWith(wrap);
        });
        return { el: holder, correct, total };
    }

    function ctestResultQBlock(labelPrefix, promptHtml) {
        const block = document.createElement('div');
        block.className = 'ctest-take-qblock';
        const p = document.createElement('div');
        p.className = 'ctest-take-qprompt';
        p.innerHTML = '<span class="ctest-take-qnum">' + labelPrefix + '</span>' + (promptHtml || '');
        block.appendChild(p);
        return block;
    }

    function ctestResultMcq(q, keyBase, answers, labelPrefix, ctx) {
        const block = ctestResultQBlock(labelPrefix, q.prompt);
        if (q.image_url) {
            const img = document.createElement('img');
            img.className = 'ctest-take-image';
            img.src = q.image_url;
            ctestApplyImageWidth(img, q.image_width);
            block.appendChild(img);
        }
        const given = answers[keyBase];
        const naturalOk = given !== undefined && Number(given) === Number(q.correct);
        const { ok: isCorrect, excluded } = ctestApplyOverride(keyBase, ctx, naturalOk);
        const optWrap = document.createElement('div');
        optWrap.className = 'ctest-take-options';
        (q.options || []).forEach((opt, i) => {
            const row = document.createElement('div');
            row.className = 'ctest-take-option-label';
            let html = opt;
            if (!isCorrect && Number(given) === i) html = '<span class="ctest-result-item-wrong">' + opt + '</span>';
            if (!isCorrect && i === q.correct) html += '<span class="ctest-result-correct-tag">← đáp án đúng</span>';
            row.innerHTML = html;
            optWrap.appendChild(row);
        });
        block.appendChild(optWrap);
        if (excluded) block.classList.add('ctest-q-excluded');
        const ctrl = ctestOverrideControl(keyBase, ctx);
        if (ctrl) block.appendChild(ctrl);
        return { el: block, correct: excluded ? 0 : (isCorrect ? 1 : 0), total: excluded ? 0 : 1 };
    }

    // Chấm điểm kiểu "tất cả hoặc không": học viên phải chọn ĐÚNG và ĐỦ mọi đáp án
    // đúng, không thừa không thiếu, thì mới được 1 điểm cho cả câu (giống cách câu
    // trắc nghiệm 1 đáp án luôn tính 1 điểm/câu bất kể có bao nhiêu lựa chọn).
    function ctestResultMcqMulti(q, keyBase, answers, labelPrefix, ctx) {
        const block = ctestResultQBlock(labelPrefix, q.prompt);
        if (q.image_url) {
            const img = document.createElement('img');
            img.className = 'ctest-take-image';
            img.src = q.image_url;
            ctestApplyImageWidth(img, q.image_width);
            block.appendChild(img);
        }
        const given = Array.isArray(answers[keyBase]) ? answers[keyBase].map(Number) : [];
        const givenSet = new Set(given);
        const correctArr = Array.isArray(q.correct) ? q.correct.map(Number) : [];
        const correctSetIdx = new Set(correctArr);
        const naturalOk = givenSet.size === correctSetIdx.size && correctArr.every(i => givenSet.has(i));
        const { ok: isCorrect, excluded } = ctestApplyOverride(keyBase, ctx, naturalOk);
        const optWrap = document.createElement('div');
        optWrap.className = 'ctest-take-options';
        (q.options || []).forEach((opt, i) => {
            const row = document.createElement('div');
            row.className = 'ctest-take-option-label';
            const wasGiven = givenSet.has(i);
            const shouldBeCorrect = correctSetIdx.has(i);
            let html = opt;
            if (wasGiven && !shouldBeCorrect) html = '<span class="ctest-result-item-wrong">' + opt + '</span>';
            else if (wasGiven && shouldBeCorrect && !isCorrect) html = '<span class="ctest-result-item-wrong">' + opt + '</span>';
            if (!isCorrect && shouldBeCorrect) html += '<span class="ctest-result-correct-tag">← đáp án đúng</span>';
            row.innerHTML = html;
            optWrap.appendChild(row);
        });
        block.appendChild(optWrap);
        if (excluded) block.classList.add('ctest-q-excluded');
        const ctrl = ctestOverrideControl(keyBase, ctx);
        if (ctrl) block.appendChild(ctrl);
        return { el: block, correct: excluded ? 0 : (isCorrect ? 1 : 0), total: excluded ? 0 : 1 };
    }

    function ctestResultFillBlank(q, keyBase, answers, labelPrefix, ctx) {
        const block = ctestResultQBlock(labelPrefix, 'Điền vào chỗ trống:');
        if (q.image_url) {
            const img = document.createElement('img');
            img.className = 'ctest-take-image';
            img.src = q.image_url;
            ctestApplyImageWidth(img, q.image_width);
            block.appendChild(img);
        }
        const { el, correct, total } = ctestBlankResultNode(q.html, keyBase, answers, ctx);
        block.appendChild(el);
        return { el: block, correct, total };
    }

    function ctestResultReorder(q, keyBase, answers, labelPrefix, ctx) {
        const block = ctestResultQBlock(labelPrefix, 'Sắp xếp câu:');
        const tokens = ctestTokenize(q.sentence);
        const order = Array.isArray(answers[keyBase + ':order']) ? answers[keyBase + ':order'] : [];
        const naturalOk = order.length === tokens.length && order.every((v, i) => v === i);
        const { ok: isCorrect, excluded } = ctestApplyOverride(keyBase, ctx, naturalOk);
        const given = document.createElement('div');
        if (isCorrect) {
            given.textContent = order.length ? order.map(i => tokens[i]).join(' ') : '(chưa sắp xếp)';
        } else {
            given.innerHTML = '<span class="ctest-result-item-wrong">' + (order.length ? order.map(i => tokens[i]).join(' ') : '(chưa sắp xếp)') + '</span>' +
                '<span class="ctest-result-correct-tag">← đáp án đúng: ' + tokens.join(' ') + '</span>';
        }
        block.appendChild(given);
        if (excluded) block.classList.add('ctest-q-excluded');
        const ctrl = ctestOverrideControl(keyBase, ctx);
        if (ctrl) block.appendChild(ctrl);
        return { el: block, correct: excluded ? 0 : (isCorrect ? 1 : 0), total: excluded ? 0 : 1 };
    }

    function ctestResultReading(q, keyBase, answers, labelPrefix, ctx) {
        const block = ctestResultQBlock(labelPrefix, 'Bài đọc:');
        if (q.image_url) {
            const img = document.createElement('img');
            img.className = 'ctest-take-image';
            img.src = q.image_url;
            ctestApplyImageWidth(img, q.image_width);
            block.appendChild(img);
        }
        const passage = document.createElement('div');
        passage.className = 'ctest-take-instructions ctest-take-passage';
        passage.innerHTML = q.passage || '';
        block.appendChild(passage);
        let correct = 0, total = 0;
        (q.sub_questions || []).forEach((sq, i) => {
            const sub = ctestResultQuestion(sq, keyBase + ':sub:' + i, answers, labelPrefix.replace(/\.$/, '') + String.fromCharCode(97 + i) + ') ', ctx);
            block.appendChild(sub.el);
            correct += sub.correct; total += sub.total;
        });
        return { el: block, correct, total };
    }

    function ctestResultEssay(part, keyBase, answers, labelPrefix, ctx) {
        const block = ctestResultQBlock(labelPrefix, part.prompt);
        if (part.image_url) {
            const img = document.createElement('img');
            img.className = 'ctest-take-image';
            img.src = part.image_url;
            ctestApplyImageWidth(img, part.image_width);
            block.appendChild(img);
        }
        const given = typeof answers[keyBase] === 'string' ? answers[keyBase] : '';

        if (ctestEssayNeedsManualGrading(part)) {
            const ov = ctx && ctx.overrides ? ctx.overrides[keyBase] : null;
            const excluded = ov === 'excluded';
            const pending = !ov;
            const ok = ov === 'force_correct';

            const el = document.createElement('div');
            const answerLine = document.createElement('div');
            answerLine.innerHTML = '<b>Câu trả lời của học viên:</b> ' + ctestEscape(given || '(bỏ trống)');
            el.appendChild(answerLine);

            const statusLine = document.createElement('div');
            statusLine.style.marginTop = '6px';
            if (pending) {
                statusLine.textContent = '⏳ Chờ giáo viên chấm';
            } else if (excluded) {
                statusLine.textContent = '🗑️ Câu này không tính điểm';
            } else if (ok) {
                statusLine.textContent = '✅ Giáo viên chấm: Đúng';
            } else {
                statusLine.textContent = '❌ Giáo viên chấm: Sai';
            }
            el.appendChild(statusLine);

            if (ctx && ctx.editable && part.answer) {
                const ref = document.createElement('div');
                ref.style.marginTop = '6px';
                ref.innerHTML = '<b>Đáp án tham khảo:</b> ' + ctestEscape(part.answer);
                el.appendChild(ref);
            }
            block.appendChild(el);
            if (excluded) block.classList.add('ctest-q-excluded');
            const ctrl = ctestOverrideControl(keyBase, ctx, false, true);
            if (ctrl) block.appendChild(ctrl);

            return {
                el: block,
                correct: (!pending && !excluded && ok) ? 1 : 0,
                total: (!pending && !excluded) ? 1 : 0
            };
        }

        const naturalOk = ctestNormalize(given) === ctestNormalize(part.answer);
        const { ok, excluded } = ctestApplyOverride(keyBase, ctx, naturalOk);
        const el = document.createElement('div');
        el.innerHTML = ok
            ? ctestEscape(given)
            : '<span class="ctest-result-item-wrong">' + ctestEscape(given || '(bỏ trống)') + '</span><span class="ctest-result-correct-tag">← đáp án đúng: ' + ctestEscape(part.answer) + '</span>';
        block.appendChild(el);
        if (excluded) block.classList.add('ctest-q-excluded');
        const ctrl = ctestOverrideControl(keyBase, ctx);
        if (ctrl) block.appendChild(ctrl);
        return { el: block, correct: excluded ? 0 : (ok ? 1 : 0), total: excluded ? 0 : 1 };
    }

    function ctestResultMixed(q, keyBase, answers, labelPrefix, ctx) {
        const block = ctestResultQBlock(labelPrefix, 'Câu hỏi hỗn hợp:');
        let correct = 0, total = 0;
        ctestNormalizeMixedParts(q).forEach((part, i) => {
            const subKey = keyBase + ':part:' + i;
            const subLabel = labelPrefix.replace(/\.$/, '') + String.fromCharCode(97 + i) + ') ';
            const r = ctestResultQuestion(part, subKey, answers, subLabel, ctx);
            block.appendChild(r.el);
            correct += r.correct; total += r.total;
        });
        return { el: block, correct, total };
    }

    function ctestResultMatching(q, keyBase, answers, labelPrefix, ctx) {
        const block = ctestResultQBlock(labelPrefix, 'Nối từ:');
        if (q.image_url) {
            const img = document.createElement('img');
            img.className = 'ctest-take-image';
            img.src = q.image_url;
            ctestApplyImageWidth(img, q.image_width);
            block.appendChild(img);
        }
        const pairs = answers[keyBase + ':pairs'] || {};
        let correct = 0, total = 0;
        (q.left || []).forEach((text, i) => {
            const key = keyBase + ':pair:' + i;
            const chosenIdx = pairs[i];
            const correctIdx = (q.correct_pairs || [])[i];
            const naturalOk = chosenIdx !== undefined && Number(chosenIdx) === Number(correctIdx);
            const { ok, excluded } = ctestApplyOverride(key, ctx, naturalOk);
            if (!excluded) { total++; if (ok) correct++; }
            const row = document.createElement('div');
            row.className = 'ctest-match-result-row' + (excluded ? ' ctest-q-excluded' : '');
            const chosenText = chosenIdx !== undefined ? (q.right || [])[chosenIdx] : null;
            const correctText = (q.right || [])[correctIdx];
            row.innerHTML = (i + 1) + '. ' + text + ' — ' +
                (ok ? ctestEscape(chosenText || '')
                    : '<span class="ctest-result-item-wrong">' + ctestEscape(chosenText || '(chưa nối)') + '</span><span class="ctest-result-correct-tag">← đáp án đúng: ' + ctestEscape(correctText || '') + '</span>');
            const ctrl = ctestOverrideControl(key, ctx, true);
            if (ctrl) row.appendChild(ctrl);
            block.appendChild(row);
        });
        return { el: block, correct, total };
    }

    function ctestResultWordbank(q, keyBase, answers, labelPrefix, ctx) {
        const block = ctestResultQBlock(labelPrefix, 'Chọn từ trong khung điền vào đoạn văn:');
        const { el, correct, total } = ctestBlankResultNode(q.html, keyBase, answers, ctx);
        block.appendChild(el);
        return { el: block, correct, total };
    }

    function ctestResultListening(q, keyBase, answers, labelPrefix, ctx) {
        const block = ctestResultQBlock(labelPrefix, 'Bài nghe:');
        if (q.audio_url) {
            const audio = document.createElement('audio');
            audio.controls = true;
            wireSecureAudioEl(audio); // [MỚI] kiểm tra băng thông lúc bấm Play
            audio.src = q.audio_url;
            audio.style.width = '100%';
            audio.style.marginBottom = '10px';
            block.appendChild(audio);
        }
        let correct = 0, total = 0;
        (q.sub_questions || []).forEach((sq, i) => {
            const subLabel = labelPrefix.replace(/\.$/, '') + String.fromCharCode(97 + i) + ') ';
            const subKey = keyBase + ':sub:' + i;
            const sub = ctestResultQuestion(sq, subKey, answers, subLabel, ctx);
            block.appendChild(sub.el);
            correct += sub.correct; total += sub.total;
        });
        return { el: block, correct, total };
    }

    function ctestResultUnsupported(q, labelPrefix) {
        const block = ctestResultQBlock(labelPrefix, '⚠️ Loại câu hỏi chưa hỗ trợ: ' + (q.type || '(thiếu type)'));
        return { el: block, correct: 0, total: 0 };
    }

    function ctestResultQuestion(q, keyBase, answers, labelPrefix, ctx) {
        if (!ctx || !ctx.skillRows) return ctestRenderScored(q, keyBase, answers, labelPrefix, ctx);
        const type = ctestResolveQuestionType(q);
        if (LDDTestSkills.groupQuestion(type)) {
            return ctestRenderScored(q, keyBase, answers, labelPrefix, Object.assign({}, ctx, { skillParent: type }));
        }
        const result = ctestRenderScored(q, keyBase, answers, labelPrefix, ctx);
        const skill = LDDTestSkills.guess(q, ctx.sectionTitle, ctx.skillParent);
        if (ctx.showSkills) {
            const label = document.createElement('small');
            label.className = 'ctest-skill-label';
            label.textContent = skill ? skill.category + ' · ' + skill.topic : 'Chưa phân loại';
            result.el.prepend(label);
        }
        if (type !== 'essay' || q.answer || ctx.overrides[keyBase] || ctestEssayNeedsManualGrading(q)) {
            ctx.skillRows.push({skill, label: (ctx.testLabel || '') + labelPrefix.trim(), correct:result.correct, total:result.total});
        }
        return result;
    }
    function ctestRenderScored(q, keyBase, answers, labelPrefix, ctx) {
        switch (ctestResolveQuestionType(q)) {
            case 'mcq': return ctestResultMcq(q, keyBase, answers, labelPrefix, ctx);
            case 'mcq_multi': return ctestResultMcqMulti(q, keyBase, answers, labelPrefix, ctx);
            case 'fill_blank': return ctestResultFillBlank(q, keyBase, answers, labelPrefix, ctx);
            case 'reorder': return ctestResultReorder(q, keyBase, answers, labelPrefix, ctx);
            case 'reading': return ctestResultReading(q, keyBase, answers, labelPrefix, ctx);
            case 'mixed': return ctestResultMixed(q, keyBase, answers, labelPrefix, ctx);
            case 'matching': return ctestResultMatching(q, keyBase, answers, labelPrefix, ctx);
            case 'wordbank': return ctestResultWordbank(q, keyBase, answers, labelPrefix, ctx);
            case 'listening': return ctestResultListening(q, keyBase, answers, labelPrefix, ctx);
            case 'essay': return ctestResultEssay(q, keyBase, answers, labelPrefix, ctx);
            default: return ctestResultUnsupported(q, labelPrefix);
        }
    }

    function gradeWholeTest(test, answers, overrides) {
        let correct = 0, total = 0;
        const ctx = { overrides: overrides || {} };
        (test.sections || []).forEach(section => {
            (section.questions || []).forEach(q => {
                const keyBase = keyFor(section.id, q.id);
                const r = ctestResultQuestion(q, keyBase, answers, 'x', ctx);
                correct += r.correct; total += r.total;
            });
        });
        return { correct, total };
    }

    function ctestManualPendingCount(test, overrides) {
        let pending = 0;
        const ov = overrides || {};
        (test.sections || []).forEach(section => {
            (section.questions || []).forEach(q => {
                if (ctestResolveQuestionType(q) !== 'essay' || !ctestEssayNeedsManualGrading(q)) return;
                const key = keyFor(section.id, q.id);
                if (!ov[key]) pending++;
            });
        });
        return pending;
    }

    async function submitTest(auto) {
        if (!currentSubmission || !currentTest) return;
        clearTimeout(answerSaveTimer);
        const { correct, total } = gradeWholeTest(currentTest, currentAnswers);
        try {
            const submissionUpdate = {
                answers: currentAnswers,
                violation_count: violationCount,
                status: 'submitted',
                submitted_at: new Date().toISOString(),
                score_correct: correct,
                score_total: total
            };
            // A teacher may reset an attempt while the learner still has the exam open.
            // PATCH without a returned row looks successful (204), but select().single()
            // then fails with PGRST116. Check for a row explicitly and restore it by the
            // table's unique (test_id, student_email) key so the current answers are kept.
            const { data, error } = await sb.from('custom_test_submissions')
                .update(submissionUpdate)
                .eq('id', currentSubmission.id)
                .select()
                .maybeSingle();
            if (error) throw error;
            if (data) {
                currentSubmission = data;
            } else {
                const restorePayload = Object.assign({}, submissionUpdate, {
                    test_id: currentTest.id,
                    student_email: currentEmail,
                    started_at: currentSubmission.started_at || new Date().toISOString(),
                    attempt_number: Number(currentSubmission.attempt_number) || 1
                });
                const { data: restored, error: restoreError } = await sb
                    .from('custom_test_submissions')
                    .upsert(restorePayload, { onConflict: 'test_id,student_email' })
                    .select()
                    .single();
                if (restoreError) throw restoreError;
                currentSubmission = restored;
            }
        } catch (err) {
            const detail = err && err.code === '23503'
                ? 'Đề kiểm tra đã bị xóa trong lúc học viên đang làm nên hệ thống không thể khôi phục bài nộp. Hãy liên hệ giáo viên để khôi phục đề trước khi tải lại trang.'
                : (err && err.message ? err.message : 'Lỗi không xác định.');
            alert((auto ? 'Tự động nộp bài thất bại: ' : 'Nộp bài thất bại: ') + detail);
            return;
        }
        ctestTeardownAntiCheat();
        refreshCtestBadge({ notify: false }); // [MỚI] vừa nộp xong -> cập nhật lại số bài chưa làm
        openResultView(currentTest, currentSubmission);
    }

    // Rebuild the student's original question-text offsets so saved annotations
    // can be attached to the matching question in the teacher's result screen.
    // The temporary nodes are detached and all shared state is restored afterwards.
    function ctestShowTeacherAnnotationStatus(host, message, isError) {
        if (!host) return;
        let status = host.querySelector('.ldd-teacher-inline-status');
        if (!status) {
            status = document.createElement('div');
            status.className = 'ldd-teacher-inline-status';
            const banner = host.querySelector('.ctest-teacher-grading-banner');
            if (banner) banner.insertAdjacentElement('afterend', status);
            else host.prepend(status);
        }
        status.classList.toggle('is-error', !!isError);
        status.textContent = message;
    }

    function ctestBuildTeacherAnnotationTargets(test, submission, resultElements) {
        const targets = [];
        const sourceRoot = document.createElement('div');
        let qNum = 0, resultIndex = 0;
        const previousAnswers = currentAnswers;
        const previousNavigation = ctestNavigationEntries;
        const previousTest = currentTest;
        try {
            currentAnswers = Object.assign({}, submission.answers || {});
            ctestNavigationEntries = [];
            currentTest = test;
            const paperMode = (test.sections || []).some(sec => sec.paper_style === 'exam');
            (test.sections || []).forEach(section => {
                const sourceSection = document.createElement('div');
                sourceSection.className = 'ctest-take-section';

                const title = document.createElement('div');
                title.className = 'ctest-take-section-title';
                title.textContent = section.title || '';
                sourceSection.appendChild(title);

                if (section.instructions && section.instructions.trim()) {
                    const instructions = document.createElement('div');
                    instructions.className = 'ctest-take-instructions';
                    instructions.innerHTML = section.instructions;
                    sourceSection.appendChild(instructions);
                }

                (section.questions || []).forEach(q => {
                    qNum++;
                    const keyBase = keyFor(section.id, q.id);
                    const label = (paperMode ? String(qNum) : 'Câu ' + qNum) + '. ';
                    const sourceQuestion = renderTakeQuestion(q, keyBase, label);
                    const start = sourceRoot.textContent.length + sourceSection.textContent.length;
                    const end = start + sourceQuestion.textContent.length;
                    const element = resultElements[resultIndex++];
                    if (element) targets.push({ start, end, element });
                    sourceSection.appendChild(sourceQuestion);
                });
                sourceRoot.appendChild(sourceSection);
            });
        } finally {
            currentAnswers = previousAnswers;
            ctestNavigationEntries = previousNavigation;
            currentTest = previousTest;
        }
        return targets;
    }

    // [MỚI] opts.editable = true -> mở ở CHẾ ĐỘ GIẢNG VIÊN CHẤM LẠI (chỉ giảng viên gọi, từ
    // renderTeacherList bên dưới): mỗi câu có thêm nút "Đánh dấu Đúng/Sai/Bỏ câu này". Mỗi lần
    // bấm, điểm được tính lại NGAY (tính cả các chỉnh sửa trước đó) và lưu thẳng vào 2 cột
    // "score_correct"/"score_total" của bài nộp — nhờ vậy học viên cũng thấy điểm mới ngay khi
    // họ tự mở lại kết quả, và mục "Thành tựu" > "Điểm trung bình bài kiểm tra" cũng tự cập nhật
    // theo vì đọc thẳng 2 cột điểm này (xem renderProfileAchievements, mục 5).
    // ⚠️ CẦN CHẠY FILE SQL "custom_test_teacher_grading_setup.sql" ĐI KÈM trên Supabase trước
    // (để tạo cột "teacher_overrides" trên bảng "custom_test_submissions" + policy cho phép
    // giảng viên UPDATE bài nộp của học viên khác).
    function openResultView(test, submission, opts) {
        opts = opts || {};
        const editable = !!opts.editable;
        showView('result');
        resultView.classList.toggle('ctest-paper-mode',
            (test.sections || []).some(sec => sec.paper_style === 'exam'));
        resultTitleEl.textContent = test.title || '';
        const pendingManual = ctestManualPendingCount(test, submission.teacher_overrides || {});
        if (pendingManual > 0) {
            resultScoreEl.textContent = 'Đã chấm: ' + (submission.score_correct != null ? submission.score_correct : 0) +
                ' đúng / ' + (submission.score_total != null ? submission.score_total : 0) +
                ' câu · ' + pendingManual + ' câu chờ giáo viên chấm';
        } else {
            resultScoreEl.textContent = 'Điểm: ' + (submission.score_correct != null ? submission.score_correct : 0) +
                ' / ' + (submission.score_total != null ? submission.score_total : 0);
        }
        resultSectionsEl.innerHTML = '';
        resultSectionsEl._lddTeacherAnnotationTargets = [];
        if (editable) {
            resultSectionsEl.setAttribute('data-ldd-text-actions', '');
            resultSectionsEl.setAttribute('data-ldd-teacher-review', 'true');
            resultSectionsEl.dataset.annotationTestId = String(test.id || '');
            resultSectionsEl.dataset.annotationStudentEmail = String(submission.student_email || '');
        } else {
            resultSectionsEl.removeAttribute('data-ldd-text-actions');
            resultSectionsEl.removeAttribute('data-ldd-teacher-review');
            delete resultSectionsEl.dataset.annotationTestId;
            delete resultSectionsEl.dataset.annotationStudentEmail;
        }
        if (editable) {
            const banner = document.createElement('div');
            banner.className = 'ctest-teacher-grading-banner';
            banner.textContent = '👨‍🏫 Chế độ chấm lại: bấm vào từng câu bên dưới để đánh dấu lại Đúng/Sai hoặc loại câu khỏi bài chấm. Điểm sẽ tự cập nhật ngay và học viên cũng sẽ thấy điểm mới.';
            resultSectionsEl.appendChild(banner);
        }

        const overrides = Object.assign({}, submission.teacher_overrides || {});
        let savingNow = false;
        const ctx = {
            editable: editable,
            overrides: overrides,
            onOverrideChange: async (key, value) => {
                if (savingNow) return;
                savingNow = true;
                if (value) overrides[key] = value; else delete overrides[key];
                const { correct, total } = gradeWholeTest(test, submission.answers || {}, overrides);
                try {
                    const { data, error } = await sb.from('custom_test_submissions').update({
                        teacher_overrides: overrides,
                        score_correct: correct,
                        score_total: total,
                        teacher_graded_at: new Date().toISOString()
                    }).eq('id', submission.id).select().single();
                    if (error) throw error;
                    openResultView(test, data, opts); // vẽ lại toàn bộ với dữ liệu (và điểm) mới nhất
                } catch (err) {
                    console.error('Lỗi khi lưu chỉnh sửa chấm bài (kiểm tra đã chạy custom_test_teacher_grading_setup.sql chưa):', err.message);
                    alert('Lưu chỉnh sửa thất bại: ' + err.message);
                    savingNow = false;
                }
            }
        };

        ctx.skillRows = [];
        ctx.showSkills = true;
        const annotationQuestionElements = [];
        let qNum = 0;
        (test.sections || []).forEach(section => {
            ctx.sectionTitle = section.title || '';
            const secEl = document.createElement('div');
            secEl.className = 'ctest-take-section';
            secEl.innerHTML = '<div class="ctest-take-section-title">' + ctestEscape(section.title || '') + '</div>';
            if (section.instructions && section.instructions.trim()) {
                const instr = document.createElement('div');
                instr.className = 'ctest-take-instructions';
                instr.innerHTML = section.instructions;
                secEl.appendChild(instr);
            }
            (section.questions || []).forEach(q => {
                qNum++;
                const keyBase = keyFor(section.id, q.id);
                const r = ctestResultQuestion(q, keyBase, submission.answers || {},
                    ((test.sections || []).some(sec => sec.paper_style === 'exam') ? String(qNum) : 'Câu ' + qNum) + '. ', ctx);
                secEl.appendChild(r.el);
                annotationQuestionElements.push(r.el);
            });
            resultSectionsEl.appendChild(secEl);
        });
        if (editable) {
            if (window.LDDTestAnnotations &&
                typeof window.LDDTestAnnotations.renderTeacherInline === 'function') {
                const annotationTargets = ctestBuildTeacherAnnotationTargets(test, submission, annotationQuestionElements);
                resultSectionsEl._lddTeacherAnnotationTargets = annotationTargets;
                void window.LDDTestAnnotations.renderTeacherInline(
                    test.id, submission.student_email, annotationTargets, resultSectionsEl
                );
            } else {
                ctestShowTeacherAnnotationStatus(resultSectionsEl,
                    'Không tải được mô-đun highlight/ghi chú. Hãy kiểm tra phiên bản JavaScript của trang.', true);
            }
        }
        // Skill-based summary intentionally omitted from student result screens.
    }

    // Chuyển sang mục khác trong ứng dụng (vd "Từ vựng", "Ngữ pháp"...) khi đang
    // làm bài cũng được tính là "chuyển tab" theo đúng yêu cầu chống gian lận.
    document.querySelectorAll('.main-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (antiCheatActive && btn.getAttribute('data-main-target') !== 'tab-kiem-tra') {
                ctestRecordViolation('chuyển sang mục khác trong ứng dụng khi đang làm bài');
            }
        });
    });

})();

// ===================================================================
// ===== BẮT ĐẦU: TAB "KIỂM TRA" > "🎧 IELTS LISTENING TEST" ==========
// Module luyện nghe IELTS: giảng viên soạn nhiều bài nghe, mỗi bài
// gồm 1 file mp3 + 40 câu hỏi chia 4 Part (1-10 / 11-20 / 21-30 /
// 31-40 — tuỳ giảng viên bố trí, không bắt buộc cứng). Nội dung mỗi
// Part được ghép tự do từ các khối: đoạn văn điền từ (bôi đen từ cần
// ẩn), đoạn văn đóng khung, bảng, hình ảnh, câu trắc nghiệm — và có
// thể chia thêm phần nhỏ kiểu "Questions 21-25" bên trong 1 Part.
// Số thứ tự câu hỏi được đánh TỰ ĐỘNG, liên tục theo đúng thứ tự xuất
// hiện trên trang, đặt ngay TRƯỚC mỗi chỗ trống / câu trắc nghiệm —
// y hệt cách trình bày của đề thi IELTS Listening thật.
// Dữ liệu lưu ở bảng "ielts_listening_tests" / "ielts_listening_submissions"
// trên Supabase (xem file "ielts_listening_setup.sql" đi kèm để tạo
// bảng + policy RLS + 2 storage bucket cần thiết).
// ===================================================================
(function initIeltsListeningModule() {

    const iltFolderCard     = document.getElementById('ielts-listening-folder-card');
    const kiemtraFolderGrid = document.getElementById('kiemtra-folder-grid');
    const iltPanel          = document.getElementById('ilt-panel');
    if (!iltFolderCard || !iltPanel) return;

    const listView   = document.getElementById('ilt-list-view');
    const editorView = document.getElementById('ilt-editor-view');
    const takeView   = document.getElementById('ilt-take-view');
    const resultView = document.getElementById('ilt-result-view');

    const listContainer = document.getElementById('ilt-list-container');
    const adminBar       = document.getElementById('ilt-admin-bar');
    const createBtn      = document.getElementById('ilt-create-btn');

    const titleInput     = document.getElementById('ilt-title-input');
    const audioField     = document.getElementById('ilt-audio-field');
    const summaryBar     = document.getElementById('ilt-summary-bar');
    const partsContainer = document.getElementById('ilt-parts-container');
    const saveStatusEl   = document.getElementById('ilt-save-status');
    const previewBtn     = document.getElementById('ilt-preview-btn');
    const publishBtn     = document.getElementById('ilt-publish-btn');
    const deleteBtn      = document.getElementById('ilt-delete-btn');

    const durationInput = document.getElementById('ilt-duration-input');

    const takeTitleEl  = document.getElementById('ilt-take-title');
    const takeAudioBar = document.getElementById('ilt-take-audio-bar');
    const takeBodyEl   = document.getElementById('ilt-take-body');
    const submitBtn    = document.getElementById('ilt-submit-btn');
    const takeTimerEl     = document.getElementById('ilt-take-timer');
    const violationBanner = document.getElementById('ilt-violation-banner');
    const partNavEl       = document.getElementById('ilt-part-nav');
    const answerSheetEl   = document.getElementById('ilt-answer-sheet');
    const answerSheetGrid = document.getElementById('ilt-answer-sheet-grid');
    const answerSheetToggleBtn = document.getElementById('ilt-answer-sheet-toggle');
    const answerSheetCloseBtn  = document.getElementById('ilt-answer-sheet-close');

    const readyModal     = document.getElementById('ilt-ready-modal');
    const readyModalText = document.getElementById('ilt-ready-modal-text');
    const readyCancelBtn = document.getElementById('ilt-ready-cancel-btn');
    const readyStartBtn  = document.getElementById('ilt-ready-start-btn');

    const resultTitleEl = document.getElementById('ilt-result-title');
    const resultScoreEl = document.getElementById('ilt-result-score');
    const resultBodyEl  = document.getElementById('ilt-result-body');

    let currentAudioUrl      = '';
    let currentEditingTestId = null;
    let myTestsCache         = [];
    let currentAnswers       = {};
    let currentMode          = 'take'; // 'take' | 'preview' | 'result'
    let currentTakeTest      = null;

    // [MỚI] state phục vụ: làm bài thật có chống gian lận + đếm giờ + lưu tiến độ dở dang
    let currentHighlights     = [];   // [{id, partIdx, blockKey, startOffset, endOffset}]
    let iltHighlightUndoStack = [];   // [{type:'add'|'remove', highlight}] — phục vụ Ctrl+Z
    let iltHighlightRedoStack = [];   // phục vụ Ctrl+Y (hoặc Ctrl+Shift+Z)
    let currentSubmission     = null; // dòng ielts_listening_submissions đang làm dở / vừa nộp
    let currentPartIdx        = 0;    // Part đang hiển thị (0-3)
    let iltAntiCheatActive    = false;
    let iltHiddenSinceMs      = null;
    let iltViolationCount     = 0;
    let iltTestTimerInterval  = null;
    let iltAudioEl            = null; // đối tượng Audio() ẩn, không hiện control, dùng lúc làm bài thật
    let iltAudioPosition      = 0;    // vị trí phát gần nhất (giây) — để tiếp tục đúng chỗ nếu lỡ tải lại trang
    let iltProgressSaveTimer  = null;
    let iltPendingStartTest   = null; // bài đang chờ xác nhận ở hộp thoại "sẵn sàng chưa"
    const ILT_RELOAD_FLAG_KEY = 'ilt_reloading_flag';

    const PART_LABELS = ['PART 1', 'PART 2', 'PART 3', 'PART 4'];

    // =========================== TIỆN ÍCH CHUNG ===========================
    function iltUid(prefix) { return (prefix || 'x') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8); }
    function iltEscape(str) { const d = document.createElement('div'); d.textContent = String(str == null ? '' : str); return d.innerHTML; }
    function iltNormalize(s) { return String(s || '').trim().toLowerCase().replace(/\s+/g, ' '); }

    // Trình soạn thảo mini dùng chung cho mọi ô nhập văn bản có định dạng
    // (đoạn văn, hướng dẫn, câu hỏi trắc nghiệm...). Bôi đen rồi bấm U (gạch
    // chân) để tạo "chỗ trống" — có thể gõ nhiều đáp án đúng cách nhau bằng
    // dấu "|" trước khi bôi đen (vd: colour|color) để chấp nhận nhiều cách viết.
    function iltCreateRichEditor(initialHtml, placeholder, hint, small) {
        const wrap = document.createElement('div');
        wrap.className = 'ctest-rich-wrap';
        wrap.innerHTML =
            '<div class="ctest-rich-toolbar">' +
                '<button type="button" class="ctest-rich-btn" data-cmd="bold" title="In đậm"><b>B</b></button>' +
                '<button type="button" class="ctest-rich-btn" data-cmd="underline" title="Gạch chân = tạo chỗ trống"><u>U</u></button>' +
                '<button type="button" class="ctest-rich-btn" data-cmd="italic" title="In nghiêng"><i>I</i></button>' +
                (hint ? '<span class="ctest-rich-hint">' + hint + '</span>' : '') +
            '</div>' +
            '<div class="ctest-rich-editable' + (small ? ' ctest-rich-small' : '') + '" contenteditable="true" data-placeholder="' + iltEscape(placeholder || '') + '"></div>';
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
    function iltRichHtml(wrap) {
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
    function iltIsUnderlineEl(el) {
        if (!el || el.nodeType !== 1) return false;
        if (el.tagName.toLowerCase() === 'u') return true;
        const style = el.getAttribute('style') || '';
        return /text-decoration[^;"]*underline/i.test(style);
    }
    function iltFindUnderlineEls(container) {
        const all = Array.from(container.querySelectorAll('*')).filter(iltIsUnderlineEl);
        return all.filter(el => !all.some(other => other !== el && other.contains(el)));
    }

    // Đếm nhanh số chỗ trống (gạch chân) trong 1 đoạn HTML nguồn — dùng để
    // hiển thị số câu ước tính ngay trong khung soạn.
    function iltCountBlanksInHtml(html) {
        const d = document.createElement('div');
        d.innerHTML = html || '';
        return iltFindUnderlineEls(d).length;
    }

    // Tách các phần tử gạch chân trong 1 đoạn HTML thành các "chỗ trống" — mỗi chỗ
    // trống có thể chấp nhận NHIỀU đáp án đúng, phân cách bằng dấu "|".
    function iltParseBlanks(html) {
        const container = document.createElement('div');
        container.innerHTML = html || '';
        const blanks = [];
        iltFindUnderlineEls(container).forEach((elm) => {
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
    function iltImageField(initialUrl) {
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
        const input    = wrap.querySelector('.ctest-image-url-input');
        const preview  = wrap.querySelector('.ctest-image-preview');
        const fileIn   = wrap.querySelector('.ilt-image-file-input');
        const statusEl = wrap.querySelector('.ilt-upload-status');
        input.value = initialUrl || '';
        function refreshPreview() {
            const url = input.value.trim();
            if (url) { preview.src = url; preview.style.display = 'block'; }
            else { preview.style.display = 'none'; }
        }
        input.addEventListener('input', refreshPreview);
        input.addEventListener('input', () => wrap.dispatchEvent(new Event('ctest-changed', { bubbles: true })));
        fileIn.addEventListener('change', async () => {
            const file = fileIn.files && fileIn.files[0];
            if (!file) return;
            if (file.size > 5 * 1024 * 1024) { alert('Ảnh tối đa 5MB.'); fileIn.value = ''; return; }
            statusEl.textContent = 'Đang tải ảnh lên...';
            try {
                const path = (currentEmail || 'gv').split('@')[0] + '/' + Date.now() + '_' + file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
                const { error: upErr } = await sb.storage.from(ILT_IMAGE_BUCKET).upload(path, file, { cacheControl: '3600', upsert: false });
                if (upErr) throw upErr;
                const ref = SUPABASE_URL.split('://')[1].split('.')[0];
                input.value = `https://${ref}.supabase.co/storage/v1/object/public/${ILT_IMAGE_BUCKET}/${path}`;
                refreshPreview();
                statusEl.textContent = '✅ Đã tải ảnh lên.';
                wrap.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
            } catch (err) {
                statusEl.textContent = '❌ Tải ảnh thất bại: ' + err.message;
            }
            fileIn.value = '';
        });
        refreshPreview();
        return wrap;
    }
    function iltImageUrl(wrap) {
        const input = wrap && wrap.querySelector ? wrap.querySelector('.ctest-image-url-input') : null;
        return input ? input.value.trim() : '';
    }

    // =====================================================================
    // ===== KHUNG SOẠN TỪNG LOẠI KHỐI NỘI DUNG (giảng viên) ===============
    // =====================================================================
    function iltBlockShell(type, label) {
        const el = document.createElement('div');
        el.className = 'ilt-block ilt-block-' + type;
        el.dataset.blockType = type;
        el.dataset.blockId = iltUid('blk');
        el.innerHTML =
            '<div class="ilt-block-header">' +
                '<span class="ilt-block-label">' + label + '</span>' +
                '<span class="ilt-block-actions">' +
                    '<button type="button" class="ilt-block-move-btn" data-dir="up" title="Chuyển lên">↑</button>' +
                    '<button type="button" class="ilt-block-move-btn" data-dir="down" title="Chuyển xuống">↓</button>' +
                    '<button type="button" class="ilt-block-remove-btn" title="Xoá khối này">🗑️</button>' +
                '</span>' +
            '</div>';
        return el;
    }
    function wireBlockChrome(el, body) {
        body.classList.add('ilt-block-body');
        el.appendChild(body);
        el.querySelector('.ilt-block-remove-btn').addEventListener('click', () => {
            if (!confirm('Xoá khối nội dung này?')) return;
            const list = el.parentElement;
            el.remove();
            list.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        el.querySelectorAll('.ilt-block-move-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const dir = btn.dataset.dir;
                if (dir === 'up' && el.previousElementSibling) el.parentElement.insertBefore(el, el.previousElementSibling);
                else if (dir === 'down' && el.nextElementSibling) el.parentElement.insertBefore(el.nextElementSibling, el);
                el.parentElement.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
            });
        });
        return el;
    }

    // ---- Khối: Đoạn văn (điền từ) / Đóng khung ----
    function buildParagraphBlock(data, framed) {
        const el = iltBlockShell(framed ? 'framed' : 'paragraph', framed ? '📦 Đoạn văn đóng khung' : '📝 Đoạn văn (điền từ)');
        const body = document.createElement('div');
        const editor = iltCreateRichEditor(
            data.html || '',
            'Nhập đoạn văn... Bôi đen từ/cụm từ cần ẩn rồi bấm U (gạch chân) để biến thành chỗ trống.',
            'Bôi đen rồi bấm <u>U</u> (gạch chân) để tạo chỗ trống. Có thể gõ nhiều đáp án đúng, cách nhau bằng "|".'
        );
        editor.classList.add('ilt-paragraph-editor');
        body.appendChild(editor);
        const countEl = document.createElement('div');
        countEl.className = 'ilt-block-count-hint';
        body.appendChild(countEl);
        function refreshCount() {
            const n = iltCountBlanksInHtml(iltRichHtml(editor));
            countEl.textContent = n ? ('→ ' + n + ' chỗ trống trong đoạn này') : '→ đoạn văn này chưa có chỗ trống nào (chỉ là nội dung hiển thị)';
        }
        editor.addEventListener('input', refreshCount);
        refreshCount();
        return wireBlockChrome(el, body);
    }
    function collectParagraphBlock(el, framed) {
        return { id: el.dataset.blockId, type: framed ? 'framed' : 'paragraph', html: iltRichHtml(el.querySelector('.ilt-paragraph-editor')) };
    }

    // ---- Khối: Bảng — tiện ích dùng chung để GHÉP Ô (merge cells) --------
    // Thuật toán "occupancy grid" chuẩn: duyệt các <tr>/<td> thật trong DOM,
    // suy ra vị trí (hàng, cột) thật của từng ô kể cả khi đã có ô bị ghép
    // (colspan/rowspan) từ trước — dùng để kiểm tra vùng chọn có phải là
    // 1 hình chữ nhật liền khối hay không, và để dựng lại bảng sau khi ghép/bỏ ghép.
    function iltTableOccupancy(tableEl) {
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
    function iltRebuildTable(tableEl, grid, cellPos, numRows, numCols, makeCellFn) {
        tableEl.innerHTML = '';
        for (let r = 0; r < numRows; r++) {
            const tr = document.createElement('tr');
            for (let c = 0; c < numCols; c++) {
                const td = grid[r] && grid[r][c];
                if (!td) continue;
                const pos = cellPos.get(td);
                if (!pos || pos.row !== r || pos.col !== c) continue; // chỉ vẽ tại đúng ô góc trên-trái
                const cellDiv = td.querySelector('.ilt-table-cell');
                const newTd = makeCellFn(cellDiv ? cellDiv.innerHTML : '');
                if (pos.colspan > 1) newTd.colSpan = pos.colspan;
                if (pos.rowspan > 1) newTd.rowSpan = pos.rowspan;
                tr.appendChild(newTd);
            }
            tableEl.appendChild(tr);
        }
    }
    function iltRefreshMergeUI(tableEl, onUnmerge) {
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
    function iltMergeSelectedCells(tableEl, makeCellFn) {
        const selected = Array.from(tableEl.querySelectorAll('td.ilt-cell-selected'));
        if (selected.length < 2) { alert('Giữ phím Ctrl (⌘ trên Mac) rồi bấm chọn ít nhất 2 ô cần ghép, sau đó bấm "Ghép ô".'); return; }
        const { grid, cellPos, numRows, numCols } = iltTableOccupancy(tableEl);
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
        iltRebuildTable(tableEl, newGrid, newCellPos, numRows, numCols, makeCellFn);
    }
    function iltUnmergeCell(tableEl, td, makeCellFn) {
        const { grid, cellPos, numRows, numCols } = iltTableOccupancy(tableEl);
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
        iltRebuildTable(tableEl, newGrid, newCellPos, numRows, numCols, makeCellFn);
    }

    // ---- Khối: Bảng ----
    function buildTableBlock(data) {
        const el = iltBlockShell('table', '📊 Bảng');
        const body = document.createElement('div');
        body.classList.add('ilt-table-block-body');

        const toolbar = document.createElement('div');
        toolbar.className = 'ctest-rich-toolbar ilt-table-toolbar';
        toolbar.innerHTML =
            '<button type="button" class="ctest-rich-btn" data-cmd="bold" title="In đậm"><b>B</b></button>' +
            '<button type="button" class="ctest-rich-btn" data-cmd="underline" title="Gạch chân = tạo chỗ trống"><u>U</u></button>' +
            '<button type="button" class="ctest-rich-btn" data-cmd="italic" title="In nghiêng"><i>I</i></button>' +
            '<span class="ctest-rich-hint">Bấm vào 1 ô rồi bôi đen từ cần ẩn, bấm <u>U</u> (gạch chân) để tạo chỗ trống trong ô đó. Giữ <b>Ctrl</b> (⌘ trên Mac) rồi bấm chọn nhiều ô liền khối để ghép lại; bấm ✂️ trên ô đã ghép để tách ra lại.</span>';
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
            const occ = iltTableOccupancy(table);
            return occ.numCols || 2;
        }
        function addRow(cellsHtml) {
            const tr = document.createElement('tr');
            const cols = cellsHtml || new Array(currentColCount()).fill('');
            cols.forEach(h => tr.appendChild(makeCell(h)));
            table.appendChild(tr);
            refreshMerge();
        }
        // Giữ Ctrl/Cmd rồi bấm vào 1 ô để CHỌN (không vào chế độ gõ chữ) — dùng để chọn nhiều ô cần ghép.
        table.addEventListener('mousedown', (e) => {
            if (!(e.ctrlKey || e.metaKey)) return;
            const cellDiv = e.target.closest('.ilt-table-cell');
            if (!cellDiv) return;
            e.preventDefault();
            const td = cellDiv.closest('td');
            if (td) td.classList.toggle('ilt-cell-selected');
        });
        function refreshMerge() {
            iltRefreshMergeUI(table, (td) => {
                iltUnmergeCell(table, td, makeCell);
                refreshMerge();
                body.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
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
                const occ = iltTableOccupancy(table);
                if (occ.numRows <= 1) return;
                const lastRow = occ.numRows - 1;
                let blocked = false;
                occ.cellPos.forEach(pos => { if (pos.rowspan > 1 && pos.row < lastRow && pos.row + pos.rowspan - 1 >= lastRow) blocked = true; });
                if (blocked) { alert('Không thể xoá dòng cuối vì có ô đã ghép trải xuống dòng này. Hãy bấm ✂️ để bỏ ghép ô đó trước.'); return; }
                if (table.children.length > 1) table.lastElementChild.remove();
                refreshMerge();
            }
            else if (act === 'del-col') {
                const occ = iltTableOccupancy(table);
                if (occ.numCols <= 1) return;
                const lastCol = occ.numCols - 1;
                let blocked = false;
                occ.cellPos.forEach(pos => { if (pos.colspan > 1 && pos.col < lastCol && pos.col + pos.colspan - 1 >= lastCol) blocked = true; });
                if (blocked) { alert('Không thể xoá cột cuối vì có ô đã ghép trải qua cột này. Hãy bấm ✂️ để bỏ ghép ô đó trước.'); return; }
                Array.from(table.querySelectorAll(':scope > tr')).forEach(tr => { if (tr.lastElementChild) tr.lastElementChild.remove(); });
                refreshMerge();
            }
            else if (act === 'merge') {
                iltMergeSelectedCells(table, makeCell);
                refreshMerge();
            }
            body.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });

        return wireBlockChrome(el, body);
    }
    function collectTableBlock(el) {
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
    function buildImageBlock(data) {
        const el = iltBlockShell('image', '🖼️ Hình ảnh');
        const body = document.createElement('div');
        body.appendChild(iltImageField(data.url));
        const capInput = document.createElement('input');
        capInput.type = 'text';
        capInput.className = 'news-edit-input ilt-image-caption-input';
        capInput.placeholder = 'Chú thích ảnh (tuỳ chọn)';
        capInput.value = data.caption || '';
        body.appendChild(capInput);
        return wireBlockChrome(el, body);
    }
    function collectImageBlock(el) {
        return {
            id: el.dataset.blockId, type: 'image',
            url: iltImageUrl(el.querySelector('.ilt-image-field')),
            caption: el.querySelector('.ilt-image-caption-input').value.trim()
        };
    }

    // ---- Khối: Trắc nghiệm ----
    function iltOptionsEditor(options, correctIndex) {
        const box = document.createElement('div');
        box.className = 'ctest-options-editor';
        const groupName = iltUid('opt');
        const opts = (options && options.length ? options : ['', '']);
        opts.forEach((text, i) => box.appendChild(optionRow(text, i === correctIndex)));
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'ctest-add-option-btn';
        addBtn.textContent = '+ Thêm đáp án';
        addBtn.addEventListener('click', () => {
            box.insertBefore(optionRow('', false), addBtn);
            box.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        box.appendChild(addBtn);
        return box;

        function optionRow(text, isCorrect) {
            const row = document.createElement('div');
            row.className = 'ctest-option-row';
            const radio = document.createElement('input');
            radio.type = 'radio';
            radio.name = groupName;
            radio.className = 'ctest-option-correct-radio';
            radio.checked = !!isCorrect;
            const richWrap = iltCreateRichEditor(text, 'Nhập đáp án...', '', true);
            const rm = document.createElement('button');
            rm.type = 'button';
            rm.className = 'ctest-row-remove-btn';
            rm.textContent = '✕';
            rm.addEventListener('click', () => {
                if (box.querySelectorAll('.ctest-option-row').length <= 2) { alert('Cần ít nhất 2 đáp án.'); return; }
                row.remove();
                box.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
            });
            row.appendChild(radio); row.appendChild(richWrap); row.appendChild(rm);
            return row;
        }
    }
    function iltCollectOptions(box) {
        const rows = Array.from(box.querySelectorAll(':scope > .ctest-option-row'));
        const options = rows.map(r => iltRichHtml(r.querySelector('.ctest-rich-wrap')));
        let correct = -1;
        rows.forEach((r, i) => { if (r.querySelector('.ctest-option-correct-radio').checked) correct = i; });
        return { options, correct };
    }
    function buildMcqBlock(data) {
        const el = iltBlockShell('mcq', '✅ Câu trắc nghiệm');
        const body = document.createElement('div');
        const promptWrap = iltCreateRichEditor(data.prompt_html || '', 'Nhập câu hỏi trắc nghiệm...', '');
        promptWrap.classList.add('ilt-mcq-prompt-editor');
        body.appendChild(promptWrap);
        body.appendChild(iltImageField(data.image_url));
        body.appendChild(iltOptionsEditor(data.options, data.correct));
        return wireBlockChrome(el, body);
    }
    function collectMcqBlock(el) {
        const { options, correct } = iltCollectOptions(el.querySelector('.ilt-block-body > .ctest-options-editor'));
        return {
            id: el.dataset.blockId, type: 'mcq',
            prompt_html: iltRichHtml(el.querySelector('.ilt-mcq-prompt-editor')),
            image_url: iltImageUrl(el.querySelector('.ilt-image-field')),
            options, correct
        };
    }

    const ILT_BLOCK_BUILDERS = {
        paragraph: (d) => buildParagraphBlock(d, false),
        framed:    (d) => buildParagraphBlock(d, true),
        table:     buildTableBlock,
        image:     buildImageBlock,
        mcq:       buildMcqBlock
    };
    const ILT_BLOCK_COLLECTORS = {
        paragraph: (el) => collectParagraphBlock(el, false),
        framed:    (el) => collectParagraphBlock(el, true),
        table:     collectTableBlock,
        image:     collectImageBlock,
        mcq:       collectMcqBlock
    };
    function buildBlock(type, data) {
        const fn = ILT_BLOCK_BUILDERS[type];
        return fn ? fn(data || {}) : null;
    }
    function collectBlock(el) {
        const fn = ILT_BLOCK_COLLECTORS[el.dataset.blockType];
        return fn ? fn(el) : null;
    }

    // =====================================================================
    // ===== KHUNG SOẠN PHẦN NHỎ (section) & PART ==========================
    // =====================================================================
    function buildSectionEditor(section) {
        const wrap = document.createElement('div');
        wrap.className = 'ilt-section-editor';
        wrap.dataset.sectionId = section.id || iltUid('sec');

        const headerRow = document.createElement('div');
        headerRow.className = 'ilt-section-header-row';
        headerRow.innerHTML =
            '<input type="text" class="news-edit-input ilt-section-heading-input" placeholder="Tiêu đề phần nhỏ (tuỳ chọn) — VD: Questions 21-25, hoặc Booking Form">' +
            '<button type="button" class="ctest-section-remove-btn ilt-section-remove-btn" title="Xoá phần nhỏ này">🗑️</button>';
        headerRow.querySelector('.ilt-section-heading-input').value = section.heading || '';
        wrap.appendChild(headerRow);

        const instrEditor = iltCreateRichEditor(section.instruction_html || '', 'Hướng dẫn làm bài (tuỳ chọn) — VD: Write NO MORE THAN TWO WORDS AND/OR A NUMBER.', '', true);
        instrEditor.classList.add('ilt-section-instruction-editor');
        wrap.appendChild(instrEditor);

        const blocksList = document.createElement('div');
        blocksList.className = 'ilt-blocks-list';
        (section.blocks || []).forEach(b => { const nb = buildBlock(b.type, b); if (nb) blocksList.appendChild(nb); });
        wrap.appendChild(blocksList);

        const addBar = document.createElement('div');
        addBar.className = 'ilt-add-block-bar';
        addBar.innerHTML =
            '<button type="button" class="ctest-type-btn" data-type="paragraph">📝 Đoạn văn (điền từ)</button>' +
            '<button type="button" class="ctest-type-btn" data-type="framed">📦 Đóng khung</button>' +
            '<button type="button" class="ctest-type-btn" data-type="table">📊 Bảng</button>' +
            '<button type="button" class="ctest-type-btn" data-type="image">🖼️ Hình ảnh</button>' +
            '<button type="button" class="ctest-type-btn" data-type="mcq">✅ Trắc nghiệm</button>';
        addBar.addEventListener('click', (e) => {
            const btn = e.target.closest('.ctest-type-btn');
            if (!btn) return;
            const nb = buildBlock(btn.dataset.type, {});
            if (nb) blocksList.appendChild(nb);
            blocksList.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        wrap.appendChild(addBar);

        wrap.querySelector('.ilt-section-remove-btn').addEventListener('click', () => {
            const list = wrap.parentElement;
            if (list.querySelectorAll(':scope > .ilt-section-editor').length <= 1) { alert('Mỗi Part cần ít nhất 1 phần.'); return; }
            if (!confirm('Xoá phần nhỏ này (kèm toàn bộ nội dung bên trong)?')) return;
            wrap.remove();
            list.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });

        return wrap;
    }
    function collectSectionEditor(wrap) {
        const blocksList = wrap.querySelector(':scope > .ilt-blocks-list');
        const blocks = Array.from(blocksList.children).map(collectBlock).filter(Boolean);
        return {
            id: wrap.dataset.sectionId,
            heading: wrap.querySelector('.ilt-section-heading-input').value.trim(),
            instruction_html: iltRichHtml(wrap.querySelector('.ilt-section-instruction-editor')),
            blocks
        };
    }

    function buildPartEditor(part, idx) {
        const wrap = document.createElement('div');
        wrap.className = 'ilt-part-editor';
        wrap.dataset.partIdx = String(idx);

        const header = document.createElement('div');
        header.className = 'ilt-part-editor-header';
        header.innerHTML = '<h4>' + PART_LABELS[idx] + '</h4><span class="ilt-part-count-badge"></span>';
        wrap.appendChild(header);

        const introEditor = iltCreateRichEditor(part.intro_html || '', 'Giới thiệu / hướng dẫn chung cho cả Part này (tuỳ chọn)...', '', true);
        introEditor.classList.add('ilt-part-intro-editor');
        wrap.appendChild(introEditor);

        const sectionsList = document.createElement('div');
        sectionsList.className = 'ilt-sections-list';
        (part.sections && part.sections.length ? part.sections : [{ id: iltUid('sec'), heading: '', instruction_html: '', blocks: [] }])
            .forEach(sec => sectionsList.appendChild(buildSectionEditor(sec)));
        wrap.appendChild(sectionsList);

        const addSecBtn = document.createElement('button');
        addSecBtn.type = 'button';
        addSecBtn.className = 'ctest-add-row-btn ilt-add-section-btn';
        addSecBtn.textContent = '+ Thêm phần nhỏ trong Part này';
        addSecBtn.addEventListener('click', () => {
            sectionsList.appendChild(buildSectionEditor({ id: iltUid('sec'), heading: '', instruction_html: '', blocks: [] }));
            sectionsList.dispatchEvent(new Event('ctest-changed', { bubbles: true }));
        });
        wrap.appendChild(addSecBtn);

        // Script thoại (transcript) do giảng viên cung cấp cho Part này — chỉ hiện
        // ra cho học viên SAU KHI nộp bài, ở màn hình xem kết quả (không hiện lúc làm bài).
        const transcriptLabel = document.createElement('label');
        transcriptLabel.className = 'news-quiz-edit-label ilt-part-transcript-label';
        transcriptLabel.textContent = '📜 Script thoại (Transcript) của ' + PART_LABELS[idx] + ' — chỉ hiện cho học viên sau khi nộp bài';
        wrap.appendChild(transcriptLabel);
        const transcriptEditor = iltCreateRichEditor(
            part.transcript_html || '',
            'Dán / nhập script thoại (transcript) gốc của Part này...',
            'Học viên sẽ thấy nội dung này ở phần "Kết quả" ngay sau khi nộp bài, cùng với đáp án và band điểm.',
            true
        );
        transcriptEditor.classList.add('ilt-part-transcript-editor');
        wrap.appendChild(transcriptEditor);

        return wrap;
    }
    function collectPartEditor(wrap, idx) {
        const sectionsList = wrap.querySelector(':scope > .ilt-sections-list');
        const sections = Array.from(sectionsList.children).map(collectSectionEditor);
        return {
            part_number: idx + 1,
            intro_html: iltRichHtml(wrap.querySelector('.ilt-part-intro-editor')),
            transcript_html: iltRichHtml(wrap.querySelector('.ilt-part-transcript-editor')),
            sections
        };
    }

    function emptyPart(n) { return { part_number: n, intro_html: '', transcript_html: '', sections: [{ id: iltUid('sec'), heading: '', instruction_html: '', blocks: [] }] }; }

    function renderPartsEditor(parts) {
        partsContainer.innerHTML = '';
        const list = (parts && parts.length === 4) ? parts : [1, 2, 3, 4].map(emptyPart);
        list.forEach((p, i) => partsContainer.appendChild(buildPartEditor(p, i)));
        refreshSummary();
    }
    function collectAllParts() {
        return Array.from(partsContainer.querySelectorAll(':scope > .ilt-part-editor')).map(collectPartEditor);
    }

    function countBlockQuestionsLive(el) {
        const type = el.dataset.blockType;
        if (type === 'mcq') return 1;
        if (type === 'paragraph' || type === 'framed') return iltCountBlanksInHtml(iltRichHtml(el.querySelector('.ilt-paragraph-editor')));
        if (type === 'table') {
            let n = 0;
            el.querySelectorAll('.ilt-table-cell').forEach(c => { n += iltCountBlanksInHtml(c.innerHTML); });
            return n;
        }
        return 0;
    }
    function refreshSummary() {
        let total = 0;
        Array.from(partsContainer.querySelectorAll(':scope > .ilt-part-editor')).forEach(partEl => {
            let count = 0;
            partEl.querySelectorAll('.ilt-blocks-list > .ilt-block').forEach(b => { count += countBlockQuestionsLive(b); });
            total += count;
            const badge = partEl.querySelector('.ilt-part-count-badge');
            if (badge) {
                badge.textContent = count + ' câu';
                badge.className = 'ilt-part-count-badge' + (count === 10 ? ' ilt-count-ok' : ' ilt-count-warn');
            }
        });
        if (summaryBar) {
            summaryBar.innerHTML = '🔢 Tổng số câu hỏi hiện tại: <b>' + total + '</b> / 40' +
                (total === 40
                    ? ' <span class="ilt-count-ok">✅ Đủ 40 câu, đúng chuẩn IELTS</span>'
                    : ' <span class="ilt-count-warn">(đề IELTS thật có đúng 40 câu, mỗi Part 10 câu — bạn có thể canh cho khớp, hoặc để khác nếu chỉ luyện tập riêng lẻ)</span>');
        }
    }
    if (partsContainer) {
        partsContainer.addEventListener('input', refreshSummary);
        partsContainer.addEventListener('ctest-changed', refreshSummary);
    }

    // =====================================================================
    // ===== FILE ÂM THANH (mp3) ============================================
    // =====================================================================
    function buildAudioField(url) {
        currentAudioUrl = url || '';
        audioField.innerHTML = '';
        const row = document.createElement('div');
        row.className = 'ilt-audio-row';
        row.innerHTML =
            '<input type="text" class="news-edit-input ilt-audio-url-input" placeholder="Dán link file mp3 (URL)...">' +
            '<label class="grammar-admin-btn ilt-upload-btn">🎙️ Hoặc tải file mp3 lên<input type="file" accept="audio/*,.mp3" class="ilt-audio-file-input" style="display:none;"></label>';
        audioField.appendChild(row);
        const statusEl = document.createElement('span');
        statusEl.className = 'ilt-upload-status';
        statusEl.id = 'ilt-audio-status';
        audioField.appendChild(statusEl);
        const player = document.createElement('audio');
        player.controls = true;
        player.className = 'ilt-audio-preview';
        player.style.display = currentAudioUrl ? 'block' : 'none';
        if (currentAudioUrl) player.src = currentAudioUrl;
        audioField.appendChild(player);

        const urlInput  = row.querySelector('.ilt-audio-url-input');
        const fileInput = row.querySelector('.ilt-audio-file-input');
        urlInput.value = currentAudioUrl;
        urlInput.addEventListener('input', () => {
            currentAudioUrl = urlInput.value.trim();
            if (currentAudioUrl) { player.src = currentAudioUrl; player.style.display = 'block'; }
            else { player.style.display = 'none'; }
            statusEl.textContent = '';
            scheduleAutosave();
        });
        fileInput.addEventListener('change', async () => {
            const file = fileInput.files && fileInput.files[0];
            if (!file) return;
            if (file.size > 60 * 1024 * 1024) { alert('File âm thanh tối đa 60MB.'); fileInput.value = ''; return; }
            statusEl.textContent = 'Đang tải file lên, vui lòng chờ...';
            try {
                const path = (currentEmail || 'gv').split('@')[0] + '/' + Date.now() + '_' + file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
                const { error: upErr } = await sb.storage.from(ILT_AUDIO_BUCKET).upload(path, file, { cacheControl: '3600', upsert: false });
                if (upErr) throw upErr;
                const ref = SUPABASE_URL.split('://')[1].split('.')[0];
                currentAudioUrl = `https://${ref}.supabase.co/storage/v1/object/public/${ILT_AUDIO_BUCKET}/${path}`;
                urlInput.value = currentAudioUrl;
                player.src = currentAudioUrl;
                player.style.display = 'block';
                statusEl.textContent = '✅ Đã tải file lên.';
                scheduleAutosave();
            } catch (err) {
                statusEl.textContent = '❌ Tải file thất bại: ' + err.message;
            }
            fileInput.value = '';
        });
    }

    // =====================================================================
    // ===== TẢI / LƯU / XUẤT BẢN BÀI NGHE (giảng viên) ====================
    // =====================================================================
    let autosaveTimer = null;

    function collectEditorPayload() {
        return {
            title: titleInput.value.trim(),
            audio_url: currentAudioUrl,
            duration_minutes: (durationInput && durationInput.value) ? Number(durationInput.value) : null,
            parts: collectAllParts()
        };
    }
    function countTotalQuestions(test) {
        return (test.parts || []).reduce((sum, p) => sum + (p.sections || []).reduce((s2, sec) =>
            s2 + (sec.blocks || []).reduce((s3, b) => {
                if (b.type === 'mcq') return s3 + 1;
                if (b.type === 'paragraph' || b.type === 'framed') return s3 + iltParseBlanks(b.html).blanks.length;
                if (b.type === 'table') return s3 + (b.rows || []).reduce((s4, row) => s4 + row.reduce((s5, cell) => s5 + iltParseBlanks(cell && typeof cell === 'object' ? cell.html : cell).blanks.length, 0), 0);
                return s3;
            }, 0), 0), 0);
    }
    function scheduleAutosave() {
        if (!currentEditingTestId) return;
        saveStatusEl.textContent = 'Đang gõ...';
        clearTimeout(autosaveTimer);
        autosaveTimer = setTimeout(async () => {
            try {
                const payload = collectEditorPayload();
                const { error } = await sb.from('ielts_listening_tests').update(payload).eq('id', currentEditingTestId);
                if (error) throw error;
                saveStatusEl.textContent = '💾 Đã lưu lúc ' + new Date().toLocaleTimeString('vi-VN');
                const cached = myTestsCache.find(t => t.id === currentEditingTestId);
                if (cached) Object.assign(cached, payload);
            } catch (err) {
                saveStatusEl.textContent = '❌ Lưu thất bại: ' + err.message;
            }
        }, 800);
    }
    if (partsContainer) {
        partsContainer.addEventListener('input', scheduleAutosave);
        partsContainer.addEventListener('change', scheduleAutosave);
        partsContainer.addEventListener('ctest-changed', scheduleAutosave);
    }
    if (titleInput) titleInput.addEventListener('input', scheduleAutosave);

    async function createNewTest() {
        try {
            const payload = { title: 'Bài nghe IELTS mới', audio_url: '', duration_minutes: null, created_by: currentEmail, parts: [1, 2, 3, 4].map(emptyPart) };
            const { data, error } = await sb.from('ielts_listening_tests').insert(payload).select().single();
            if (error) throw error;
            myTestsCache.unshift(data);
            openEditorForTest(data);
        } catch (err) {
            alert('Không thể tạo bài nghe mới: ' + err.message);
        }
    }
    if (createBtn) createBtn.addEventListener('click', createNewTest);

    function openEditorForTest(row) {
        currentEditingTestId = row.id;
        titleInput.value = row.title || '';
        if (durationInput) durationInput.value = row.duration_minutes || '';
        buildAudioField(row.audio_url || '');
        renderPartsEditor(row.parts);
        deleteBtn.style.display = 'inline-block';
        saveStatusEl.textContent = '';
        showView('editor');
    }

    if (publishBtn) {
        publishBtn.addEventListener('click', async () => {
            if (!currentEditingTestId) return;
            clearTimeout(autosaveTimer);
            const payload = collectEditorPayload();
            if (!payload.title) { alert('Hãy nhập tiêu đề bài nghe.'); return; }
            if (!payload.audio_url) { alert('Hãy tải file mp3 lên trước khi lưu.'); return; }
            try {
                const { error } = await sb.from('ielts_listening_tests').update(payload).eq('id', currentEditingTestId);
                if (error) throw error;
                const cached = myTestsCache.find(t => t.id === currentEditingTestId);
                if (cached) Object.assign(cached, payload);
                saveStatusEl.textContent = '✅ Đã lưu bài nghe (' + countTotalQuestions(payload) + ' câu hỏi).';
            } catch (err) {
                alert('Lưu thất bại: ' + err.message);
            }
        });
    }
    if (deleteBtn) {
        deleteBtn.addEventListener('click', async () => {
            if (!currentEditingTestId) return;
            if (!confirm('Xoá vĩnh viễn bài nghe này (kèm mọi bài nộp của học viên)?')) return;
            try {
                const { error } = await sb.from('ielts_listening_tests').delete().eq('id', currentEditingTestId);
                if (error) throw error;
                myTestsCache = myTestsCache.filter(t => t.id !== currentEditingTestId);
                currentEditingTestId = null;
                showView('list');
                loadTests();
            } catch (err) {
                alert('Xoá thất bại: ' + err.message);
            }
        });
    }
    if (previewBtn) {
        previewBtn.addEventListener('click', () => {
            const payload = collectEditorPayload();
            if (!payload.audio_url) { alert('Hãy tải file mp3 lên trước khi xem thử.'); return; }
            openTakeView({ id: currentEditingTestId, title: payload.title, audio_url: payload.audio_url, parts: payload.parts }, 'preview');
        });
    }

    // =====================================================================
    // ===== KHUNG HIỂN THỊ DÙNG CHUNG: xem thử / làm bài / xem kết quả ====
    // Số thứ tự câu hỏi (chỗ trống + trắc nghiệm) được đánh 1 LẦN, đi qua
    // toàn bộ nội dung theo đúng thứ tự xuất hiện trên trang (Part 1→4,
    // trên xuống dưới, trái sang phải trong bảng) — luôn khớp với cách
    // trình bày thật của đề IELTS Listening.
    // =====================================================================
    function makeBlankNode(accepted, display, keyBase, mode) {
        const span = document.createElement('span');
        span.className = 'ilt-numbered ilt-blank';
        const badge = document.createElement('span');
        badge.className = 'ilt-num-badge';
        span.appendChild(badge);
        span.appendChild(document.createTextNode('.\u00A0'));
        if (mode === 'result') {
            const given = currentAnswers[keyBase] || '';
            const ok = accepted.some(a => iltNormalize(a) === iltNormalize(given));
            span.dataset.isCorrect = ok ? '1' : '0';
            const out = document.createElement('span');
            out.className = 'ilt-blank-result ' + (ok ? 'ilt-ok' : 'ilt-wrong');
            out.textContent = ok ? (given || display) : (given ? given : '(bỏ trống)') + ' → ' + accepted.join(' / ');
            span.appendChild(out);
        } else {
            const input = document.createElement('input');
            input.type = 'text';
            input.className = 'ilt-blank-input';
            input.autocomplete = 'off';
            input.autocapitalize = 'off';
            input.spellcheck = false;
            input.disabled = (mode === 'preview');
            input.value = currentAnswers[keyBase] || '';
            input.addEventListener('input', () => { currentAnswers[keyBase] = input.value; iltNotifyAnswerChanged(span); });
            span.appendChild(input);
        }
        return span;
    }

    function renderParagraphBlockView(block, pIdx, secId, mode) {
        const wrap = document.createElement('div');
        wrap.className = 'ilt-view-paragraph' + (block.type === 'framed' ? ' ilt-view-framed' : '');
        wrap.dataset.hlBlock = pIdx + '_' + secId + '_' + block.id;
        const { displayHtml, blanks } = iltParseBlanks(block.html || '');
        wrap.innerHTML = displayHtml;
        wrap.querySelectorAll('.ilt-blank-slot').forEach(slot => {
            const idx = Number(slot.getAttribute('data-blank-idx'));
            const b = blanks[idx];
            const keyBase = pIdx + ':' + secId + ':' + block.id + ':' + idx;
            slot.replaceWith(makeBlankNode(b.accepted, b.display, keyBase, mode));
        });
        return wrap;
    }
    function renderTableBlockView(block, pIdx, secId, mode) {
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
                td.dataset.hlBlock = pIdx + '_' + secId + '_' + block.id + '_c' + rIdx + '_' + cIdx;
                const { displayHtml, blanks } = iltParseBlanks(cellHtml || '');
                td.innerHTML = displayHtml;
                td.querySelectorAll('.ilt-blank-slot').forEach(slot => {
                    const idx = Number(slot.getAttribute('data-blank-idx'));
                    const b = blanks[idx];
                    const keyBase = pIdx + ':' + secId + ':' + block.id + ':cell' + rIdx + '_' + cIdx + ':' + idx;
                    slot.replaceWith(makeBlankNode(b.accepted, b.display, keyBase, mode));
                });
                tr.appendChild(td);
            });
            table.appendChild(tr);
        });
        wrap.appendChild(table);
        return wrap;
    }
    function renderImageBlockView(block) {
        const wrap = document.createElement('div');
        wrap.className = 'ilt-view-image-wrap';
        if (block.url) {
            const img = document.createElement('img');
            img.src = block.url;
            img.className = 'ilt-view-image';
            wrap.appendChild(img);
        }
        if (block.caption) {
            const cap = document.createElement('div');
            cap.className = 'ilt-view-image-caption';
            cap.textContent = block.caption;
            wrap.appendChild(cap);
        }
        return wrap;
    }
    function renderMcqBlockView(block, pIdx, secId, mode) {
        const wrap = document.createElement('div');
        wrap.className = 'ilt-numbered ilt-view-mcq';
        wrap.dataset.hlBlock = pIdx + '_' + secId + '_' + block.id;
        const head = document.createElement('div');
        head.className = 'ilt-mcq-head';
        const badge = document.createElement('span');
        badge.className = 'ilt-num-badge';
        head.appendChild(badge);
        head.appendChild(document.createTextNode('.\u00A0'));
        const promptEl = document.createElement('span');
        promptEl.className = 'ilt-mcq-prompt';
        promptEl.innerHTML = block.prompt_html || '';
        head.appendChild(promptEl);
        wrap.appendChild(head);
        if (block.image_url) {
            const img = document.createElement('img');
            img.src = block.image_url;
            img.className = 'ilt-view-image ilt-mcq-image';
            wrap.appendChild(img);
        }
        const keyBase = pIdx + ':' + secId + ':' + block.id;
        const optWrap = document.createElement('div');
        optWrap.className = 'ilt-mcq-options';
        (block.options || []).forEach((opt, i) => {
            const label = document.createElement('label');
            label.className = 'ilt-mcq-option';
            if (mode === 'result') {
                const given = currentAnswers[keyBase];
                if (i === block.correct) label.classList.add('ilt-ok');
                else if (given === i) label.classList.add('ilt-wrong');
            }
            const radio = document.createElement('input');
            radio.type = 'radio';
            radio.name = 'mcq_' + keyBase;
            radio.disabled = (mode !== 'take');
            radio.checked = (currentAnswers[keyBase] === i);
            radio.addEventListener('change', () => { currentAnswers[keyBase] = i; iltNotifyAnswerChanged(wrap); });
            label.appendChild(radio);
            const letterEl = document.createElement('span');
            letterEl.className = 'ilt-mcq-option-letter';
            letterEl.textContent = String.fromCharCode(65 + i) + '. ';
            label.appendChild(letterEl);
            const optContent = document.createElement('span');
            optContent.innerHTML = opt;
            label.appendChild(optContent);
            optWrap.appendChild(label);
        });
        wrap.appendChild(optWrap);
        if (mode === 'result') wrap.dataset.isCorrect = (currentAnswers[keyBase] === block.correct) ? '1' : '0';
        return wrap;
    }
    function renderBlockView(block, pIdx, secId, mode) {
        if (block.type === 'paragraph' || block.type === 'framed') return renderParagraphBlockView(block, pIdx, secId, mode);
        if (block.type === 'table') return renderTableBlockView(block, pIdx, secId, mode);
        if (block.type === 'image') return renderImageBlockView(block);
        if (block.type === 'mcq') return renderMcqBlockView(block, pIdx, secId, mode);
        return document.createElement('div');
    }

    function renderTestBody(test, mode) {
        const root = document.createElement('div');
        root.className = 'ilt-render-root';
        (test.parts || []).forEach((part, pIdx) => {
            const partEl = document.createElement('div');
            partEl.className = 'ilt-render-part';
            partEl.dataset.partIdx = pIdx;
            const h = document.createElement('div');
            h.className = 'ilt-render-part-title';
            h.textContent = PART_LABELS[pIdx] || ('PART ' + (pIdx + 1));
            partEl.appendChild(h);
            if (part.intro_html) {
                const intro = document.createElement('div');
                intro.className = 'ilt-render-part-intro';
                intro.innerHTML = part.intro_html;
                partEl.appendChild(intro);
            }
            (part.sections || []).forEach(sec => {
                const secEl = document.createElement('div');
                secEl.className = 'ilt-render-section';
                if (sec.heading) {
                    const hh = document.createElement('div');
                    hh.className = 'ilt-render-section-heading';
                    hh.textContent = sec.heading;
                    secEl.appendChild(hh);
                }
                if (sec.instruction_html) {
                    const inst = document.createElement('div');
                    inst.className = 'ilt-render-section-instruction';
                    inst.innerHTML = sec.instruction_html;
                    secEl.appendChild(inst);
                }
                (sec.blocks || []).forEach(block => { secEl.appendChild(renderBlockView(block, pIdx, sec.id, mode)); });
                partEl.appendChild(secEl);
            });

            // Script thoại (transcript) do giảng viên cung cấp — chỉ hiện ra ở
            // màn hình xem KẾT QUẢ (sau khi học viên đã nộp bài), không hiện lúc làm bài.
            if (mode === 'result' && part.transcript_html) {
                const details = document.createElement('details');
                details.className = 'ilt-part-transcript';
                const summary = document.createElement('summary');
                summary.textContent = '📜 Xem script thoại (Transcript) — ' + (PART_LABELS[pIdx] || ('PART ' + (pIdx + 1)));
                details.appendChild(summary);
                const tBody = document.createElement('div');
                tBody.className = 'ilt-part-transcript-body';
                tBody.innerHTML = part.transcript_html;
                details.appendChild(tBody);
                partEl.appendChild(details);
            }

            root.appendChild(partEl);
        });

        // ---- Đánh số toàn bộ, đi theo đúng thứ tự tài liệu (document order) ----
        const numbered = Array.from(root.querySelectorAll('.ilt-numbered'));
        let correctCount = 0;
        numbered.forEach((elm, i) => {
            const num = i + 1;
            const badge = elm.querySelector('.ilt-num-badge');
            if (badge) badge.textContent = num;
            // [MỚI] gắn số câu + Part sở hữu để Bảng câu trả lời điều hướng đúng chỗ.
            elm.dataset.qnum = num;
            elm.id = 'ilt-q-' + num;
            const ownerPart = elm.closest('.ilt-render-part');
            if (ownerPart) elm.dataset.partIdx = ownerPart.dataset.partIdx;
            if (mode === 'result' && elm.dataset.isCorrect === '1') correctCount++;
        });
        return { el: root, total: numbered.length, correctCount };
    }

    // =====================================================================
    // ===== BÔI ĐEN (HIGHLIGHT) VĂN BẢN LÚC LÀM BÀI =======================
    // Toạ độ lưu theo (blockKey, startOffset, endOffset) tính trên CHỮ THÔ
    // của khối đó (đi qua mọi text node theo thứ tự tài liệu) — không phụ
    // thuộc cấu trúc DOM cụ thể nên không bị lệch dù đã có sẵn highlight
    // khác trong cùng khối. Bấm chọn chữ mới = tạo highlight; bấm lại vào
    // chữ đã bôi đen = xoá highlight đó.
    // =====================================================================
    function iltTextOffset(root, node, offset) {
        let total = 0;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
        let cur;
        while ((cur = walker.nextNode())) {
            if (cur === node) return total + offset;
            total += cur.nodeValue.length;
        }
        return total;
    }
    function iltFindPositionByOffset(root, target) {
        let total = 0;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
        let cur, last = null;
        while ((cur = walker.nextNode())) {
            const len = cur.nodeValue.length;
            if (target <= total + len) return { node: cur, offset: target - total };
            total += len;
            last = cur;
        }
        return last ? { node: last, offset: last.nodeValue.length } : null;
    }
    function iltWrapRangeInMark(range, id) {
        const mark = document.createElement('mark');
        mark.className = 'ilt-highlight';
        mark.dataset.hlId = id;
        try {
            range.surroundContents(mark);
        } catch (e) {
            // Vùng chọn cắt ngang nhiều node (vd. xen giữa 2 thẻ) — gộp nội dung lại rồi bọc chung.
            const frag = range.extractContents();
            mark.appendChild(frag);
            range.insertNode(mark);
        }
    }
    function iltUnwrapMark(mark) {
        const parent = mark.parentNode;
        if (!parent) return;
        while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
        parent.removeChild(mark);
        parent.normalize();
    }
    function iltApplyHighlightsForPart(partEl, pIdx) {
        currentHighlights.filter(h => h.partIdx === pIdx).forEach(h => {
            const blockRoot = partEl.querySelector('[data-hl-block="' + h.blockKey + '"]');
            if (!blockRoot) return;
            const start = iltFindPositionByOffset(blockRoot, h.startOffset);
            const end = iltFindPositionByOffset(blockRoot, h.endOffset);
            if (!start || !end) return;
            try {
                const range = document.createRange();
                range.setStart(start.node, start.offset);
                range.setEnd(end.node, end.offset);
                if (range.collapsed) return;
                iltWrapRangeInMark(range, h.id);
            } catch (e) { /* bỏ qua 1 highlight lỗi, không chặn hiển thị cả bài */ }
        });
    }
    function iltHandleSelectionMouseUp() {
        const root = takeBodyEl;
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
        const range = sel.getRangeAt(0);
        if (range.collapsed || !root.contains(range.commonAncestorContainer)) return;
        let blockRoot = range.commonAncestorContainer;
        if (blockRoot.nodeType === 3) blockRoot = blockRoot.parentElement;
        blockRoot = blockRoot && blockRoot.closest('[data-hl-block]');
        if (!blockRoot || !root.contains(blockRoot)) { sel.removeAllRanges(); return; }
        // Chỉ cho bôi đen trong phạm vi 1 khối (không cho kéo xuyên nhiều đoạn/ô bảng khác nhau).
        const startEl = range.startContainer.nodeType === 3 ? range.startContainer.parentElement : range.startContainer;
        const endEl = range.endContainer.nodeType === 3 ? range.endContainer.parentElement : range.endContainer;
        if (!blockRoot.contains(startEl) || !blockRoot.contains(endEl)) { sel.removeAllRanges(); return; }
        const startOffset = iltTextOffset(blockRoot, range.startContainer, range.startOffset);
        const endOffset = iltTextOffset(blockRoot, range.endContainer, range.endOffset);
        if (endOffset <= startOffset) { sel.removeAllRanges(); return; }
        const id = iltUid('hl');
        try { iltWrapRangeInMark(range, id); } catch (e) { sel.removeAllRanges(); return; }
        const newHl = { id, partIdx: currentPartIdx, blockKey: blockRoot.dataset.hlBlock, startOffset, endOffset };
        currentHighlights.push(newHl);
        iltHighlightUndoStack.push({ type: 'add', highlight: newHl });
        iltHighlightRedoStack = [];
        sel.removeAllRanges();
        iltScheduleProgressSave();
    }
    function iltHandleClickForHighlight(e) {
        const mark = e.target.closest && e.target.closest('mark.ilt-highlight');
        if (!mark) return;
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed) return; // đang kéo chọn chữ khác, không phải bấm để xoá
        const id = mark.dataset.hlId;
        const removedHl = currentHighlights.find(h => h.id === id);
        iltUnwrapMark(mark);
        currentHighlights = currentHighlights.filter(h => h.id !== id);
        if (removedHl) {
            iltHighlightUndoStack.push({ type: 'remove', highlight: removedHl });
            iltHighlightRedoStack = [];
        }
        iltScheduleProgressSave();
    }

    // ---- Undo (Ctrl+Z) / Redo (Ctrl+Y hoặc Ctrl+Shift+Z) cho thao tác bôi đen ----
    function iltFindHighlightBlockRoot(blockKey) {
        return takeBodyEl ? takeBodyEl.querySelector('[data-hl-block="' + blockKey + '"]') : null;
    }
    function iltInsertHighlightMark(h) {
        const blockRoot = iltFindHighlightBlockRoot(h.blockKey);
        if (!blockRoot) return false;
        const start = iltFindPositionByOffset(blockRoot, h.startOffset);
        const end = iltFindPositionByOffset(blockRoot, h.endOffset);
        if (!start || !end) return false;
        try {
            const range = document.createRange();
            range.setStart(start.node, start.offset);
            range.setEnd(end.node, end.offset);
            if (range.collapsed) return false;
            iltWrapRangeInMark(range, h.id);
            return true;
        } catch (e) { return false; }
    }
    function iltRemoveHighlightMark(id) {
        const mark = takeBodyEl ? takeBodyEl.querySelector('mark.ilt-highlight[data-hl-id="' + id + '"]') : null;
        if (mark) iltUnwrapMark(mark);
    }
    function iltGoToHighlightPart(partIdx) {
        // Nhảy sang đúng Part chứa highlight đang undo/redo để học viên thấy ngay kết quả.
        if (partIdx !== currentPartIdx) iltShowPart(partIdx);
    }
    function iltApplyHighlightAction(action, forward) {
        // forward=true: thực hiện lại y hệt thao tác gốc (dùng khi redo).
        // forward=false: thực hiện thao tác ngược lại (dùng khi undo).
        const doAdd = (action.type === 'add') === forward;
        iltGoToHighlightPart(action.highlight.partIdx);
        if (doAdd) {
            if (!currentHighlights.some(h => h.id === action.highlight.id)) currentHighlights.push(action.highlight);
            iltInsertHighlightMark(action.highlight);
        } else {
            currentHighlights = currentHighlights.filter(h => h.id !== action.highlight.id);
            iltRemoveHighlightMark(action.highlight.id);
        }
    }
    function iltUndoHighlight() {
        if (!iltHighlightUndoStack.length) return;
        const action = iltHighlightUndoStack.pop();
        iltApplyHighlightAction(action, false);
        iltHighlightRedoStack.push(action);
        iltScheduleProgressSave();
    }
    function iltRedoHighlight() {
        if (!iltHighlightRedoStack.length) return;
        const action = iltHighlightRedoStack.pop();
        iltApplyHighlightAction(action, true);
        iltHighlightUndoStack.push(action);
        iltScheduleProgressSave();
    }
    function iltHandleHighlightUndoRedoKeydown(e) {
        if (currentMode !== 'take') return;
        if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
        const ae = document.activeElement;
        const tag = ae && ae.tagName;
        const isEditableFocus = tag === 'INPUT' || tag === 'TEXTAREA' || (ae && ae.isContentEditable);
        if (isEditableFocus) return; // để trình duyệt tự xử lý undo/redo khi đang gõ trong ô nhập liệu
        const key = e.key.toLowerCase();
        if (key === 'z' && !e.shiftKey) {
            e.preventDefault();
            iltUndoHighlight();
        } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
            e.preventDefault();
            iltRedoHighlight();
        }
    }

    // =====================================================================
    // ===== ĐIỀU HƯỚNG PART 1-4 (mỗi Part 1 "trang" riêng) ================
    // =====================================================================
    function iltBuildPartNav() {
        if (!partNavEl) return;
        partNavEl.innerHTML = '';
        PART_LABELS.forEach((label, i) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ilt-part-nav-btn';
            btn.textContent = label;
            btn.addEventListener('click', () => iltShowPart(i));
            partNavEl.appendChild(btn);
        });
    }
    function iltShowPart(idx) {
        currentPartIdx = idx;
        if (takeBodyEl) {
            takeBodyEl.querySelectorAll('.ilt-render-part').forEach(el => {
                el.style.display = (Number(el.dataset.partIdx) === idx) ? 'block' : 'none';
            });
        }
        if (partNavEl) {
            Array.from(partNavEl.children).forEach((btn, i) => btn.classList.toggle('active', i === idx));
        }
    }

    // =====================================================================
    // ===== BẢNG THEO DÕI CÂU TRẢ LỜI (answer sheet) — cố định 1 bên =====
    // =====================================================================
    function iltIsQuestionAnswered(qnum) {
        const elm = document.getElementById('ilt-q-' + qnum);
        if (!elm) return false;
        if (elm.classList.contains('ilt-blank')) {
            const input = elm.querySelector('.ilt-blank-input');
            return !!(input && input.value && input.value.trim());
        }
        if (elm.classList.contains('ilt-view-mcq')) {
            return elm.querySelector('input[type=radio]:checked') != null;
        }
        return false;
    }
    function iltBuildAnswerSheet(total) {
        if (!answerSheetGrid) return;
        answerSheetGrid.innerHTML = '';
        for (let n = 1; n <= total; n++) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ilt-answer-sheet-item';
            btn.textContent = String(n);
            btn.dataset.qnum = String(n);
            btn.addEventListener('click', () => iltJumpToQuestion(n));
            answerSheetGrid.appendChild(btn);
        }
        iltRefreshAnswerSheet();
    }
    function iltRefreshAnswerSheet() {
        if (!answerSheetGrid) return;
        Array.from(answerSheetGrid.children).forEach(btn => {
            btn.classList.toggle('is-answered', iltIsQuestionAnswered(Number(btn.dataset.qnum)));
        });
    }
    function iltJumpToQuestion(qnum) {
        const elm = document.getElementById('ilt-q-' + qnum);
        if (!elm) return;
        iltShowPart(Number(elm.dataset.partIdx || 0));
        requestAnimationFrame(() => {
            elm.scrollIntoView({ behavior: 'smooth', block: 'center' });
            elm.classList.add('ilt-jump-flash');
            setTimeout(() => elm.classList.remove('ilt-jump-flash'), 1200);
        });
        if (answerSheetEl) answerSheetEl.classList.remove('is-open'); // đóng lại khung đáp án trên di động sau khi bấm
    }
    function iltNotifyAnswerChanged(elm) {
        const qn = elm && elm.dataset ? elm.dataset.qnum : null;
        if (qn && answerSheetGrid) {
            const btn = answerSheetGrid.querySelector('.ilt-answer-sheet-item[data-qnum="' + qn + '"]');
            if (btn) btn.classList.toggle('is-answered', iltIsQuestionAnswered(Number(qn)));
        }
        iltScheduleProgressSave();
    }

    // =====================================================================
    // ===== LƯU TIẾN ĐỘ DỞ DANG (đáp án + highlight + số lần vi phạm) =====
    // Lưu xuống Supabase để nếu học viên lỡ tải lại trang / thoát giữa
    // chừng, có thể "Tiếp tục làm bài" đúng chỗ (không mất gì đã làm).
    // =====================================================================
    function iltScheduleProgressSave() {
        if (!currentSubmission) return;
        clearTimeout(iltProgressSaveTimer);
        iltProgressSaveTimer = setTimeout(iltPersistProgress, 600);
    }
    async function iltPersistProgress() {
        if (!currentSubmission) return;
        try {
            await sb.from('ielts_listening_submissions').update({
                answers: currentAnswers,
                highlights: currentHighlights,
                violation_count: iltViolationCount,
                audio_position: iltAudioPosition
            }).eq('id', currentSubmission.id);
        } catch (err) { /* im lặng — sẽ thử lưu lại ở lần thay đổi tiếp theo */ }
    }

    // =====================================================================
