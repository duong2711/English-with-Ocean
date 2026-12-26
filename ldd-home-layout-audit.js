/* Opt-in browser console audit. Load only on a page you are authorized to inspect.
   LDDHomeLayoutAudit.start({duration: 70000, next: 'selector for the next block'})
   LDDHomeLayoutAudit.stop() returns the report. No network or storage. */
(function () {
  'use strict';
  let run = null;
  const selectors = {
    discovery: '.ldd-home-discovery',
    oci: '.ldd-oci-welcome',
    next: '#ldd-home-live-panel',
    open: '.ldd-oci-go',
    more: '.ldd-oci-next',
    arrow: '.ldd-home-discovery-arrow'
  };
  function start(options) {
    if (run) stop();
    const config = Object.assign({}, selectors, options);
    const rows = [], shifts = [];
    let observer, frame, timer, lastSample = null, lastClick = -Infinity, lastImage = -Infinity;
    const began = performance.now();
    const find = key => document.querySelector(config[key]);
    const snapshot = () => {
      const result = { scroll: window.scrollY, time: Math.round(performance.now() - began) };
      for (const key of ['discovery','oci','next','open','more','arrow']) {
        const el = find(key);
        result[key] = el && el.getClientRects().length
          ? Math.round((el.getBoundingClientRect().top + window.scrollY) * 100) / 100 : null;
      }
      result.discoveryKind = find('discovery')?.querySelector('[data-discovery-kind]')?.dataset.discoveryKind;
      result.ociKind = find('oci')?.querySelector('[data-oci-kind]')?.dataset.ociKind;
      return result;
    };
    function click(e) {
      if (e.target.closest('.ldd-oci-next,.ldd-home-discovery-arrow')) lastClick = performance.now();
    }
    function image(e) { if (e.target instanceof HTMLImageElement) lastImage = performance.now(); }
    function sample() {
      const now = snapshot();
      if (lastSample) {
        for (const key of ['discovery','oci']) {
          const kind = key + 'Kind';
          const changed = now[kind] !== lastSample[kind];
          const moved = ['next','open','more','arrow'].some(k =>
            now[k] !== null && lastSample[k] !== null && Math.abs(now[k] - lastSample[k]) > .1);
          if (changed || moved) rows.push({
            block: key, event: changed ? 'change' : 'position',
            cause: performance.now() - lastClick < 800 ? 'manual' :
              performance.now() - lastImage < 300 ? 'image' : 'auto/other',
            from: lastSample[kind], to: now[kind],
            before: lastSample, after: now, scrollChanged: now.scroll !== lastSample.scroll
          });
        }
      }
      lastSample = now;
    }
    let lastFrame = 0;
    function tick(t) {
      if (t - lastFrame >= 100) { sample(); lastFrame = t; }
      frame = requestAnimationFrame(tick);
    }
    if (window.PerformanceObserver && PerformanceObserver.supportedEntryTypes?.includes('layout-shift')) {
      observer = new PerformanceObserver(list => {
        list.getEntries().forEach(e => shifts.push({ time: e.startTime - began, value: e.value, recentInput: e.hadRecentInput }));
      });
      observer.observe({ type: 'layout-shift', buffered: false });
    }
    document.addEventListener('click', click, true);
    document.addEventListener('load', image, true);
    sample();
    frame = requestAnimationFrame(tick);
    timer = setTimeout(stop, config.duration || 70000);
    run = { finish() {
      clearTimeout(timer); cancelAnimationFrame(frame);
      document.removeEventListener('click', click, true);
      document.removeEventListener('load', image, true);
      if (observer) observer.disconnect();
      let best = 0, sum = 0, first = -Infinity, previous = -Infinity;
      for (const e of shifts.filter(x => !x.recentInput)) {
        if (e.time - previous > 1000 || e.time - first > 5000) { sum = 0; first = e.time; }
        sum += e.value; previous = e.time; best = Math.max(best, sum);
      }
      return { rows, shifts, cls: observer ? best : null, note: 'Coordinates are document CSS pixels. Sampling every 100 ms; cause is approximate. Exclude scrollChanged rows.' };
    } };
    return 'Audit started. Call LDDHomeLayoutAudit.stop() for the report.';
  }
  function stop() {
    if (!run) return null;
    const report = run.finish(); run = null;
    console.table(report.rows.map(r => ({
      block: r.block, event: r.event, cause: r.cause, from: r.from, to: r.to,
      nextBefore: r.before.next, nextAfter: r.after.next,
      buttonBefore: r.before.more, buttonAfter: r.after.more, scrollChanged: r.scrollChanged
    })));
    console.log('CLS during audit', report.cls);
    return report;
  }
  window.LDDHomeLayoutAudit = { start, stop };
})();
