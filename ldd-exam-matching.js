(function () {
  'use strict';

  let nextId = 0;
  let activeClose = null;
  let activeRoot = null;

  function createPicker(config) {
    const settings = config || {};
    const options = (Array.isArray(settings.options) ? settings.options : []).map((item) => ({
      value: String(item && item.value != null ? item.value : ''),
      label: String(item && item.label != null ? item.label : '')
    })).filter(item => item.value !== '');

    let value = settings.value == null ? '' : String(settings.value);
    const disabled = !!settings.disabled;
    const onChange = typeof settings.onChange === 'function' ? settings.onChange : function () {};
    const id = 'ldd-exam-match-' + (++nextId);

    const root = document.createElement('div');
    root.className = 'ldd-exam-match-picker';
    root.dataset.matchPicker = 'true';

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'ldd-exam-match-trigger';
    trigger.id = id + '-trigger';
    trigger.disabled = disabled;
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-pressed', 'false');
    trigger.title = 'Nhấp một lần để chọn câu này. Nhấp hai lần để mở các lựa chọn.';
    trigger.setAttribute('aria-label', settings.ariaLabel || 'Chọn câu Matching; nhấp hai lần để mở các lựa chọn');
    root.appendChild(trigger);

    const menu = document.createElement('div');
    menu.className = 'ldd-exam-match-menu';
    menu.id = id + '-menu';
    menu.hidden = true;
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', settings.menuLabel || 'Các lựa chọn Matching');
    root.appendChild(menu);
    trigger.setAttribute('aria-controls', menu.id);

    let touchTapAt = 0;
    let isOpen = false;

    function findOption(nextValue) {
      return options.find(item => item.value === String(nextValue));
    }

    function paintValue() {
      const selected = findOption(value);
      trigger.textContent = selected ? selected.label : (settings.placeholder || '— Chọn đáp án —');
      trigger.dataset.value = value;
      trigger.classList.toggle('has-value', !!selected);
      menu.querySelectorAll('[role="option"]').forEach(button => {
        const isSelected = button.dataset.value === value;
        button.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        button.classList.toggle('is-current', isSelected);
      });
    }

    function selectRow() {
      if (disabled) return;
      if (activeRoot && activeRoot !== root) {
        activeRoot.classList.remove('is-active');
        const previousTrigger = activeRoot.querySelector('.ldd-exam-match-trigger');
        if (previousTrigger) previousTrigger.setAttribute('aria-pressed', 'false');
      }
      if (activeClose && activeClose !== closeMenu) activeClose();
      activeRoot = root;
      root.classList.add('is-active');
      trigger.setAttribute('aria-pressed', 'true');
    }

    function closeMenu(restoreFocus) {
      if (!isOpen) return;
      isOpen = false;
      menu.hidden = true;
      root.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', closeFromOutside, true);
      document.removeEventListener('keydown', handleDocumentKeydown, true);
      if (activeClose === closeMenu) activeClose = null;
      if (restoreFocus && !disabled) trigger.focus({ preventScroll: true });
    }

    function closeFromOutside(event) {
      if (!root.contains(event.target)) closeMenu(false);
    }

    function handleDocumentKeydown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu(true);
      }
    }

    function openMenu() {
      if (disabled || !options.length) return;
      selectRow();
      if (isOpen) return;
      if (activeClose && activeClose !== closeMenu) activeClose();
      isOpen = true;
      activeClose = closeMenu;
      menu.hidden = false;
      root.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');
      document.addEventListener('pointerdown', closeFromOutside, true);
      document.addEventListener('keydown', handleDocumentKeydown, true);
      const initial = menu.querySelector('[aria-selected="true"]') || menu.querySelector('[role="option"]');
      if (initial) initial.focus({ preventScroll: true });
    }

    options.forEach((option, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ldd-exam-match-option';
      button.dataset.value = option.value;
      button.setAttribute('role', 'option');
      button.setAttribute('aria-selected', option.value === value ? 'true' : 'false');
      button.tabIndex = 0;
      button.textContent = option.label;
      button.addEventListener('click', () => {
        if (disabled) return;
        value = option.value;
        paintValue();
        root.classList.add('is-active');
        trigger.setAttribute('aria-pressed', 'true');
        closeMenu(true);
        onChange(value, option);
      });
      button.addEventListener('keydown', event => {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        event.preventDefault();
        const buttons = Array.from(menu.querySelectorAll('[role="option"]'));
        const currentIndex = buttons.indexOf(button);
        const step = event.key === 'ArrowDown' ? 1 : -1;
        const next = buttons[(currentIndex + step + buttons.length) % buttons.length];
        if (next) next.focus();
      });
      menu.appendChild(button);
    });

    trigger.addEventListener('click', () => {
      // A normal click only selects/highlights the current matching question.
      // The option list is deliberately reserved for a double-click (or keyboard).
      selectRow();
    });
    trigger.addEventListener('dblclick', event => {
      event.preventDefault();
      openMenu();
    });
    trigger.addEventListener('pointerdown', event => {
      // Mobile browsers do not consistently emit dblclick. Treat two quick taps
      // as the same gesture while keeping the first tap as a simple row selection.
      if (event.pointerType !== 'touch') return;
      const now = Date.now();
      if (touchTapAt && now - touchTapAt <= 420) {
        touchTapAt = 0;
        openMenu();
      } else {
        touchTapAt = now;
      }
    });
    trigger.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') {
        event.preventDefault();
        openMenu();
      }
    });

    paintValue();

    return {
      element: root,
      setValue(nextValue) {
        value = nextValue == null ? '' : String(nextValue);
        paintValue();
      },
      getValue() { return value; },
      close() { closeMenu(false); }
    };
  }

  window.LDDExamMatching = Object.freeze({ createPicker });
})();
