const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(base,name),'utf8');
const helper=read('ldd-exam-matching.js');
const css=read('ldd-exam-matching.css');
const site=read('index.html');
const loader=read('ldd-ui-upgrade.js');
const main=read('scriptphonetics.js');
const grade=read('ldd-grade7-book-tests.js');

test('shared matching control separates single click, double click and option selection',()=>{
  assert.match(helper,/trigger\.addEventListener\('click'[\s\S]*?selectRow\(\)/);
  assert.match(helper,/trigger\.addEventListener\('dblclick'[\s\S]*?openMenu\(\)/);
  assert.match(helper,/pointerType !== 'touch'[\s\S]*?openMenu\(\)/);
  assert.match(helper,/button\.addEventListener\('click'[\s\S]*?onChange\(value, option\)/);
  assert.match(helper,/setAttribute\('role', 'listbox'\)/);
  assert.match(helper,/setAttribute\('role', 'option'\)/);
  assert.match(helper,/event\.key === 'Escape'/);
});

test('IELTS matching uses the shared picker and keeps answer autosave',()=>{
  const start=main.indexOf('function renderMatchingBlockView(');
  const end=main.indexOf('function renderBlockView(',start);
  const renderer=main.slice(start,end);
  assert.match(renderer,/window\.LDDExamMatching\.createPicker/);
  assert.match(renderer,/onChange: value => \{[\s\S]*?currentAnswers\[keyBase\] = value;[\s\S]*?iltNotifyAnswerChanged\(row\)/);
  assert.match(renderer,/matchingOptions = \(block\.bank \|\| \[\]\)\.map/);
  assert.doesNotMatch(renderer,/const select = document\.createElement\('select'\);[\s\S]*?row\.appendChild\(select\);\s*}\s*wrap\.appendChild\(row\)/);
});

test('Grade 7 matching uses the same picker and keeps answer persistence intact',()=>{
  const start=grade.indexOf("}else if(q.type==='match'){");
  const end=grade.indexOf("}else{",start);
  const renderer=grade.slice(start,grade.indexOf("    return field;",start));
  assert.match(renderer,/window\.LDDExamMatching\.createPicker/);
  assert.match(renderer,/onChange:selected=>\{[\s\S]*?changeAnswer\(ctx,key,selected\)/);
  assert.match(renderer,/disabled:ctx\.submitted/);
  assert.match(renderer,/ctx\.answers\[key\]/);
});

test('exam matching visual tokens cover CTEST, IELTS and Grade 7 surfaces',()=>{
  for(const selector of [
    '.ctest-match-take-wrap',
    '.ctest-match-take-item',
    '.irt-view-matching-bank',
    '.irt-view-matching-question',
    '#ldd-school-exams-panel .ldd-mlh7-match-choices',
    '#ldd-school-exams-panel .ldd-mlh7-question:has(.ldd-exam-match-picker)'
  ]) assert.ok(css.includes(selector),'Missing shared matching style: '+selector);
});

test('the shared helper and stylesheet load before the exam renderers',()=>{
  assert.match(site,/ldd-exam-matching\.css\?v=20261211-matching-ui1/);
  assert.match(site,/ldd-exam-matching\.js\?v=20261211-matching-ui1/);
  assert.ok(site.indexOf('ldd-exam-matching.js')<site.indexOf('scriptphonetics.js'));
  assert.match(loader,/ldd-grade7-book-tests\.js\?v=20261211-match-picker1/);
});
