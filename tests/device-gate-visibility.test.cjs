'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'scriptphonetics.js'), 'utf8');

function section(startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  assert.notEqual(start, -1, 'Missing source marker: ' + startMarker);
  const end = source.indexOf(endMarker, start);
  assert.notEqual(end, -1, 'Missing end marker: ' + endMarker);
  return source.slice(start, end);
}

test('device gate popup is reserved for accounts waiting for teacher approval', () => {
  assert.equal(source.includes('showDeviceGateChecking'), false,
    'Routine device checks must not show a full-screen checking popup.');

  const inlineStatus = section('function showDeviceGateInlineStatus', 'function showDeviceGatePending');
  const pending = section('function showDeviceGatePending', 'function showDeviceGateDecision');
  const decision = section('function showDeviceGateDecision', 'function showDeviceGateCheckError');
  const error = section('function showDeviceGateCheckError', 'let deviceAuthRefreshPromise');
  const request = section('async function createOrResumeApprovalRequest', 'async function gateDeviceOrProceed');
  const gate = section('async function gateDeviceOrProceed', 'let deviceSessionUserId = null;');

  assert.match(inlineStatus, /device-gate-inline-action/);
  assert.match(inlineStatus, /authStatus\.textContent/);
  assert.match(pending, /showDeviceGateOverlay\(\)/);
  assert.match(pending, /title\.textContent = 'Thiết bị đang chờ duyệt'/);
  assert.match(request, /mode:\s*'request'/);
  assert.match(request, /showDeviceGatePending\(/);
  assert.doesNotMatch(request, /showDeviceGateOverlay|showDeviceGateChecking/);
  assert.match(gate, /mode:\s*'check'/);
  assert.match(gate, /trusted === true/);
  assert.match(gate, /createOrResumeApprovalRequest\(user, session, false\)/);
  assert.doesNotMatch(gate, /showDeviceGateOverlay|showDeviceGateChecking/);

  assert.match(decision, /showDeviceGateInlineStatus\(/);
  assert.doesNotMatch(decision, /showDeviceGateOverlay\(/);
  assert.match(error, /showDeviceGateInlineStatus\(/);
  assert.doesNotMatch(error, /showDeviceGateOverlay\(/);
  assert.match(error, /gateDeviceOrProceed\(/);
});

test('failed trusted-device checks preserve the existing device token', () => {
  const gate = section('async function gateDeviceOrProceed', 'let deviceSessionUserId = null;');
  const errorBranch = gate.slice(gate.indexOf('// Lỗi tạm thời'));
  assert.match(errorBranch, /Chứng nhận trên máy vẫn được giữ/);
  assert.doesNotMatch(errorBranch, /localStorage\.removeItem/);
});
