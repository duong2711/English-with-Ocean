/* LDD English — trang đăng nhập, chuyển thể từ #062 của Lucian UX/UI Prompt (MIT, © 2026 Seokwoooo).
   Chỉ đổi phần nhìn. Việc đăng nhập vẫn do handleLogin() trong scriptphonetics.js xử lý;
   file này đọc dòng #auth-status để biết kết quả, không đọc hay gửi email, mật khẩu đi đâu.
   Tắt thử: thêm ?lucian=0 vào địa chỉ. */
(function () {
  'use strict';
  if (new URLSearchParams(location.search).get('lucian') === '0') {
    var sheet = document.getElementById('ldd-lucian-login-css');
    if (sheet) sheet.disabled = true;
    return;
  }

  var box = document.getElementById('auth-container');
  var status = document.getElementById('auth-status');
  var input = document.getElementById('login-password');
  if (!box || !status || !input) return;

  // Bọc ô mật khẩu để đặt nút hiện/ẩn và cảnh báo Caps Lock.
  var wrap = document.createElement('div');
  wrap.className = 'ldd-lx-pw';
  input.parentNode.insertBefore(wrap, input);
  wrap.appendChild(input);

  var eye = document.createElement('button');
  eye.type = 'button';
  eye.className = 'ldd-lx-eye';
  eye.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/><path class="ldd-lx-slash" d="M4 4l16 16"/></svg>';
  wrap.appendChild(eye);

  var caps = document.createElement('span');
  caps.className = 'ldd-lx-caps';
  caps.setAttribute('aria-live', 'polite');
  wrap.appendChild(caps);

  function show(on) {
    input.type = on ? 'text' : 'password';
    eye.setAttribute('aria-pressed', String(on));
    eye.setAttribute('aria-label', on ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
  }
  show(false);
  eye.addEventListener('click', function () { show(input.type === 'password'); });

  function checkCaps(e) {
    if (!e.getModifierState) return;
    var on = e.getModifierState('CapsLock');
    caps.classList.toggle('is-on', on);
    caps.textContent = on ? 'Caps Lock đang bật' : '';
  }
  input.addEventListener('keydown', checkCaps);
  input.addEventListener('keyup', checkCaps);
  input.addEventListener('blur', function () { caps.classList.remove('is-on'); });

  function setState(name) {
    // Chỉ gỡ lớp đang có. classList.remove() ghi lại thuộc tính kể cả khi lớp không tồn tại,
    // khiến MutationObserver bên dưới tự gọi lại mãi và làm treo trang.
    ['busy', 'ok', 'bad', 'shake'].forEach(function (state) {
      if (box.classList.contains('ldd-lx-' + state)) box.classList.remove('ldd-lx-' + state);
    });
    if (!name) return;
    box.classList.add('ldd-lx-' + name);
    if (name === 'bad') { void box.offsetWidth; box.classList.add('ldd-lx-shake'); }
  }

  new MutationObserver(function () {
    var text = status.textContent.trim();
    if (text.indexOf('Đang đăng nhập') === 0) { show(false); setState('busy'); }
    else if (text.indexOf('Đăng nhập thành công') === 0) setState('ok');
    else if (/^(Đăng nhập thất bại|Lỗi)/.test(text)) setState('bad');
    else setState('');
  }).observe(status, { childList: true, characterData: true, subtree: true });

  box.addEventListener('input', function () { box.classList.remove('ldd-lx-bad', 'ldd-lx-shake'); });
  box.addEventListener('animationend', function (e) { if (e.target === box) box.classList.remove('ldd-lx-shake'); });

  // Khi rời trang đăng nhập (đã vào được) thì trả nút về bình thường cho lần đăng xuất sau.
  new MutationObserver(function () {
    if (getComputedStyle(box).display === 'none') { show(false); setState(''); }
  }).observe(box, { attributes: true, attributeFilter: ['style', 'class'] });
})();
