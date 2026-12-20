/* =============================================================
   LDD ENGLISH — TODAY DASHBOARD v1
   - Actionable daily tasks on the dedicated Home page.
   - Syncs IPA visual completion with graded recordings.
   - Adds weak-pronunciation (<60%) vocabulary filter.
   - Decorates completed podcast Stage 1 cards.
   - Keeps countdown + diligence leaderboard on Home.
   ============================================================= */
(function () {
    'use strict';

    const SUPABASE_URL = 'https://ywqbaksmmtvwbojcgsdd.supabase.co';
    const SUPABASE_REF = 'ywqbaksmmtvwbojcgsdd';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl3cWJha3NtbXR2d2JvamNnc2RkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIxNjc3NTAsImV4cCI6MjA5Nzc0Mzc1MH0.vhgt7cB6w2elm-MXY57U_wJtYkJQHDFAEsJwAArOjhQ';
    const DAY_MS = 86400000;
    const VOCAB_POOR_THRESHOLD = 60;
    const DAILY_POOR_TARGET = 10;
    const DAILY_UNPRONOUNCED_TARGET = 10;
    const DAILY_IPA_TARGET = 5;

    let activeToken = null;
    let refreshing = false;
    let refreshAfterCurrent = false;
    let refreshQueued = null;
    let latestState = null;
    let currentPodcastId = null;
    let streakFlameSequence = 0;

    // Home entertainment recommendations are read from the existing published
    // film catalog, comic catalog and game tiles. No recommendation data is invented.
    let homeDiscoveryPools = { video: [], comic: [], game: [] };
    let homeDiscoveryPromise = null;
    let homeDiscoveryIndices = { video: 0, comic: 0, game: 0 };
    const homeDiscoveryKinds = ['video', 'comic', 'game'];
    const homeDiscoveryLabels = { video: 'PHIM ẢNH', comic: 'TRUYỆN TRANH', game: 'TRÒ CHƠI' };
    let homeDiscoverySlideIndex = 0;
    let homeDiscoveryTimer = null;
    

    let feedbackOwner = null;
    let feedbackVersion = 0;
    let feedbackBusy = false;
    let feedbackNext = 0;

    function ready(fn) {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
        else fn();
    }

    ready(function () {
        ensureTodayHost();
        ensureLivePanel();
        installVocabPoorFilter();
        bindDeepLinkHelpers();
        watchPodcastStageOne();
        watchSession();
        // Wrap watchSession so the egress guard does not mistake this lightweight
        // auth/session watcher for a dashboard polling callback and throttle it to 5 minutes.
        setInterval(function () { watchSession(); }, 1200);
        bindSessionUiWatcher();
        setInterval(function () { if (!document.hidden && getToken()) queueRefresh(0); }, 30000);
        setInterval(tickCountdowns, 1000);
        document.addEventListener('visibilitychange', function () { if (!document.hidden) queueRefresh(0); });
        document.addEventListener('ldd:today-refresh', function () { queueRefresh(100); });
        // Activity writes invalidate only their own REST cache and refresh the day ticks immediately.
        document.addEventListener('ldd:activity-updated', function () { queueRefresh(120); });
        document.addEventListener('ldd:student-grade-changed', function () {
            if (latestState) renderLive(latestState);
        });
    });

    function getToken() {
        try {
            const raw = localStorage.getItem('sb-' + SUPABASE_REF + '-auth-token');
            if (!raw) return null;
            const value = JSON.parse(raw);
            if (value && value.access_token) return value.access_token;
            if (value && value.currentSession && value.currentSession.access_token) return value.currentSession.access_token;
            if (Array.isArray(value) && value[0] && value[0].access_token) return value[0].access_token;
        } catch (e) {}
        return null;
    }

    function jwtPayload() {
        const token = getToken();
        if (!token) return {};
        try {
            let part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
            while (part.length % 4) part += '=';
            return JSON.parse(atob(part)) || {};
        } catch (e) { return {}; }
    }

    function userId() { return jwtPayload().sub || null; }
    function userEmail() { return String(jwtPayload().email || '').toLowerCase(); }
    function todayIso() { return new Date().toISOString().slice(0, 10); }

    function learnerComment(rows) {
        // One or two answers are too little evidence for a strength or a weakness.
        const usable = rows.map(row => ({category: row.category, topic: row.topic,
            right: Number(row.correct_count), total: Number(row.item_count)}))
            .filter(row => row.total >= 3 && row.right >= 0 && row.right <= row.total);
        const rate = row => (row.right + 1) / (row.total + 2);
        usable.sort((a,b) => rate(b) - rate(a) || b.total - a.total || a.topic.localeCompare(b.topic, 'vi'));
        const strong = usable.find(row => row.right / row.total >= 0.75);
        const weak = usable.slice().reverse().find(row => row.total - row.right >= 2 && row.right / row.total <= 0.65);
        const lines = [];
        if (strong) lines.push(['Em làm tốt', strong.category + ' · ' + strong.topic + ' (' + strong.right + '/' + strong.total + ' mục đúng).']);
        if (weak) lines.push(['Em nên ôn', weak.category + ' · ' + weak.topic + ' (' + (weak.total - weak.right) + '/' + weak.total + ' mục sai).']);
        if (!lines.length) {
            const sample = usable[0];
            if (sample) lines.push(['Đang luyện', sample.topic + ' (' + sample.right + '/' + sample.total + ' mục đúng).']);
            else lines.push(['', rows.length ? 'Cần thêm câu đã chấm cùng chủ điểm để nhận xét chính xác hơn.' : 'Nhận xét sẽ xuất hiện khi có kết quả đã chấm đủ để đối chiếu.']);
        }
        return lines;
    }

    function syncLearningFeedback(token) {
        let panel = document.getElementById('ldd-home-study-feedback');
        if (feedbackOwner !== token) {
            feedbackOwner = token;
            feedbackVersion++;
            feedbackBusy = false;
            feedbackNext = 0;
            if (panel) { panel.remove(); panel = null; }
        }
        const tools = document.querySelector('#tab-trang-chu.active .ldd-home-dashboard .ldd-home-tools');
        if (!token || !tools || document.hidden) return;
        // Keep the existing feedback panel directly under the four home actions.
        // Moving the DOM node preserves its loaded feedback and avoids a second request.
        if (panel && panel.parentElement !== tools) tools.appendChild(panel);
        if (feedbackBusy || Date.now() < feedbackNext) return;
        if (!panel) {
            panel = document.createElement('section');
            panel.id = 'ldd-home-study-feedback';
            panel.innerHTML = '<h3>Nhận xét từ bài kiểm tra</h3><div aria-live="polite">Đang xem kết quả của em…</div>';
            tools.appendChild(panel);
        }
        const body = panel.querySelector('div');
        const version = feedbackVersion;
        feedbackBusy = true;
        fetch(SUPABASE_URL + '/rest/v1/rpc/my_private_test_feedback', {
            method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token,
                'Content-Type': 'application/json' }, body: '{}', cache: 'no-store'
        }).then(response => {
            if (!response.ok) throw new Error('HTTP ' + response.status);
            return response.json();
        }).then(rows => {
            if (version !== feedbackVersion || token !== getToken()) return;
            const lines = learnerComment(rows);
            body.replaceChildren();
            lines.forEach(([label, value]) => {
                const line = document.createElement('p');
                if (label) {
                    const emphasis = document.createElement('strong');
                    emphasis.textContent = label + ': ';
                    line.appendChild(emphasis);
                }
                line.appendChild(document.createTextNode(value));
                body.appendChild(line);
            });
            feedbackNext = Date.now() + 300000;
        }).catch(() => {
            if (version !== feedbackVersion || token !== getToken()) return;
            body.textContent = 'Chưa tải được nhận xét. Trang sẽ tự thử lại.';
            feedbackNext = Date.now() + 30000;
        }).finally(() => { if (version === feedbackVersion) feedbackBusy = false; });
    }

    function watchSession() {
        const token = getToken();
        if (token && token !== activeToken) {
            activeToken = token;
            latestState = null;
            window.LDDOciCandidateSnapshot = null;
            window.dispatchEvent(new CustomEvent('ldd:oci-candidates', { detail: null }));
            renderToday(null);
            // A fresh login should not inherit a dashboard cache from the previous session.
            if (window.LDDEgress && typeof window.LDDEgress.clear === 'function') {
                window.LDDEgress.clear();
            }
            queueRefresh(0);
        } else if (!token && activeToken) {
            activeToken = null;
            latestState = null;
            refreshAfterCurrent = false;
            window.LDDOciCandidateSnapshot = null;
            window.dispatchEvent(new CustomEvent('ldd:oci-candidates', { detail: null }));
            renderToday(null);
            renderLive(null);
        }
        ensureTodayHost();
        ensureLivePanel();
        syncLearningFeedback(token);
    }

    function bindSessionUiWatcher() {
        const account = document.getElementById('account-area');
        if (!account || account.dataset.lddTodaySessionWatch === '1') return;
        account.dataset.lddTodaySessionWatch = '1';
        new MutationObserver(function () {
            // Login/logout updates #account-area immediately. Re-check the auth token now,
            // then the 1.2s watcher below catches the rare case where storage updates a beat later.
            watchSession();
        }).observe(account, { attributes: true, attributeFilter: ['style', 'class'] });
    }

    function queueRefresh(delay) {
        clearTimeout(refreshQueued);
        refreshQueued = setTimeout(refreshAll, delay == null ? 150 : delay);
    }

    async function query(table, select, params) {
        const token = getToken();
        if (!token) return [];
        const qs = new URLSearchParams();
        qs.set('select', select || '*');
        Object.keys(params || {}).forEach(function (key) {
            if (params[key] !== null && params[key] !== undefined) qs.set(key, params[key]);
        });
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeoutId = controller ? setTimeout(function () { controller.abort(); }, 12000) : null;
        try {
            const response = await fetch(SUPABASE_URL + '/rest/v1/' + table + '?' + qs.toString(), {
                headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token, Accept: 'application/json' },
                signal: controller ? controller.signal : undefined
            });
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const data = await response.json();
            return Array.isArray(data) ? data : [];
        } catch (err) {
            console.warn('[LDD Today] ' + table + ': ' + (err && err.message ? err.message : err));
            return Object.assign([], { lddFailed: true });
        } finally {
            if (timeoutId) clearTimeout(timeoutId);
        }
    }

    async function upsertIpaCompletion(symbol) {
        const token = getToken();
        const uid = userId();
        if (!token || !uid || !symbol) return false;
        try {
            const response = await fetch(SUPABASE_URL + '/rest/v1/ipa_completions?on_conflict=user_id%2Csymbol', {
                method: 'POST',
                headers: {
                    apikey: SUPABASE_ANON_KEY,
                    Authorization: 'Bearer ' + token,
                    'Content-Type': 'application/json',
                    Prefer: 'resolution=merge-duplicates,return=minimal'
                },
                body: JSON.stringify({ user_id: uid, symbol: symbol, completed: true, updated_at: new Date().toISOString() })
            });
            return response.ok;
        } catch (e) { return false; }
    }

    async function refreshAll() {
        const requestToken = getToken();
        if (!requestToken) return;
        if (refreshing) {
            refreshAfterCurrent = true;
            return;
        }
        refreshing = true;
        try {
            const uid = userId();
            const day = todayIso();
            if (!uid) return;

            const result = await Promise.all([
                query('comments', 'symbol,graded,is_correct,created_at,audio_url', { user_id: 'eq.' + uid, audio_url: 'not.is.null' }),
                query('ipa_completions', 'symbol,completed,updated_at', { user_id: 'eq.' + uid }),
                query('user_vocabulary', 'id', { user_id: 'eq.' + uid }),
                query('vocab_word_progress', 'vocab_id,pron_score,pron_first_checked', { user_id: 'eq.' + uid }),
                query('news_articles', 'id', {}),
                query('news_reads', 'article_id,read_at', { user_id: 'eq.' + uid }),
                query('conj_practice_sessions', 'id,session_date', { user_id: 'eq.' + uid, session_date: 'eq.' + day }),
                query('podcast_content', 'id,title,segments,custom_phrases', { order: 'id.asc' }),
                query('podcast_fill_progress', 'podcast_id,segment_index,blank_index,stage,created_at', { user_id: 'eq.' + uid }),
                query('kid_topic_progress', 'topic_key,times_completed,completed_at', {}),
                query('thcs_unit_progress', 'grade,unit_id,completed,times_completed,completed_at', {}),
                query('vocab_weekly_tests', 'id,created_at,status', { order: 'created_at.desc', limit: '1' }),
                query('diligence_scores', 'user_id,display_name,avatar_url,diligence_score,excluded', { excluded: 'eq.false', order: 'diligence_score.desc', limit: '5' }),
                query('podcast_stage1_completions', 'podcast_id,completed_at', { user_id: 'eq.' + uid })
            ]);

            const state = {
                comments: result[0], completions: result[1], vocab: result[2], vocabProgress: result[3],
                articles: result[4], reads: result[5], conjToday: result[6], podcasts: result[7], podcastProgress: result[8],
                kid: result[9], thcs: result[10], vocabTests: result[11], rank: result[12],
                podcastCompletions: result[13], day: day
            };

            state.progressReliable = result.slice(0, 9).every(rows => !rows.lddFailed);
            state.vocabTestPending = await getVocabTestPending();
            state.customTestCount = badgeCount(document.getElementById('ctest-folder-badge'));

            // Ignore results that finished after the user logged out or switched session.
            if (getToken() !== requestToken) {
                refreshAfterCurrent = !!getToken();
                return;
            }
            latestState = state;

            await reconcileIpa(state);
            if (getToken() !== requestToken) return;
            computePodcastState(state);
            publishOciCandidates(state, uid);
            renderToday(state);
            renderLive(state);
            installVocabPoorFilter();
            decoratePodcastCards(state);
        } finally {
            refreshing = false;
            if (refreshAfterCurrent && getToken()) {
                refreshAfterCurrent = false;
                queueRefresh(0);
            } else {
                refreshAfterCurrent = false;
            }
        }
    }

    async function getVocabTestPending() {
        try {
            if (typeof window.checkVocabWeeklyTestState === 'function') {
                const status = await window.checkVocabWeeklyTestState();
                return !!(status && status.pendingTestId);
            }
        } catch (e) {}
        return badgeCount(document.getElementById('vocab-test-folder-badge')) > 0;
    }

    async function reconcileIpa(state) {
        const latest = {};
        (state.comments || []).forEach(function (row) {
            if (!row.symbol) return;
            const old = latest[row.symbol];
            if (!old || Date.parse(row.created_at || 0) > Date.parse(old.created_at || 0)) latest[row.symbol] = row;
        });
        const completedSet = new Set((state.completions || []).filter(function (r) { return r.completed; }).map(function (r) { return String(r.symbol); }));
        const sync = [];

        Object.keys(latest).forEach(function (symbol) {
            const row = latest[symbol];
            if (row.graded && row.is_correct !== false && !completedSet.has(String(symbol))) sync.push(symbol);
        });
        if (sync.length) {
            await Promise.all(sync.map(upsertIpaCompletion));
            sync.forEach(function (s) { completedSet.add(String(s)); });
        }

        document.querySelectorAll('.ipa-symbol[data-symbol]').forEach(function (card) {
            const symbol = String(card.dataset.symbol || '');
            const row = latest[symbol];
            const icon = card.querySelector('.completion-status-icon');
            card.classList.remove('completed', 'submitted', 'graded-done', 'needs-redo');
            if (!row) {
                if (icon) icon.textContent = '☐';
                return;
            }
            if (!row.graded) {
                card.classList.add('submitted');
                if (icon) icon.textContent = '⏳';
            } else if (row.is_correct === false) {
                card.classList.add('needs-redo');
                if (icon) icon.textContent = '!';
            } else {
                card.classList.add('completed');
                if (icon) icon.textContent = '✔';
            }
        });

        state.ipaRecorded = new Set((state.comments || []).map(function (r) { return String(r.symbol || ''); }).filter(Boolean));
        state.ipaTotal = document.querySelectorAll('.ipa-symbol[data-symbol]').length;
        state.ipaUnrecorded = Math.max(0, state.ipaTotal - state.ipaRecorded.size);
    }

    function computePodcastState(state) {
        const completedAtByPodcast = new Map();
        const stage1ByPodcast = new Map();
        (state.podcastCompletions || []).forEach(function (row) {
            completedAtByPodcast.set(String(row.podcast_id), row.completed_at || null);
        });
        (state.podcastProgress || []).forEach(function (row) {
            const key = String(row.podcast_id);
            if (Number(row.stage) === 2 && !completedAtByPodcast.has(key)) {
                completedAtByPodcast.set(key, row.created_at || null);
            }
            if (Number(row.stage) === 1) {
                if (!stage1ByPodcast.has(key)) stage1ByPodcast.set(key, new Set());
                stage1ByPodcast.get(key).add(String(row.segment_index) + ':' + String(row.blank_index));
            }
        });

        state.podcastInfo = {};
        state.podcastIncomplete = 0;
        state.podcastCompletedToday = false;
        (state.podcasts || []).forEach(function (pod) {
            const key = String(pod.id);
            const expected = estimatePodcastBlankCount(pod);
            const saved = stage1ByPodcast.get(key) || new Set();
            const completeFromBlanks = expected > 0 && saved.size >= expected;
            let completedAt = completedAtByPodcast.get(key) || null;
            if (!completedAt && completeFromBlanks) {
                completedAt = (state.podcastProgress || []).filter(function (row) {
                    return String(row.podcast_id) === key && Number(row.stage) === 1;
                }).reduce(function (latest, row) {
                    const time = Date.parse(row.created_at || 0);
                    return Number.isFinite(time) ? Math.max(latest, time) : latest;
                }, 0) || null;
            }
            const complete = !!completedAt || completeFromBlanks;
            const doneToday = complete && completedAt && new Intl.DateTimeFormat('en-CA', {
                timeZone: 'Asia/Ho_Chi_Minh'
            }).format(new Date(completedAt)) === state.day;
            state.podcastInfo[key] = { complete: !!complete, doneToday: !!doneToday, completedAt: completedAt };
            if (!complete) state.podcastIncomplete += 1;
            if (doneToday) state.podcastCompletedToday = true;
        });
    }

    function estimatePodcastBlankCount(pod) {
        const tools = window.LDDPodcastProgressTools;
        if (!tools || typeof tools.expectedStage1BlankCount !== 'function') return 0;
        return Number(tools.expectedStage1BlankCount(pod)) || 0;
    }

    // Reuse the dashboard's existing authenticated data rather than making
    // Oci repeat requests for read/listen history. Send only minimum metadata.
    // Lightweight single-article preview; no all-articles content download.
    window.LDDOciNewsPreview = async function (articleId, expectedUid) {
        const id = String(articleId || '');
        if (!/^\d+$/.test(id) || !getToken() || userId() !== expectedUid) return null;
        const rows = await query('news_articles', 'id,title,thumb', { id: 'eq.' + id, limit: '1' });
        if (userId() !== expectedUid) return null;
        return rows[0] || null;
    };

    function publishOciCandidates(state, uid) {
        const readIds = new Set((state.reads || []).map(row => String(row.article_id)));
        const listeningIds = new Set((state.podcastProgress || []).map(row => String(row.podcast_id)));
        const articles = (state.articles || [])
            .filter(row => !readIds.has(String(row.id)))
            .map(row => String(row.id)).reverse();
        const podcasts = (state.podcasts || [])
            .filter(row => !listeningIds.has(String(row.id)) && !(state.podcastInfo || {})[String(row.id)]?.complete)
            .map(row => ({
                id: String(row.id),
                title: String(row.title || ''),
                // Keep the data passed to the mascot small; only an excerpt.
                opening: (Array.isArray(row.segments) ? row.segments : [])
                    .slice(0, 4).map(seg => ({
                        en: String(seg?.en || '').slice(0, 170),
                        vi: String(seg?.vi || '').slice(0, 170)
                    }))
            })).reverse();
        const snapshot = { uid: String(uid), articles, podcasts };
        window.LDDOciCandidateSnapshot = snapshot;
        window.dispatchEvent(new CustomEvent('ldd:oci-candidates', { detail: snapshot }));
    }

    function ensureTodayHost() {
        const home = document.getElementById('tab-trang-chu');
        if (!home) return null;
        const dashboard = home.querySelector('.ldd-home-dashboard');
        if (!dashboard) return null;
        let host = dashboard.querySelector('#ldd-today-tasks');
        if (!host) {
            let side = dashboard.querySelector('.ldd-home-side');
            if (!side) {
                side = document.createElement('aside');
                side.className = 'ldd-home-side ldd-today-shell';
                side.innerHTML = '<div id="ldd-today-tasks" class="ldd-today-tasks"></div>';
                dashboard.appendChild(side);
            }
            host = side.querySelector('#ldd-today-tasks');
        }
        return host;
    }

    // A day is marked only when the learner has a saved activity.
    function activityWeek(state, now) {
        const dayKey = date => date.toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
        const today = dayKey(now);
        const days = Array.from({ length: 7 }, (_, index) => {
            const date = new Date(Date.parse(today + 'T12:00:00+07:00') - (6 - index) * DAY_MS);
            return { key: dayKey(date), label: ['CN','T2','T3','T4','T5','T6','T7'][date.getUTCDay()], active: false };
        });
        const weekStart = Date.parse(days[0].key + 'T00:00:00+07:00');
        const recorded = new Set();
        const allRecorded = new Set();
        function mark(value) {
            const stamp = Date.parse(value);
            if (!Number.isFinite(stamp) || stamp > now.getTime()) return;
            const key = dayKey(new Date(stamp));
            allRecorded.add(key);
            if (stamp >= weekStart) recorded.add(key);
        }
        state.reads.forEach(row => mark(row.read_at));
        // Successful IPA recordings have a canonical completion timestamp even when
        // the original audio comment no longer carries an audio_url.
        (state.completions || []).forEach(row => {
            if (row && row.completed) mark(row.updated_at);
        });
        state.comments.forEach(row => mark(row.created_at));
        state.podcastProgress.forEach(row => mark(row.created_at));
        days.forEach(day => { day.active = recorded.has(day.key); });

        // A streak stays current through today, or through yesterday until
        // the learner records an activity today.
        const anchor = recorded.has(today)
            ? today
            : dayKey(new Date(Date.parse(today + 'T12:00:00+07:00') - DAY_MS));
        let streak = 0;
        let cursor = Date.parse(anchor + 'T12:00:00+07:00');
        while (allRecorded.has(dayKey(new Date(cursor)))) {
            streak += 1;
            cursor -= DAY_MS;
        }
        days.streakCount = streak;
        return days;
    }

    /*
     * Lucian UX/UI Prompt #379 · MIT License (c) 2026 Seokwoooo
     * Rolling day-streak number: every digit is a 0-9 column that springs to its value.
     */
    function renderStreakRoller(element, value) {
        if (!element) return;
        const text = String(Math.max(0, Math.floor(Number(value) || 0)));
        const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        element.setAttribute('role', 'img');
        element.setAttribute('aria-label', text + ' ngày liên tiếp');
        element.textContent = '';
        const columns = [];
        text.split('').forEach(ch => {
            const windowEl = document.createElement('span');
            windowEl.className = 'ldd-379-digit';
            windowEl.setAttribute('aria-hidden', 'true');
            const column = document.createElement('span');
            column.className = 'ldd-379-col';
            for (let d = 0; d < 10; d++) {
                const cell = document.createElement('i');
                cell.textContent = String(d);
                column.appendChild(cell);
            }
            windowEl.appendChild(column);
            element.appendChild(windowEl);
            columns.push([column, Number(ch)]);
        });
        const settle = () => columns.forEach(pair => { pair[0].style.transform = 'translateY(-' + (pair[1] * 10) + '%)'; });
        if (reduced) {
            columns.forEach(pair => { pair[0].style.transition = 'none'; });
            settle();
        } else {
            // Start at 0 and roll up to the real value once the section is in the page.
            window.requestAnimationFrame(() => window.requestAnimationFrame(settle));
        }
    }

    function buildStudyWeek(days) {
        const section = document.createElement('section');
        section.className = 'ldd-study-week';
        section.setAttribute('aria-label', 'Hoạt động học tập trong 7 ngày gần nhất và chuỗi ngày học');
        section.innerHTML =
            '<div class="ldd-study-week-layout">' +
                '<div class="ldd-study-week-activity">' +
                    '<div class="ldd-study-days" role="list" aria-label="Hoạt động học tập trong 7 ngày gần nhất"></div>' +
                    '<p class="ldd-study-streak-hint">Hoàn thành ít nhất 1 hoạt động: đọc báo, luyện podcast hoặc ghi âm IPA mỗi ngày.</p>' +
                '</div>' +
                '<div class="ldd-study-streak-head">' +
                    '<span class="ldd-study-streak-value">' +
                    '<strong class="ldd-study-streak-number"></strong>' +
                    '<span class="ldd-study-streak-flame" aria-hidden="true">' +
                    '  <svg viewBox="0 0 120 144" focusable="false">' +
                    '    <defs></defs><g class="ldd-study-streak-sparks"></g>' +
                    '    <path class="ldd-study-streak-fire-outer"/>' +
                    '    <path class="ldd-study-streak-fire-mid"/>' +
                    '    <path class="ldd-study-streak-fire-core"/>' +
                    '  </svg>' +
                    '</span>' +
                    '</span>' +
                    '<span class="ldd-study-streak-label">day streak!</span>' +
                    '<span class="ldd-study-streak-badge" aria-hidden="true">Full week!</span>' +
                '</div>' +
            '</div>';

        renderStreakRoller(section.querySelector('.ldd-study-streak-number'), days.streakCount || 0);
        section.classList.toggle('is-week', Array.from(days || []).filter(day => day && day.active).length >= 7);
        mountStudyStreakFlame(section, days);
        const strip = section.querySelector('.ldd-study-days');
        days.forEach((day, index) => {
            const cell = document.createElement('span');
            cell.className = (day.active ? 'has-activity ' : '') + (index === 6 ? 'is-today' : '');
            cell.innerHTML = '<b aria-hidden="true"></b><small></small>';
            cell.querySelector('b').textContent = day.active ? '✓' : '·'; // glyph hidden by CSS; #379 draws its own check
            cell.querySelector('small').textContent = index === 6 ? 'Nay' : day.label;
            cell.setAttribute('aria-label', day.key + (day.active ? ' có luyện tập' : ' chưa ghi nhận'));
            cell.setAttribute('role', 'listitem');
            strip.appendChild(cell);
        });
        return section;
    }

    window.LDDStudyWeek = { build: buildStudyWeek };

    /*
     * Lucian UX/UI Prompt #379 · MIT License (c) 2026 Seokwoooo
     * https://lucianlabs.dev/uxui-prompt/#379
     * Port the original three independently swaying flame layers and spark
     * particles into the existing LDD streak header. The live LDD streak data,
     * seven-day activity row and surrounding layout remain authoritative.
     */
    function mountStudyStreakFlame(section, days) {
        const flame = section.querySelector('.ldd-study-streak-flame');
        const svg = flame && flame.querySelector('svg');
        if (!flame || !svg) return;

        const dayRows = Array.from(days || []);
        const completedDays = Math.min(7, dayRows.filter(day => day && day.active).length);
        const todayActive = !!(dayRows.length && dayRows[dayRows.length - 1].active);
        const reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

        // Match Lucian #379: each completed day in the seven-day strip adds one size step.
        const scale = 0.8 + completedDays * 0.05;
        flame.style.transform = 'scale(' + scale.toFixed(2) + ')';
        // #379 glow: brighter and wider as more days of the week are complete.
        flame.style.setProperty('--ldd-379-glow-o', (0.4 + completedDays * 0.09).toFixed(2));
        flame.style.setProperty('--ldd-379-glow-s', (0.8 + completedDays * 0.06).toFixed(2));

        const defs = svg.querySelector('defs');
        const sparksGroup = svg.querySelector('.ldd-study-streak-sparks');
        if (!defs || !sparksGroup) return;

        const uid = 'ldd379' + (++streakFlameSequence);
        defs.innerHTML =
            '<linearGradient id="' + uid + 'o" x1="0" y1="1" x2="0" y2="0">' +
                '<stop offset="0" stop-color="#FF7A1A"/><stop offset=".55" stop-color="#F5462A"/><stop offset="1" stop-color="#D9262B"/>' +
            '</linearGradient>' +
            '<linearGradient id="' + uid + 'm" x1="0" y1="1" x2="0" y2="0">' +
                '<stop offset="0" stop-color="#FFC24A"/><stop offset="1" stop-color="#FF8A1F"/>' +
            '</linearGradient>' +
            '<linearGradient id="' + uid + 'c" x1="0" y1="1" x2="0" y2="0">' +
                '<stop offset="0" stop-color="#FFFBEA"/><stop offset="1" stop-color="#FFE27A"/>' +
            '</linearGradient>';

        const layers = [
            { element: svg.querySelector('.ldd-study-streak-fire-outer'), gradient: 'o', width: 40, height: 126, phase: 0, sway: 1 },
            { element: svg.querySelector('.ldd-study-streak-fire-mid'), gradient: 'm', width: 28, height: 88, phase: 1.7, sway: 0.8 },
            { element: svg.querySelector('.ldd-study-streak-fire-core'), gradient: 'c', width: 15, height: 48, phase: 3.1, sway: 0.55 }
        ];
        if (layers.some(layer => !layer.element)) return;
        layers.forEach(layer => layer.element.setAttribute('fill', 'url(#' + uid + layer.gradient + ')'));

        // Original #379 outline profile and motion equations.
        const profile = [[0.05, 0.6], [0.19, 0.96], [0.37, 1], [0.55, 0.8], [0.71, 0.52], [0.85, 0.26]];
        const centerX = 60;
        const baseY = 138;
        let flare = todayActive && !reducedMotion ? 1 : 0;

        function outline(layer, time) {
            const width = layer.width * (1 + flare * 0.08);
            const height = layer.height * (1 + flare * 0.2);
            const sway = fraction => (
                Math.sin(time * 1.7 + layer.phase) * 0.6 +
                Math.sin(time * 2.9 + layer.phase * 2) * 0.4
            ) * height * 0.13 * layer.sway * Math.pow(fraction, 1.5);

            const right = [];
            const left = [];
            profile.forEach(point => {
                const fraction = point[0];
                const y = baseY - fraction * height;
                const x = point[1] * width;
                const offset = sway(fraction);
                right.push([
                    centerX + x + offset + Math.sin(time * 6.1 + fraction * 7 + layer.phase) * width * 0.07 * fraction,
                    y
                ]);
                left.unshift([
                    centerX - x + offset - Math.sin(time * 5.3 + fraction * 6 + layer.phase + 2) * width * 0.07 * fraction,
                    y
                ]);
            });

            const tip = [
                centerX + sway(1) + Math.sin(time * 4.3 + layer.phase) * width * 0.12,
                baseY - height * (1 + Math.sin(time * 5.2 + layer.phase) * 0.035)
            ];
            const points = [[centerX, baseY]].concat(right, [tip, tip], left);
            const count = points.length;
            let path = 'M' + points[0][0].toFixed(1) + ' ' + points[0][1].toFixed(1);

            for (let i = 0; i < count; i++) {
                const previous = points[(i - 1 + count) % count];
                const current = points[i];
                const next = points[(i + 1) % count];
                const after = points[(i + 2) % count];
                path += ' C' +
                    (current[0] + (next[0] - previous[0]) / 6).toFixed(1) + ' ' +
                    (current[1] + (next[1] - previous[1]) / 6).toFixed(1) + ' ' +
                    (next[0] - (after[0] - current[0]) / 6).toFixed(1) + ' ' +
                    (next[1] - (after[1] - current[1]) / 6).toFixed(1) + ' ' +
                    next[0].toFixed(1) + ' ' + next[1].toFixed(1);
            }
            layer.element.setAttribute('d', path + 'Z');
        }

        // Seven original particle emitters; more become active as the streak grows.
        const particles = [];
        for (let i = 0; i < 7; i++) {
            const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            sparksGroup.appendChild(circle);
            particles.push({ element: circle, startedAt: -1 });
        }

        function sparks(now) {
            particles.forEach((particle, index) => {
                const active = index < 2 + Math.round(completedDays * 0.7 + flare * 3);
                if (particle.startedAt < 0 || now - particle.startedAt > particle.duration) {
                    if (!active) {
                        particle.element.setAttribute('r', 0);
                        particle.startedAt = -1;
                        return;
                    }
                    particle.startedAt = now + Math.random() * 600;
                    particle.duration = 900 + Math.random() * 700;
                    particle.x = centerX + (Math.random() - 0.5) * 30;
                    particle.dx = (Math.random() - 0.5) * 30;
                    particle.radius = 1 + Math.random() * 1.6;
                }

                const progress = (now - particle.startedAt) / particle.duration;
                if (progress < 0) {
                    particle.element.setAttribute('r', 0);
                    return;
                }
                particle.element.setAttribute('cx', (particle.x + particle.dx * progress + Math.sin(progress * 9 + index) * 3).toFixed(1));
                particle.element.setAttribute('cy', (baseY - 70 - progress * 80).toFixed(1));
                particle.element.setAttribute('r', (particle.radius * (1 - progress)).toFixed(2));
                particle.element.setAttribute('opacity', (1 - progress).toFixed(2));
            });
        }

        let visible = typeof window.IntersectionObserver !== 'function';
        let observer = null;
        if (!reducedMotion && typeof window.IntersectionObserver === 'function') {
            observer = new window.IntersectionObserver(entries => {
                visible = !!(entries[0] && entries[0].isIntersecting);
            });
            observer.observe(flame);
        }

        // Draw a valid flame immediately; the animation loop only runs while it is mounted.
        layers.forEach(layer => outline(layer, 0));
        if (reducedMotion) return;

        function frame(now) {
            if (!flame.isConnected) {
                if (observer) observer.disconnect();
                return;
            }
            if (visible && !document.hidden) {
                const time = now / 1000;
                flare = Math.max(0, flare - 0.02);
                layers.forEach(layer => outline(layer, time));
                sparks(now);
            }
            window.requestAnimationFrame(frame);
        }
        window.requestAnimationFrame(frame);
    }

    // Daily plan is isolated by learner and day. Keep finished items in the
    // denominator even when the pending-task list no longer contains them.
    let dailyPlanMemory = null;
    function dailyProgress(state, active, completed, raw) {
        const key = 'ldd_daily_plan_v1::' + userId() + '::' + state.day;
        let plan = dailyPlanMemory && dailyPlanMemory.key === key ? dailyPlanMemory.items : {};
        try { const saved = JSON.parse(localStorage.getItem(key) || 'null'); if (saved && typeof saved === 'object') plan = saved; } catch (_) {}
        const pending = new Map(active.map(item => [item.target, item]));
        const done = new Map(completed.map(item => [item.target, item]));
        if (state.progressReliable !== false) {
            pending.forEach((item, target) => {
                if (!plan[target]) plan[target] = { item: item, goal: item.count, initial: raw[target], done: false };
                const entry = plan[target];
                if (Object.prototype.hasOwnProperty.call(raw, target)) {
                    // Count the reduction in outstanding items, not a guessed number of clicks.
                    if (!Number.isFinite(entry.initial)) entry.initial = raw[target];
                    const remaining = Math.max(0, Math.min(raw[target], entry.goal, entry.goal - Math.max(0, entry.initial - raw[target])));
                    if (remaining === 0) entry.done = true;
                    else if (!entry.done) item.count = remaining;
                } else {
                    entry.done = false;
                }
                if (entry.done) {
                    const i = active.indexOf(item);
                    if (i >= 0) active.splice(i, 1);
                    if (!done.has(target)) completed.push(entry.item);
                }
            });
            done.forEach((item, target) => { plan[target] = { item: item, done: true }; });
            Object.keys(plan).forEach(target => {
                const entry = plan[target];
                if (!pending.has(target) && !done.has(target)) {
                    entry.done = true;
                    if (!completed.some(item => item.target === target)) completed.push(entry.item);
                }
            });
            dailyPlanMemory = { key: key, items: plan };
            try {
                localStorage.setItem(key, JSON.stringify(plan));
                // Only keep the current day's snapshot for this account.
                const prefix = 'ldd_daily_plan_v1::' + userId() + '::';
                for (let i = localStorage.length - 1; i >= 0; i--) {
                    const name = localStorage.key(i);
                    if (name && name.startsWith(prefix) && name !== key) localStorage.removeItem(name);
                }
            } catch (_) {}
        }
        const total = new Set([...active, ...completed].map(item => item.target)).size;
        return { done: completed.length, total: total, reliable: state.progressReliable !== false };
    }

    // Mascot SVG: Cú mặc định; Mèo/Ếch/Sói (mua ở Cửa hàng) do ldd-companions.js vẽ với cùng tên lớp.
    function owlSvg() {
        return `
            <svg class="ldd-companion-owl" viewBox="0 0 136 116" aria-hidden="true" focusable="false">
                <ellipse cx="68" cy="107" rx="37" ry="5" fill="#102d4e" opacity=".32"/>
                <g class="ldd-owl-headphones">
                    <path d="M28 54C27 5 109 5 108 54" fill="none" stroke="#273b80" stroke-width="9" stroke-linecap="round"/>
                    <path d="M31 50C32 12 104 12 105 50" fill="none" stroke="#8bd7ff" stroke-width="3.5" stroke-linecap="round"/>
                    <rect x="18" y="42" width="20" height="31" rx="8" fill="#356fe1" stroke="#263c83" stroke-width="3"/>
                    <rect x="98" y="42" width="20" height="31" rx="8" fill="#356fe1" stroke="#263c83" stroke-width="3"/>
                    <rect x="22" y="48" width="7" height="18" rx="3.5" fill="#9fe2ff"/>
                    <rect x="107" y="48" width="7" height="18" rx="3.5" fill="#9fe2ff"/>
                </g>
                <g class="ldd-owl-body">
                    <path d="M36 29 31 8 55 22M100 29 105 8 81 22" fill="#8299f0" stroke="#263b80" stroke-width="3" stroke-linejoin="round"/>
                    <path d="M29 54C9 59 13 88 38 88L43 67M107 54C127 59 123 88 98 88L93 67" fill="#627bdc" stroke="#263b80" stroke-width="3"/>
                    <path class="ldd-owl-wing" d="M99 61Q124 62 119 35Q116 26 110 36L99 49" fill="#a9bdff" stroke="#263b80" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
                    <ellipse cx="68" cy="65" rx="39" ry="42" fill="#7890ed" stroke="#263b80" stroke-width="3"/>
                    <ellipse cx="68" cy="78" rx="25" ry="24" fill="#edf0ff"/>
                    <g class="ldd-owl-eye-opening">
                        <g class="ldd-owl-eyes ldd-owl-eye-aperture">
                            <circle cx="52" cy="48" r="16" fill="#fffaf0"/>
                            <g class="ldd-owl-pupils">
                                <circle cx="54" cy="48" r="6" fill="#19365a"/>
                                <circle cx="56" cy="46" r="2" fill="white"/>
                            </g>
                            <g class="ldd-owl-happy" fill="none" stroke="#19365a" stroke-width="3.5" stroke-linecap="round">
                                <path d="M46 49q7-11 14 0"/>
                            </g>
                        </g>
                        <g class="ldd-owl-eyes ldd-owl-eye-aperture">
                            <circle cx="84" cy="48" r="16" fill="#fffaf0"/>
                            <g class="ldd-owl-pupils">
                                <circle cx="82" cy="48" r="6" fill="#19365a"/>
                                <circle cx="84" cy="46" r="2" fill="white"/>
                            </g>
                            <g class="ldd-owl-happy" fill="none" stroke="#19365a" stroke-width="3.5" stroke-linecap="round">
                                <path d="M76 49q7-11 14 0"/>
                            </g>
                        </g>
                    </g>
                    <path d="m61 58 7 9 7-9z" fill="#ffd47b" stroke="#b9793a" stroke-width="1.5"/>
                    <path d="M44 102h15M77 102h15" stroke="#ffd47b" stroke-width="7" stroke-linecap="round"/>
                    <g class="ldd-owl-book" stroke="#39478c" stroke-width="2" stroke-linejoin="round"><path d="M41 75q15-5 27 5 12-10 27-5v21q-15-4-27 5-12-9-27-5z" fill="#b792ff"/><path d="M68 80v21" fill="none"/></g>
                    <g class="ldd-owl-pencil"><path d="m83 92 15-25 5 3-15 25-6 4z" fill="#ffd47b" stroke="#19365a" stroke-width="1.5"/></g>
                </g>
                <g class="ldd-owl-stars" fill="#ffe596"><path d="m17 23 3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z"/><path d="m117 6 2 5 6 1-4 4 1 6-5-3-5 3 1-6-4-4 6-1z"/><circle cx="126" cy="62" r="3"/><circle cx="11" cy="65" r="2.5"/></g>
                <g class="ldd-owl-check"><circle cx="107" cy="91" r="13" fill="#fff0ae" stroke="#19365a" stroke-width="2"/><path d="m101 91 4 4 7-9" fill="none" stroke="#19725d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>
            </svg>`;
    }
    window.LDDOwlSvg = owlSvg;
    function companionSvg() {
        const key = window.LDDCompanions && window.LDDCompanions.current ? window.LDDCompanions.current() : 'owl';
        if (key && key !== 'owl') {
            const custom = window.LDDCompanions.svg(key);
            if (custom) return custom;
        }
        return owlSvg();
    }

    let lastCompanionMilestone = '';
    function buildStudyMascot(progress) {
        const total = progress.total, done = Math.min(progress.done, total);
        const percent = total ? Math.max(0, Math.min(100, Math.floor(done * 100 / total))) : 0;
        const level = !total || !progress.reliable ? 0 : percent === 100 ? 4 : percent >= 75 ? 3 : percent >= 50 ? 2 : percent >= 25 ? 1 : 0;
        const messages = ['Hoàn thành ' + total + ' việc bên dưới nhé!', 'Khởi đầu tốt lắm!', 'Được nửa chặng rồi!', 'Sắp hoàn thành rồi!', 'Hoàn thành hôm nay!'];
        const node = document.createElement('div');
        node.className = 'ldd-study-companion';
        node.dataset.milestone = String(level);
        // Eyes open from 20% at zero progress to 100% at full daily progress.
        const eyeProgress = progress.reliable ? percent : 0;
        const eyeOpen = 0.2 + (eyeProgress / 100) * 0.8;
        // Keep the eye's natural width; the upper and lower lids reveal only
        // a vertical slit that grows from 20% to 100% with daily progress.
        node.style.setProperty('--ldd-owl-eye-radius', (eyeOpen * 50).toFixed(2) + '%');
        const milestoneKey = userId() + ':' + todayIso() + ':' + level;
        if (progress.reliable && milestoneKey !== lastCompanionMilestone) {
            node.classList.add('is-animating');
            lastCompanionMilestone = milestoneKey;
        }
        node.innerHTML = `
            ${companionSvg()}
            <div class="ldd-companion-ring" role="progressbar" aria-label="Tiến độ việc hôm nay" aria-valuemin="0" aria-valuemax="100">
                <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="none" stroke="rgba(255,255,255,.2)" stroke-width="5"/><circle class="ldd-companion-fill" cx="32" cy="32" r="27" fill="none" stroke="#fff0ae" stroke-width="5" stroke-linecap="round" pathLength="100" transform="rotate(-90 32 32)"/></svg>
                <strong></strong>
            </div>
            <span class="ldd-companion-message"></span>`;
        const ring = node.querySelector('.ldd-companion-ring');
        if (progress.reliable) ring.setAttribute('aria-valuenow', String(percent));
        ring.setAttribute('aria-valuetext', progress.reliable ? done + '/' + total + ' đầu việc hoàn thành' : 'Đang cập nhật tiến độ');
        node.querySelector('.ldd-companion-fill').setAttribute('stroke-dasharray', percent + ' 100');
        ring.querySelector('strong').textContent = progress.reliable && total ? done + '/' + total : '—';
        node.querySelector('.ldd-companion-message').textContent = !progress.reliable ? 'Đang cập nhật' : !total ? 'Chưa có nhiệm vụ' : messages[level];
        return node;
    }

    // Every displayed task is one step on the companion's daily progress ring.
    function dailyRequirement(item) {
        const n = item.count;
        switch (item.target) {
            case 'vocab-poor': return 'Luyện lại ' + n + ' từ, đạt từ 60% trở lên';
            case 'vocab-unpronounced': return 'Hoàn thành phát âm ' + n + ' từ chưa luyện';
            case 'ipa': return 'Hoàn thành ghi âm ' + n + ' âm IPA chưa luyện';
            case 'news': return 'Đọc xong 1 bài báo';
            case 'tests': return 'Hoàn thành ' + n + ' bài kiểm tra được giao';
            case 'vocabtest': return 'Hoàn thành bài kiểm tra từ vựng';
            case 'conj': return 'Hoàn thành 1 lượt luyện liên từ';
            case 'podcast': return 'Hoàn thành giai đoạn 1 của 1 podcast';
            default: return item.note;
        }
    }

    function buildNextTask(item, progress) {
        const box = document.createElement('section');
        box.className = 'ldd-study-next ldd-study-next-with-companion';
        const copy = document.createElement('div');
        copy.className = 'ldd-study-next-copy';
        copy.innerHTML = '<small></small><h3></h3><p></p>';
        const assigned = item && item.target === 'tests';
        copy.querySelector('small').textContent = assigned ? 'Giáo viên giao' : 'Việc hôm nay';
        copy.querySelector('h3').textContent = item ? item.title : progress.total && progress.reliable ? 'Hoàn thành rồi!' : 'Không có nhiệm vụ đang chờ';
        copy.querySelector('p').textContent = item ? dailyRequirement(item) + '.' : 'Em có thể luyện thêm theo sở thích.';
        if (item) {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = assigned ? 'Xem bài được giao →' : 'Bắt đầu luyện →';
            button.addEventListener('click', () => navigateToday(item.target));
            copy.appendChild(button);
        }
        box.append(copy, buildStudyMascot(progress));
        return box;
    }

    function homeDiscoveryGameItems() {
        const grid = document.getElementById('entertainment-games-grid');
        if (!grid) return [];
        const thumbnails = {
            'loto-folder-card': 'https://r2test.lddenglish.page/L%C3%B4%20t%C3%B4.png',
            'shooter-folder-card': 'https://r2test.lddenglish.page/B%E1%BA%AFn%20t%E1%BB%AB.png',
            'vocab-race-folder-card': 'https://r2test.lddenglish.page/%C4%90ua%20xe.png',
            'ldd-cloud-card': 'https://r2test.lddenglish.page/%C4%90%C3%A1m%20m%C3%A2y.png'
        };
        return Array.from(grid.querySelectorAll(':scope > .folder-card')).filter(function (node) {
            return !!node.id && !node.hidden && node.style.display !== 'none';
        }).map(function (node) {
            const title = node.querySelector('strong')?.textContent?.trim() || node.textContent.trim() || 'Trò chơi';
            const description = node.querySelector('small')?.textContent?.trim() || '';
            const iconNode = node.querySelector('.loto-card-icon,.shooter-folder-emoji,.ldd-cloud-icon,.ldd-vocab-race-icon')
                || node.querySelector('span[aria-hidden="true"]')
                || node.querySelector('span');
            return {
                kind: 'game',
                id: node.id,
                title: title,
                description: description,
                thumbnail: thumbnails[node.id] || '',
                icon: (iconNode?.textContent || '').trim().slice(0, 5) || '🎮'
            };
        });
    }

    async function loadHomeDiscoveryPools() {
        if (homeDiscoveryPromise) return homeDiscoveryPromise;
        homeDiscoveryPromise = (async function () {
            let videos = [];
            try {
                // The home module may initialise just before the film module's
                // deferred script. Wait briefly for its public recommendation API.
                for (let attempt = 0; attempt < 12 &&
                    typeof window.LDDFilmCloze?.getHomeRecommendations !== 'function'; attempt++) {
                    await new Promise(resolve => setTimeout(resolve, 100));
                }
                if (typeof window.LDDFilmCloze?.getHomeRecommendations === 'function') {
                    videos = await window.LDDFilmCloze.getHomeRecommendations();
                } else {
                    homeDiscoveryPromise = null;
                }
            } catch (error) {
                homeDiscoveryPromise = null;
                console.warn('[LDD home recommendations] Không tải được video đề xuất', error);
            }

            const catalog = window.LDDEntMediaCatalog || {};
            const comics = (Array.isArray(catalog.comics) ? catalog.comics : [])
                .filter(item => item && item.id && item.title && item.thumbnail_url)
                .map(item => ({
                    kind: 'comic',
                    id: String(item.id),
                    title: String(item.title),
                    description: String(item.description || 'Truyện tranh tiếng Anh'),
                    thumbnail: String(item.thumbnail_url)
                }));

            homeDiscoveryPools = {
                video: Array.isArray(videos) ? videos.filter(item => item && item.id && item.title) : [],
                comic: comics,
                game: homeDiscoveryGameItems()
            };
            return homeDiscoveryPools;
        })().catch(function (error) {
            homeDiscoveryPromise = null;
            console.warn('[LDD home recommendations]', error);
            return homeDiscoveryPools;
        });
        return homeDiscoveryPromise;
    }

    function homeDiscoveryFallback(kind) {
        const messages = {
            video: { title: 'Chưa có video khả dụng', description: 'Thư viện phim sẽ hiển thị video đã xuất bản tại đây.', icon: '▶' },
            comic: { title: 'Chưa có truyện', description: 'Chưa có bìa truyện trong thư viện.', icon: '📚' },
            game: { title: 'Chưa có trò chơi', description: 'Danh mục trò chơi hiện chưa sẵn sàng.', icon: '🎮' }
        };
        return Object.assign({ kind: kind, id: '', thumbnail: '', disabled: true }, messages[kind]);
    }

    function homeDiscoveryMissingItem(kind) {
        const names = { video: 'video', comic: 'truyện tranh', game: 'trò chơi' };
        const icons = { video: '▶', comic: '📚', game: '🎮' };
        return {
            kind: kind,
            id: '',
            title: 'Đang bổ sung lựa chọn thứ hai',
            description: 'Thư viện sẽ cập nhật thêm ' + names[kind] + ' tại đây.',
            thumbnail: '',
            icon: icons[kind],
            disabled: true
        };
    }

    function homeDiscoverySelectedItems(kind) {
        const list = homeDiscoveryPools[kind] || [];
        if (!list.length) return [homeDiscoveryFallback(kind)];
        const offset = ((Number(homeDiscoveryIndices[kind]) || 0) % list.length + list.length) % list.length;
        return [list[offset]];
    }

    function openHomeDiscoveryItem(item) {
        if (!item || item.disabled) return;
        if (item.kind === 'video' && window.LDDFilmCloze?.openHomeRecommendation) {
            window.LDDFilmCloze.openHomeRecommendation(item.id);
            return;
        }

        const mainTab = document.querySelector('.main-tab-btn[data-main-target="tab-giai-tri"]');
        if (mainTab) mainTab.click();
        else if (window.LDDNavigation?.goToTab) window.LDDNavigation.goToTab('tab-giai-tri');

        requestAnimationFrame(function () {
            let entryId = '';
            if (item.kind === 'video') entryId = 'ldd-ent-movies-entry';
            else if (item.kind === 'comic') entryId = 'ldd-ent-comics-entry';
            else if (item.kind === 'game') entryId = 'ldd-ent-games-entry';
            const entry = document.getElementById(entryId);
            if (entry) entry.click();

            requestAnimationFrame(function () {
                let target = null;
                if (item.kind === 'comic') {
                    target = document.querySelector('#ldd-ent-comics-panel .ldd-ent-comic-cover-card[data-series-id="' +
                        String(item.id).replace(/["\\]/g, '') + '"]');
                } else if (item.kind === 'game') {
                    target = document.getElementById(item.id);
                }
                if (target && typeof target.click === 'function') target.click();
            });
        });
    }

    function makeHomeDiscoveryCard(kind, label, item) {
        const card = document.createElement('div');
        card.className = 'ldd-home-discovery-card ldd-home-discovery-card-' + kind;
        card.classList.add('is-visible');
        card.setAttribute('role', 'group');
        card.setAttribute('aria-label', label + ': ' + item.title);

        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'ldd-home-discovery-open';
        open.disabled = !!item.disabled;
        open.setAttribute('aria-label', item.disabled ? label + ': ' + item.title : 'Mở ' + label + ': ' + item.title);

        const thumb = document.createElement('span');
        thumb.className = 'ldd-home-discovery-thumb ldd-home-discovery-thumb-' + kind;
        thumb.setAttribute('aria-hidden', 'true');
        // Film artwork always starts in the landscape frame. Its source may be a
        // portrait poster, but object-fit:cover crops it into the fixed movie viewport.
        // Comics and games continue to follow their intrinsic image orientation.
        const isLandscapeCard = kind === 'video';
        open.classList.add(isLandscapeCard ? 'is-landscape' : 'is-portrait');
        card.classList.add(isLandscapeCard ? 'is-landscape' : 'is-portrait');
        let alignLandscapeCopy = function (naturalWidth, naturalHeight) {};
        if (item.thumbnail) {
            const image = document.createElement('img');
            image.src = item.thumbnail;
            image.alt = '';
            image.loading = 'eager';
            image.decoding = 'async';
            image.referrerPolicy = 'no-referrer';
            const applyImageOrientation = function () {
                if (!image.naturalWidth || !image.naturalHeight) return;
                const landscape = kind === 'video' || image.naturalWidth > image.naturalHeight;
                open.classList.toggle('is-landscape', landscape);
                open.classList.toggle('is-portrait', !landscape);
                card.classList.toggle('is-landscape', landscape);
                card.classList.toggle('is-portrait', !landscape);
                if (landscape) alignLandscapeCopy(image.naturalWidth, image.naturalHeight);
            };
            image.addEventListener('load', applyImageOrientation, { once: true });
            image.addEventListener('error', function () {
                image.remove();
                // Keep the movie viewport landscape even when its thumbnail fails.
                if (kind !== 'video') {
                    open.classList.remove('is-landscape', 'is-portrait');
                    card.classList.remove('is-landscape', 'is-portrait');
                }
                thumb.classList.add('is-fallback');
                const icon = document.createElement('span');
                icon.className = 'ldd-home-discovery-thumb-icon';
                icon.textContent = kind === 'video' ? '▶' : kind === 'comic' ? '📚' : '🎮';
                thumb.appendChild(icon);
            }, { once: true });
            thumb.appendChild(image);
            // Also handle images served from cache, for which the load event may
            // have fired before this card was attached to the document.
            if (image.complete && image.naturalWidth && image.naturalHeight) applyImageOrientation();
        } else {
            const icon = document.createElement('span');
            icon.className = 'ldd-home-discovery-thumb-icon';
            icon.textContent = item.icon || (kind === 'video' ? '▶' : kind === 'comic' ? '📚' : '🎮');
            thumb.appendChild(icon);
        }

        const copy = document.createElement('span');
        copy.className = 'ldd-home-discovery-copy';
        const kicker = document.createElement('small');
        kicker.className = 'ldd-home-discovery-kind';
        kicker.textContent = label;
        const title = document.createElement('strong');
        title.className = 'ldd-home-discovery-title';
        title.textContent = item.title;
        const description = document.createElement('small');
        description.className = 'ldd-home-discovery-description';
        description.textContent = item.description || '';
        copy.append(kicker, title, description);

        // Apply the centering directly to the live nodes as well as through CSS.
        // This avoids later theme/layout rules forcing the landscape copy back left.
        alignLandscapeCopy = function (naturalWidth, naturalHeight) {
            // Landscape art changes only the internal arrangement, never the
            // discovery card's fixed outer frame. The image fills its viewport
            // with cover, so slight edge cropping is intentional.
            card.style.setProperty('display', 'block', 'important');
            card.style.setProperty('box-sizing', 'border-box', 'important');
            card.style.setProperty('padding', '0', 'important');
            card.style.setProperty('margin', '0', 'important');
            card.style.setProperty('width', '100%', 'important');
            card.style.setProperty('max-width', '100%', 'important');
            card.style.setProperty('grid-template-columns', 'none', 'important');
            card.style.setProperty('grid-template-rows', 'none', 'important');
            open.style.setProperty('display', 'flex', 'important');
            open.style.setProperty('flex-direction', 'column', 'important');
            open.style.setProperty('align-items', 'stretch', 'important');
            open.style.setProperty('justify-content', 'flex-start', 'important');
            open.style.setProperty('gap', '6px', 'important');
            open.style.setProperty('padding', '0', 'important');
            open.style.setProperty('margin', '0', 'important');
            open.style.setProperty('border', '0', 'important');
            open.style.setProperty('width', '100%', 'important');
            open.style.setProperty('height', '100%', 'important');
            open.style.setProperty('min-height', '0', 'important');
            open.style.setProperty('max-width', '100%', 'important');
            open.style.setProperty('min-width', '0', 'important');
            open.style.setProperty('box-sizing', 'border-box', 'important');
            thumb.style.setProperty('display', 'block', 'important');
            thumb.style.setProperty('box-sizing', 'border-box', 'important');
            thumb.style.setProperty('padding', '0', 'important');
            thumb.style.setProperty('margin', '0', 'important');
            thumb.style.setProperty('border-radius', '13px 13px 0 0', 'important');
            thumb.style.setProperty('flex', '1 1 0%', 'important');
            thumb.style.setProperty('width', '100%', 'important');
            thumb.style.setProperty('height', '0', 'important');
            thumb.style.setProperty('aspect-ratio', 'auto', 'important');
            thumb.style.setProperty('max-width', '100%', 'important');
            thumb.style.setProperty('max-height', '100%', 'important');
            thumb.style.setProperty('min-width', '0', 'important');
            thumb.style.setProperty('min-height', '0', 'important');
            const landscapeImage = thumb.querySelector('img');
            if (landscapeImage) {
                landscapeImage.style.setProperty('display', 'block', 'important');
                landscapeImage.style.setProperty('width', '100%', 'important');
                landscapeImage.style.setProperty('height', '100%', 'important');
                landscapeImage.style.setProperty('max-width', 'none', 'important');
                landscapeImage.style.setProperty('max-height', 'none', 'important');
                landscapeImage.style.setProperty('object-fit', 'cover', 'important');
                landscapeImage.style.setProperty('object-position', 'center center', 'important');
            }
            copy.style.setProperty('flex', '0 0 auto', 'important');
            copy.style.setProperty('align-self', 'stretch', 'important');
            copy.style.setProperty('display', 'flex', 'important');
            copy.style.setProperty('flex-direction', 'column', 'important');
            copy.style.setProperty('align-items', 'center', 'important');
            copy.style.setProperty('justify-content', 'center', 'important');
            copy.style.setProperty('text-align', 'center', 'important');
            copy.style.setProperty('width', '100%', 'important');
            copy.style.setProperty('max-width', '100%', 'important');
            copy.style.setProperty('box-sizing', 'border-box', 'important');
            copy.style.setProperty('padding', '0 9px 9px', 'important');
            [kicker, title, description].forEach(function (node) {
                node.style.setProperty('display', 'block', 'important');
                node.style.setProperty('width', '100%', 'important');
                node.style.setProperty('max-width', '100%', 'important');
                node.style.setProperty('text-align', 'center', 'important');
                node.style.setProperty('box-sizing', 'border-box', 'important');
            });
        };
        if (open.classList.contains('is-landscape')) {
            const cachedImage = thumb.querySelector('img');
            alignLandscapeCopy(cachedImage?.naturalWidth || 0, cachedImage?.naturalHeight || 0);
        }

        open.append(thumb, copy);
        if (!item.disabled) open.addEventListener('click', function () { openHomeDiscoveryItem(item); });
        card.append(open);
        return card;
    }

    function makeHomeDiscoveryArrow() {
        const arrow = document.createElement('button');
        arrow.type = 'button';
        arrow.className = 'ldd-home-discovery-arrow';
        arrow.textContent = '›';
        arrow.setAttribute('aria-label', 'Chuyển sang mục khám phá tiếp theo');
        arrow.dataset.discoveryAction = 'next';
        return arrow;
    }

    function moveHomeDiscovery(section, direction, animate) {
        if (!section || !section.isConnected) return;
        const currentKind = homeDiscoveryKinds[homeDiscoverySlideIndex % homeDiscoveryKinds.length];
        const currentPool = homeDiscoveryPools[currentKind] || [];
        if (currentPool.length > 1) {
            homeDiscoveryIndices[currentKind] = ((Number(homeDiscoveryIndices[currentKind]) || 0) + 1) % currentPool.length;
        }
        const count = homeDiscoveryKinds.length;
        homeDiscoverySlideIndex = (homeDiscoverySlideIndex + direction + count) % count;
        paintHomeDiscovery(section, animate !== false, direction);
    }

    function bindHomeDiscoverySwipe(section, list) {
        if (!section || !list || section.dataset.discoverySwipeBound === '1') return;
        section.dataset.discoverySwipeBound = '1';
        let pointerStart = null;
        let suppressClickUntil = 0;

        // Delegate from the stable section so the arrow keeps working after every
        // slide replacement; the active card itself is deliberately recreated.
        section.addEventListener('click', function (event) {
            const target = event.target;
            const arrow = target && typeof target.closest === 'function'
                ? target.closest('.ldd-home-discovery-arrow') : null;
            if (Date.now() <= suppressClickUntil) {
                event.preventDefault();
                event.stopPropagation();
                if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
                return;
            }
            if (!arrow || !section.contains(arrow)) return;
            event.preventDefault();
            event.stopPropagation();
            if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
            moveHomeDiscovery(section, 1);
        }, true);

        list.addEventListener('pointerdown', function (event) {
            if (event.button !== undefined && event.button !== 0) return;
            const target = event.target;
            const arrow = target && typeof target.closest === 'function'
                ? target.closest('.ldd-home-discovery-arrow') : null;
            const open = target && typeof target.closest === 'function'
                ? target.closest('.ldd-home-discovery-open') : null;
            if (arrow || !open) return;
            pointerStart = {
                x: event.clientX,
                y: event.clientY,
                pointerId: event.pointerId,
                dragging: false
            };
        });

        list.addEventListener('pointermove', function (event) {
            if (!pointerStart || (pointerStart.pointerId !== undefined && event.pointerId !== pointerStart.pointerId)) return;
            const deltaX = event.clientX - pointerStart.x;
            const deltaY = event.clientY - pointerStart.y;
            if (!pointerStart.dragging) {
                if (Math.abs(deltaX) < 10 || Math.abs(deltaX) < Math.abs(deltaY) * 1.05) return;
                pointerStart.dragging = true;
                section.classList.add('is-dragging');
                if (typeof list.setPointerCapture === 'function' && event.pointerId !== undefined) {
                    try { list.setPointerCapture(event.pointerId); } catch (error) {}
                }
            }
            if (event.cancelable) event.preventDefault();
            const activeCard = list.querySelector('.ldd-home-discovery-slide');
            if (!activeCard) return;
            const dragX = Math.max(-110, Math.min(110, deltaX));
            activeCard.style.setProperty('transition', 'none', 'important');
            activeCard.style.setProperty('transform', 'translateX(' + dragX + 'px)', 'important');
            activeCard.style.setProperty('opacity', String(Math.max(.7, 1 - Math.abs(dragX) / 360)), 'important');
        });

        list.addEventListener('pointerup', function (event) {
            if (!pointerStart || (pointerStart.pointerId !== undefined && event.pointerId !== pointerStart.pointerId)) return;
            const start = pointerStart;
            const deltaX = event.clientX - start.x;
            const deltaY = event.clientY - start.y;
            const activeCard = list.querySelector('.ldd-home-discovery-slide');
            if (activeCard) {
                activeCard.style.removeProperty('transition');
                activeCard.style.removeProperty('transform');
                activeCard.style.removeProperty('opacity');
            }
            pointerStart = null;
            section.classList.remove('is-dragging');
            if (!start.dragging || Math.abs(deltaX) < 42 || Math.abs(deltaX) < Math.abs(deltaY) * 1.15) return;
            if (event.cancelable) event.preventDefault();
            suppressClickUntil = Date.now() + 500;
            moveHomeDiscovery(section, deltaX < 0 ? 1 : -1);
        });

        function cancelPointer(event) {
            if (pointerStart && event && pointerStart.pointerId !== undefined &&
                event.pointerId !== undefined && event.pointerId !== pointerStart.pointerId) return;
            const activeCard = list.querySelector('.ldd-home-discovery-slide');
            if (activeCard) {
                activeCard.style.removeProperty('transition');
                activeCard.style.removeProperty('transform');
                activeCard.style.removeProperty('opacity');
            }
            pointerStart = null;
            section.classList.remove('is-dragging');
        }
        list.addEventListener('pointercancel', cancelPointer);
        list.addEventListener('lostpointercapture', cancelPointer);
    }

    function paintHomeDiscovery(section, animate, direction) {
        if (!section || !section.isConnected) return;
        const list = section.querySelector('.ldd-home-discovery-list');
        if (!list) return;

        const kind = homeDiscoveryKinds[homeDiscoverySlideIndex % homeDiscoveryKinds.length];
        const slide = document.createElement('div');
        slide.className = 'ldd-home-discovery-slide';
        slide.dataset.discoveryKind = kind;
        slide.setAttribute('role', 'group');
        slide.setAttribute('aria-label', homeDiscoveryLabels[kind] + ' · một gợi ý');

        const selected = homeDiscoverySelectedItems(kind)[0];
        slide.append(makeHomeDiscoveryCard(kind, homeDiscoveryLabels[kind], selected), makeHomeDiscoveryArrow());

        if (animate) {
            const reducedMotion = window.matchMedia
                && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (!reducedMotion) slide.classList.add(direction < 0 ? 'is-enter-from-left' : 'is-enter-from-right');
        }
        list.replaceChildren(slide);

        if (animate) {
            requestAnimationFrame(function () {
                requestAnimationFrame(function () { slide.classList.add('is-visible'); });
            });
        } else {
            slide.classList.add('is-visible');
        }
    }

    function paintAllHomeDiscovery() {
        document.querySelectorAll('#tab-trang-chu .ldd-home-discovery').forEach(function (section) {
            paintHomeDiscovery(section, false);
        });
    }

    function startHomeDiscoveryAutoSlide(section) {
        if (homeDiscoveryTimer) clearInterval(homeDiscoveryTimer);

        homeDiscoveryTimer = setInterval(function () {
            const homeTab = document.getElementById('tab-trang-chu');
            // Resolve the live section on every tick. The dashboard may rebuild its
            // cards after a progress refresh; an old detached node must not kill rotation.
            const liveSection = document.querySelector('#tab-trang-chu .ldd-home-discovery');
            const target = liveSection && liveSection.isConnected ? liveSection : section;
            if (!target || !target.isConnected) return;

            const homeIsVisible = !!(
                homeTab
                && homeTab.classList.contains('active')
                && homeTab.getClientRects().length
                && target.getClientRects().length
            );
            // Do not pause just because the mouse is resting over the card. This was
            // making the carousel appear frozen during ordinary desktop use.
            const keyboardInteractionPaused = target.contains(document.activeElement);
            if (document.hidden || !homeIsVisible || keyboardInteractionPaused) return;

            // Reduced-motion preference disables the transition, not the content cycle.
            const reducedMotion = window.matchMedia
                && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            moveHomeDiscovery(target, 1, !reducedMotion);
        }, 5500);
    }

    function buildHomeDiscovery() {
        const section = document.createElement('section');
        section.className = 'ldd-home-discovery';
        section.setAttribute('aria-label', 'Gợi ý giải trí');

        const heading = document.createElement('div');
        heading.className = 'ldd-home-discovery-heading';
        const title = document.createElement('h3');
        title.textContent = 'Khám phá giải trí';
        heading.append(title);

        const list = document.createElement('div');
        list.className = 'ldd-home-discovery-list';
        list.setAttribute('aria-live', 'polite');
        list.setAttribute('aria-label', 'Nội dung giải trí được gợi ý');

        section.append(heading, list);
        bindHomeDiscoverySwipe(section, list);
        paintHomeDiscovery(section, false, 1);
        startHomeDiscoveryAutoSlide(section);

        loadHomeDiscoveryPools().then(function () {
            homeDiscoveryPools.game = homeDiscoveryGameItems();
            paintAllHomeDiscovery();
        });

        const gameGrid = document.getElementById('entertainment-games-grid');
        if (gameGrid && !gameGrid.dataset.homeDiscoveryObserved) {
            gameGrid.dataset.homeDiscoveryObserved = '1';
            const observer = new MutationObserver(function () {
                homeDiscoveryPools.game = homeDiscoveryGameItems();
                paintAllHomeDiscovery();
            });
            observer.observe(gameGrid, { childList: true });
        }
        return section;
    }

    function renderToday(state) {
        const host = ensureTodayHost();
        if (!host) return;
        if (!getToken() || !state) {
            delete host.dataset.tasksSignature;
            host.innerHTML = getToken() ? '<div class="ldd-today-loading">Đang tải việc học hôm nay…</div>' : '<div class="ldd-today-loading">Đăng nhập để xem nhiệm vụ hôm nay.</div>';
            return;
        }

        const progressMap = new Map((state.vocabProgress || []).map(function (r) { return [String(r.vocab_id), r]; }));
        let unpronounced = 0, poor = 0;
        (state.vocab || []).forEach(function (v) {
            const p = progressMap.get(String(v.id));
            if (!p || !p.pron_first_checked) unpronounced += 1;
            else if (Number(p.pron_score || 0) < VOCAB_POOR_THRESHOLD) poor += 1;
        });

        const readIds = new Set((state.reads || []).map(function (r) { return String(r.article_id); }));
        const unreadArticles = (state.articles || []).filter(function (a) { return !readIds.has(String(a.id)); }).length;
        const readToday = (state.reads || []).some(function (r) { return String(r.read_at || '').slice(0, 10) === state.day; });
        const conjDoneToday = (state.conjToday || []).length > 0;
        const podcastDoneToday = !!state.podcastCompletedToday;

        const activeTasks = [];
        const completedTasks = [];

        function place(item, done) {
            if (done && !item.count) return;
            if (done) completedTasks.push(item);
            else activeTasks.push(item);
        }

        place(
            dailyTask('vocab-poor', '🎯', 'Tập lại phát âm',
                Math.min(DAILY_POOR_TARGET, poor), 'từ',
                'Ưu tiên từ có điểm phát âm gần nhất dưới 60%'),
            poor <= 0
        );

        place(
            dailyTask('vocab-unpronounced', '🎤', 'Từ chưa phát âm',
                Math.min(DAILY_UNPRONOUNCED_TARGET, unpronounced), 'từ',
                'Hoàn thành tối đa 10 từ trong hôm nay'),
            unpronounced <= 0
        );

        place(
            dailyTask('ipa', '🔤', 'Luyện phiên âm IPA',
                Math.min(DAILY_IPA_TARGET, state.ipaUnrecorded || 0), 'âm',
                'Mỗi ngày luyện tối đa 5 âm chưa ghi âm'),
            (state.ipaUnrecorded || 0) <= 0
        );

        if (unreadArticles > 0 || readToday) {
            place(
                dailyTask('news', '📰', 'Đọc bài báo', 1, 'bài',
                    readToday ? 'Đã đọc bài hôm nay' : 'Đọc 1 bài là hoàn thành'),
                readToday
            );
        }

        if (state.customTestCount > 0) {
            activeTasks.push(dailyTask('tests', '📝', 'Bài kiểm tra được giao',
                state.customTestCount, 'bài', 'Mở danh sách bài cần làm'));
        }

        if (state.vocabTestPending) {
            activeTasks.push(dailyTask('vocabtest', '📒', 'Kiểm tra từ vựng',
                1, 'bài', 'Bài kiểm tra đang sẵn sàng'));
        }

        place(
            dailyTask('conj', '🔗', 'Luyện tập liên từ', 1, 'lượt',
                conjDoneToday ? 'Đã hoàn thành lượt luyện hôm nay' : 'Hoàn thành 1 lượt hôm nay'),
            conjDoneToday
        );

        if (state.podcastIncomplete > 0 || podcastDoneToday) {
            place(
                dailyTask('podcast', '🎧', 'Nghe Podcast', 1, 'bài',
                    podcastDoneToday ? 'Đã hoàn thành Giai đoạn 1 hôm nay' : 'Hoàn thành Giai đoạn 1 của 1 bài'),
                podcastDoneToday
            );
        }

        const progress = dailyProgress(state, activeTasks, completedTasks, { 'vocab-poor': poor, 'vocab-unpronounced': unpronounced, ipa: state.ipaUnrecorded || 0 });
        const days = activityWeek(state, new Date());
        const priority = activeTasks.find(item => item.target === 'tests')
            || activeTasks.find(item => item.target === 'vocabtest')
            || activeTasks[0];
        const signature = JSON.stringify([activeTasks, completedTasks, days, days.streakCount, progress]);
        if (host.dataset.tasksSignature === signature) return;
        host.dataset.tasksSignature = signature;
        host.innerHTML = '';

        const overview = document.createElement('div');
        overview.className = 'ldd-study-overview';
        // Weekly activity sits above the daily task; entertainment suggestions
        // occupy the desktop right column without replacing real learning data.
        const nextTaskCard = buildNextTask(priority, progress);
        // Keep the original owl, progress ring and message together inside today's task card.
        overview.appendChild(buildStudyWeek(days));
        overview.appendChild(nextTaskCard);
        overview.appendChild(buildHomeDiscovery());
        host.appendChild(overview);

        const activeGrid = document.createElement('div');
        activeGrid.className = 'ldd-today-primary ldd-today-mission-grid';
        if (!activeTasks.length) {
            activeGrid.innerHTML = '<div class="ldd-today-all-done">✓ Không còn nhiệm vụ nào đang chờ.</div>';
        } else {
            activeTasks.filter(item => item !== priority).forEach(function (item) {
                activeGrid.appendChild(buildMissionCard(item, false));
            });
        }
        if (activeGrid.childElementCount) {
            host.appendChild(activeGrid);
        }

        if (completedTasks.length) {
            const completedWrap = document.createElement('div');
            completedWrap.className = 'ldd-today-completed-wrap';

            const heading = document.createElement('div');
            heading.className = 'ldd-today-completed-title';
            heading.innerHTML = '<span>Đã hoàn thành</span><small>' + completedTasks.length + ' đầu việc</small>';
            completedWrap.appendChild(heading);

            const completedGrid = document.createElement('div');
            completedGrid.className = 'ldd-today-mission-grid ldd-today-completed-grid';
            completedTasks.forEach(function (item) {
                completedGrid.appendChild(buildMissionCard(item, true));
            });
            completedWrap.appendChild(completedGrid);
            host.appendChild(completedWrap);
        }
    }

    function buildMissionCard(item, done) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ldd-daily-mission' + (done ? ' is-done' : '');
        button.dataset.todayTarget = item.target;
        if (!done) button.setAttribute('aria-label', item.title + '. ' + dailyRequirement(item) + '. Hoàn thành để tăng 1 việc.');
        button.innerHTML =
            '<span class="ldd-daily-mission-icon"></span>' +
            '<span class="ldd-daily-mission-copy"><strong></strong><small></small></span>' +
            '<span class="ldd-daily-mission-goal"></span>' +
            '<span class="ldd-daily-mission-arrow">→</span>';

        button.querySelector('.ldd-daily-mission-icon').textContent = item.icon;
        button.querySelector('strong').textContent = item.title;
        button.querySelector('small').textContent = done ? 'Đã tính vào tiến độ hôm nay' : dailyRequirement(item);
        button.querySelector('.ldd-daily-mission-goal').textContent = done
            ? '✓ Xong'
            : item.count + ' ' + item.unit;
        button.addEventListener('click', function () { navigateToday(item.target); });
        return button;
    }

    function dailyTask(target, icon, title, count, unit, note) {
        return {
            target: target,
            icon: icon,
            title: title,
            count: count,
            unit: unit,
            note: note
        };
    }

    function task(target, icon, title, count, note) { return { target: target, icon: icon, title: title, count: count, note: note }; }

    function navigateToday(target) {
        if (target === 'ipa') return navigateAndAct('tab-phien-am', function () { scrollToEl(document.querySelector('.ipa-chart')); });
        if (target === 'news') return navigateAndAct('tab-tu-vung', function () { openVocabFolder('news-folder-card'); });
        if (target === 'tests') return navigateAndAct('tab-kiem-tra', function () { openTestFolder('ctest-folder-card'); });
        if (target === 'conj') return navigateAndAct('tab-tu-vung', function () { openVocabFolder('conj-folder-card'); });
        if (target === 'vocabtest') return navigateAndAct('tab-kiem-tra', function () { openTestFolder('vocab-test-folder'); });
        if (target === 'podcast') return navigateAndAct('tab-tu-vung', function () { openVocabFolder('podcast-folder-card'); });
        if (target === 'vocab-unpronounced') return openVocabFilter('unpronounced');
        if (target === 'vocab-poor') return openVocabFilter('poor');
    }

    function navigateAndAct(tab, action) {
        if (window.LDDNavigation && window.LDDNavigation.goToTab) window.LDDNavigation.goToTab(tab);
        else {
            const btn = document.querySelector('.main-tab-btn[data-main-target="' + tab + '"]');
            if (btn) btn.click();
        }
        setTimeout(action, 180);
    }
    function clickEl(selector) { const el = document.querySelector(selector); if (el) el.click(); }
    function openVocabFolder(cardId) {
        if (window.LDDVocabNavigation && typeof window.LDDVocabNavigation.openFolder === 'function') {
            if (window.LDDVocabNavigation.openFolder(cardId)) return true;
        }
        const card = document.getElementById(cardId);
        if (card) { card.click(); return true; }
        return false;
    }
    function openTestFolder(cardId) {
        if (window.LDDTestNavigation && typeof window.LDDTestNavigation.openFolder === 'function') {
            if (window.LDDTestNavigation.openFolder(cardId)) return true;
        }
        const card = document.getElementById(cardId);
        if (card) { card.click(); return true; }
        return false;
    }
    function scrollToEl(el) { if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

    function openVocabFilter(filter) {
        navigateAndAct('tab-tu-vung', function () {
            openVocabFolder('myvocab-folder-card');
            setTimeout(function () {
                installVocabPoorFilter();
                if (filter === 'poor') {
                    const btn = document.querySelector('[data-ldd-vocab-filter="poor"]');
                    if (btn) btn.click();
                } else {
                    const btn = document.querySelector('[data-vocab-filter="unpronounced"]');
                    if (btn) btn.click();
                }
                scrollToEl(document.querySelector('.ldd-myvocab-filters'));
            }, 220);
        });
    }

    function installVocabPoorFilter() {
        const toolbar = document.querySelector('.ldd-myvocab-filters');
        const list = document.getElementById('myvocab-list');
        if (!toolbar || !list) return;
        let btn = toolbar.querySelector('[data-ldd-vocab-filter="poor"]');
        if (!btn) {
            btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ldd-myvocab-filter ldd-vocab-poor-filter';
            btn.dataset.lddVocabFilter = 'poor';
            btn.innerHTML = '🎯 Phát âm &lt;60% <span data-ldd-poor-count>0</span>';
            toolbar.appendChild(btn);
            btn.addEventListener('click', function () {
                toolbar.querySelectorAll('.ldd-myvocab-filter').forEach(function (b) { b.classList.toggle('is-active', b === btn); b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
                list.dataset.lddPoorActive = '1';
                applyPoorFilter(list, toolbar);
            });
            toolbar.addEventListener('click', function (e) {
                if (e.target.closest('[data-ldd-vocab-filter="poor"]')) return;
                if (e.target.closest('[data-vocab-filter]')) {
                    delete list.dataset.lddPoorActive;
                    setTimeout(function () { applyPoorFilter(list, toolbar); }, 0);
                }
            });
            new MutationObserver(function () { setTimeout(function () { applyPoorFilter(list, toolbar); }, 0); }).observe(list, { childList: true, subtree: true });
        }
        applyPoorFilter(list, toolbar);
    }

    function applyPoorFilter(list, toolbar) {
        const items = Array.from(list.querySelectorAll('.myvocab-item'));
        let count = 0;
        items.forEach(function (item) {
            const badge = item.querySelector('.myvocab-pron-badge');
            const m = badge && String(badge.textContent || '').match(/(\d+(?:\.\d+)?)\s*%/);
            const isPoor = !!m && Number(m[1]) < VOCAB_POOR_THRESHOLD;
            if (isPoor) count += 1;
            if (list.dataset.lddPoorActive === '1') {
                item.hidden = !isPoor;
                item.classList.toggle('ldd-myvocab-filtered-out', !isPoor);
            }
        });
        const out = toolbar.querySelector('[data-ldd-poor-count]');
        if (out) out.textContent = String(count);
    }

    function bindDeepLinkHelpers() {
        document.addEventListener('click', function (e) {
            const card = e.target.closest('#podcast-grid .folder-card[data-id]');
            if (card) currentPodcastId = String(card.dataset.id);
        }, true);
    }

    function watchPodcastStageOne() {
        const stage2 = document.getElementById('podcast-stage2-btn');
        if (!stage2) return;
        const inspect = function () {
            if (!currentPodcastId || stage2.classList.contains('pod-stage-locked')) return;
            // Completion is persisted by the Podcast progress module after server verification.
            queueRefresh(250);
        };
        new MutationObserver(inspect).observe(stage2, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });
        inspect();
    }

    function decoratePodcastCards(state) {
        if (!state || !state.podcastInfo) return;
        document.querySelectorAll('#podcast-grid .folder-card[data-id]').forEach(function (card) {
            const info = state.podcastInfo[String(card.dataset.id)];
            const done = !!(info && info.complete);
            card.classList.toggle('ldd-podcast-stage1-complete', done);
            let badge = card.querySelector('.ldd-podcast-complete-badge');
            if (done && !badge) {
                badge = document.createElement('span');
                badge.className = 'ldd-podcast-complete-badge';
                badge.textContent = '✓ Giai đoạn 1';
                card.appendChild(badge);
            } else if (!done && badge) badge.remove();
        });
    }

    function ensureLivePanel() {
        const dashboard = document.querySelector('#tab-trang-chu .ldd-home-dashboard');
        if (!dashboard) return null;
        let panel = dashboard.querySelector('#ldd-home-live-panel') || document.getElementById('ldd-home-live-panel');
        if (panel && !dashboard.contains(panel)) dashboard.appendChild(panel);
        if (panel) return panel;
        panel = document.createElement('section');
        panel.id = 'ldd-home-live-panel';
        panel.className = 'ldd-home-live-panel';
        panel.innerHTML =
            '<div class="ldd-home-live-card"><div class="ldd-home-live-head"><div><span class="ldd-home-live-kicker">Sắp tới</span><h3>⏱ Reset & mở khóa</h3></div><span class="ldd-home-live-note">Realtime</span></div><div id="ldd-home-timer-list" class="ldd-home-timer-list"><p class="ldd-home-live-empty">Đang tải...</p></div></div>' +
            '<div class="ldd-home-live-card"><div class="ldd-home-live-head"><div><span class="ldd-home-live-kicker">Thi đua</span><h3>🔥 Bảng xếp hạng chăm chỉ</h3></div><span class="ldd-home-live-note">Top 5</span></div><div id="ldd-home-leaderboard" class="ldd-home-leaderboard"><p class="ldd-home-live-empty">Đang tải...</p></div></div>';
        dashboard.appendChild(panel);
        return panel;
    }

    function renderLive(state) {
        const panel = ensureLivePanel();
        if (!panel) return;
        const timerHost = panel.querySelector('#ldd-home-timer-list');
        const rankHost = panel.querySelector('#ldd-home-leaderboard');
        if (!state) {
            timerHost.innerHTML = '<p class="ldd-home-live-empty">Đăng nhập để xem countdown.</p>';
            delete rankHost.dataset.rankSignature;
            rankHost.innerHTML = '<p class="ldd-home-live-empty">Đăng nhập để xem bảng xếp hạng.</p>';
            return;
        }
        if (window.LDDStudentGrade && window.LDDStudentGrade.renderHomeTimers) {
            window.LDDStudentGrade.renderHomeTimers(state);
        } else {
            renderCountdowns(timerHost, buildCountdowns(state));
        }
        renderRank(rankHost, state.rank || []);
    }

    function buildCountdowns(state) {
        const now = Date.now(), items = [];
        const grade = assignedGrade();
        (state.kid || []).forEach(function (r) {
            const t = resetTarget(r.completed_at, r.times_completed);
            if (t && t > now) items.push({ title: 'Vận dụng · ' + prettyKey(r.topic_key), note: 'Reset tiến độ sau', target: t, kind: 'reset' });
        });
        (state.thcs || []).forEach(function (r) {
            if (!grade || !r.completed || Number(r.grade) !== grade) return;
            const t = resetTarget(r.completed_at, r.times_completed);
            if (t) items.push({ title: 'Từ vựng THCS/THPT · Lớp ' + r.grade + ' · ' + unitLabel(r.unit_id), note: t <= now ? 'Đã reset · cần ôn lại Unit' : 'Thời gian còn lại trước khi reset', target: t, kind: 'reset', scope: 'thcs' });
        });
        const vt = (state.vocabTests || [])[0];
        if (vt && vt.status !== 'pending' && vt.created_at) {
            const t = Date.parse(vt.created_at) + 2 * DAY_MS;
            if (t > now) items.push({ title: 'Kiểm tra từ vựng', note: 'Bài tiếp theo mở sau', target: t, kind: 'unlock' });
        }
        if ((state.conjToday || []).length >= 2) {
            const d = new Date();
            const t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
            items.push({ title: 'Luyện tập Liên từ', note: 'Reset lượt sau', target: t, kind: 'reset' });
        }
        items.sort(function (a, b) { return a.target - b.target; });
        const units = items.filter(function (item) { return item.scope === 'thcs'; });
        const other = items.filter(function (item) { return item.scope !== 'thcs'; });
        return units.concat(other.slice(0, Math.max(0, 8 - units.length)));
    }

    function resetTarget(at, times) {
        const n = Number(times || 0);
        const days = n === 1 ? 7 : (n === 2 ? 14 : null);
        const start = Date.parse(at || '');
        return days && Number.isFinite(start) ? start + days * DAY_MS : null;
    }
    function assignedGrade() {
        try {
            const grade = window.LDDStudentGrade && Number(window.LDDStudentGrade.getGrade());
            return Number.isInteger(grade) && grade >= 1 && grade <= 12 ? grade : null;
        } catch (e) { return null; }
    }
    function unitLabel(value) {
        const match = String(value == null ? '' : value).match(/(\d+)(?!.*\d)/);
        return match ? 'Unit ' + Number(match[1]) : String(value || 'Unit');
    }
    function prettyKey(key) { return String(key || 'Chủ đề').replace(/[-_]+/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }

    function renderCountdowns(host, items) {
        if (!host) return;

        // Reconcile countdown rows instead of clearing the whole host.
        // The THCS reset module owns .ldd-thcs-vocab-reset-ready rows; keeping
        // those nodes intact prevents the two modules from removing/re-adding
        // each other's content on every dashboard refresh.
        const existing = new Map();
        host.querySelectorAll('[data-ldd-live-countdown="1"]').forEach(function (row) {
            existing.set(row.dataset.countdownKey || '', row);
        });

        const used = new Set();
        items.forEach(function (item) {
            const key = String(item.kind || '') + '|' + String(item.title || '');
            let row = existing.get(key);
            if (!row) {
                row = document.createElement('div');
                row.className = 'ldd-home-timer-row';
                row.dataset.lddLiveCountdown = '1';
                row.dataset.countdownKey = key;
                row.innerHTML = '<span class="ldd-home-timer-icon"></span><span class="ldd-home-timer-copy"><strong></strong><small></small></span><span class="ldd-home-timer-value" data-countdown></span>';
            }

            row.dataset.targetMs = String(item.target);
            row.dataset.timerKind = item.kind || '';
            row.querySelector('.ldd-home-timer-icon').textContent = item.kind === 'reset' ? '↻' : '🔒';
            row.querySelector('strong').textContent = item.title;
            row.querySelector('small').textContent = item.note;
            host.appendChild(row);
            used.add(key);
        });

        existing.forEach(function (row, key) {
            if (!used.has(key)) row.remove();
        });

        const hasReadyRows = !!host.querySelector('.ldd-thcs-vocab-reset-ready');
        let empty = host.querySelector(':scope > .ldd-home-live-empty');
        if (items.length || hasReadyRows) {
            if (empty) empty.remove();
        } else if (!empty) {
            empty = document.createElement('p');
            empty.className = 'ldd-home-live-empty';
            empty.textContent = 'Hiện chưa có mục nào đang chờ reset hoặc mở theo thời gian.';
            host.appendChild(empty);
        }

        tickCountdowns();
    }

    function tickCountdowns() {
        if (document.hidden) return;
        document.querySelectorAll('#tab-trang-chu [data-target-ms] [data-countdown]').forEach(function (out) {
            const row = out.closest('[data-target-ms]');
            if (!row) return;
            const diff = Number(row.dataset.targetMs) - Date.now();
            const nextText = diff > 0 ? formatDuration(diff) : 'Đã tới hạn';
            // Avoid needless text mutations/layout work when another refresh
            // calls tickCountdowns() inside the same second.
            if (out.textContent !== nextText) out.textContent = nextText;
            row.classList.toggle('is-soon', diff > 0 && diff < 3600000);
        });
    }
    function formatDuration(ms) {
        let s = Math.max(0, Math.floor(ms / 1000));
        const d = Math.floor(s / 86400); s %= 86400;
        const h = Math.floor(s / 3600); s %= 3600;
        const m = Math.floor(s / 60); const sec = s % 60;
        return (d ? d + ' ngày ' : '') + pad(h) + ':' + pad(m) + ':' + pad(sec);
    }
    function pad(n) { return String(n).padStart(2, '0'); }

    function makeRankEntry(row, rank, me) {
        const userIdValue = String(row.user_id || '');
        const name = String(row.display_name || 'Học viên');
        const isMe = me && userIdValue === String(me);
        const item = document.createElement('div');
        item.className = 'ldd-home-rank-row ldd-home-rank-list-row' +
            (isMe ? ' is-me' : '');
        item.dataset.userId = userIdValue;
        item.dataset.rank = String(rank);
        item.setAttribute('aria-label', 'Hạng ' + rank + ': ' + name);

        const avatar = document.createElement('span');
        avatar.className = 'ldd-home-rank-avatar';
        const fallback = document.createElement('span');
        fallback.className = 'ldd-home-rank-fallback';
        fallback.textContent = name.trim() ? name.trim()[0].toUpperCase() : '?';
        avatar.appendChild(fallback);

        const profileAvatarUrl = String(row.avatar_url || '').trim();
        const defaultAvatarUrl = 'assets/shop/avatars/avatar-study.svg';
        const img = document.createElement('img');
        let usingDefaultAvatar = !profileAvatarUrl;
        img.className = usingDefaultAvatar ? 'ldd-home-rank-avatar-default' : 'ldd-home-rank-avatar-image';
        img.src = profileAvatarUrl || defaultAvatarUrl;
        img.alt = '';
        img.loading = 'lazy';
        img.onerror = function () {
            if (usingDefaultAvatar) {
                img.remove();
                fallback.hidden = false;
                return;
            }
            usingDefaultAvatar = true;
            img.classList.remove('ldd-home-rank-avatar-image');
            img.classList.add('ldd-home-rank-avatar-default');
            img.src = defaultAvatarUrl;
        };
        avatar.insertBefore(img, fallback);
        fallback.hidden = true;

        const pos = document.createElement('span');
        pos.className = 'ldd-home-rank-pos';
        pos.textContent = String(rank);

        const nameNode = document.createElement('span');
        nameNode.className = 'ldd-home-rank-name';
        nameNode.textContent = name + (isMe ? ' (Bạn)' : '');

        const score = document.createElement('strong');
        score.className = 'ldd-home-rank-score';
        score.textContent = Math.round(Number(row.diligence_score || 0)) + ' điểm';

        const profile = document.createElement('div');
        profile.className = 'ldd-home-rank-profile';
        profile.appendChild(avatar);
        profile.appendChild(nameNode);

        item.append(pos, profile, score);
        return item;
    }

    function renderRank(host, rows) {
        const rankRows = Array.isArray(rows) ? rows.slice(0, 5) : [];
        const signature = JSON.stringify([userId(), rankRows]);
        if (host.dataset.rankSignature === signature) return;
        host.dataset.rankSignature = signature;
        // Keep the complete Top 5 source for equipped avatar/frame cosmetics.
        host._lddRankRows = rankRows;
        host.innerHTML = '';
        if (!rankRows.length) {
            host.innerHTML = '<p class="ldd-home-live-empty">Chưa có dữ liệu xếp hạng.</p>';
            return;
        }

        const me = userId();
        const list = document.createElement('div');
        list.className = 'ldd-home-rank-list';
        list.setAttribute('aria-label', 'Bảng xếp hạng chăm chỉ Top 5');
        rankRows.forEach(function (row, index) {
            list.appendChild(makeRankEntry(row, index + 1, me));
        });
        host.appendChild(list);

        applyLeaderboardCosmetics(host, host._lddRankRows);
    }

    function applyLeaderboardCosmetics(host, rows) {
        const shop = window.LDDRewardShop;
        if (!shop || typeof shop.applyLeaderboardLooks !== 'function') return;
        Promise.resolve(shop.applyLeaderboardLooks(host, rows)).catch(function () {});
    }

    function refreshAllLeaderboardCosmetics() {
        document.querySelectorAll('.ldd-home-leaderboard').forEach(function (host) {
            if (Array.isArray(host._lddRankRows)) {
                applyLeaderboardCosmetics(host, host._lddRankRows);
            }
        });
    }

    document.addEventListener('ldd:shop-ready', refreshAllLeaderboardCosmetics);
    document.addEventListener('ldd:shop-cosmetics-changed', refreshAllLeaderboardCosmetics);

    function badgeCount(el) {
        if (!el || window.getComputedStyle(el).display === 'none') return 0;
        const n = parseInt(String(el.textContent || '').replace(/\D/g, ''), 10);
        return Number.isFinite(n) ? n : (String(el.textContent || '').trim() ? 1 : 0);
    }
})();


/* Verified build: see home-rotation-and-profile-sync regression contract. */
