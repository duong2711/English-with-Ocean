'use strict';

const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const source = ['scriptphonetics.js', 'ldd-vocabulary-activities.js']
  .map(file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8')).join('\n');

test('the public client bundle contains no Admin password or password prompt', () => {
  assert.doesNotMatch(source, /\bADMIN_PASSWORD\b/);
  assert.doesNotMatch(source, /Nhập mật khẩu Admin/i);
  assert.doesNotMatch(source, /pass\s*===\s*["']admin["']/i);
});

test('teacher-only controls check the authenticated teacher state before acting', () => {
  assert.match(
    source,
    /function requireTeacherAccess\(\)\s*\{\s*if \(isTeacher\) return true;/
  );
  assert.equal(
    (source.match(/if \(!requireTeacherAccess\(\)\) return;/g) || []).length,
    6,
    'schedule editing, leaderboard moderation and hidden progress overrides must use the teacher guard'
  );
});

test('teacher leaderboard cleanup marks the row excluded instead of issuing a blocked delete', () => {
  assert.doesNotMatch(source, /from\(['"]diligence_scores['"]\)\.delete\(/);
  assert.equal(
    (source.match(/from\(['"]diligence_scores['"]\)\.update\(\{ excluded: true \}\)/g) || []).length,
    2
  );
});

test('voice recording deletion remains limited to the owner or teacher in the UI', () => {
  assert.match(source, /function canDeleteOwnOrTeacherRecord\(ownerUserId\)/);
  assert.equal(
    (source.match(/if \(!canDeleteOwnOrTeacherRecord\(data\.user_id\)\)/g) || []).length,
    2,
    'both phonetics and speaking recording deletion must use the owner/teacher guard'
  );
  assert.match(source, /Bạn chỉ có thể xóa ghi âm do chính mình gửi/);
});

const teacherAccounts = fs.readFileSync(path.resolve(__dirname, '..', 'ldd-teacher-accounts.js'), 'utf8');
const verifyDeviceEdge = fs.readFileSync(path.resolve(__dirname, '..', 'verify-device-edge-function.ts'), 'utf8');

test('teacher-created student passwords are teacher-defined without forced 12-character or character-class rules', () => {
  assert.match(teacherAccounts, /name="password" type="password" required maxlength="72"/);
  assert.match(teacherAccounts, /Giảng viên tự chọn mật khẩu/);
  assert.doesNotMatch(teacherAccounts, /minlength="12"/);
  assert.match(verifyDeviceEdge, /function validateTeacherStudentPassword\(password: string\)/);
  assert.match(verifyDeviceEdge, /password.length === 0/);
  assert.match(verifyDeviceEdge, /byteCount > 72/);
  assert.doesNotMatch(verifyDeviceEdge, /characterCount < 12/);
  assert.doesNotMatch(verifyDeviceEdge, /\\p\{Ll\}/);
  assert.doesNotMatch(verifyDeviceEdge, /\\p\{Lu\}/);
  assert.doesNotMatch(verifyDeviceEdge, /\\p\{N\}/);
  assert.doesNotMatch(verifyDeviceEdge, /\\p\{P\}/);
  assert.match(verifyDeviceEdge, /validateTeacherStudentPassword\(password\)/);
});


const teacherUiLoader = fs.readFileSync(path.resolve(__dirname, '..', 'ldd-ui-upgrade.js'), 'utf8');

test('teacher tools load from the authenticated teacher session, independent of learning-panel display', () => {
  assert.match(teacherUiLoader, /const activeTeacher = hasTeacherSession\(\)/);
  assert.doesNotMatch(teacherUiLoader, /const activeTeacher = isTeacher && appVisible/);
  assert.match(teacherUiLoader, /ldd-device-approval-admin\.js\?v=/);
  assert.match(teacherUiLoader, /ldd-teacher-accounts\.js\?v=/);
});


test('device approval and student management scripts load independently of the full app bundle', () => {
  const loader = fs.readFileSync(path.resolve(__dirname, '..', 'ldd-ui-upgrade.js'), 'utf8');
  const start = loader.indexOf('function installTeacherCompactMode');
  const end = loader.indexOf('// Heavy feature bundles load only when their tab is opened', start);
  assert.ok(start >= 0 && end > start, 'Teacher bootstrap section must exist');
  const bootstrap = loader.slice(start, end);
  assert.match(bootstrap, /ensureScript\([\s\S]*?ldd-lazy-ldd-device-approval-admin-js-script[\s\S]*?ldd-device-approval-admin\.js/);
  assert.match(bootstrap, /ensureScript\([\s\S]*?ldd-lazy-ldd-teacher-accounts-js-script[\s\S]*?ldd-teacher-accounts\.js/);
  assert.doesNotMatch(bootstrap, /LDDLazy\.load\(['"]teacher['"]\)/,
    'Teacher menu tools must not wait for the full app lazy-load dependency');
  assert.match(loader, /function ensureScript\(id, src\)/);
  const indexHtml = fs.readFileSync(path.resolve(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('ldd-ui-upgrade.js?v=20261225-teacher-menu-independent-load1'));
});
