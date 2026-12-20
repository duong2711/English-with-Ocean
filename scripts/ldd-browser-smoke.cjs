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


async function measureStudyStreakLayout(page, viewportWidth) {
  return page.evaluate((width) => {
    let home = document.getElementById('tab-trang-chu');
    let createdHome = false;
    if (!home) {
      home = document.createElement('div');
      home.id = 'tab-trang-chu';
      document.body.appendChild(home);
      createdHome = true;
    }
    const oldDisplay = home.style.getPropertyValue('display');
    const oldDisplayPriority = home.style.getPropertyPriority('display');
    const oldVisibility = home.style.getPropertyValue('visibility');
    const oldVisibilityPriority = home.style.getPropertyPriority('visibility');
    home.style.setProperty('display', 'block', 'important');
    home.style.setProperty('visibility', 'visible', 'important');

    const containerWidth = Math.max(240, Math.min(width - 32, 1100));
    const host = document.createElement('div');
    host.className = 'ldd-today-shell';
    host.style.cssText = [
      'position:fixed',
      'left:0',
      'top:0',
      'z-index:-1',
      'visibility:hidden',
      'pointer-events:none',
      'box-sizing:border-box',
      'padding:0',
      'margin:0',
      'width:' + containerWidth + 'px',
      'max-width:' + containerWidth + 'px',
      'container-name:ldd-today',
      'container-type:inline-size'
    ].join(';');

    const week = document.createElement('section');
    week.className = 'ldd-study-week';
    const layout = document.createElement('div');
    layout.className = 'ldd-study-week-layout';
    const activity = document.createElement('div');
    activity.className = 'ldd-study-week-activity';
    const days = document.createElement('div');
    days.className = 'ldd-study-days';
    for (let i = 0; i < 7; i++) {
      const cell = document.createElement('span');
      cell.innerHTML = '<b aria-hidden="true">✓</b><small>' + ['T2','T3','T4','T5','T6','T7','Nay'][i] + '</small>';
      days.appendChild(cell);
    }
    const hint = document.createElement('p');
    hint.className = 'ldd-study-streak-hint';
    hint.textContent = 'Hoàn thành ít nhất một hoạt động mỗi ngày.';
    activity.append(days, hint);

    const head = document.createElement('div');
    head.className = 'ldd-study-streak-head';
    const value = document.createElement('span');
    value.className = 'ldd-study-streak-value';
    const number = document.createElement('strong');
    number.className = 'ldd-study-streak-number';
    number.textContent = '9999';
    const flame = document.createElement('span');
    flame.className = 'ldd-study-streak-flame';
    flame.setAttribute('aria-hidden', 'true');
    flame.style.transform = 'scale(1.15)';
    flame.innerHTML = '<svg viewBox="0 0 120 144"><path d="M60 138 C30 120 18 80 60 8 C96 60 104 116 60 138Z" fill="#f46b27"/></svg>';
    value.append(number, flame);
    const label = document.createElement('span');
    label.className = 'ldd-study-streak-label';
    label.textContent = 'day streak!';
    head.append(value,label);
    layout.append(activity,head);
    week.append(layout);
    host.append(week);
    home.append(host);

    const rect = element => {
      const r = element.getBoundingClientRect();
      return { left:r.left, right:r.right, top:r.top, bottom:r.bottom, width:r.width, height:r.height };
    };
    const h = rect(head), v = rect(value), n = rect(number), f = rect(flame), l = rect(label);
    const overlapX = Math.min(n.right,f.right) - Math.max(n.left,f.left);
    const overlapY = Math.min(n.bottom,f.bottom) - Math.max(n.top,f.top);
    const intersects = overlapX > 0.5 && overlapY > 0.5;
    const result = {
      containerWidth,
      headWidth: Math.round(h.width * 100) / 100,
      valueWidth: Math.round(v.width * 100) / 100,
      numberRight: Math.round(n.right * 100) / 100,
      flameLeft: Math.round(f.left * 100) / 100,
      numberFlameGap: Math.round((f.left - n.right) * 100) / 100,
      numberFlameOverlap: intersects,
      verticalCenterDelta: Math.round(Math.abs((n.top+n.height/2)-(f.top+f.height/2)) * 100) / 100,
      valueInsideHead: v.left >= h.left - 1 && v.right <= h.right + 1,
      captionBelowValue: l.top >= v.bottom - 1,
      captionOverlapsValue: Math.min(l.bottom,v.bottom) > Math.max(l.top,v.top) + .5,
      numberHeight: Math.round(n.height * 100) / 100,
      flameHeight: Math.round(f.height * 100) / 100
    };

    host.remove();
    if (oldDisplay) home.style.setProperty('display',oldDisplay,oldDisplayPriority);
    else home.style.removeProperty('display');
    if (oldVisibility) home.style.setProperty('visibility',oldVisibility,oldVisibilityPriority);
    else home.style.removeProperty('visibility');
    if (createdHome) home.remove();
    return result;
  }, viewportWidth);
}

function summarizeList(values, max = 8) {
  return values.slice(0, max).map(value => String(value));
}

async function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const failures = [];
  const results = [];
  const browser = await BROWSER_ENGINE.launch({ headless: true });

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

            await page.locator('#ldd-quick-lookup-trigger').waitFor({ state: 'visible', timeout: 8000 });
            await page.locator('#ldd-quick-lookup-trigger').click({ force: true });
            await page.waitForFunction(() => {
              const overlay = document.getElementById('ldd-quick-lookup-overlay');
              return overlay && !overlay.hidden;
            }, { timeout: 8000 });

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
            failures.push(viewport.name + ': mobile overlay interaction failed — ' +
              (error.stack || error.message || String(error)));
          }
        }

        const studyStreakLayout = await measureStudyStreakLayout(page, viewport.width);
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

        metrics.studyStreakLayout = studyStreakLayout;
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
      if (metrics && metrics.studyStreakLayout) {
        const streak = metrics.studyStreakLayout;
        if (streak.numberFlameOverlap || streak.numberFlameGap < 2) {
          failures.push(viewport.name + ': streak count overlaps the flame or has insufficient gap — ' + JSON.stringify(streak));
        }
        if (streak.verticalCenterDelta > 10) {
          failures.push(viewport.name + ': streak count and flame are vertically misaligned — ' + JSON.stringify(streak));
        }
        if (!streak.valueInsideHead || !streak.captionBelowValue || streak.captionOverlapsValue) {
          failures.push(viewport.name + ': streak count/flame/caption do not fit their layout — ' + JSON.stringify(streak));
        }
      } else {
        failures.push(viewport.name + ': streak responsive geometry probe did not run.');
      }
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
      streakLayout: result.metrics?.studyStreakLayout ?? null,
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
