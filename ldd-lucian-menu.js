/* LDD English — viên màu trượt trên thanh tab, chuyển thể từ #039 của Lucian UX/UI Prompt
   (MIT, © 2026 Seokwoooo). Chỉ đo vị trí tab đang chọn; không đổi cách chuyển tab.
   Tắt thử: thêm ?lucian=0 vào địa chỉ. */
(function () {
  'use strict';
  if (new URLSearchParams(location.search).get('lucian') === '0') {
    var sheet = document.getElementById('ldd-lucian-menu-css');
    if (sheet) sheet.disabled = true;
    return;
  }
  var nav = document.getElementById('header-tabs-nav');
  if (!nav) return;

  var pill = document.createElement('span');
  pill.className = 'ldd-lx-pill';
  pill.setAttribute('aria-hidden', 'true');
  nav.appendChild(pill);

  var last = '', lastButton = null, queued = false;
  function place() {
    queued = false;
    var button = nav.querySelector(':scope > .header-tab-btn.active, :scope > .header-tab-dropdown > .header-tab-btn.active');
    if (!button || !button.offsetWidth) {
      pill.classList.remove('is-ready'); nav.classList.remove('ldd-lx-nav'); last = ''; lastButton = null;
      return;
    }
    // Trên máy tính thanh tab không được định vị, cần làm mốc cho viên màu.
    nav.classList.remove('ldd-lx-rel');
    if (getComputedStyle(nav).position === 'static') nav.classList.add('ldd-lx-rel');
    nav.classList.add('ldd-lx-nav');
    // Position the pill relative to its real CSS containing block.
    // At tablet widths the tab bar can be static inside a fixed header;
    // measuring against the nav in that case offsets the pill by the nav's
    // left/top position and makes it cover the history controls instead.
    var origin = pill.offsetParent || nav;
    var o = origin.getBoundingClientRect(), b = button.getBoundingClientRect();
    var x = b.left - o.left - origin.clientLeft + origin.scrollLeft;
    var y = b.top - o.top - origin.clientTop + origin.scrollTop;
    var height = Math.min(b.height, 34);
    y += (b.height - height) / 2;
    var originKey = (origin.id || origin.className || origin.tagName || 'origin').toString();
    var next = [originKey, x, y, b.width, height].map(function (v) {
      return typeof v === 'number' ? Math.round(v) : v;
    }).join();
    if (next === last) return;
    // Chỉ trượt khi đổi sang tab khác; đổi cỡ màn hình thì đặt thẳng vào chỗ.
    pill.classList.toggle('is-moving', !!lastButton && lastButton !== button);
    pill.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    pill.style.width = b.width + 'px';
    pill.style.height = height + 'px';
    pill.classList.add('is-ready');
    last = next;
    lastButton = button;
  }
  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(place);
  }

  new MutationObserver(function (records) {
    if (records.some(function (r) { return r.target !== pill && !(r.target === nav && r.type === 'attributes'); })) queue();
  }).observe(nav, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style'] });
  window.addEventListener('resize', queue);
  nav.addEventListener('scroll', queue, { passive: true });
  if (window.ResizeObserver) {
    var sizes = new ResizeObserver(queue);
    sizes.observe(nav);
    Array.prototype.forEach.call(nav.children, function (child) { if (child !== pill) sizes.observe(child); });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(queue);
  queue();
})();
