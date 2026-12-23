'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'ldd-skill-roadmap.css'), 'utf8');
const js = fs.readFileSync(path.join(root, 'ldd-skill-roadmap.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');

test('placement assessment modal stays in the highest app overlay layer', () => {
  const topLayerRule = css.split('html body > .ldd-placement-overlay {')[1]?.split('}')[0] || '';
  assert.match(topLayerRule, /position:\s*fixed\s*!important;/);
  assert.match(topLayerRule, /inset:\s*0\s*!important;/);
  assert.match(topLayerRule, /z-index:\s*2147483647\s*!important;/);
  assert.match(topLayerRule, /isolation:\s*isolate\s*!important;/);
});

test('opening the placement check moves it above same-priority overlays', () => {
  assert.match(
    js,
    /function openPlacement\(skill\)\s*\{[\s\S]*?document\.body\.appendChild\(placementModal\);[\s\S]*?placementModal\.hidden = false;/
  );
  assert.match(js, /placementModal\.className = 'ldd-placement-overlay';/);
});

test('placement overlay CSS and JavaScript cache keys are refreshed', () => {
  const cssRef = html.match(/ldd-skill-roadmap\.css\?([^"']+)/)?.[1] || '';
  const jsRef = html.match(/ldd-skill-roadmap\.js\?([^"']+)/)?.[1] || '';
  assert.match(cssRef, /(?:^|&)placement-modal-top-layer=[^&]+/);
  assert.match(jsRef, /(?:^|&)placement-modal-open-top-layer=[^&]+/);
});
