/* LDD account overlay guard.
 * Close the profile window whenever the learner navigates to another main tab.
 * Also dismiss account overlays immediately on logout, before async auth cleanup.
 */
(function () {
  'use strict';

  function getProfileModal() {
    return document.getElementById('profile-modal');
  }

  function closeProfileModal() {
    const modal = getProfileModal();
    if (!modal) return;
    modal.style.display = 'none';
    modal.classList.remove('ldd-profile-prefetching');
  }

  function closeAccountMenu() {
    const menu = document.getElementById('account-menu');
    if (menu) {
      menu.classList.remove('open', 'active');
      menu.setAttribute('aria-hidden', 'true');
    }
    const burger = document.getElementById('account-burger');
    const trigger = document.getElementById('account-trigger');
    if (burger && burger.hasAttribute('aria-expanded')) burger.setAttribute('aria-expanded', 'false');
    if (trigger && trigger.hasAttribute('aria-expanded')) trigger.setAttribute('aria-expanded', 'false');
  }

  function closeOverlays() {
    closeProfileModal();
    closeAccountMenu();
  }

  // Keep the profile window above account menus and full-screen UI layers.
  // Move the fixed overlay to the end of <body> so it cannot inherit a lower
  // stacking context from an application wrapper.
  function bringProfileToFront() {
    const modal = getProfileModal();
    if (!modal || modal.classList.contains('ldd-profile-prefetching')) return;
    closeAccountMenu();
    if (document.body && modal.parentNode === document.body && modal !== document.body.lastElementChild) {
      document.body.appendChild(modal);
    } else if (document.body && modal.parentNode !== document.body) {
      document.body.appendChild(modal);
    }
    if (modal.style.getPropertyValue('z-index') !== '2147483647' || modal.style.getPropertyPriority('z-index') !== 'important') {
      modal.style.setProperty('z-index', '2147483647', 'important');
    }
  }

  function watchProfileLayer() {
    const modal = getProfileModal();
    const openButton = document.getElementById('open-profile-btn');
    if (!modal || modal.dataset.lddTopLayerGuard === '1') return;
    modal.dataset.lddTopLayerGuard = '1';

    // Close the account menu in the capture phase, before the existing
    // profile-opening click handler makes the dialog visible.
    if (openButton) {
      openButton.addEventListener('click', function () {
        closeAccountMenu();
        bringProfileToFront();
      }, true);
    }

    // Also cover programmatic opens (e.g. shortcuts and reward-shop links).
    const observer = new MutationObserver(function () {
      if (modal.classList.contains('ldd-profile-prefetching')) return;
      if (window.getComputedStyle(modal).display !== 'none') bringProfileToFront();
    });
    observer.observe(modal, { attributes: true, attributeFilter: ['style', 'class'] });
  }

  // Capture phase guarantees the modal is dismissed before tab handlers run.
  document.addEventListener('click', function (event) {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;

    if (target.closest('[data-main-target]')) {
      closeProfileModal();
    }

    if (target.closest('#logout-btn, #device-gate-logout-btn, [data-action="logout"]')) {
      closeOverlays();
    }
  }, true);

  // Keep the modal from surviving browser Back/Forward navigation.
  window.addEventListener('popstate', closeProfileModal);
  window.addEventListener('hashchange', closeProfileModal);

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') closeProfileModal();
  });

  // A session can also end from expiry or from another tab, without a logout click.
  function watchAccountVisibility() {
    const account = document.getElementById('account-area');
    if (!account || account.dataset.lddOverlayGuard === '1') return;
    account.dataset.lddOverlayGuard = '1';
    new MutationObserver(function () {
      if (window.getComputedStyle(account).display === 'none') closeOverlays();
    }).observe(account, { attributes: true, attributeFilter: ['style', 'class'] });
  }

  function initAccountOverlayGuards() {
    watchAccountVisibility();
    watchProfileLayer();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAccountOverlayGuards, { once: true });
  } else {
    initAccountOverlayGuards();
  }
})();
