/* =========================================================
   LDD account trigger name sizing
   Show the full name up to 20 characters (spaces included).
   Longer names show the first 20 characters plus an ellipsis.
   Keep the original text node intact for other site scripts.
   ========================================================= */
(function () {
  'use strict';

  function initAccountNameFit() {
    const name = document.getElementById('account-display-name');
    if (!name) return;

    function renderName() {
      const fullName = String(name.textContent || '').trim();
      const normalized = fullName.normalize ? fullName.normalize('NFC') : fullName;
      const characters = Array.from(normalized);
      const visibleName = characters.length > 20
        ? characters.slice(0, 20).join('') + '…'
        : fullName;

      if (name.getAttribute('data-ldd-visible-name') !== visibleName) {
        name.setAttribute('data-ldd-visible-name', visibleName);
      }
      if (name.getAttribute('title') !== fullName) {
        name.setAttribute('title', fullName);
      }

      const trigger = name.closest('#account-trigger');
      if (trigger) {
        const accessibleName = fullName ? 'Tài khoản: ' + fullName : 'Menu tài khoản';
        if (trigger.getAttribute('aria-label') !== accessibleName) {
          trigger.setAttribute('aria-label', accessibleName);
        }
      }
    }

    name.classList.add('ldd-account-name-fit');
    renderName();

    const observer = new MutationObserver(renderName);
    observer.observe(name, {
      childList: true,
      characterData: true,
      subtree: true
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAccountNameFit, { once: true });
  } else {
    initAccountNameFit();
  }
})();
