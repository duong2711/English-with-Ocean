/* LDD English — site-wide blue theme preview shell.
   No learning, scoring, authentication, or account logic is changed. */
(function () {
  'use strict';

  const previewParam = new URLSearchParams(window.location.search).get('ldd-home-preview');
  let previewRemembered = false;
  try {
    if (previewParam === '0') window.sessionStorage.removeItem('ldd-home-blue-preview');
    if (previewParam === '1') window.sessionStorage.setItem('ldd-home-blue-preview', '1');
    previewRemembered = window.sessionStorage.getItem('ldd-home-blue-preview') === '1';
  } catch (_) {}
  if (previewParam !== '1' && previewParam !== '0' && !previewRemembered) return;
  if (previewParam === '0') return;
  if (window.__LDDHomeBluePreviewInstalled) return;
  window.__LDDHomeBluePreviewInstalled = true;

  const ICONS = {
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    platform: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M4 7h16M8 11h8M8 14h6"/>',
    roadmap: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 4V2m8 2V2M7 9h4M7 13h10M7 17h7"/>',
    skills: '<path d="M4 13v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="12" width="4" height="7" rx="2"/><rect x="17" y="12" width="4" height="7" rx="2"/><path d="M17 19a5 5 0 0 1-5 3h-2"/>',
    test: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3.5h6M8.5 10h7M8.5 14h7M8.5 18h4"/>',
    game: '<path d="M7 7h10a4 4 0 0 1 3.9 3.1l1 5.3a2.4 2.4 0 0 1-4 2.2l-2.2-2H8.3l-2.2 2a2.4 2.4 0 0 1-4-2.2l1-5.3A4 4 0 0 1 7 7z"/><path d="M8 10v4m-2-2h4M16 11h.01M18 14h.01"/>',
    profile: '<circle cx="12" cy="8" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18M8 14h3m-3 3h7"/>',
    guide: '<circle cx="12" cy="12" r="9"/><path d="M9.7 9a2.4 2.4 0 1 1 4.1 1.7c-1.1 1-1.8 1.3-1.8 2.8M12 17.2h.01"/>',
    search: '<circle cx="10.8" cy="10.8" r="6.5"/><path d="m16 16 4.5 4.5"/>'
  };

  const GROUPS = [
    { label: 'Nền tảng', icon: 'platform', items: [
      ['Phiên âm', 'tab-phien-am'], ['Từ vựng', 'tab-tu-vung'], ['Ngữ pháp', 'tab-ngu-phap']
    ]},
    { label: 'Lộ trình học', icon: 'roadmap', items: [
      ['Mất gốc', 'tab-mat-goc'], ['THCS', 'tab-thi-thcs'], ['THPT', 'tab-thi-thpt'],
      ['Đi làm', 'tab-di-lam'], ['IELTS', 'tab-ielts']
    ]},
    { label: 'Luyện kỹ năng', icon: 'skills', items: [
      ['Nghe', 'tab-luyen-nghe'], ['Nói', 'tab-luyen-noi'], ['Đọc', 'tab-luyen-doc'], ['Viết', 'tab-luyen-viet']
    ]}
  ];

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function icon(name) {
    const node = make('span', 'ldd-preview-icon');
    node.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || ICONS.platform) + '</svg>';
    return node;
  }

  function routeTo(target) {
    if (target === 'tab-trang-chu') {
      const homeButton = document.getElementById('ldd-home-main-tab');
      if (homeButton) { homeButton.click(); return; }
    }
    const original = document.querySelector('#header-tabs-nav .main-tab-btn[data-main-target="' + target + '"]')
      || document.querySelector('#account-menu .main-tab-btn[data-main-target="' + target + '"]')
      || document.querySelector('.main-tab-btn[data-main-target="' + target + '"]');
    if (original) { original.click(); return; }
    if (window.LDDNavigation && typeof window.LDDNavigation.goToTab === 'function') {
      window.LDDNavigation.goToTab(target);
    }
  }

  function navButton(label, target, iconName) {
    const button = make('button', 'ldd-preview-nav-item');
    button.type = 'button';
    button.dataset.lddPreviewTarget = target;
    button.appendChild(icon(iconName || 'platform'));
    button.appendChild(make('span', '', label));
    button.addEventListener('click', function () { routeTo(target); });
    return button;
  }

  function addGroup(nav, group) {
    const details = document.createElement('details');
    details.className = 'ldd-preview-group';
    const summary = document.createElement('summary');
    summary.appendChild(icon(group.icon));
    summary.appendChild(make('span', '', group.label));
    summary.appendChild(make('span', 'ldd-preview-chevron', '›'));
    details.appendChild(summary);

    const subnav = make('div', 'ldd-preview-subnav');
    group.items.forEach(function (item) {
      subnav.appendChild(navButton(item[0], item[1], group.icon));
    });
    details.appendChild(subnav);
    nav.appendChild(details);
    return details;
  }

  function buildSidebar() {
    if (document.getElementById('ldd-home-preview-sidebar')) return;
    const sidebar = make('aside', '', null);
    sidebar.id = 'ldd-home-preview-sidebar';
    sidebar.setAttribute('aria-label', 'Điều hướng LDD English');

    const brand = make('div', 'ldd-preview-brand');
    const logo = document.querySelector('.header-logo .logo-badge');
    if (logo && logo.src) {
      const img = document.createElement('img');
      img.src = logo.src;
      img.alt = 'LDD English';
      img.decoding = 'async';
      brand.appendChild(img);
    }
    const copy = make('span', 'ldd-preview-brand-copy');
    copy.appendChild(make('strong', '', 'LDD English'));
    copy.appendChild(make('small', '', 'Đưa tiếng Anh vào đời sống'));
    brand.appendChild(copy);
    sidebar.appendChild(brand);

    const nav = document.createElement('nav');
    nav.setAttribute('aria-label', 'Các khu vực học tập');
    nav.appendChild(navButton('Trang chủ', 'tab-trang-chu', 'home'));
    GROUPS.forEach(function (group) { addGroup(nav, group); });
    nav.appendChild(navButton('Kiểm tra', 'tab-kiem-tra', 'test'));
    nav.appendChild(navButton('Giải trí', 'tab-giai-tri', 'game'));

    nav.appendChild(make('div', 'ldd-preview-separator'));
    const profile = make('button', 'ldd-preview-nav-item');
    profile.type = 'button';
    profile.appendChild(icon('profile'));
    profile.appendChild(make('span', '', 'Hồ sơ'));
    profile.addEventListener('click', function () {
      const button = document.getElementById('open-profile-btn');
      if (button) button.click();
    });
    nav.appendChild(profile);
    nav.appendChild(navButton('Lịch học', 'tab-lich-hoc', 'calendar'));
    nav.appendChild(navButton('Hướng dẫn', 'tab-huong-dan', 'guide'));

    sidebar.appendChild(nav);
    sidebar.appendChild(make('div', 'ldd-preview-footer', 'LDD English · Học tập mỗi ngày'));

    const banner = document.getElementById('impersonation-banner');
    if (banner && banner.parentNode) banner.insertAdjacentElement('afterend', sidebar);
    else document.body.insertBefore(sidebar, document.body.firstChild);
  }

  function buildSearch() {
    if (document.getElementById('ldd-home-preview-search')) return;
    const wrap = make('label', '', null);
    wrap.id = 'ldd-home-preview-search';
    wrap.setAttribute('aria-label', 'Tìm nhanh mục học tập');
    wrap.appendChild(icon('search'));
    const input = document.createElement('input');
    input.type = 'search';
    input.placeholder = 'Tìm mục học tập trong menu...';
    input.autocomplete = 'off';
    input.setAttribute('aria-label', 'Tìm nhanh mục học tập');
    wrap.appendChild(input);
    input.addEventListener('input', function () { filterNavigation(input.value); });
    const header = document.getElementById('site-header');
    const account = document.getElementById('account-area');
    if (header) {
      if (account && account.parentNode === header) header.insertBefore(wrap, account);
      else header.appendChild(wrap);
    }
  }

  function normalise(value) {
    return String(value || '').toLowerCase().normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').trim();
  }

  function filterNavigation(query) {
    const sidebar = document.getElementById('ldd-home-preview-sidebar');
    if (!sidebar) return;
    const q = normalise(query);
    sidebar.querySelectorAll('.ldd-preview-nav-item').forEach(function (item) {
      item.hidden = !!q && !normalise(item.textContent).includes(q);
    });
    sidebar.querySelectorAll('.ldd-preview-group').forEach(function (group) {
      const summary = group.querySelector('summary');
      const buttons = Array.from(group.querySelectorAll('.ldd-preview-subnav .ldd-preview-nav-item'));
      const groupMatches = normalise(summary && summary.textContent).includes(q);
      let anyVisible = false;
      buttons.forEach(function (button) {
        const match = !q || groupMatches || normalise(button.textContent).includes(q);
        button.hidden = !match;
        if (match) anyVisible = true;
      });
      group.hidden = !!q && !groupMatches && !anyVisible;
      if (q && anyVisible) group.open = true;
      if (!q) group.open = false;
    });
    sidebar.querySelectorAll('.ldd-preview-separator').forEach(function (separator) {
      separator.hidden = !!q;
    });
  }

  function loggedIn() {
    const account = document.getElementById('account-area');
    return !!account && window.getComputedStyle(account).display !== 'none';
  }

  function activePanel() {
    return document.querySelector('#inside > .main-tab-content.active');
  }

  function syncNavState() {
    const active = activePanel();
    const target = active ? active.id : '';
    const sidebar = document.getElementById('ldd-home-preview-sidebar');
    if (!sidebar) return;
    sidebar.querySelectorAll('[data-ldd-preview-target]').forEach(function (button) {
      const current = button.dataset.lddPreviewTarget === target;
      button.classList.toggle('is-active', current);
      if (current) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
  }

  function syncLayout() {
    // Activate the preview for every authenticated app view. Do not depend on
    // which panel is currently active: auth and navigation initialise at
    // different times and the shell must never disappear between sections.
    const active = activePanel();
    const show = loggedIn();
    document.body.classList.toggle('ldd-blue-app-theme-active', show);
    syncNavState();
    const sidebar = document.getElementById('ldd-home-preview-sidebar');
    if (sidebar && active) {
      sidebar.querySelectorAll('.ldd-preview-group').forEach(function (group) {
        const containsCurrent = !!group.querySelector(
          '[data-ldd-preview-target="' + active.id + '"]'
        );
        if (containsCurrent) group.open = true;
      });
    }
    if (show) {
      try { window.sessionStorage.removeItem('ldd-home-blue-preview'); } catch (_) {}
    }
  }

  function observe() {
    const inside = document.getElementById('inside');
    const account = document.getElementById('account-area');
    if (account) {
      new MutationObserver(syncLayout).observe(account, {
        attributes: true, attributeFilter: ['style', 'class']
      });
    }
    if (inside) {
      const panelObservers = new WeakSet();
      function bindPanels() {
        inside.querySelectorAll(':scope > .main-tab-content').forEach(function (panel) {
          if (panelObservers.has(panel)) return;
          panelObservers.add(panel);
          new MutationObserver(function () {
            syncLayout();
            syncNavState();
          }).observe(panel, { attributes: true, attributeFilter: ['class'] });
        });
      }
      new MutationObserver(function () {
        bindPanels();
        syncLayout();
      }).observe(inside, { childList: true });
      bindPanels();
    }
    window.addEventListener('resize', syncLayout, { passive: true });
    window.addEventListener('popstate', syncLayout);
    document.addEventListener('click', function (event) {
      if (event.target.closest('#header-tabs-nav .main-tab-btn, #account-menu .main-tab-btn, #ldd-home-main-tab')) {
        window.setTimeout(syncLayout, 0);
      }
    }, true);
    syncLayout();
  }

  function init() {
    buildSidebar();
    buildSearch();
    observe();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();