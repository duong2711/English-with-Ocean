'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const js = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'stylephonetics.css'), 'utf8');
const initStart = js.indexOf('function initAboutMeModal()');
const initEnd = js.indexOf('function enhanceTestCenter()', initStart);
const init = js.slice(initStart, initEnd);

test('About Me content images open through the shared lightbox', () => {
  assert.match(init, /aboutPage\.querySelectorAll\('img'\)/);
  assert.match(init, /!img\.closest\('\.about-linkbio-main-logo'\)/);
  assert.match(init, /aboutPage\.addEventListener\('click'/);
  assert.match(init, /openGallery\(parseInt\(targetImage\.dataset\.aboutLightboxIndex/);
});

test('About Me image viewer overlays the profile modal', () => {
  assert.match(css, /\.about-gallery-lightbox\s*\{[^}]*z-index:\s*12000\s*!important/s);
  assert.match(css, /\.about-gallery-lightbox\.is-open\s*\{[^}]*display:\s*flex\s*!important/s);
});

test('the viewer supports keyboard opening for standalone images', () => {
  assert.match(init, /aboutPage\.addEventListener\('keydown'/);
  assert.match(init, /event\.key !== 'Enter' && event\.key !== ' '/);
});
