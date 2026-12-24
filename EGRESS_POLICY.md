# LDD English — Supabase Egress Policy

Project constraint: Supabase Egress is a scarce resource. Protect the current owner-set budgets and do not trade reliability for unnecessary network traffic.

## Authoritative working budget

The current Free-plan organization quota is tracked as two separate meters:

| Meter | Included quota per billing cycle | Safety ceiling (80%) | 31-day daily safety budget |
|---|---:|---:|---:|
| Uncached Egress | 5 GB | 4 GB | 0.129 GB/day |
| Cached Egress | 5 GB | 4 GB | 0.129 GB/day |

- These quotas are organization-level, not per project.
- Cached and uncached Egress are separate meters. Never add their unused quotas together or use one meter's remaining amount to excuse the other.
- The billing cycle reset is configured as day 7 in Asia/Ho_Chi_Minh.
- The daily budget is a conservative 31-day pacing rule, not an additional monthly allowance.
- The 80% ceilings and daily pacing values are internal safety thresholds. They are not a configurable real-time stop supplied by Supabase.

## Owner approval gate

An AI agent or automation must not increase the permitted Egress workload, change the budgets, disable the guard, or start a high-volume operation without explicit approval from the project owner.

Before requesting approval, declare:
1. Supabase service and Egress meter involved (uncached or cached).
2. Exact endpoint, Edge Function, table, bucket, or workload.
3. Estimated response/download size in MB or GB and how that estimate was obtained.
4. Expected request count and duration.
5. Expected daily and billing-cycle impact, including current verified Usage Meter values if available.
6. Whether the work can be cached, paginated, moved to R2/B2/CDN, or deferred.

A general request to debug, optimize, or improve the website is not approval for bulk data transfer or an Egress-increasing change. If the estimate or current usage is unknown, do not start bulk work.

## Default rule

Use the browser first. Use Supabase only when data must be persisted, authenticated, or synchronized between devices/users.

## Preferred order

1. Pure UI, animation, countdowns, deterministic calculations → local JavaScript only.
2. Data already fetched in the current session → reuse/cache locally.
3. Data changed by the current user's action → update UI optimistically, then persist once.
4. Shared live state → one initial fetch + narrowly scoped Realtime subscription.
5. Periodic polling → last resort only, with a documented reason and a conservative interval.

## Never poll for

- animations or car/obstacle positions
- countdown clocks
- deterministic obstacle lanes
- tab/folder visual state
- 7/14-day reset deadlines after the deadline has already been fetched
- session presence when local auth storage/events are sufficient

## Realtime

- Subscribe only while the feature is active.
- Filter by the smallest available scope, e.g. `room_id` or the current user's rows.
- Unsubscribe when leaving the feature.
- Prefer one initial query followed by Realtime instead of repeated REST queries.
- Race tables are never cached because multiplayer state must stay live.

## REST GET caching

`ldd-egress-guard.js` provides short-lived in-memory caching and in-flight request deduplication for safe Supabase REST GET requests.

- Static content can have long TTLs.
- User progress uses short TTLs.
- Writes invalidate the cache for the affected table.
- Known UI change events invalidate related progress caches.
- A request can bypass the cache with `cache: 'no-store'` or header `x-ldd-fresh: 1` only when freshness is essential for correctness and the owner-approved workload stays within budget.
- Never use cache bypasses to perform bulk reads or repeated downloads.

## Writes

- Do not write animation/frame/timer state to Supabase.
- Batch or debounce repeated writes where correctness allows it.
- Do not re-fetch a full table immediately after a write when the UI can be updated from the known result.

## Query shape

- Select only columns that the current UI needs.
- Filter by `user_id`, `room_id`, grade, date, or other narrow keys whenever possible.
- Use bounded `limit` and keyset pagination for lists.
- Avoid downloading large JSON/content fields merely to compute a count if a smaller query or local known value is enough.
- Do not add unbounded `SELECT *`, bulk downloads, repeated full-table reads, or unbounded Edge Function responses.

## Media and large payloads

- Large images, audio, videos, and downloadable learning assets must stay on the approved Cloudflare R2 / Backblaze B2 / CDN path.
- Do not proxy or stream media through Supabase Edge Functions or Storage.
- Keep Supabase rows limited to metadata and URLs where possible.
- Thumbnail generation must read media from the approved object-storage/CDN source and must not return the original media through Supabase.

## Current high-impact optimizations

- Vocab Race: no 900ms REST room/player polling; initial fetch + scoped Realtime.
- THCS/THPT reset: no 30-second DB polling; next 7/14-day deadline is scheduled locally.
- Dashboard/Fast Progress: repeated identical REST reads are deduplicated/cached by Egress Guard.
- Static learning content receives longer cache TTLs than user progress.

## Usage monitoring and response

- `scripts/supabase-usage-guard.mjs` reads the Supabase Usage Meter API, not raw Logs. The workflow checks daily at 08:17 Asia/Ho_Chi_Minh.
- The monitor alerts on a daily budget breach, cycle-to-date budget pace breach, or 80% safety ceiling breach.
- The monitor is not a real-time kill switch. A daily report cannot prevent a burst between checks, and a browser-side fetch wrapper cannot stop direct clients, Auth, Storage, Realtime, Edge Functions, or every other public API path.
- If the monitor fails or the Usage Meter value is unavailable, treat the Egress budget as unknown and do not start new bulk/high-Egress work.
- When a daily safety budget or 80% cycle ceiling is exceeded, report it and stop/defer nonessential bulk work. Preserve normal student login, test submission, and small essential data operations unless the owner directs otherwise.
- Do not read Logs to investigate Egress without separate, exact approval under LOG_QUERY_POLICY.md.

## Protected controls

AI agents and automations must not change any of the following without explicit owner approval:
- the two 5 GB quotas, their separate treatment, or the 80% safety ceilings
- the 31-day daily budget basis or billing reset day
- the Usage Meter thresholds, organization identifier, token scopes, workflow schedule, or alert behavior
- `ldd-egress-guard.js`, this policy, or the Egress-related protection hooks

## Review rule

Before adding a new Supabase call, answer these questions:

1. Can this be computed locally?
2. Do we already have this data in memory?
3. Can an existing event update the UI instead of a re-fetch?
4. If synchronization is required, can Realtime replace polling?
5. Is the selected payload the minimum data needed?
6. What is the estimated byte volume and impact on today's and this billing cycle's Egress budget?

If an earlier local/cache/event option works, prefer it over another network request. If the Egress impact cannot be bounded, do not introduce the request without owner approval.
