/* LDD English — Lucian-inspired Reading Focus pilot
   Accessible, reversible focus view for the Reading tab only. */
(function () {
  'use strict';

  const PAGE_ID = 'tab-luyen-doc';
  const BODY_CLASS = 'ldd-reading-focus-mode';
  const BUTTON_ID = 'ldd-reading-focus-toggle';
  const STAGE_IDS = ['rd-stage1-panel', 'rd-stage2-panel', 'rd-stage3-panel'];
  let page = null;
  let button = null;
  let observer = null;
  let syncQueued = false;

  function isVisible(element) {
    if (!element || !element.isConnected) return false;
    const style = window.getComputedStyle(element);
    return style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      element.getClientRects().length > 0;
  }

  function isReadingStageOpen() {
    if (!page || !isVisible(page)) return false;
    return STAGE_IDS.some(function (id) {
      const panel = document.getElementById(id);
      return panel && page.contains(panel) && isVisible(panel);
    });
  }

  function ensureButton() {
    if (button && button.isConnected) return button;

    button = document.getElementById(BUTTON_ID);
    if (button) return button;

    button = document.createElement('button');
    button.id = BUTTON_ID;
    button.type = 'button';
    button.className = 'ldd-reading-focus-toggle';
    button.hidden = true;
    button.setAttribute('aria-pressed', 'false');

    const icon = document.createElement('span');
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '◎';

    const label = document.createElement('span');
    label.className = 'ldd-reading-focus-toggle-label';
    label.textContent = 'Tập trung đọc';

    button.append(icon, label);
    button.addEventListener('click', function () {
      setFocusMode(!document.body.classList.contains(BODY_CLASS));
    });
    document.body.appendChild(button);
    return button;
  }

  function syncButton() {
    if (!page) return;
    const available = isReadingStageOpen();
    const control = ensureButton();

    if (!available && document.body.classList.contains(BODY_CLASS)) {
      setFocusMode(false);
    }

    control.hidden = !available;
    const active = document.body.classList.contains(BODY_CLASS);
    control.setAttribute('aria-pressed', String(active));
    control.setAttribute('aria-label', active ? 'Thoát chế độ tập trung đọc' : 'Bật chế độ tập trung đọc');

    const label = control.querySelector('.ldd-reading-focus-toggle-label');
    if (label) label.textContent = active ? 'Thoát tập trung' : 'Tập trung đọc';
  }

  function setFocusMode(enabled) {
    const active = Boolean(enabled && isReadingStageOpen());
    document.body.classList.toggle(BODY_CLASS, active);

    const control = ensureButton();
    control.setAttribute('aria-pressed', String(active));
    control.setAttribute('aria-label', active ? 'Thoát chế độ tập trung đọc' : 'Bật chế độ tập trung đọc');
    const label = control.querySelector('.ldd-reading-focus-toggle-label');
    if (label) label.textContent = active ? 'Thoát tập trung' : 'Tập trung đọc';
    control.hidden = !isReadingStageOpen();
  }

  function scheduleSync() {
    if (syncQueued) return;
    syncQueued = true;
    window.requestAnimationFrame(function () {
      syncQueued = false;
      syncButton();
    });
  }

  function start() {
    page = document.getElementById(PAGE_ID);
    if (!page || !document.body) return;

    ensureButton();
    observer = new MutationObserver(scheduleSync);
    observer.observe(page, {
      attributes: true,
      attributeFilter: ['class', 'style'],
      childList: true,
      subtree: true
    });

    document.addEventListener('click', function (event) {
      const tabButton = event.target.closest && event.target.closest('[data-main-target]');
      if (tabButton && tabButton.getAttribute('data-main-target') !== PAGE_ID) {
        setFocusMode(false);
      }
      scheduleSync();
    }, true);

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && document.body.classList.contains(BODY_CLASS)) {
        setFocusMode(false);
      }
    });

    syncButton();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
