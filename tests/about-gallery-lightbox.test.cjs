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
  assert.match(css, /\.about-gallery-lightbox\s*\{[^}]*z-index:\s*2147483647\s*!important/s);
  assert.match(css, /\.about-gallery-lightbox\.is-open\s*\{[^}]*display:\s*flex\s*!important/s);
});

test('the viewer supports keyboard opening for standalone images', () => {
  assert.match(init, /aboutPage\.addEventListener\('keydown'/);
  assert.match(init, /event\.key !== 'Enter' && event\.key !== ' '/);
});

test('opening the About Me lightbox clears stale inline display styles', () => {
  assert.match(init, /galleryLightbox\.style\.removeProperty\('display'\)/);
  const logoutReset = fs.readFileSync(path.join(root, 'ldd-logout-reset.js'), 'utf8');
  assert.match(logoutReset, /aboutGallery\.classList\.remove\('is-open'\)/);
  assert.match(logoutReset, /aboutGallery\.style\.removeProperty\('display'\)/);
  assert.doesNotMatch(logoutReset, /'word-lookup-popup','about-gallery-lightbox'/);
});

test('logged-out shell hides header and footer together', () => {
  const logoutReset = fs.readFileSync(path.join(root, 'ldd-logout-reset.js'), 'utf8');
  const loader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
  assert.match(logoutReset, /const header = document\.getElementById\('site-header'\)/);
  assert.match(logoutReset, /const footer = document\.getElementById\('site-footer'\)/);
  assert.match(logoutReset, /\[inside, header, footer, nav, previewSidebar\]/);
  assert.match(logoutReset, /body\.ldd-auth-logged-out #site-header,/);
  assert.match(logoutReset, /body\.ldd-auth-logged-out #site-footer,/);
  assert.match(loader, /ldd-logout-reset\.js\?v=20261224-header-footer-sync1/);
});

test('opening the image viewer forces it to the top layer and closing cleans inline styles', () => {
  assert.match(init, /galleryLightbox\.style\.setProperty\('display', 'flex', 'important'\)/);
  assert.match(init, /galleryLightbox\.style\.setProperty\('z-index', '2147483647', 'important'\)/);
  assert.match(init, /galleryLightbox\.style\.removeProperty\('z-index'\)/);
  const logoutReset = fs.readFileSync(path.join(root, 'ldd-logout-reset.js'), 'utf8');
  assert.match(logoutReset, /aboutGallery\.style\.removeProperty\('z-index'\)/);
});
