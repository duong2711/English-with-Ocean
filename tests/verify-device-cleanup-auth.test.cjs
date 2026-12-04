'use strict';

const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const source = fs.readFileSync(
  path.resolve(__dirname, '..', 'verify-device-edge-function.ts'),
  'utf8'
);

test('expired account cleanup runs only after a valid JWT and teacher identity check', () => {
  const authIndex = source.indexOf('const { data: userData, error: userErr } = await admin.auth.getUser(jwt);');
  const teacherIndex = source.indexOf('const isTeacher = user.id === TEACHER_USER_ID && studentEmail === TEACHER_EMAIL;');
  const cleanupIndex = source.indexOf("if (mode === 'system_purge_expired')");
  assert.ok(authIndex >= 0 && teacherIndex > authIndex && cleanupIndex > teacherIndex);
  assert.match(
    source.slice(cleanupIndex, cleanupIndex + 260),
    /if \(!isTeacher\) return json\(\{ error: 'teacher_only' \}, 403\);/
  );
  assert.match(
    source.slice(cleanupIndex, cleanupIndex + 500),
    /purgeExpiredTeacherDeletedAccounts\(\)/
  );
});
