/* LDD tab mount.
   The five roadmap tabs (Mất gốc, Đi làm, IELTS, THPT, THCS) are ~70% of the
   page's elements, but the login page never shows them. Their markup ships in
   index.html as inert <script type="text/x-ldd-tab"> text (no nodes are built)
   and is turned into the exact same DOM right before it is needed:
     - at authenticated boot (LDDAuthBoot.start), while the intro is playing;
     - or as soon as a tab receives the "active" class (safety net).
   Code that wires those tabs once at load must use LDDTabMount.run(id, fn) so
   it runs after the markup exists. */
(function () {
  'use strict';
  if (window.LDDTabMount) return;

  const TAB_IDS = ['tab-mat-goc', 'tab-di-lam', 'tab-ielts', 'tab-thi-thpt', 'tab-thi-thcs'];
  const waiting = Object.create(null);

  function sourceFor(id) {
    return document.querySelector('script[type="text/x-ldd-tab"][data-ldd-tab-source="' + id + '"]');
  }

  function isPending(id) {
    return !!sourceFor(id);
  }

  function flush(id) {
    const queue = waiting[id];
    if (!queue) return;
    delete waiting[id];
    queue.forEach(function (fn) {
      try { fn(); } catch (error) { console.error('[LDD tab mount]', id, error); }
    });
  }

  function mount(id) {
    const source = sourceFor(id);
    const host = document.getElementById(id);
    if (!source) { flush(id); return !!host; }
    if (!host) return false;
    // createContextualFragment is not patched by the media URL normalizer, so
    // the markup is byte-for-byte what the parser used to build from index.html.
    const range = document.createRange();
    range.selectNodeContents(host);
    const fragment = range.createContextualFragment(source.textContent);
    source.replaceWith(fragment);
    host.setAttribute('data-ldd-tab-mounted', '1');
    flush(id);
    document.dispatchEvent(new CustomEvent('ldd:tab-mounted', { detail: { id: id } }));
    return true;
  }

  function mountAll() {
    TAB_IDS.forEach(function (id) { if (isPending(id)) mount(id); });
  }

  // Run fn once the tab's markup exists (immediately when it already does).
  function run(id, fn) {
    if (!isPending(id)) { fn(); return; }
    (waiting[id] = waiting[id] || []).push(fn);
  }

  function watchActivation() {
    const observer = new MutationObserver(function (records) {
      records.forEach(function (record) {
        const host = record.target;
        if (host && host.classList && host.classList.contains('active') && isPending(host.id)) mount(host.id);
      });
    });
    TAB_IDS.forEach(function (id) {
      const host = document.getElementById(id);
      if (!host) return;
      if (host.classList.contains('active')) mount(id);
      else observer.observe(host, { attributes: true, attributeFilter: ['class'] });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchActivation);
  else watchActivation();

  window.LDDTabMount = Object.freeze({ ids: TAB_IDS.slice(), isPending: isPending, mount: mount, mountAll: mountAll, run: run });
})();
