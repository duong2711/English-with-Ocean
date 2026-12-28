/* LDD Entertainment Library: one Games hub + Films + Dung/Duong comics.
   Uses existing game lifecycle and canonical THCS story data; no database polling. */
(function () {
    'use strict';
    if (window.__lddEntertainmentLibraryV1) return;
    window.__lddEntertainmentLibraryV1 = true;

    const GRADE_LIST = [6, 7, 8, 9, 10, 11, 12];
    const $ = (id) => document.getElementById(id);
    const getCatalog = () => window.LDDEntMediaCatalog || { movies: [], comics: [] };

    function gradeUnits(grade) {
        switch (Number(grade)) {
            case 6: return typeof GRADE6_UNITS !== 'undefined' ? GRADE6_UNITS : [];
            case 7: return typeof GRADE7_UNITS !== 'undefined' ? GRADE7_UNITS : [];
            case 8: return typeof GRADE8_UNITS !== 'undefined' ? GRADE8_UNITS : [];
            case 9: return typeof GRADE9_UNITS !== 'undefined' ? GRADE9_UNITS : [];
            case 10: return typeof GRADE10_UNITS !== 'undefined' ? GRADE10_UNITS : [];
            case 11: return typeof GRADE11_UNITS !== 'undefined' ? GRADE11_UNITS : [];
            case 12: return typeof GRADE12_UNITS !== 'undefined' ? GRADE12_UNITS : [];
            default: return [];
        }
    }

    // The series library and grade picker can open during the same download.
    // Each view needs its own completion callback. The loader reuses the script
    // promises by id. Redraw only on progress so a missing file cannot loop.
    function withGradeData(isCurrent, redraw) {
        const missing = GRADE_LIST.filter(g => g !== 6 && !gradeUnits(g).length);
        if (!missing.length || !window.LDDLazy?.loadGradeData) return;
        window.LDDLazy.loadGradeData().then(function () {
            if (isCurrent() && missing.some(g => gradeUnits(g).length)) redraw();
        }).catch(error => console.warn('[LDD comic grades]', error));
    }

    function el(tag, cls, text) {
        const node = document.createElement(tag);
        if (cls) node.className = cls;
        if (typeof text === 'string') node.textContent = text;
        return node;
    }

    function safeAsset(value) {
        if (typeof value !== 'string' || !value.trim()) return '';
        try {
            const normalized = window.LDDMedia?.toCdnUrl ? window.LDDMedia.toCdnUrl(value) : value;
            const url = new URL(normalized, document.baseURI);
            if (url.protocol !== 'https:' && url.origin !== location.origin) return '';
            if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
            return url.href;
        } catch (_) { return ''; }
    }

    function addEntertainmentHero(tab, home) {
        if (!tab || !home || tab.querySelector('.ldd-entertainment-hero')) return;

        const title = Array.from(tab.children).find(node => node.tagName === 'H2') ||
            el('h2', '', 'Giải trí');
        const hero = el('section', 'ldd-vocab-hero ldd-entertainment-hero');

        const copy = el('div', 'ldd-vocab-hero-copy');
        const kicker = el('div', 'ldd-vocab-hero-kicker', 'KHÁM PHÁ & GIẢI TRÍ');
        const desc = el('p', '',
            'Khám phá trò chơi tương tác, phim ảnh và truyện tranh để học tiếng Anh qua trải nghiệm.');

        copy.append(kicker, title, desc);

        const badge = el('span', 'ldd-entertainment-hero-badge',
            'Trò chơi · Phim ảnh · Truyện tranh');

        hero.append(copy, badge);
        tab.insertBefore(hero, home);
    }

    function section(id, title) {
        const view = el('section', 'ldd-ent-view ldd-ent-library-view');
        view.id = id;
        view.hidden = true;
        const top = el('div', 'grammar-panel-header ldd-ent-panel-heading');
        const back = el('button', 'grammar-back-btn', '← Giải trí');
        back.type = 'button';
        back.dataset.entBack = '';
        top.append(back, el('h3', '', title));
        view.append(top);
        return view;
    }

    function placeholder(message, detail) {
        const wrap = el('div', 'ldd-ent-empty');
        wrap.append(el('span', 'ldd-ent-empty-icon', '🎞️'), el('strong', '', message));
        if (detail) wrap.append(el('p', '', detail));
        return wrap;
    }

    function picture(src, alt, fallback) {
        // Try the latest upload first, then other saved panels. Never leave a broken <img>.
        const sources = (Array.isArray(src) ? src : [src]).map(safeAsset).filter(Boolean);
        const urls = Array.from(new Set(sources));
        if (!urls.length) return el('div', 'ldd-ent-cover-fallback', fallback);
        const img = el('img', 'ldd-ent-thumb-image');
        img.loading = 'eager';
        img.decoding = 'async';
        img.alt = alt;
        let index = 0;
        img.addEventListener('error', function () {
            index += 1;
            if (index < urls.length) img.src = urls[index];
            else img.replaceWith(el('div', 'ldd-ent-cover-fallback', fallback));
        });
        img.src = urls[0];
        return img;
    }


    // Merge per frame index: a partial teacher update must not remove other panels.
    function mergeComicFrames(unit, saved) {
        const byIndex = new Map((unit.storyFrames || []).map((frame, i) =>
            [i + 1, Object.assign({}, frame, { frame_index: i + 1 })]));
        (saved || []).forEach(function (frame) {
            const index = Number(frame.frame_index);
            if (!Number.isInteger(index) || index < 1) return;
            const base = byIndex.get(index) || {};
            byIndex.set(index, Object.assign({}, base, frame, {
                frame_index: index,
                content_html: frame.content_html || base.content_html || '',
                image_url: frame.image_url || base.image_url || ''
            }));
        });
        return Array.from(byIndex.values()).sort((a, b) => a.frame_index - b.frame_index);
    }

    function comicText(html) {
        // Parse in an inert template so discarded media never initiate a request.
        const template = document.createElement('template');
        template.innerHTML = html || '';
        const source = template.content;
        const fragment = document.createDocumentFragment();
        function append(node, target) {
            if (node.nodeType === 3) {
                String(node.textContent || '').split(/(\s+)/).forEach(token => {
                    const core = token.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
                    if (!/[<>&]/.test(token) && /^[A-Za-z]+(?:['’-][A-Za-z]+)*$/.test(core) && window.vocabTap?.wrap) {
                        const wrapped = document.createElement('span');
                        wrapped.innerHTML = window.vocabTap.wrap(token);
                        while (wrapped.firstChild) target.append(wrapped.firstChild);
                    } else target.append(document.createTextNode(token));
                });
                return;
            }
            if (node.nodeType !== 1 || /^(SCRIPT|STYLE|IFRAME|OBJECT|SVG|SOURCE-FOOTNOTE)$/.test(node.tagName)) return;
            if (node.tagName === 'BR') { target.append(document.createElement('br')); return; }
            const block = /^(P|DIV|LI)$/.test(node.tagName);
            const next = /^(B|STRONG)$/.test(node.tagName) ? document.createElement('strong') : target;
            if (next !== target) target.append(next);
            Array.from(node.childNodes).forEach(child => append(child, next));
            if (block) target.append(document.createElement('br'));
        }
        Array.from(source.childNodes).forEach(node => append(node, fragment));
        return fragment;
    }

    async function fetchComicFrames(grade, unit) {
        const project = 'ywqbaksmmtvwbojcgsdd';
        const apiKey = 'sb_publishable_AQZ6Jc8ZGID7kfRYPe9fLQ_Wmy7ekp_';
        const token = comicSessionToken();
        if (!token) throw Error('Phiên đăng nhập không khả dụng để tải ảnh truyện. Hãy đăng nhập lại.');
        const headers = { apikey: apiKey, Authorization: 'Bearer ' + token };
        const query = new URLSearchParams({
            select: 'frame_index,image_url,content_html,keywords',
            grade: 'eq.' + Number(grade), unit_id: 'eq.' + unit.id, order: 'frame_index.asc'
        });
        const response = await fetch('https://' + project + '.supabase.co/rest/v1/thcs_story_frames?' + query, {
            headers, cache: 'no-store'
        });
        if (!response.ok) throw Error('Không tải được truyện đã cập nhật (' + response.status + ')');
        const rows = await response.json();
        if (!Array.isArray(rows)) throw Error('Dữ liệu truyện không hợp lệ');
        return mergeComicFrames(unit, rows);
    }

    // Load only image pointers for the selected grade (max 48 rows), once per visit.
    // Keep the static preview snapshot as an immediate, offline-safe fallback.

    const COMIC_PROJECT = 'ywqbaksmmtvwbojcgsdd';
    const COMIC_PUBLISHABLE_KEY = 'sb_publishable_AQZ6Jc8ZGID7kfRYPe9fLQ_Wmy7ekp_';

    function comicSessionToken() {
        // The account boundary supports either browser storage area. Read the
        // same active Supabase session so RLS-protected comic frames work for
        // both regular logins and sessions intentionally held in sessionStorage.
        const key = 'sb-' + COMIC_PROJECT + '-auth-token';
        const areas = [];
        try { if (window.localStorage) areas.push(window.localStorage); } catch (_) {}
        try { if (window.sessionStorage) areas.push(window.sessionStorage); } catch (_) {}
        for (const area of areas) {
            try {
                const saved = JSON.parse(area.getItem(key) || 'null');
                const session = saved?.access_token ? saved :
                    saved?.currentSession?.access_token ? saved.currentSession :
                    saved?.session?.access_token ? saved.session :
                    Array.isArray(saved) ? saved[0] : null;
                if (session?.access_token) return session.access_token;
            } catch (_) {}
        }
        return '';
    }

    function comicRequestHeaders() {
        const token = comicSessionToken();
        if (!token) throw Error('Bạn cần đăng nhập để lưu điểm học tập.');
        return {
            apikey: COMIC_PUBLISHABLE_KEY,
            Authorization: 'Bearer ' + token,
            'Content-Type': 'application/json'
        };
    }

    async function comicRpc(name, payload) {
        const response = await fetch('https://' + COMIC_PROJECT + '.supabase.co/rest/v1/rpc/' + encodeURIComponent(name), {
            method: 'POST',
            headers: comicRequestHeaders(),
            body: JSON.stringify(payload)
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) throw Error(data?.message || data?.details || 'Không lưu được điểm truyện tranh (' + response.status + ').');
        return Array.isArray(data) ? (data[0] || {}) : (data || {});
    }


    async function comicRpcRows(name, payload) {
        const response = await fetch('https://' + COMIC_PROJECT + '.supabase.co/rest/v1/rpc/' + encodeURIComponent(name), {
            method: 'POST',
            headers: comicRequestHeaders(),
            body: JSON.stringify(payload)
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) throw Error(data?.message || data?.details || 'Không tải được tiến độ truyện (' + response.status + ').');
        return Array.isArray(data) ? data : (data ? [data] : []);
    }

    // Coalesce rapid submissions in this tab. This is not a server rate limit.
    let pendingGrade = null;
    let nextGradeAt = 0;
    async function gradeComicFrame(payload) {
        const token = comicSessionToken();
        const key = JSON.stringify(payload);
        if (pendingGrade?.token === token && pendingGrade.key === key) return pendingGrade.result;
        if (pendingGrade || Date.now() < nextGradeAt) {
            throw Error('Vui lòng đợi một chút trước khi chấm tiếp.');
        }
        nextGradeAt = Date.now() + 1500;
        const result = requestComicGrade(payload);
        pendingGrade = { token, key, result };
        try { return await result; }
        finally { pendingGrade = null; }
    }

    async function requestComicGrade(payload) {
        const response = await fetch('https://' + COMIC_PROJECT + '.supabase.co/functions/v1/ai-proxy', {
            method: 'POST',
            headers: comicRequestHeaders(),
            body: JSON.stringify(Object.assign({task:'grade_comic_translation'}, payload))
        });
        const data = await response.json().catch(() => null);
        if (response.status === 429) {
            const seconds = Number(response.headers.get('Retry-After'));
            nextGradeAt = Date.now() + (Number.isFinite(seconds) && seconds > 0 ? seconds : 30) * 1000;
        }
        if (!response.ok || data?.error) {
            throw Error(data?.error || 'AI chưa chấm được bản dịch (' + response.status + ').');
        }
        return data;
    }

    function normalizeComicLookupWord(value) {
        return String(value || '').toLowerCase().normalize('NFKC')
            .replace(/^[^\\p{L}\\p{N}]+|[^\\p{L}\\p{N}]+$/gu, '').trim();
    }

    async function fetchComicCovers(grade) {
        const project = 'ywqbaksmmtvwbojcgsdd';
        const apiKey = 'sb_publishable_AQZ6Jc8ZGID7kfRYPe9fLQ_Wmy7ekp_';
        const token = comicSessionToken();
        if (!token) throw Error('Phiên đăng nhập không khả dụng để tải ảnh bìa truyện.');
        const params = new URLSearchParams({
            select: 'unit_id,frame_index,image_url',
            grade: 'eq.' + Number(grade),
            order: 'frame_index.asc',
            limit: '100'
        });
        const response = await fetch('https://' + project + '.supabase.co/rest/v1/thcs_story_frames?' + params, {
            headers: {apikey: apiKey, Authorization: 'Bearer ' + token}, cache: 'no-store'
        });
        if (!response.ok) throw Error('Comic covers: ' + response.status);
        const rows = await response.json();
        if (!Array.isArray(rows)) throw Error('Comic covers: invalid response');
        const covers = new Map();
        for (const item of rows) {
            const id = String(item.unit_id || '');
            const url = safeAsset(item.image_url);
            if (!/^u[0-9]{1,2}$/.test(id) || !url) continue;
            if (!covers.has(id)) covers.set(id, []);
            covers.get(id).push({url, index: Number(item.frame_index) || 999});
        }
        for (const [id, entries] of covers) {
            // Hashed upload paths supersede legacy flat paths that may be broken.
            entries.sort((a, b) =>
                Number(b.url.includes('/comics/dung-duong/')) - Number(a.url.includes('/comics/dung-duong/')) ||
                a.index - b.index
            );
            covers.set(id, Array.from(new Set(entries.map(entry => entry.url))));
        }
        return covers;
    }

    function init() {
        const tab = $('tab-giai-tri');
        const home = $('entertainment-folder-grid');
        const games = $('ldd-ent-games-panel');
        if (tab && home) addEntertainmentHero(tab, home);
        if (!tab || !home || !games || $('ldd-ent-movies-panel')) return;

        // Hide Entertainment chrome while any real game panel is visible.
        // Observe the nested game area too: some game modules create panels
        // inside the card grid, others insert them beside it.
        const GAME_PANEL_SELECTOR = '#loto-panel, #shooter-panel, #vocab-race-panel, #ldd-cloud-panel';
        function isGamePanelVisible(panel) {
            if (!panel || panel.hidden || !panel.isConnected) return false;
            const style = window.getComputedStyle(panel);
            return style.display !== 'none' && style.visibility !== 'hidden' &&
                panel.getClientRects().length > 0;
        }
        function syncGameChrome() {
            const gamesViewVisible = !games.hidden &&
                window.getComputedStyle(games).display !== 'none';
            const hasOpenGame = gamesViewVisible &&
                Array.from(games.querySelectorAll(GAME_PANEL_SELECTOR)).some(isGamePanelVisible);
            tab.classList.toggle('ldd-ent-game-open', hasOpenGame);
            games.classList.toggle('ldd-ent-game-open', hasOpenGame);
        }
        function nodeContainsGamePanel(node) {
            return !!(node && node.nodeType === 1 &&
                (node.matches(GAME_PANEL_SELECTOR) || node.querySelector(GAME_PANEL_SELECTOR)));
        }
        const gameChromeObserver = new MutationObserver(function (records) {
            const relevant = records.some(function (record) {
                if (record.type === 'attributes') {
                    return record.target === games || record.target.matches(GAME_PANEL_SELECTOR);
                }
                return Array.from(record.addedNodes).some(nodeContainsGamePanel) ||
                    Array.from(record.removedNodes).some(nodeContainsGamePanel);
            });
            if (relevant) syncGameChrome();
        });
        gameChromeObserver.observe(games, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['style', 'hidden', 'class']
        });
        syncGameChrome();

        const movies = section('ldd-ent-movies-panel', '🎬 Phim ảnh');
        const comics = section('ldd-ent-comics-panel', '📚 Truyện tranh');
        games.insertAdjacentElement('afterend', movies);
        movies.insertAdjacentElement('afterend', comics);

        let currentView = 'root';
        let comicRequest = 0;
        const coverCache = new Map();
        let activeComicSeries = null;
        let activeComicGrade = 6;
        function getComicCovers(grade) {
            if (!coverCache.has(grade)) {
                const promise = fetchComicCovers(grade).catch(error => {
                    coverCache.delete(grade);
                    console.warn('[LDD comic covers]', error);
                    return new Map();
                });
                coverCache.set(grade, promise);
            }
            return coverCache.get(grade);
        }
        document.addEventListener('ldd:story-frames-updated', function () {
            coverCache.clear();
            if (currentView === 'comics' && activeComicSeries && !readerZoom?.open) {
                showGrades(activeComicSeries, activeComicGrade);
            }
        });

        let readerZoom = null;
        function closeReaderZoom() {
            const closing = readerZoom;
            readerZoom = null;
            if (closing) { closing.close(); closing.remove(); }
        }
        let activeVideo = null;
        function releaseVideo() {
            if (!activeVideo) return;
            activeVideo.pause();
            activeVideo.removeAttribute('src');
            activeVideo.load();
            activeVideo = null;
        }
        function show(view) {
            closeReaderZoom();
            comicRequest += 1;
            releaseVideo();
            if (view !== 'movies') window.LDDFilmCloze?.close();
            currentView = view;
            // Lồng tiếng do module khác quản lý: đóng nó khi quay về 4 mục gốc,
            // nếu không bấm lại tab Giải trí sẽ thấy cả hai cùng lúc.
            if (view === 'root' && $('dub-panel')?.classList.contains('dub-panel-open')) {
                $('dub-back-btn').click();
            }
            home.style.display = view === 'root' ? '' : 'none';
            games.hidden = view !== 'games';
            movies.hidden = view !== 'movies';
            comics.hidden = view !== 'comics';
            // Leaving the games view always restores the Entertainment header.
            syncGameChrome();
            if (view === 'comics') {
                document.dispatchEvent(new Event('ldd:ent-comics-visible'));
            }
        }
        $('ldd-ent-games-entry').addEventListener('click', function () { show('games'); });
        $('ldd-ent-movies-entry').addEventListener('click', function () {
            buildMovies(movies, (video) => { activeVideo = video; });
            show('movies');
        });
        $('ldd-ent-comics-entry').addEventListener('click', function () {
            show('comics');
            showSeriesLibrary();
        });
        $('ldd-ent-games-back').addEventListener('click', function () { show('root'); });
        movies.querySelector('[data-ent-back]').addEventListener('click', function () { show('root'); });
        comics.querySelector('[data-ent-back]').addEventListener('click', function () { show('root'); });

        // Returning to the parent tab always starts at its three-section hub.
        // Game-specific Back buttons remain handled by their existing modules.
        document.addEventListener('click', function (event) {
            const target = event.target.closest('[data-main-target="tab-giai-tri"]');
            if (target) show('root');
        }, true);
        document.addEventListener('click', function (event) {
            const tab = event.target.closest('[data-main-target]');
            if (tab && tab.dataset.mainTarget !== 'tab-giai-tri') window.LDDFilmCloze?.close();
        }, true);
        const logout = $('logout-btn');
        if (logout) logout.addEventListener('click', function () { show('root'); });

        const comicBody = el('div', 'ldd-ent-comics-body');
        comics.append(comicBody);
        // The uploader opens in an accessible in-page modal, never navigating away.
        // Its independent page remains available as a fallback.
        const uploadTrigger = el('button', 'ldd-ent-comic-upload-shortcut', '📤 Tải ZIP ảnh truyện');
        uploadTrigger.type = 'button';
        // Students must not see administrative upload controls while auth is checked.
        uploadTrigger.hidden = true;
        uploadTrigger.disabled = true;
        uploadTrigger.setAttribute('aria-haspopup', 'dialog');
        uploadTrigger.setAttribute('aria-controls', 'ldd-ent-upload-dialog');
        uploadTrigger.title = 'Tải ảnh truyện lên Backblaze B2 và cập nhật từng Unit';
        comics.insertBefore(uploadTrigger, comicBody);

        const uploadDialog = el('dialog', 'ldd-ent-upload-dialog');
        uploadDialog.id = 'ldd-ent-upload-dialog';
        uploadDialog.setAttribute('aria-labelledby', 'ldd-ent-upload-title');
        const uploadHeader = el('div', 'ldd-ent-upload-header');
        const uploadHeading = el('h2', '', 'Tải ảnh truyện');
        uploadHeading.id = 'ldd-ent-upload-title';
        const uploadClose = el('button', 'ldd-ent-upload-close', '✕');
        uploadClose.type = 'button';
        uploadClose.setAttribute('aria-label', 'Đóng cửa sổ tải ảnh');
        const uploadFrame = el('iframe', 'ldd-ent-upload-frame');
        uploadFrame.title = 'Tải ZIP ảnh truyện lên Backblaze B2';
        uploadFrame.loading = 'lazy';
        uploadFrame.setAttribute('referrerpolicy', 'same-origin');
        uploadHeader.append(uploadHeading, uploadClose);
        uploadDialog.append(uploadHeader, uploadFrame);
        document.body.appendChild(uploadDialog);

        uploadTrigger.addEventListener('click', function () {
            if (!teacherCanUpload || uploadTrigger.hidden || uploadDialog.open) return;
            if (!uploadFrame.getAttribute('src')) uploadFrame.src = 'comic-upload.html?embed=1';
            uploadDialog.showModal();
        });
        uploadClose.addEventListener('click', function () { uploadDialog.close(); });
        uploadDialog.addEventListener('click', function (event) {
            if (event.target === uploadDialog) uploadDialog.close();
        });
        uploadDialog.addEventListener('close', function () {
            if (uploadTrigger.isConnected) uploadTrigger.focus({ preventScroll: true });
        });
        window.addEventListener('message', function (event) {
            if (event.origin !== location.origin || event.source !== uploadFrame.contentWindow) return;
            if (event.data?.type === 'ldd:comic-images-published') {
                document.dispatchEvent(new Event('ldd:story-frames-updated'));
            }
        });

        // Check the signed-in identity with Supabase Auth, rather than showing
        // a disabled teacher upload button to every student.
        const TEACHER_EMAIL = 'lddbaiu@gmail.com';
        const uploadAuth = window.supabase?.createClient
            ? window.supabase.createClient(
                'https://ywqbaksmmtvwbojcgsdd.supabase.co',
                'sb_publishable_AQZ6Jc8ZGID7kfRYPe9fLQ_Wmy7ekp_',
                { auth: { detectSessionInUrl: false } }
            )
            : null;
        let teacherCanUpload = false;
        let uploadAuthRequest = 0;
        function hideTeacherUpload() {
            teacherCanUpload = false;
            uploadTrigger.disabled = true;
            uploadTrigger.hidden = true;
            if (uploadDialog.open) uploadDialog.close();
            uploadFrame.removeAttribute('src');
        }
        async function refreshTeacherUpload() {
            const request = ++uploadAuthRequest;
            uploadTrigger.disabled = true;
            uploadTrigger.hidden = true;
            if (!uploadAuth) { hideTeacherUpload(); return; }
            try {
                // Verify identity remotely, but do not close an admin's open
                // upload popup during a normal tab switch or refocus.
                const { data, error } = await uploadAuth.auth.getUser();
                if (request !== uploadAuthRequest) return;
                if (!error && String(data?.user?.email || '').trim().toLowerCase() === TEACHER_EMAIL) {
                    teacherCanUpload = true;
                    uploadTrigger.disabled = false;
                    uploadTrigger.hidden = false;
                } else {
                    hideTeacherUpload();
                }
            } catch (error) {
                if (request === uploadAuthRequest) hideTeacherUpload();
                console.warn('[LDD comic upload access]', error);
            }
        }
        document.addEventListener('ldd:ent-comics-visible', function () {
            void refreshTeacherUpload();
        });
        document.addEventListener('visibilitychange', function () {
            if (!document.hidden && currentView === 'comics') void refreshTeacherUpload();
        });
        if (logout) logout.addEventListener('click', function () {
            ++uploadAuthRequest;
            hideTeacherUpload();
        }, true);
        if (uploadAuth) uploadAuth.auth.onAuthStateChange(function (event, session) {
            // Revoke immediately for logout/account switch. A routine token
            // refresh should not interrupt a teacher uploading images.
            if (event === 'SIGNED_OUT' || String(session?.user?.email || '').trim().toLowerCase() !== TEACHER_EMAIL) {
                ++uploadAuthRequest;
                hideTeacherUpload();
            }
            // Do not await Auth API calls inside Supabase's auth callback.
            if (currentView === 'comics' && !uploadDialog.open) {
                setTimeout(function () { void refreshTeacherUpload(); }, 0);
            }
        });

        const films = el('div', 'ldd-ent-film-body');
        movies.append(films);

        function buildMovies(panel, onVideo) {
            const items = Array.isArray(getCatalog().movies) ? getCatalog().movies.slice() : [];
            const body = panel.querySelector('.ldd-ent-film-body');
            // Persist the provider clock before removing its DOM.
            window.LDDFilmCloze?.close?.();
            body.replaceChildren();
            if (window.LDDFilmCloze?.mount) {
                void window.LDDFilmCloze.mount(body, items);
                return;
            }
            const playerWrap = el('div', 'ldd-ent-player');
            playerWrap.hidden = true;
            body.append(playerWrap);
            if (!items.length) {
                body.append(placeholder('Chưa có video nào', 'Thư viện sẽ hiển thị video ngắn kèm thumbnail khi có phim được thêm vào.'));
                return;
            }
            const grid = el('div', 'ldd-ent-media-grid');
            items.sort((a, b) => Number(a.order || 0) - Number(b.order || 0)).forEach(function (item) {
                if (!item || !safeAsset(item.video_url)) return;
                const card = el('button', 'ldd-ent-media-card');
                card.type = 'button';
                const cover = el('div', 'ldd-ent-media-cover ldd-ent-film-cover');
                cover.append(picture(item.thumbnail_url, 'Ảnh bìa ' + item.title, '🎬'));
                if (item.duration) cover.append(el('span', 'ldd-ent-duration', String(item.duration)));
                card.append(cover, el('strong', '', String(item.title || 'Video ngắn')));
                if (item.description) card.append(el('small', '', String(item.description)));
                card.addEventListener('click', function () {
                    const url = safeAsset(item.video_url);
                    if (!url) return;
                    playerWrap.replaceChildren();
                    const video = el('video');
                    video.controls = true;
                    video.playsInline = true;
                    video.preload = 'metadata';
                    video.setAttribute('controlsList', 'nodownload');
                    const poster = safeAsset(item.thumbnail_url);
                    if (poster) video.poster = poster;
                    video.src = url;
                    const name = el('h4', '', String(item.title || 'Video'));
                    playerWrap.append(name, video);
                    playerWrap.hidden = false;
                    onVideo(video);
                    playerWrap.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                });
                grid.append(card);
            });
            if (!grid.children.length) body.append(placeholder('Chưa có video hợp lệ', 'Hãy thêm đường dẫn HTTPS đến các video ngắn.'));
            else body.append(grid);
        }

        function showSeriesLibrary() {
            closeReaderZoom();
            comics.classList.remove('is-reading');
            comicRequest += 1;
            comicBody.replaceChildren();
            const list = Array.isArray(getCatalog().comics) ? getCatalog().comics : [];
            const grid = el('div', 'ldd-ent-media-grid');
            list.forEach(function (series) {
                const card = el('button', 'ldd-ent-media-card ldd-ent-comic-cover-card');
                card.type = 'button';
                card.dataset.seriesId = String(series.id || '');
                const cover = el('div', 'ldd-ent-media-cover ldd-ent-comic-cover');
                cover.append(picture(series.thumbnail_url, 'Bìa truyện ' + series.title, series.type === 'wimpy' ? '📓' : 'Truyện học đường'));
                cover.append(el('span', 'ldd-ent-cover-mark', 'COMIC'));
                card.append(cover, el('strong', '', String(series.title || 'Truyện tranh')));
                const detail = series.type === 'wimpy' ? 'Tập 1 · Theo tháng và thứ' : 'Lớp 6–12 · ' + GRADE_LIST.reduce((n, g) =>
                    n + gradeUnits(g).filter(u => Array.isArray(u.storyFrames) && u.storyFrames.length).length, 0) + ' chương';
                card.append(el('small', '', detail));
                card.addEventListener('click', function () {
                    if (series.type === 'wimpy') showWimpyMonths(series);
                    else showGrades(series);
                });
                grid.append(card);
            });
            if (grid.children.length) comicBody.append(grid);
            else comicBody.append(placeholder('Chưa có truyện', 'Bộ truyện sẽ xuất hiện ở đây khi có dữ liệu.'));
            const libraryRequest = comicRequest;
            withGradeData(() => comicRequest === libraryRequest && comicBody.isConnected, showSeriesLibrary);
        }

        const WIMPY_ROOT = 'https://cdn.lddenglish.page/comics/wimpy-kid-book-1/';
        const wimpyPageUrl = name => WIMPY_ROOT + encodeURIComponent(name);
        let wimpyWordPositionsPromise = null;
        function wimpyWordPositions() {
            if (!wimpyWordPositionsPromise) {
                wimpyWordPositionsPromise = fetch('ldd-wimpy-word-positions.json?v=20261027-wimpy1')
                    .then(response => { if (!response.ok) throw new Error('Word data unavailable'); return response.json(); })
                    .catch(error => { wimpyWordPositionsPromise = null; console.warn('[Wimpy words]', error); return {}; });
            }
            return wimpyWordPositionsPromise;
        }
        let wimpyTranslationsPromise = null;
        function wimpyTranslations() {
            if (!wimpyTranslationsPromise) {
                wimpyTranslationsPromise = fetch('ldd-wimpy-translations.json?v=20261027-translation1')
                    .then(response => { if (!response.ok) throw new Error('Không tải được bản dịch'); return response.json(); })
                    .catch(error => { wimpyTranslationsPromise = null; throw error; });
            }
            return wimpyTranslationsPromise;
        }
        function wimpyHeader(series, backLabel, onBack) {
            const header = el('div', 'ldd-ent-series-header');
            const back = el('button', 'ldd-ent-inline-back', backLabel);
            back.type = 'button'; back.addEventListener('click', onBack);
            header.append(back, el('h4', '', series.title));
            comicBody.append(header);
        }

        function makeWimpyQuizBatchTools(months) {
            const panel = el('section', 'ldd-wimpy-admin-tools');
            panel.hidden = true;
            const heading = el('strong', '', 'Công cụ giáo viên · Dữ liệu truyện');
            const status = el('p', 'ldd-wimpy-admin-status', 'Đang xác minh tài khoản giáo viên…');
            const detail = el('small', 'ldd-wimpy-admin-detail', 'Dữ liệu được lưu từng trang; có thể tiếp tục sau khi tải lại.');
            const actions = el('div', 'ldd-wimpy-admin-actions');
            const start = el('button', 'ldd-wimpy-admin-start', 'Tạo dữ liệu còn thiếu');
            start.type = 'button';
            start.hidden = true;
            const pause = el('button', 'ldd-wimpy-admin-pause', 'Tạm dừng');
            pause.type = 'button';
            pause.hidden = true;
            actions.append(start, pause);
            panel.append(heading, status, detail, actions);

            const pageNames = Array.from(new Set(
                (Array.isArray(months) ? months : []).flatMap(month =>
                    (Array.isArray(month.entries) ? month.entries : []).flatMap(entry =>
                        Array.isArray(entry.pages) ? entry.pages : []
                    )
                )
            ));
            const teacherEmail = 'lddbaiu@gmail.com';
            const teacherUserId = 'b30200bf-9cb9-4d95-93c7-d710545946cd';
            const authClient = window.supabase?.createClient
                ? window.supabase.createClient(
                    'https://' + COMIC_PROJECT + '.supabase.co',
                    COMIC_PUBLISHABLE_KEY,
                    { auth: { detectSessionInUrl: false } }
                )
                : null;
            let paused = false;
            let running = false;

            async function requestBatch(task, extra) {
                const response = await fetch('https://' + COMIC_PROJECT + '.supabase.co/functions/v1/ai-proxy', {
                    method: 'POST',
                    headers: comicRequestHeaders(),
                    body: JSON.stringify(Object.assign({ task: task, page_names: pageNames }, extra || {}))
                });
                const data = await response.json().catch(() => null);
                if (!response.ok || data?.error) {
                    throw Error(data?.error || 'Không xử lý được dữ liệu (' + response.status + ').');
                }
                return data;
            }

            async function refreshStatus() {
                const data = await requestBatch('get_wimpy_quiz_batch_status');
                const result = data?.result || {};
                const completed = Number(result.completed_count || 0);
                const total = Number(result.total_pages || pageNames.length);
                const missing = Number(result.missing_count || 0);
                status.textContent = 'Đã có ' + completed + '/' + total +
                    ' trang có dữ liệu · ' + missing + ' trang còn thiếu · ' +
                    Number(result.total_items || 0) + ' câu hỏi';
                return result;
            }

            pause.addEventListener('click', function () {
                if (!running) return;
                paused = true;
                pause.disabled = true;
                pause.textContent = 'Đang dừng sau trang hiện tại…';
            });

            start.addEventListener('click', async function () {
                if (running) return;
                running = true;
                paused = false;
                start.disabled = true;
                pause.hidden = false;
                pause.disabled = false;
                pause.textContent = 'Tạm dừng';
                const failures = [];
                let unavailable = [];
                try {
                    const initial = await refreshStatus();
                    const missing = Array.isArray(initial.missing_page_names) ? initial.missing_page_names : [];
                    for (let index = 0; index < missing.length; index++) {
                        if (paused) break;
                        const pageName = missing[index];
                        status.textContent = 'Đang tạo ' + (index + 1) + '/' + missing.length + ' · ' + pageName;
                        let handled = false;
                        for (let attempt = 0; attempt < 2 && !handled; attempt++) {
                            try {
                                const response = await requestBatch('generate_wimpy_translation_quiz_batch', {
                                    page_names: [pageName]
                                });
                                const row = response?.result?.processed?.[0];
                                if (row?.success) {
                                    handled = true;
                                } else if (row?.unavailable) {
                                    unavailable.push(pageName);
                                    handled = true;
                                } else {
                                    throw Error('AI chưa tạo được dữ liệu hợp lệ cho trang này.');
                                }
                            } catch (error) {
                                if (attempt === 1) failures.push(pageName + ': ' + (error?.message || 'Lỗi không xác định'));
                                else await new Promise(resolve => setTimeout(resolve, 1200));
                            }
                        }
                        if ((index + 1) % 5 === 0 || index === missing.length - 1) {
                            try { await refreshStatus(); } catch (_) {}
                        }
                        if (!paused) await new Promise(resolve => setTimeout(resolve, 300));
                    }
                    const finalStatus = await refreshStatus();
                    if (paused) {
                        detail.textContent = 'Đã tạm dừng. Bấm “Tạo dữ liệu còn thiếu” để tiếp tục; các trang đã lưu sẽ được giữ nguyên.';
                    } else {
                        detail.textContent = 'Hoàn tất lượt chạy. ' +
                            Number(finalStatus.completed_count || 0) + '/' + pageNames.length +
                            ' trang đã có dữ liệu. ' +
                            (unavailable.length ? unavailable.length + ' trang thiếu dữ liệu chữ gốc/OCR: ' + unavailable.join(', ') + '. ' : '') +
                            (failures.length ? failures.length + ' trang lỗi: ' + failures.join(' | ') : 'Không còn lỗi AI trong lượt chạy.');
                    }
                } catch (error) {
                    detail.textContent = error?.message || 'Không thể chạy công cụ tạo dữ liệu.';
                } finally {
                    running = false;
                    pause.hidden = true;
                    start.disabled = false;
                    start.textContent = 'Tiếp tục tạo dữ liệu còn thiếu';
                }
            });

            (async function verifyTeacher() {
                if (!authClient) return;
                try {
                    const { data, error } = await authClient.auth.getUser();
                    const user = data?.user;
                    if (error || !user ||
                        String(user.email || '').trim().toLowerCase() !== teacherEmail ||
                        String(user.id || '') !== teacherUserId) return;
                    panel.hidden = false;
                    start.hidden = false;
                    try { await refreshStatus(); }
                    catch (error) { status.textContent = error?.message || 'Không đọc được trạng thái dữ liệu.'; }
                } catch (error) {
                    console.warn('[Wimpy batch access]', error);
                }
            })();

            return panel;
        }

        function showWimpyMonths(series) {
            // Warm static book data while the learner chooses a month and page.
            void wimpyTranslations().catch(() => {});
            void wimpyWordPositions().catch(() => {});
            closeReaderZoom(); activeComicSeries = null; comicRequest += 1;
            comics.classList.remove('is-reading'); comicBody.replaceChildren();
            wimpyHeader(series, '← Danh sách bộ truyện', showSeriesLibrary);
            const months = Array.isArray(window.LDDWimpyBook) ? window.LDDWimpyBook : [];
            const batchTools = makeWimpyQuizBatchTools(months);
            const tabs = el('div', 'ldd-ent-grade-tabs');
            tabs.setAttribute('role', 'group');
            tabs.setAttribute('aria-label', 'Chọn tháng');
            const grid = el('div', 'ldd-wimpy-grid');
            const buttons = [];
            function selectMonth(month) {
                buttons.forEach(({button, item}) => {
                    const selected = item === month;
                    button.classList.toggle('is-active', selected);
                    button.setAttribute('aria-pressed', String(selected));
                });
                grid.replaceChildren();
                const counts = {};
                month.entries.forEach((entry, index) => {
                    counts[entry.day] = (counts[entry.day] || 0) + 1;
                    const card = el('button', 'ldd-wimpy-card'); card.type = 'button';
                    const preview = el('div', 'ldd-wimpy-card-art');
                    preview.append(picture(wimpyPageUrl(entry.pages[0]), 'Trang đầu ' + entry.dayVi, '📖'));
                    card.append(preview, el('strong', '', entry.dayVi + ' · ' + counts[entry.day]),
                        el('small', '', entry.day + ' · ' + entry.pages.length + ' trang'));
                    card.addEventListener('click', () => showWimpyReader(series, month, entry, index));
                    grid.append(card);
                });
            }
            months.forEach(month => {
                const button = el('button', 'ldd-ent-grade-btn', month.label);
                button.type = 'button';
                button.addEventListener('click', () => selectMonth(month));
                buttons.push({button, item: month});
                tabs.append(button);
            });
            comicBody.append(batchTools, tabs, grid);
            if (months.length) selectMonth(months[0]);
            else grid.append(placeholder('Chưa có truyện', 'Nội dung đang được cập nhật.'));
        }
        
        
        function showWimpyReader(series, month, entry, entryIndex) {
            closeReaderZoom();
            const opener = document.activeElement;
            const dialog = el('dialog', 'ldd-comic-overlay ldd-wimpy-reader');
            dialog.setAttribute('aria-label', series.title + ' – ' + month.label + ' – ' + entry.dayVi);

            const header = el('div', 'ldd-wimpy-reader-header');
            const label = el('strong', '', month.label + ' · ' + entry.dayVi);
            const close = el('button', 'ldd-wimpy-close', '×');
            close.type = 'button';
            close.setAttribute('aria-label', 'Đóng truyện');
            header.append(label, close);

            const readerGrid = el('div', 'ldd-wimpy-reader-grid');
            const originalPane = el('section', 'ldd-wimpy-original-pane');
            const originalHeading = el('h4', 'ldd-wimpy-pane-heading', '📖 Truyện gốc');
            const imageViewport = el('div', 'ldd-wimpy-viewport');
            imageViewport.tabIndex = 0;
            const image = el('img', 'ldd-wimpy-page');
            image.alt = 'Trang truyện gốc';
            image.draggable = false;
            const failure = el('p', 'ldd-wimpy-error', 'Không tải được trang truyện. Vui lòng thử lại.');
            failure.hidden = true;
            const pageWrap = el('div', 'ldd-wimpy-page-wrap');
            const wordsLayer = el('div', 'ldd-wimpy-words');
            pageWrap.append(image, wordsLayer);
            imageViewport.append(pageWrap, failure);
            originalPane.append(originalHeading, imageViewport);

            const translation = el('section', 'ldd-wimpy-translation');
            const paneSplitter = el('div', 'ldd-wimpy-pane-splitter');
            paneSplitter.setAttribute('role', 'separator');
            paneSplitter.setAttribute('aria-label', 'Điều chỉnh chiều cao giữa truyện gốc và bản dịch');
            paneSplitter.setAttribute('aria-orientation', 'horizontal');
            paneSplitter.setAttribute('aria-valuemin', '140');
            paneSplitter.setAttribute('aria-valuenow', '140');
            paneSplitter.setAttribute('aria-valuetext', 'Có thể kéo lên hoặc xuống để thay đổi chiều cao hai phần');
            paneSplitter.tabIndex = 0;
            const splitterGrip = el('span', 'ldd-wimpy-pane-splitter-grip');
            splitterGrip.setAttribute('aria-hidden', 'true');
            paneSplitter.append(splitterGrip);
            const translationHeading = el('h4', 'ldd-wimpy-pane-heading', '🇻🇳 Bản dịch tiếng Việt');
            const translationText = el('div', 'ldd-wimpy-translation-text');
            translation.setAttribute('aria-live', 'polite');
            translation.append(translationHeading, translationText);
            readerGrid.append(originalPane, paneSplitter, translation);

            const controls = el('div', 'ldd-wimpy-controls');
            const prev = el('button', '', '← Trước');
            prev.type = 'button';
            const count = el('span', 'ldd-wimpy-page-count');
            count.setAttribute('aria-live', 'polite');
            const next = el('button', '', 'Tiếp →');
            next.type = 'button';
            controls.append(prev, count, next);
            dialog.append(header, readerGrid, controls);
            comics.append(dialog);
            readerZoom = dialog;

            // Mobile-only draggable divider: resize the original page and
            // translation panes while keeping both readable.
            const mobileReaderQuery = window.matchMedia?.('(max-width:700px)');
            let splitterPointerId = null;
            function splitterBounds() {
                const height = readerGrid.clientHeight;
                const handleHeight = paneSplitter.offsetHeight || 26;
                const minOriginal = 140;
                const minTranslation = 140;
                return {
                    min: minOriginal,
                    max: Math.max(minOriginal, height - handleHeight - minTranslation)
                };
            }
            function setOriginalPaneHeight(requestedHeight) {
                const bounds = splitterBounds();
                const height = Math.round(Math.max(bounds.min, Math.min(bounds.max, requestedHeight)));
                readerGrid.style.setProperty('--ldd-wimpy-original-height', height + 'px');
                paneSplitter.setAttribute('aria-valuemax', String(bounds.max));
                paneSplitter.setAttribute('aria-valuenow', String(height));
                paneSplitter.setAttribute('aria-valuetext', 'Khung truyện gốc cao ' + height + ' px; phần còn lại dành cho bản dịch');
            }
            function currentOriginalPaneHeight() {
                const gridRect = readerGrid.getBoundingClientRect();
                const handleRect = paneSplitter.getBoundingClientRect();
                return handleRect.top - gridRect.top;
            }
            paneSplitter.addEventListener('pointerdown', event => {
                if (!mobileReaderQuery?.matches || !event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
                event.preventDefault();
                splitterPointerId = event.pointerId;
                paneSplitter.setPointerCapture?.(event.pointerId);
                setOriginalPaneHeight(event.clientY - readerGrid.getBoundingClientRect().top);
            });
            paneSplitter.addEventListener('pointermove', event => {
                if (splitterPointerId !== event.pointerId) return;
                event.preventDefault();
                setOriginalPaneHeight(event.clientY - readerGrid.getBoundingClientRect().top);
            });
            function stopSplitterDrag(event) {
                if (splitterPointerId !== event.pointerId) return;
                splitterPointerId = null;
                if (paneSplitter.hasPointerCapture?.(event.pointerId)) paneSplitter.releasePointerCapture(event.pointerId);
            }
            paneSplitter.addEventListener('pointerup', stopSplitterDrag);
            paneSplitter.addEventListener('pointercancel', stopSplitterDrag);
            paneSplitter.addEventListener('lostpointercapture', () => { splitterPointerId = null; });
            paneSplitter.addEventListener('keydown', event => {
                if (!mobileReaderQuery?.matches) return;
                const bounds = splitterBounds();
                const current = currentOriginalPaneHeight();
                let next = current;
                if (event.key === 'ArrowUp') next -= 24;
                else if (event.key === 'ArrowDown') next += 24;
                else if (event.key === 'Home') next = bounds.min;
                else if (event.key === 'End') next = bounds.max;
                else return;
                event.preventDefault();
                setOriginalPaneHeight(next);
            });

            let page = 0;
            let positions = {};
            let translations = null;
            let translationRequest = 0;
            let activeQuiz = [];
            let activeProgress = new Map();
            const quizCache = new Map();
            const progressCache = new Map();

            let lookupHome = null;
            function restoreLookup() {
                if (!lookupHome) return;
                const {popup, parent, next} = lookupHome;
                popup.style.display = 'none';
                if (next && next.parentNode === parent) parent.insertBefore(popup, next);
                else parent.append(popup);
                lookupHome = null;
            }

            wordsLayer.addEventListener('click', event => {
                const word = event.target.closest('.tappable-word');
                if (!word) return;
                if (window.LDDTextActions?.presentWordElement?.(word)) {
                    event.preventDefault();
                    event.stopPropagation();
                    return;
                }
                if (!window.vocabTap?.handleTap) return;
                event.preventDefault();
                event.stopPropagation();
                const popup = document.getElementById('word-lookup-popup');
                if (popup && popup.parentNode !== dialog) {
                    lookupHome = {popup, parent:popup.parentNode, next:popup.nextSibling};
                    dialog.append(popup);
                }
                window.vocabTap.handleTap(word);
            });

            dialog.addEventListener('cancel', event => {
                if (lookupHome?.popup && lookupHome.popup.style.display !== 'none') {
                    event.preventDefault();
                    lookupHome.popup.querySelector('#word-lookup-close')?.click();
                }
            });

            async function loadCachedQuiz(pageName) {
                if (quizCache.has(pageName)) return quizCache.get(pageName);
                const response = await fetch('https://' + COMIC_PROJECT + '.supabase.co/functions/v1/ai-proxy', {
                    method: 'POST',
                    headers: comicRequestHeaders(),
                    body: JSON.stringify({task:'get_cached_wimpy_translation_quiz', page_name:pageName})
                });
                const data = await response.json().catch(() => null);
                if (!response.ok || data?.error || !Array.isArray(data?.result?.items)) {
                    throw Error(data?.error || 'Không tải được dữ liệu bài luyện đã lưu.');
                }
                const items = data.result.items;
                quizCache.set(pageName, items);
                return items;
            }

            async function loadProgress(pageName) {
                if (progressCache.has(pageName)) return progressCache.get(pageName);
                const rows = await comicRpcRows('get_wimpy_translation_progress', {p_page_name:pageName});
                const map = new Map(rows.map(row => [Number(row.blank_index), row]));
                progressCache.set(pageName, map);
                return map;
            }

            function applySavedAnswer(trigger, item, row) {
                const correct = row?.is_correct === true;
                trigger.disabled = true;
                trigger.classList.remove('is-open');
                trigger.classList.add(correct ? 'is-correct' : 'is-wrong');
                trigger.textContent = (correct ? '✓ ' : '✕ Đáp án: ') +
                    String(row?.correct_answer || item.vietnamese_phrase || '');
                const detail = el('small', 'ldd-wimpy-answer-detail',
                    (correct ? 'Đã cộng ' + Number(row?.points_awarded || 0) + ' điểm' :
                        'Bạn chọn: ' + String(row?.selected_option || '')));
                trigger.parentElement.append(detail);
            }

            async function chooseWimpyOption(trigger, menu, item, blankIndex, selectedOption, pageName) {
                menu.hidden = true;
                trigger.disabled = true;
                trigger.textContent = 'Đang kiểm tra…';
                try {
                    const result = await comicRpc('submit_wimpy_translation_answer', {
                        p_page_name: pageName,
                        p_blank_index: blankIndex,
                        p_selected_option: selectedOption
                    });
                    const row = {
                        is_correct: result.is_correct === true,
                        correct_answer: result.correct_answer || item.vietnamese_phrase,
                        points_awarded: Number(result.points_awarded || 0),
                        selected_option: selectedOption
                    };
                    activeProgress.set(blankIndex, row);
                    applySavedAnswer(trigger, item, row);
                    if (result.awarded_now === true) {
                        document.dispatchEvent(new CustomEvent('ldd:today-refresh'));
                    }
                } catch (error) {
                    trigger.disabled = false;
                    trigger.textContent = 'Thử chọn lại ▾';
                    trigger.classList.add('is-error');
                    menu.hidden = false;
                    let note = trigger.parentElement.querySelector('.ldd-wimpy-answer-error');
                    if (!note) {
                        note = el('small', 'ldd-wimpy-answer-error');
                        trigger.parentElement.append(note);
                    }
                    note.textContent = error?.message || 'Chưa lưu được kết quả. Hãy thử lại.';
                }
            }

            function makeBlank(item, blankIndex, pageName) {
                const wrap = el('span', 'ldd-wimpy-cloze');
                const trigger = el('button', 'ldd-wimpy-cloze-trigger', 'Chọn nghĩa ▾');
                trigger.type = 'button';
                trigger.setAttribute('aria-haspopup', 'listbox');
                trigger.setAttribute('aria-expanded', 'false');
                const menu = el('span', 'ldd-wimpy-cloze-menu');
                menu.hidden = true;
                menu.setAttribute('role', 'listbox');
                menu.setAttribute('aria-label', 'Chọn nghĩa tiếng Việt');
                trigger.addEventListener('click', () => {
                    if (trigger.disabled) return;
                    const willOpen = menu.hidden;
                    translationText.querySelectorAll('.ldd-wimpy-cloze-menu').forEach(other => { other.hidden = true; });
                    translationText.querySelectorAll('.ldd-wimpy-cloze-trigger').forEach(other => {
                        other.setAttribute('aria-expanded', 'false');
                        other.classList.remove('is-open');
                    });
                    menu.hidden = !willOpen;
                    trigger.setAttribute('aria-expanded', String(willOpen));
                    trigger.classList.toggle('is-open', willOpen);
                });
                (item.options || []).forEach(option => {
                    const choice = el('button', 'ldd-wimpy-cloze-option', String(option));
                    choice.type = 'button';
                    choice.setAttribute('role', 'option');
                    choice.addEventListener('click', () => {
                        void chooseWimpyOption(trigger, menu, item, blankIndex, String(option), pageName);
                    });
                    menu.append(choice);
                });
                wrap.append(trigger, menu);
                const saved = activeProgress.get(blankIndex);
                if (saved) applySavedAnswer(trigger, item, saved);
                return wrap;
            }

            function renderTranslation(text, items, pageName) {
                translationText.replaceChildren();
                const ranges = (items || []).map((item, index) => ({
                    item,
                    blankIndex:index + 1,
                    start:text.indexOf(item.vietnamese_phrase),
                    end:text.indexOf(item.vietnamese_phrase) + item.vietnamese_phrase.length
                })).filter(row => row.start >= 0)
                  .sort((a,b) => a.start - b.start);
                let cursor = 0;
                ranges.forEach(range => {
                    translationText.append(document.createTextNode(text.slice(cursor, range.start)));
                    translationText.append(makeBlank(range.item, range.blankIndex, pageName));
                    cursor = range.end;
                });
                translationText.append(document.createTextNode(text.slice(cursor)));

                // Remove the redundant score strip if an older cached fragment injects it.
                translationText.querySelectorAll('.ldd-wimpy-score-line').forEach(node => node.remove());

                // Keep empty exercise slots visible on every translation paragraph
                // that has no saved phrase highlight. These are visual placeholders only:
                // no fabricated choices, answer keys, or AI generation on page open.
                if (!ranges.length) {
                    translationText.replaceChildren();
                    const paragraphs = String(text || 'Trang này chưa có bản dịch.').split(/\n+/);
                    paragraphs.forEach((paragraph, index) => {
                        if (index) translationText.append(document.createElement('br'));
                        if (paragraph) translationText.append(document.createTextNode(paragraph));
                        if (paragraph.trim()) {
                            const emptySlot = el('span', 'ldd-wimpy-cloze ldd-wimpy-cloze-empty');
                            const emptyTrigger = el('button', 'ldd-wimpy-cloze-trigger ldd-wimpy-cloze-trigger-empty', '');
                            emptyTrigger.type = 'button';
                            emptyTrigger.disabled = true;
                            emptyTrigger.setAttribute('aria-label', 'Ô chọn nghĩa đang để trống');
                            emptyTrigger.title = 'Đoạn này chưa có từ hoặc cụm từ được đánh dấu';
                            emptySlot.append(emptyTrigger);
                            translationText.append(document.createTextNode(' '), emptySlot);
                        }
                    });
                }
            }

            function normalizedWimpyWord(value) {
                return String(value || '').toLowerCase().normalize('NFKD')
                    .replace(/[^a-z0-9']/g, '');
            }

            function highlightedWordIndexes(list, items) {
                const indexes = new Set();
                (items || []).forEach(item => {
                    const wanted = String(item.source_phrase || '').split(/\\s+/)
                        .map(normalizedWimpyWord).filter(Boolean);
                    if (!wanted.length) return;
                    for (let i = 0; i <= list.length - wanted.length; i++) {
                        let match = true;
                        for (let j = 0; j < wanted.length; j++) {
                            if (normalizedWimpyWord(list[i + j]?.[0]) !== wanted[j]) {
                                match = false;
                                break;
                            }
                        }
                        if (match) {
                            for (let j = 0; j < wanted.length; j++) indexes.add(i + j);
                            break;
                        }
                    }
                });
                return indexes;
            }

            function renderWords() {
                wordsLayer.replaceChildren();
                const pageName = entry.pages[page];
                const list = positions[pageName] || [];
                const highlights = highlightedWordIndexes(list, activeQuiz);
                wordsLayer.dataset.vocabContext = list.map(item => item[0]).join(' ');
                wordsLayer.dataset.vocabSource = series.title + ' – ' + month.label + ' – ' + entry.dayVi;
                list.forEach(([word, x, y, w, h], index) => {
                    const hit = el('span', 'ldd-wimpy-word-hit' +
                        (highlights.has(index) ? ' is-quiz-highlight' : ''));
                    hit.style.left = x + '%';
                    hit.style.top = y + '%';
                    hit.style.width = w + '%';
                    hit.style.height = h + '%';
                    hit.append(comicText(word));
                    wordsLayer.append(hit);
                });
            }

            async function renderTranslationForPage(request, pageName) {
                activeQuiz = [];
                activeProgress = new Map();
                renderWords();
                let translatedText = '';
                try {
                    // Show the saved Vietnamese translation as soon as its static file is ready.
                    const allTranslations = translations || await wimpyTranslations();
                    if (request !== translationRequest || !dialog.open || entry.pages[page] !== pageName) return;
                    translations = allTranslations;
                    translatedText = String(translations[pageName] || '');
                    if (!translatedText) throw Error('Trang này chưa có bản dịch tiếng Việt.');
                    renderTranslation(translatedText, [], pageName);
                } catch (error) {
                    if (request !== translationRequest || !dialog.open || entry.pages[page] !== pageName) return;
                    translationText.textContent = error?.message || 'Không tải được bản dịch.';
                    return;
                }

                // Quiz and progress are fetched in the background. This path reads saved
                // quiz data only; opening a page must never ask an AI provider to create it.
                try {
                    const [items, savedProgress] = await Promise.all([
                        loadCachedQuiz(pageName),
                        loadProgress(pageName)
                    ]);
                    if (request !== translationRequest || !dialog.open || entry.pages[page] !== pageName) return;
                    activeQuiz = items;
                    activeProgress = savedProgress;
                    renderTranslation(translatedText, items, pageName);
                    renderWords();
                } catch (error) {
                    // Keep the already-rendered translation visible if saved exercise data
                    // or student progress is temporarily unavailable.
                    console.warn('[Wimpy cached exercise]', error);
                }
            }

            function renderPage() {
                const pageName = entry.pages[page];
                activeQuiz = [];
                imageViewport.hidden = false;
                failure.hidden = true;
                image.hidden = false;
                image.alt = series.title + ', ' + month.label + ', ' + entry.dayVi + ', trang ' + (page + 1);
                image.src = wimpyPageUrl(pageName);
                count.textContent = (page + 1) + ' / ' + entry.pages.length;
                prev.disabled = page === 0;
                next.disabled = page === entry.pages.length - 1;
                imageViewport.scrollTop = 0;
                translation.scrollTop = 0;
                renderWords();
                const request = ++translationRequest;
                void renderTranslationForPage(request, pageName);
            }

            image.addEventListener('error', () => {
                image.hidden = true;
                failure.hidden = false;
            });
            prev.addEventListener('click', () => {
                if (page > 0) { page--; renderPage(); }
            });
            next.addEventListener('click', () => {
                if (page + 1 < entry.pages.length) { page++; renderPage(); }
            });
            close.addEventListener('click', () => dialog.close());
            dialog.addEventListener('keydown', event => {
                if (lookupHome?.popup && lookupHome.popup.style.display !== 'none') return;
                if (event.key === 'ArrowRight') { event.preventDefault(); next.click(); }
                else if (event.key === 'ArrowLeft') { event.preventDefault(); prev.click(); }
                else if (event.key === 'Escape') {
                    translationText.querySelectorAll('.ldd-wimpy-cloze-menu').forEach(menu => { menu.hidden = true; });
                }
            });

            let start = null;
            imageViewport.addEventListener('touchstart', event => {
                if (imageViewport.hidden || event.touches.length !== 1) return;
                start = {x:event.touches[0].clientX,y:event.touches[0].clientY};
            }, {passive:true});
            imageViewport.addEventListener('touchend', event => {
                if (!start || !event.changedTouches.length) return;
                const dx = event.changedTouches[0].clientX - start.x;
                const dy = event.changedTouches[0].clientY - start.y;
                start = null;
                if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) (dx < 0 ? next : prev).click();
            }, {passive:true});

            dialog.addEventListener('close', () => {
                restoreLookup();
                if (readerZoom === dialog) readerZoom = null;
                dialog.remove();
                if (opener?.isConnected) opener.focus({preventScroll:true});
            });

            renderPage();
            dialog.showModal();
            setOriginalPaneHeight(readerGrid.clientHeight * 0.42);
            imageViewport.focus({preventScroll:true});
            wimpyWordPositions().then(data => {
                if (dialog.open) {
                    positions = data;
                    renderWords();
                }
            });
        }

function showGrades(series, selectedGrade) {
            closeReaderZoom();
            comics.classList.remove('is-reading');
            comicRequest += 1;
            comicBody.replaceChildren();
            const subhead = el('div', 'ldd-ent-series-header');
            const back = el('button', 'ldd-ent-inline-back', '← Danh sách bộ truyện');
            back.type = 'button';
            back.addEventListener('click', showSeriesLibrary);
            subhead.append(back, el('h4', '', String(series.title || 'Truyện tranh')));
            comicBody.append(subhead);
            const grades = el('div', 'ldd-ent-grade-tabs');
            grades.setAttribute('role', 'group');
            grades.setAttribute('aria-label', 'Chọn khối lớp');
            const chapters = el('div', 'ldd-ent-chapters-grid');
            const info = el('p', 'ldd-ent-library-note', 'Các chương lấy từ nội dung Unit đã có. Khi mở chương, ảnh và nội dung do giáo viên cập nhật vẫn được ưu tiên.');
            comicBody.append(grades, info, chapters);
            const list = Array.isArray(series.grades) ? series.grades : GRADE_LIST;
            function showGrade(grade) {
                grades.querySelectorAll('button').forEach(btn => {
                    const on = Number(btn.dataset.grade) === grade;
                    btn.classList.toggle('is-active', on);
                    btn.setAttribute('aria-pressed', String(on));
                });
                chapters.replaceChildren();
                activeComicSeries = series;
                activeComicGrade = grade;
                // Keep all curriculum Units visible even before pictures have been uploaded.
                const units = gradeUnits(grade);
                const posters = new Map();
                units.forEach(function (unit) {
                    const chapter = el('button', 'ldd-ent-chapter-card');
                    chapter.type = 'button';
                    const poster = el('div', 'ldd-ent-chapter-poster');
                    const localArt = (unit.storyFrames || []).map(f => f.image_url).filter(Boolean);
                    const curatedPreview = getCatalog().chapter_thumbnails?.[grade + '/' + unit.id];
                    const badge = el('span', 'ldd-ent-chapter-counter', 'UNIT ' + unit.number);
                    const fallback = 'Dung & Dương';
                    const renderPoster = urls => {
                        poster.replaceChildren(picture(urls, 'Ảnh minh họa lớp ' + grade + ', Unit ' + unit.number, fallback), badge);
                    };
                    renderPoster([curatedPreview, ...localArt]);
                    posters.set(unit.id, {renderPoster, curatedPreview, localArt});
                    chapter.append(poster);
                    const meta = el('div', 'ldd-ent-chapter-copy');
                    meta.append(el('strong', '', unit.titleVi || unit.title || 'Unit ' + unit.number),
                        el('small', '', unit.storyFrames.length + ' khung truyện · Lớp ' + grade));
                    chapter.append(meta);
                    chapter.addEventListener('click', function () {
                        showChapter(series, grade, unit);
                    });
                    chapters.append(chapter);
                });
                if (!units.length) chapters.append(placeholder('Chưa có chương', 'Khối lớp này chưa có dữ liệu truyện.'));
                // After loading newer teacher uploads, refresh thumbnails in place.
                // A stale response from another grade cannot replace the current grade.
                getComicCovers(grade).then(function (covers) {
                    if (activeComicGrade !== grade || !chapters.isConnected) return;
                    for (const [id, entry] of posters) {
                        const uploaded = covers.get(id) || [];
                        if (uploaded.length) entry.renderPoster([...uploaded, entry.curatedPreview, ...entry.localArt]);
                    }
                });
            }
            list.forEach(function (grade) {
                if (!GRADE_LIST.includes(Number(grade))) return;
                const btn = el('button', 'ldd-ent-grade-btn', 'Lớp ' + grade);
                btn.type = 'button';
                btn.dataset.grade = String(grade);
                btn.addEventListener('click', function () { showGrade(Number(grade)); });
                grades.append(btn);
            });
            showGrade(Number(selectedGrade || list[0] || 6));
            const gradesRequest = comicRequest;
            withGradeData(() => comicRequest === gradesRequest && chapters.isConnected &&
                !chapters.querySelector('.ldd-ent-chapter-card') && gradeUnits(activeComicGrade).length,
                () => showGrade(activeComicGrade));
        }




        async function showChapter(series, grade, unit) {
            closeReaderZoom();
            const request = ++comicRequest;
            const opener = document.activeElement;
            const dialog = el('dialog', 'ldd-comic-overlay');
            dialog.setAttribute('aria-label', 'Truyện lớp ' + grade + ', Unit ' + unit.number);
            let lookupHome = null;
            let frameObserver = null;
            const frameVisibleSince = new Map();
            const lookedUpWordsByFrame = new Map();
            const recordedLookups = new Set();
            const wordRewardNotes = new Map();
            const claimedWordRewardFrames = new Set();

            function noteBoldWordLookup(word, slide) {
                const frameIndex = Number(slide?.dataset?.frameIndex);
                const normalized = normalizeComicLookupWord(word);
                if (!Number.isInteger(frameIndex) || frameIndex < 1 || !normalized) return;
                const words = lookedUpWordsByFrame.get(frameIndex) || new Set();
                words.add(normalized);
                lookedUpWordsByFrame.set(frameIndex, words);

                // Persist the lookup immediately, so a reload cannot turn an already
                // looked-up bold word into an unearned +2 reward.
                const key = frameIndex + '/' + normalized;
                if (recordedLookups.has(key)) return;
                recordedLookups.add(key);
                void comicRpc('record_comic_bold_word_lookup', {
                    p_grade: grade,
                    p_unit_id: unit.id,
                    p_frame_index: frameIndex,
                    p_word: normalized
                }).catch(error => {
                    recordedLookups.delete(key);
                    console.warn('[LDD comic word lookup]', error);
                });
            }

            async function claimFrameWordRewards(frameIndex) {
                if (claimedWordRewardFrames.has(frameIndex)) return;
                claimedWordRewardFrames.add(frameIndex);
                const note = wordRewardNotes.get(frameIndex);
                try {
                    const words = Array.from(lookedUpWordsByFrame.get(frameIndex) || []);
                    const result = await comicRpc('record_comic_frame_word_rewards', {
                        p_grade: grade,
                        p_unit_id: unit.id,
                        p_frame_index: frameIndex,
                        p_looked_up_words: words
                    });
                    const points = Number(result.points_awarded || 0);
                    if (note) {
                        note.classList.remove('is-error', 'is-checked');
                        if (points > 0) {
                            note.hidden = false;
                            note.classList.add('is-awarded');
                            note.textContent = '✨ +' + points + ' điểm chăm chỉ';
                        } else {
                            note.hidden = true;
                            note.textContent = '';
                        }
                    }
                    if (points > 0) document.dispatchEvent(new CustomEvent('ldd:today-refresh'));
                } catch (error) {
                    claimedWordRewardFrames.delete(frameIndex);
                    if (note) {
                        note.hidden = false;
                        note.classList.add('is-error');
                        note.textContent = 'Chưa lưu được điểm từ vựng. Thử lại khi có kết nối.';
                    }
                    console.warn('[LDD comic word points]', error);
                }
            }

            function startComicFrameObserver(deck) {
                if (typeof IntersectionObserver !== 'function') return;
                if (frameObserver) frameObserver.disconnect();
                frameObserver = new IntersectionObserver(entries => {
                    entries.forEach(entry => {
                        const frameIndex = Number(entry.target.dataset.frameIndex);
                        if (!Number.isInteger(frameIndex)) return;
                        if (entry.isIntersecting && entry.intersectionRatio >= 0.68) {
                            if (!frameVisibleSince.has(frameIndex)) frameVisibleSince.set(frameIndex, Date.now());
                        } else {
                            const since = frameVisibleSince.get(frameIndex);
                            frameVisibleSince.delete(frameIndex);
                            if (since && Date.now() - since >= 1000) {
                                void claimFrameWordRewards(frameIndex);
                            }
                        }
                    });
                }, {root:deck, threshold:[0,0.68,1]});
                deck.querySelectorAll('.ldd-comic-swipe-slide').forEach(slide => frameObserver.observe(slide));
            }

            function restoreLookup() {
                if (!lookupHome) return;
                const {popup, parent, next} = lookupHome;
                popup.style.display = 'none';
                if (next && next.parentNode === parent) parent.insertBefore(popup, next);
                else parent.append(popup);
                lookupHome = null;
            }
            const close = el('button', 'ldd-comic-overlay-close', '×');
            close.type = 'button';
            close.setAttribute('aria-label', 'Đóng truyện');
            const deck = el('div', 'ldd-comic-swipe-deck');
            deck.tabIndex = 0;
            deck.setAttribute('aria-label', 'Kéo hoặc vuốt ngang, hoặc dùng phím mũi tên để xem truyện');
            const swipeGuide = el('div', 'ldd-comic-swipe-guide');
            const swipeGuideCount = el('span', 'ldd-comic-swipe-guide-count', '1/1');
            swipeGuide.append(swipeGuideCount);
            let renderedFrameCount = 0;
            function updateComicSwipeGuide() {
                const width = deck.clientWidth;
                const activeIndex = width ? Math.max(0, Math.min(renderedFrameCount - 1, Math.round(deck.scrollLeft / width))) : 0;
                swipeGuideCount.textContent = renderedFrameCount
                    ? (activeIndex + 1) + '/' + renderedFrameCount
                    : '…';
                swipeGuide.dataset.atEnd = String(renderedFrameCount > 1 && activeIndex === renderedFrameCount - 1);
            }
            deck.addEventListener('scroll', updateComicSwipeGuide, {passive:true});
            const loading = el('span', 'ldd-comic-loading');
            loading.setAttribute('role', 'status');
            loading.setAttribute('aria-label', 'Đang tải truyện');
            deck.append(loading);
            dialog.append(close, swipeGuide, deck);
            comicBody.append(dialog);
            readerZoom = dialog;
            close.addEventListener('click', closeReaderZoom);
            dialog.addEventListener('click', event => {
                if (event.target === dialog) {
                    const rect = dialog.getBoundingClientRect();
                    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeReaderZoom();
                }
            });
            dialog.addEventListener('close', () => {
                restoreLookup();
                // Award words only after the learner finishes reading the visible frame.
                frameVisibleSince.forEach((since, frameIndex) => {
                    if (Date.now() - since >= 1000) void claimFrameWordRewards(frameIndex);
                });
                frameVisibleSince.clear();
                if (frameObserver) { frameObserver.disconnect(); frameObserver = null; }
                if (request === comicRequest) comicRequest += 1;
                if (readerZoom === dialog) readerZoom = null;
                dialog.remove();
                if (opener?.isConnected) opener.focus({preventScroll:true});
            });
            deck.addEventListener('click', event => {
                const word = event.target.closest('.tappable-word');
                if (!word) return;
                const slide = word.closest('.ldd-comic-swipe-slide');
                if (word.closest('strong,b') && slide) noteBoldWordLookup(word.textContent, slide);
                if (window.LDDTextActions?.presentWordElement?.(word)) {
                    event.preventDefault(); event.stopPropagation();
                    return;
                }
                if (!window.vocabTap?.handleTap) return;
                event.preventDefault();
                event.stopPropagation();
                const popup = document.getElementById('word-lookup-popup');
                if (popup && popup.parentNode !== dialog) {
                    lookupHome = {popup, parent:popup.parentNode, next:popup.nextSibling};
                    dialog.append(popup);
                }
                window.vocabTap.handleTap(word);
            });
            dialog.addEventListener('cancel', event => {
                const popup = lookupHome?.popup;
                if (popup && popup.style.display !== 'none') {
                    event.preventDefault();
                    popup.querySelector('#word-lookup-close')?.click();
                }
            });
            const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
            function move(step) {
                const width = deck.clientWidth;
                if (!width) return;
                const index = Math.round(deck.scrollLeft / width);
                deck.scrollTo({left:(index + step) * width, behavior:reducedMotion() ? 'auto' : 'smooth'});
            }
            dialog.addEventListener('keydown', event => {
                if (lookupHome && lookupHome.popup.style.display !== 'none') return;
                if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
                event.preventDefault();
                move(event.key === 'ArrowRight' ? 1 : -1);
            });
            let drag = null;
            deck.addEventListener('pointerdown', event => {
                if (event.pointerType !== 'mouse' || event.button !== 0 || !event.target.closest('.ldd-comic-swipe-art')) return;
                drag = {x:event.clientX, start:deck.scrollLeft};
                deck.style.scrollSnapType = 'none';
                deck.setPointerCapture?.(event.pointerId);
            });
            deck.addEventListener('pointermove', event => {
                if (drag) deck.scrollLeft = drag.start + drag.x - event.clientX;
            });
            deck.addEventListener('pointerup', event => {
                if (!drag) return;
                const delta = drag.x - event.clientX;
                const width = deck.clientWidth;
                const startIndex = width ? Math.round(drag.start / width) : 0;
                drag = null;
                deck.style.scrollSnapType = '';
                deck.scrollTo({left:(startIndex + (Math.abs(delta) > 40 ? (delta > 0 ? 1 : -1) : 0)) * width, behavior:reducedMotion() ? 'auto' : 'smooth'});
                if (deck.hasPointerCapture?.(event.pointerId)) deck.releasePointerCapture(event.pointerId);
            });
            deck.addEventListener('pointercancel', () => {
                if (drag) { deck.scrollLeft = drag.start; drag = null; deck.style.scrollSnapType = ''; }
            });
            function render(frames) {
                deck.replaceChildren();
                renderedFrameCount = Array.isArray(frames) ? frames.length : 0;
                frames.forEach((frame, index) => {
                    const slide = el('section', 'ldd-comic-swipe-slide');
                    slide.dataset.frameIndex = String(frame.frame_index);
                    slide.setAttribute('aria-label', 'Khung ' + (index + 1) + ' trên ' + frames.length);

                    // Tablet and desktop: story on the left, learner translation workspace on the right.
                    // Phones keep the same content in a natural vertical reading order.
                    const studyLayout = el('div', 'ldd-comic-study-layout');
                    const readingPane = el('section', 'ldd-comic-reading-pane');
                    readingPane.setAttribute('aria-label', 'Truyện gốc và nội dung tiếng Anh');

                    const url = safeAsset(frame.image_url);
                    if (url) {
                        const art = el('div', 'ldd-comic-swipe-art');
                        const image = el('img', 'ldd-comic-swipe-image');
                        image.src = url;
                        image.alt = 'Minh họa câu chuyện, khung ' + (index + 1);
                        image.draggable = false;
                        image.loading = index === 0 ? 'eager' : 'lazy';
                        image.decoding = 'async';
                        image.addEventListener('error', () => {
                            art.remove();
                            slide.classList.add('is-text-only');
                        }, {once:true});
                        art.append(image);
                        readingPane.append(art);
                    } else {
                        slide.classList.add('is-text-only');
                    }

                    const text = el('div', 'ldd-comic-swipe-text');
                    text.append(comicText(frame.content_html));
                    text.dataset.vocabContext = text.textContent;
                    text.dataset.vocabSource = 'Truyện học đường – Lớp ' + grade + ' – Unit ' + unit.number;
                    readingPane.append(text);

                    const rewardNote = el('div', 'ldd-comic-word-reward-note', '');
                    rewardNote.hidden = true;
                    rewardNote.dataset.frameIndex = String(frame.frame_index);
                    wordRewardNotes.set(Number(frame.frame_index), rewardNote);
                    readingPane.append(rewardNote);

                    const translationPane = el('aside', 'ldd-comic-translation-pane');
                    translationPane.setAttribute('aria-label', 'Khu vực học viên tự dịch');
                    const translateBox = el('section', 'ldd-comic-translation-box');
                    const translateHead = el('div', 'ldd-comic-translation-head');
                    translateHead.append(
                        el('strong', '', '✍️ Bản dịch của bạn')
                    );
                    const textarea = document.createElement('textarea');
                    textarea.className = 'ldd-comic-translation-input';
                    textarea.rows = 8;
                    textarea.maxLength = 3000;
                    textarea.placeholder = 'Nhập bản dịch tiếng Việt của khung truyện này…';
                    textarea.setAttribute('aria-label', 'Bản dịch tiếng Việt khung truyện ' + (index + 1));
                    const submit = el('button', 'ldd-comic-translation-submit', '🤖 AI chấm bản dịch');
                    submit.type = 'button';
                    const feedback = el('div', 'ldd-comic-translation-feedback');
                    feedback.hidden = true;
                    submit.addEventListener('click', async () => {
                        const translationValue = textarea.value.trim();
                        if (!translationValue) {
                            feedback.hidden = false;
                            feedback.className = 'ldd-comic-translation-feedback is-retry';
                            feedback.textContent = 'Bạn hãy tự dịch khung truyện trước khi gửi AI chấm nhé.';
                            textarea.focus();
                            return;
                        }
                        submit.disabled = true;
                        submit.textContent = '⏳ AI đang chấm…';
                        feedback.hidden = true;
                        try {
                            const response = await gradeComicFrame({
                                grade,
                                unit_id: unit.id,
                                frame_index: Number(frame.frame_index),
                                translation: translationValue
                            });
                            const result = response.result || {};
                            const quality = String(result.quality || 'weak');
                            const good = quality === 'good';
                            feedback.hidden = false;
                            feedback.className = 'ldd-comic-translation-feedback ' + (good ? 'is-good' : 'is-retry');
                            feedback.replaceChildren();
                            const status = el('strong', 'ldd-comic-translation-status',
                                good
                                    ? (result.awarded_now ? '✅ ĐẠT YÊU CẦU · +5 ĐIỂM CHĂM CHỈ' : '✅ ĐẠT YÊU CẦU · ĐÃ GHI NHẬN TRƯỚC ĐÓ')
                                    : '📝 CHƯA ĐẠT · CẦN CHỈNH SỬA');
                            const comment = el('p', '', String(result.comment || ''));
                            feedback.append(status, comment);
                            if (result.translation) {
                                const sample = document.createElement('details');
                                sample.className = 'ldd-comic-translation-reference';
                                const summary = document.createElement('summary');
                                summary.textContent = 'Xem bản dịch tham khảo';
                                sample.append(summary, el('p', '', String(result.translation)));
                                feedback.append(sample);
                            }
                            if (good) {
                                textarea.disabled = true;
                                submit.disabled = true;
                                submit.textContent = result.awarded_now ? '🏆 Đã nhận +5 điểm' : 'Đã hoàn thành khung này';
                                if (result.awarded_now) document.dispatchEvent(new CustomEvent('ldd:today-refresh'));
                            } else {
                                submit.disabled = false;
                                submit.textContent = '↻ Thử lại sau khi sửa';
                            }

                            // After any completed AI grading, briefly show the feedback,
                            // then advance to the next comic frame. A weak translation can
                            // still be edited and resubmitted by swiping back to this frame.
                            const completedSlideIndex = Array.prototype.indexOf.call(deck.children, slide);
                            const completedFrameCount = deck.children.length;
                            const canAdvance = completedSlideIndex >= 0 && completedSlideIndex < completedFrameCount - 1;
                            submit.disabled = true;
                            submit.textContent = canAdvance ? 'Đã chấm · Đang chuyển khung…' : 'Đã chấm xong';
                            window.setTimeout(() => {
                                if (!dialog.open || !slide.isConnected) return;
                                const currentIndex = deck.clientWidth
                                    ? Math.round(deck.scrollLeft / deck.clientWidth)
                                    : completedSlideIndex;
                                // Do not override a learner who has already swiped elsewhere.
                                if (currentIndex !== completedSlideIndex) return;
                                if (canAdvance) {
                                    if (!good) {
                                        submit.disabled = false;
                                        submit.textContent = '↻ Thử lại sau khi sửa';
                                    }
                                    deck.scrollTo({
                                        left: (completedSlideIndex + 1) * deck.clientWidth,
                                        behavior: reducedMotion() ? 'auto' : 'smooth'
                                    });
                                } else {
                                    submit.disabled = good;
                                    submit.textContent = good ? '🏆 Đã hoàn thành Unit' : '↻ Thử lại sau khi sửa';
                                    feedback.append(el('p', '', '🎉 Bạn đã hoàn thành khung truyện cuối cùng của Unit này.'));
                                    updateComicSwipeGuide();
                                }
                            }, 1400);
                        } catch (error) {
                            feedback.hidden = false;
                            feedback.className = 'ldd-comic-translation-feedback is-error';
                            feedback.textContent = error?.message || 'Không kết nối được hệ thống chấm AI. Hãy thử lại.';
                            submit.disabled = false;
                            submit.textContent = 'Thử chấm lại';
                        }
                    });
                    translateBox.append(translateHead, textarea, submit, feedback);
                    translationPane.append(translateBox);

                    studyLayout.append(readingPane, translationPane);
                    slide.append(studyLayout);
                    deck.append(slide);
                });
                updateComicSwipeGuide();
                startComicFrameObserver(deck);
            }
            dialog.showModal();
            deck.focus({preventScroll:true});
            try {
                const frames = await fetchComicFrames(grade, unit);
                if (request !== comicRequest || !dialog.open) return;
                render(frames);
            } catch (error) {
                if (request !== comicRequest || !dialog.open) return;
                render(mergeComicFrames(unit, []));
                console.warn('[LDD comics]', error);
            }
        }

        show('root');
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
