/* Keep the diligence leaderboard's public identity fields aligned with the signed-in profile. */
(function () {
    'use strict';

    const SUPABASE_URL = 'https://ywqbaksmmtvwbojcgsdd.supabase.co';
    const SUPABASE_REF = 'ywqbaksmmtvwbojcgsdd';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl3cWJha3NtbXR2d2JvamNnc2RkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIxNjc3NTAsImV4cCI6MjA5Nzc0Mzc1MH0.vhgt7cB6w2elm-MXY57U_wJtYkJQHDFAEsJwAArOjhQ';
    const SESSION_KEY = 'sb-' + SUPABASE_REF + '-auth-token';
    let syncedUserId = null;
    let syncing = false;
    let syncRequested = false;

    function accessToken() {
        try {
            const raw = localStorage.getItem(SESSION_KEY);
            if (!raw) return null;
            const value = JSON.parse(raw);
            if (value && value.access_token) return value.access_token;
            if (value && value.currentSession && value.currentSession.access_token) return value.currentSession.access_token;
            if (Array.isArray(value) && value[0] && value[0].access_token) return value[0].access_token;
        } catch (error) {}
        return null;
    }

    function tokenUserId(token) {
        try {
            let part = String(token || '').split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
            while (part.length % 4) part += '=';
            return JSON.parse(atob(part)).sub || null;
        } catch (error) {
            return null;
        }
    }

    async function syncLeaderboardIdentity() {
        const token = accessToken();
        if (!token) {
            syncedUserId = null;
            return;
        }
        // Respect the device-verification gate: only sync after the account UI is admitted.
        const account = document.getElementById('account-area');
        if (!account || window.getComputedStyle(account).display === 'none') return;
        const userId = tokenUserId(token);
        if (!userId || userId === syncedUserId) return;
        if (syncing) { syncRequested = true; return; }
        syncing = true;

        try {
            const authResponse = await fetch(SUPABASE_URL + '/auth/v1/user', {
                headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token, Accept: 'application/json' },
                cache: 'no-store'
            });
            if (!authResponse.ok) throw new Error('Auth HTTP ' + authResponse.status);
            const user = await authResponse.json();
            if (!user || user.id !== userId) throw new Error('Không xác minh được phiên người dùng hiện tại.');

            // Teacher accounts are deliberately excluded from the learner ranking.
            if (String(user.email || '').toLowerCase() === 'lddbaiu@gmail.com') {
                syncedUserId = userId;
                return;
            }

            const metadata = user.user_metadata || {};
            const displayName = String(
                metadata.display_name || metadata.full_name || metadata.name ||
                (user.email || '').split('@')[0] || 'Học viên'
            ).trim().slice(0, 40) || 'Học viên';
            const avatarUrl = String(metadata.avatar_url || '').trim() || null;

            const rowUrl = SUPABASE_URL + '/rest/v1/diligence_scores?select=display_name,avatar_url' +
                '&user_id=eq.' + encodeURIComponent(userId) + '&excluded=eq.false&limit=1';
            const rowResponse = await fetch(rowUrl, {
                headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token, Accept: 'application/json' },
                cache: 'no-store'
            });
            if (!rowResponse.ok) throw new Error('Leaderboard read HTTP ' + rowResponse.status);
            const rows = await rowResponse.json();
            if (!Array.isArray(rows) || !rows.length) {
                // The learner's diligence row may be created by the first score calculation
                // after sign-in. Do not mark an absent row as synced; wait for its save event.
                syncedUserId = null;
                return;
            }

            const current = rows[0];
            if (current.display_name !== displayName || (current.avatar_url || null) !== avatarUrl) {
                const updateResponse = await fetch(SUPABASE_URL + '/rest/v1/diligence_scores?user_id=eq.' +
                    encodeURIComponent(userId) + '&excluded=eq.false', {
                    method: 'PATCH',
                    headers: {
                        apikey: SUPABASE_ANON_KEY,
                        Authorization: 'Bearer ' + token,
                        'Content-Type': 'application/json',
                        Prefer: 'return=representation'
                    },
                    body: JSON.stringify({
                        display_name: displayName,
                        avatar_url: avatarUrl,
                        updated_at: new Date().toISOString()
                    }),
                    cache: 'no-store'
                });
                if (!updateResponse.ok) throw new Error('Leaderboard update HTTP ' + updateResponse.status);
                const updatedRows = await updateResponse.json();
                if (!Array.isArray(updatedRows) || !updatedRows.length) {
                    throw new Error('Bảng điểm không trả về dòng nào sau khi cập nhật hồ sơ.');
                }
                document.dispatchEvent(new CustomEvent('ldd:today-refresh'));
            }

            syncedUserId = userId;
        } catch (error) {
            console.warn('[LDD leaderboard identity] Không thể đồng bộ hồ sơ:', error && error.message ? error.message : error);
        } finally {
            syncing = false;
            if (syncRequested) {
                syncRequested = false;
                setTimeout(function () { void syncLeaderboardIdentity(); }, 0);
            }
        }
    }

    function start() {
        const account = document.getElementById('account-area');
        if (account) {
            new MutationObserver(function () {
                void syncLeaderboardIdentity();
            }).observe(account, { attributes: true, attributeFilter: ['style', 'class'] });
        }
        document.addEventListener('ldd:leaderboard-score-row-saved', function () {
            void syncLeaderboardIdentity();
        });
        window.addEventListener('storage', function (event) {
            if (!event.key || event.key === SESSION_KEY) void syncLeaderboardIdentity();
        });
        document.addEventListener('visibilitychange', function () {
            if (!document.hidden) void syncLeaderboardIdentity();
        });
        void syncLeaderboardIdentity();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
})();
