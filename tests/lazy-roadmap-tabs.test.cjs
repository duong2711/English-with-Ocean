const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const IDS = ['tab-mat-goc', 'tab-di-lam', 'tab-ielts', 'tab-thi-thpt', 'tab-thi-thcs'];

test('the five roadmap tabs ship as inert text and keep their host and heading', () => {
  const html = read('index.html');
  for (const id of IDS) {
    assert.match(html, new RegExp('<div id="' + id + '" class="main-tab-content">\\s*<h2>[^<]+</h2><script type="text/x-ldd-tab" data-ldd-tab-source="' + id + '">'));
  }
  assert.equal((html.match(/type="text\/x-ldd-tab"/g) || []).length, 5);
  const mount = html.indexOf('ldd-tab-mount.js');
  assert.ok(mount > 0 && mount < html.indexOf('ldd-auth-boot.js'), 'mount module loads before auth boot');
  assert.ok(mount < html.indexOf('<script src="scriptphonetics.js'), 'and before the main script');
});

test('one-time roadmap wiring waits for the tabs, and boot builds them before the app shows', () => {
  const main = read('scriptphonetics.js');
  assert.equal((main.match(/runWhenRoadmapTabReady\('tab-/g) || []).length, 10);
  assert.doesNotMatch(main, /\n    \(function\(\) \{\n        const track = document\.getElementById\('(?:roadmap|worklife|ielts|g\d+)-track'\)/);
  const boot = read('ldd-auth-boot.js');
  assert.match(boot, /ensureRoadmapTabsMounted\(\);\s*\n\s*introStartedRun = null;/);
  assert.match(boot, /async function finishOnce\(user, id\) \{[\s\S]{0,200}ensureRoadmapTabsMounted\(\);/);
  const upgrade = read('ldd-ui-upgrade.js');
  assert.match(upgrade, /addEventListener\('ldd:tab-mounted'/);
});
