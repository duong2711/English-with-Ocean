'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { chromium, firefox, webkit } = require('playwright');

const TARGET_URL = process.env.LDD_BROWSER_URL || 'https://lddenglish.page/';
const TARGET = new URL(TARGET_URL);
const ENGINE_NAME = process.env.LDD_BROWSER_ENGINE || 'chromium';
const BROWSER_ENGINES = { chromium, firefox, webkit };
const BROWSER_ENGINE = BROWSER_ENGINES[ENGINE_NAME];
if (!BROWSER_ENGINE) {
  throw new Error('Unsupported LDD_BROWSER_ENGINE: ' + ENGINE_NAME);
}
const OUTPUT_DIR = path.resolve(
  process.env.LDD_BROWSER_OUTPUT || path.join('artifacts', 'ldd-browser-smoke', ENGINE_NAME)
);

const VIEWPORTS = [
  { name: 'mobile-320', width: 320, height: 740 },
  { name: 'mobile-360', width: 360, height: 800 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'mobile-414', width: 414, height: 896 },
  { name: 'mobile-600', width: 600, height: 900 },
  { name: 'mobile-670', width: 670, height: 900 },
  { name: 'compact-desktop-671', width: 671, height: 900 },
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
  const browser = await BROWSER_ENGINE.launch({ headless: true });

  try {
    if (TARGET.hostname === '127.0.0.1') await require('../tests/ldd-study-browser.cjs')(browser, OUTPUT_DIR);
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
      let mobileOverlayChecks = null;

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

        if (viewport.width <= 600) {
          try {
            // The public smoke page is logged out, so expose the real account
            // controls temporarily and exercise their actual click handlers.
            await page.evaluate(() => {
              const accountArea = document.getElementById('account-area');
              const burger = document.getElementById('account-burger');
              const trigger = document.getElementById('account-trigger');
              if (accountArea) accountArea.style.setProperty('display', 'flex', 'important');
              if (burger) burger.style.setProperty('display', 'flex', 'important');
              if (trigger) trigger.style.setProperty('display', 'none', 'important');
            });

            await page.locator('#account-burger').waitFor({ state: 'visible', timeout: 8000 });
            await page.locator('#account-burger').click({ force: true });
            await page.waitForFunction(() => {
              const menu = document.getElementById('account-menu');
              return menu && menu.classList.contains('open');
            }, null, { timeout: 8000 });
            await page.waitForTimeout(450);

            const accountMenuState = await page.evaluate(() => {
              const menu = document.getElementById('account-menu');
              const burger = document.getElementById('account-burger');
              const nav = document.getElementById('header-tabs-nav');
              const menuRect = menu.getBoundingClientRect();
              const burgerRect = burger.getBoundingClientRect();
              const navRect = nav.getBoundingClientRect();
              const overlapLeft = Math.max(menuRect.left, navRect.left);
              const overlapRight = Math.min(menuRect.right, navRect.right);
              const overlapTop = Math.max(menuRect.top, navRect.top);
              const overlapBottom = Math.min(menuRect.bottom, navRect.bottom);
              const hasOverlap = overlapRight > overlapLeft && overlapBottom > overlapTop;
              let navOverlapHitBelongsToMenu = true;
              if (hasOverlap) {
                const hit = document.elementFromPoint(
                  (overlapLeft + overlapRight) / 2,
                  (overlapTop + overlapBottom) / 2
                );
                navOverlapHitBelongsToMenu = !!hit && menu.contains(hit);
              }
              return {
                menuIsBodyChild: menu.parentElement === document.body,
                menuIsOpen: menu.classList.contains('open'),
                bodyOpenClass: document.body.classList.contains('ldd-account-menu-open'),
                ariaHidden: menu.getAttribute('aria-hidden'),
                menuDisplay: getComputedStyle(menu).display,
                menuPosition: getComputedStyle(menu).position,
                menuZIndex: getComputedStyle(menu).zIndex,
                menuTop: menuRect.top,
                burgerBottom: burgerRect.bottom,
                menuAnchoredToBurger: Math.abs(menuRect.top - (burgerRect.bottom + 8)) <= 2,
                navOverlap: hasOverlap,
                navOverlapHitBelongsToMenu
              };
            });

            if (!accountMenuState.menuIsBodyChild) {
              failures.push(viewport.name + ': account menu is still nested inside the header instead of body.');
            }
            if (!accountMenuState.menuIsOpen || accountMenuState.menuDisplay === 'none') {
              failures.push(viewport.name + ': account menu did not open.');
            }
            if (!accountMenuState.bodyOpenClass || accountMenuState.ariaHidden !== 'false') {
              failures.push(viewport.name + ': account menu fallback state did not synchronize.');
            }
            if (accountMenuState.menuPosition !== 'fixed' ||
                Number(accountMenuState.menuZIndex) < 2147483647) {
              failures.push(viewport.name + ': account menu is not on the top fixed layer.');
            }
            if (!accountMenuState.menuAnchoredToBurger) {
              failures.push(viewport.name + ': account menu is not positioned below the visible burger.');
            }
            if (accountMenuState.navOverlap && !accountMenuState.navOverlapHitBelongsToMenu) {
              failures.push(viewport.name + ': navigation wins hit-testing where it overlaps the account menu.');
            }

            // Keyboard users can close the account menu and return to the opener.
            await page.keyboard.press('Escape');
            await page.waitForFunction(() => {
              const menu = document.getElementById('account-menu');
              return !!menu && !menu.classList.contains('open');
            }, null, { timeout: 5000 });
            const escapeFocusId = await page.evaluate(() => document.activeElement && document.activeElement.id);
            if (escapeFocusId !== 'account-burger') {
              failures.push(viewport.name + ': Escape did not restore focus to the account menu opener.');
            }

            // Quick lookup now belongs to the signed-in app bundle. The public
            // smoke page is intentionally logged out, so reveal #inside as the
            // authenticated view would after successful login and let the real
            // LDDLazy observer load the app bundle before testing the overlay.
            await page.evaluate(() => {
              const inside = document.getElementById('inside');
              if (!inside) throw new Error('Signed-in app container #inside is missing.');
              inside.style.setProperty('display', 'block', 'important');
            });
            await page.evaluate(async () => {
              if (!window.LDDLazy || typeof window.LDDLazy.load !== 'function') {
                throw new Error('Lazy asset loader is not available.');
              }
              window.LDDLazy.load('app');
            });
            await page.locator('#ldd-quick-lookup-trigger').waitFor({ state: 'visible', timeout: 15000 });
            // The trigger is injected by the lazy JS bundle before the companion
            // stylesheet necessarily finishes downloading. Wait for that exact CSS
            // resource (not the unrelated module/CDN work in the whole app bundle)
            // before asserting the overlay's computed stacking layer in Firefox.
            await page.waitForFunction(() => {
              const link = document.getElementById('ldd-quick-lookup-style');
              return !!(link && link.sheet);
            }, null, { timeout: 15000 });
            // The lazy app bundle also installs the logged-out visibility guard.
            // Verify the real public state before simulating a signed-in header.
            // Only the isolated test page changes. Keep private panels inert.
            await page.waitForFunction(() => {
              const header = document.getElementById('site-header');
              return document.body.classList.contains('ldd-auth-logged-out') &&
                header?.inert && document.getElementById('inside')?.inert;
            }, null, { timeout: 15000 });
            await page.evaluate(() => {
              const header = document.getElementById('site-header');
              header.inert = false;
              header.setAttribute('aria-hidden', 'false');
              for (const [name, value] of Object.entries({
                display: 'flex', visibility: 'visible', 'pointer-events': 'auto'
              })) header.style.setProperty(name, value, 'important');
              const nav = document.getElementById('header-tabs-nav');
              nav.inert = false;
              nav.setAttribute('aria-hidden', 'false');
              nav.style.setProperty('display', 'flex', 'important');
              nav.style.setProperty('visibility', 'visible', 'important');
              nav.style.setProperty('pointer-events', 'auto', 'important');
            });
            await page.locator('#ldd-quick-lookup-trigger').click({ timeout: 8000 });
            await page.waitForFunction(() => {
              const overlay = document.getElementById('ldd-quick-lookup-overlay');
              return overlay && !overlay.hidden;
            }, null, { timeout: 8000 });

            const quickLookupState = await page.evaluate(() => {
              const overlay = document.getElementById('ldd-quick-lookup-overlay');
              const dialog = overlay.querySelector('.ldd-quick-lookup-dialog');
              const nav = document.getElementById('header-tabs-nav');
              const navRect = nav.getBoundingClientRect();
              const hit = document.elementFromPoint(
                Math.max(1, Math.min(window.innerWidth - 2, navRect.left + navRect.width / 2)),
                Math.max(1, Math.min(window.innerHeight - 2, navRect.top + navRect.height / 2))
              );
              return {
                overlayIsBodyChild: overlay.parentElement === document.body,
                overlayPosition: getComputedStyle(overlay).position,
                overlayZIndex: getComputedStyle(overlay).zIndex,
                dialogPosition: getComputedStyle(dialog).position,
                dialogZIndex: getComputedStyle(dialog).zIndex,
                overlayCoversNavigation: !!hit && overlay.contains(hit)
              };
            });

            if (!quickLookupState.overlayIsBodyChild ||
                quickLookupState.overlayPosition !== 'fixed' ||
                Number(quickLookupState.overlayZIndex) < 2147483647) {
              failures.push(viewport.name + ': quick lookup overlay is not on the top fixed layer.');
            }
            if (Number(quickLookupState.dialogZIndex) < 1 ||
                !quickLookupState.overlayCoversNavigation) {
              failures.push(viewport.name + ': quick lookup dialog/overlay is behind the navigation.');
            }

            mobileOverlayChecks = { accountMenu: accountMenuState, quickLookup: quickLookupState };
            const closeLookup = page.locator('.ldd-quick-lookup-close');
            if (await closeLookup.count()) await closeLookup.click({ force: true });
          } catch (error) {
            let diagnostics = null;
            try {
              diagnostics = await page.evaluate(() => {
                const trigger = document.getElementById('ldd-quick-lookup-trigger');
                const overlay = document.getElementById('ldd-quick-lookup-overlay');
                if (!trigger) return { triggerPresent: false, overlayPresent: !!overlay };
                const rect = trigger.getBoundingClientRect();
                const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
                const triggerStyle = getComputedStyle(trigger);
                return {
                  triggerPresent: true,
                  triggerConnected: trigger.isConnected,
                  triggerDisplay: triggerStyle.display,
                  triggerVisibility: triggerStyle.visibility,
                  triggerPointerEvents: triggerStyle.pointerEvents,
                  triggerRect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
                  hitTarget: hit ? { tag: hit.tagName, id: hit.id, className: String(hit.className || '') } : null,
                  hitIsTrigger: hit === trigger || !!(hit && trigger.contains(hit)),
                  overlayPresent: !!overlay,
                  overlayHidden: overlay ? overlay.hidden : null,
                  bodyClasses: document.body.className
                };
              });
            } catch (diagnosticError) {
              diagnostics = { diagnosticError: diagnosticError.message || String(diagnosticError) };
            }
            failures.push(viewport.name + ': mobile overlay interaction failed — ' +
              (error.stack || error.message || String(error)) + ' | diagnostics=' + JSON.stringify(diagnostics));
          }
        }

        metrics = await page.evaluate(() => {
          const root = document.documentElement;
          const header = document.getElementById('site-header');
          const loginForm = document.getElementById('login-form');
          const nav = document.getElementById('header-tabs-nav');
          const headerRect = header && header.getBoundingClientRect();
          const navRect = nav && nav.getBoundingClientRect();
          const tabletNavigationLayout = window.innerWidth >= 768 && window.innerWidth <= 1024 &&
            headerRect && navRect && nav && nav.getClientRects().length ? {
              navPosition: getComputedStyle(nav).position,
              headerBottom: Math.round(headerRect.bottom),
              navTop: Math.round(navRect.top),
              navHeight: Math.round(navRect.height),
              navWidth: Math.round(navRect.width),
              viewportWidth: window.innerWidth
            } : null;
          const pill = nav && nav.querySelector('.ldd-lx-pill.is-ready');
          const activeNavButton = nav && nav.querySelector(
            ':scope > .header-tab-btn.active, :scope > .header-tab-dropdown > .header-tab-btn.active'
          );
          let navigationPillAlignment = null;
          if (pill && activeNavButton && activeNavButton.getClientRects().length) {
            const pillRect = pill.getBoundingClientRect();
            const buttonRect = activeNavButton.getBoundingClientRect();
            navigationPillAlignment = {
              horizontalOffset: Math.round(Math.abs(pillRect.left - buttonRect.left) * 100) / 100,
              widthDelta: Math.round(Math.abs(pillRect.width - buttonRect.width) * 100) / 100,
              verticalCenterOffset: Math.round(Math.abs(
                (pillRect.top + pillRect.height / 2) - (buttonRect.top + buttonRect.height / 2)
              ) * 100) / 100
            };
          }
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
            navigationPillAlignment,
            tabletNavigationLayout,
            visibleImageCount: Array.from(document.images).filter(image => image.getClientRects().length > 0).length,
            localBrokenImages,
            overflowElements
          };
        });

        if (metrics && mobileOverlayChecks) metrics.mobileOverlayChecks = mobileOverlayChecks;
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
        mobileOverlayChecks,
        screenshot: screenshotPath
      };
      results.push(result);

      if (navigationError) failures.push(viewport.name + ': ' + navigationError);
      if (metrics && !metrics.headerVisible) failures.push(viewport.name + ': #site-header is not visible.');
      if (metrics && metrics.tabletNavigationLayout) {
        const tablet = metrics.tabletNavigationLayout;
        if (tablet.navPosition !== 'fixed' ||
            Math.abs(tablet.navTop - tablet.headerBottom) > 2 ||
            tablet.navHeight < 48 ||
            tablet.navWidth < tablet.viewportWidth - 2) {
          failures.push(viewport.name + ': tablet navigation is not in its own full-width row — ' +
            JSON.stringify(tablet));
        }
      }
      if (metrics && metrics.navigationPillAlignment &&
          (metrics.navigationPillAlignment.horizontalOffset > 3 ||
           metrics.navigationPillAlignment.widthDelta > 3 ||
           metrics.navigationPillAlignment.verticalCenterOffset > 3)) {
        failures.push(viewport.name + ': sliding tab pill is misaligned — ' +
          JSON.stringify(metrics.navigationPillAlignment));
      }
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
    engine: ENGINE_NAME,
    checkedAt: new Date().toISOString(),
    viewports: results,
    failures
  };

  const reportPath = path.join(OUTPUT_DIR, 'report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n', 'utf8');

  console.log('LDD responsive browser smoke');
  console.log(JSON.stringify({
    target: report.target,
    engine: report.engine,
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
