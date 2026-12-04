'use strict';

const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const source = fs.readFileSync(path.resolve(__dirname, '..', 'scriptphonetics.js'), 'utf8');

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

test('teacher-created student passwords are hidden in the UI and validated by the server', () => {
  assert.match(teacherAccounts, /name="password" type="password"/);
  assert.match(teacherAccounts, /minlength="12"/);
  assert.match(verifyDeviceEdge, /function validateTeacherStudentPassword\(password: string\)/);
  assert.match(verifyDeviceEdge, /characterCount < 12/);
  assert.match(verifyDeviceEdge, /byteCount > 72/);
  assert.match(verifyDeviceEdge, /\\p\{Ll\}/);
  assert.match(verifyDeviceEdge, /\\p\{Lu\}/);
  assert.match(verifyDeviceEdge, /\\p\{N\}/);
  assert.match(verifyDeviceEdge, /\\p\{P\}/);
  assert.match(verifyDeviceEdge, /validateTeacherStudentPassword\(password\)/);
  assert.doesNotMatch(verifyDeviceEdge, /No app-level password length or character-class checks/);
});
