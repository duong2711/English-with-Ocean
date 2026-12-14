/* =============================================================
   LDD ENGLISH — FAST PROGRESS UI v2
   - Shows Podcast + Vận dụng incomplete badges immediately after login.
   - Does NOT require opening/closing either folder first.
   - Podcast Stage 1 completion updates optimistically as soon as Stage 2 unlocks.
   ============================================================= */
(function () {
    'use strict';

    const REF = 'ywqbaksmmtvwbojcgsdd';
    const API_URL = 'https://' + REF + '.supabase.co';
    const DAY = 86400000;

    let currentPodcastId = null;
    let stage2Node = null;
    let stage2WasLocked = true;
    let renderTimer = null;
    let tokenSeen = null;
    let busy = false;
    let anonKeyPromise = null;

    let podcastRows = [];
    let podcastProgress = [];
    let podcastCompletionIds = new Set();
    let podcastCompletionWrites = new Set();
    let kidRows = [];

    function ready(fn) {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
        else fn();
    }

    function getToken() {
        try {
            const raw = localStorage.getItem('sb-' + REF + '-auth-token');
            if (!raw) return null;
            const value = JSON.parse(raw);
            return value && (value.access_token ||
                (value.currentSession && value.currentSession.access_token) ||
                (Array.isArray(value) && value[0] && value[0].access_token)) || null;
        } catch (e) {
            return null;
        }
    }

    function getUserId() {
        const token = getToken();
        if (!token) return null;
        try {
            let part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
            while (part.length % 4) part += '=';
            return (JSON.parse(atob(part)) || {}).sub || null;
        } catch (e) {
            return null;
        }
    }

    /* Reuse the already-public anon key from an existing same-origin JS asset.
       This avoids duplicating credentials in this helper module. */
    function loadAnonKey() {
        if (anonKeyPromise) return anonKeyPromise;
        anonKeyPromise = fetch('ldd-thcs-vocab-reset.js?v=5', { cache: 'force-cache' })
            .then(function (r) { return r.ok ? r.text() : ''; })
            .then(function (text) {
                const match = text.match(/SUPABASE_ANON_KEY\s*=\s*['\"]([^'\"]+)['\"]/);
                return match ? match[1] : null;
            })
            .catch(function () { return null; });
        return anonKeyPromise;
    }

    async function query(table, select, params) {
        const token = getToken();
        const key = await loadAnonKey();
        if (!token || !key) return [];

        const q = new URLSearchParams();
        q.set('select', select || '*');
        Object.keys(params || {}).forEach(function (name) {
            if (params[name] !== null && params[name] !== undefined) q.set(name, params[name]);
        });

        try {
            const r = await fetch(API_URL + '/rest/v1/' + table + '?' + q.toString(), {
                headers: {
                    apikey: key,
                    Authorization: 'Bearer ' + token,
                    Accept: 'application/json'
                }
            });
            if (!r.ok) return [];
            const data = await r.json();
            return Array.isArray(data) ? data : [];
        } catch (e) {
            return [];
        }
    }

    function ensureStyle() {
        if (document.getElementById('ldd-fast-progress-style')) return;
        const style = document.createElement('style');
        style.id = 'ldd-fast-progress-style';
        style.textContent =
            '#podcast-folder-card,#kid-folder-card{position:relative}' +
            '.ldd-incomplete-number-badge{position:absolute;top:9px;right:9px;z-index:8;display:inline-flex;align-items:center;justify-content:center;min-width:25px;height:25px;padding:0 7px;border-radius:999px;background:#ef4444;color:#fff;font-size:12px;font-weight:800;line-height:1;box-shadow:0 2px 7px rgba(0,0,0,.16)}' +
            '.ldd-incomplete-number-badge.is-zero{background:#16a34a}' +
            '#podcast-grid .folder-card.ldd-podcast-stage1-complete{outline:2px solid rgba(22,163,74,.25)}' +
            '.ldd-podcast-complete-badge{display:inline-flex;align-items:center;gap:4px;margin-top:7px;padding:4px 8px;border-radius:999px;background:rgba(22,163,74,.12);color:var(--ldd-dk-ok-ink,#15803d);font-size:11px;font-weight:800}';
        document.head.appendChild(style);
    }

    function setFolderBadge(cardId, count, kind) {
        const card = document.getElementById(cardId);
        if (!card || count == null) return;

        let badge = card.querySelector('.ldd-incomplete-number-badge[data-kind="' + kind + '"]');
        if (!badge) {
            badge = document.createElement('span');
            badge.className = 'ldd-incomplete-number-badge';
            badge.dataset.kind = kind;
            card.appendChild(badge);
        }

        const n = Math.max(0, Number(count || 0));
        // Chỉ ghi khi giá trị đổi: ghi lại liên tục sẽ đánh thức chính MutationObserver
        // của file này và tạo vòng lặp vẽ lại vô tận (treo/giật trang).
        const label = n + ' mục chưa hoàn thành';
        if (badge.textContent !== String(n)) badge.textContent = String(n);
        if (badge.title !== label) badge.title = label;
        badge.classList.toggle('is-zero', n === 0);
    }

    function estimatePodcastBlankCount(pod) {
        const tools = window.LDDPodcastProgressTools;
        if (!tools || typeof tools.expectedStage1BlankCount !== 'function') return 0;
        return Number(tools.expectedStage1BlankCount(pod)) || 0;
    }

    // Count unique Stage 1 answer cells from the rows already loaded for
    // this account. Keep the count local; never call an undefined global helper.
    function podcastSavedCount(podcastId) {
        const id = String(podcastId || '');
        if (!id) return 0;
        const savedCells = new Set();
        (Array.isArray(podcastProgress) ? podcastProgress : []).forEach(function (row) {
            if (String(row.podcast_id) !== id) return;
            if (Number(row.stage == null ? 1 : row.stage) !== 1) return;
            const segmentIndex = Number(row.segment_index);
            const blankIndex = Number(row.blank_index);
            if (!Number.isInteger(segmentIndex) || segmentIndex < 0 ||
                !Number.isInteger(blankIndex) || blankIndex < 0) return;
            savedCells.add(segmentIndex + ':' + blankIndex);
        });
        return savedCells.size;
    }

    function isPodcastComplete(pod) {
        const id = String(pod && pod.id || '');
        if (!id) return false;
        const expected = estimatePodcastBlankCount(pod);
        return podcastCompletionIds.has(id) ||
            (expected > 0 && podcastSavedCount(id) >= expected) ||
            (podcastProgress || []).some(function (row) {
                return String(row.podcast_id) === id && Number(row.stage) === 2;
            });
    }

    function ensurePodcastCompleteBadge(card) {
        if (!card) return;
        card.classList.add('ldd-podcast-stage1-complete');
        let badge = card.querySelector('.ldd-podcast-complete-badge');
        if (!badge) {
            badge = document.createElement('span');
            badge.className = 'ldd-podcast-complete-badge';
            badge.textContent = '✓ Giai đoạn 1';
            card.appendChild(badge);
        }
    }

    function renderPodcastState() {
        if (podcastRows.length) {
            const incomplete = podcastRows.filter(function (pod) {
                return !isPodcastComplete(pod);
            }).length;
            setFolderBadge('podcast-folder-card', incomplete, 'podcast');
        }

        const byId = new Map(podcastRows.map(function (pod) {
            return [String(pod.id), pod];
        }));

        document.querySelectorAll('#podcast-grid .folder-card[data-id]').forEach(function (card) {
            const id = String(card.dataset.id || '');
            const pod = byId.get(id);
            const done = (pod && isPodcastComplete(pod)) || podcastCompletionIds.has(id) ||
                (podcastProgress || []).some(function (row) {
                    return String(row.podcast_id) === id && Number(row.stage) === 2;
                });
            if (done) ensurePodcastCompleteBadge(card);
            else {
                card.classList.remove('ldd-podcast-stage1-complete');
                const badge = card.querySelector('.ldd-podcast-complete-badge');
                if (badge) badge.remove();
            }
        });
    }

    function topicTotal() {
        try {
            if (typeof KID_TOPICS !== 'undefined' && Array.isArray(KID_TOPICS)) return KID_TOPICS.length;
        } catch (e) {}
        const cards = document.querySelectorAll('#kid-topic-grid .kid-topic-card');
        return cards.length || 0;
    }

    function topicResetTarget(row) {
        const count = Number(row && row.times_completed || 0);
        if (count >= 3) return Infinity;
        const days = count === 1 ? 7 : (count === 2 ? 14 : null);
        const start = Date.parse(row && row.completed_at || '');
        return days && Number.isFinite(start) ? start + days * DAY : null;
    }

    function renderKidState() {
        const total = topicTotal();
        if (!total) return;

        const now = Date.now();
        let completed = 0;
        (kidRows || []).forEach(function (row) {
            const count = Number(row.times_completed || 0);
            if (count >= 3) {
                completed += 1;
                return;
            }
            const target = topicResetTarget(row);
            if (count >= 1 && target && target > now) completed += 1;
        });

        setFolderBadge('kid-folder-card', Math.max(0, total - completed), 'kid');
    }

    async function refreshData() {
        if (busy || !getToken() || !getUserId()) return;
        busy = true;
        try {
            const uid = getUserId();
            const result = await Promise.all([
                query('podcast_content', 'id,title,segments,custom_phrases', { order: 'id.asc' }),
                query('podcast_fill_progress', 'podcast_id,segment_index,blank_index,stage', { user_id: 'eq.' + uid }),
                query('kid_topic_progress', 'topic_key,times_completed,completed_at', {}),
                query('podcast_stage1_completions', 'podcast_id,completed_at', { user_id: 'eq.' + uid })
            ]);

            podcastRows = result[0] || [];
            podcastProgress = result[1] || [];
            podcastCompletionIds = new Set((result[3] || []).map(function (row) { return String(row.podcast_id); }));
            podcastProgress.forEach(function (row) {
                if (Number(row.stage) === 2) podcastCompletionIds.add(String(row.podcast_id));
            });
            kidRows = result[2] || [];

            renderPodcastState();
            renderKidState();
        } finally {
            busy = false;
        }
    }

    async function markCurrentPodcastDone(detail) {
        const eventData = detail || {};
        const id = String(eventData.podcastId || currentPodcastId || '');
        const uid = getUserId();
        const token = getToken();
        if (!id || !uid || !token || podcastCompletionIds.has(id) || podcastCompletionWrites.has(id)) return;

        const stage2 = document.getElementById('podcast-stage2-btn');
        const progressText = document.getElementById('podcast-progress-text');
        const match = String(progressText && progressText.textContent || '')
            .match(/(\d+)\s*\/\s*(\d+).*Giai đoạn 1/i);
        const expected = Number(eventData.expectedBlankCount) || (match ? Number(match[2]) : 0);
        const eventConfirmed = String(eventData.userId || '') === uid &&
            expected > 0 && Number(eventData.completedBlankCount) >= expected;
        if (!eventConfirmed && (!stage2 || stage2.classList.contains('pod-stage-locked') ||
            !match || Number(match[1]) < expected)) return;

        // All answers have been confirmed by Supabase. Paint the outer card immediately.
        podcastCompletionIds.add(id);
        currentPodcastId = id;
        renderPodcastState();
        document.dispatchEvent(new CustomEvent('ldd:today-refresh'));

        podcastCompletionWrites.add(id);
        try {
            const saved = await query('podcast_fill_progress', 'segment_index,blank_index', {
                user_id: 'eq.' + uid,
                podcast_id: 'eq.' + id,
                stage: 'eq.1'
            });
            const savedKeys = new Set((saved || []).map(function (row) {
                return String(row.segment_index) + ':' + String(row.blank_index);
            }));
            if (savedKeys.size < expected) {
                console.warn('Chưa đọc lại đủ tiến độ Podcast vừa lưu:', id, savedKeys.size, expected);
                refreshData();
                return;
            }

            const key = await loadAnonKey();
            if (!key || getUserId() !== uid) return;
            const response = await fetch(API_URL + '/rest/v1/podcast_stage1_completions?on_conflict=user_id,podcast_id', {
                method: 'POST',
                headers: {
                    apikey: key,
                    Authorization: 'Bearer ' + token,
                    'Content-Type': 'application/json',
                    Prefer: 'resolution=ignore-duplicates,return=minimal'
                },
                body: JSON.stringify({
                    user_id: uid,
                    podcast_id: Number(id),
                    completed_at: new Date().toISOString()
                })
            });
            if (!response.ok) {
                console.error('Không lưu được bản ghi tổng hợp hoàn thành Podcast:', response.status, await response.text().catch(function () { return ''; }));
                return;
            }
            document.dispatchEvent(new CustomEvent('ldd:today-refresh'));
        } catch (error) {
            console.error('Không lưu được trạng thái hoàn thành Podcast:', error);
        } finally {
            podcastCompletionWrites.delete(id);
        }
    }

    function bindStage2() {
        const node = document.getElementById('podcast-stage2-btn');
        if (!node) {
            stage2Node = null;
            stage2WasLocked = true;
            return;
        }
        if (node === stage2Node) return;

        stage2Node = node;
        stage2WasLocked = node.classList.contains('pod-stage-locked');

        const observer = new MutationObserver(function () {
            if (!document.contains(node)) {
                observer.disconnect();
                if (stage2Node === node) stage2Node = null;
                return;
            }
            const locked = node.classList.contains('pod-stage-locked');
            if (stage2WasLocked && !locked) markCurrentPodcastDone();
            stage2WasLocked = locked;
        });

        observer.observe(node, {
            attributes: true,
            attributeFilter: ['class'],
            childList: true,
            subtree: true
        });
    }

    function scheduleRender() {
        clearTimeout(renderTimer);
        renderTimer = setTimeout(function () {
            bindStage2();
            renderPodcastState();
            renderKidState();
        }, 20);
    }

    function watchSession() {
        const token = getToken();
        if (token && token !== tokenSeen) {
            tokenSeen = token;
            setTimeout(refreshData, 0);
        } else if (!token && tokenSeen) {
            tokenSeen = null;
            podcastRows = [];
            podcastProgress = [];
            podcastCompletionIds = new Set();
            podcastCompletionWrites = new Set();
            kidRows = [];
        }
    }

    function installObservers() {
        document.addEventListener('ldd:podcast-stage1-completed', function (event) {
            markCurrentPodcastDone(event && event.detail ? event.detail : {});
        });

        document.addEventListener('click', function (event) {
            const card = event.target.closest && event.target.closest('#podcast-grid .folder-card[data-id]');
            if (card) {
                currentPodcastId = String(card.dataset.id || '');
                setTimeout(bindStage2, 0);
                setTimeout(bindStage2, 100);
            }
        }, true);

        const podcastProgressText = document.getElementById('podcast-progress-text');
        if (podcastProgressText) {
            new MutationObserver(function () {
                setTimeout(function () {
                    const stage2 = document.getElementById('podcast-stage2-btn');
                    if (currentPodcastId && stage2 && !stage2.classList.contains('pod-stage-locked')) {
                        markCurrentPodcastDone();
                    }
                }, 30);
            }).observe(podcastProgressText, { childList: true, characterData: true, subtree: true });
        }

        new MutationObserver(function (mutations) {
            let relevant = false;
            for (const mutation of mutations) {
                const target = mutation.target && mutation.target.nodeType === 1 ? mutation.target : mutation.target.parentElement;
                if (!target || !target.closest) continue;
                if (
                    target.closest('#podcast-grid') ||
                    target.closest('#kid-topic-grid') ||
                    target.closest('#podcast-folder-card') ||
                    target.closest('#kid-folder-card') ||
                    target.id === 'podcast-stage2-btn' ||
                    target.closest('#podcast-stage2-btn')
                ) {
                    relevant = true;
                    break;
                }
            }
            if (relevant) scheduleRender();
        }).observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['class']
        });
    }

    ready(function () {
        ensureStyle();
        installObservers();
        watchSession();
        bindStage2();
        scheduleRender();

        setInterval(watchSession, 1200);
        setInterval(function () {
            if (!document.hidden && getToken()) refreshData();
        }, 30000);

        document.addEventListener('visibilitychange', function () {
            if (!document.hidden) refreshData();
        });
        document.addEventListener('ldd:today-refresh', function () {
            scheduleRender();
        });
        document.addEventListener('ldd:thcs-vocab-reset', function () {
            scheduleRender();
        });
    });

    window.LDDFastProgress = {
        refresh: refreshData,
        render: scheduleRender,
        markPodcastDone: markCurrentPodcastDone
    };
})();
