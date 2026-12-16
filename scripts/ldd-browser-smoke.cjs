'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const TARGET_URL = process.env.LDD_BROWSER_URL || 'https://lddenglish.page/';
const TARGET = new URL(TARGET_URL);
const OUTPUT_DIR = path.resolve(process.env.LDD_BROWSER_OUTPUT || 'artifacts/ldd-browser-smoke');

const VIEWPORTS = [
  { name: 'mobile-360', width: 360, height: 800 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'tablet-899', width: 899, height: 1024 },
  { name: 'tablet-900', width: 900, height: 1024 },
  { name: 'tablet-1024', width: 1024, height: 1366 },
  { name: 'tablet-1199', width: 1199, height: 900 },
  { name: 'desktop-1440', width: 1440, height: 900 }
];

function summarizeList(values, max = 8) {
  return values.slice(0, max).map(value => String(value));
}

async function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const failures = [];
  const results = [];
  const browser = await chromium.launch({ headless: true });

  try {
    for (const viewport of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: 1,
        serviceWorkers: 'block'
      });
      const page = await context.newPage();
      const pageErrors = [];
      const failedAssets = [];
      const brokenImages = [];

      page.on('pageerror', error => {
        pageErrors.push(error.stack || error.message || String(error));
      });

      page.on('response', response => {
        let url;
        try {
          url = new URL(response.url());
        } catch {
          return;
        }
        if (url.origin !== TARGET.origin || response.status() < 400) return;

        const type = response.request().resourceType();
        if (['document', 'script', 'stylesheet', 'image', 'font'].includes(type)) {
          failedAssets.push(type + ' HTTP ' + response.status() + ' ' + url.pathname + url.search);
        }
      });

      page.on('requestfailed', request => {
        let url;
        try {
          url = new URL(request.url());
        } catch {
          return;
        }
        if (url.origin !== TARGET.origin) return;

        const type = request.resourceType();
        if (['document', 'script', 'stylesheet', 'image', 'font'].includes(type)) {
          failedAssets.push(type + ' request failed ' + url.pathname + ': ' +
            (request.failure()?.errorText || 'unknown network error'));
        }
      });

      let pageUrl = TARGET.href;
      let navigationError = null;
      let metrics = null;

      try {
        const response = await page.goto(pageUrl, {
          waitUntil: 'domcontentloaded',
          timeout: 45000
        });

        if (!response || !response.ok()) {
          navigationError = 'Homepage navigation did not return a successful HTTP response.';
        }

        await page.locator('#site-header').waitFor({ state: 'visible', timeout: 15000 });
        await page.waitForTimeout(1800);

        metrics = await page.evaluate(() => {
          const root = document.documentElement;
          const header = document.getElementById('site-header');
          const loginForm = document.getElementById('login-form');
          const overflowElements = Array.from(document.querySelectorAll('body *'))
            .filter(element => {
              const rect = element.getBoundingClientRect();
              const style = getComputedStyle(element);
              return rect.width > 0 &&
                rect.height > 0 &&
                style.display !== 'none' &&
                style.visibility !== 'hidden' &&
                style.position !== 'fixed' &&
                rect.right > window.innerWidth + 8;
            })
            .slice(0, 8)
            .map(element => ({
              tag: element.tagName.toLowerCase(),
              id: element.id || '',
              className: typeof element.className === 'string' ? element.className.slice(0, 100) : '',
              right: Math.round(element.getBoundingClientRect().right),
              width: Math.round(element.getBoundingClientRect().width)
            }));

          const localBrokenImages = Array.from(document.images)
            .filter(image => {
              const sourceAttribute = (image.getAttribute('src') || '').trim();
              const source = image.currentSrc || sourceAttribute;
              const style = getComputedStyle(image);
              if (!source || !image.complete || image.naturalWidth !== 0) return false;
              if (style.display === 'none' || style.visibility === 'hidden' || !image.getClientRects().length) return false;
              try {
                return new URL(source, window.location.href).origin === window.location.origin;
              } catch {
                return false;
              }
            })
            .map(image => image.currentSrc || image.getAttribute('src'));

          return {
            url: window.location.href,
            viewportWidth: window.innerWidth,
            documentClientWidth: root.clientWidth,
            documentScrollWidth: root.scrollWidth,
            horizontalOverflow: Math.max(0, root.scrollWidth - root.clientWidth),
            headerVisible: !!header && !!(header.getClientRects().length),
            loginFormPresent: !!loginForm,
            visibleNavigationButtons: Array.from(document.querySelectorAll('#header-tabs-nav button'))
              .filter(button => button.getClientRects().length > 0).length,
            visibleImageCount: Array.from(document.images).filter(image => image.getClientRects().length > 0).length,
            localBrokenImages,
            overflowElements
          };
        });

        brokenImages.push(...metrics.localBrokenImages);
      } catch (error) {
        navigationError = error.stack || error.message || String(error);
      }

      const screenshotPath = path.join(OUTPUT_DIR, viewport.name + '.png');
      try {
        await page.screenshot({ path: screenshotPath, fullPage: false, animations: 'disabled' });
      } catch (error) {
        failures.push(viewport.name + ': screenshot failed — ' + error.message);
      }

      const result = {
        viewport,
        navigationError,
        metrics,
        pageErrors: summarizeList(pageErrors, 5),
        failedAssets: summarizeList([...new Set(failedAssets)], 12),
        screenshot: screenshotPath
      };
      results.push(result);

      if (navigationError) failures.push(viewport.name + ': ' + navigationError);
      if (metrics && !metrics.headerVisible) failures.push(viewport.name + ': #site-header is not visible.');
      if (metrics && !metrics.loginFormPresent) failures.push(viewport.name + ': expected login form is missing from the public page.');
      if (metrics && metrics.horizontalOverflow > 8) {
        failures.push(viewport.name + ': horizontal page overflow is ' +
          metrics.horizontalOverflow + 'px. Offenders: ' + JSON.stringify(metrics.overflowElements));
      }
      for (const error of pageErrors.slice(0, 5)) {
        failures.push(viewport.name + ': uncaught browser error — ' + error);
      }
      for (const asset of [...new Set(failedAssets)].slice(0, 12)) {
        failures.push(viewport.name + ': ' + asset);
      }
      for (const image of [...new Set(brokenImages)].slice(0, 8)) {
        failures.push(viewport.name + ': broken same-origin image — ' + image);
      }

      await context.close();
    }
  } finally {
    await browser.close();
  }

  const report = {
    target: TARGET.href,
    checkedAt: new Date().toISOString(),
    viewports: results,
    failures
  };

  const reportPath = path.join(OUTPUT_DIR, 'report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n', 'utf8');

  console.log('LDD responsive browser smoke');
  console.log(JSON.stringify({
    target: report.target,
    viewports: results.map(result => ({
      name: result.viewport.name,
      horizontalOverflow: result.metrics?.horizontalOverflow ?? null,
      pageErrors: result.pageErrors.length,
      failedAssets: result.failedAssets.length,
      brokenImages: result.metrics?.localBrokenImages.length ?? 0,
      screenshot: result.screenshot
    })),
    failures: failures.length,
    reportPath
  }, null, 2));

  if (failures.length) {
    console.error('\nBrowser smoke failures:\n- ' + failures.join('\n- '));
    process.exitCode = 1;
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
