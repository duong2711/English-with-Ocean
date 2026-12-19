/* LDD English — Lucian UX/UI #103 breadcrumb state for the main navigation.
   The existing data-main-target buttons remain the source of truth for routing. */
(function () {
  'use strict';

  var nav = document.getElementById('header-tabs-nav');
  if (!nav || nav.dataset.lddNavigation103 === 'ready') return;
  nav.dataset.lddNavigation103 = 'ready';
  nav.setAttribute('aria-label', 'Điều hướng chính');

  var groups = Array.prototype.slice.call(nav.querySelectorAll('.header-tab-dropdown'));

  function menuFor(group) {
    return group._dropdownMenuEl || group.querySelector('.header-tab-dropdown-menu');
  }

  function cleanLabel(button) {
    if (!button) return '';
    var copy = button.cloneNode(true);
    copy.querySelectorAll('.tab-badge-count, .tab-badge-dot, .ldd-nav-current-crumb').forEach(function (node) {
      node.remove();
    });
    return String(copy.textContent || '').replace(/\\s+/g, ' ').trim();
  }

  function parentLabel(trigger) {
    if (!trigger) return '';
    var firstText = Array.prototype.find.call(trigger.childNodes, function (node) {
      return node.nodeType === 3 && String(node.nodeValue || '').trim();
    });
    return firstText ? String(firstText.nodeValue || '').replace(/\\s+/g, ' ').trim() : cleanLabel(trigger);
  }

  function ensureMenuHeading(group, menu, trigger) {
    if (!menu) return;
    var heading = menu.querySelector('.ldd-nav103-menu-heading');
    if (!heading) {
      heading = document.createElement('div');
      heading.className = 'ldd-nav103-menu-heading';
      heading.setAttribute('aria-hidden', 'true');
      menu.insertBefore(heading, menu.firstChild);
    }
    heading.textContent = parentLabel(trigger);
    menu.setAttribute('aria-label', 'Các mục trong ' + parentLabel(trigger));
  }

  function setCurrentChild(trigger, label) {
    var crumb = trigger.querySelector('.ldd-nav-current-crumb');
    if (!label) {
      if (crumb) crumb.remove();
      trigger.removeAttribute('data-ldd-current-child');
      trigger.setAttribute('aria-label', parentLabel(trigger));
      return;
    }
    if (!crumb) {
      crumb = document.createElement('span');
      crumb.className = 'ldd-nav-current-crumb';
      var arrow = trigger.querySelector('.dropdown-arrow');
      if (arrow) trigger.insertBefore(crumb, arrow);
      else trigger.appendChild(crumb);
    }
    crumb.textContent = label;
    trigger.dataset.lddCurrentChild = label;
    trigger.setAttribute('aria-label', parentLabel(trigger) + ' / ' + label);
  }

  function sync() {
    var panel = document.querySelector('.main-tab-content.active');
    var target = panel ? panel.id : '';
    groups.forEach(function (group) {
      var trigger = group.querySelector('.main-tab-dropdown-btn');
      var menu = menuFor(group);
      if (!trigger || !menu) return;

      ensureMenuHeading(group, menu, trigger);
      trigger.setAttribute('aria-haspopup', 'true');
      trigger.setAttribute('aria-expanded', String(group.classList.contains('open') || menu.classList.contains('open')));

      var activeChild = Array.prototype.find.call(
        menu.querySelectorAll('.main-tab-btn[data-main-target]'),
        function (button) { return button.dataset.mainTarget === target; }
      );
      setCurrentChild(trigger, activeChild ? cleanLabel(activeChild) : '');
    });
  }

  function closeMenusAndRestoreFocus() {
    var opened = groups.find(function (group) {
      var menu = menuFor(group);
      return group.classList.contains('open') || (menu && menu.classList.contains('open'));
    });
    if (!opened) return;
    groups.forEach(function (group) {
      group.classList.remove('open');
      var menu = menuFor(group);
      if (menu) menu.classList.remove('open');
      var trigger = group.querySelector('.main-tab-dropdown-btn');
      if (trigger) trigger.setAttribute('aria-expanded', 'false');
    });
    var trigger = opened.querySelector('.main-tab-dropdown-btn');
    if (trigger) trigger.focus();
  }

  var queued = false;
  function scheduleSync() {
    if (queued) return;
    queued = true;
    queueMicrotask(function () {
      queued = false;
      sync();
    });
  }

  document.querySelectorAll('.main-tab-content').forEach(function (panel) {
    new MutationObserver(scheduleSync).observe(panel, {
      attributes: true,
      attributeFilter: ['class']
    });
  });

  new MutationObserver(scheduleSync).observe(nav, { childList: true });
  groups.forEach(function (group) {
    var menu = menuFor(group);
    new MutationObserver(scheduleSync).observe(group, {
      attributes: true,
      attributeFilter: ['class']
    });
    if (menu) {
      new MutationObserver(scheduleSync).observe(menu, {
        attributes: true,
        attributeFilter: ['class']
      });
    }
  });

  document.addEventListener('click', function (event) {
    if (event.target.closest('#header-tabs-nav [data-main-target], #header-tabs-nav .main-tab-dropdown-btn')) {
      scheduleSync();
    }
  }, true);

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') closeMenusAndRestoreFocus();
  });

  window.addEventListener('popstate', scheduleSync);
  window.addEventListener('resize', scheduleSync, { passive: true });
  sync();
})();
