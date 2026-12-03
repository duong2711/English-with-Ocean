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
    buildBooksIllustration(sidebar);
    sidebar.appendChild(make('div', 'ldd-preview-footer', 'LDD English · Học tập mỗi ngày'));

    const banner = document.getElementById('impersonation-banner');
    if (banner && banner.parentNode) banner.insertAdjacentElement('afterend', sidebar);
    else document.body.insertBefore(sidebar, document.body.firstChild);
  }

  function buildBooksIllustration(sidebar) {
    if (!sidebar || sidebar.querySelector('.ldd-preview-books')) return;
    const art = make('div', 'ldd-preview-books');
    art.setAttribute('aria-hidden', 'true');
    art.innerHTML = '<svg viewBox="0 0 220 142" role="presentation"><defs><linearGradient id="lddBookBlue" x1="0" y1="0" x2="0.9" y2="1"><stop stop-color="#77b8f1"/><stop offset="1" stop-color="#2366b2"/></linearGradient><linearGradient id="lddBookNavy" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#6fa8e9"/><stop offset="1" stop-color="#1b4c8e"/></linearGradient><linearGradient id="lddBookGold" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffe08a"/><stop offset="1" stop-color="#e7a52d"/></linearGradient></defs><ellipse cx="109" cy="128" rx="96" ry="8" fill="#b9d8f6" opacity=".52"/><g fill="none" stroke-linecap="round"><path d="M28 113c-9-22-8-39 4-59 3 19 2 31-4 45 13-18 26-24 43-26-12 15-24 22-39 26 18 2 30 11 36 25" fill="#9cc8ef" stroke="#82b8e8" stroke-width="2"/><path d="M190 113c9-22 8-39-4-59-3 19-2 31 4 45-13-18-26-24-43-26 12 15 24 22 39 26-18 2-30 11-36 25" fill="#9cc8ef" stroke="#82b8e8" stroke-width="2"/><path d="M42 105c-3-21 0-35 12-49 1 16-2 27-10 39 15-12 28-14 42-11-13 10-25 14-39 14 15 5 22 13 25 24" fill="#c5e1fa" stroke="#a4ccee" stroke-width="2"/><path d="M177 105c3-21 0-35-12-49-1 16 2 27 10 39-15-12-28-14-42-11 13 10 25 14 39 14-15 5-22 13-25 24" fill="#c5e1fa" stroke="#a4ccee" stroke-width="2"/></g><g stroke-linejoin="round"><path d="M32 101 176 91l26 14-150 16-20-12z" fill="url(#lddBookNavy)" stroke="#194f91" stroke-width="2"/><path d="m32 101 144-10 18 10-143 14z" fill="#7eb6ef" stroke="#255d9e" stroke-width="1.5"/><path d="m48 91 125-9 24 13-132 12-20-10z" fill="#fff" stroke="#b6cfea" stroke-width="2"/><path d="m48 91 125-9 15 9-127 11z" fill="#f8fbff" stroke="#bfd6ee" stroke-width="1"/><path d="m48 82 124-8 25 13-133 12-20-10z" fill="url(#lddBookGold)" stroke="#c88c27" stroke-width="2"/><path d="m48 82 124-8 16 9-130 10z" fill="#ffe39b"/><path d="m61 70 111-7 24 12-123 10-20-9z" fill="#fff" stroke="#aac8e7" stroke-width="2"/><path d="m61 70 111-7 15 8-115 9z" fill="#f7fbff"/><path d="m65 60 106-7 25 12-116 9-20-9z" fill="url(#lddBookBlue)" stroke="#20558e" stroke-width="2"/><path d="m65 60 106-7 16 8-110 8z" fill="#8fc3f2"/><path d="m75 49 92-5 21 11-103 8-17-9z" fill="url(#lddBookNavy)" stroke="#194b86" stroke-width="2"/><path d="m75 49 92-5 14 8-96 7z" fill="#78a9df"/><path d="M77 45 88 37l75-2 12 8-94 8z" fill="#2f6cae" stroke="#19477d" stroke-width="2"/><path d="m88 37 75-2 12 8-94 8z" fill="#80b8ec"/><path d="M79 49h91" stroke="#d8ebfc" stroke-width="2" opacity=".9"/><path d="M52 84h128M42 104h142" stroke="#fff" stroke-width="1.5" opacity=".65"/></g><g fill="#6faee6"><path d="M23 74c-10-11-13-22-10-34 12 6 18 17 18 30M34 58c-3-16 1-27 11-37 7 14 5 26-5 39M197 70c10-11 13-22 10-34-12 6-18 17-18 30M186 55c3-16-1-27-11-37-7 14-5 26 5 39"/></g><g fill="#b2d7f6"><path d="m19 92 10-13 10 16M201 93l-10-14-10 17"/></g></svg>';
    const footer = sidebar.querySelector('.ldd-preview-footer');
    if (footer) footer.insertAdjacentElement('beforebegin', art);
    else sidebar.appendChild(art);
  }

  function buildCalendarIllustration(week) {
    if (!week || week.querySelector('.ldd-preview-calendar-art')) return;
    const art = make('div', 'ldd-preview-calendar-art');
    art.setAttribute('aria-hidden', 'true');
    art.innerHTML = '<svg viewBox="0 0 92 98" role="presentation"><ellipse cx="47" cy="91" rx="36" ry="5" fill="#c8dff8" opacity=".65"/><rect x="9" y="15" width="74" height="70" rx="12" fill="#fff" stroke="#b7d2f3" stroke-width="2"/><path d="M9 27a12 12 0 0 1 12-12h50a12 12 0 0 1 12 12v12H9z" fill="#2f86df"/><path d="M27 9v17M65 9v17" stroke="#145da9" stroke-width="7" stroke-linecap="round"/><path d="M27 10v17M65 10v17" stroke="#d8ecff" stroke-width="3" stroke-linecap="round"/><g fill="#eaf4ff" stroke="#bbd5f2"><rect x="19" y="46" width="14" height="13" rx="3"/><rect x="39" y="46" width="14" height="13" rx="3"/><rect x="59" y="46" width="14" height="13" rx="3"/><rect x="19" y="66" width="14" height="11" rx="3"/><rect x="39" y="66" width="14" height="11" rx="3"/><rect x="59" y="66" width="14" height="11" rx="3"/></g><g fill="none" stroke="#f09b36" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m22 52 3 3 5-6M42 52l3 3 5-6M62 52l3 3 5-6M22 71l3 3 5-6M42 71l3 3 5-6M62 71l3 3 5-6"/></g><circle cx="77" cy="20" r="6" fill="#ffbd39"/></svg>';
    week.appendChild(art);
  }

  function buildPenguinIllustration(companion) {
    if (!companion || companion.querySelector('.ldd-preview-penguin')) return;
    const penguin = make('div', 'ldd-preview-penguin');
    penguin.setAttribute('aria-hidden', 'true');
    penguin.innerHTML = '<svg viewBox="0 0 144 132" role="presentation"><ellipse cx="72" cy="123" rx="42" ry="6" fill="#0b3970" opacity=".28"/><path d="M31 64c-15-5-20 5-17 22 2 12 11 19 24 17M113 64c15-5 20 5 17 22-2 12-11 19-24 17" fill="#173e78" stroke="#0c2f5e" stroke-width="3"/><ellipse cx="72" cy="65" rx="42" ry="50" fill="#182f4d" stroke="#0c2f5e" stroke-width="3"/><ellipse cx="72" cy="74" rx="29" ry="35" fill="#f7fbff"/><path d="M30 41c5-21 21-33 42-33s37 12 42 33" fill="none" stroke="#1e6fc4" stroke-width="10" stroke-linecap="round"/><path d="M28 40c0-10 7-16 14-16 8 0 13 7 13 16M116 40c0-10-7-16-14-16-8 0-13 7-13 16" fill="#54a7ee" stroke="#1459a1" stroke-width="3"/><circle cx="56" cy="58" r="8" fill="#fff"/><circle cx="88" cy="58" r="8" fill="#fff"/><circle cx="58" cy="60" r="3.5" fill="#102f56"/><circle cx="86" cy="60" r="3.5" fill="#102f56"/><path d="m64 69 8 8 8-8z" fill="#ffac34" stroke="#de7a20" stroke-width="1.5" stroke-linejoin="round"/><path d="M37 79c5 18 16 34 35 34s30-16 35-34c-6-7-14-11-21-11H58c-8 0-15 4-21 11z" fill="#1769c2"/><path d="M46 83h52l-4 24H50z" fill="#f6fbff" stroke="#0d559f" stroke-width="2"/><path d="M72 83v24" stroke="#9cc7ee" stroke-width="2"/><path d="M61 91h8m7 0h8" stroke="#dbeeff" stroke-width="2" stroke-linecap="round"/><text x="72" y="104" text-anchor="middle" font-size="7" font-family="Arial,sans-serif" font-weight="800" fill="#1769c2">LDD</text><path d="M42 113c-7 2-10 8-6 11 8 3 16 2 22-1l-1-7M102 113c7 2 10 8 6 11-8 3-16 2-22-1l1-7" fill="#ffb23c" stroke="#d8861e" stroke-width="2"/><g fill="#ffdf69"><path d="m18 53 3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z"/><path d="m123 40 2 5 6 1-5 4 1 6-5-3-5 3 1-6-5-4 6-1z"/></g></svg>';
    companion.insertBefore(penguin, companion.firstChild);
  }

  function buildHomeDecorations() {
    const home = document.getElementById('tab-trang-chu');
    if (!home) return false;
    const actionIcons = {
      'tab-tu-vung': '📚',
      'tab-ngu-phap': '🎓',
      'tab-giai-tri': '🎮',
      'tab-kiem-tra': '📋'
    };
    home.querySelectorAll('.ldd-home-action[data-ldd-target]').forEach(function (card) {
      const glyph = card.querySelector('.ldd-home-action-icon');
      const value = actionIcons[card.dataset.lddTarget];
      if (glyph && value && glyph.dataset.previewIllustrated !== '1') {
        glyph.textContent = value;
        glyph.dataset.previewIllustrated = '1';
      }
    });
    const intro = home.querySelector('.ldd-home-intro');
    if (intro && !intro.querySelector('.ldd-preview-student')) {
      const student = document.createElement('img');
      student.className = 'ldd-preview-student';
      student.src = '/assets/ldd-home-student.webp';
      student.alt = '';
      student.setAttribute('aria-hidden', 'true');
      student.loading = 'eager';
      student.decoding = 'async';
      intro.appendChild(student);
    }
    buildCalendarIllustration(home.querySelector('.ldd-study-week'));
    home.querySelectorAll('.ldd-study-companion').forEach(buildPenguinIllustration);
    return true;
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
  }

  function observe() {
    const inside = document.getElementById('inside');
    function observeHomeDecorations() {
      const home = document.getElementById('tab-trang-chu');
      if (!home || home.dataset.lddPreviewDecorObserved === '1') return;
      home.dataset.lddPreviewDecorObserved = '1';
      const decorationObserver = new MutationObserver(function () { buildHomeDecorations(); });
      decorationObserver.observe(home, { childList: true, subtree: true });
      buildHomeDecorations();
    }
    observeHomeDecorations();
    if (inside) {
      new MutationObserver(function () {
        observeHomeDecorations();
        syncLayout();
      }).observe(inside, { childList: true });
    }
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