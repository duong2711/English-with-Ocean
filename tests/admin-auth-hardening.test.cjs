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
