const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const base=path.resolve(__dirname,'..');
const page=fs.readFileSync(path.join(base,'index.html'),'utf8');
const boot=fs.readFileSync(path.join(base,'ldd-ui-upgrade.js'),'utf8');
const view=fs.readFileSync(path.join(base,'ldd-grade7-book-tests.js'),'utf8');
const retiredRest=fs.readFileSync(path.join(base,'ldd-grade7-book-tests-rest.js'),'utf8');
const css=fs.readFileSync(path.join(base,'ldd-grade7-book-tests.css'),'utf8');
const actions=fs.readFileSync(path.join(base,'ldd-text-actions.js'),'utf8');
const annotations=fs.readFileSync(path.join(base,'ldd-test-annotations.js'),'utf8');
const sql=fs.readFileSync(path.join(base,'whisper_word_reports_setup.sql'),'utf8');
const hardeningSql=fs.readFileSync(path.join(base,'supabase/migrations/202612220001_security_hardening.sql'),'utf8');
const hardeningFinalizeSql=fs.readFileSync(path.join(base,'supabase/migrations/202612220002_revoke_grade7_client_dml.sql'),'utf8');
const scope={window:{}};
for(const file of ['ldd-grade7-book-tests-data.js','ldd-grade7-book-tests-unit2.js',...Array.from({length:10},(_,i)=>'ldd-grade7-book-tests-unit'+(i+3)+'.js'),'ldd-grade7-book-tests-source-links.js'])
  vm.runInNewContext(fs.readFileSync(path.join(base,file),'utf8'),scope);
const book=scope.window.LDDGrade7BookTests;

test('dynamic assets share the build token instead of relying on per-file query edits',()=>{
  assert.match(boot,/function withBuildRevision\(url\)/);
  assert.match(boot,/link\.href = withBuildRevision\(href\)/);
  assert.match(boot,/script\.src = withBuildRevision\(src\)/);
  assert.match(page,/ldd-build=[0-9a-f]{10}/);
});

test('retired duplicate Grade 7 fallback no longer exposes answer-key data',()=>{
  assert.doesNotMatch(retiredRest,/answer\\s*:|keys\\s*:/);
});

