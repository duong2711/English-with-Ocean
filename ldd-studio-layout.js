/* LDD Studio navigation shell
   Uses the original main-tab buttons as the action layer. The new sidebar is
   presentation/navigation only; it does not replace learning modules or state.
*/
(function () {
  'use strict';
  if (window.LDDStudioLayout) return;

  const sections = [
    { heading: 'TỔNG QUAN', items: [{ label: 'Trang chủ', target: 'tab-trang-chu', icon: 'home' }] },
    { heading: 'NỀN TẢNG', items: [
      { label: 'Phiên âm', target: 'tab-phien-am', icon: 'audio' },
      { label: 'Từ vựng', target: 'tab-tu-vung', icon: 'book' },
      { label: 'Ngữ pháp', target: 'tab-ngu-phap', icon: 'grammar' }
    ]},
    { heading: 'LỘ TRÌNH', items: [
      { label: 'Mất gốc', target: 'tab-mat-goc', icon: 'leaf' },
      { label: 'THCS', target: 'tab-thi-thcs', icon: 'school' },
      { label: 'THPT', target: 'tab-thi-thpt', icon: 'graduation' },
      { label: 'Đi làm', target: 'tab-di-lam', icon: 'briefcase' },
      { label: 'IELTS', target: 'tab-ielts', icon: 'globe' }
    ]},
    { heading: 'LUYỆN KỸ NĂNG', items: [
      { label: 'Nghe', target: 'tab-luyen-nghe', icon: 'headphones' },
      { label: 'Nói', target: 'tab-luyen-noi', icon: 'mic' },
      { label: 'Đọc', target: 'tab-luyen-doc', icon: 'file' },
      { label: 'Viết', target: 'tab-luyen-viet', icon: 'pen' }
    ]},
    { heading: 'KHÁM PHÁ', items: [
      { label: 'Kiểm tra', target: 'tab-kiem-tra', icon: 'check' },
      { label: 'Giải trí', target: 'tab-giai-tri', icon: 'game' }
    ]},
    { heading: 'CÁ NHÂN', items: [
      { label: 'Hồ sơ', action: 'profile', icon: 'user' },
      { label: 'Lịch học', target: 'tab-lich-hoc', icon: 'calendar' },
      { label: 'Hướng dẫn', target: 'tab-huong-dan', icon: 'help' }
    ]}
  ];

  const paths = {
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    audio: '<path d="M3 10v4m4-7v10m4-13v16m4-12v8m4-11v14m3-10v6"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5z"/><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20"/>',
    grammar: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 8h8M8 12h5M8 16h8"/>',
    leaf: '<path d="M20 4c-8 0-14 3-14 10a6 6 0 0 0 6 6c7 0 10-6 8-16Z"/><path d="M4 21c3-6 7-9 13-12"/>',
    school: '<path d="m3 9 9-5 9 5-9 5-9-5Z"/><path d="M7 12v5c3 2 7 2 10 0v-5m5-3v7"/>',
    graduation: '<path d="m2 9 10-5 10 5-10 5L2 9Z"/><path d="M6 12v5c4 3 8 3 12 0v-5m4-3v8"/>',
    briefcase: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 12h18M10 12v2h4v-2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',
    headphones: '<path d="M3 13v-2a9 9 0 0 1 18 0v2"/><rect x="3" y="12" width="4" height="7" rx="2"/><rect x="17" y="12" width="4" height="7" rx="2"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v4m-4 0h8"/>',
    file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5M9 13h6m-6 4h6"/>',
    pen: '<path d="m4 16-.8 4.8L8 20l11-11a2.8 2.8 0 0 0-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>',
    check: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="m8 12 2.5 2.5L16 9"/>',
    game: '<path d="M7 8h10a4 4 0 0 1 3.8 3l1 5.5a2 2 0 0 1-3.3 1.8L16 16H8l-2.5 2.3a2 2 0 0 1-3.3-1.8l1-5.5A4 4 0 0 1 7 8Z"/><path d="M8 11v4m-2-2h4m6-1h.01M18 14h.01"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h3m-3 3h7"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 1 1 4.5 1.8c-1.2 1.1-2 1.4-2 3m0 3h.01"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>'
  };

  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = paths[name] || paths.book;
    return svg;
  }

  function makeButton(item) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ldd-studio-nav-link';
    button.dataset.target = item.target || '';
    button.dataset.action = item.action || '';
    button.setAttribute('aria-label', item.label);
    const label = document.createElement('span');
    label.textContent = item.label;
    button.append(icon(item.icon), label);
    button.addEventListener('click', function () {
      if (item.action === 'profile') {
        const profile = document.getElementById('open-profile-btn');
        if (profile) profile.click();
      } else if (item.target) {
        const trigger = Array.from(document.querySelectorAll('.main-tab-btn[data-main-target]'))
          .find(node => node.dataset.mainTarget === item.target);
        if (trigger) trigger.click();
        else if (window.LDDNavigation && typeof window.LDDNavigation.goToTab === 'function') {
          window.LDDNavigation.goToTab(item.target, { smooth: false });
        }
      }
      closeDrawer();
      window.requestAnimationFrame(syncActive);
    });
    return button;
  }

  let sidebar, scrim, dock, toggle, topLabel;
  function closeDrawer() {
    document.body.classList.remove('ldd-studio-nav-open');
    if (scrim) scrim.setAttribute('aria-hidden', 'true');
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
  }
  function openDrawer() {
    document.body.classList.add('ldd-studio-nav-open');
    if (scrim) scrim.setAttribute('aria-hidden', 'false');
    if (toggle) toggle.setAttribute('aria-expanded', 'true');
  }
  function activeTarget() {
    const panel = document.querySelector('#inside > .main-tab-content.active') || document.querySelector('#inside .main-tab-content.active');
    return panel ? panel.id : '';
  }
  function syncActive() {
    const active = activeTarget();
    document.querySelectorAll('.ldd-studio-nav-link[data-target], .ldd-studio-mobile-dock [data-target]').forEach(function (button) {
      const selected = !!active && button.dataset.target === active;
      button.classList.toggle('active', selected);
      if (selected) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    const label = document.querySelector('#ldd-studio-sidebar .ldd-studio-nav-link.active span');
    if (topLabel) topLabel.textContent = label ? label.textContent : 'Không gian học tập';
    const hideDock = /^tab-luyen-/.test(active) || active === 'tab-kiem-tra' || active === 'tab-giai-tri';
    if (dock) dock.classList.toggle('is-context-hidden', hideDock);
  }

  function createSidebar() {
    sidebar = document.createElement('aside');
    sidebar.id = 'ldd-studio-sidebar';
    sidebar.className = 'ldd-studio-sidebar';
    sidebar.setAttribute('aria-label', 'Điều hướng LDD English');

    const brand = document.createElement('div');
    brand.className = 'ldd-studio-brand';
    const oldLogo = document.querySelector('.header-logo img');
    const brandImg = document.createElement('img');
    if (oldLogo && oldLogo.src) brandImg.src = oldLogo.src;
    brandImg.alt = 'LDD English';
    brandImg.loading = 'eager';
    const brandCopy = document.createElement('div');
    brandCopy.className = 'ldd-studio-brand-copy';
    const title = document.createElement('strong');
    title.textContent = 'LDD English';
    const subtitle = document.createElement('span');
    subtitle.textContent = 'đưa tiếng Anh vào đời sống';
    brandCopy.append(title, subtitle);
    brand.append(brandImg, brandCopy);
    brand.addEventListener('click', function () {
      const home = document.querySelector('.main-tab-btn[data-main-target="tab-trang-chu"]');
      if (home) home.click();
      closeDrawer();
    });
    sidebar.appendChild(brand);

    const scroll = document.createElement('div');
    scroll.className = 'ldd-studio-nav-scroll';
    sections.forEach(function (section) {
      const group = document.createElement('section');
      group.className = 'ldd-studio-nav-group';
      const heading = document.createElement('div');
      heading.className = 'ldd-studio-nav-heading';
      heading.textContent = section.heading;
      group.appendChild(heading);
      section.items.forEach(function (item) { group.appendChild(makeButton(item)); });
      scroll.appendChild(group);
    });
    sidebar.appendChild(scroll);

    const foot = document.createElement('div');
    foot.className = 'ldd-studio-sidebar-foot';
    foot.innerHTML = '<div class="ldd-studio-side-note"><span class="ldd-studio-note-mark">L</span><span><strong>Học đều mỗi ngày</strong><small>Tiến bộ từ những bước nhỏ.</small></span></div>';
    sidebar.appendChild(foot);
    document.body.appendChild(sidebar);
  }

  function createMobileControls() {
    scrim = document.createElement('button');
    scrim.type = 'button';
    scrim.id = 'ldd-studio-scrim';
    scrim.className = 'ldd-studio-scrim';
    scrim.setAttribute('aria-label', 'Đóng menu điều hướng');
    scrim.setAttribute('aria-hidden', 'true');
    scrim.addEventListener('click', closeDrawer);
    document.body.appendChild(scrim);

    const header = document.getElementById('site-header');
    if (header) {
      toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.id = 'ldd-studio-menu-toggle';
      toggle.className = 'ldd-studio-menu-toggle';
      toggle.setAttribute('aria-label', 'Mở menu điều hướng');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.append(icon('menu'));
      toggle.addEventListener('click', function () {
        if (document.body.classList.contains('ldd-studio-nav-open')) closeDrawer();
        else openDrawer();
      });
      header.insertBefore(toggle, header.firstChild);

      topLabel = document.createElement('div');
      topLabel.id = 'ldd-studio-topbar-label';
      topLabel.className = 'ldd-studio-topbar-label';
      topLabel.textContent = 'Không gian học tập';
      const account = document.getElementById('account-area');
      if (account) header.insertBefore(topLabel, account);
      else header.appendChild(topLabel);
    }

    dock = document.createElement('nav');
    dock.id = 'ldd-studio-mobile-dock';
    dock.className = 'ldd-studio-mobile-dock';
    dock.setAttribute('aria-label', 'Điều hướng nhanh');
    [
      { label: 'Trang chủ', target: 'tab-trang-chu', icon: 'home' },
      { label: 'Từ vựng', target: 'tab-tu-vung', icon: 'book' },
      { label: 'Kiểm tra', target: 'tab-kiem-tra', icon: 'check' },
      { label: 'Giải trí', target: 'tab-giai-tri', icon: 'game' }
    ].forEach(function (item) { dock.appendChild(makeButton(item)); });
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'ldd-studio-nav-link ldd-studio-more';
    more.append(icon('menu'));
    const moreText = document.createElement('span');
    moreText.textContent = 'Khác';
    more.appendChild(moreText);
    more.addEventListener('click', openDrawer);
    dock.appendChild(more);
    document.body.appendChild(dock);
  }

  function bindObservers() {
    const oldNav = document.getElementById('header-tabs-nav');
    if (oldNav) oldNav.setAttribute('aria-hidden', 'true');
    document.addEventListener('click', function (event) {
      const original = event.target && event.target.closest
        ? event.target.closest('.main-tab-btn[data-main-target], #ldd-shop-account-link')
        : null;
      if (original) window.requestAnimationFrame(syncActive);
    }, true);
    window.addEventListener('popstate', syncActive);
    window.addEventListener('resize', closeDrawer);
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closeDrawer();
    });

    const account = document.getElementById('account-area');
    function syncAuth() {
      const loggedIn = !!account && window.getComputedStyle(account).display !== 'none';
      document.body.classList.toggle('ldd-studio-authenticated', loggedIn);
      if (!loggedIn) closeDrawer();
    }
    if (account) new MutationObserver(syncAuth).observe(account, { attributes: true, attributeFilter: ['style', 'class'] });
    syncAuth();
    syncActive();
  }

  function init() {
    document.body.classList.add('ldd-studio-layout-active');
    if (document.getElementById('ldd-studio-sidebar')) return;
    createSidebar();
    createMobileControls();
    bindObservers();
    window.LDDStudioLayout = { refresh: syncActive, openMenu: openDrawer, closeMenu: closeDrawer };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();