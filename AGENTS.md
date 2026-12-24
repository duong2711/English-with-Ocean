# Mandatory cross-agent Supabase policy

Before any Supabase-related task or tool call, every AI/agent must read `SUPABASE_SECURITY_POLICY.md` and `LOG_QUERY_POLICY.md`. Tool permission, credentials, or an authenticated session are never Logs approval. The policy applies to all agents and routes, not just Claude Code.

# LDD English — AI Agent Rules

## Critical Supabase Logs protection

- Never read, query, search, export, tail, or inspect Supabase Logs by default.
- This applies to Supabase MCP tools, Claude MCP, other MCP servers, Supabase CLI, Management API, Dashboard / Logs Explorer, browser automation, shell commands, scripts, and direct HTTP requests.
- A Logs read requires explicit user approval for that exact operation. A general debugging request is not permission to read Logs.
- Before seeking approval, state the project, exact source, exact start/end timestamps in Asia/Ho_Chi_Minh, filters, purpose, and that the exact GB scan cost is not available as a reliable preflight estimate.
- Hard limits: 16 GB per fixed five-day window and 100 GB per Supabase billing cycle. Billing resets on day 7 in Asia/Ho_Chi_Minh.
- The maximum approved Logs time window is 24 consecutive hours. Never widen, split, chain, or continue beyond the approved interval without renewed approval.
- If either usage value is unknown, or a limit has been reached, deny the read. Never guess that budget remains.
- After one approved read, stop until the actual Usage meter is reconciled.
- Treat Supabase notebook execution as a potential Logs read because a notebook may contain log-query cells. Never batch, loop, parallelize, or split date ranges to work around the one-read gate.
- Do not disable normal Supabase log ingestion or application services. This policy blocks reading/querying Logs, not normal application logging.
- Do not remove, bypass, weaken, or disable scripts/log-query-guard.mjs or .claude/settings.json.

## Critical Supabase Egress protection

- Treat the Egress limits in EGRESS_POLICY.md as protected owner-set budgets, not targets that agents may raise.
- Current Free-plan working quotas: 5 GB uncached Egress and 5 GB cached Egress per organization billing cycle. Keep the two meters separate; never combine them into one interchangeable pool.
- Safety ceiling: 80% of each quota (4 GB uncached and 4 GB cached). The normalized 31-day daily safety budget is 0.129 GB per meter per day. Billing-cycle reset is configured as day 7 in Asia/Ho_Chi_Minh.
- Never increase the quota, 80% ceiling, daily budget, billing-cycle reset, monitor cadence, or permitted workload without explicit approval from the owner.
- Before adding or running a bulk export, backfill, media proxy/stream, thumbnail batch, large report, unbounded database read, aggressive polling loop, or other Egress-intensive task, state the Supabase service/source, endpoint or function, estimated response volume, expected duration, and impact against both the daily and billing-cycle budgets. Wait for explicit owner approval for that specific workload.
- Never use Supabase as a media CDN. Keep large images, audio, and video on the approved R2/B2/CDN path. Do not route them through Supabase Storage or Edge Functions as a workaround.
- Prefer local computation, existing in-memory data, short-lived cache, narrow selects, bounded pagination, one fetch plus scoped Realtime, and deduplicated requests. Do not use SELECT * or unbounded result sets where a smaller payload will work.
- Do not add polling, retries, downloads, cache bypasses, or extra refreshes without a demonstrated correctness need. Never bypass the Egress Guard with cache: 'no-store' or x-ldd-fresh for bulk activity.
- The existing daily Usage Meter workflow is a monitor and alert, not a real-time provider-side kill switch. If it fails or usage is unknown, do not start new bulk or high-Egress work. Do not claim that browser caching or the daily monitor can stop all traffic to the public Supabase API.
- When a daily safety budget or 80% cycle ceiling is exceeded, report it and stop/defer nonessential bulk work. Do not independently disable core student flows, authentication, test submission, or normal small CRUD operations.
- Do not modify, remove, bypass, or weaken EGRESS_POLICY.md, ldd-egress-guard.js, scripts/supabase-usage-guard.mjs, docs/SUPABASE_USAGE_GUARD.md, or .github/workflows/supabase-usage-guard.yml without explicit owner approval.
- Do not read Supabase Logs to investigate Egress unless the separate Logs approval process has been completed.

## Scope and enforcement

- Repository instructions and Claude Code hooks are agent-side protections. They do not revoke Supabase tokens, restrict owner Dashboard access, or create a provider-enforced byte cap.
- Never state that Egress is technically hard-blocked unless the provider-side and every public access path have actually been restricted and tested.
- If a requested safeguard cannot be enforced with the available account permissions, state the exact limitation and leave the risky path unchanged rather than pretending it is protected.

See LOG_QUERY_POLICY.md and EGRESS_POLICY.md for the detailed budgets, approval gates, and enforcement limitations.
