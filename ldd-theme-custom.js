/* One local appearance preference per authenticated account and visible Web Skin.
 * Legacy keys are read-only: an unowned browser-wide text level is never applied
 * without the learner's explicit choice. No network or shop writes. */
(function () {
    'use strict';

    const AUTH = 'sb-ywqbaksmmtvwbojcgsdd-auth-token';
    const LEGACY_TEXT = 'ldd-theme-contrast-v1';
    const IMPERSONATION = 'ldd_teacher_impersonation';
    const PREFIX = 'ldd-appearance:v2:';
    const themes = Object.freeze({
        default: 'Mặc định', 'pink-dream': 'Pink Dream', 'cyber-night': 'Cyber Night',
        'sky-paradise': 'Sky Paradise', 'nature-forest': 'Nature Forest', 'galaxy-explorer': 'Galaxy Explorer'
    });
    const darkThemes = ['cyber-night', 'galaxy-explorer'];
    // Hue of each light skin's own surface family (see ldd-skin-universal.css).
    const lightHues = Object.freeze({ default: 216, 'pink-dream': 330, 'sky-paradise': 205, 'nature-forest': 88 });
    const defaults = Object.freeze({ text: 0, separation: 65, brightness: 45, saturation: 70, legacyText: 'pending' });
    const fields = ['text', 'separation', 'brightness', 'saturation'];
    const clamp = n => Math.max(0, Math.min(100, Math.round(n)));
    const isLevel = v => typeof v === 'number' && Number.isFinite(v);
    const isDark = theme => darkThemes.includes(theme);
    const isLight = theme => Object.hasOwn(lightHues, theme);
    const themeKey = theme => Object.hasOwn(themes, theme) ? theme : 'default';
    const keyFor = (uid, theme) => PREFIX + encodeURIComponent(uid) + ':' + themeKey(theme);
    const oldKey = (uid, theme) => 'ldd-theme-custom:' + uid + ':' + theme;

    function decode(raw) {
        try {
            const value = JSON.parse(raw);
            if (!value || value.version !== 2 || !fields.every(field => isLevel(value[field]))) return null;
            return { ...defaults, ...Object.fromEntries(fields.map(field => [field, clamp(value[field])])),
                legacyText: value.legacyText === 'resolved' ? 'resolved' : 'pending' };
        } catch (_) { return null; }
    }

    // Read only the matching account/theme's legacy triple. A v2 record (even a
    // reset) takes precedence forever; do not delete/overwrite the old keys.
    function fromLegacy(raw) {
        try {
            const a = JSON.parse(raw);
            if (Array.isArray(a) && a.length === 3 && a.every(isLevel)) {
                return { ...defaults, separation: clamp(a[0]), brightness: clamp(a[1]), saturation: clamp(a[2]) };
            }
        } catch (_) {}
        return { ...defaults };
    }

    function legacyLevel(raw) {
        if (typeof raw !== 'string' || !raw.trim()) return null;
        const n = Number(raw);
        return Number.isFinite(n) && n > 0 ? clamp(n) : null;
    }

    function createStore(getStorage) {
        const temporary = new Map();
        const lastRead = new Map();
        function read(key) {
            try { return { ok: true, raw: getStorage().getItem(key) }; }
            catch (_) { return { ok: false, raw: null }; }
        }
        function load(uid, theme) {
            const key = keyFor(uid, theme);
            if (temporary.has(key)) return { values: temporary.get(key), temporary: true };
            const stored = read(key);
            if (!stored.ok) return { values: lastRead.get(key) || { ...defaults }, temporary: true };
            const record = decode(stored.raw);
            const legacy = !record && isDark(theme) ? read(oldKey(uid, theme)) : { ok: true, raw: null };
            const values = record || fromLegacy(legacy.raw);
            lastRead.set(key, values);
            return { values, temporary: !legacy.ok };
        }
        function save(uid, theme, values) {
            const key = keyFor(uid, theme);
            const record = { ...values };
            lastRead.set(key, record);
            try {
                getStorage().setItem(key, JSON.stringify({ version: 2, ...record }));
                temporary.delete(key);
                return false;
            } catch (_) {
                temporary.set(key, record);
                return true;
            }
        }
        return {
            load, save, legacyLevel: () => legacyLevel(read(LEGACY_TEXT).raw),
            invalidate(key) { temporary.delete(key); lastRead.delete(key); },
            clearCache() { temporary.clear(); lastRead.clear(); }
        };
    }

    const tuned = values => fields.slice(1).some(field => values[field] !== defaults[field]);
    const customDark = (theme, values) => isDark(theme) && tuned(values);
    const customLight = (theme, values) => isLight(theme) && tuned(values);

    // WCAG relative luminance, using rounded sRGB channels as rendered by
    // the browser. A small margin avoids failing at a rounded threshold.
    const luminance = rgb => rgb.reduce((sum, channel, i) => {
        const c = channel / 255;
        return sum + [0.2126, 0.7152, 0.0722][i] * (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
    }, 0);
    const contrast = (a, b) => {
        const x = luminance(a), y = luminance(b);
        return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
    };
    const hexRgb = hex => hex.match(/.{2}/g).map(c => parseInt(c, 16));
    const rgbHex = rgb => '#' + rgb.map(c => c.toString(16).padStart(2, '0')).join('');
    const mix = (a, b, amount) => a.map((c, i) => Math.round(c + (b[i] - c) * amount));
    function hslRgb(h, s, l) {
        h = (h % 360 + 360) % 360; s /= 100; l /= 100;
        const a = s * Math.min(l, 1 - l);
        return [0, 8, 4].map(n => {
            const k = (n + h / 30) % 12;
            return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
        });
    }
    function readableInk(base, backgrounds, minimum) {
        for (let i = 0; i <= 100; i++) {
            const candidate = mix(base, [255, 255, 255], i / 100);
            if (backgrounds.every(bg => contrast(candidate, bg) >= minimum)) return candidate;
        }
        return [255, 255, 255];
    }

    // Light counterpart of readableInk: darken the base until every surface passes.
    function readableDark(base, backgrounds, minimum) {
        for (let i = 0; i <= 100; i++) {
            const candidate = mix(base, [0, 0, 0], i / 100);
            if (backgrounds.every(bg => contrast(candidate, bg) >= minimum)) return candidate;
        }
        return [0, 0, 0];
    }

    // Light skins: same semantic roles as the dark palette, derived from the
    // skin's hue. Brightness lifts/lowers the canvas, separation widens the
    // canvas-to-card gap and border strength, saturation tints every surface.
    function lightPalette(theme, values) {
        const hue = lightHues[theme];
        const pageL = Math.min(99, 95.5 + (values.brightness - 45) * 0.07);
        const sat = Math.min(100, 10 + values.saturation * 0.9);
        const cardL = Math.min(99.6, pageL + 1 + values.separation * 0.03);
        const raisedL = Math.min(99.9, cardL + 1);
        const toneL = pageL - 1 - values.separation * 0.04;
        // Perceived lightness differs by hue (yellow-green is brighter), so the
        // border is darkened until it reaches a separation-driven contrast.
        const edgeTarget = 1.3 + values.separation * 0.012;
        let edgeL = cardL - 8;
        while (edgeL > 40 && contrast(hslRgb(hue, sat, edgeL), hslRgb(hue, sat, cardL)) < edgeTarget) edgeL -= .5;
        const hsl = (h, s, l) => 'hsl(' + h + ' ' + s.toFixed(2) + '% ' + l.toFixed(2) + '%)';
        const backgrounds = [
            hslRgb(hue, sat, pageL), hslRgb(hue, sat, cardL), hslRgb(hue, sat, raisedL),
            hslRgb(hue + 12, sat, toneL), hslRgb(hue - 22, sat, toneL), hslRgb(hue + 22, sat, toneL)
        ];
        const ink = readableDark(hslRgb(hue, 35, 16), backgrounds, 4.65);
        const muted = readableDark(mix(hslRgb(hue, 22, 32), ink, values.text / 100), backgrounds, 4.65);
        const subtle = readableDark(mix(hslRgb(hue, 18, 36), ink, values.text / 100), backgrounds, 4.65);
        const controlEdge = readableDark(hslRgb(hue, sat * .4, 45), backgrounds, 3.15);
        return {
            page: hsl(hue, sat, pageL), card: hsl(hue, sat, cardL), raised: hsl(hue, sat, raisedL),
            edge: hsl(hue, sat, edgeL), accent: rgbHex(readableDark(hslRgb(hue, 40 + values.saturation * .4, 36), backgrounds, 3.3)),
            ink: rgbHex(ink), muted: rgbHex(muted), subtle: rgbHex(subtle),
            'control-edge': rgbHex(controlEdge),
            secondary: hsl(hue + 12, sat, toneL),
            discoveryB: hsl(hue - 22, sat, toneL),
            discoveryC: hsl(hue + 22, sat, toneL)
        };
    }

    // Pair custom dark surfaces with safe foregrounds rather than letting
    // the text slider override contrast independently. Filled actions and
    // feedback retain their own existing pairs; never filter artwork.
    function palette(theme, values) {
        if (isLight(theme)) return lightPalette(theme, values);
        const galaxy = theme === 'galaxy-explorer';
        const hue = galaxy ? 252 : 211;
        let lightness = (galaxy ? 19 : 18) + (values.brightness - 45) * 0.055;
        const separation = 2.5 + values.separation * 0.045;
        const saturation = 10 + values.saturation * 0.30;
        const hsl = (h, s, l) => 'hsl(' + h + ' ' + s.toFixed(2) + '% ' + l.toFixed(2) + '%)';
        const surfaces = () => [
            hslRgb(hue, saturation * .7, lightness),
            hslRgb(hue, saturation, lightness + separation),
            hslRgb(hue, saturation * .85, lightness + separation + 2.5),
            hslRgb(hue + (galaxy ? -20 : -12), saturation * .85, lightness + separation),
            hslRgb(hue - 22, saturation, lightness + separation),
            hslRgb(hue + 22, saturation, lightness + separation)
        ];
        // Future changes to the slider range must not allow a surface on
        // which even white cannot meet the normal-text minimum.
        while (surfaces().some(bg => contrast([255,255,255], bg) < 4.65) && lightness > 0) lightness -= .5;
        const backgrounds = surfaces();
        const ink = readableInk(hexRgb(galaxy ? 'f0f1f6' : 'edf3f7'), backgrounds, 4.65);
        const muted = readableInk(mix(hexRgb(galaxy ? 'd1cde0' : 'c6d2df'), ink, values.text / 100), backgrounds, 4.65);
        const subtle = readableInk(mix(hexRgb(galaxy ? 'c2c3d6' : 'bdcad8'), ink, values.text / 100), backgrounds, 4.65);
        const controlEdge = readableInk(hslRgb(hue, saturation * .85, 48),
            [...backgrounds, hexRgb(galaxy ? '45405d' : '354e5d')], 3.15);
        const page = hsl(hue, saturation * .7, lightness);
        const card = hsl(hue, saturation, lightness + separation);
        const raised = hsl(hue, saturation * .85, lightness + separation + 2.5);
        const edge = hsl(hue, saturation * .85, Math.max(43, lightness + separation + 17));
        const accent = hsl(galaxy ? 264 : 187, 30 + values.saturation * .45, 80);
        return {
            page, card, raised, edge, accent,
            ink: rgbHex(ink), muted: rgbHex(muted), subtle: rgbHex(subtle),
            'control-edge': rgbHex(controlEdge),
            secondary: hsl(hue + (galaxy ? -20 : -12), saturation * .85, lightness + separation),
            discoveryB: hsl(hue - 22, saturation, lightness + separation),
            discoveryC: hsl(hue + 22, saturation, lightness + separation)
        };
    }

    function sessionOwner(raw) {
        try {
            const p = JSON.parse(raw);
            const session = p && (p.access_token ? p : p.currentSession?.access_token ? p.currentSession : p.session?.access_token ? p.session : Array.isArray(p) ? p[0] : null);
            return session && session.access_token && typeof session.user?.id === 'string' ? session.user.id : '';
        } catch (_) { return ''; }
    }

    if (typeof module === 'object' && module.exports) {
        module.exports = { defaults, fields, themes, isDark, isLight, keyFor, oldKey, decode, fromLegacy,
            legacyLevel, createStore, customDark, customLight, palette, clamp, sessionOwner, contrast, hslRgb };
        return;
    }

    function init() {
        const body = document.body;
        const root = document.documentElement;
        const menu = document.getElementById('account-menu');
        const account = document.getElementById('account-area');
        const banner = document.getElementById('impersonation-banner');
        const logout = document.getElementById('logout-btn');
        if (!body || !menu || !account || !logout || document.getElementById('ldd-appearance-open')) return;

        const store = createStore(() => window.localStorage);
        let context = null, state = { values: { ...defaults }, temporary: false };
        let bootOwner = '', loggingOut = false, lastOwner = '';
        const darkSheet = document.createElement('style');
        const textSheet = document.createElement('style');
        darkSheet.id = 'ldd-appearance-dark-tokens';
        textSheet.id = 'ldd-appearance-text-tokens';
        document.head.append(darkSheet, textSheet);

        function visible(node) {
            return !!node && !node.hidden && node.getClientRects().length > 0 &&
                getComputedStyle(node).visibility !== 'hidden';
        }
        function identity() {
            let unavailable = false;
            for (const name of ['localStorage', 'sessionStorage']) {
                try {
                    const uid = sessionOwner(window[name].getItem(AUTH));
                    if (uid) return uid;
                } catch (_) { unavailable = true; }
            }
            // Use only an authenticated boot event if access to auth storage is
            // blocked; never infer identity from display names or student IDs.
            return unavailable ? bootOwner : '';
        }
        function isImpersonating() {
            if (body.classList.contains('has-impersonation-banner') || visible(banner)) return true;
            // Existing session marker also covers the period before the banner
            // is restored after a reload. Never read or expose its contents.
            try { return window.sessionStorage.getItem(IMPERSONATION) !== null; }
            catch (_) { return false; }
        }
        function currentContext() {
            if (loggingOut || !visible(account) || body.classList.contains('ldd-auth-logged-out') ||
                isImpersonating() || root.classList.contains('ldd-account-switching')) return null;
            const uid = identity();
            if (!uid) return null;
            const theme = themeKey(body.dataset.lddWebSkin);
            return { uid, theme, key: keyFor(uid, theme) };
        }

        const button = document.createElement('button');
        button.id = 'ldd-appearance-open';
        button.type = 'button';
        button.className = 'account-menu-item';
        button.innerHTML = '<span class="account-menu-icon" data-ldd-icon="palette" aria-hidden="true"></span><span class="account-menu-label">Tùy chỉnh giao diện</span>';
        button.setAttribute('aria-haspopup', 'dialog');
        button.setAttribute('aria-controls', 'ldd-appearance-dialog');
        button.hidden = true;
        menu.insertBefore(button, logout);

        const dialog = document.createElement('dialog');
        dialog.id = 'ldd-appearance-dialog';
        dialog.className = 'ldd-theme-custom-dialog';
        dialog.setAttribute('aria-labelledby', 'ldd-appearance-title');
        dialog.innerHTML = `
            <header class="ldd-theme-custom-header">
                <div><h2 id="ldd-appearance-title">Tùy chỉnh giao diện</h2><p data-theme-name></p></div>
                <button type="button" class="ldd-theme-custom-close" aria-label="Đóng tùy chỉnh giao diện">${window.LDDIcon ? window.LDDIcon('close') : '×'}</button>
            </header>
            <div class="ldd-theme-custom-preview" aria-label="Mẫu giao diện">
                <strong>Mẫu giao diện</strong>
                <div class="ldd-theme-custom-grid">
                    <div class="ldd-theme-custom-card" data-ldd-surface="card"><strong>Từ vựng</strong><small>Tiếp tục học</small></div>
                    <div class="ldd-theme-custom-signature"><strong>Ngữ pháp</strong><small>Bài học hôm nay</small></div>
                </div>
                <div class="ldd-theme-custom-cta" data-ldd-control="primary">Bắt đầu luyện</div>
            </div>
            <div data-sliders class="ldd-theme-custom-sliders"></div>
            <div data-legacy class="ldd-theme-custom-legacy" hidden>
                <p data-legacy-message></p>
                <div><button type="button" data-adopt>Áp dụng một lần</button><button type="button" data-dismiss>Không áp dụng</button></div>
            </div>
            <p data-storage-status class="ldd-theme-custom-status" role="status"></p>
            <button type="button" data-reset>Đặt lại giao diện này</button>`;
        body.append(dialog);
        const names = ['Độ rõ của chữ', 'Độ tách biệt giữa thẻ và nền', 'Độ sáng nền', 'Độ rực màu'];
        const sliders = fields.map((field, i) => {
            const label = document.createElement('label');
            const id = 'ldd-appearance-' + field;
            label.htmlFor = id;
            label.innerHTML = '<span>' + names[i] + ' <output for="' + id + '"></output></span>' +
                '<input type="range" id="' + id + '" min="0" max="100" step="1">';
            dialog.querySelector('[data-sliders]').append(label);
            const input = label.querySelector('input');
            input.addEventListener('input', () => update(previous => ({
                ...previous, [field]: clamp(Number(input.value)),
                legacyText: field === 'text' ? 'resolved' : previous.legacyText
            })));
            return { label, input, output: label.querySelector('output'), field };
        });

        function render() {
            const values = state.values;
            const theme = context ? context.theme : 'default';
            const dark = !!context && customDark(theme, values);
            const light = !!context && customLight(theme, values);
            const tone = dark || light;
            body.toggleAttribute('data-ldd-custom-dark', dark);
            body.toggleAttribute('data-ldd-custom-light', light);
            darkSheet.textContent = tone
                ? 'html body[data-ldd-custom-' + (dark ? 'dark' : 'light') + '][data-ldd-web-skin]{' +
                    Object.entries(palette(theme, values)).map(([key, value]) => '--ldd-custom-' + key + ':' + value + ';').join('') + '}'
                : '';

            // Re-read the native palette without our previous text overrides, so
            // repeated input, theme changes and late styles never compound colors.
            textSheet.textContent = '';
            if (context && !tone && values.text > 0 && window.CSS && CSS.supports('color', 'color-mix(in srgb, black, white)')) {
                const computed = getComputedStyle(body);
                const ink = computed.getPropertyValue('--text').trim();
                if (ink && CSS.supports('color', ink)) {
                    const tokens = ['--text-muted', '--text-light', '--ldd-ux-muted'];
                    const declarations = tokens.map(token => {
                        const base = computed.getPropertyValue(token).trim();
                        return base && CSS.supports('color', base)
                            ? token + ':color-mix(in srgb,' + base + ',' + ink + ' ' + values.text + '%)!important;'
                            : '';
                    }).join('');
                    textSheet.textContent = 'html body,html body[data-ldd-web-skin]{' + declarations +
                        '--ldd-skin-muted:var(--text-muted)!important;--ldd-skin-subtle:var(--text-light)!important;' +
                        '--ldd-color-text-secondary:var(--text-muted)!important;--ldd-color-text-tertiary:var(--text-light)!important;' +
                        '--ldd-dk-muted:var(--text-muted)!important;--game-muted:var(--text-muted)!important;--race8-muted:var(--text-muted)!important;}';
                }
            }
            dialog.toggleAttribute('data-dark-theme', isDark(theme));
            dialog.querySelector('[data-theme-name]').textContent = themes[theme];
            sliders.forEach(({ label, input, output, field }) => {
                label.hidden = field !== 'text' && !isDark(theme) && !isLight(theme);
                input.value = String(values[field]);
                output.textContent = field === 'text' && values.text === 0 ? 'Mặc định' : values[field] + '%';
            });
            const level = dialog.open && context && values.legacyText === 'pending' ? store.legacyLevel() : null;
            dialog.querySelector('[data-legacy]').hidden = !level;
            if (level) dialog.querySelector('[data-legacy-message]').textContent =
                'Thiết bị có mức độ rõ chữ cũ (' + level + '%), không rõ tài khoản đã chọn. Chỉ áp dụng nếu đó là tùy chọn của bạn.';
            dialog.querySelector('[data-storage-status]').textContent = state.temporary
                ? 'Không thể lưu trên thiết bị. Thay đổi chỉ có hiệu lực tạm thời trong phiên này.'
                : 'Chỉ lưu trên thiết bị này, cho tài khoản và giao diện hiện tại.';
        }

        function sync(force = false) {
            const next = currentContext();
            if ((next?.key || '') !== (context?.key || '')) {
                if (dialog.open) dialog.close();
                if (next && lastOwner && next.uid !== lastOwner) store.clearCache();
                if (next) lastOwner = next.uid;
                context = next;
                state = next ? store.load(next.uid, next.theme) : { values: { ...defaults }, temporary: false };
            } else if (force && next) {
                state = store.load(next.uid, next.theme);
            }
            button.hidden = !context;
            render();
        }

        function update(change) {
            const next = currentContext();
            // Recheck at the point of mutation, not only when the dialog opens.
            // A stale handler after an account/theme/impersonation change may
            // neither write the previous account nor initialize the next one.
            if (!dialog.open || !next || next.key !== context?.key) {
                sync();
                return;
            }
            // Read latest persisted values so editing one slider in another tab
            // doesn't blindly overwrite the other fields from a stale snapshot.
            const latest = store.load(next.uid, next.theme).values;
            const values = change(latest);
            state = { values, temporary: store.save(next.uid, next.theme, values) };
            render();
        }
        button.addEventListener('click', () => {
            sync(true);
            if (!context || dialog.open) return;
            dialog.showModal();
            menu.classList.remove('open', 'active');
            menu.setAttribute('aria-hidden', 'true');
            ['account-trigger', 'account-burger'].forEach(id =>
                document.getElementById(id)?.setAttribute('aria-expanded', 'false'));
            render();
        });
        dialog.querySelector('.ldd-theme-custom-close').addEventListener('click', () => dialog.close());
        dialog.addEventListener('close', () => {
            if (currentContext()) {
                const trigger = ['account-trigger', 'account-burger'].map(id => document.getElementById(id)).find(visible);
                trigger?.focus();
            }
        });
        dialog.querySelector('[data-reset]').addEventListener('click', () =>
            update(() => ({ ...defaults, legacyText: 'resolved' })));
        dialog.querySelector('[data-adopt]').addEventListener('click', () => update(previous => {
            const level = store.legacyLevel();
            return previous.legacyText === 'pending' && level !== null
                ? { ...previous, text: level, legacyText: 'resolved' } : previous;
        }));
        dialog.querySelector('[data-dismiss]').addEventListener('click', () =>
            update(previous => ({ ...previous, legacyText: 'resolved' })));

        function logoutStart() {
            loggingOut = true;
            bootOwner = '';
            store.clearCache();
            sync();
        }
        document.addEventListener('click', event => {
            if (event.target.closest?.('#logout-btn,#device-gate-logout-btn,[data-action="logout"]')) logoutStart();
        }, true);
        window.addEventListener('ldd:account-logout-reset', logoutStart);
        document.addEventListener('ldd:auth-boot-complete', event => {
            bootOwner = typeof event.detail?.userId === 'string' ? event.detail.userId : '';
            loggingOut = false;
            sync(true);
        });

        // Account visibility and the impersonation banner are independent of
        // the active skin; watch both even when theme attributes don't change.
        const observer = new MutationObserver(() => {
            if (!visible(account)) {
                bootOwner = '';
                store.clearCache();
            }
            if (loggingOut && !identity()) loggingOut = false;
            sync();
        });
        observer.observe(body, { attributes: true, attributeFilter: ['class', 'data-ldd-web-skin'] });
        observer.observe(root, { attributes: true, attributeFilter: ['class', 'data-theme'] });
        observer.observe(account, { attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
        if (banner) observer.observe(banner, { attributes: true, attributeFilter: ['style', 'class', 'hidden'] });

        window.addEventListener('storage', event => {
            if (event.key === AUTH || event.key === null) {
                if (event.key === null) store.clearCache();
                if (loggingOut && !identity()) loggingOut = false;
                sync(true);
            } else if (context && (event.key === context.key ||
                event.key === oldKey(context.uid, context.theme) || event.key === LEGACY_TEXT)) {
                if (event.key !== LEGACY_TEXT) store.invalidate(context.key);
                sync(true);
            }
        });
        for (const name of ['ldd:theme-ready', 'ldd:shop-cosmetics-changed', 'ldd:effects-preference-changed']) {
            document.addEventListener(name, () => sync());
        }
        document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(true); });
        window.addEventListener('pageshow', () => sync(true));
        // Lazy styles may arrive after this module. Recompute only for stylesheets,
        // not network/media loads, and never poll or trigger extra requests.
        document.addEventListener('load', event => {
            if (event.target.tagName === 'LINK' && event.target.rel === 'stylesheet') sync();
        }, true);
        sync();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
    else init();
})();
