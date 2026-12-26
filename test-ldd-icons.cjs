const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const path = require('path');
const source = fs.readFileSync(path.join(__dirname, 'ldd-ui-upgrade.js'), 'utf8');
const start = source.indexOf('    const iconPaths =');
const end = source.indexOf('    // Existing folder actions', start);
assert(start >= 0 && end > start);
const context = {window: {}};
vm.runInNewContext(source.slice(start, end), context);
const names = ['back','close','search','lock','unlock','headphones','microphone','reset','check','palette','book','pen','compass','play'];
for (const name of names) {
  const svg = context.window.LDDIcon(name);
  for (const attribute of ['viewBox="0 0 24 24"','stroke="currentColor"','stroke-width="1.8"','aria-hidden="true"','focusable="false"'])
    assert(svg.includes(attribute), name + ': ' + attribute);
  assert(svg.includes('<path d="'), name);
}
assert.strictEqual(context.window.LDDIcon('unknown'), '');
assert.strictEqual(context.window.LDDIcon('__proto__'), '');
console.log(names.length + ' shared icons passed');
if (process.argv.includes('--sheet')) {
  const rows = names.map((name, i) => {
    const y = 42 + i * 34;
    return '<text x="12" y="' + (y+17) + '">' + name + '</text>' +
      [16,20,24].map((size,j) => '<g transform="translate(' + (150+j*72) + ' ' + y + ')">' +
        context.window.LDDIcon(name).replace(/width="22" height="22"/, 'width="'+size+'" height="'+size+'"') + '</g>').join('');
  }).join('');
  const sheet = '<svg xmlns="http://www.w3.org/2000/svg" width="380" height="'+(names.length*34+55)+'" viewBox="0 0 380 '+(names.length*34+55)+'" color="#23334b"><rect width="100%" height="100%" fill="#f4f7fb"/><g font-family="sans-serif" font-size="13" fill="#23334b"><text x="12" y="22">LDDIcon</text><text x="150" y="22">16 px</text><text x="222" y="22">20 px</text><text x="294" y="22">24 px</text>'+rows+'</g></svg>';
  fs.writeFileSync(path.join(__dirname,'ldd-icon-sheet.svg'),sheet);
}
