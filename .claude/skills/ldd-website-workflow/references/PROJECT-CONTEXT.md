# LDD English — backlog and guardrails

## Website backlog
- Theme consistency: readable, calm colors; avoid washed-out or excessively contrasting text.
- An unclear handwritten redesign phrase is intentionally not inferred.
- Combine news mascot and progress companion into one interactive theme-adaptive 3D character.
- Use sourced external imagery where needed; create LDD/theme-style decorative art where appropriate.
- Improve laptop/PC/tablet/iPhone layouts; prevent overflow, overlap, awkward wrapping, and unnecessary scroll; hide only nonessential mobile details.
- Complete the four skill-practice areas against learning objectives; curate reputable level-appropriate materials and record sources.
- Improve film controls/script/subtitles; reduce scrolling and eye movement; do not cover video; review Fresh Off the Boat timestamps and Vietnamese translations.
- Redesign podcast and phonetics thumbnails.
- Improve teacher UI density, hierarchy, spacing, and overlap.
- Improve loading order/cache and remove unjustified delays; preserve player position/state when returning within about five minutes where feasible.

## SEO already completed
Identity landing pages, structured data, sitemap update, and regression tests were merged through PR #130 on 2026-12-25. Verify live indexing separately; do not duplicate without an evidence-based gap.

## Supabase Logs — deny by default
- Never read/query/search/export/tail/inspect Logs without explicit owner approval for the exact operation. A generic debug request is not approval.
- Project policy records 144.73 GB billing-cycle usage against a 100 GB ceiling and locks reads. Its recorded next reset is 2027-01-07. Do not attempt Logs reads.
- If usage is missing/stale/unknown, deny. Approved range max 24 consecutive hours; after one read stop until Usage is reconciled.

## Supabase Egress
- Keep organization-level Free meters separate: 5 GB cached and 5 GB uncached per billing cycle.
- Internal ceilings: 4 GB each; pacing reference 0.129 GB per meter/day. These are not provider-enforced hard stops.
- Never raise quota/budgets, change cadence/reset, or weaken guards without explicit approval.
- No bulk exports/backfills, media proxy, unbounded reads, aggressive polling, or large downloads without a workload-specific estimate and explicit owner approval.
- Large media stays on approved R2/B2/CDN paths. Prefer local computation, in-memory reuse, bounded selects/pagination, scoped Realtime, caching, and deduplication.

## Protected files
Do not modify, delete, weaken, or bypass without owner approval:
`SUPABASE_SECURITY_POLICY.md`, `LOG_QUERY_POLICY.md`, `EGRESS_POLICY.md`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.windsurfrules`, `.aider.conf.yml`, `.claude/settings.json`, `scripts/log-query-guard.mjs`, `scripts/supabase-usage-guard.mjs`, `ldd-egress-guard.js`, and their protected workflows/docs.

## General
Do not touch Auth/RLS/schema/student data for visual-only work. Preserve login, exam submission, and essential small CRUD. Update CSS/JS cache-busting params when needed. Do not claim tests passed unless run.
