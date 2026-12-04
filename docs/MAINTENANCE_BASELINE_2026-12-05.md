# LDD English — Maintenance Baseline (2026-12-05)

## Scope

This is a read-only baseline of the repository and deployment structure. It does not change application behavior, user data, Supabase policies, or storage.

Repository: duong2711/English-with-Ocean  
Production domain: lddenglish.page  
Audited default-branch commit: b5ac898510d4f70e7f0298014318f992bbe1a4a1

## Repository snapshot

- 1,515 tracked tree entries: 1,396 files and 119 directories.
- 1,101 WebP images are stored under the asset tree.
- 199 files are directly in the repository root; this makes navigation and ownership harder than necessary.
- The largest application files include index.html (about 706 KB) and scriptphonetics.js (about 1.99 MB).
- The repository contains 12 GitHub Actions workflows and 21 test files.
- No root package.json or package lockfile was found in the audited tree. The site is currently structured as a static HTML/CSS/JavaScript application with separate test workflows.

## Existing quality controls

The repository already contains useful targeted checks, including:

- Semantic theme and color-contrast contracts.
- Grade 7 exam content and interaction contracts.
- Film timing and responsive-layout checks.
- Speaking-lab Python compilation and unit tests.
- News content, writing, annotation, and navigation regression tests.

These checks are valuable but are distributed among separate workflows. There is not yet one lightweight check that verifies that every same-origin script, stylesheet, image, media file, and CSS url()/@import reference used by the homepage exists in the repository and is reachable on the production host.

## Findings and cleanup policy

1. Keep the existing static-site deployment model for now. A framework migration is not justified by the audit alone.
2. Do not move or rename the root-level files in bulk. The HTML page, bootstrap loader, CSS, data files, and feature modules refer to one another by path and cache-busting query string.
3. Treat the large bootstrap/application files as separate refactoring projects. Extract one coherent feature at a time, preserve its public interface, and add a regression test before moving it.
4. Preview pages, demos, temporary folders, old SQL scripts, and duplicated-looking modules are cleanup candidates only. Do not delete them until references, deployment use, and historical migration purpose are checked.
5. Treat client-side confirmation prompts as user-interface friction only, never as authorization. Sensitive changes must be protected by database RLS or server-side authorization.
6. Database performance and security advisories need table/function-by-function review. A warning does not by itself prove a vulnerability or justify changing a live policy.

## Naming and architecture conventions for future changes

- Use lowercase kebab-case for folders and standalone feature files: feature-name.js, feature-name.css.
- Use one feature prefix consistently; avoid introducing multiple names for the same feature.
- Use descriptive component names that identify their role, not their visual color or temporary release date.
- Keep shared UI primitives in a shared layer; keep feature-specific behavior and styles inside the feature that owns them.
- Keep design tokens and theme mappings centralized. Components should consume semantic tokens rather than hard-code palette values.
- Keep data, rendering, state transitions, and external service calls separated where the existing architecture allows it.
- Preserve old file paths until all import, script-tag, stylesheet, SQL, and asset references have been migrated and checked.

## Verification introduced by this baseline

scripts/ldd-site-health-check.cjs provides two dependency-free checks:

- node scripts/ldd-site-health-check.cjs --local: verifies the local homepage's same-origin file references and recursively checks local CSS url() and @import references.
- node scripts/ldd-site-health-check.cjs --live: checks the production homepage and its same-origin static assets.

The production smoke check does not test login-only screens, third-party services, Supabase permissions, or every user interaction. Those require dedicated authenticated browser tests and server-side checks; they must not be inferred from an HTTP 200 response.

`scripts/ldd-browser-smoke.cjs` adds an unauthenticated Chromium smoke test at 360px, 768px, and 1440px. It checks the visible header and login shell, horizontal overflow, uncaught page errors, failed same-origin static resources, and broken same-origin images that are visible and have a real source. It records screenshots and viewport metrics as a seven-day GitHub Actions artifact. Pull requests and pushes test a temporary local preview of the exact commit; scheduled and manually dispatched runs test the production domain. This does not replace authenticated checks for learner/teacher workflows, purchases, assessments, or database authorization.

## Safe rollout rules

- Work on a dedicated branch.
- Keep main deployable.
- Make small, reviewable changes grouped by feature.
- Run the relevant existing contract tests plus the new asset-integrity check.
- Do not apply database migrations or storage deletions as part of a front-end cleanup.
- Do not merge a refactor while a required test is failing or has not run.
- Keep a before/after behavior checklist for navigation, learning, tests, audio, teacher tools, themes, shop, and games.
