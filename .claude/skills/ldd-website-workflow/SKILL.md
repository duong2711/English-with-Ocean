---
name: ldd-website-workflow
description: Use whenever working in the LDD English website repository, including feature requests, UI fixes, bugs, responsive behavior, performance, SEO, security, learning content, media, teacher/student areas, or release validation.
---

# LDD English website workflow

Apply before any substantial repository change.

1. Read `references/PROJECT-CONTEXT.md` before security, data, authentication, API, media-transfer, or configuration work.
2. Inspect exact files, current behavior, CSS/JS load order, and nearby tests before editing. This is a large static JavaScript/CSS site; do not assume a framework.
3. Route to focused skills:
   - visual/responsive/theme/accessibility/interaction → `ui-ux-pro-max`
   - frontend art direction/public pages/content composition → `design-taste-frontend`
   - coding-agent Skill work → `agent-skills-authoring`
   - Supabase work → first read canonical project policy files and the installed Supabase Skill.
4. Make one bounded change per PR. Prefer minimal, reversible patches.
5. Run relevant tests and report only checks actually run. Review for unrelated edits and stale cache-busting params.

## Non-negotiable Supabase rules
- Never read, search, query, export, tail, or inspect Supabase Logs without explicit owner approval for that exact operation. Debugging requests are not approval.
- Project policy records 144.73 GB in the cycle against a 100 GB ceiling and locks Logs reads; next reset recorded as 2027-01-07. Do not attempt a Logs read through any route.
- Keep Free Egress meters separate: 5 GB cached and 5 GB uncached per organization cycle; internal ceilings are 4 GB each; daily pacing is 0.129 GB per meter/day. Do not increase quotas, change cadence, or weaken guards.
- No bulk exports/backfills, media proxying, large reports, unbounded reads, or aggressive polling without a workload-specific size/duration/budget estimate and explicit owner approval.
- Keep large media on approved R2/B2/CDN paths; do not use Supabase as a media CDN.
- Do not edit protected policy/guard files without explicit owner approval. Preserve student login, exam submission, and essential small CRUD.

## Delivery discipline
- Separate completed work from proposed work.
- Identity SEO pages, structured data, sitemap update, and regression tests were already merged in PR #130 (2026-12-25). Inspect existing work before touching SEO.
- Record reputable sources for learning materials; never invent textbook provenance.
- Keep visual changes away from Auth/RLS/schema/student data.
