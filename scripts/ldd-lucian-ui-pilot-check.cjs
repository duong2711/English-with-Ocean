'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const TARGET_URL = process.env.LDD_BROWSER_URL || 'https://lddenglish.page/';
const OUTPUT_DIR = path.resolve(process.env.LDD_LUCIAN_OUTPUT || 'artifacts/ldd-lucian-ui-check');
const VIEWPORTS = [
  { name: 'desktop-1440', width: 1440, height: 900, isMobile: false, hasTouch: false },
  { name: 'mobile-360', width: 360, height: 800, isMobile: true, hasTouch: true }
];
const SKINS = ['pink-dream', 'cyber-night', 'sky-paradise', 'nature-forest', 'galaxy-explorer'];

function boxOf(element) {
  const rect = element.getBoundingClientRect();
  return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
}

function assertSameBox(before, after, label) {
  for (const key of ['x', 'y', 'width', 'height']) {
    assert.ok(Math.abs(before[key] - after[key]) < 0.5,
      label + ' changed ' + key + ': ' + before[key] + ' -> ' + after[key]);
  }
}

async function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const failures = [];
  const results = [];

  try {
    for (const viewport of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: 1,
        isMobile: viewport.isMobile,
        hasTouch: viewport.hasTouch,
        serviceWorkers: 'block'
      });
      const page = await context.newPage();
      const pageErrors = [];
      const environmentWarnings = [];
      let pilotCssResponse = null;
      page.on('pageerror', error => {
        // The static preview may not reach jsDelivr. This known external CDN
        // dependency is not part of the CSS interaction test; record it rather
        // than confusing it with a regression in the Lucian pilot.
        if (TARGET_URL.startsWith('http://127.0.0.1:') && /ReferenceError: supabase is not defined/.test(error.message)) {
          environmentWarnings.push(error.message);
        } else {
          pageErrors.push(error.message);
        }
      });
      page.on('response', response => {
        if (new URL(response.url()).pathname.endsWith('/ldd-lucian-ui-pilot.css')) {
          pilotCssResponse = response.status();
        }
      });

      const response = await page.goto(TARGET_URL, {
        waitUntil: 'domcontentloaded',
        timeout: 45000
      });
      assert.ok(response && response.ok(), viewport.name + ': homepage did not load successfully');
      await page.locator('#site-header').waitFor({ state: 'visible', timeout: 15000 });

      const stylesheet = await page.locator('#ldd-lucian-ui-pilot-css').evaluate(link => ({
        href: link.href,
        loaded: !!link.sheet
      }));
      assert.ok(stylesheet.loaded, viewport.name + ': Lucian pilot stylesheet did not load');
      assert.ok(pilotCssResponse === 200 || pilotCssResponse === null,
        viewport.name + ': Lucian stylesheet returned HTTP ' + pilotCssResponse);

      const target = page.locator('#site-header #header-tabs-nav > .header-tab-dropdown > .main-tab-dropdown-btn').first();
      await target.waitFor({ state: 'visible', timeout: 10000 });
      const beforeFocus = await target.evaluate(boxOf);

      // Reach this existing navigation control through real Tab key presses.
      // Do not call element.focus(): that would not faithfully test keyboard focus.
      const targetHandle = await target.elementHandle();
      let reachedByKeyboard = false;
      for (let index = 0; index < 24; index++) {
        await page.keyboard.press('Tab');
        reachedByKeyboard = await page.evaluate(element => document.activeElement === element, targetHandle);
        if (reachedByKeyboard) break;
      }
      assert.ok(reachedByKeyboard, viewport.name + ': Tab navigation did not reach the target control');
      const focusState = await target.evaluate(element => {
        const style = getComputedStyle(element);
        return {
          focusVisible: element.matches(':focus-visible'),
          outlineStyle: style.outlineStyle,
          outlineWidth: style.outlineWidth,
          boxShadow: style.boxShadow,
          box: (() => { const rect = element.getBoundingClientRect(); return { x: rect.x, y: rect.y, width: rect.width, height: rect.height }; })()
        };
      });
      assert.ok(focusState.focusVisible, viewport.name + ': keyboard focus did not match :focus-visible');
      assert.equal(focusState.outlineStyle, 'solid', viewport.name + ': focus ring is not visible');
      assert.ok(parseFloat(focusState.outlineWidth) >= 3, viewport.name + ': focus ring is thinner than 3px');
      assert.notEqual(focusState.boxShadow, 'none', viewport.name + ': focus glow is missing');
      assertSameBox(beforeFocus, focusState.box, viewport.name + ': keyboard focus ring');

      const themeColors = await page.evaluate(skins => {
        return skins.map(name => {
          document.body.setAttribute('data-ldd-web-skin', name);
          const value = getComputedStyle(document.body).getPropertyValue('--ldd-lucian-focus').trim();
          return { skin: name, color: value, supported: CSS.supports('color', value) };
        });
      }, SKINS);
      for (const item of themeColors) {
        assert.ok(item.color && item.supported,
          viewport.name + ': invalid focus color for ' + item.skin + ' (' + item.color + ')');
      }
      document.body.removeAttribute('data-ldd-web-skin');

      const result = {
        viewport: viewport.name,
        stylesheetLoaded: stylesheet.loaded,
        stylesheetHttpStatus: pilotCssResponse,
        focusVisible: focusState.focusVisible,
        focusOutline: focusState.outlineWidth + ' ' + focusState.outlineStyle,
        focusDoesNotMoveControl: true,
        fiveSkinFocusColors: themeColors
      };

      if (!viewport.isMobile) {
        // Desktop pointer feedback should add a shadow without moving the control.
        await page.mouse.move(0, 0);
        const beforeHover = await target.evaluate(element => ({
          box: (() => { const rect = element.getBoundingClientRect(); return { x: rect.x, y: rect.y, width: rect.width, height: rect.height }; })(),
          shadow: getComputedStyle(element).boxShadow
        }));
        await target.hover();
        const afterHover = await target.evaluate(element => ({
          box: (() => { const rect = element.getBoundingClientRect(); return { x: rect.x, y: rect.y, width: rect.width, height: rect.height }; })(),
          shadow: getComputedStyle(element).boxShadow
        }));
        assert.notEqual(afterHover.shadow, beforeHover.shadow,
          'desktop: hover did not change the button shadow');
        assert.notEqual(afterHover.shadow, 'none',
          'desktop: hover shadow is missing');
        assertSameBox(beforeHover.box, afterHover.box, 'desktop hover feedback');
        result.hoverShadowApplied = true;
        result.hoverDoesNotMoveControl = true;
        await page.screenshot({
          path: path.join(OUTPUT_DIR, 'desktop-focus-and-hover.png'),
          fullPage: false,
          animations: 'disabled'
        });
      } else {
        const media = await page.evaluate(() => ({
          hoverNone: matchMedia('(hover: none)').matches,
          pointerCoarse: matchMedia('(pointer: coarse)').matches
        }));
        assert.ok(media.hoverNone && media.pointerCoarse,
          'mobile: browser context is not emulating a touch-first device');
        result.touchMedia = media;
        await page.screenshot({
          path: path.join(OUTPUT_DIR, 'mobile-keyboard-focus.png'),
          fullPage: false,
          animations: 'disabled'
        });
      }

      assert.deepEqual(pageErrors, [], viewport.name + ': uncaught browser errors');
      result.pageErrors = pageErrors;
      results.push(result);
      await context.close();
    }
  } finally {
    await browser.close();
  }

  const report = {
    target: TARGET_URL,
    checkedAt: new Date().toISOString(),
    checks: results,
    failures
  };
  fs.writeFileSync(path.join(OUTPUT_DIR, 'report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log('LDD Lucian UI interaction check');
  console.log(JSON.stringify(report, null, 2));
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
