'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { verifyBundles } = require('../scripts/build-source-bundles.cjs');

test('ordered source fragments reproduce the deployed browser bundles exactly', () => {
  assert.doesNotThrow(() => verifyBundles());
});
