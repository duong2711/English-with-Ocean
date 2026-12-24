const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const exam = fs.readFileSync(path.join(root, 'scriptphonetics.js'), 'utf8');
const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'stylephonetics.css'), 'utf8');

function sourceBetween(startText, endText) {
  const start = exam.indexOf(startText);
  assert.ok(start >= 0, 'missing source start: ' + startText);
  const end = exam.indexOf(endText, start);
  assert.ok(end > start, 'missing source end: ' + endText);
  return exam.slice(start, end);
}

test('teacher custom-test editor exposes a student-facing preview action', () => {
  assert.match(page, /id="ctest-preview-btn"/);
  assert.match(page, /👁️ Xem thử đề/);
  assert.match(page, /id="ctest-preview-banner"/);
  assert.match(exam, /const previewBtn\s*=\s*document\.getElementById\('ctest-preview-btn'\)/);
  assert.match(exam, /if \(previewBtn\) previewBtn\.addEventListener\('click', openTeacherPreview\)/);
});

test('teacher preview renders the current editor contents without creating or saving a submission', () => {
  const preview = sourceBetween('function openTeacherPreview()', 'if (previewBtn) previewBtn.addEventListener');
  assert.match(preview, /if \(!isTeacher \|\| !currentEditingTestId\) return/);
  assert.match(preview, /const payload = collectEditorPayload\(\)/);
  assert.match(preview, /currentTest = Object\.assign\(\{ id: currentEditingTestId \}, payload\)/);
  assert.match(preview, /currentSubmission = null/);
  assert.match(preview, /currentAnswers = \{\}/);
  assert.match(preview, /renderTakeSections\(currentTest\)/);
  assert.match(preview, /showView\('take'\)/);
  assert.match(preview, /clearInterval\(testTimerInterval\)/);
  assert.match(preview, /takeTimerEl\.style\.display = 'none'/);
  assert.match(preview, /submitBtn\.style\.display = 'none'/);
  assert.match(preview, /previewBanner\.style\.display = 'block'/);
  assert.doesNotMatch(preview, /sb\.from\(/);
  assert.doesNotMatch(preview, /startOrResumeTest\(/);
  assert.doesNotMatch(preview, /ctestSetupAntiCheat\(/);
  assert.doesNotMatch(preview, /ctestStartTimer\(/);
});

test('leaving teacher preview returns to the same editor and does not trigger learner exit warnings', () => {
  const back = sourceBetween(
    "if (takeBackBtn) takeBackBtn.addEventListener('click'",
    "const resultBackBtn"
  );
  assert.match(back, /if \(ctestPreviewActive\)/);
  assert.match(back, /ctestPreviewActive = false/);
  assert.match(back, /takeView\.classList\.remove\('ctest-preview-active'\)/);
  assert.match(back, /showView\('editor'\)/);
  assert.match(back, /return;/);
});

test('preview styling hides learner-only actions while leaving normal exam styling intact', () => {
  assert.match(css, /\.ctest-preview-banner\s*\{/);
  assert.match(css, /\.ctest-preview-active #ctest-submit-btn/);
  assert.match(css, /\.ctest-preview-active #ctest-violation-banner/);
  assert.match(css, /\.ctest-preview-active #ctest-take-timer/);
});
