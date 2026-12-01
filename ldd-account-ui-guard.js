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
    modal.setAttribute('aria-hidden', 'true');
  }

  function closeAccountMenu() {
    const menu = document.getElementById('account-menu');
    if (menu) menu.classList.remove('open');
    const burger = document.getElementById('account-burger');
    if (burger) burger.setAttribute('aria-expanded', 'false');
    const trigger = document.getElementById('account-trigger');
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
  }

  function closeOverlays() {
    closeProfileModal();
    closeAccountMenu();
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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', watchAccountVisibility, { once: true });
  } else {
    watchAccountVisibility();
  }
})();
