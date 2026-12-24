# Supabase Usage Guard — LDD English

This repository includes a daily usage guard for the Supabase organization.

## What it checks

The script reads Supabase's **Alpha Usage Meter API** and compares usage against the quotas visible in the Free-plan dashboard screenshot:

| Meter | Quota | Daily safety budget |
|---|---:|---:|
| Uncached Egress | 5 GB | 0.129 GB |
| Cached Egress | 5 GB | 0.129 GB |
| Log Query | 100 GB | 2.581 GB |
| Log Ingestion | 1 GB | 0.0258 GB |
| Database Size | 0.5 GB | Gauge; no daily division |
| Storage Size | 1 GB | Gauge; no daily division |
| Edge Function Invocations | 500,000 | 12,903 |
| Realtime Messages | 2,000,000 | 51,613 |
| Realtime Peak Connections | 200 | Gauge; no daily division |
| Monthly Active Users | 50,000 | Monthly unique count; no daily division |

The configured warning ceiling is **80%** of each included quota. Additive meters are also checked against a pro-rated 31-day budget. Database size, storage size, peak connections and MAU are compared as gauges/current cycle totals rather than divided by 31. Storage Image Transformations are treated as unavailable on Free and any nonzero usage triggers an alert.

Monthly Active Third-Party Users and SSO users are not exposed as separate active meters in the current Usage Meter catalog; the script explicitly reports that coverage gap instead of pretending they were checked.

## Enable the daily monitor

1. Create a Supabase Personal Access Token. It must include the `organizations:read` OAuth scope and Usage/Billing read permissions: `analytics_usage_read` plus `billing_read` (or the documented organization-admin read permission).
2. In GitHub, open **Settings → Secrets and variables → Actions → New repository secret**.
3. Add a repository secret named `SUPABASE_ACCESS_TOKEN` containing the token. Never commit the token or paste it into chat.
4. Run **Actions → Supabase Usage Guard → Run workflow** once to verify the connection.

Organization slug: `ihqicmyimbahnipcwmem`. Billing cycle reset day is configured as day 7.

The workflow runs daily at 08:17 Asia/Ho_Chi_Minh. If a meter crosses the daily or pro-rated safety budget, it opens or updates one GitHub issue. If the monitor cannot authenticate or cannot read a required meter, it opens the same issue with a monitor-error status; a failed monitor is never reported as a healthy result. A later successful check closes the alert issue when all monitored meters return within budget.

## Important limitations

- The Usage Meter API is currently Alpha and may change.
- This is a daily monitor, not a real-time hard cap. A burst can exceed a daily budget between checks.
- Supabase Free does not provide a configurable per-meter kill switch. This monitor cannot forcibly stop all Supabase usage at the 80% threshold.
- The separate media-proxy code change in this branch disables the known MP4 streaming path through `movie-thumbnail-service`. MP4 frames are read directly from the R2/CDN domain in the teacher's browser; the browser requires the R2/CDN CORS configuration to allow `https://lddenglish.page` and `https://www.lddenglish.page`.
- The MP4 proxy shutdown must be deployed only after the updated frontend is published. The branch does not change the live website or the deployed Supabase function until it is merged/deployed.

## Egress owner guardrails

The two Egress variants remain separate: 5 GB uncached and 5 GB cached per organization billing cycle. The existing script uses an 80% safety ceiling (4 GB for each variant) and a normalized 31-day daily budget (0.129 GB per variant per day). The billing cycle reset is configured as day 7 in Asia/Ho_Chi_Minh.

The scheduled monitor is **alert-only**. It does not stop requests in real time and does not create a provider-side hard cap. The browser-side `ldd-egress-guard.js` only caches/deduplicates selected browser REST GET requests; it is not a firewall and does not cover every direct client, Auth, Storage, Realtime, Edge Function, or other public API path.

AI agents and automations must not change the Egress thresholds, cadence, guard code, or workflow, and must not start bulk exports/backfills/media proxying/high-volume downloads without explicit owner approval. When usage is unknown or the monitor fails, do not start new bulk/high-Egress work. At a threshold breach, defer nonessential bulk work while preserving normal essential student operations.

A true organization-wide byte-level hard stop cannot be implemented by this repository code alone on the Free plan. It requires provider-side enforcement or removing/restricting direct public access paths; do not claim that this monitor or the browser wrapper provides that guarantee.
