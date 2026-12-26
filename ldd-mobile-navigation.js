(function () {
  'use strict';
  const narrow = window.matchMedia('(max-width: 767px)');
  function init() {
    const nav = document.getElementById('header-tabs-nav');
    if (!nav || document.getElementById('ldd-mobile-more')) return;
    const more = document.createElement('button');
    more.type = 'button';
    more.id = 'ldd-mobile-more';
    more.className = 'header-tab-btn';
    more.textContent = 'Thêm';
    more.setAttribute('aria-expanded', 'false');
    more.setAttribute('aria-controls', 'ldd-mobile-more-menu');
    nav.appendChild(more);
    const menu = document.createElement('div');
    menu.id = 'ldd-mobile-more-menu';
    menu.setAttribute('aria-label', 'Thêm mục');
    document.body.appendChild(menu);
    const entries = [
      ['Lộ trình', null],
      ['Mất gốc', 'tab-mat-goc'], ['THCS', 'tab-thi-thcs'],
      ['THPT', 'tab-thi-thpt'], ['Đi làm', 'tab-di-lam'], ['IELTS', 'tab-ielts'],
      ['Giải trí', 'tab-giai-tri'], ['Cửa hàng', 'tab-cua-hang']
    ];
    entries.forEach(function (entry) {
      if (!entry[1]) {
        const heading = document.createElement('strong');
        heading.textContent = entry[0];
        menu.appendChild(heading);
        return;
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'header-tab-btn';
      button.textContent = entry[0];
      button.dataset.mobileTarget = entry[1];
      button.addEventListener('click', function () {
        const original = document.querySelector('.main-tab-btn[data-main-target="' + entry[1] + '"]');
        close(false);
        if (original) original.click();
      });
      menu.appendChild(button);
    });
    function close(focus) {
      menu.classList.remove('open');
      more.setAttribute('aria-expanded', 'false');
      if (focus) more.focus();
    }
    more.addEventListener('click', function (event) {
      event.stopPropagation();
      if (menu.classList.contains('open')) { close(false); return; }
      // Close the existing dropdowns through their own outside-click handler.
      document.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      menu.classList.add('open');
      more.setAttribute('aria-expanded', 'true');
      menu.querySelector('button').focus();
    });
    document.addEventListener('click', function (event) {
      if (!menu.contains(event.target) && !more.contains(event.target)) close(false);
    }, true);
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && menu.classList.contains('open')) { event.preventDefault(); close(true); }
      if (event.key === 'Escape') {
        nav.querySelectorAll('.header-tab-dropdown.open').forEach(function (group) {
          const trigger = group.querySelector('.main-tab-dropdown-btn');
          const popup = group._dropdownMenuEl || group.querySelector('.header-tab-dropdown-menu');
          group.classList.remove('open');
          if (popup) popup.classList.remove('open');
          if (trigger) trigger.focus();
        });
      }
    });
    function sync() {
      const active = document.querySelector('.main-tab-content.active');
      const target = active && active.id;
      const inMore = entries.some(function (entry) { return entry[1] === target; });
      more.classList.toggle('active', inMore);
      if (inMore) more.setAttribute('aria-current', 'page');
      else more.removeAttribute('aria-current');
      menu.querySelectorAll('[data-mobile-target]').forEach(function (button) {
        const selected = button.dataset.mobileTarget === target;
        button.classList.toggle('active', selected);
        if (selected) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
      });
      // The existing parent state observer may select a hidden original.
      if (inMore && narrow.matches) more.classList.add('active');
    }
    const observer = new MutationObserver(sync);
    document.querySelectorAll('.main-tab-content').forEach(function (panel) {
      observer.observe(panel, { attributes: true, attributeFilter: ['class'] });
    });
    function placeMenus() {
      if (!narrow.matches) return;
      nav.querySelectorAll('.header-tab-dropdown.open').forEach(function (group) {
        const trigger = group.querySelector('.main-tab-dropdown-btn');
        const popup = group._dropdownMenuEl || group.querySelector('.header-tab-dropdown-menu');
        if (!trigger || !popup) return;
        const rect = trigger.getBoundingClientRect();
        const height = popup.getBoundingClientRect().height;
        popup.style.top = Math.max(8, rect.top - height - 6) + 'px';
        popup.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - popup.offsetWidth - 8)) + 'px';
        popup.style.maxHeight = Math.max(80, rect.top - 16) + 'px';
      });
    }
    nav.addEventListener('click', function () { requestAnimationFrame(placeMenus); });
    window.addEventListener('resize', function () {
      if (!narrow.matches) close(false);
      placeMenus();
    }, { passive: true });
    // Hide the bar while the visual viewport is reduced by a software keyboard.
    let baseline = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    function viewport() {
      const vv = window.visualViewport;
      const height = vv ? vv.height : window.innerHeight;
      const editing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') || document.activeElement?.isContentEditable;
      if (!editing) baseline = height;
      document.body.classList.toggle('ldd-mobile-nav-editing', !!(editing && baseline - height > 120));
    }
    document.addEventListener('focusin', viewport);
    document.addEventListener('focusout', function () { requestAnimationFrame(viewport); });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', viewport, { passive: true });
    // Existing film/game shells can explicitly suppress the main navigation.
    window.LDDMobileNavigation = { setHidden: function (hidden) {
      document.body.classList.toggle('ldd-mobile-nav-hidden', !!hidden);
      if (hidden) close(false);
    } };
    function updateReady() {
      document.body.classList.toggle('ldd-mobile-nav-ready', !!document.getElementById('ldd-home-main-tab'));
    }
    new MutationObserver(updateReady).observe(nav, { childList: true });
    document.addEventListener('fullscreenchange', function () {
      document.body.classList.toggle('ldd-mobile-nav-hidden', !!document.fullscreenElement);
      if (document.fullscreenElement) close(false);
    });
    updateReady();
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}());
