const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const actions = fs.readFileSync(path.resolve(__dirname,'../ldd-text-actions.js'),'utf8');
const lookup = fs.readFileSync(path.resolve(__dirname,'../ldd-exam-word-lookup.js'),'utf8');
const annotations = fs.readFileSync(path.resolve(__dirname,'../ldd-test-annotations.js'),'utf8');
const styles = fs.readFileSync(path.resolve(__dirname,'../ldd-text-actions.css'),'utf8');
const boot = fs.readFileSync(path.resolve(__dirname,'../ldd-ui-upgrade.js'),'utf8');
const page = fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8');
const grammar = fs.readFileSync(path.resolve(__dirname,'../ldd-ui-vocab-grammar.js'),'utf8');
const sql = fs.readFileSync(path.resolve(__dirname,'../whisper_word_reports_setup.sql'),'utf8');

test('tapping or selecting text exposes exactly Translate, Highlight and Note actions',()=>{
 const menu = actions.match(/menu\.innerHTML='([^']*)'/)?.[1] || '';
 assert.deepEqual([...menu.matchAll(/data-action="([a-z]+)"/g)].map(m=>m[1]),['translate','highlight','note']);
 assert.match(actions,/data-action="highlight">/);
 assert.match(actions,/data-action="translate">/);
 assert.match(actions,/window\.addEventListener\('click',[\s\S]*?true\);/);
 assert.match(actions,/e\.stopImmediatePropagation\(\)/);
 assert.match(actions,/const tapped=e\.target\.closest\?\.\(LOOKUP_WORD\)/);
 assert.match(actions,/wordAtPoint\(e\)/);
 assert.match(actions,/translateWord\(\{text:clean,context:context\|\|clean,source:'Bài nghe Phim ảnh'\}\)/);
});
test('news article touch taps and phrase selections use the three-action menu',()=>{
 assert.match(actions,/function inArticleText\(node\)/);
 assert.match(actions,/articleSelection=inArticleText\(r\.startContainer\)&&inArticleText\(r\.endContainer\)/);
 assert.match(actions,/const READING_ROOT=/);
 assert.match(actions,/MAX_SELECTION=20000/);
 assert.match(actions,/!\(isLookupReader\(node\)\|\|isExamText\(node\)\)\)return null/);
 assert.match(actions,/if\(selection\)\{[\s\S]*?e\.preventDefault\(\);e\.stopImmediatePropagation\(\);[\s\S]*?present\(selection\);return;[\s\S]*?\}/);
 assert.match(actions,/const word=wordAtPoint\(e\)/);
});
test('mouse drag and long-press mobile word selection use native selection handles',()=>{
 assert.match(actions,/window\.getSelection\?\.\(\)/);
 assert.match(actions,/document\.addEventListener\('selectionchange'/);
 assert.match(actions,/document\.addEventListener\('pointerup'/);
 assert.match(actions,/document\.addEventListener\('touchend'/);
 assert.match(actions,/lastTouch=Date\.now\(\)/);
 assert.match(styles,/ldd-text-action-menu/);
 assert.match(styles,/::highlight\(ldd-learning-highlight\)/);
});
test('fullscreen film text keeps the three-action toolbar and its dialogs inside the player',()=>{
 assert.match(actions,/\.ldd-film-caption-item,\.ldd-film-caption-sentence/);
 assert.match(actions,/function hostForRange\(range\)\{[\s\S]*?const fullscreenStage=el\?\.closest\('\.ldd-film-stage\.is-focus-fullscreen'\);[\s\S]*?return el\?\.closest\('dialog\[open\]'\)\|\|fullscreenStage\|\|document\.body;/);
 assert.match(actions,/function positionMenu\(data\)\{[\s\S]*?const host=hostForRange\(data\.range\);[\s\S]*?if\(menu\.parentElement!==host\)host\.appendChild\(menu\);/);
 assert.match(actions,/function createDialog\(data\)\{[\s\S]*?hostForRange\(data\?\.range\)\.appendChild\(dialog\)/);
 assert.match(annotations,/const fullscreenStage=source\?\.closest\?\.\('\.ldd-film-stage\.is-focus-fullscreen'\);/);
 assert.match(annotations,/const host=source\?\.closest\?\.\('dialog\[open\]'\)\|\|fullscreenStage\|\|document\.body;/);
 assert.match(actions,/menu\.innerHTML='[^']*data-action="translate"[^']*data-action="highlight"[^']*data-action="note"/);
});
test('invalid or incomplete selections show an error and never save collocations',()=>{
 assert.match(actions,/wholeWordBoundary\(range\.startContainer,range\.startOffset,true\)/);
 assert.match(actions,/wholeWordBoundary\(range\.endContainer,range\.endOffset,false\)/);
 assert.match(actions,/if\(data\?\.partial\)/);
 assert.match(actions,/translateButton\.disabled=translationDisabled\|\|!english/);
 assert.match(actions,/Quét chưa trọn một từ hoặc cụm tiếng Anh/);
 assert.match(actions,/result\.is_collocation/);
 assert.match(actions,/if\(result\.stored\)document\.dispatchEvent/);
 assert.doesNotMatch(actions,/\.from\('collocation_bank'\)\.insert/);
 assert.match(actions,/functions\/v1\/collocation-lookup/);
});
test('partial selections remain usable for highlight and notes; only lookup warns',()=>{
 assert.match(actions,/action==='translate'&&snapshot\.partial/);
 assert.match(actions,/async function translate\(data\)\{\s*if\(data\?\.partial\)/);
 assert.doesNotMatch(actions,/function present\(data\)\{\s*setup\(\); if\(!data\)return;\s*if\(data\.partial\)/);
 assert.match(actions,/function selectionData\(\)[\s\S]*?partial:isPartial\(r\)/);
});
test('teacher Grade 7 marks are visible to the learner and can be hidden without deleting the teacher mark',()=>{
 assert.match(annotations,/get_grade7_book_test_teacher_annotations_for_student/);
 assert.match(annotations,/dismiss_grade7_book_test_teacher_annotation/);
 assert.match(annotations,/teacherHighlightAtPoint/);
 assert.match(annotations,/overlappingTeacherHighlights/);
 assert.match(annotations,/showTeacherSavedNote/);
 assert.match(annotations,/Bỏ highlight của giảng viên/);
 assert.match(actions,/teacherHighlightAtPoint\?\.\(e\)/);
 assert.match(styles,/::highlight\(ldd-teacher-review-highlight\)/);
 assert.match(styles,/::highlight\(ldd-teacher-review-note\)/);
 assert.match(sql,/grade7_book_test_teacher_annotation_dismissals/);
 assert.match(sql,/a\.test_key='mlh7-review:'\|\|p_attempt_id::text/);
 assert.match(sql,/a\.status='submitted'/);
 assert.match(sql,/revoke all on public\.grade7_book_test_teacher_annotation_dismissals from public,anon,authenticated/);
});

test('no-lookup tests disable only translation while preserving Highlight and Note',()=>{
 assert.match(actions,/function blocked\(node\)\{[\s\S]*?return !el \|\| !!el\.closest\(BAD_PARENT\);/);
 assert.match(actions,/function translationDisabledFor\(data\)[\s\S]*?closest\('\[data-ldd-no-translation\],#ctest-take-view\.ldd-exam-no-lookup'\)/);
 assert.match(actions,/translateButton\.hidden=translationDisabled/);
 assert.match(actions,/if\(action==='translate'&&translationDisabledFor\(snapshot\)\)return/);
 assert.doesNotMatch(annotations,/if\(view\.classList\.contains\('ldd-exam-no-lookup'\)\)return null/);
 assert.match(actions,/menu\.innerHTML='[^']*data-action="highlight"[^']*data-action="note"/);
 assert.match(actions,/const res=await fetch\(ROOT\+'\/functions\/v1\/collocation-lookup'/);
 assert.match(actions,/const auth=await client\.auth\.getSession\(\)/);
 const phrase = actions.slice(actions.indexOf('async function translate(data)'),actions.indexOf('// Public helper'));
 assert.doesNotMatch(phrase,/speechSynthesis|playVideo|\.speak\(/);
});
test('shared collocations render in existing vocabulary category and assets load globally',()=>{
 assert.match(grammar,/from\('collocation_bank'\)/);
 assert.match(grammar,/select\('phrase,meaning_vi'\)/);
 assert.match(boot,/ldd-text-actions\.js\?v=20261224-exam-selection-lookup-only1/);
 assert.match(boot,/ldd-test-annotations\.js\?v=20261224-exam-annotations-lookup-only1/);
 assert.match(boot,/ldd-text-actions\.css\?v=20261212-exam-visuals-guard5-dk1/);
 assert.match(boot,/ldd-ui-vocab-grammar\.js\?v=20261221-mobile-responsive-audit1/);
 assert.match(page,/ldd-ui-upgrade\.js\?v=/);
 assert.match(page,/scriptphonetics\.js\?v=/);
});
test('assigned-test highlights and notes use account-owned Supabase rows and safe text anchors',()=>{
 assert.match(annotations,/student_test_annotations/);
 assert.match(annotations,/\.auth\.getSession\(\)/);
 assert.match(annotations,/user_id:s\.uid/);
 assert.match(annotations,/\.eq\('user_id',uid\)\.eq\('test_key',info\.key\)/);
 assert.match(annotations,/\.insert\(row\)/);
 assert.match(annotations,/\.update\(\{note_text:note\}\)/);
 assert.match(annotations,/start_offset:loc\.start,end_offset:loc\.end/);
 assert.match(annotations,/resolveRange\(info\.root,entry\)/);
 assert.match(annotations,/CSS\.highlights\.set\(name,new Highlight/);
 assert.match(styles,/::highlight\(ldd-test-saved-highlight\)/);
 assert.match(styles,/::highlight\(ldd-test-saved-note\)/);
 assert.match(annotations,/Ghi chú của tôi/);
});

test('news annotations retain their account-specific identity and text anchors',()=>{
 assert.match(annotations,/news-article-text/);
 assert.match(annotations,/news-article-panel/);
 assert.match(annotations,/news-article-title/);
 assert.match(annotations,/data-article-id/);
 assert.match(annotations,/panel\.dataset\.annotationArticleId=card\.dataset\.articleId/);
 assert.match(annotations,/key:'news:'\+\(articleId\|\|hash/);
 assert.match(annotations,/\['ctest-take-sections','ilt-take-body','irt-take-body','news-article-text','ldd-mlh7-text'\]/);
 assert.match(annotations,/\.eq\('user_id',uid\)\.eq\('test_key',info\.key\)/);
 assert.match(annotations,/s\.items=data\|\|\[\]/);
 assert.match(annotations,/resolveRange\(info\.root,entry\)/);
 assert.match(annotations,/Ghi chú bài báo/);
 assert.match(annotations,/function resolveRange\(root,entry\)/);
 assert.match(annotations,/normalized\.indexOf\(expected/);
 assert.match(annotations,/if\(currentRoot!==root\|\|state\(info\)\?\.key!==info\.key\)/);
 assert.match(boot,/ldd-test-annotations\.js\?v=20261224-exam-annotations-lookup-only1/);
 assert.match(page,/ldd-ui-upgrade\.js\?v=/);
});

test('every dictionary-enabled reading surface uses the same three actions by default',()=>{
 assert.match(actions,/const READING_ROOT=/);
 assert.match(actions,/data-ldd-text-actions/);
 assert.match(actions,/function presentWordElement\(el\)/);
 assert.match(actions,/function presentSelection\(\)/);
 assert.match(actions,/LDDTextActions=\{openWord,translateTerm,explainVietnamese,presentWordElement,presentSelection\}/);
 assert.match(actions,/tapped && presentWordElement\(tapped\)/);
 assert.match(actions,/e\.stopImmediatePropagation\(\)/);
 assert.match(actions,/if\(selection\)\{[\s\S]*?e\.preventDefault\(\);e\.stopImmediatePropagation\(\);[\s\S]*?present\(selection\);return;[\s\S]*?\}/);
 assert.match(actions,/!node\|\|node\.nodeType!==3\|\|blocked\(node\)\|\|!\(isLookupReader\(node\)\|\|isExamText\(node\)\)\)return null/);
 assert.doesNotMatch(actions,/lastTouch<550 && !inArticleText/);
});
test('the whole news article can be highlighted, annotated, or translated as passage text',()=>{
 assert.match(actions,/MAX_SELECTION=20000/);
 assert.match(actions,/articleSelection=inArticleText\(r\.startContainer\)&&inArticleText\(r\.endContainer\)/);
 assert.match(actions,/translateButton\.disabled=translationDisabled\|\|!english/);
 assert.match(actions,/async function passageRequest\(text\)/);
 assert.match(actions,/text\.split\(\/\\s\+\/\)/);
 assert.match(actions,/functions\/v1\/ai-proxy/);
 assert.match(actions,/Văn bản:.*JSON\.stringify\(chunk\)/);
 assert.match(actions,/const isPhrase=PHRASE\.test\(data\.text\)/);
 assert.match(styles,/user-select:text/);
 assert.match(styles,/white-space:pre-wrap/);
 assert.match(annotations,/function editor\(quote,value,onSave,sourceRange\)/);
 assert.match(annotations,/source\?\.closest\?\.\('dialog\[open\]'\)\|\|fullscreenStage\|\|document\.body/);
});
test('exam taps keep their no-microphone exception and comic dialog lookups stay visible',()=>{
 assert.match(actions,/if\(node\?\.closest\('\.ldd-exam-lookup-root'\)\|\|source==='Bài kiểm tra'\)/);
 assert.match(actions,/function keepLegacyLookupAboveDialog\(range\)/);
 assert.match(actions,/host\.addEventListener\('close',function restorePopup\(\)/);
 assert.match(actions,/keepLegacyLookupAboveDialog\(data\.range\)/);
 assert.match(actions,/hostForRange\(data\.range\)/);
});

test('comic and exam word-click modules use the shared three-action menu',()=>{
 const comic=fs.readFileSync(path.resolve(__dirname,'../ldd-entertainment.js'),'utf8');
 const exam=fs.readFileSync(path.resolve(__dirname,'../ldd-exam-word-lookup.js'),'utf8');
 assert.match(exam,/window\.LDDTextActions\?\.presentWordElement\?\.\(el\)/);
 assert.equal((comic.match(/window\.LDDTextActions\?\.presentWordElement\?\.\(word\)/g)||[]).length,2);
 assert.match(boot,/ldd-exam-word-lookup\.js\?v=20261212-exam-visuals-guard5-dk1/);
 assert.match(boot,/ldd-entertainment\.js\?v=20261220-game-open-chrome3/);
});

test('fallback notes never leak between two accounts sharing one device',()=>{
 assert.match(annotations,/async function note\(data\)/);
 assert.match(annotations,/const uid=await identity\(\)/);
 assert.match(annotations,/hash\(uid\+'\|'\+location\.pathname/);
});
test('long article action menu stays visible at the end of multi-screen selections',()=>{
 assert.match(actions,/Array\.from\(data\.range\.getClientRects\?\.\(\)\|\|\[\]\)/);
 assert.match(actions,/visible\[visible\.length-1\]/);
 assert.match(actions,/window\.innerHeight-menu\.offsetHeight-8/);
});

test('news article non-editable content is interactive without reopening the old dictionary',()=>{
 assert.match(actions,/\[contenteditable\]:not\(\[contenteditable="false"\]\)/);
 assert.equal((actions.match(/\[contenteditable\]:not\(\[contenteditable="false"\]\)/g)||[]).length,2);
 const capture=actions.slice(actions.indexOf("window.addEventListener('click',function(e)"));
 assert.match(capture,/if\(selection\)\{[\s\S]*?e\.stopImmediatePropagation\(\);[\s\S]*?present\(selection\);return;/);
 assert.match(capture,/tapped && presentWordElement\(tapped\)/);
 assert.match(capture,/e\.preventDefault\(\);e\.stopImmediatePropagation\(\);/);
});

test('highlight option toggles to remove while retaining all three reading actions',()=>{
 const menu = actions.match(/menu\.innerHTML='([^']*)'/)?.[1] || '';
 assert.deepEqual([...menu.matchAll(/data-action="([a-z]+)"/g)].map(m=>m[1]),['translate','highlight','note']);
 assert.match(actions,/button\.textContent=enabled\?'🖍 Bỏ highlight':'🖍 Highlight'/);
 assert.match(actions,/LDDTestAnnotations\?\.isHighlighted\?\.\(data\)/);
 assert.match(actions,/LDDTestAnnotations\?\.highlightStatus/);
 assert.match(actions,/toggleLocalHighlight\(snapshot\.range,snapshot\.text\)/);
 assert.match(actions,/function rangesOverlap\(a,b\)/);
 assert.match(actions,/Range\.START_TO_END,b\)>0/);
 assert.match(actions,/Range\.END_TO_START,b\)<0/);
});
test('saved highlights are removed from user-owned storage without deleting notes or neighboring words',()=>{
 assert.match(annotations,/function overlappingHighlights\(info,s,loc\)/);
 assert.match(annotations,/entry\.kind!=='highlight'/);
 assert.match(annotations,/function isHighlighted\(data\)/);
 assert.match(annotations,/async function highlightStatus\(data\)/);
 assert.match(annotations,/const overlaps=overlappingHighlights\(info,s,loc\)/);
 assert.match(annotations,/raw\.slice\(start,end\)/);
 assert.match(annotations,/const oldIds=overlaps\.map\(o=>o\.entry\.id\)/);
 assert.match(annotations,/\.in\('id',oldIds\)\.select\('id'\)/);
 assert.match(annotations,/s\.items=s\.items\.filter\(item=>!oldIds\.includes\(item\.id\)\)\.concat\(added\)/);
 assert.match(annotations,/window\.LDDTestAnnotations=\{highlight,isHighlighted,highlightStatus,note,openNoteAtPoint,teacherHighlightAtPoint,teacherHighlight,teacherNote,isTeacherReview:data=>!!teacherReviewScope\(data\),renderTeacherInline,refresh:/);
});

test('test text toolbar opens after native text selection, while a plain single click stays inert',()=>{
 assert.match(actions,/const EXAM_ACTION_ROOT=/);
 assert.match(actions,/function examActionRoot\(node\)/);
 assert.match(actions,/function isExamText\(node\)/);
 assert.match(actions,/document\.addEventListener\('selectionchange',function\(\)/);
 assert.match(actions,/function handleSelection\(\)[\s\S]*?if\(data\)present\(data\)/);
 assert.match(actions,/document\.addEventListener\('dblclick',function\(e\)/);
 assert.match(actions,/if\(data&&isExamText\(data\.range\?\.startContainer\)\)present\(data\)/);
});

test('the toolbar only runs on dictionary-enabled learning text and designated test text, never folder cards or general UI',()=>{
 const root=actions.match(/const READING_ROOT='([^']+)'/)?.[1]||'';
 assert.match(root,/#news-article-text/);
 assert.match(root,/\.news-sentence-en/);
 assert.match(root,/\.ldd-exam-lookup-root/);
 assert.match(root,/\[data-ldd-text-actions\]/);
 assert.doesNotMatch(root,/#inside|\.main-tab-content|#ldd-ent-movies-panel|\[data-vocab-context\]/);
 assert.match(actions,/const LOOKUP_WORD='\.tappable-word,\.ldd-exam-lookup-word,\[data-ldd-lookup-word\]'/);
 assert.match(actions,/const NON_STUDY_UI='[^']*\.folder-card,[^']*\.news-card/);
 assert.match(actions,/function inNonStudyUI\(node\)/);
 assert.match(actions,/function tokenizedTextBlock\(node\)/);
 assert.match(actions,/function inLearningArea\(node\)/);
 assert.match(actions,/!inNonStudyUI\(el\)/);
 assert.match(actions,/const startReader=start\?\.closest\(READING_ROOT\),endReader=end\?\.closest\(READING_ROOT\)/);
 assert.match(actions,/const sameReader=!!startReader&&startReader===endReader/);
 assert.match(actions,/const sameTokenizedBlock=!!block&&block\.contains\(r\.startContainer\)&&block\.contains\(r\.endContainer\)/);
 assert.match(actions,/if\(!\(sameReader\|\|sameExam\|\|inlineWords\|\|sameTokenizedBlock\)/);
 const click=actions.slice(actions.indexOf("window.addEventListener('click',function(e)"));
 assert.match(click,/if\(inNonStudyUI\(e\.target\)\|\|!\(isExamText\(e\.target\)\|\|isLookupReader\(e\.target\)\|\|/);
 assert.match(click,/tapped&&inLearningArea\(tapped\)/);
 assert.match(click,/tokenizedTextBlock\(e\.target\)\)\)\{hideMenu\(\);return;\}/);
 assert.match(actions,/if\(!el\|\|isExamText\(el\)\|\|blocked\(el\.parentElement\)\|\|!inLearningArea\(el\)\|\|!el\.isConnected\)return false/);
 assert.match(actions,/!node\|\|node\.nodeType!==3\|\|blocked\(node\)\|\|!\(isLookupReader\(node\)\|\|isExamText\(node\)\)\)return null/);
});

test('grade-seven workbook exposes Translate, Highlight and Note without changing other readers',()=>{
 assert.match(actions,/translateButton\.hidden=translationDisabled/);
 assert.match(actions,/translateButton\.disabled=translationDisabled\|\|!english/);
 assert.match(actions,/const translationDisabled=!!elementOf\(data\.range\?\.commonAncestorContainer\)\?\.closest\('\[data-ldd-no-translation\]'\)/);
 assert.match(actions,/else if\(action==='translate'\)\{\s*void translate\(snapshot\);\s*\}/);
 assert.doesNotMatch(actions,/translationDisabled=teacherMode/);
 assert.match(annotations,/key:'mlh7:'\+testId/);
 assert.match(annotations,/view\.dataset\.annotationTestId/);
 assert.match(annotations,/'ldd-mlh7-text'/);
 assert.match(boot,/ldd-test-annotations\.js\?v=20261224-exam-annotations-lookup-only1/);
});

test('teacher grading merges student notes with matching highlights and supports teacher-owned green annotations',()=>{
 assert.match(annotations,/function teacherReviewScope\(data\)/);
 assert.match(annotations,/if\(last&&item\.start<last\.end\)/);
 assert.match(annotations,/📝 Ghi chú học viên/);
 assert.match(annotations,/🟢 Ghi chú giảng viên/);
 assert.match(annotations,/async function teacherHighlight\(data\)/);
 assert.match(annotations,/async function teacherNote\(data\)/);
 assert.match(annotations,/\.eq\('user_id',uid\)\.eq\('test_key',info\.testKey\)/);
 assert.match(annotations,/ldd-teacher-inline-teacher/);
 assert.match(annotations,/data-ldd-teacher-review/);
 assert.match(actions,/inlineNoteTarget=e\.target\.closest/);
 assert.match(actions,/selectionTouchesMark/);
 assert.match(annotations,/ldd-teacher-inline-has-note/);
 assert.match(actions,/teacherHighlight\(snapshot\)/);
 assert.match(actions,/teacherNote\(snapshot\)/);
 assert.match(actions,/🟢 Highlight xanh/);
 assert.match(actions,/📝 Ghi chú GV/);
 assert.match(boot,/ldd-text-actions\.js\?v=20261224-exam-selection-lookup-only1/);
 assert.match(boot,/ldd-test-annotations\.js\?v=20261224-exam-annotations-lookup-only1/);
 assert.match(page,/scriptphonetics\.js\?v=/);
});


test('saved student notes are visually distinct and open directly when tapped',()=>{
 assert.ok(annotations.includes('function openNoteAtPoint(event)'));
 assert.ok(annotations.includes('caretPositionFromPoint'));
 assert.ok(annotations.includes('caretRangeFromPoint'));
 assert.ok(annotations.includes("if(entry.kind!=='note'||!entry.note_text)continue;"));
 assert.ok(annotations.includes('showSavedNote(info,match,s)'));
 assert.ok(annotations.includes('Sửa ghi chú'));
 assert.ok(actions.includes('openNoteAtPoint?.(e)'));
 assert.ok(styles.includes('text-decoration-thickness:2px'));
 assert.ok(boot.includes('ldd-test-annotations.js?v=20261224-exam-annotations-lookup-only1'));
});

test('teacher inline exam marks apply their own visible color and underline',()=>{
 assert.match(annotations,/mark\.style\.setProperty\('background-color',bg,'important'\)/);
 assert.match(annotations,/const teacherNote=hasNotes&&entry\.notes\.some\(note=>note\.author==='teacher'\)/);
 assert.match(annotations,/\.ldd-teacher-inline-has-note:after\{content:/);
});

test('teacher grading clearly exposes direct green highlighting and teacher notes',()=>{
 assert.ok(annotations.includes('async function teacherHighlight(data)'));
 assert.ok(annotations.includes('async function teacherNote(data)'));
 assert.ok(annotations.includes('🟢 Highlight xanh hoặc 📝 Ghi chú GV'));
 assert.ok(annotations.includes('nhấp đúp vào đoạn chữ rồi chọn 🟢 Highlight xanh hoặc 📝 Ghi chú GV'));
 assert.ok(actions.includes('teacherHighlight(snapshot)'));
 assert.ok(actions.includes('teacherNote(snapshot)'));
 assert.ok(actions.includes('🟢 Highlight xanh'));
 assert.ok(actions.includes('📝 Ghi chú GV'));
});


test('persisted student and teacher test marks use supported CSS Custom Highlight properties',()=>{
 const selectors=['::highlight(ldd-learning-highlight)','::highlight(ldd-test-saved-highlight)','::highlight(ldd-test-saved-note)','::highlight(ldd-teacher-review-highlight)','::highlight(ldd-teacher-review-note)'];
 selectors.forEach(selector=>{
  const start=styles.indexOf(selector);
  assert.ok(start>=0,'missing '+selector);
  const end=styles.indexOf('}',start);
  const rule=styles.slice(start,end+1);
  assert.match(rule,/background-color:/);
  assert.doesNotMatch(rule,/background:/);
 });
 assert.ok(styles.includes('text-decoration:underline dotted #078883'));
});


test('exam text selection and double-click both expose the three shared actions',()=>{
 assert.match(actions,/const EXAM_ACTION_ROOT=[^;]*ldd-exam-lookup-root/);
 assert.match(actions,/function handleSelection\(\)[\s\S]*?if\(data\)present\(data\)/);
 assert.match(actions,/document\.addEventListener\('dblclick',[\s\S]*?if\(data&&isExamText\(data\.range\?\.startContainer\)\)present\(data\)/);
 assert.match(actions,/lastExamTap&&tap\.time-lastExamTap\.time<=450/);
 assert.match(lookup,/if \(el\.closest\('\.ldd-exam-lookup-root'\)\) return/);
 const menu=actions.match(/menu\.innerHTML='([^']*)'/)?.[1]||'';
 assert.deepEqual([...menu.matchAll(/data-action="([a-z]+)"/g)].map(m=>m[1]),['translate','highlight','note']);
});

test('exam toolbar allows deliberate text selections but does not open from ordinary clicks',()=>{
 assert.match(actions,/function present\(data\)/);
 assert.doesNotMatch(actions,/examSelection&&!allowExam/);
 assert.match(actions,/function handleSelection\(\)[\s\S]*?if\(data\)present\(data\)/);
 assert.match(actions,/presentWordElement\(el\)[\s\S]*?isExamText\(el\)/);
 assert.match(actions,/presentSelection\(\)[\s\S]*?if\(data\)\{present\(data\);return true;\}/);
 assert.match(actions,/if\(isExamText\(e\.target\)\)\{hideMenu\(\);return;\}/);
});
test('learners restore their own annotations and teacher annotations on assigned custom tests',()=>{
 assert.match(annotations,/async function loadCustomTestTeacherItems\(info,s\)/);
 assert.match(annotations,/get_custom_test_teacher_annotations_for_student/);
 assert.match(annotations,/if\(info\.prefix==='ctest'\)[\s\S]*?loadCustomTestTeacherItems\(info,s\)/);
 assert.match(annotations,/s\.teacherItems=\(data\|\|\[\]\)\s*\.filter\(entry=>!entry\.hidden_by_student\)/);
 assert.ok(annotations.includes("mark.style.setProperty('background-color',color,'important')"));
});

test('saved student and teacher marks render as inline spans with persistent color and a note indicator',()=>{
 assert.match(annotations,/function clearSavedInlineMarks\(root\)/);
 assert.match(annotations,/function wrapSavedInlineRange\(root,start,end,entry\)/);
 assert.match(annotations,/function renderSavedInlineMarks\(info,s\)/);
 assert.match(annotations,/ldd-test-saved-inline-mark ldd-test-saved-inline-/);
 assert.ok(styles.includes('.ldd-test-saved-inline-student-highlight{background-color:rgba(255,197,41,.72)!important'));
 assert.ok(styles.includes('.ldd-test-saved-inline-student-note{'));
 assert.ok(styles.includes('.ldd-test-saved-inline-teacher-highlight{'));
 assert.ok(styles.includes('.ldd-test-saved-inline-teacher-note{'));
 assert.ok(styles.includes('.ldd-test-saved-inline-note-last::after'));




});
