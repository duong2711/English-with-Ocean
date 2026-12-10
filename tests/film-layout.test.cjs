'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.resolve(__dirname, '../ldd-film-cloze.css'), 'utf8');
const js = fs.readFileSync(path.resolve(__dirname, '../ldd-film-cloze.js'), 'utf8');

const tabletStart = css.lastIndexOf('@media (min-width:740px) {');
const mobileStart = css.lastIndexOf('@media (max-width:739px) {');

test('tablet and desktop keep video left, exercise right and full translation visible', () => {
  assert.ok(tabletStart >= 0, 'tablet two-column breakpoint exists');
  const tabletStyles = css.slice(tabletStart, mobileStart);
  assert.match(tabletStyles, /grid-template-areas:"screen exercise" "title exercise" "controls exercise"/);
  assert.match(tabletStyles, /\.ldd-film-stage:not\(\.ldd-film-stage--video-only\) > \.ldd-film-screen/);
  assert.match(tabletStyles, /\.ldd-film-stage:not\(\.ldd-film-stage--video-only\) > \.ldd-film-question/);
  assert.match(tabletStyles, /\.ldd-film-question-body\s*\{\s*display:flex;\s*flex-direction:column/);
  assert.match(tabletStyles, /\.ldd-film-translation\s*\{[^}]*max-height:none;[^}]*overflow:visible/s);
  assert.match(tabletStyles, /\.ldd-film-stage--video-only\s*\{\s*display:flex/);
});

test('recommended videos are below the lesson and form 3/2/1 grid by width', () => {
  const overrides = css.slice(css.indexOf('/* Lesson player + exercise: two columns starting at tablet widths.'));
  assert.match(overrides, /\.ldd-film-watch-layout,\s*#[^\n]*\.ldd-film-watch-layout\.ldd-film-focus-mode\s*\{[^}]*grid-template-columns:minmax\(0,1fr\)/s);
  assert.match(overrides, /\.ldd-film-rec-list\s*\{[^}]*grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/s);
  assert.match(overrides, /@media \(min-width:740px\) and \(max-width:1080px\) \{[\s\S]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(overrides, /@media \(max-width:739px\) \{[\s\S]*grid-template-columns:minmax\(0,1fr\)/);
  assert.ok(css.indexOf('.ldd-film-watch-layout') < tabletStart, 'tablet style overrides earlier layout');
});

test('every film uses the same player and independent transcript layout', () => {
  const selection = js.slice(js.indexOf('const select = lesson => {'), js.indexOf('catalog.forEach(item => {'));
  const watch = js.slice(js.indexOf('async function openStandalone('), js.indexOf('async function openLesson('));
  assert.match(selection, /void openStandalone\(playerLesson, playerWrap, isTeacher\)/);
  assert.doesNotMatch(selection, /openLesson\(/);
  assert.doesNotMatch(selection, /videoId === 'HeDpbMnrlRc'/);
  assert.match(watch, /ldd-film-stage--video-only ldd-film-stage--with-transcript/);
  assert.match(watch, /stage\.append\(screen, captionPanel\)/);
  assert.ok(watch.includes("if (hasScript || parsed.provider === 'youtube' || parsed.platform === 'bilibili-tv')"));
  assert.match(watch, /await renderCaptionExercise\(lesson, captionPanel, adapter, seq, teacherPreview\)/);
  assert.match(watch, /fallbackVideo\(\);\s*emptyNote\(\);/);
  assert.match(js, /watch\.append\(primary, suggestions\)/);
});

test('the All videos button replaces the Entertainment back button only in watch mode', () => {
  assert.match(js, /entertainmentBack = panelHeader\?\.querySelector\('\[data-ent-back\]'\)/);
  assert.match(js, /entertainmentBack\.before\(browse\)/);
  assert.match(js, /browse\.addEventListener\('click', \(\) => \{/);
  assert.match(js, /browse\.hidden = true;/);
  assert.match(css, /#tab-giai-tri\.ldd-film-is-watching #ldd-ent-movies-panel > \.ldd-ent-panel-heading > \[data-ent-back\] \{\s*display:none!important;/);
  assert.match(css, /#tab-giai-tri \.ldd-film-browse\[hidden\] \{display:none!important\}/);
});

test('opening Phim ảnh first shows all videos and never automatically selects the first', () => {
  const mount = js.slice(js.indexOf('async function mount('), js.indexOf('async function openStandalone('));
  assert.match(mount, /const watch = \$el\('div', 'ldd-film-watch-layout'\);\s*watch\.hidden = true;/);
  assert.match(mount, /const library = \$el\('section', 'ldd-film-library'\)/);
  assert.match(mount, /card\.addEventListener\('click', \(\) => select\(item\)\)/);
  assert.match(mount, /library\.hidden = false;\s*watch\.hidden = true;\s*browse\.hidden = true;/);
  assert.doesNotMatch(mount, /select\(catalog\[0\]\)/);
  assert.match(mount, /browse\.addEventListener\('click', \(\) => \{[\s\S]*?library\.hidden = false;/);
});

test('all YouTube videos without a verified script show source captions or a clear empty state', () => {
  const watch = js.slice(js.indexOf('async function openStandalone('), js.indexOf('async function openLesson('));
  assert.ok(watch.includes("if (hasScript || parsed.provider === 'youtube' || parsed.platform === 'bilibili-tv')"));
  assert.match(watch, /client\.functions\.invoke\('movie-caption-reader'/);
  assert.match(watch, /captionPanel\.append\(transcriptList\)/);
  assert.match(watch, /adapter\.seek\(first\); adapter\.play\(\)/);
  assert.match(watch, /emptyNote\('Giáo viên chưa thêm script/);
  assert.match(css, /\.ldd-film-stage--video-only\.ldd-film-stage--with-transcript\s*\{[^}]*grid-template-columns:minmax\(0,1\.22fr\) minmax\(0,1fr\)/s);
  assert.match(css, /\.ldd-film-caption-list\s*\{[^}]*overflow-y:auto;overflow-x:hidden;[^}]*overscroll-behavior-y:contain;/s);
  assert.match(css, /@media\(max-width:739px\)\s*\{[\s\S]*\.ldd-film-stage--with-transcript\s*\{/);
});

test('fullscreen promotes only the player stage, fills the viewport and keeps the transcript scrollable', () => {
  assert.ok(css.includes('.ldd-film-stage:fullscreen > .ldd-film-screen'));
  assert.ok(css.includes('.ldd-film-stage:fullscreen > .ldd-film-caption-panel'));
  assert.ok(css.includes('.ldd-film-stage:fullscreen .ldd-film-caption-practice-list'));
  assert.ok(css.includes('.ldd-film-stage.is-focus-fullscreen,\n.ldd-film-stage:fullscreen{'));
  assert.ok(css.includes('height:100vh!important;height:100dvh!important;'));
  assert.ok(css.includes('grid-template-areas:"screen captions";'));
  assert.ok(css.includes('grid-template-areas:"screen" "captions";'));
  assert.ok(css.includes('.ldd-film-stage.is-focus-fullscreen .ldd-film-caption-practice-list'));
  assert.ok(css.includes('overflow-y:auto!important;'));
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.ok(exercise.includes('const fullscreenHost = stage;'));
  assert.ok(exercise.includes('await fullscreenHost.requestFullscreen();'));
  assert.ok(exercise.includes('document.fullscreenElement === fullscreenHost'));
  assert.ok(exercise.includes('document.body.append(stage);'));
    assert.ok(exercise.includes('applyFullscreenInlineLayout(active);'));
    assert.ok(exercise.includes("const lists = panel"));
    assert.ok(exercise.includes("const progress = panel?.querySelector"));
    assert.doesNotMatch(exercise.slice(exercise.indexOf('const applyFullscreenInlineLayout'), exercise.indexOf('let fallbackFullscreen')), /captionPanel/);
    assert.ok(exercise.includes("'min-height': '100dvh'"));
    assert.ok(exercise.includes("'grid-template-rows': mobile ? 'auto minmax(0, 1fr)'"));
    assert.ok(exercise.includes("'align-content': mobile ? 'start' : 'stretch'"));
    assert.ok(exercise.includes("height: mobile ? 'auto' : '100%'"));
    assert.ok(exercise.includes("'aspect-ratio': mobile ? '16 / 9' : 'auto'"));
    assert.ok(css.includes('height:auto!important;max-height:none!important;min-height:0!important;'));
    assert.ok(css.includes('aspect-ratio:16/9!important;align-self:start!important;'));
    assert.ok(exercise.includes("height: '100%'"));
  assert.ok(exercise.includes('fallbackPlaceholder'));
  assert.ok(exercise.includes("event.key !== 'Escape'"));
  assert.doesNotMatch(exercise, /closest\('#tab-giai-tri'\)/);
});



test('overlapping transcript timestamps do not show a learner-facing warning', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(exercise, /filmTiming\?\.checkForDisplay\(cues\)/);
  assert.doesNotMatch(exercise, /Transcript đã được tải, nhưng có/);
  assert.doesNotMatch(exercise, /checkTiming\.overlapCount/);
});

test('FSOnline is narrowly allow-listed as a sandboxed view-only player', () => {
  assert.ok(js.includes("host === 'player.fsonline.app' && url.pathname === '/players.php'"));
  const mount = js.slice(js.indexOf('async function mount('), js.indexOf('async function openStandalone('));
  assert.ok(mount.includes("!['fsonline', 'bilibili'].includes(info.provider)"));
  const watch = js.slice(js.indexOf('async function openStandalone('), js.indexOf('async function openLesson('));
  assert.ok(watch.includes("const hasScript = parsed.provider !== 'fsonline'"));
  assert.ok(watch.includes("parsed.platform !== 'bilibili-tv'"));
  assert.match(watch, /else if \(parsed\.provider === 'fsonline'\)/);
  assert.ok(watch.includes("iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-presentation')"));
  assert.ok(watch.includes('iframe.src = parsed.url'));
  assert.doesNotMatch(watch, /externalOpen|ldd-film-external-open|target = '_blank'/);
  assert.ok(watch.includes('script đồng bộ sẽ được bổ sung khi có phụ đề và player tương thích'));
});

test('captions scroll within their own area without sending the video off screen', () => {
  assert.match(css, /\.ldd-film-caption-panel\s*\{[^}]*display:flex;flex-direction:column;[^}]*height:var\(--ldd-film-video-height,360px\);[^}]*overflow:hidden;/s);
  assert.match(css, /\.ldd-film-caption-list\s*\{[^}]*flex:1 1 auto;min-height:0;[^}]*overflow-y:auto;overflow-x:hidden;[^}]*overscroll-behavior-y:contain;/s);
  assert.match(css, /@media\(max-width:739px\)\s*\{[\s\S]*?height:clamp\(210px,40dvh,350px\);/);
  assert.match(js, /transcriptList\.tabIndex = 0;/);
  assert.doesNotMatch(js, /manualHoldUntil|transcriptList\.addEventListener\('(wheel|touchstart)', hold/);
  assert.match(js, /if \(idx !== active\) \{[\s\S]*?transcriptList\.scrollTop \+= rect\.top - view\.top - 10/);
  assert.match(js, /observer\?\.disconnect\(\)/);
  assert.match(js, /transcriptList\.scrollTop \+= rect\.top - view\.top - 10/);
  const standalone = js.slice(js.indexOf('async function openStandalone('), js.indexOf('async function openLesson('));
  assert.doesNotMatch(standalone, /current\.scrollIntoView\(/);
  assert.doesNotMatch(standalone, /transcriptList\.scrollIntoView\(/);
});

test('caption lesson renders cloze inputs with teacher-controlled Vietnamese visibility', () => {
  const func = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(func, /const parts = String\(cue\.text \|\| ''\)\.split\(\/\\\{\(\[\^\{\}\]\+\)\\\}\/g\)/);
  assert.match(func, /const input = \$el\('input', 'ldd-film-answer ldd-film-caption-input'\)/);
  assert.match(func, /const translation = \$el\('p', 'ldd-film-caption-translation'\);/);
  assert.match(func, /item\.append\(heading, sentence, translation, actionRow, feedback\);/);
  assert.match(func, /translation\.hidden = !viText \|\| !showVietnameseTranslation;/);
  assert.doesNotMatch(func, /toggleTranslation/);
  assert.doesNotMatch(func, /ldd-film-caption-translate-toggle/);
  assert.match(func, /button\('Kiểm tra', 'ldd-film-check ldd-film-caption-check'\)/);
  assert.match(func, /button\('Gợi ý', 'ldd-film-hint ldd-film-caption-hint'\)/);
  assert.match(func, /client\.rpc\('movie_cloze_answer'/);
  assert.match(func, /client\.from\('movie_cloze_progress'\)/);
  assert.match(func, /p_segment_index: sourceIndexAt\(idx\)/);
  assert.ok(func.includes('const scrollCueIntoView = (idx, force = false) =>'));
  assert.ok(func.includes('rowBottom > currentTop + viewportHeight - margin'));
  assert.ok(func.includes("list.scrollTo({ top: targetTop, behavior: reduceMotion || inFullscreen ? 'auto' : 'smooth' })"));
  assert.doesNotMatch(func, /scrollIntoView\(/);
});

test('caption-practice controls remain usable on tablets and phones inside bounded scroll', () => {
  assert.match(css, /\.ldd-film-caption-practice-list\s*\{[^}]*gap:9px;/s);
  assert.match(css, /\.ldd-film-caption-exercise\s*\{[^}]*border-radius:12px;/s);
  assert.match(css, /\.ldd-film-caption-translation\s*\{[^}]*display:block;/s);
  assert.match(css, /\.ldd-film-caption-translation\[hidden\][\s\S]*?\{display:none!important\}/);
  assert.match(css, /\.ldd-film-caption-input\s*\{[^}]*min-height:40px;/s);
  assert.match(css, /@media\(max-width:739px\)\{[\s\S]*?\.ldd-film-caption-input\s*\{width:clamp\(124px,48vw,190px\);max-width:70vw;min-height:44px\}/);
  assert.match(js, /void openStandalone\(playerLesson, playerWrap, isTeacher\)/);
  assert.doesNotMatch(js.slice(js.indexOf('const select = lesson => {'), js.indexOf('catalog.forEach(item => {')), /openLesson\(/);
});

test('film starts at zero, stops after each cue and gates later cloze questions', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(exercise, /let gateIndex = gradedIndices\.find\(idx => !isComplete\(idx\)\) \?\? -1;/);
  assert.match(exercise, /if \(items\.length\) \{\s*showCue\(0\);\s*playbackIndex = 0;\s*replayStartTime = 0;/);
  assert.match(exercise, /const hasUnansweredCloze = blanksIn\(cues\[index\]\?\.text\)\.length > 0 && !isComplete\(index\);/);
  assert.match(exercise, /heardGate = index === gateIndex && hasUnansweredCloze;\s*waitingForAnswer = requireAnswersToContinue && index === gateIndex && hasUnansweredCloze;/);
  assert.match(exercise, /heardCueIndices\.add\(index\);/);
  assert.match(exercise, /waitingForNext = true;/);
  assert.match(exercise, /if \(waitingForNext \|\| waitingForAnswer\) \{[\s\S]*?if \(adapter\.isPlaying\?\.\(\)\) \{\s*try \{ adapter\.pause\(\); \} catch \(_\) \{\} \}/);
  assert.match(exercise, /try \{ adapter\.seek\(0\); adapter\.play\(\); \}/);
  assert.match(exercise, /adapter\.seek\(replayStartTime\);[\s\S]*?startAdapterPlayback\(commandId\)/);
  assert.match(exercise, /check\.disabled = hint\.disabled = !enabled \|\| !hasHeardCue;/);
  assert.match(exercise, /if \(!hasHeardCue\) \{[\s\S]*?Hãy nghe hết câu này trước khi kiểm tra hoặc dùng Gợi ý/);
  assert.match(exercise, /if \(data\?\.status === 'wrong'\) \{/);
  assert.match(exercise, /if \(isComplete\(idx\) && idx === gateIndex\) \{/);
  assert.doesNotMatch(exercise, /list\.scrollIntoView/);
});

test('guided listening visually locks future captions and leaves replay available', () => {
  assert.match(css, /\.ldd-film-caption-exercise\.is-next \{/);
  assert.match(css, /\.ldd-film-caption-exercise\.is-locked \{/);
  assert.match(css, /\.ldd-film-caption-seek\[disabled\] \{/);
  assert.match(js, /isPlaying: \(\) => !!player && player\.getPlayerState\(\) === window\.YT\.PlayerState\.PLAYING/);
});

test('a completed answer leaves playback stopped until the learner selects the next cue', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(exercise, /gateIndex = gradedIndices\.find\(i => !isComplete\(i\)\) \?\? -1;/);
  assert.match(exercise, /waitingForNext = true;/);
  assert.match(exercise, /state\.textContent = gateIndex >= 0[\s\S]*?Bấm Câu sau/);
  const completion = exercise.slice(exercise.indexOf('if (isComplete(idx) && idx === gateIndex) {'),
    exercise.indexOf('} catch (err)', exercise.indexOf('if (isComplete(idx) && idx === gateIndex) {')));
  assert.doesNotMatch(completion, /playCue\(gateIndex\)|adapter\.seek\(items\[gateIndex\]\.start\)/);
  assert.ok(exercise.includes('showCue = idx => {') && exercise.includes('activateCue(idx, true);'));
  assert.match(exercise, /const spokenIndex = items\.findIndex\(row => t >= row\.start && t <= row\.end\)/);
  assert.match(exercise, /stoppedCueIndex >= 0 \? stoppedCueIndex : spokenIndex/);
  assert.match(exercise, /activateCue\(current\);/);
  assert.doesNotMatch(exercise, /manualScrollUntil/);
  assert.match(exercise, /items\[activeIndex\]\.item\.classList\.add\('is-current'\)/);
  assert.match(exercise, /seek\.addEventListener\('click', \(\) => playCue\(idx\)\)/);
  assert.match(exercise, /playCue = async idx => \{[\s\S]*?replayStartTime = replayStartOf\(idx\);[\s\S]*?adapter\.seek\(replayStartTime\);[\s\S]*?startAdapterPlayback\(commandId\)/);
  // Only the inner transcript scrolls, never the window or video.
  const show = exercise.slice(exercise.indexOf('showCue = idx => {'), exercise.indexOf('playCue = async idx => {'));
  assert.doesNotMatch(show, /scrollIntoView\(|window\.scrollTo\(|document\.scrollTop/);
});

test('the current spoken dialogue stays highlighted and visible throughout playback', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  const watch = js.slice(js.indexOf('async function openStandalone('), js.indexOf('async function openLesson('));
  assert.ok(exercise.includes('const activateCue = (idx, forceScroll = false) =>'));
  assert.match(exercise, /const spokenIndex = items\.findIndex\(row => t >= row\.start && t <= row\.end\)/);
  assert.match(exercise, /activateCue\(current\);/);
  assert.doesNotMatch(exercise, /manualScrollUntil/);
  assert.ok(exercise.includes('const scrollCueIntoView = (idx, force = false) =>'));
  assert.ok(exercise.includes('if (changed || forceScroll)'));
  assert.doesNotMatch(watch, /manualHoldUntil/);
  assert.match(css, /\.ldd-film-caption-jump\.is-current\s*\{[^}]*box-shadow:inset 3px 0/s);
  assert.match(css, /\.ldd-film-caption-exercise\.is-current\s*\{[^}]*border-left:4px solid #0c8a78/s);
});

test('film lesson omits redundant headings, explanation text and running status', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  const watch = js.slice(js.indexOf('async function openStandalone('), js.indexOf('async function openLesson('));
  assert.doesNotMatch(exercise, /ldd-film-caption-title|ldd-film-caption-source/);
  assert.match(watch, /stage\.append\(screen, captionPanel\)/);
  assert.doesNotMatch(watch, /stage\.append\(screen, title, description\)/);
  assert.match(watch, /const state = \$el\('p', 'ldd-film-caption-state', 'Đang chuẩn bị bài luyện nghe…'\)/);
  assert.doesNotMatch(watch, /ldd-film-caption-title|ldd-film-caption-source/);
  assert.match(css, /\.ldd-film-caption-state:not\(\.is-error\)\s*\{[^}]*clip-path:inset\(50%\)/s);
  assert.match(css, /grid-template-areas:"screen captions";/);
  assert.doesNotMatch(css, /grid-template-areas:"screen captions" "error captions";/);
  // Errors are still displayed rather than being hidden with routine player hints.
  assert.match(watch, /const showPlaybackError = message => \{/);
  assert.match(watch, /state\.classList\.add\('is-error'\)/);
  assert.match(css, /\.ldd-film-caption-state\.is-error\s*\{/);
  assert.match(exercise, /item\.append\(heading, sentence, translation, actionRow, feedback\)/);
});

test('read-only film transcripts hide Vietnamese gloss placeholders when no translation is supplied', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.ok(exercise.includes("const viText = String(cue.translation_vi || '').trim();"));
  assert.ok(exercise.includes("translation.hidden = !viText || !showVietnameseTranslation;"));
  assert.ok(exercise.includes('item.append(heading, sentence, translation, actionRow, feedback)'));
});

test('film transcript height follows the visible video without an unused band', () => {
  assert.match(css, /height:var\(--ldd-film-video-height,360px\)/);
  assert.match(js, /captionPanel\.style\.setProperty\('--ldd-film-video-height'/);
  assert.doesNotMatch(css, /height:clamp\(250px,var\(--ldd-film-video-height,400px\),530px\)/);
});

test('signed-in teacher can open the existing script editor from the current video', () => {
  assert.match(js, /if \(isTeacher\) \{[\s\S]*?editorController = setupEditor\(/);
  assert.match(js, /editScriptButton = button\('✎ Sửa script'/);
  assert.match(js, /editScriptButton\.hidden = !isSavedLesson/);
  assert.match(js, /editorController\?\.openFor\(lesson\.id\)/);
  assert.match(js, /existing\.dispatchEvent\(new Event\('change'\)\)/);
  assert.match(js, /client\.from\('movie_lessons'\)[\s\S]*?\.select\('segments,draft_segments(?:,[^']*)?'\)/);
  assert.match(js, /String\(auth\?\.user\?\.email \|\| ''\)\.toLowerCase\(\) !== TEACHER/);
  assert.match(css, /\.ldd-film-edit-current\[hidden\]\s*\{display:none!important\}/);
});

test('teacher editor prioritizes an unpublished merged draft and saves drafts separately', () => {
  assert.match(js, /const cues = savedCues\.length \? savedCues : publishedCues;/);
  assert.match(js, /pendingAudioReview = savedCues\.length > 0;/);
  assert.match(js, /saveDraft = button\('Lưu bản nháp'/);
  assert.match(js, /\.update\(\{ draft_segments: nextDraft \}\)/);
  assert.match(js, /saveDraft, save, notice/);
  assert.match(js, /String\(auth\?\.user\?\.email \|\| ''\)\.toLowerCase\(\) !== TEACHER/);
  assert.match(js, /Bài và điểm học viên hiện tại không thay đổi/);
});

test('caption rows provide a previous-cue button immediately to the left of replay', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(exercise, /const previous = button\('← Câu trước', 'ldd-film-caption-previous'\);/);
  assert.match(exercise, /previous\.addEventListener\('click', \(\) => \{\s*if \(idx > 0\) playCue\(idx - 1\);\s*\}\);/);
  assert.match(exercise, /playControls\.append\(previous, seek, next\);/);
  assert.match(exercise, /heading\.append\(number, playControls\);/);
  assert.match(exercise, /items\.push\(\{ start: Number\(cue\.start\), end: Number\(cue\.end\), item, seek, previous, next, fields \}\);/);
  assert.match(exercise, /row\.next\.disabled = locked \|\| idx !== stoppedCueIndex/);
  assert.match(exercise, /row\.previous\.disabled = locked \|\| idx === 0;/);
  assert.match(exercise, /playCue = async idx => \{/);
  assert.match(exercise, /if \(!teacherPreview && requireAnswersToContinue && gateIndex >= 0 && idx > gateIndex\) return;/);
  assert.match(css, /\.ldd-film-caption-play-controls\s*\{[^}]*display:flex;[^}]*gap:6px;/s);
  assert.match(css, /\.ldd-film-caption-previous\s*\{[^}]*white-space:nowrap;/s);
});

test('teacher can replay any subtitle while students remain gated in order', () => {
  const mount = js.slice(js.indexOf('async function mount('), js.indexOf('async function renderCaptionExercise('));
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  const standalone = js.slice(js.indexOf('async function openStandalone('), js.indexOf('async function openLesson('));
  assert.match(mount, /const isTeacher = String\(user\?\.email \|\| ''\)\.toLowerCase\(\) === TEACHER/);
  assert.match(mount, /void openStandalone\(playerLesson, playerWrap, isTeacher\)/);
  assert.match(standalone, /async function openStandalone\(lesson, wrap, teacherPreview = false\)/);
  assert.match(standalone, /renderCaptionExercise\(lesson, captionPanel, adapter, seq, teacherPreview\)/);
  assert.match(exercise, /if \(!teacherPreview\) \{[\s\S]*?client\.from\('movie_cloze_progress'\)/);
  assert.match(exercise, /const locked = !teacherPreview && requireAnswersToContinue && gateIndex >= 0 && idx > gateIndex;/);
  assert.match(exercise, /row\.seek\.disabled = locked \|\| seekingForPlayback;/);
  assert.match(exercise, /if \(!teacherPreview && requireAnswersToContinue && gateIndex >= 0 && idx > gateIndex\) return;/);
  assert.match(exercise, /const enabled = !requireAnswersToContinue \|\| idx === gateIndex;/);
  assert.match(exercise, /if \(busy \|\| answers\.has\(field\.key\) \|\| \(requireAnswersToContinue && idx !== gateIndex\)\) return;/);
  assert.match(exercise, /const hasUnansweredCloze = blanksIn\(cues\[index\]\?\.text\)\.length > 0 && !isComplete\(index\);/);
  assert.match(exercise, /adapter\.pause\(\);[\s\S]*?adapter\.seek\(replayStartTime\);[\s\S]*?startAdapterPlayback\(commandId\)/);
});

test('learner transcripts sort by timestamp while preserving original indices for saved answers and grading', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(exercise, /const displayEntries = raw\.map\(\(cue, sourceIndex\) => \(\{ cue, sourceIndex \}\)\);/);
  assert.match(exercise, /displayEntries\.sort\(\(a, b\) =>\s*Number\(a\.cue\?\.start\) - Number\(b\.cue\?\.start\) \|\| a\.sourceIndex - b\.sourceIndex\);/);
  assert.match(exercise, /const cues = displayEntries\.map\(entry => entry\.cue\);/);
  assert.match(exercise, /const sourceIndexAt = idx => displayEntries\[idx\]\?\.sourceIndex \?\? idx;/);
  assert.match(exercise, /answers\.has\(keyOf\(sourceIndex, j\)\)/);
  assert.match(exercise, /keyOf\(sourceIndexAt\(idx\), j\)/);
  assert.match(exercise, /p_segment_index: sourceIndexAt\(idx\)/);
  assert.match(exercise, /p_segment_index: sourceIndex/);
  assert.match(exercise, /raw\[sourceIndex\] = updatedCue;/);
});

test('mixed cue scripts skip unanswerable lines without blocking graded progress', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(exercise, /const gradedIndices = cues\.map\(\(cue, idx\) => blanksIn\(cue\?\.text\)\.length \? idx : -1\)/);
  assert.match(exercise, /let gateIndex = gradedIndices\.find\(idx => !isComplete\(idx\)\) \?\? -1;/);
  assert.match(exercise, /gradedIndices\.flatMap\(idx =>/);
  assert.doesNotMatch(exercise, /throw Error\('Không tìm thấy câu hỏi điền từ\.'\)/);
});

test('one visual template spans supported players, with FSOnline remaining view-only', () => {
  const watch = js.slice(js.indexOf('async function openStandalone('), js.indexOf('async function openLesson('));
  assert.match(watch, /const hasScript = parsed\.provider !== 'fsonline' &&\s*!\(parsed\.provider === 'bilibili' && parsed\.platform !== 'bilibili-tv'\) &&\s*Array\.isArray\(lesson\.segments\) && lesson\.segments\.length > 0;/);
  assert.ok(watch.includes("if (hasScript || parsed.provider === 'youtube' || parsed.platform === 'bilibili-tv')"));
  assert.match(watch, /await makePlayer\(screen, lesson, showPlaybackError\)/);
  assert.match(watch, /parsed\.provider === 'mp4'/);
  assert.match(watch, /else if \(parsed\.provider === 'fsonline'\)/);
  assert.match(watch, /https:\/\/www\.facebook\.com\/plugins\/video\.php/);
  assert.match(watch, /fallbackVideo\(\);\s*emptyNote\(\);/);
  assert.match(watch, /const observer = typeof ResizeObserver === 'function'/);
  assert.match(watch, /captionPanel\.style\.setProperty\('--ldd-film-video-height'/);
});

test('film recommendations follow the video without a phantom grid track or fixed-height wrapper', () => {
  const tightened = css.slice(css.indexOf('/* Cinema layout correction'));
  assert.match(tightened, /\.ldd-film-watch-layout\.ldd-film-focus-mode\s*\{[^}]*display:flex;[^}]*flex-direction:column;[^}]*gap:0;[^}]*height:auto;[^}]*min-height:0;/s);
  assert.match(tightened, /\.ldd-film-watch-primary\s*\{[^}]*height:auto;[^}]*min-height:0;[^}]*flex:0 0 auto;/s);
  assert.match(tightened, /\.ldd-film-watch-primary \.ldd-film-lesson\s*\{[^}]*height:auto;[^}]*min-height:0;[^}]*margin:0;/s);
  assert.match(tightened, /\.ldd-film-recommendations\s*\{[^}]*flex:0 0 auto;[^}]*margin:14px 0 0;/s);
  assert.match(tightened, /grid-template-areas:"screen captions";/);
  assert.match(tightened, /grid-template-rows:max-content;/);
  assert.match(tightened, /grid-auto-rows:0;/);
  assert.doesNotMatch(tightened, /"error captions"/);
});

test('YouTube hides native navigation and attempts autoplay, with a one-tap fallback', () => {
  const player = js.slice(js.indexOf('async function makePlayer('), js.indexOf('async function mount('));
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  const watch = js.slice(js.indexOf('async function openStandalone('), js.indexOf('async function openLesson('));
  assert.match(player, /playerVars:\s*\{[^}]*playsinline:1, autoplay:1, controls:0, fs:0, disablekb:1,[^}]*iv_load_policy:3, rel:0, cc_load_policy:0/s);
  assert.match(js, /youtube-nocookie\.com\/embed\/[^\n]+\?rel=0&cc_load_policy=0&controls=0&fs=0&disablekb=1&iv_load_policy=3&playsinline=1/);
  assert.match(player, /button\('', 'ldd-film-youtube-poster'\)/);
  assert.match(player, /poster\.append\(thumbnail, playIcon\);\s*container\.append\(poster\);/);
  assert.match(player, /onAutoplayBlocked: \(\) => showPlayFallback\(\)/);
  assert.match(player, /blockedPlayButton = button\('▶ Nhấn để phát video', 'ldd-film-autoplay-fallback'\)/);
  assert.match(player, /if \(wantsPlay\) \{\s*player\.playVideo\(\);/);
  assert.match(player, /play:\s*\(\) => \{\s*wantsPlay = true;\s*if \(player\) \{ loading\.show\('Đang tải video…', 'Đang tiếp tục phát'\); player\.playVideo\(\); \}\s*else start\(\);\s*\},/);
  assert.match(exercise, /if \(playbackIndex >= 0\) \{[\s\S]*?const finished = !outside && reachedReplayEnd\(index, t\);/);
  assert.match(exercise, /else if \(waitingForNext \|\| waitingForAnswer\) \{/);
  assert.ok(watch.includes("if (hasScript) {"));
  assert.ok(watch.includes("await renderCaptionExercise(lesson, captionPanel, adapter, seq, teacherPreview)"));
  assert.ok(watch.includes("} else if (parsed.platform === 'bilibili-tv') {"));
  assert.ok(watch.includes("Video Bilibili TV đang phát trực tiếp trong LDD"));
  assert.ok(watch.includes("// A video without a graded script also starts on selection."));
  assert.match(css, /\.ldd-film-autoplay-fallback\s*\{/);
  assert.doesNotMatch(css, /\.ldd-film-screen\s*>\s*iframe[^\{]*\{[^}]*transform:\s*scale\(/s);
});

test('MP4 autoplay blocking shows a tap-to-play control inside the video and resumes the playback clock', () => {
  const player = js.slice(js.indexOf('async function makePlayer('), js.indexOf('async function mount('));
  assert.match(player, /const showBlockedPlayButton = \(\) => \{/);
  assert.match(player, /blockedPlayButton = button\('▶ Nhấn để phát video', 'ldd-film-autoplay-fallback'\)/);
  assert.match(player, /if \(error\?\.name === 'NotAllowedError'\) \{/);
  assert.match(player, /Promise\.resolve\(video\.play\(\)\)\.catch\(handlePlayFailure\)/);
  assert.match(player, /video\.addEventListener\('playing', \(\) => \{\s*loading\.hide\(\);\s*clearBlockedPlayButton\(\);/);
  assert.match(css, /\.ldd-film-screen \.ldd-film-autoplay-fallback\s*\{/);
});

test('transcript render failures preserve a working player and still show all saved dialogue lines', () => {
  const watch = js.slice(js.indexOf('async function openStandalone('), js.indexOf('async function openLesson('));
  assert.match(watch, /const renderTranscriptFallback = error => \{/);
  assert.match(watch, /entries\.forEach\(\(\{cue\}, displayIndex\) => \{/);
  assert.ok(watch.includes("replace(/\\{[^{}]+\\}/g, '_____')"));
  assert.match(watch, /let playerReady = false;/);
  assert.match(watch, /usePlayer\(adapter\);\s*playerReady = true;/);
  assert.match(watch, /if \(!playerReady\) fallbackVideo\(\);[\s\S]*?if \(hasScript\) \{\s*renderTranscriptFallback\(error\);/);
  assert.doesNotMatch(watch.slice(watch.indexOf('} catch (error) {'), watch.indexOf('if (seq === generation) {')),
    /fallbackVideo\(\);\s*showPlaybackError\(hasScript/);
});

test('video loading overlay stays visible until the provider is ready', () => {
  assert.match(js, /function createPlayerLoading\(container, heading, detail\)/);
  const player = js.slice(js.indexOf('async function makePlayer('), js.indexOf('async function mount('));
  assert.match(player, /loading\.show\('Đang tải video/);
  assert.match(player, /loading\.hide\(\)/);
  assert.match(player, /video\.addEventListener\('canplay', loading\.hide\)/);
  assert.match(player, /video\.addEventListener\('waiting'/);
  assert.match(player, /window\.YT\.PlayerState\.PLAYING/);
  assert.match(css, /\.ldd-film-loading\{[^}]*position:absolute;inset:0;[^}]*z-index:40;/s);
  assert.match(css, /ldd-film-loading-spin/);
});

test('teacher can rename a film directly beside the title without editing subtitles', () => {
  const editor = js.slice(js.indexOf('function setupEditor('));
  assert.match(editor, /titleRow\.append\(title, renameSave\)/);
  assert.match(editor, /titleLabel, titleRow, titleNotice, scriptDetails/);
  assert.match(editor, /scriptDetails\.open = !selected;/);
  assert.match(editor, /renameSave\.type = 'button'/);
  assert.match(editor, /event\.key === 'Enter'[\s\S]*?renameSave\.click\(\)/);
  assert.match(editor, /\.update\(\{ title: nextTitle \}\)/);
  assert.match(editor, /panel\.querySelectorAll\('\[data-film-id=/);
  assert.doesNotMatch(
    editor.slice(editor.indexOf("renameSave.addEventListener('click'"),
      editor.indexOf("form.addEventListener('submit'")),
    /await refresh\(\);|update\(\{[^}]*segments:/
  );
  assert.match(css, /\.ldd-film-editor-form \.ldd-film-title-row/);
  assert.match(css, /\.ldd-film-title-status/);
  const bootstrap = fs.readFileSync(path.resolve(__dirname, '../ldd-ui-upgrade.js'), 'utf8');
  const page = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
  assert.match(bootstrap, /ldd-film-cloze\.js\?v=20261210-fotb-word-score1/);
  assert.match(bootstrap, /ldd-film-cloze\.css\?v=20261210-gemini-ep5-auto1/);
  assert.match(page, /ldd-ui-upgrade\.js\?v=20261210-fotb-word-score1/);
});


test('season playlists keep their ordered clips together without breaking standalone films', () => {
  const mount = js.slice(js.indexOf('async function mount('), js.indexOf('async function renderCaptionExercise('));
  assert.match(mount, /const playlistGroups = new Map\(\)/);
  assert.match(mount, /const playlistNameOf = item =>[\s\S]*?seriesMetaForTitle\(item\.title\)/);
  assert.match(mount, /playlistPositionOf\(a\) - playlistPositionOf\(b\)/);
  assert.match(mount, /\$el\('details', 'ldd-film-playlist'\)/);
  assert.match(mount, /members\.forEach\(item => drawCard\(item, contents\)\)/);
  assert.match(mount, /standaloneFilms\.forEach\(item => drawCard\(item, grid\)\)/);
  assert.match(mount, /const nextButton = button\('▶ Video tiếp theo/);
  assert.match(css, /\.ldd-film-playlist\s*\{[^}]*grid-column:1\/-1;/s);
  assert.match(css, /\.ldd-film-next\s*\{[^}]*min-height:44px;/s);
});

test('replaying completed film cues continues through answered blanks to the next unfinished cue', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(exercise, /let gateIndex = gradedIndices\.find\(idx => !isComplete\(idx\)\) \?\? -1;/);
  assert.match(exercise, /playCue = async idx => \{[\s\S]*?replayStartTime = replayStartOf\(idx\);[\s\S]*?adapter\.seek\(replayStartTime\);[\s\S]*?startAdapterPlayback\(commandId\)/);
  assert.match(exercise, /replayStartTime = replayStartOf\(idx\);/);
  assert.match(exercise, /const reachedReplayEnd = \(idx, time\) => \{/);
  assert.match(exercise, /else if \(waitingForNext \|\| waitingForAnswer\) \{/);
});

test('YouTube Câu sau resumes from the previous stop through the next cue while replay and previous still seek', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(exercise, /next\.addEventListener\('click', \(\) => \{\s*if \(stoppedCueIndex === idx && waitingForNext\) playNextCue\(idx \+ 1\);/);
  assert.match(exercise, /playNextCue = async idx => \{[\s\S]*?providerOf\(lesson\.video_url\)\?\.provider === 'youtube'[\s\S]*?replayStartTime = Math\.max\(0, currentTime\);[\s\S]*?startAdapterPlayback\(commandId\)/);
  assert.match(exercise, /playCue = async idx => \{[\s\S]*?replayStartTime = replayStartOf\(idx\);[\s\S]*?adapter\.seek\(replayStartTime\);[\s\S]*?startAdapterPlayback\(commandId\)/);
  assert.match(exercise, /seek\.addEventListener\('click', \(\) => playCue\(idx\)\);/);
  assert.match(exercise, /previous\.addEventListener\('click', \(\) => \{\s*if \(idx > 0\) playCue\(idx - 1\);/);
});

test('hint reveal requires explicit learner confirmation before playback resumes', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(exercise, /const hint = button\('Gợi ý', 'ldd-film-hint ldd-film-caption-hint'\);/);
  assert.match(exercise, /p_hint: askHint/);
  assert.match(exercise, /const hasHeardCue = requireAnswersToContinue \? heardGate : heardCueIndices\.has\(idx\);/);
  assert.match(exercise, /if \(!hasHeardCue\) \{[\s\S]*?Hãy nghe hết câu này trước khi kiểm tra hoặc dùng Gợi ý/);
  assert.match(exercise, /waitingForNext = true;[\s\S]*?Bấm Câu sau để tiếp tục/);
  assert.match(exercise, /const next = button\('Câu sau →', 'ldd-film-caption-next'\);/);
  assert.match(exercise, /next\.addEventListener\('click', \(\) => \{\s*if \(stoppedCueIndex === idx && waitingForNext\) playNextCue\(idx \+ 1\);/);
  assert.match(exercise, /if \(adapter\.isPlaying\?\.\(\)\) \{\s*try \{ adapter\.pause\(\); \} catch \(_\) \{\}/);
  assert.match(exercise, /const enabled = !requireAnswersToContinue \|\| idx === gateIndex;/);
  assert.match(css, /\.ldd-film-caption-next\[disabled\]/);
});

test('film replay uses exact caption timestamps without changing playback speed', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(exercise, /const replayStartOf = idx => Math\.max\(0, Number\(items\[idx\]\.start\)\);/);
  assert.match(exercise, /const replayEndOf = idx => \{[\s\S]*?Math\.min\(cueEnd, duration\)/);
  assert.match(exercise, /replayStartTime = replayStartOf\(idx\);/);
  assert.match(exercise, /adapter\.seek\(replayStartTime\);/);
  assert.match(exercise, /const paddedEnd = replayEndOf\(index\);/);
  assert.match(exercise, /const outside = t < replayStartTime - 0\.45 \|\| t > paddedEnd \+ 0\.25;/);
  assert.match(exercise, /if \(outside && Date\.now\(\) >= seekPendingUntil\) \{[\s\S]*?adapter\.pause\(\);\s*adapter\.seek\(replayStartTime\);/);
  assert.match(exercise, /const hasUnansweredCloze = blanksIn\(cues\[index\]\?\.text\)\.length > 0 && !isComplete\(index\);/);
  assert.doesNotMatch(exercise, /playbackRate|setPlaybackRate|paddingForGap|CUE_PADDING_SECONDS/);
});

test('Gemini EP5 audio alignment is teacher-only and remains a review draft', () => {
  assert.match(js, /if \(isTeacher\) \{[\s\S]*?alignTimestampsButton = button\(/);
  assert.match(js, /movie-audio-align-r2-probe/);
  assert.match(js, /if \(isTeacher && isSavedLesson && Number\(lesson\.id\) === 62\) \{[\s\S]*?runGeminiAudit\?\.\(\)/);
  assert.match(js, /if \(String\(activeLesson\?\.id\) !== '62'\)/);
  assert.match(js, /String\(auth\?\.session\?\.user\?\.email \|\| ''\)\.toLowerCase\(\) !== TEACHER/);
  assert.match(js, /body: JSON\.stringify\(\{ lessonId: 62 \}\)/);
  assert.match(js, /draft_segments/);
  assert.match(js, /Timestamp xuất bản chưa thay đổi/);
});

test('teachers can save per-video card skipping and translation visibility settings', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(exercise, /const requireAnswersToContinue = lesson\.require_answers_to_continue !== false;/);
  assert.match(exercise, /const showVietnameseTranslation = lesson\.show_translation !== false;/);
  assert.match(exercise, /translation\.hidden = !viText \|\| !showVietnameseTranslation;/);
  assert.match(exercise, /fullscreenVietnamese\.hidden = !vietnamese \|\| !showVietnameseTranslation;/);
  assert.match(exercise, /const hasUnansweredCloze = blanksIn\(cues\[index\]\?\.text\)\.length > 0 && !isComplete\(index\);/);
  assert.match(exercise, /const heardCueIndices = new Set\(\);/);
  assert.match(exercise, /const hasHeardCue = requireAnswersToContinue \? heardGate : heardCueIndices\.has\(idx\);/);
  assert.match(exercise, /heardCueIndices\.add\(index\);/);
  assert.match(js, /require_answers_to_continue: !allowSkipCards\.checked/);
  assert.match(js, /show_translation: showVietnamese\.checked/);
  assert.match(js, /\.select\('segments,draft_segments,require_answers_to_continue,show_translation'\)/);
  assert.match(js, /saveStudySettings\.addEventListener\('click'/);
  assert.match(css, /\.ldd-film-caption-translation\[hidden\][\s\S]*?\{display:none!important\}/);
  assert.match(css, /\.ldd-film-study-settings\s*\{/);
});
