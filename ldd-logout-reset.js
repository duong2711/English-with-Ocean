/* LDD English: clear transient interface state when an account signs out. */
(function () {
  'use strict';
  const account = document.getElementById('account-area');
  if (!account || window.__lddLogoutResetInstalled) return;
  window.__lddLogoutResetInstalled = true;
  let hadSignedInView = false;
  let done = false;

  function readUserId() {
    const key = 'sb-ywqbaksmmtvwbojcgsdd-auth-token';
    for (const store of [window.localStorage, window.sessionStorage]) {
      try {
        const value = JSON.parse(store.getItem(key) || 'null');
        const session = value && value.access_token ? value :
          value && value.currentSession && value.currentSession.access_token ? value.currentSession :
          value && value.session && value.session.access_token ? value.session :
          Array.isArray(value) ? value[0] : null;
        if (session && session.user && session.user.id) return String(session.user.id);
      } catch (_) {}
    }
    return '';
  }

  function visible() {
    return getComputedStyle(account).display !== 'none' && account.getClientRects().length > 0;
  }

  function resetTransientUI() {
    if (done) return;
    done = true;
    try { localStorage.removeItem('ldd_active_main_tab'); } catch (_) {}
    try { localStorage.removeItem('ldd_active_ipa_subtab'); } catch (_) {}
    try { sessionStorage.removeItem('ldd_last_reading_position_v4'); } catch (_) {}

    document.body.removeAttribute('data-ldd-web-skin');
    document.querySelectorAll('.header-tab-dropdown.open').forEach(node => node.classList.remove('open'));
    const menu = document.getElementById('account-menu');
    if (menu) {
      menu.classList.remove('open', 'active');
      menu.setAttribute('aria-hidden', 'true');
    }
    ['profile-modal','avatar-crop-modal','create-student-account-modal',
     'vocab-weekly-test-overlay','kid-topic-complete-modal','kid-stage-hint-modal',
     'word-lookup-popup'].forEach(id => {
      const node = document.getElementById(id);
      if (node) node.style.display = 'none';
    });

    // The About Me image viewer is controlled by its open/closed class.
    // Do not leave an inline display:none that can survive the next login.
    const aboutGallery = document.getElementById('about-gallery-lightbox');
    if (aboutGallery) {
      aboutGallery.classList.remove('is-open');
      aboutGallery.setAttribute('aria-hidden', 'true');
      aboutGallery.style.removeProperty('display');
      aboutGallery.style.removeProperty('position');
      aboutGallery.style.removeProperty('inset');
      aboutGallery.style.removeProperty('z-index');
    }
    const banner = document.getElementById('impersonation-banner');
    if (banner) banner.style.display = 'none';
    document.querySelectorAll('audio,video').forEach(media => {
      try { media.pause(); } catch (_) {}
    });

    document.querySelectorAll('.main-tab-btn.active,.main-tab-content.active')
      .forEach(node => node.classList.remove('active'));
    const panel = document.getElementById('tab-phien-am');
    const button = document.querySelector('.main-tab-btn[data-main-target="tab-phien-am"]');
    if (panel) panel.classList.add('active');
    if (button) button.classList.add('active');

    window.dispatchEvent(new CustomEvent('ldd:account-logout-reset'));
    // Recreate the page runtime so no in-memory cache from the previous account survives.
    window.setTimeout(function () { window.location.reload(); }, 180);
  }

  function syncLoggedOutVisibility(isLoggedIn) {
    document.body.classList.toggle('ldd-auth-logged-out', !isLoggedIn);
    const inside = document.getElementById('inside');
    const header = document.getElementById('site-header');
    const footer = document.getElementById('site-footer');
    const nav = document.getElementById('header-tabs-nav');
    const previewSidebar = document.getElementById('ldd-home-preview-sidebar');
    [inside, header, footer, nav, previewSidebar].forEach(function (node) {
      if (!node) return;
      node.setAttribute('aria-hidden', isLoggedIn ? 'false' : 'true');
      node.inert = !isLoggedIn;
    });
  }

  // CSS guard is intentionally independent from per-tab styles: no private learning
  // panel may remain visible behind the login form after the auth state has ended.
  if (!document.getElementById('ldd-logout-visibility-guard')) {
    const style = document.createElement('style');
    style.id = 'ldd-logout-visibility-guard';
    style.textContent = [
      'body.ldd-auth-logged-out #site-header,',
      'body.ldd-auth-logged-out #site-footer,',
      'body.ldd-auth-logged-out #inside,',
      'body.ldd-auth-logged-out #inside > .main-tab-content,',
      'body.ldd-auth-logged-out #site-header #header-tabs-nav,',
      'body.ldd-auth-logged-out #ldd-home-preview-sidebar,',
      'body.ldd-auth-logged-out #ldd-tab-history-nav {',
      '  display: none !important;',
      '  visibility: hidden !important;',
      '  pointer-events: none !important;',
      '}'
    ].join('\\n');
    (document.head || document.documentElement).appendChild(style);
  }

  function check() {
    const hasSession = !!readUserId();
    const isVisible = visible();
    const isLoggedIn = hasSession && isVisible;
    syncLoggedOutVisibility(isLoggedIn);

    if (isLoggedIn) {
      hadSignedInView = true;
      done = false;
      return;
    }
    if (hadSignedInView && !hasSession && !isVisible) resetTransientUI();
  }

  new MutationObserver(check).observe(account, {
    attributes: true,
    attributeFilter: ['style','class','hidden']
  });
  window.addEventListener('storage', check);
  setTimeout(check, 0);
})();