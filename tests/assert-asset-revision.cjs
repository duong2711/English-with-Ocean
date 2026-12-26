'use strict';
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const path = require('node:path');

module.exports = function assertAssetRevision(loader, file) {
  const bytes = readFileSync(path.resolve(__dirname, '..', file));
  const expected = createHash('sha256').update(bytes).digest('hex').slice(0, 10);
  const urls = loader.split(/['"]/).filter(part => part.startsWith(file + '?'));
  assert.ok(urls.length, 'Missing loader reference for ' + file);
  for (const url of urls) {
    const params = new URLSearchParams(url.slice(file.length + 1));
    assert.ok(params.get('v'), 'Missing asset version for ' + file);
    assert.equal(params.get('ldd-h'), expected, 'Stale asset hash for ' + file);
  }
};
