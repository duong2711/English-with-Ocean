'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const assertAssetRevision = require('./assert-asset-revision.cjs');

const css = fs.readFileSync(path.resolve(__dirname, '../ldd-film-cloze.css'), 'utf8');
const js = fs.readFileSync(path.resolve(__dirname, '../ldd-film-cloze.js'), 'utf8');
const entertainment = fs.readFileSync(path.resolve(__dirname, '../ldd-entertainment.js'), 'utf8');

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
  const selectionStart = js.indexOf('const select = (lesson, resumeOverride = null) => {');
  const selection = js.slice(selectionStart, js.indexOf('const playlistGroups = new Map();', selectionStart));
  const watch = js.slice(js.indexOf('async function openStandalone('), js.indexOf('async function openLesson('));
  assert.match(selection, /void openStandalone\(playerLesson, playerWrap, isTeacher, user\.id, resumeState\)/);
  assert.doesNotMatch(selection, /openLesson\(/);
  assert.doesNotMatch(selection, /videoId === 'HeDpbMnrlRc'/);
  assert.match(watch, /ldd-film-stage--video-only ldd-film-stage--with-transcript/);
  assert.match(watch, /stage\.append\(screen, captionPanel\)/);
  assert.ok(watch.includes("if (hasScript || parsed.provider === 'youtube' || parsed.platform === 'bilibili-tv')"));
  assert.match(watch, /await renderCaptionExercise\(lesson, captionPanel, adapter, seq, teacherPreview, resumeState\)/);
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

test('movie navigation preserves the matching playback position in session storage', () => {
  const movieBuilder = entertainment.slice(
    entertainment.indexOf('function buildMovies('),
    entertainment.indexOf('function showSeriesLibrary(')
  );
  assert.ok(movieBuilder.indexOf('window.LDDFilmCloze?.close?.();') >= 0);
  assert.ok(movieBuilder.indexOf('window.LDDFilmCloze?.close?.();') <
    movieBuilder.indexOf('body.replaceChildren();'));
  assert.match(js, /const PLAYBACK_RESUME_KEY = 'ldd:film:playback-resume:v1'/);
  assert.ok(js.includes('const PLAYBACK_RESUME_TTL_MS = 5 * 60 * 1000;'));
  assert.ok(js.includes('sessionStorage.setItem(PLAYBACK_RESUME_KEY'));
  assert.ok(js.includes("String(saved.userId || '') !== String(userId)"));
  assert.ok(js.includes('playbackResumeMatches(saved, lesson)'));
  assert.ok(js.includes('const savedPlayback = readPlaybackResume(user.id)'));
  assert.ok(js.includes('catalog.find(item => playbackResumeMatches(savedPlayback, item))'));
  assert.ok(js.includes('startPlaybackResumeTracking(lesson, adapter, userId)'));
  assert.ok(js.includes('adapter.seek(resumeAt)'));
  assert.ok(js.includes('rebuildBlankStopOrder(replayStartTime)'));
  assert.ok(js.includes('load: () => {'));
  assert.ok(js.includes("subscribe('startedPlaying'"));
  assert.ok(js.includes("subscribe('paused'"));
  assert.ok(js.includes('isPlaying: () => facebookPlaying'));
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
  assert.ok(func.includes('appendDialogueLines(sentence, cue.text'));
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
  assert.match(js, /void openStandalone\(playerLesson, playerWrap, isTeacher, user\.id, resumeState\)/);
  assert.doesNotMatch(js.slice(js.indexOf('const select = (lesson, resumeOverride = null) => {'), js.indexOf('catalog.forEach(item => {')), /openLesson\(/);
});


test('film pauses at every dialogue end without gating playback on cloze completion', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.doesNotMatch(exercise, /requireAnswersToContinue|waitingForAnswer|require_answers_to_continue/);
  assert.match(exercise, /if \(!teacherPreview && nextBlankCue &&\s*t >= nextBlankCue\.end - 0\.055\)/);
  assert.match(exercise, /stoppedCueIndex = blockedIndex;\s*waitingForNext = true;/);
  assert.match(exercise, /Nhấn Phát hoặc Space để sang hội thoại tiếp theo/);
  assert.match(exercise, /const canAdvance = waitingForNext && stoppedCueIndex === idx/);
  assert.match(exercise, /const seekThreshold = waitingForNext \? 0\.15 : 0\.9;/);
  assert.match(exercise, /if \(waitingForNext\) \{[\s\S]*?playNextCue\(stoppedCueIndex\)/);
  assert.match(exercise, /event\.code !== 'Space'/);
  assert.match(exercise, /const resetAllSessionHints = \(\) => \{/);
  assert.match(exercise, /resetSessionHintCue\(idx\)/);
  assert.match(exercise, /hintReveals\.clear\(\)/);
  assert.ok(exercise.includes('adapter.seek(resumeAt);'));
  assert.ok(exercise.includes('if (isRestoringPosition && resumePaused)'));
  assert.match(exercise, /if \(askHint\) \{[\s\S]*?adapter\.pause\(\)[\s\S]*?waitingForNext = true;/);
  assert.doesNotMatch(exercise, /Hãy nghe hết câu này trước khi kiểm tra hoặc dùng Gợi ý/);
  assert.doesNotMatch(exercise, /list\.scrollIntoView/);
});


test('all caption controls remain available while playback pauses at each dialogue', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(css, /\.ldd-film-caption-exercise\.is-next \{/);
  assert.match(css, /\.ldd-film-caption-seek\[disabled\] \{/);
  assert.match(exercise, /row\.item\.classList\.remove\('is-locked'\)/);
  assert.match(exercise, /row\.seek\.disabled = seekingForPlayback;/);
  assert.doesNotMatch(exercise, /row\.item\.classList\.toggle\('is-locked', locked\)/);
  assert.match(js, /isPlaying: \(\) => !!player && player\.getPlayerState\(\) === window\.YT\.PlayerState\.PLAYING/);
});

test('correct answers remain revealed while every clozed cue keeps its own stop', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(exercise, /const answers = new Map\(\(saved \|\| \[\]\)\.filter\(item => item\.status === 'correct'\)/);
  assert.ok(exercise.includes('answer_word: correctWord'));
  assert.match(exercise, /updateFullscreenCaption\(idx\)/);
  assert.ok(exercise.includes('const spokenIndex = items.findIndex(item => t >= item.start && t <= item.end);'));
  assert.match(exercise, /activateCue\(activePlaybackCue\)/);
  assert.match(exercise, /playCue = async idx => \{[\s\S]*?replayStartTime = replayStartOf\(idx\);[\s\S]*?adapter\.seek\(replayStartTime\);[\s\S]*?startAdapterPlayback\(commandId\)/);
  const show = exercise.slice(exercise.indexOf('showCue = idx => {'), exercise.indexOf('playCue = async idx => {'));
  assert.doesNotMatch(show, /scrollIntoView\(|window\.scrollTo\(|document\.scrollTop/);
});
test('the current spoken dialogue stays highlighted and visible throughout playback', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  const watch = js.slice(js.indexOf('async function openStandalone('), js.indexOf('async function openLesson('));
  assert.ok(exercise.includes('const activateCue = (idx, forceScroll = false) =>'));
  assert.ok(exercise.includes('const spokenIndex = items.findIndex(item => t >= item.start && t <= item.end);'));
  assert.match(exercise, /activateCue\(activePlaybackCue\);/);
  assert.doesNotMatch(exercise, /manualScrollUntil/);
  assert.ok(exercise.includes('const scrollCueIntoView = (idx, force = false) =>'));
  assert.ok(exercise.includes('if (changed || forceScroll)'));
  assert.ok(exercise.includes('requestAnimationFrame(alignActiveDialogue)'));
  assert.ok(exercise.includes('scrollCueIntoView(next, forceScroll)'));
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
  assert.match(exercise, /const previousIndex = idx - 1;/);
  assert.match(exercise, /playControls\.append\(previous, seek, next\);/);
  assert.match(exercise, /heading\.append\(number, playControls\);/);
  assert.match(exercise, /items\.push\(\{ start: Number\(cue\.start\), end: Number\(cue\.end\),\s*blankCount: blanksIn\(cue\?\.text\)\.length, item, seek, previous, next, fields, feedback, syncActionRow \}\);/);
  assert.match(exercise, /row\.next\.hidden = idx !== stoppedCueIndex \|\| !waitingForNext;/);
  assert.match(exercise, /row\.next\.disabled = row\.next\.hidden \|\| seekingForPlayback;/);
  assert.match(exercise, /row\\.previous\\.disabled = idx === 0 \\|\\| seekingForPlayback;/);
  assert.match(exercise, /playCue = async idx => \{/);
  assert.doesNotMatch(exercise, /if \(!teacherPreview && requireAnswersToContinue && gateIndex >= 0 && idx > gateIndex\) return;/);
  assert.match(css, /\.ldd-film-caption-play-controls\s*\{[^}]*display:flex;[^}]*gap:6px;/s);
  assert.match(css, /\.ldd-film-caption-previous\s*\{[^}]*white-space:nowrap;/s);
});

test('teachers keep the existing transcript editor while learners can access every cloze row', () => {
  const mount = js.slice(js.indexOf('async function mount('), js.indexOf('async function renderCaptionExercise('));
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  const standalone = js.slice(js.indexOf('async function openStandalone('), js.indexOf('async function openLesson('));
  assert.match(mount, /const isTeacher = String\(user\?\.email \|\| ''\)\.toLowerCase\(\) === TEACHER/);
  assert.match(mount, /void openStandalone\(playerLesson, playerWrap, isTeacher, user\.id, resumeState\)/);
  assert.match(standalone, /async function openStandalone\(lesson, wrap, teacherPreview = false, userId = null, resumeState = null\)/);
  assert.match(standalone, /renderCaptionExercise\(lesson, captionPanel, adapter, seq, teacherPreview, resumeState\)/);
  assert.match(exercise, /if \(!teacherPreview\) \{[\s\S]*?client\.from\('movie_cloze_progress'\)/);
  assert.doesNotMatch(exercise, /requireAnswersToContinue|waitingForAnswer/);
  assert.match(exercise, /row\.seek\.disabled = seekingForPlayback;/);
  assert.match(exercise, /input\.disabled = seekingForPlayback/);
  assert.match(exercise, /playCue = async idx => \{/);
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


test('mixed cue scripts preserve blank-free dialogue without gating playback on graded progress', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(exercise, /const gradedIndices = cues\.map\(\(cue, idx\) => blanksIn\(cue\?\.text\)\.length \? idx : -1\)/);
  assert.doesNotMatch(exercise, /gateIndex|waitingForAnswer|requireAnswersToContinue/);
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


test('YouTube exposes native seeking and keyboard controls, with a one-tap autoplay fallback', () => {
  const player = js.slice(js.indexOf('async function makePlayer('), js.indexOf('async function mount('));
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  const watch = js.slice(js.indexOf('async function openStandalone('), js.indexOf('async function openLesson('));
  assert.match(player, /playerVars:\s*\{[^}]*playsinline:1, autoplay:0, controls:1, fs:0, disablekb:0,[^}]*iv_load_policy:3, rel:0, cc_load_policy:0/s);
  assert.match(js, /youtube-nocookie\.com\/embed\/[^\n]+\?rel=0&cc_load_policy=0&controls=1&fs=0&disablekb=0&iv_load_policy=3&playsinline=1/);
  assert.match(player, /button\('', 'ldd-film-youtube-poster'\)/);
  assert.match(player, /poster\.append\(thumbnail, playIcon\);\s*container\.append\(poster\);/);
  assert.match(player, /onAutoplayBlocked: \(\) => showPlayFallback\(\)/);
  assert.match(player, /blockedPlayButton = button\('▶ Nhấn để phát video', 'ldd-film-autoplay-fallback'\)/);
  assert.match(player, /if \(wantsPlay\) \{\s*player\.playVideo\(\);/);
  assert.match(player, /play:\s*\(\) => \{\s*wantsPlay = true;\s*if \(player\) \{ loading\.show\('Đang tải video…', 'Đang tiếp tục phát'\); player\.playVideo\(\); \}\s*else start\(\);\s*\},/);
  const timer = exercise.slice(exercise.indexOf('timer = setInterval'), exercise.indexOf('// Install pause gating'));
  assert.match(exercise, /if \(!teacherPreview && nextBlankCue &&\s*t >= nextBlankCue\.end - 0\.055\)/);
  assert.ok(timer.includes('const spokenIndex = items.findIndex(item => t >= item.start && t <= item.end);'));
  assert.match(timer, /if \(waitingForNext\)/);
  assert.ok(watch.includes("if (hasScript) {"));
  assert.ok(watch.includes("await renderCaptionExercise(lesson, captionPanel, adapter, seq, teacherPreview, resumeState)"));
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
  assertAssetRevision(bootstrap, 'ldd-film-cloze.js');
  assertAssetRevision(bootstrap, 'ldd-film-cloze.css');
  assert.match(page, /ldd-ui-upgrade\.js\?v=/);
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


test('replaying a film subtitle keeps exact timestamps and pauses at its cue end', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(exercise, /playCue = async idx => \{[\s\S]*?replayStartTime = replayStartOf\(idx\);[\s\S]*?adapter\.seek\(replayStartTime\);[\s\S]*?startAdapterPlayback\(commandId\)/);
  assert.match(exercise, /const replayEndOf = idx => \{/);
  const playbackTimer = exercise.slice(exercise.indexOf('timer = setInterval'), exercise.indexOf('// Install pause gating'));
  assert.match(exercise, /if \(!teacherPreview && nextBlankCue &&\s*t >= nextBlankCue\.end - 0\.055\)/);
  assert.match(exercise, /activateCue\(activePlaybackCue\)/);
  assert.match(exercise, /if \(waitingForNext\)/);
});

test('resuming after a hint continues from the exact paused video time', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(exercise, /next\.addEventListener\('click', \(\) => \{\s*if \(stoppedCueIndex === idx && waitingForNext\) playNextCue\(idx\);/);
  assert.match(exercise, /playNextCue = async idx => \{[\s\S]*?replayStartTime = Number\(adapter\.getTime\?\.\(\)\);[\s\S]*?startAdapterPlayback\(commandId\)/);
  const resume = exercise.slice(exercise.indexOf('playNextCue = async idx => {'), exercise.indexOf('// Start at the beginning and keep every dialogue row in sync with the film'));
  assert.doesNotMatch(resume, /adapter\.seek\(/);
  assert.match(exercise, /seek\.addEventListener\('click', \(\) => playCue\(idx\)\);/);
  assert.match(exercise, /const previousIndex = idx - 1;/);
  assert.match(exercise, /if \(previousIndex >= 0\) playCue\(previousIndex\);/);
});
test('using a hint pauses the film, reveals the answer in-session, and keeps the blank editable', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.ok(exercise.includes("const hinted = new Map((saved || []).filter(item => ['hint_new', 'hint_known'].includes(item.status))"));
  assert.ok(exercise.includes('const hintReveals = new Map();'));
  assert.ok(exercise.includes("return answer?.answer_word || (answer ? blanksIn(cue.text)[blankIndex - 1] : '') ||"));
  assert.ok(exercise.includes("hintReveals.get(key) || '_____';"));
  assert.ok(exercise.includes("const hint = button('Gợi ý', 'ldd-film-hint ldd-film-caption-hint');"));
  assert.equal(exercise.split("const check = button('Kiểm tra', 'ldd-film-check ldd-film-caption-check');").length - 1, 1);
  assert.equal(exercise.split("const hint = button('Gợi ý', 'ldd-film-hint ldd-film-caption-hint');").length - 1, 1);
  assert.ok(exercise.includes('fields.push(...inputs)'));
  assert.ok(exercise.includes('actionRow.append(actionTarget, check, hint)'));
  assert.ok(exercise.includes("check.addEventListener('click', () => void checkFilledFields())"));
  assert.ok(exercise.includes('const hintAllPendingFields = async () => {'));
  assert.ok(exercise.includes("hint.addEventListener('click', () => void hintAllPendingFields())"));
  const checkStart = exercise.indexOf('const checkFilledFields = async () => {');
  const hintBatchStart = exercise.indexOf('const hintAllPendingFields = async () => {');
  const actionListeners = exercise.indexOf('fields.forEach(field => {', hintBatchStart);
  assert.ok(checkStart >= 0 && hintBatchStart > checkStart && actionListeners > hintBatchStart);
  const checkBatch = exercise.slice(checkStart, hintBatchStart);
  const hintBatch = exercise.slice(hintBatchStart, actionListeners);
  assert.match(checkBatch, /const pending = fields.filter\(field =>[\s\S]*?const targets = pending.filter\(field =>/);
  assert.match(checkBatch, /const missing = pending.length - targets.length/);
  assert.match(checkBatch, /for \(const field of targets\)[\s\S]*?await submitField\(field, false\)/);
  assert.match(hintBatch, /const targets = fields.filter\(field =>[\s\S]*?for \(const field of targets\)/);
  assert.match(hintBatch, /await submitField\(field, true\)/);
  assert.match(hintBatch, /batchHintBusy = true/);
  assert.match(exercise, /p_hint: askHint/);
  assert.ok(exercise.includes("if (data && ['hint_new', 'hint_known'].includes(data.status)) {"));
  assert.ok(exercise.includes("const hintedWord = String(data.word || '').trim();"));
  assert.ok(exercise.includes('hintReveals.set(field.key, hintedWord);'));
  assert.ok(exercise.includes("input.value = '';"));
  assert.ok(exercise.includes("input.value = savedAnswer\n            ? savedCorrectWord\n            : hinted.has(key) ? '' : (drafts.get(key) || '');"));
  assert.ok(exercise.includes("input.placeholder = 'Điền từ/cụm từ';"));
  assert.ok(exercise.includes("field.input.classList.remove('done');"));
  assert.ok(exercise.includes("const resetSessionHintCue = idx => {"));
  assert.ok(exercise.includes("const resetAllSessionHints = () => {"));
  assert.ok(exercise.includes("if (hinted.has(key) && !answers.has(key)) {"));
  assert.ok(exercise.includes('Đáp án gợi ý đã hiện trong ô. Bấm “Câu sau” để xác nhận và tiếp tục video.'));
  assert.ok(exercise.includes('if (fieldBusy || !field || answers.has(field.key)'));
  assert.ok(!exercise.includes('if (busy || answers.has(field.key)) return;'));
  assert.ok(exercise.includes("Bạn đã điền đúng từ này trước đây. Từ khóa được giữ lại; không cần điền lại."));
  assert.ok(exercise.includes('check.hidden = hint.hidden = !visible;'));
  assert.ok(exercise.includes('input.disabled = seekingForPlayback || alreadyCorrect;'));
  assert.ok(exercise.includes('check.disabled = hint.disabled ='));
  assert.ok(exercise.includes('const checkFilledFields = async () =>'));
  assert.ok(!exercise.includes('hint.disabled = answered || hinted.has(key)'));
  assert.ok(!exercise.includes('askHint && hinted.has(field.key)'));
  assert.ok(exercise.includes('const actionField = () =>'));
  assert.ok(exercise.includes("answers.set(field.key, {"));
  assert.ok(exercise.includes("hintReveals.delete(field.key)"));
  const hintStart = exercise.indexOf("if (data && ['hint_new', 'hint_known'].includes(data.status)) {");
  const hintEnd = exercise.indexOf("if (!data || !(data.status === 'correct'", hintStart);
  const hintBranch = exercise.slice(hintStart, hintEnd);
  assert.ok(!hintBranch.includes('answers.set('));
  assert.ok(!hintBranch.includes('field.input.value = data.word'));
  assert.ok(exercise.includes("const next = button('Câu sau →'"));
});
test('session reload restores only correct answers; a live hint response is shown without closing the blank', () => {
  const standalone = js.slice(js.indexOf('async function openLesson('));
  assert.ok(standalone.includes("if (row.status === 'correct') answers.set(keyOf(row.segment_index, row.blank_index), row);"));
  assert.ok(standalone.includes('const sessionCorrect = new Set();'));
  assert.ok(standalone.includes('sessionCorrect.has(keyOf(idx, i))'));
  assert.ok(standalone.includes('sessionCorrect.add(itemKey);'));
  assert.ok(standalone.includes('sessionCorrect.delete(key);'));
  assert.ok(standalone.includes('actions.append(group);'));
  const hintStart = standalone.indexOf("} else if (data.status === 'hint_new' || data.status === 'hint_known') {");
  const hintEnd = standalone.indexOf("} else if (data.status === 'correct' || data.already_done) {", hintStart);
  const hintBranch = standalone.slice(hintStart, hintEnd);
  assert.ok(hintBranch.includes("feedback.textContent = 'Gợi ý: ' + hintedWord"));
  assert.ok(hintBranch.includes("input.value = '';"));
  assert.ok(!hintBranch.includes('answers.set('));
  assert.ok(!hintBranch.includes('check.hidden = hint.hidden = true'));
});

test('hint fills a blank without gating the next dialogue', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  const hintStart = exercise.indexOf("if (data && ['hint_new', 'hint_known'].includes(data.status)) {");
  const hintEnd = exercise.indexOf("if (!data || !(data.status === 'correct'", hintStart);
  const hintBranch = exercise.slice(hintStart, hintEnd);
  assert.match(hintBranch, /field\.input\.value = hintedWord;/);
  assert.match(hintBranch, /field\.input\.readOnly = true;/);
  assert.match(hintBranch, /field\.input\.classList\.add\('hint-revealed'\);/);
  assert.match(hintBranch, /hintReveals\.set\(field\.key, hintedWord\);[\s\S]*?selectedField = null;/);
  assert.match(hintBranch, /Đáp án gợi ý đã được điền vào ô/);
  assert.match(exercise, /const next = button\('Câu sau →'/);
  assert.match(exercise, /row\.next\.hidden = idx !== stoppedCueIndex \|\| !waitingForNext;/);
  assert.match(exercise, /input\.classList\.remove\('done', 'hint-revealed'\);/);
  assert.match(exercise, /input\.readOnly = false;/);
  assert.match(css, /\.ldd-film-caption-input\.hint-revealed/);
  assert.match(exercise, /playNextCue = async idx => \{[\s\S]*?const canAdvance = waitingForNext && stoppedCueIndex === idx/);
});

test('saved correct cloze answers retain their keyword while hint-only answers reset blank', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(exercise, /const savedAnswer = answers\.get\(key\);/);
  assert.match(exercise, /savedAnswer\?\.answer_word \|\| blanksIn\(cue\?\.text\)\[blankIndex\]/);
  assert.match(exercise, /input\.value = savedAnswer\s*\? savedCorrectWord\s*:\s*hinted\.has\(key\) \? ''/);
  assert.match(exercise, /input\.classList\.toggle\('done', !!savedAnswer\)/);
  assert.match(exercise, /input\.disabled = !!savedAnswer;/);
  assert.match(exercise, /check\.hidden = hint\.hidden = !visible;/);
  assert.match(exercise, /field\.input\.value = correctWord;\s*field\.input\.disabled = true;\s*field\.input\.classList\.add\('done'\);/);
  assert.match(exercise, /const alreadyCorrect = answers\.has\(key\);/);
  assert.match(exercise, /input\.disabled = seekingForPlayback \|\| alreadyCorrect;/);
});
test('previously correct movie blanks are revalidated on replay without awarding points twice', () => {
  const repeatMigration = fs.readFileSync(path.resolve(__dirname, '../supabase/migrations/20261212040100_movie_cloze_repeat_correct_answers_validation.sql'), 'utf8');
  assert.ok(!repeatMigration.includes("if v_existing_found and v_existing.status = 'correct' then"));
  assert.ok(repeatMigration.includes("if v_existing_found and v_existing.status in ('hint_new', 'hint_known') then"));
  assert.ok(repeatMigration.includes('on conflict do nothing'));
  assert.ok(repeatMigration.includes("'already_done', true"));
  assert.ok(repeatMigration.includes("'total_delta', v_existing.score_change"));
  assert.ok(repeatMigration.includes("if pg_catalog.lower(v_answer) <> pg_catalog.lower(v_expected) then"));
});
test('hint RPC returns an answer to the live hint click but keeps hint progress rows blank', () => {
  const hintMigration = fs.readFileSync(path.resolve(__dirname, '../supabase/migrations/20261212025500_movie_cloze_hint_blank_until_correct.sql'), 'utf8');
  const safeLookupMigration = fs.readFileSync(path.resolve(__dirname, '../supabase/migrations/20261212025600_movie_cloze_hint_lookup_race_safety.sql'), 'utf8');
  const revealMigration = fs.readFileSync(path.resolve(__dirname, '../supabase/migrations/20261212030000_movie_cloze_hint_reveals_session_only.sql'), 'utf8');
  assert.ok(hintMigration.includes('UPDATE public.movie_cloze_progress'));
  assert.ok(hintMigration.includes('SET answer_word = NULL'));
  assert.ok(hintMigration.includes("status IN ('hint_new', 'hint_known')"));
  assert.match(safeLookupMigration, /if v_existing_found and p_hint then/);
  assert.match(safeLookupMigration, /v_existing_found := found/);
  assert.ok(revealMigration.includes("'word', v_expected"));
  assert.ok(revealMigration.includes("'hint_new', 0, NULL"));
  assert.ok(revealMigration.includes("set status = 'correct'"));
  assert.ok(revealMigration.includes('answer_word = v_expected'));
  assert.ok(revealMigration.includes('set status = v_status, score_change = v_delta'));
});

test('learner transcript keeps every dialogue cue visible and pauses only on clozed cues', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(exercise, /const gradedIndices = cues\.map\(\(cue, idx\) => blanksIn\(cue\?\.text\)\.length \? idx : -1\)/);
  assert.doesNotMatch(exercise, /gateIndex|waitingForAnswer|requireAnswersToContinue/);
  assert.match(exercise, /item\.append\(heading, sentence, translation, actionRow, feedback\);\s*list\.append\(item\);/);
  assert.doesNotMatch(exercise, /item\.hidden = !teacherPreview && !cueHasBlank/);
  assert.match(exercise, /const previousIndex = idx - 1;/);
  assert.ok(exercise.includes('const spokenIndex = items.findIndex(item => t >= item.start && t <= item.end);'));
  assert.match(exercise, /if \(!teacherPreview && nextBlankCue &&\s*t >= nextBlankCue\.end - 0\.055\)/);
  assert.match(exercise, /if \(spokenIndex >= 0\) currentPlaybackCueIndex = spokenIndex/);
  assert.match(exercise, /waitingForNext = true/);
  assert.match(exercise, /if \(items\.length\) \{\s*showCue\(initialCueIndex\);[\s\S]*?playbackIndex = isRestoringPosition && resumePaused \? -1 : initialCueIndex;/);
  assert.match(exercise, /const resumeAt = Number\.isFinite\(requestedStart\)[\s\S]*?const initialCueIndex = activeResumeCue/);
  assert.doesNotMatch(exercise, /!gradedIndices\.includes\(idx\)/);
  const standalone = js.slice(js.indexOf('async function openLesson('));
  assert.ok(standalone.includes('if (idx !== -1 && blanksIn(segments[idx]?.text).length > 0) questionAt(idx);'));
});

test('teacher auto-cloze distributes short blanks only across substantial dialogue segments', () => {
  assert.ok(js.includes('async function ensureClozeAndViFocus(segments, onProgress = () => {}, options = {})'));
  assert.ok(js.includes('const AUTO_CLOZE_MIN_WORDS = 1;'));
  assert.ok(js.includes('const AUTO_CLOZE_MAX_WORDS = 2;'));
  assert.ok(js.includes('const AUTO_CLOZE_MAX_CHARS = 28;'));
  assert.ok(js.includes('if (!isAutoClozeEligibleCue(cue))'));
  assert.ok(js.includes('!isShortAutoClozePhrase(englishPhrase)'));
  assert.ok(js.includes('Ưu tiên một từ; chỉ dùng cụm cố định tối đa 2 từ'));
  assert.ok(js.includes('Với MỖI cue thoại, kể cả câu rất ngắn'));
  assert.ok(js.includes('cue.translation_focus = [vietnamesePhrase];'));
  assert.ok(js.includes('await fillMissingViFocus(next);'));
  assert.ok(js.includes("button('Đục lỗ từng câu · căn đậm nghĩa Việt'"));
  assert.ok(js.includes('.update({ segments: converted })'));
  assert.ok(js.includes('withTranslations = await ensureClozeAndViFocus(withTranslations);'));
  assert.ok(js.includes('Không có dữ liệu nào được lưu.'));
});

test('automatic cloze length rules exempt short segments and reject long phrase blanks', () => {
  const helperStart = js.indexOf('  const AUTO_CLOZE_MIN_WORDS =');
  const helperEnd = js.indexOf('  // Add one short', helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart);
  const helpers = new Function(js.slice(helperStart, helperEnd) +
    '\nreturn { isAutoClozeEligibleCue, isShortAutoClozePhrase };')();
  assert.equal(helpers.isAutoClozeEligibleCue({text:'Oh, no.'}), true);
  assert.equal(helpers.isAutoClozeEligibleCue({text:'I really want to go home.'}), true);
  assert.equal(helpers.isShortAutoClozePhrase('look after'), true);
  assert.equal(helpers.isShortAutoClozePhrase('get out of here'), false);
  assert.equal(helpers.isShortAutoClozePhrase('I do not know what happened'), false);
});
test('caption replay preserves exact source cue boundaries', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  const helperStart = exercise.indexOf('    const replayStartOf = idx =>');
  const helperEnd = exercise.indexOf('    // Player APIs', helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart);
  const makeHelpers = new Function('items', 'adapter',
    exercise.slice(helperStart, helperEnd) +
    '\nreturn { replayStartOf, replayEndOf, reachedReplayEnd };');
  let duration = 20.4;
  const adapter = { getDuration: () => duration, isPlaying: () => true };
  const source = [{start:0,end:3},{start:12,end:16},{start:17,end:20}];
  const timing = makeHelpers(source, adapter);
  assert.equal(timing.replayStartOf(0), 0);
  assert.equal(timing.replayStartOf(1), 12, 'replay begins at the exact cue start, without added lead-in');
  assert.equal(timing.replayEndOf(1), 16, 'replay ends at the exact cue end, without added tail');
  assert.equal(timing.reachedReplayEnd(1, 15.94), false);
  assert.equal(timing.reachedReplayEnd(1, 15.96), true);
  duration = 14;
  assert.equal(timing.replayEndOf(1), 14, 'cue end is clamped to the actual video duration');
  assert.doesNotMatch(exercise, /playbackRate|setPlaybackRate|paddingForGap|CUE_PADDING_SECONDS/);
});

test('Vietnamese film gloss bolds only the exact aligned phrase for every blank', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(exercise, /alignedVietnameseFocusSpans\(cue, viText\)/);
  assert.match(exercise, /translation\.textContent = viText/);
  assert.match(exercise, /const exactMeaning = viText\.slice\(start,end\)/);
  assert.match(exercise, /window\.LDDTextActions\.explainVietnamese\(exactMeaning, viText\)/);
  assert.match(js, /function decodeViFocus\(line, english\)/);
  assert.match(js, /function encodeViFocus\(cue\)/);
  assert.match(js, /function alignedVietnameseFocusSpans\(cue, sourceText/);
  assert.match(js, /translations\.value = cues\.map\(encodeViFocus\)\.join/);
  assert.match(js, /decodeViFocus\(translated\[i\], segment\.text\)/);

  const helperStart = js.indexOf('  function uniquePhrasePosition');
  const helperEnd = js.indexOf('  const AUTO_CLOZE_MIN_WORDS', helperStart);
  const makeHelpers = new Function('blanksIn', js.slice(helperStart, helperEnd) +
    '\nreturn { alignedVietnameseFocusSpans };');
  const { alignedVietnameseFocusSpans } = makeHelpers(text =>
    Array.from(String(text || '').matchAll(/\{([^{}]+)\}/g), match => match[1])
  );
  const cue = {
    text: 'He {gave} it to {her} yesterday.',
    translation_vi: 'Hôm qua anh ấy đưa nó cho cô ấy.',
    translation_focus: ['đưa', 'cô ấy']
  };
  const spans = alignedVietnameseFocusSpans(cue);
  assert.deepEqual(spans.map(({start,end}) => cue.translation_vi.slice(start,end)),
    ['đưa', 'cô ấy']);
  assert.equal(alignedVietnameseFocusSpans({
    text: 'She {said} hello.',
    translation_vi: 'Cô ấy nói với cô ấy.',
    translation_focus: ['cô ấy']
  }), null, 'ambiguous repeated text must remain unbolded');
  assert.equal(alignedVietnameseFocusSpans({
    text: 'They {found} the {key}.',
    translation_vi: 'Họ tìm thấy chìa khóa.',
    translation_focus: ['tìm thấy']
  }), null, 'every English blank needs exactly one Vietnamese span');
});
test('fullscreen transcript does not fight manual scrolling through long dialogue cards', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.ok(exercise.includes('const inFullscreen = document.fullscreenElement === fullscreenHost || fallbackFullscreen;'));
  assert.ok(exercise.includes('const rowTooTall = inFullscreen && rowRect.height >= viewportHeight - margin * 2;'));
  assert.ok(exercise.includes('if (changed || forceScroll)'));
  assert.doesNotMatch(exercise, /if \(changed \|\| forceScroll \|\| document\.fullscreenElement/);
  assert.ok(js.includes("height: '100dvh'"));
  assert.ok(css.includes('overscroll-behavior:none!important'));
  assert.ok(css.includes('overflow-anchor:none;scroll-behavior:auto!important;touch-action:pan-y;'));
});

test('caption auto-scroll keeps the active line visible and refreshes after fullscreen reflow', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.ok(exercise.includes('const scrollCueIntoView = (idx, force = false) =>'));
  assert.ok(exercise.includes('rowBottom > currentTop + viewportHeight - margin'));
  assert.ok(exercise.includes('const contentTop = listRect.top + list.clientTop;'));
  assert.ok(exercise.includes("list.scrollTo({ top: targetTop, behavior: reduceMotion || inFullscreen ? 'auto' : 'smooth' })"));
  assert.ok(exercise.includes('refreshFullscreenTranscript = () =>'));
  assert.ok(exercise.includes('if (list.clientHeight < 24 && settleFrames < 6)'));
  assert.ok(exercise.includes('document.fullscreenElement === fullscreenHost || fallbackFullscreen'));
  assert.ok(exercise.includes('if (active) refreshFullscreenTranscript();'));
  assert.doesNotMatch(exercise, /codeScrollInProgress|codeScrollTimer|finishCodeScroll/);
  assert.ok(css.includes('.ldd-film-caption-practice-list{scroll-behavior:auto}'));
});



test('dialogue buttons remain visible and usable across narrow phones, tablets and desktops', () => {
  assert.match(css, /\.ldd-film-caption-play-controls\{[\s\S]*?flex-wrap:wrap/);
  assert.match(css, /@media\(max-width:760px\)[\s\S]*?grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(css, /@media\(max-width:380px\)[\s\S]*?font-size:10px/);
  assert.match(css, /@media\(min-width:761px\) and \(max-width:1100px\)/);
  assert.match(css, /\.ldd-film-fullscreen-toggle\{[\s\S]*?min-height:40px/);
});

test('dialogue controls stay visible and evenly spaced at phone, tablet and laptop widths', () => {
  assert.match(css, /grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(css, /@media\(min-width:761px\) and \(max-width:1100px\)/);
  assert.match(css, /@media\(max-width:760px\)/);
  assert.match(css, /@media\(max-width:380px\)/);
  assert.match(css, /min-width:0;max-width:100%;min-height:40px/);
  assert.match(css, /grid-template-columns:minmax\(0,1fr\) auto/);
});


test('Bilibili TV uses the standalone DASH player inside LDD, never the full Bilibili website', () => {
  assert.ok(js.includes("host === 'b23.tv' || host === 'bili.im'"));
  assert.ok(js.includes("platform: 'bilibili-tv'"));
  assert.ok(js.includes("async function loadDashJs()"));
  assert.ok(js.includes("https://cdn.dashjs.org/v5.3.0/modern/umd/dash.all.min.js"));
  assert.ok(js.includes("client.functions.invoke('bilibili-tv-player'"));
  assert.ok(js.includes("dashPlayer.initialize(video, manifestUrl, false)"));
  assert.ok(js.includes("<SegmentBase indexRange="));

  const watch = js.slice(js.indexOf('async function openStandalone('), js.indexOf('async function openLesson('));
  assert.ok(watch.includes("parsed.platform === 'bilibili-tv'"));
  assert.ok(watch.includes("hasScript = parsed.provider !== 'fsonline'"));
  assert.ok(watch.includes("Video Bilibili TV đang phát trực tiếp trong LDD"));
  assert.ok(!watch.includes("LDD không nhúng nguyên trang web vào khung video"));
  assert.doesNotMatch(watch, /externalOpen|ldd-film-external-open|target = '_blank'/);
  assert.ok(watch.includes("LDD chưa lấy được luồng DASH"));
});

test('Bilibili TV resolver interprets serialized state safely and checks browser CORS plus byte ranges', () => {
  const edge = fs.readFileSync(path.resolve(__dirname, '../supabase/functions/bilibili-tv-player/index.ts'), 'utf8');
  assert.ok(edge.includes('npm:acorn@'));
  assert.ok(edge.includes('function evaluateData'));
  assert.ok(edge.includes('function extractDashFromStateScript'));
  assert.ok(edge.includes('function probeBrowserAccess'));
  assert.ok(edge.includes('Access-Control-Allow-Origin'));
  assert.ok(edge.includes('"Range": "bytes=0-1"'));
  assert.ok(edge.includes('"Cache-Control": "private, no-store'));
  assert.ok(!/\beval\s*\(/.test(edge));
  assert.ok(!/new\s+Function\s*\(/.test(edge));
  assert.ok(!edge.includes('client.from('));
});



test('teacher can delete saved videos from the library with a clear warning about learner progress', () => {
  const mount = js.slice(js.indexOf('async function mount('), js.indexOf('async function renderCaptionExercise('));
  assert.match(mount, /if \(isTeacher && savedLesson\)/);
  assert.match(mount, /const remove = button\('Xóa video', 'ldd-film-delete-card'\)/);
  assert.match(mount, /window\.confirm\([\s\S]*?tiến độ luyện nghe và điểm của học viên[\s\S]*?Tệp video gốc[\s\S]*?\)/);
  assert.match(mount, /client\.from\('movie_lessons'\)[\s\S]*?\.delete\(\)\.eq\('id', String\(item\.id\)\)\.select\('id'\)\.single\(\)/);
  assert.match(mount, /String\(auth\?\.user\?\.email \|\| ''\)\.toLowerCase\(\) !== TEACHER/);
  assert.match(mount, /await mount\(body, legacyMovies\)/);
  assert.match(css, /\.ldd-film-card-shell/);
  assert.match(css, /\.ldd-film-delete-card/);
});

test('season playlist uses a CSS chevron rather than the old text caret glyph', () => {
  const mount = js.slice(js.indexOf('async function mount('), js.indexOf('async function renderCaptionExercise('));
  assert.match(mount, /const chevron = \$el\('span', 'ldd-film-playlist-chevron'\)/);
  assert.match(mount, /chevron\.setAttribute\('aria-hidden', 'true'\)/);
  assert.doesNotMatch(mount, /ldd-film-playlist-chevron', '⌄'/);
  assert.match(css, /\.ldd-film-playlist-chevron\s*\{[^}]*border-right:[^}]*border-bottom:/s);
  assert.match(css, /\.ldd-film-playlist\[open\] \.ldd-film-playlist-chevron\s*\{[^}]*rotate\(225deg\)/);
});


test('teacher playlist picker is built from saved playlists and supports creating a new one', () => {
  const editor = js.slice(js.indexOf('function setupEditor('), js.indexOf('async function getHomeRecommendations('));
  assert.match(editor, /const playlistChoices = new Map\(/);
  assert.match(editor, /playlistNameOf\(item\)/);
  assert.match(editor, /const playlistSelect = \$el\('select', 'ldd-film-playlist-select'\)/);
  assert.match(editor, /Tạo playlist mới/);
  assert.match(editor, /const newPlaylistName = \$el\('input', 'ldd-film-new-playlist'\)/);
  assert.match(editor, /playlist_name: playlistTarget\.name/);
  assert.match(editor, /playlist_position: playlistTarget\.position/);
  assert.match(editor, /nextPlaylistPosition\(name/);
  assert.doesNotMatch(editor, /Tạo nhanh tập trong playlist Fresh Off the Boat Season 1/);
  assert.doesNotMatch(editor, /episodePreset/);
});

test('teacher can move an existing video into or out of a playlist without editing its script', () => {
  const editor = js.slice(js.indexOf('function setupEditor('), js.indexOf('async function getHomeRecommendations('));
  assert.match(editor, /playlistSave\.addEventListener\('click'/);
  assert.match(editor, /client\.from\('movie_lessons'\)[\s\S]*?playlist_name: target\.name,[\s\S]*?playlist_position: target\.position/);
  assert.match(editor, /await refresh\(\)/);
  assert.match(editor, /playlistSelect\.value = selected \? playlistNameOf\(selected\) : ''/);
  const mount = js.slice(js.indexOf('async function mount('), js.indexOf('async function renderCaptionExercise('));
  assert.match(mount, /const playlistNameOf = item => safeText\(item\.playlist_name\)/);
  assert.match(mount, /const playlistGroups = new Map\(\)/);
  assert.match(mount, /members\.forEach\(item => drawCard\(item, contents\)\)/);
});


test('playlists are first-class records and can only be deleted while empty', () => {
  const editor = js.slice(js.indexOf('function setupEditor('), js.indexOf('async function getHomeRecommendations('));
  assert.match(js, /client\.from\('movie_playlists'\)\.select\('name'\)/);
  assert.match(editor, /playlistCatalog = Array\.isArray\(savedPlaylists\)/);
  assert.match(editor, /const playlistVideoCount = name => playlistRows\.filter/);
  assert.match(editor, /playlistDelete\.disabled = !selectedName \|\| selectedCount > 0/);
  assert.match(editor, /if \(count > 0\) \{[\s\S]*?Không thể xóa playlist/);
  assert.match(editor, /client\.from\('movie_playlists'\)[\s\S]*?\.delete\(\)\.eq\('name', name\)/);
  assert.match(editor, /Chỉ giảng viên mới được xóa playlist/);
  const migration = fs.readFileSync(path.resolve(__dirname, '../supabase/migrations/20261206021350_movie_playlist_catalog_empty_playlist_lifecycle.sql'), 'utf8');
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /movie_playlists_teacher_delete_empty/);
  assert.match(migration, /not exists\s*\([\s\S]*?public\.movie_lessons/s);
  assert.match(migration, /on delete restrict/i);
});

test('teacher can create an empty playlist before adding any videos', () => {
  const editor = js.slice(js.indexOf('function setupEditor('), js.indexOf('async function getHomeRecommendations('));
  assert.match(editor, /playlistSave\.addEventListener\('click'/);
  assert.match(editor, /if \(creating\) \{[\s\S]*?client\.from\('movie_playlists'\)[\s\S]*?\.insert\(\{ name \}\)/);
  assert.match(editor, /Đã tạo playlist trống/);
  assert.match(editor, /playlistCatalog\.push\(data\)/);
  assert.match(editor, /Tạo playlist/);
});


test('MP4 thumbnail capture reads directly from R2/CDN and Supabase never streams video media', () => {
  const edge = fs.readFileSync(path.resolve(__dirname, '../supabase/functions/movie-thumbnail-service/index.ts'), 'utf8');
  const thumbnail = js.slice(js.indexOf('async function captureBestMp4Frame('), js.indexOf('async function generateFilmThumbnail('));

  assert.ok(thumbnail.includes('video.src = videoUrl.href'));
  assert.ok(thumbnail.includes("video.crossOrigin = 'anonymous'"));
  assert.ok(thumbnail.includes('lddenglish'));
  assert.doesNotMatch(js, /createMovieVideoProxyUrl|mint-video-proxy|proxy_url/);
  assert.match(js, /async function generateFilmThumbnail\(lesson\)/);
  assert.ok(js.includes('x-ldd-action'));
  assert.ok(js.includes("action: 'from-url'"));
  assert.ok(js.includes('Tạo thumbnail cho video cũ còn thiếu'));
  assert.ok(js.includes('thumbnail_url: null'));

  assert.ok(!edge.includes('proxyVideoRange'));
  assert.ok(!edge.includes('proxySecretKey'));
  assert.ok(!edge.includes('signProxyLesson'));
  assert.ok(!edge.includes('mintVideoProxyUrl'));
  assert.ok(!edge.includes('upstream.body'));
  assert.ok(edge.includes('Video streaming through Supabase is disabled'));
  assert.ok(edge.includes('bodyAction === "mint-video-proxy"'));
  assert.ok(edge.includes('action === "upload-frame"'));
  assert.ok(edge.includes('comics/dung-duong/movie-thumbnails/'));
  assert.ok(edge.includes('movie_lessons'));
  assert.ok(edge.includes('lddbaiu@gmail.com'));
});

test('thumbnail backfill is limited to saved videos that do not already have an image', () => {
  const editor = js.slice(js.indexOf('function setupEditor('), js.indexOf('async function getHomeRecommendations('));
  assert.match(editor, /const countMissingThumbnails = \(\) => editable\.filter/);
  assert.match(editor, /!safeText\(item\.thumbnail_url\)/);
  assert.match(editor, /const missing = editable\.filter/);
  assert.match(editor, /for \(const item of missing\)/);
  assert.match(editor, /item\.thumbnail_url = thumbnailUrl/);
});


test('teacher loads the unmasked source and can edit dialogue plus timestamps inline without confirmation', () => {
  const mount = js.slice(js.indexOf('async function mount('), js.indexOf('async function renderCaptionExercise('));
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(mount, /select\('segments'\)/);
  assert.match(mount, /playerLesson = \{[\s\S]*?segments: Array\.isArray\(source\.segments\)/);
  assert.match(exercise, /if \(canEditScript\) \{[\s\S]*?Sửa câu/);
  assert.match(exercise, /HH:MM:SS,mmm/);
  assert.match(exercise, /inlineEditor\.startField\.value = formatEditableTime\(Number\(cues\[idx\]\?\.start\)\)/);
  assert.match(exercise, /inlineEditor\.endField\.value = formatEditableTime\(Number\(cues\[idx\]\?\.end\)\)/);
  assert.match(exercise, /\.from\('movie_lessons'\)[\s\S]*?\.update\(\{ segments: latestSegments \}\)/);
  assert.match(exercise, /client\.rpc\(\s*'movie_cloze_segment_has_progress'/);
  const migration = fs.readFileSync(path.resolve(__dirname, '../supabase/migrations/20261206094500_movie_cloze_teacher_progress_guard.sql'), 'utf8');
  assert.match(migration, /security definer/i);
  assert.match(migration, /Teacher access required/);
  assert.match(migration, /public\.movie_cloze_progress/);
  assert.match(migration, /grant execute on function public\.movie_cloze_segment_has_progress/);
  assert.match(exercise, /Đã lưu ngay vào script đang xuất bản/);
  assert.match(exercise, /không thể đổi đáp án ô trống đã được chấm/);
  assert.doesNotMatch(exercise, /window\.confirm\(/);
});

test('teacher preview shows answer words and hides student answer controls', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(exercise, /if \(teacherPreview\) \{[\s\S]*?ldd-film-teacher-answer/);
  assert.match(exercise, /actionRow\.hidden = teacherPreview/);
  assert.match(exercise, /feedback\.hidden = teacherPreview/);
  assert.match(exercise, /Chế độ giáo viên/);
});



test('long dialogue answers wrap fully inside completed and hinted cloze boxes', () => {
  const exercise = js.slice(
    js.indexOf('async function renderCaptionExercise('),
    js.indexOf('async function openStandalone(')
  );
  assert.match(exercise, /const answerDisplays = new WeakMap\(\)/);
  assert.match(exercise, /makeCaptionAnswerDisplay\(input, savedCorrectWord, 'done'\)/);
  assert.match(exercise, /replaceInputWithCaptionAnswer\(field\.input, hintedWord, 'hint'\)/);
  assert.match(exercise, /replaceInputWithCaptionAnswer\(field\.input, correctWord, 'done'\)/);
  assert.match(exercise, /restoreCaptionAnswerInput\(input\)/);
  assert.match(css, /\.ldd-film-caption-answer-display\s*\{[^}]*white-space:normal[^}]*overflow-wrap:anywhere/s);
  assert.match(css, /\.ldd-film-caption-answer-display\.is-hint/);
});

test('every video cloze renderer accepts a single word or a multi-word phrase in one blank', () => {
  assert.ok(js.includes('const validClozeAnswer = value =>'));
  assert.ok(js.includes('dùng {từ hoặc cụm từ} để tạo ô trống'));
  assert.ok(js.includes('validClozeAnswer(answer)'));
  assert.equal((js.match(/input\.maxLength = 240/g) || []).length, 2);
  assert.ok(js.includes("input.placeholder = 'Điền từ/cụm từ';"));
  assert.ok(js.includes("input.placeholder = 'Điền từ/cụm từ';"));
  assert.ok(js.includes('ô trống đã làm'));
  assert.ok(css.includes('width:clamp(120px,18vw,220px)'));
  assert.ok(css.includes('width:clamp(120px,22vw,240px)'));
});

test('server grading migration supports phrase answers and normalizes extra whitespace', () => {
  const migration = fs.readFileSync(
    path.resolve(__dirname, '../supabase/migrations/20261206132323_movie_cloze_multiword_phrase_answers.sql'),
    'utf8'
  );
  assert.ok(migration.includes('char_length(v_expected) > 240'));
  assert.ok(migration.includes('v_answer := pg_catalog.lower'));
  assert.ok(migration.includes('v_answer <> pg_catalog.lower(v_expected)'));
  assert.ok(migration.includes('Invalid answer phrase'));
});


test('caption replay waits for asynchronous seek and verifies first-click playback', () => {
  const exercise = js.slice(
    js.indexOf('async function renderCaptionExercise('),
    js.indexOf('async function openStandalone(')
  );
  assert.match(exercise, /playCue = async idx =>/);
  assert.match(exercise, /const startAdapterPlayback = async commandId/);
  assert.match(exercise, /if \(isYouTube\) await waitForPlayer\(420\)/);
  assert.match(exercise, /const retryPlay = adapter\.play\(\)/);
  assert.match(exercise, /adapter\.isBuffering\?\.\(\)/);
  assert.match(exercise, /if \(seekingForPlayback\) return/);
  assert.match(exercise, /playNextCue = async idx =>/);
});

test('resuming from a dialogue stop does not send duplicate play commands to an active player', () => {
  const exercise = js.slice(
    js.indexOf('async function renderCaptionExercise('),
    js.indexOf('async function openStandalone(')
  );
  const starter = exercise.slice(
    exercise.indexOf('const startAdapterPlayback = async commandId => {'),
    exercise.indexOf('playCue = async idx => {')
  );
  const resume = exercise.slice(
    exercise.indexOf('playNextCue = async idx => {'),
    exercise.indexOf('// Start at the beginning and keep every dialogue row in sync with the film')
  );
  assert.match(starter, /const alreadyStarting = adapter\.isPlaying\?\.\(\) === true \|\|\s*adapter\.isBuffering\?\.\(\) === true/);
  assert.match(starter, /const firstPlay = alreadyStarting \? null : adapter\.play\(\)/);
  assert.doesNotMatch(resume, /waitForPlayer\(180\)|adapter\.seek\(/);
  assert.match(resume, /startAdapterPlayback\(commandId\)/);
  assert.match(exercise, /if \(waitingForNext\) \{[\s\S]*?if \(adapter\.isPlaying\?\.\(\)\) \{\s*void playNextCue\(stoppedCueIndex\)/);
});


test('teacher can change a saved film link without overwriting scripts or learner progress', () => {
  const editor = js.slice(js.indexOf('function setupEditor('), js.indexOf('async function getHomeRecommendations('));
  const linkWriter = editor.slice(
    editor.indexOf("linkSave.addEventListener('click'"),
    editor.indexOf("renameSave.addEventListener('click'")
  );
  assert.match(editor, /const normalizeFilmLink = value =>/);
  assert.match(editor, /window\.LDDMedia\?\.toCdnUrl/);
  assert.match(editor, /backblazeb2/);
  assert.match(editor, /linkSave\.hidden = !selected/);
  assert.match(editor, /link\.value = normalizeFilmLink\(selected\?\.video_url \|\| ''\)/);
  assert.match(linkWriter, /\.update\(\{ video_url: nextUrl, provider: info\.provider \}\)/);
  assert.match(linkWriter, /\.eq\('id', Number\(selected\.id\)\)/);
  assert.doesNotMatch(linkWriter, /segments|draft_segments|movie_cloze_progress/);
});

test('pasted B2 links are normalized to CDN for new films and verified script updates', () => {
  const editor = js.slice(js.indexOf('function setupEditor('), js.indexOf('async function getHomeRecommendations('));
  assert.match(editor, /const normalizedLink = normalizeFilmLink\(link\.value\.trim\(\)\)/);
  assert.match(editor, /video_url: info\.url,[\s\S]*?provider: info\.provider/);
  assert.match(editor, /info\.url !== normalizeFilmLink\(selectedLesson\.video_url\)/);
});

test('teacher film tools no longer include the one-off Gemini EP5 audit or the bulk normalize buttons', () => {
  assert.doesNotMatch(js, /alignTimestampsButton|runGeminiAudit|movie-audio-align-r2-probe/);
  assert.doesNotMatch(js, /normalizeAllButton|normalizeYoungSheldonButton/);
  assert.match(js, /const normalizeButton = button\(/);
  assert.match(js, /const redialogueButton = button\(/);
});


test('teachers can save per-video translation visibility without a playback answer gate', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.doesNotMatch(js, /require_answers_to_continue|allowSkipCards/);
  assert.match(exercise, /const showVietnameseTranslation = lesson\.show_translation !== false;/);
  assert.match(exercise, /translation\.hidden = !viText \|\| !showVietnameseTranslation;/);
  assert.match(exercise, /fullscreenVietnamese\.hidden = !vietnamese \|\| !showVietnameseTranslation;/);
  assert.match(exercise, /input\.disabled = seekingForPlayback/);
  assert.match(exercise, /check\.disabled = hint\.disabled =/);
  assert.match(exercise, /row\.next\.hidden = idx !== stoppedCueIndex \|\| !waitingForNext;/);
  assert.match(js, /show_translation: showVietnamese\.checked/);
  assert.match(js, /\.select\('segments,draft_segments,show_translation'\)/);
  assert.match(js, /saveStudySettings\.addEventListener\('click'/);
  assert.match(css, /\.ldd-film-caption-translation\[hidden\][\s\S]*?\{display:none!important\}/);
  assert.match(css, /\.ldd-film-study-settings\s*\{/);
});

test('legacy Vietnamese cloze alignment uses exact, unique spans only', () => {
  const helperStart = js.indexOf('  function uniquePhrasePosition');
  const helperEnd = js.indexOf('  const AUTO_CLOZE_MIN_WORDS', helperStart);
  const encodeStart = js.indexOf('  function encodeViFocus(cue)');
  const encodeEnd = js.indexOf('  // The teacher\'s publishing path', encodeStart);
  const makeHelpers = new Function('blanksIn',
    js.slice(helperStart, helperEnd) + '\n' +
    js.slice(encodeStart, encodeEnd) +
    '\nreturn { alignedVietnameseFocusSpans, encodeViFocus };');
  const { alignedVietnameseFocusSpans, encodeViFocus } = makeHelpers(text =>
    Array.from(String(text || '').matchAll(/\{([^{}]+)\}/g), match => match[1])
  );
  const exact = {
    text: 'They {found} the {key}.',
    translation_vi: 'Họ tìm thấy chiếc chìa khóa.',
    translation_focus: ['tìm thấy', 'chiếc chìa khóa']
  };
  assert.deepEqual(alignedVietnameseFocusSpans(exact).map(({start,end}) =>
    exact.translation_vi.slice(start,end)), ['tìm thấy', 'chiếc chìa khóa']);
  assert.equal(encodeViFocus(exact),
    'Họ **tìm thấy** **chiếc chìa khóa**.');
  assert.equal(encodeViFocus({
    text: 'She {said} hello.',
    translation_vi: 'Cô ấy nói với cô ấy.',
    translation_focus: ['cô ấy']
  }), 'Cô ấy nói với cô ấy.', 'ambiguous phrase must remain plain');
});

test('teacher can edit Vietnamese dialogue inline together with English and timestamps', () => {
  const exercise = js.slice(js.indexOf('async function renderCaptionExercise('), js.indexOf('async function openStandalone('));
  assert.match(exercise, /Lời thoại tiếng Việt · sửa bản dịch/);
  assert.match(exercise, /const translationField = \$el\('textarea', 'ldd-film-inline-translation'\)/);
  assert.match(exercise, /inlineEditor\.translationField\.value = encodeViFocus\(cues\[idx\] \|\| \{\}\)/);
  assert.match(exercise, /decodeViFocus\(translationField\.value, newText\)/);
  assert.match(exercise, /newAnswers\.length && \(!hasVietnamese/);
  assert.match(exercise, /updatedCue\.translation_vi/);
  assert.match(exercise, /renderVietnameseTranslation\(updatedCue\)/);
  assert.match(exercise, /Đã lưu ngay vào script đang xuất bản; lời thoại tiếng Anh, tiếng Việt và timestamp đã được cập nhật/);
  assert.match(css, /\.ldd-film-inline-translation/);
});


test('film player and all dialogue controls remain touch-friendly from compact phones to landscape fullscreen', () => {
  assert.match(css, /\.ldd-film-screen\s*\{[\s\S]*?aspect-ratio:16 \/ 9/);
  assert.match(css, /\.ldd-film-screen > iframe[\s\S]*?width:100% !important[\s\S]*?height:100% !important/);
  assert.match(css, /\.ldd-film-caption-play-controls > button\s*\{[\s\S]*?min-height:44px/);
  assert.match(css, /@media \(max-width:760px\)[\s\S]*?grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(css, /@media \(max-width:420px\)[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(css, /\.ldd-film-caption-play-controls > button:nth-child\(3\)\s*\{\s*grid-column:1 \/ -1/);
  assert.match(css, /\.ldd-film-fullscreen-toggle\s*\{[\s\S]*?min-height:44px/);
  assert.match(css, /@media \(max-width:900px\) and \(orientation:landscape\) and \(max-height:500px\)/);
  assert.match(css, /max-height:calc\(100dvh - 170px\)/);
});
