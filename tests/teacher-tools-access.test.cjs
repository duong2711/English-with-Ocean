const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const loader = read('ldd-ui-upgrade.js');
const css = read('ldd-ui-upgrade.css');
const install = loader.slice(loader.indexOf('function installTeacherCompactMode'), loader.indexOf('// Heavy feature bundles'));

test('original teacher admin controls are hidden on the learner-facing page', () => {
  assert.match(css, /:is\(#create-student-account-btn,\s*#bandwidth-manager-btn,\s*\.ldd-whisper-admin-launch\)[\s\S]*?display:\s*none\s*!important/);
  assert.match(loader, /source\.hidden\s*=\s*true/);
  assert.match(loader, /source\.setAttribute\('aria-hidden',\s*'true'\)/);
  assert.match(loader, /source\.setAttribute\('tabindex',\s*'-1'\)/);
});

test('teacher account-menu proxies remain gated by the verified teacher session', () => {
  assert.match(install, /function hasTeacherSession\(\)/);
  assert.match(install, /email === teacherEmail && payload\.sub === teacherId/);
  assert.match(install, /document\.body\.classList\.toggle\('ldd-teacher-compact-mode',\s*activeTeacher\)/);
  assert.match(install, /const hidden = !document\.body\.classList\.contains\('ldd-teacher-compact-mode'\)/);
  assert.match(install, /if \(item\.hidden !== hidden\) item\.hidden = hidden/);
  assert.match(css, /#account-menu \.account-menu-item-teacher\[hidden\][\s\S]*?display:\s*none\s*!important/);
});

test('student account cannot expose teacher tools through the original page controls', () => {
  const menuTool = install.slice(install.indexOf('function menuTool'), install.indexOf('function organizeTools'));
  assert.match(menuTool, /source\.hidden\s*=\s*true/);
  assert.match(menuTool, /if \(item && !item\.hidden\) item\.hidden = true/);
});
