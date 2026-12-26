'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.resolve(__dirname, '..', name), 'utf8');
const loader = read('ldd-ui-upgrade.js');
const html = read('index.html');
const css = read('stylephonetics.css');

test('static and dynamically generated account items share a line-icon slot and label', () => {
  const menu = html.slice(html.indexOf('<div id="account-menu"'), html.indexOf('id="logout-btn"') + 400);
  const contexts = [
    [menu, ['user', 'search', 'calendar', 'book', 'sliders', 'logout']],
    [read('ldd-theme-custom.js'), ['palette']],
    [read('ldd-device-approval-admin.js'), ['lock']],
    [read('ldd-teacher-accounts.js'), ['users']],
    [read('ldd-student-grade.js'), ['school', 'bell']],
    [read('ldd-facebook-lead-finder.js'), ['compass']],
    [read('ldd-facebook-smart-comment.js'), ['search']]
  ];
  const {window} = vm.runInNewContext(loader.slice(loader.indexOf('    const iconPaths'), loader.indexOf('    // Account tools')) + '\n({window})', {window:{}});
  for (const [source, names] of contexts) for (const name of names) {
    assert.ok(source.includes('<span class="account-menu-icon" data-ldd-icon="' + name + '" aria-hidden="true"></span><span class="account-menu-label">'), name);
    assert.match(window.LDDIcon(name), /viewBox="0 0 24 24".*stroke="currentColor".*stroke-width="1.8"/);
  }
  const shop = read('ldd-shop.js');
  assert.match(shop, /icon\.className = 'account-menu-icon'[\s\S]*?icon\.dataset\.lddIcon = 'store'[\s\S]*?label\.className = 'account-menu-label'/);
  for (const key of ['user-plus', 'chart', 'microphone']) {
    assert.ok(window.LDDIcon(key), key);
    assert.ok(loader.includes("'" + key + "');"), key);
  }
  assert.match(loader, /icon\.className = 'account-menu-icon';[\s\S]*?icon\.dataset\.lddIcon = iconName;[\s\S]*?text\.className = 'account-menu-label'/);
});

test('late inserted menu icons hydrate once without altering hidden/admin states or status', () => {
  let observer, observation;
  const makeRow = (icon, hidden) => {
    const slot = {dataset:{lddIcon:icon}, firstElementChild:null, writes:0};
    Object.defineProperty(slot,'innerHTML',{set(markup){ this.markup = markup; this.firstElementChild = {}; this.writes++; }});
    return {nodeType:1, matches:selector=>selector==='.account-menu-item', querySelector:()=>slot, hidden, style:{display:hidden?'none':''}, slot};
  };
  const first = makeRow('user', false);
  const menu = {children:[first]};
  const context = {
    window:{},
    document:{getElementById:id=>id==='account-menu'?menu:null},
    MutationObserver:class {constructor(cb){observer=cb;} observe(target, options){observation={target,options};}}
  };
  const code = loader.slice(loader.indexOf('    const iconPaths'),loader.indexOf('    // Existing folder actions'));
  vm.runInNewContext(code+'\ninstallAccountMenuIcons();',context);
  assert.equal(first.slot.writes,1);
  assert.equal(observation.target, menu);
  assert.equal(observation.options.childList,true);
  assert.equal(observation.options.subtree,undefined);
  const late=makeRow('lock', true);
  observer([{addedNodes:[late,{nodeType:3}]}]);
  observer([{addedNodes:[first,late]}]);
  assert.equal(first.slot.writes,1);
  assert.equal(late.slot.writes,1);
  assert.equal(late.hidden,true);
  assert.equal(late.style.display,'none');
});

test('all rows have a fixed 20px lane and 10px gap, while status stays to the right', () => {
  const row=css.match(/#account-menu \.account-menu-item \{([^}]+)\}/)[1];
  assert.match(row,/display: flex;/);
  assert.doesNotMatch(row,/display:[^;]+!important/);
  assert.match(row,/align-items: center;/);
  assert.match(row,/justify-content: flex-start;/);
  assert.match(row,/gap: 10px;/);
  assert.match(css, /\.account-menu-item\[hidden\] \{ display: none !important; \}/);
  assert.match(css, /\.account-menu-icon \{[^}]*flex: 0 0 20px;[^}]*width: 20px;[^}]*height: 20px;[^}]*margin: 0;/);
  assert.match(css, /\.account-menu-label \{[^}]*flex: 1 1 auto;[^}]*min-width: 0;[^}]*text-align: start;/);
  const effects = read('ldd-effects-control.css');
  assert.doesNotMatch(effects, /justify-content:\s*space-between/);
  assert.match(effects, /\[data-effects-status\] \{[^}]*margin-inline-start:auto;/);
});
