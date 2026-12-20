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