test('grade-seven public data contains questions but no answer keys, and scoring is server-side',()=>{
  for(const exam of book.tests)for(const section of exam.sections)for(const question of section.questions)
    assert.equal(Object.hasOwn(question,'answer'),false);
  assert.match(view,/db\.rpc\('grade7_submit_attempt'/);
  assert.match(view,/db\.rpc\('grade7_get_answer_key'/);
  assert.match(hardeningSql,/CREATE OR REPLACE FUNCTION public\.grade7_submit_attempt/);
  assert.match(hardeningSql,/CREATE TRIGGER grade7_guard_attempt/);
  assert.match(hardeningFinalizeSql,/REVOKE INSERT, UPDATE, DELETE ON TABLE public\.grade7_book_test_attempts/);
});

test('school-exam folder opens 12 grade-seven units without replacing private exams',()=>{
  assert.match(page,/id="ldd-school-exams-folder"/);
  assert.match(page,/id="ctest-folder-card"/);
  assert.match(boot,/'ldd-school-exams-folder'/);
  assert.match(boot,/'ldd-school-exams-panel'/);
  assert.match(view,/grid\.style\.display='none';panel\.hidden=false;panel\.style\.display=''/);
  assert.match(view,/const matches=library\.tests\.filter\(t=>t\.unit===n&&t\.verified\)/);
  assert.match(css,/#ldd-school-exams-panel/);
});
test('assets for exam, three-action double-click menu and persisted annotations are cache-versioned',()=>{
  assert.match(boot,/ldd-grade7-book-tests-data\.js\?v=20261124-mlh7-1/);
  assert.match(boot,/ldd-grade7-book-tests-unit2\.js\?v=20261124-mlh7-1/);
  assert.match(boot,/ldd-grade7-book-tests-source-links\.js\?v=20261124-mlh7-full1/);
  for(let unit=3;unit<=12;unit++)
    assert.match(boot,new RegExp('ldd-grade7-book-tests-unit'+unit+'\.js\\?v=20261124-mlh7-'));
  assert.doesNotMatch(boot,/ensureScript\('ldd-grade7-book-tests-rest'/);
  assert.match(boot,/ldd-grade7-book-tests\.js\?v=20261212-test-doubleclick-guidance1/);
  assert.match(boot,/ldd-grade7-book-tests\.css\?v=20261203-theme-contract1-dk1/);
  assert.match(boot,/ldd-text-actions\.js\?v=20261212-fullscreen-film-selection1/);
  assert.match(boot,/ldd-test-annotations\.js\?v=20261212-fullscreen-film-notes1-dk1/);
  assert.match(page,/ldd-ui-upgrade\.js\?v=/);
  assert.match(boot,/ensureScript\('ldd-mascot-oci-script', 'ldd-mascot-oci\.js\?v=20261213-mascot-compact-bottom8'\)/);
});
test('all twelve units exist; only scanned and reviewed workbook tests appear',()=>{
  assert.equal(book.units.length,12);
  assert.equal(book.tests.length,12);
  assert.deepEqual(Array.from(book.tests,t=>t.unit),Array.from({length:12},(_,i)=>i+1));
  for(const item of book.tests)assert.equal(item.verified,true);
  assert.match(view,/Không đăng bản OCR chưa kiểm tra/);
});
test('Unit 1 and Unit 2 preserve ten exercise sections and original answer formats',()=>{
  for(const [unit,expectedCount] of [[1,73],[2,71]]){
    const t=book.tests.find(x=>x.unit===unit);
    assert.equal(t.sections.length,10);
    assert.deepEqual(Array.from(t.sections,s=>s.label),['I','II','III','IV','V','VI','VII','VIII','IX','X']);
    assert.equal(t.sections.reduce((n,s)=>n+s.questions.length,0),expectedCount);
    for(const sec of t.sections)for(const q of sec.questions){
      assert.equal(Object.hasOwn(q,'answer'),false,'answer keys must not ship in public JS');
      if(q.type==='choice')assert.equal(q.options.length,4);
      if(q.type==='match')assert.ok(sec.choices?.length>=6);
    }
  }
});
test('exam text allows Translate, Highlight and Note from a double-click',()=>{
  assert.match(view,/content\.id='ldd-mlh7-text'/);
  assert.match(view,/content\.setAttribute\('data-ldd-text-actions',''\)/);
  assert.doesNotMatch(view,/content\.setAttribute\('data-ldd-no-translation','true'\)/);
  assert.match(actions,/document\.addEventListener\('dblclick',function\(e\)/);
  assert.match(actions,/translateButton\.hidden=translationDisabled/);
  assert.match(actions,/translateButton\.disabled=translationDisabled\|\|!english/);
  assert.match(actions,/else if\(action==='translate'\)\{\s*void translate\(snapshot\);\s*\}/);
  assert.match(annotations,/key:'mlh7:'\+testId/);
  assert.match(annotations,/const ROOTS=\[[^\]]*'ldd-mlh7-text'/);
  assert.match(view,/LDDTestAnnotations\?\.refresh\?\.\(\)/);
  assert.match(css,/#ldd-mlh7-text/);
});

test('each answer is saved locally immediately and merged remotely without overwriting other questions',()=>{
  assert.match(view,/ctx\.dirty\[key\]=value/);
  assert.match(view,/localStorage\.setItem\(localKey\(ctx\.test\)/);
  assert.match(view,/setTimeout\(\(\)=>\{void flushAnswers\(ctx\)\},ctx\._choice\?0:250\)/);
  assert.match(view,/db\.rpc\('grade7_save_answer'/);
  assert.match(view,/p_test_id:ctx\.test\.id,p_question_key:key,p_answer:value/);
  assert.match(view,/if\(ctx\.dirty\[key\]===value\)delete ctx\.dirty\[key\]/);
  assert.match(view,/ctx\.answers=\{\.\.\.\(data\.answers\|\|\{\}\),\.\.\.ctx\.dirty\}/);
  assert.match(view,/await flushAnswers\(ctx\)/);
  assert.match(view,/if\(Object\.keys\(ctx\.dirty\)\.length\)/);
  assert.match(view,/visibilitychange/);
  assert.match(view,/window\.addEventListener\('pagehide'/);
  assert.match(view,/window\.addEventListener\('online'/);
  assert.match(view,/sessionStorage\.setItem/);
});
test('students cannot change submitted work or forge teacher grading through the UI',()=>{
  assert.match(view,/db\.rpc\('grade7_submit_attempt'/);
  assert.match(view,/db\.rpc\('grade7_get_answer_key'/);
  assert.doesNotMatch(view,/\.update\(\{status:'submitted'/);
  assert.match(view,/ctx\.submitted=true/);
  assert.match(view,/radio\.disabled=ctx\.submitted/);
  assert.match(view,/select\.disabled=ctx\.submitted/);
  assert.match(view,/input\.disabled=ctx\.submitted/);
  assert.match(view,/teacher=String\(session\?\.user\?\.email\|\|''\)\.toLowerCase\(\)===TEACHER/);
  assert.match(view,/if\(!teacher\|\|attempt\.status!=='submitted'\)return/);
  assert.match(view,/grade7_book_test_reviews/);
});
test('teacher reviews individual items, overrides machine marks and publishes feedback',()=>{
  assert.match(view,/function reviewSummary\(test,values,grades,keyMap\)/);
  assert.match(view,/const key=answerKey\(sec,i\),manual=grades\?\.\[key\]/);
  assert.match(view,/const keyMap=keyResult\.data/);
  assert.match(view,/const mark=\(manual===0\|\|manual===1\)\?manual:autoMark/);
  assert.match(view,/if\(publish&&score\.pending\)/);
  assert.match(view,/state\.grades\[key\]=Number\(select\.value\)/);
  assert.match(view,/state\.comments\[key\]=comment\.value/);
  assert.match(view,/overall_feedback:state\.feedback/);
  assert.match(view,/\.upsert\(row,\{onConflict:'attempt_id'\}\)/);
  assert.match(view,/status:publish\|\|state\.published\?'published':'draft'/);
  assert.match(view,/Công bố điểm cho học viên/);
  assert.match(view,/ctx\.review\?\.overall_feedback/);
});

test('student workbook restores teacher marks for the exact submitted attempt and can hide teacher highlights',()=>{
  assert.match(view,/panel\.dataset\.annotationAttemptId=ctx\.submitted&&ctx\.attemptId\?ctx\.attemptId:''/);
  assert.match(annotations,/attemptId:root\.id==='ldd-mlh7-text'\?norm\(view\.dataset\.annotationAttemptId\):''/);
  assert.match(annotations,/get_grade7_book_test_teacher_annotations_for_student/);
  assert.match(annotations,/dismiss_grade7_book_test_teacher_annotation/);
  assert.match(annotations,/s\.teacherItems=\(data\|\|\[\]\)/);
  assert.match(annotations,/Đã bỏ highlight của giảng viên khỏi bài làm của bạn/);
});

test('teacher review supports per-attempt inline highlight and notes on the exact student question sheet',()=>{
  assert.match(view,/body\.id='ldd-mlh7-teacher-review'/);
  assert.match(view,/body\.dataset\.annotationTestKey='mlh7-review:'\+attempt\.id/);
  assert.match(view,/body\.dataset\.annotationRootId='ldd-mlh7-teacher-review'/);
  assert.match(view,/const previewCtx=\{test,answers:studentAnswers,submitted:true\}/);
  assert.match(view,/sourceContent\.setAttribute\('data-ldd-text-actions',''\)/);
  assert.match(view,/sec\.questions\.forEach\(\(q,i\)=>section\.append\(renderQuestion\(sec,q,i,previewCtx\)\)\)/);
  assert.match(view,/LDDTestAnnotations\?\.renderTeacherInline/);
  assert.match(view,/function appendSubmittedAnswers\(test,answers,target\)/);
  assert.match(view,/if\(ctx\.submitted\)appendSubmittedAnswers\(ctx\.test,ctx\.answers,content\)/);
  assert.match(view,/appendSubmittedAnswers\(test,studentAnswers,sourceContent\)/);
  assert.match(view,/body\._lddTeacherAnnotationTargets=\[\{element:sourceContent,start:0\}\]/);
  assert.doesNotMatch(view,/annotationTargets\.push\(\{element:studentAnswer/);
  assert.match(css,/ldd-mlh7-student-answer-annotations/);
  assert.match(annotations,/get_grade7_book_test_annotations_for_teacher/);
  assert.match(annotations,/host\.dataset\.annotationAttemptId/);
  assert.match(annotations,/\(!grade7&&!studentEmail\)/);
  assert.match(annotations,/host\.dataset\.annotationTestKey/);
  assert.match(annotations,/#ldd-mlh7-teacher-review\[data-ldd-teacher-review="true"\]/);
  assert.match(sql,/private\.get_grade7_book_test_annotations_for_teacher/);
  assert.match(sql,/a\.status\s*=\s*'submitted'/);
  assert.match(sql,/grant execute on function public\.get_grade7_book_test_annotations_for_teacher\(uuid\) to authenticated/);
});

test('all remaining units contain the original scanned test and a keyed answer sheet',()=>{
 for(let unit=3;unit<=12;unit++){
  const exam=book.tests.find(t=>t.unit===unit);
  assert.ok(exam);
  assert.equal(exam.verified,true);
  assert.equal(exam.sourceFormat,'scanned-original-plus-transcription');
  assert.equal(exam.pdfAsset,'assets/mlh7/u'+String(unit).padStart(2,'0')+'-test-pdf.js');
  assert.ok(exam.sections.length>=10);
  assert.ok(exam.sections.reduce((n,s)=>n+s.questions.length,0)>=65);
  for(const section of exam.sections){
   assert.ok(/^[IVX]+$/.test(section.label));
   for(const q of section.questions){
    assert.ok(['choice','match','written'].includes(q.type));
    if(q.type==='match')assert.ok(section.choices?.length>=5);
    if(q.type==='choice')assert.ok(q.options?.length>=2);
    assert.equal(Object.hasOwn(q,'answer'),false,'answer keys must not ship in public JS');
   }
  }
 }
});
test('scanned original is lazy-loaded, OCR is labelled and student annotations remain per test',()=>{
 assert.match(view,/function originalPDF\(test\)/);
 assert.match(view,/function sourceViewer\(test,target\)/);
 assert.match(view,/new Blob\(\[bytes\],\{type:'application\/pdf'\}\)/);
 assert.match(view,/test\.pdfAsset\+'\?v=20261124-mlh7-original1'/);
 assert.match(view,/function addSelectableStudyText\(test,content\)/);
 assert.match(view,/Văn bản để Dịch \/ Highlight \/ Ghi chú/);
 assert.match(view,/Văn bản này được nhận dạng từ bản scan/);
 assert.doesNotMatch(view,/content\.setAttribute\('data-ldd-no-translation','true'\)/);
 assert.match(view,/panel\.dataset\.annotationTestId=ctx\.test\.id/);
 assert.match(view,/window\.LDDTestAnnotations\?\.refresh\?\.\(\)/);
 assert.match(view,/sourceViewer\(test,panel\)/);
 assert.match(view,/sourceViewer\(ctx\.test,panel\)/);
 assert.match(view,/const letters=\['a','b','c','d','e','f','g','h','i','j'\]/);
});

test('each unit has its actual question text, answer choices and verifiable source pages',()=>{
 const expectedCounts=[73,71,77,74,73,78,87,94,88,82,89,90];
 const total=book.tests.reduce((n,exam)=>n+exam.sections.reduce((m,s)=>m+s.questions.length,0),0);
 assert.equal(total,expectedCounts.reduce((a,b)=>a+b,0));
 for(const [index,exam] of book.tests.entries()){
  assert.equal(exam.sections.reduce((n,s)=>n+s.questions.length,0),expectedCounts[index]);
  for(const section of exam.sections){
   assert.ok(section.title.length>10);
   for(const q of section.questions){
    assert.ok(typeof q.text==='string');
    assert.doesNotMatch(q.text,/xem trang sách gốc|xem trang đề gốc|Câu \d+ · xem/);
    if(q.type==='choice'){
      assert.ok(q.options.every(x=>typeof x==='string'&&x.trim().length>0));
      assert.equal(Object.hasOwn(q,'answer'),false);
    }
   }
  }
 }
});
test('road-sign figures are presented with source meaning kept hidden until matching',()=>{
 const unit7=book.tests.find(t=>t.unit===7);
 const signs=unit7.sections.find(s=>s.label==='II').questions;
 assert.equal(signs.length,10);
 signs.forEach((q,i)=>assert.equal(q.signIndex,i+1));
 assert.match(view,/function roadSignGraphic\(index\)/);
 assert.match(view,/if\(q.signIndex\)\{const sign=roadSignGraphic\(q.signIndex\)/);
});
test('verified interactive text does not load OCR that would shift saved highlight offsets',()=>{
 assert.doesNotMatch(view,/^\s*addSelectableStudyText\(ctx\.test,content\);/m);
 assert.match(view,/const wrap=el\('details','ldd-mlh7-source'\)/);
 assert.match(view,/if\(!wrap\.open\|\|requested\)return/);
});

test('publishing results does not shift saved highlight or note text anchors',()=>{
  assert.match(view,/function appendAnswerReview\(ctx,form\)/);
  assert.match(view,/form\.append\(content\);\s*appendAnswerReview\(ctx,form\)/);
  assert.match(view,/const details=el\('details','ldd-mlh7-graded-solutions'\)/);
  const questionRenderer=view.slice(view.indexOf('function renderQuestion('),view.indexOf('function appendAnswerReview('));
  assert.doesNotMatch(questionRenderer,/if\(ctx\.submitted\)\s*\{[\s\S]*?ldd-mlh7-solution/);
  assert.match(view,/content\.id='ldd-mlh7-text'/);
  assert.match(css,/#ldd-school-exams-panel \.ldd-mlh7-graded-solutions/);
});


test('matching questions use the shared single-click select and double-click options control',()=>{
  const examGroup=boot.slice(boot.indexOf('"kiem-tra": function'),boot.indexOf('"luyen-nghe": function'));
  assert.match(examGroup,/ldd-exam-matching\.css\?v=20261211-exam-shared-ui2/);
  assert.match(examGroup,/ldd-exam-matching\.js\?v=20261211-exam-shared-ui2/);
  assert.ok(examGroup.indexOf('ldd-exam-matching.css?')<examGroup.indexOf('ldd-exam-matching.js?'));
  assert.match(view,/window\.LDDExamMatching&&typeof window\.LDDExamMatching\.createPicker==='function'/);
  assert.match(view,/onChange:selected=>\{\s*ctx\._choice=true;\s*changeAnswer\(ctx,key,selected\);/);
  assert.match(view,/Nhấp 1 lần vào ô câu hỏi để chọn; nhấp 2 lần để mở các đáp án/);
  assert.match(boot,/ldd-grade7-book-tests\.js\?v=20261212-test-doubleclick-guidance1/);
});
