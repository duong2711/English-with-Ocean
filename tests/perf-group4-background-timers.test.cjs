const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

test('home session watcher sleeps in background tabs but re-syncs on return', () => {
  const source = read('ldd-ui-today.js');
  const wrapper = source.match(/setInterval\(function \(\) \{ if \(!document\.hidden\) watchSession\(\); \}, 1200\);/);
  assert.ok(wrapper, 'watcher skips hidden tabs');
  // The egress guard floors intervals whose source names a refresh function to
  // 5 minutes; the lightweight auth watcher must stay out of that rule.
  assert.ok(!/queueRefresh|refreshData/.test(wrapper[0]));
  assert.match(source, /addEventListener\('visibilitychange', function \(\) \{\s*if \(document\.hidden\) return;\s*watchSession\(\);\s*queueRefresh\(0\);/);
});

test('refresh cadence and discovery rotation are unchanged', () => {
  const source = read('ldd-ui-today.js');
  assert.match(source, /queueRefresh\(0\);\s*\}, 30000\);/, '30 s home refresh trigger kept (guard floors it to 5 min)');
  assert.match(source, /setInterval\(tickCountdowns, 1000\)/);
  assert.match(source, /moveHomeDiscovery\(target, 1, !reducedMotion\);\s*\}, 5500\)/);
  assert.match(source, /homeDiscoveryTimer = setInterval\(function \(\) \{\s*if \(document\.hidden\) return;/);
});

test('the egress guard and fast-progress timers were not touched by this change', () => {
  const guard = read('ldd-egress-guard.js');
  assert.match(guard, /POLL_FLOOR_MS = 5 \* 60 \* 1000/);
  assert.match(read('ldd-fast-progress.js'), /setInterval\(watchSession, 1200\);/);
});
