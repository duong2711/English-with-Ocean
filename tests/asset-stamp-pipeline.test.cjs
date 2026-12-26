const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
test('nested loader hashes follow actual bytes and check mode never writes', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ldd-stamp-'));
  const write = (name, data) => fs.writeFileSync(path.join(root,name),data);
  const read = name => fs.readFileSync(path.join(root,name),'utf8');
  const run = (...args) => spawnSync(process.execPath,[path.resolve(__dirname,'../scripts/stamp-assets.cjs'),...args],{env:{...process.env,LDD_ASSET_ROOT:root},encoding:'utf8'});
  const hash = name => createHash('sha256').update(read(name)).digest('hex').slice(0,10);
  try {
    write('leaf.js','console.log(1);');
    write('ldd-ui-home-phonetics.js',"load('leaf.js?v=1&ldd-h=old');");
    write('ldd-ui-upgrade.js',"load('ldd-ui-home-phonetics.js?v=1');");
    write('index.html','<script src="ldd-ui-upgrade.js?v=1"></script>');
    const original = read('index.html');
    assert.equal(run('--check').status,1);
    assert.equal(read('index.html'),original);
    assert.equal(run().status,0);
    assert.ok(read('ldd-ui-home-phonetics.js').includes('ldd-h='+hash('leaf.js')));
    assert.ok(read('ldd-ui-upgrade.js').includes('ldd-h='+hash('ldd-ui-home-phonetics.js')));
    assert.equal(run('--check').status,0);
    const before = read('index.html');
    write('leaf.js','console.log(2);');
    assert.equal(run('--check').status,1);
    assert.equal(read('index.html'),before);
    assert.equal(run().status,0);
    assert.notEqual(read('index.html'),before);
    assert.equal(run('--check').status,0);
  } finally { fs.rmSync(root,{recursive:true,force:true}); }
});
