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
  assert.match(renderer,/LDDExamMatching\.createPicker/);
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

test('exam cards, answer options and matching panels share one visual language',()=>{
  for(const selector of [
    '.ctest-match-take-wrap',
    '.ctest-match-take-item',
    '.irt-view-matching-bank',
    '.irt-view-matching-question',
    '#ldd-school-exams-panel .ldd-mlh7-match-choices',
    '#ldd-school-exams-panel .ldd-mlh7-question:has(.ldd-exam-match-picker)',
    '.ctest-take-qblock',
    '.ilt-view-mcq',
    '.irt-view-mcq',
    '#ldd-school-exams-panel .ldd-mlh7-question',
    '.ctest-take-option-label',
    '.ilt-mcq-option',
    '.irt-mcq-option',
    '#ldd-school-exams-panel .ldd-mlh7-option'
  ]) assert.ok(css.includes(selector),'Missing shared exam UI style: '+selector);
  assert.match(css,/\.ldd-mlh7-options\s*\{[\s\S]*?flex-direction: column !important/);
});

test('the shared helper and stylesheet load before the exam renderers',()=>{
  const loader=read('ldd-ui-upgrade.js');
  const examGroup=loader.slice(loader.indexOf('"kiem-tra": function'),loader.indexOf('"luyen-nghe": function'));
  assert.match(examGroup,/ldd-exam-matching\.css\?v=20261211-exam-shared-ui2/);
  assert.match(examGroup,/ldd-exam-matching\.js\?v=20261211-exam-shared-ui2/);
  assert.ok(examGroup.indexOf('ldd-exam-matching.css?')<examGroup.indexOf('ldd-exam-matching.js?'));
  assert.match(loader,/ldd-grade7-book-tests\.js\?v=20261212-test-doubleclick-guidance1/);
});
