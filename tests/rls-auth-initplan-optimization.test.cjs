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
  const alters = sql.match(/alter policy /gi) || [];
  assert.equal(alters.length, 22);
  assert.match(sql, /\(select auth\.uid\(\)\)/i);
  assert.match(sql, /\(select auth\.jwt\(\)\)/i);
  assert.doesNotMatch(sql, /(?<!select )auth\.uid\(\)/i);
  assert.doesNotMatch(sql, /(?<!select )auth\.jwt\(\)/i);
});
