/* =============================================================
   LDD ENGLISH — VOCABULARY + GRAMMAR HUB v2
   Non-destructive DOM enhancement. No Supabase calls.
   ============================================================= */
(function () {
    'use strict';

    function ready(fn) {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
        else fn();
    }

    ready(function () {
        enhanceVocabularyHub();
        enhanceGrammarHub();
    });

    function enhanceVocabularyHub() {
        const tab = document.getElementById('tab-tu-vung');
        const grid = document.getElementById('vocab-folder-grid');
        if (!tab || !grid) {
            watchVocabularyHub();
            return;
        }

        tab.classList.add('ldd-vocab-page', 'ldd-section-surface');
        installVocabularyNavigationGuard(tab, grid);
        addVocabularyHero(tab, grid);
        decorateVocabularyCards(grid);
        enhanceMyVocabFilters();
        enhanceSchoolVocabulary();
    }

    // The vocabulary tab/grid may be inserted after DOMContentLoaded.
    // Retry only until both stable roots exist, then disconnect to avoid
    // observing normal vocabulary interactions for the rest of the session.
    function watchVocabularyHub() {
        if (!document.body || document.body.dataset.lddVocabHubObserver === '1') return;
        document.body.dataset.lddVocabHubObserver = '1';

        const observer = new MutationObserver(function () {
            if (!document.getElementById('tab-tu-vung') ||
                !document.getElementById('vocab-folder-grid')) return;
            observer.disconnect();
            delete document.body.dataset.lddVocabHubObserver;
            enhanceVocabularyHub();
        });
        observer.observe(document.body, { childList: true, subtree: true });
    }

    const VOCAB_VIEW_IDS = [
        'myvocab-panel',
        'kid-panel',
        'kid-topic-panel',
        'thcs-panel',
        'thcs-grade6-panel',
        'thcs-unit-panel',
        'conj-panel',
        'news-panel',
        'news-article-panel',
        'podcast-panel'
    ];

    function stopVocabularyTransientActivity() {
        try {
            if (window.pronounceGate && typeof window.pronounceGate.stop === 'function') {
                window.pronounceGate.stop();
            }
        } catch (_) {}

        try {
            if ('speechSynthesis' in window) window.speechSynthesis.cancel();
        } catch (_) {}

        const podcast = document.getElementById('podcast-player');
        if (podcast && typeof podcast.pause === 'function') {
            try { podcast.pause(); } catch (_) {}
        }

        // Hai game này có timer/animation riêng. Nếu đang chạy thì tạm dừng trước khi
        // chuyển module để không còn logic nền tiếp tục chạy trong một panel đã bị ẩn.
        ['kid-game-pause', 'thcs-game-pause'].forEach(function (id) {
            const btn = document.getElementById(id);
            if (!btn || btn.disabled || btn.classList.contains('is-paused')) return;
            const label = String(btn.textContent || '');
            if (/Dừng|Pause|⏸/i.test(label)) {
                try { btn.click(); } catch (_) {}
            }
        });
    }

    function resetVocabularyViews(options) {
        options = options || {};
        const grid = document.getElementById('vocab-folder-grid');
        stopVocabularyTransientActivity();

        VOCAB_VIEW_IDS.forEach(function (id) {
            const panel = document.getElementById(id);
            if (panel) panel.style.display = 'none';
        });

        // Đóng các popup/overlay thuộc kho từ nếu đang mở để không phủ lên module mới.
        ['vocab-weekly-test-overlay', 'word-lookup-popup'].forEach(function (id) {
            const el = document.getElementById(id);
            if (el && options.keepOverlays !== true) el.style.display = 'none';
        });

        if (grid) grid.style.display = options.showGrid === false ? 'none' : '';
    }

    function installVocabularyNavigationGuard(tab, grid) {
        if (tab.dataset.lddVocabNavGuard === '1') return;
        tab.dataset.lddVocabNavGuard = '1';

        // Capture chạy TRƯỚC các handler cũ trong scriptphonetics.js.
        // Mỗi lần mở một folder cấp 1: đóng sạch toàn bộ sibling view trước,
        // sau đó handler gốc chỉ cần hiện panel đích như trước.
        tab.addEventListener('click', function (event) {
            const card = event.target.closest('#vocab-folder-grid > .folder-card');
            if (!card || !grid.contains(card)) return;
            resetVocabularyViews({ showGrid: false });
        }, true);

        // Khi vào tab Từ vựng từ header/history, luôn bắt đầu ở hub thay vì
        // khôi phục ngẫu nhiên một panel cũ còn visible từ lần trước.
        document.addEventListener('click', function (event) {
            const btn = event.target.closest('.main-tab-btn[data-main-target="tab-tu-vung"]');
            if (!btn) return;
            resetVocabularyViews({ showGrid: true });
        }, true);

        window.LDDVocabNavigation = Object.assign({}, window.LDDVocabNavigation || {}, {
            resetToRoot: function () {
                resetVocabularyViews({ showGrid: true });
                return true;
            },
            openFolder: function (cardId) {
                const card = document.getElementById(cardId);
                if (!card || !grid.contains(card)) return false;
                resetVocabularyViews({ showGrid: true });
                card.click();
                return true;
            }
        });
    }

    function addVocabularyHero(tab, grid) {
        let hero = tab.querySelector('.ldd-vocab-hero');

        if (!hero) {
            // Reuse the original tab title when present. Some legacy tab variants
            // omit it, so provide a visible fallback instead of silently skipping
            // the entire heading/hero section.
            const title = Array.from(tab.children).find(function (el) { return el.tagName === 'H2'; }) ||
                document.createElement('h2');
            if (!title.parentNode) title.textContent = 'Từ vựng';

            hero = document.createElement('section');
            hero.className = 'ldd-vocab-hero';

            const copy = document.createElement('div');
            copy.className = 'ldd-vocab-hero-copy';

            const kicker = document.createElement('div');
            kicker.className = 'ldd-vocab-hero-kicker';
            kicker.textContent = 'Học và ôn từ';

            const desc = document.createElement('p');
            desc.textContent = 'Ôn từ đã lưu, học theo lớp, đọc bài báo hoặc luyện nghe Podcast.';

            copy.appendChild(kicker);
            copy.appendChild(title);
            copy.appendChild(desc);

            // My vocabulary is an important study destination, not a hidden link.
            // Leave #myvocab-folder-card in the grid so its badge/count and
            // original click handler stay visible and usable.
            hero.appendChild(copy);
            grid.parentNode.insertBefore(hero, grid);
        }

        // Keep the hero synchronized with the grid, including direct style changes
        // made by legacy folder handlers outside LDDVocabNavigation.
        syncVocabularyHeroVisibility(hero, grid);

        if (grid.dataset.lddVocabHeroVisibilityObserver !== '1') {
            grid.dataset.lddVocabHeroVisibilityObserver = '1';
            const observer = new MutationObserver(function () {
                syncVocabularyHeroVisibility(hero, grid);
            });
            observer.observe(grid, {
                attributes: true,
                attributeFilter: ['style', 'class', 'hidden']
            });
        }
    }

    function syncVocabularyHeroVisibility(hero, grid) {
        if (!hero || !grid) return;

        const isGridHidden = grid.hidden ||
            grid.style.display === 'none' ||
            window.getComputedStyle(grid).display === 'none';

        hero.hidden = isGridHidden;
        hero.setAttribute('aria-hidden', isGridHidden ? 'true' : 'false');
    }

    function decorateVocabularyCards(grid) {
        const configs = [
            { id: 'myvocab-folder-card', icon: 'mine', title: 'Từ vựng của tôi', subtitle: 'Kho từ bạn đã lưu khi học và đọc bài', kind: 'mine' },
            { id: 'kid-folder-card', icon: 'topics', title: 'Vận dụng theo chủ đề', subtitle: 'Flashcard, nối từ và trò chơi · 20 chủ đề', kind: 'topic' },
            { id: 'thcs-folder-card', icon: 'school', title: 'Theo chương trình lớp học', subtitle: 'Từ vựng bám SGK Global Success', kind: 'school' },
            { id: 'conj-folder-card', icon: 'conj', title: 'Liên từ', subtitle: 'Kết nối ý và câu tự nhiên hơn', kind: 'conj' },
            { id: 'news-folder-card', icon: 'news', title: 'Tin ngắn', subtitle: 'Đọc báo, tra từ và luyện dịch thực tế', kind: 'news' },
            { id: 'podcast-folder-card', icon: 'podcast', title: 'Podcast', subtitle: 'Nghe, điền từ và luyện nghe hiểu', kind: 'podcast' }
        ];

        configs.forEach(function (cfg) {
            const card = document.getElementById(cfg.id);
            if (!card || card.dataset.lddVocabEnhanced === '1') return;

            window.LDDEnableFolderKeys?.(card);
            card.dataset.lddVocabEnhanced = '1';
            card.dataset.lddVocabKind = cfg.kind;

            Array.from(card.childNodes).forEach(function (node) {
                if (node.nodeType === Node.TEXT_NODE) node.remove();
            });

            const icon = document.createElement('span');
            icon.className = 'ldd-vocab-card-icon';
            icon.setAttribute('aria-hidden', 'true');
            icon.innerHTML = window.LDDIcon?.(cfg.icon) || '';

            const copy = document.createElement('span');
            copy.className = 'ldd-vocab-card-copy';
            copy.innerHTML = '<span class="ldd-vocab-card-title"></span>';
            copy.querySelector('.ldd-vocab-card-title').textContent = cfg.title;
            // Titles need a concise description to help learners choose without guessing.
            if (cfg.subtitle) {
                const subtitle = document.createElement('span');
                subtitle.className = 'ldd-vocab-card-subtitle';
                subtitle.textContent = cfg.subtitle;
                copy.appendChild(subtitle);
            }

            card.insertBefore(icon, card.firstChild);
            const badge = Array.from(card.children).find(function (el) {
                return el.classList && el.classList.contains('tab-badge-count');
            });
            if (badge) card.insertBefore(copy, badge);
            else card.appendChild(copy);
        });
    }

    function enhanceMyVocabFilters() {
        const panel = document.getElementById('myvocab-panel');
        const list = document.getElementById('myvocab-list');
        if (!panel || !list || panel.querySelector('.ldd-myvocab-filters')) return;

        injectMyVocabFilterStyles();

        // Dùng cùng nguồn đếm với các bộ lọc, không tạo truy vấn Supabase mới.
        const heading = panel.querySelector('.grammar-panel-header h3');
        let learnedCountLabel = null;
        if (heading) {
            learnedCountLabel = document.createElement('span');
            learnedCountLabel.className = 'ldd-myvocab-heading-count';
            learnedCountLabel.setAttribute('aria-live', 'polite');
            learnedCountLabel.textContent = 'Đã học: 0/0 từ';
            heading.appendChild(learnedCountLabel);
        }

        const toolbar = document.createElement('div');
        toolbar.className = 'ldd-myvocab-filters';
        toolbar.setAttribute('aria-label', 'Lọc kho từ vựng');
        toolbar.innerHTML =
            '<button type="button" class="ldd-myvocab-filter is-active" data-vocab-filter="all" aria-pressed="true">Tất cả <span data-filter-count="all">0</span></button>' +
            '<button type="button" class="ldd-myvocab-filter" data-vocab-filter="learned" aria-pressed="false">✓ Đã học <span data-filter-count="learned">0</span></button>' +
            '<button type="button" class="ldd-myvocab-filter" data-vocab-filter="unlearned" aria-pressed="false">Chưa học <span data-filter-count="unlearned">0</span></button>' +
            '<button type="button" class="ldd-myvocab-filter" data-vocab-filter="unpronounced" aria-pressed="false">🎤 Chưa phát âm <span data-filter-count="unpronounced">0</span></button>';

        const empty = document.createElement('div');
        empty.className = 'ldd-myvocab-filter-empty';
        empty.hidden = true;
        empty.textContent = 'Không có từ nào trong bộ lọc này.';

        list.parentNode.insertBefore(toolbar, list);
        list.parentNode.insertBefore(empty, list);

        // Keep the filter toolbar directly below the sticky grammar-panel-header.
        // Measure the header dynamically because its height changes when the layout wraps.
        const panelHeader = panel.querySelector('.grammar-panel-header');
        function syncMyVocabFilterStickyOffset() {
            if (!panelHeader) return;
            const headerHeight = panelHeader.getBoundingClientRect().height;
            if (!headerHeight) return; // The panel starts hidden; observers update it when opened.
            const headerStyle = window.getComputedStyle(panelHeader);
            const headerGap = parseFloat(headerStyle.marginBottom) || 0;
            const offset = Math.ceil(headerHeight + headerGap);
            toolbar.style.setProperty('--ldd-myvocab-sticky-offset', offset + 'px');
        }

        syncMyVocabFilterStickyOffset();

        if (panelHeader && typeof ResizeObserver !== 'undefined') {
            const headerResizeObserver = new ResizeObserver(syncMyVocabFilterStickyOffset);
            headerResizeObserver.observe(panelHeader);
        }

        // Recalculate the offset when the viewport changes; the outer panel
        // keeps its own rounded corners independently of the sticky header.
        window.addEventListener('resize', syncMyVocabFilterStickyOffset, { passive: true });

        let activeFilter = 'all';

        function getItems() {
            return Array.from(list.querySelectorAll('.myvocab-item'));
        }

        function getState(item) {
            const learned = item.classList.contains('myvocab-item-learned');
            const unpronounced = !!item.querySelector('.myvocab-pron-missing-badge');
            return { learned: learned, unpronounced: unpronounced };
        }

        function matchesFilter(item, filter) {
            const state = getState(item);
            if (filter === 'learned') return state.learned;
            if (filter === 'unlearned') return !state.learned;
            if (filter === 'unpronounced') return state.unpronounced;
            return true;
        }

        function refreshFilters() {
            const items = getItems();
            const counts = {
                all: items.length,
                learned: 0,
                unlearned: 0,
                unpronounced: 0
            };

            items.forEach(function (item) {
                const state = getState(item);
                if (state.learned) counts.learned += 1;
                else counts.unlearned += 1;
                if (state.unpronounced) counts.unpronounced += 1;
            });

            if (learnedCountLabel) {
                learnedCountLabel.textContent = 'Đã học: ' + counts.learned + '/' + counts.all + ' từ';
            }

            Object.keys(counts).forEach(function (key) {
                const out = toolbar.querySelector('[data-filter-count="' + key + '"]');
                if (out) out.textContent = String(counts[key]);
            });

            let visibleCount = 0;
            items.forEach(function (item) {
                const show = matchesFilter(item, activeFilter);
                item.hidden = !show;
                item.classList.toggle('ldd-myvocab-filtered-out', !show);
                if (show) visibleCount += 1;
            });

            empty.hidden = !(items.length > 0 && visibleCount === 0);
        }

        toolbar.addEventListener('click', function (event) {
            const button = event.target.closest('[data-vocab-filter]');
            if (!button) return;

            activeFilter = button.dataset.vocabFilter || 'all';
            toolbar.querySelectorAll('[data-vocab-filter]').forEach(function (btn) {
                const active = btn === button;
                btn.classList.toggle('is-active', active);
                btn.setAttribute('aria-pressed', active ? 'true' : 'false');
            });
            refreshFilters();
        });

        new MutationObserver(function () {
            refreshFilters();
        }).observe(list, { childList: true, subtree: true });

        refreshFilters();
    }

    function injectMyVocabFilterStyles() {
        if (document.getElementById('ldd-myvocab-filter-style')) return;
        const style = document.createElement('style');
        style.id = 'ldd-myvocab-filter-style';
        style.textContent =
            '.ldd-myvocab-filters{position:sticky;top:calc(var(--total-top,0px) + var(--ldd-myvocab-sticky-offset,72px));z-index:39;display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px;padding:8px;border:1px solid var(--border);border-radius:14px;background:var(--surface-2);box-shadow:var(--shadow-xs)}' +
            '.ldd-myvocab-filter{appearance:none;border:1px solid transparent;border-radius:10px;padding:8px 11px;background:transparent;color:var(--text-muted);font:inherit;font-size:.75rem;font-weight:750;cursor:pointer;display:inline-flex;align-items:center;gap:7px;transition:background .15s,border-color .15s,color .15s,transform .15s}' +
            '.ldd-myvocab-filter:hover{background:var(--ldd-dk-surface,#fff);border-color:var(--border-strong);color:var(--text);transform:translateY(-1px)}' +
            '.ldd-myvocab-filter.is-active{background:var(--ldd-dk-surface,#fff);border-color:var(--primary);color:var(--primary-dark);box-shadow:0 3px 10px rgba(79,110,247,.1)}' +
            '.ldd-myvocab-filter span{min-width:22px;padding:2px 6px;border-radius:999px;background:var(--primary-light);color:var(--primary-dark);font-size:.66rem;font-weight:800;text-align:center}' +
            '.ldd-myvocab-filter-empty{margin:0 0 14px;padding:18px;border:1px dashed var(--border-strong);border-radius:12px;background:var(--surface-2);color:var(--text-muted);font-size:.8rem;text-align:center}' +
            '.myvocab-item.ldd-myvocab-filtered-out{display:none!important}' +
            '@media(max-width:560px){.ldd-myvocab-filters{display:flex;flex-wrap:nowrap;gap:6px;margin:0 0 12px;padding:6px;overflow-x:auto;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;scrollbar-width:none}.ldd-myvocab-filters::-webkit-scrollbar{display:none}.ldd-myvocab-filter{flex:0 0 auto;gap:6px;padding:6px 9px;font-size:.7rem;white-space:nowrap}}';
        document.head.appendChild(style);
    }


    function enhanceSchoolVocabulary() {
        const panel = document.getElementById('thcs-panel');
        const grid = document.getElementById('thcs-grade-grid');
        const trigger = document.getElementById('thcs-folder-card');
        const back = document.getElementById('thcs-back-btn');
        const conjCard = document.getElementById('conj-folder-card');
        const conjPanel = document.getElementById('conj-panel');
        const conjBack = document.getElementById('conj-back-btn');
        const header = panel && panel.querySelector(':scope > .grammar-panel-header');
        const title = header && header.querySelector('h3');
        const conjHeader = conjPanel && conjPanel.querySelector(':scope > .grammar-panel-header');
        const conjTitle = conjHeader && conjHeader.querySelector('h3');
        const originalConjBackText = '<- thoát';
        const originalConjTitleText = conjTitle ? conjTitle.textContent : '';
        const basePanelTitle = 'Tiểu học / THCS / THPT';
        let activeSchoolTileView = false;
        let conjOpenedFromCategories = false;
        let openingConjFromCategories = false;

        if (!panel || !grid || !trigger || !back) return;
        if (panel.dataset.lddSchoolVocabularyEnhanced === '1') return;
        panel.dataset.lddSchoolVocabularyEnhanced = '1';

        // The THCS heading can receive global flex styles, so mirror the panel's
        // visibility on the heading itself instead of relying only on inheritance.
        const syncPanelHeaderVisibility = function () {
            const panelHeader = panel.querySelector(':scope > .grammar-panel-header');
            if (!panelHeader) return;

            const isHidden = panel.hidden ||
                panel.style.display === 'none' ||
                window.getComputedStyle(panel).display === 'none';
            panelHeader.hidden = isHidden;
            panelHeader.setAttribute('aria-hidden', isHidden ? 'true' : 'false');
        };
        syncPanelHeaderVisibility();

        if (panel.dataset.lddPanelHeaderVisibilityObserver !== '1') {
            panel.dataset.lddPanelHeaderVisibilityObserver = '1';
            new MutationObserver(syncPanelHeaderVisibility).observe(panel, {
                attributes: true,
                attributeFilter: ['style', 'class', 'hidden']
            });
        }

        const existingArea = panel.querySelector(':scope > .school-vocab-area');
        const area = existingArea || document.createElement('div');
        area.className = 'school-vocab-area';
        if (!existingArea) grid.parentNode.insertBefore(area, grid);

        const lessons = {
            'Collocations': [['do homework','làm bài tập về nhà'],['make a decision','đưa ra quyết định'],['heavy rain','mưa lớn'],['pay attention','chú ý']],
            'Lượng từ': [['some / any','một vài, một ít; any thường dùng trong câu hỏi và phủ định'],['a few / a little','một vài + danh từ đếm được / một ít + danh từ không đếm được'],['many / much','nhiều + danh từ đếm được / không đếm được'],['a lot of','nhiều; dùng với cả danh từ đếm được và không đếm được']],
            'Giới từ': [['in','trong; vào (tháng, năm)'],['on','trên; vào (ngày)'],['at','tại; vào (giờ)'],['between','ở giữa hai người hoặc vật']],
            'Trạng từ mức độ': [['very','rất'],['quite','khá'],['too','quá'],['enough','đủ']]
        };

        function button(label, fn) {
            const el = document.createElement('button');
            el.type = 'button';
            el.className = 'school-vocab-button';
            el.textContent = label;
            el.addEventListener('click', fn);
            return el;
        }

        function category(label, icon, theme, fn) {
            const el = button(label, fn);
            el.classList.add('school-vocab-tile');
            el.dataset.theme = theme;
            const name = document.createElement('span');
            name.className = 'school-vocab-tile-label';
            name.textContent = label;
            const art = document.createElement('span');
            art.className = 'school-vocab-tile-icon';
            art.textContent = icon;
            art.setAttribute('aria-hidden', 'true');
            el.replaceChildren(name, art);
            return el;
        }

        const categoryArt = {
            'Collocations': ['🧩','purple'],
            'Lượng từ': ['🧮','teal'],
            'Liên từ': ['🔗','indigo'],
            'Giới từ': ['📍','rose'],
            'Trạng từ mức độ': ['📊','orange']
        };

        function clear() {
            area.replaceChildren();
        }

        // Desktop shows "← Thoát"; mobile shows only the arrow.
        function setVocabExitLabel(btn) {
            if (!btn) return;
            btn.classList.add('ldd-vocab-exit-btn');
            btn.innerHTML = '← <span class="ldd-vocab-exit-label">Thoát</span>';
        }

        function getTileLabel(tile, fallback) {
            const label = tile && tile.querySelector('.school-vocab-tile-label');
            return label ? String(label.textContent || '').trim() : fallback;
        }

        function setSchoolTileView(tile, fallback) {
            activeSchoolTileView = true;
            const label = getTileLabel(tile, fallback);
            if (title) title.textContent = label || fallback || basePanelTitle;
            // This single header button behaves like the Conjunction header:
            // it returns to the school-vocabulary tile menu while a tile is open.
            setVocabExitLabel(back);
        }

        function home() {
            activeSchoolTileView = false;
            if (title) title.textContent = basePanelTitle;
            setVocabExitLabel(back);
            grid.style.display = 'none';
            clear();

            const buttons = document.createElement('div');
            buttons.className = 'school-vocab-grid';

            let schoolBookTile;
            schoolBookTile = category('Từ vựng SGK', '📚', 'blue', function () {
                setSchoolTileView(schoolBookTile, 'Từ vựng SGK');
                clear();
                grid.style.display = '';
            });
            buttons.appendChild(schoolBookTile);

            ['Collocations', 'Lượng từ', 'Liên từ', 'Giới từ', 'Trạng từ mức độ'].forEach(function (name) {
                const label = name === 'Collocations' ? 'Collocation' : name;
                let tile;
                tile = category(label, ...categoryArt[name], function () {
                    const tileLabel = getTileLabel(tile, label);

                    if (name === 'Liên từ') {
                        // Match the tile's visible label in the Conjunction header.
                        activeSchoolTileView = true;
                        conjOpenedFromCategories = true;
                        openingConjFromCategories = true;
                        if (title) title.textContent = tileLabel;
                        if (conjTitle) conjTitle.textContent = tileLabel;
                        if (conjBack) setVocabExitLabel(conjBack);

                        try {
                            if (window.LDDVocabNavigation && typeof window.LDDVocabNavigation.openFolder === 'function') {
                                window.LDDVocabNavigation.openFolder('conj-folder-card');
                            } else if (conjCard) {
                                conjCard.click();
                            }
                        } finally {
                            openingConjFromCategories = false;
                        }
                    } else {
                        showLesson(name, tile);
                    }
                });
                buttons.appendChild(tile);
            });

            // Do not retain legacy navigation buttons inside this tile area.
            // The one and only return control is the panel's grammar-panel-header.
            area.querySelectorAll('button.school-vocab-button:not(.school-vocab-tile)').forEach(function (el) {
                el.remove();
            });
            area.appendChild(buttons);
        }

        async function showLesson(name, tile) {
            const fallbackLabel = name === 'Collocations' ? 'Collocation' : name;
            setSchoolTileView(tile, fallbackLabel);
            clear();

            // The tile label is now the panel h3; do not duplicate it as an h4
            // or insert a second "← Thoát" button into school-vocab-area.
            const list = document.createElement('div');
            list.className = 'school-vocab-list';
            area.appendChild(list);

            let pairs = lessons[name] || [];
            if (name === 'Collocations') {
                const note = document.createElement('p');
                note.textContent = 'Kho Collocation dùng chung: chỉ lưu các cụm đã được kiểm tra là kết hợp từ tự nhiên.';
                area.insertBefore(note, list);
                try {
                    if (window.supabase?.createClient) {
                        const api = window.supabase.createClient(
                            'https://ywqbaksmmtvwbojcgsdd.supabase.co',
                            'sb_publishable_AQZ6Jc8ZGID7kfRYPe9fLQ_Wmy7ekp_',
                            { auth: { detectSessionInUrl: false } });
                        const {data,error} = await api.from('collocation_bank')
                            .select('phrase,meaning_vi').order('phrase',{ascending:true}).limit(1000);
                        if (error) throw error;
                        pairs = (data || []).map(item => [item.phrase,item.meaning_vi]);
                        if (!pairs.length) pairs = lessons.Collocations;
                    }
                } catch (err) {
                    console.warn('[LDD Collocations] Could not load shared entries:', err);
                    note.textContent = 'Đang hiển thị ví dụ cơ bản; chưa tải được kho chung.';
                }
                // Do not draw stale results after leaving the category.
                if (!list.isConnected) return;
            }

            pairs.forEach(function (pair) {
                const row = document.createElement('div');
                row.className = 'school-vocab-row';
                const word = document.createElement('strong');
                word.textContent = pair[0];
                const meaning = document.createElement('span');
                meaning.textContent = pair[1];
                row.append(word, meaning);
                list.appendChild(row);
            });
        }

        trigger.addEventListener('click', home);

        // Like Conjunction, the shared header button returns one level at a time:
        // tile detail -> school-vocabulary menu; menu -> root folder list.
        // Only intercept it while a school tile detail is active. At the menu level
        // the original scriptphonetics.js handler still returns to the root folders.
        back.addEventListener('click', function (event) {
            if (!activeSchoolTileView) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            home();
        }, true);

        // Directly opening Conjunction from elsewhere keeps its original root return.
        // Only opening it through the school-vocabulary tile gets the one-level return.
        if (conjCard) conjCard.addEventListener('click', function () {
            if (openingConjFromCategories) return;
            conjOpenedFromCategories = false;
            if (conjBack) {
                conjBack.classList.remove('ldd-vocab-exit-btn');
                conjBack.textContent = originalConjBackText;
            }
            if (conjTitle) conjTitle.textContent = originalConjTitleText;
        }, true);

        if (conjBack) conjBack.addEventListener('click', function (event) {
            if (!conjOpenedFromCategories) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            conjOpenedFromCategories = false;
            conjBack.classList.remove('ldd-vocab-exit-btn');
            conjBack.textContent = originalConjBackText;
            if (conjTitle) conjTitle.textContent = originalConjTitleText;
            trigger.click();
        }, true);

        home();
    }

    function enhanceGrammarHub() {
        const tab = document.getElementById('tab-ngu-phap');
        const header = tab && tab.querySelector('.grammar-header');
        const grid = document.getElementById('grammar-folder-grid');
        if (!tab || !header || !grid) return;

        tab.classList.add('ldd-grammar-page');
        enhanceGrammarHeader(header);

        // The hero belongs to the grammar category landing page only.
        // Track the real folder panel state so every child topic hides it,
        // and returning to the folder list restores it automatically.
        const detailPanel = document.getElementById('grammar-detail-panel');
        const syncDetailState = function () {
            tab.classList.toggle(
                'ldd-grammar-detail-open',
                !!(detailPanel && detailPanel.classList.contains('active'))
            );
        };
        if (detailPanel && !detailPanel.dataset.lddGrammarDetailObserved) {
            detailPanel.dataset.lddGrammarDetailObserved = '1';
            new MutationObserver(syncDetailState).observe(detailPanel, {
                attributes: true,
                attributeFilter: ['class']
            });
        }
        syncDetailState();

        const decorate = function () { decorateGrammarCards(grid); };
        new MutationObserver(decorate).observe(grid, { childList: true, subtree: true });
        decorate();
    }

    function enhanceGrammarHeader(header) {
        if (header.classList.contains('ldd-grammar-hero')) return;
        header.classList.add('ldd-grammar-hero');

        const h2 = header.querySelector('h2');
        if (!h2) return;

        const icon = document.createElement('div');
        icon.className = 'ldd-grammar-hero-icon';
        icon.setAttribute('aria-hidden', 'true');
        icon.innerHTML = window.LDDIcon?.('grammar') || '';

        const copy = document.createElement('div');
        copy.className = 'ldd-grammar-hero-copy';

        const kicker = document.createElement('div');
        kicker.className = 'ldd-grammar-hero-kicker';
        kicker.textContent = 'LDD Grammar Lab';

        const desc = document.createElement('p');
        desc.textContent = 'Tìm nhanh chủ điểm, học theo từng bài và nhận biết ngay phần bạn đã hoàn thành.';

        h2.parentNode.insertBefore(icon, h2);
        h2.parentNode.insertBefore(copy, h2);
        copy.appendChild(kicker);
        copy.appendChild(h2);
        copy.appendChild(desc);
    }

    function decorateGrammarCards(grid) {
        const cards = grid.querySelectorAll('.grammar-folder-card, :scope > .folder-card');
        cards.forEach(function (card) {
            if (card.querySelector('.ldd-grammar-card-cta')) return;
            if (card.classList.contains('grammar-loading-msg')) return;

            window.LDDEnableFolderKeys?.(card);
            card.dataset.lddGrammarEnhanced = '1';

            // The core renderer replaces the contents when a topic is completed.
            // Wrap text only so the original teacher delete button stays intact.
            const title = Array.from(card.childNodes).find(node =>
                node.nodeType === Node.TEXT_NODE && node.textContent.trim());
            if (title) {
                const topic = document.createElement('span');
                topic.className = 'ldd-grammar-topic';
                topic.classList.toggle('has-teacher-controls', !!card.querySelector('.grammar-card-delete-btn'));
                topic.textContent = title.textContent.trim().replace(/^📁\s*/, '').replace(/\s*✅$/, ' · Đã học');
                title.replaceWith(topic);
            }
            const cta = document.createElement('span');
            cta.className = 'ldd-grammar-card-cta';
            cta.innerHTML = '<span>Mở bài học</span><span class="ldd-grammar-card-arrow" aria-hidden="true">' +
                (window.LDDIcon?.('forward') || '→') + '</span>';
            card.appendChild(cta);
        });
    }
    // Header panel dính vào thanh điều hướng: bỏ bo góc (is-stuck) khi nó đã chạm mép dưới thanh;
    // lúc nằm yên trong khung thì vẫn bo theo góc khung.
    (function trackStuckPanelHeaders() {
        let queued = false;
        let probe = null;
        function topOffset() {
            // --total-top là biểu thức calc(...): để trình duyệt tính ra px bằng một phần tử đo.
            if (!probe) {
                probe = document.createElement('div');
                probe.setAttribute('aria-hidden', 'true');
                probe.style.cssText = 'position:fixed;left:0;width:0;height:0;visibility:hidden;pointer-events:none;top:var(--total-top,0px)';
                document.body.appendChild(probe);
            }
            return probe.getBoundingClientRect().top;
        }
        function update() {
            queued = false;
            const top = topOffset();
            document.querySelectorAll('.grammar-panel-header').forEach(function (h) {
                if (!h.offsetParent) { h.classList.remove('is-stuck'); return; }
                const stuck = h.getBoundingClientRect().top <= top + 1.5;
                if (h.classList.contains('is-stuck') !== stuck) h.classList.toggle('is-stuck', stuck);
            });
            // Thanh lọc từ vựng dính ngay dưới header panel (cùng cơ chế: nền đặc, vuông góc khi dính).
            document.querySelectorAll('.ldd-myvocab-filters').forEach(function (f) {
                const panel = f.parentElement;
                const h = panel && panel.querySelector(':scope > .grammar-panel-header');
                if (!f.offsetParent || !h || !h.offsetParent) { f.classList.remove('is-stuck'); return; }
                const hh = Math.round(h.getBoundingClientRect().height);
                if (f.style.getPropertyValue('--ldd-ph-h') !== hh + 'px') f.style.setProperty('--ldd-ph-h', hh + 'px');
                const stuck = f.getBoundingClientRect().top <= top + hh + 1.5;
                if (f.classList.contains('is-stuck') !== stuck) f.classList.toggle('is-stuck', stuck);
            });
        }
        function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }
        // capture=true: bắt cả khi cuộn xảy ra trong một khung cuộn riêng (không phải window).
        document.addEventListener('scroll', queue, { passive: true, capture: true });
        window.addEventListener('touchmove', queue, { passive: true });
        window.addEventListener('orientationchange', queue);
        window.addEventListener('resize', queue);
        queue();
    })();
})();
