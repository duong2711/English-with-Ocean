/* LDD English — visual-effects preference.
   The preference stays browser-local. The shop runtime handles saving/removing
   this account's equipped items and restoring them when effects are enabled. */
(function () {
    'use strict';

    const STORAGE_KEY = 'ldd-effects-mode';
    const ROOT = document.documentElement;
    let effectsEnabled = true;

    function readPreference() {
        try {
            return window.localStorage.getItem(STORAGE_KEY) !== 'off';
        } catch (_) {
            return true;
        }
    }

    function updateButton() {
        const button = document.getElementById('ldd-effects-toggle');
        if (!button) return;

        const status = button.querySelector('[data-effects-status]');
        if (status) status.textContent = effectsEnabled ? 'Đang bật' : 'Đã tắt';
        button.setAttribute('aria-pressed', String(effectsEnabled));
        button.setAttribute(
            'aria-label',
            effectsEnabled ? 'Tắt hiệu ứng giao diện' : 'Bật hiệu ứng giao diện'
        );
        button.title = effectsEnabled
            ? 'Ẩn trang phục trang trí và tắt chuyển động trên thiết bị này'
            : 'Hiện lại trang phục trang trí và bật chuyển động trên thiết bị này';
    }

    function applyPreference(enabled, persist) {
        effectsEnabled = !!enabled;
        ROOT.classList.toggle('ldd-effects-disabled', !effectsEnabled);

        if (persist) {
            try {
                window.localStorage.setItem(STORAGE_KEY, effectsEnabled ? 'on' : 'off');
            } catch (_) {
                // The current-page preference still works when storage is unavailable.
            }
        }

        updateButton();
        document.dispatchEvent(new CustomEvent('ldd:effects-preference-changed', {
            detail: { enabled: effectsEnabled, persist: !!persist }
        }));
    }

    // Apply before the page's styles finish loading to avoid briefly showing
    // animated cosmetics on a browser where the learner has disabled them.
    effectsEnabled = readPreference();
    ROOT.classList.toggle('ldd-effects-disabled', !effectsEnabled);

    function initialiseControl() {
        const button = document.getElementById('ldd-effects-toggle');
        if (!button || button.dataset.effectsBound === '1') {
            updateButton();
            return;
        }

        button.dataset.effectsBound = '1';
        button.addEventListener('click', function () {
            applyPreference(!effectsEnabled, true);
        });
        updateButton();
    }

    document.addEventListener('DOMContentLoaded', initialiseControl, { once: true });
    if (document.readyState !== 'loading') initialiseControl();

    // Keep other tabs on the same browser in sync without contacting the server.
    window.addEventListener('storage', function (event) {
        if (event.key !== STORAGE_KEY) return;
        applyPreference(event.newValue !== 'off', false);
    });
})();


/* Browser-local readability preference. Adjust semantic text tokens only;
   never filter the document, media, or answer-state colors. */
(function () {
    'use strict';
    const key = 'ldd-theme-contrast-v1';
    const tokens = ['--text-muted', '--text-light', '--ldd-ux-muted'];
    let level = 0;
    try { level = Math.max(0, Math.min(100, Number(localStorage.getItem(key)) || 0)); } catch (_) {}
    let sheet, slider, output;
    function apply() {
        if (!sheet || !document.body) return;
        sheet.textContent = '';
        if (level > 0 && window.CSS && CSS.supports('color', 'color-mix(in srgb, black, white)')) {
            const computed = getComputedStyle(document.body);
            const ink = computed.getPropertyValue('--text').trim();
            if (ink && CSS.supports('color', ink)) {
                const declarations = tokens.map(function (token) {
                    const base = computed.getPropertyValue(token).trim();
                    return base && CSS.supports('color', base)
                        ? token + ':color-mix(in srgb,' + base + ',' + ink + ' ' + level + '%)!important;'
                        : '';
                }).join('');
                sheet.textContent = 'html body,html body[data-ldd-web-skin]{' + declarations + '}';
            }
        }
        slider.value = String(level);
        output.textContent = level === 0 ? 'Mặc định' : '+' + level + '%';
    }
    function setLevel(value) {
        level = Math.max(0, Math.min(100, Number(value) || 0));
        try { localStorage.setItem(key, String(level)); } catch (_) {}
        apply();
    }
    function init() {
        const anchor = document.getElementById('ldd-effects-toggle');
        if (!anchor || sheet) return;
        sheet = document.createElement('style');
        sheet.id = 'ldd-contrast-tokens';
        document.head.appendChild(sheet);
        const panel = document.createElement('div');
        panel.style.cssText = 'padding:8px 12px;display:grid;gap:6px;color:var(--text);min-width:0;';
        const label = document.createElement('label');
        label.htmlFor = 'ldd-theme-contrast';
        label.textContent = 'Độ tương phản chữ';
        output = document.createElement('output');
        output.htmlFor = 'ldd-theme-contrast';
        slider = document.createElement('input');
        slider.type = 'range';
        slider.id = 'ldd-theme-contrast';
        slider.min = '0'; slider.max = '100'; slider.step = '5';
        slider.style.cssText = 'width:100%;min-width:0;accent-color:var(--primary);';
        const reset = document.createElement('button');
        reset.type = 'button';
        reset.className = 'account-menu-item';
        reset.textContent = 'Khôi phục mặc định';
        panel.append(label, slider, output, reset);
        anchor.after(panel);
        panel.addEventListener('click', function (event) { event.stopPropagation(); });
        slider.addEventListener('input', function () { setLevel(slider.value); });
        reset.addEventListener('click', function () { setLevel(0); });
        const observer = new MutationObserver(apply);
        observer.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-ldd-web-skin', 'style'] });
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] });
        window.addEventListener('load', apply, { once: true });
        window.addEventListener('storage', function (event) {
            if (event.key !== key) return;
            level = Math.max(0, Math.min(100, Number(event.newValue) || 0));
            apply();
        });
        apply();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
    else init();
})();
