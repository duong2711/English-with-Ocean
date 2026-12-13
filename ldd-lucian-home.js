/* LDD English — trang chủ, chuyển thể từ Lucian UX/UI Prompt (MIT, © 2026 Seokwoooo).
   Chỉ thêm hiệu ứng nhìn: không đụng tới dữ liệu, điều hướng hay chấm điểm.
   Tắt thử: thêm ?lucian=0 vào địa chỉ. */
(function () {
  'use strict';
  if (new URLSearchParams(location.search).get('lucian') === '0') {
    var css = document.getElementById('ldd-lucian-home-css');
    if (css) css.disabled = true;
    return;
  }

  function light(card, event) {
    var box = card.getBoundingClientRect();
    card.style.setProperty('--lx-x', (event.clientX - box.left) + 'px');
    card.style.setProperty('--lx-y', (event.clientY - box.top) + 'px');
    card.classList.add('ldd-lx-lit');
  }

  function decorate() {
    document.querySelectorAll('.ldd-home-action:not(.ldd-lx-glow)').forEach(function (card) {
      card.classList.add('ldd-lx-glow');
      var layer = document.createElement('span');
      layer.className = 'ldd-lx-light';
      layer.setAttribute('aria-hidden', 'true');
      card.appendChild(layer);
      card.addEventListener('pointermove', function (e) { light(card, e); });
      card.addEventListener('pointerdown', function (e) { light(card, e); });
      ['pointerleave', 'pointerup', 'pointercancel'].forEach(function (name) {
        card.addEventListener(name, function (e) {
          // Chuột còn nằm trên thẻ sau khi bấm thì vẫn giữ sáng.
          if (name === 'pointerup' && e.pointerType === 'mouse') return;
          card.classList.remove('ldd-lx-lit');
        });
      });
    });
    // Mỗi dấu lệch một góc và đóng lần lượt.
    document.querySelectorAll('.ldd-study-days .has-activity b:not([data-lx])').forEach(function (dot, i) {
      dot.dataset.lx = '1';
      dot.style.setProperty('--lx-r', [-14, 9, -6, 15, -11, 7, -9][i % 7] + 'deg');
      dot.style.setProperty('--lx-d', (i * 0.09) + 's');
    });
  }

  // Trang chủ được dựng bằng JavaScript sau khi đăng nhập nên phải theo dõi thay đổi.
  var queued = false;
  new MutationObserver(function () {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; decorate(); });
  }).observe(document.body, { childList: true, subtree: true });
  decorate();
})();
