'use strict';

const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const sql = fs.readFileSync(
  path.resolve(__dirname, '..', 'optimize_rls_auth_initplans_20261205.sql'),
  'utf8'
);

test('RLS auth predicates are wrapped in scalar SELECT subqueries', () => {
  const executableSql = sql.replace(/^\s*--.*$/gm, '');
  const alters = executableSql.match(/alter policy /gi) || [];
  assert.equal(alters.length, 22);
  assert.match(executableSql, /\(select auth\.uid\(\)\)/i);
  assert.match(executableSql, /\(select auth\.jwt\(\)\)/i);
  assert.doesNotMatch(executableSql, /(?<!select )auth\.uid\(\)/i);
  assert.doesNotMatch(executableSql, /(?<!select )auth\.jwt\(\)/i);
});
