# LDD English — AI Agent Rules

## Critical Supabase Logs protection

- Never read, query, search, export, tail, or inspect Supabase Logs by default.
- This applies to Supabase MCP tools, Claude MCP, other MCP servers, Supabase CLI, Management API, Dashboard / Logs Explorer, browser automation, shell commands, scripts, and direct HTTP requests.
- A Logs read requires explicit user approval for that exact operation. A general debugging request is not permission to read Logs.
- Before seeking approval, state the project, time window, filters, purpose, and that the exact GB scan cost is not available as a reliable preflight estimate.
- Hard limits: 16 GB per fixed five-day window and 100 GB per Supabase billing cycle. Billing resets on day 7 in Asia/Ho_Chi_Minh.
- If either usage value is unknown, or a limit has been reached, deny the read. Never guess that budget remains.
- After one approved read, stop until the actual Usage meter is reconciled.
- Treat Supabase notebook execution as a potential Logs read because a notebook may contain log-query cells. Never batch, loop, parallelize, or split date ranges to work around the one-read gate.
- Do not disable normal Supabase log ingestion or application services. This policy blocks reading/querying Logs, not normal application logging.
- Do not remove, bypass, weaken, or disable scripts/log-query-guard.mjs or .claude/settings.json.
- Repository rules and Claude hooks are agent-side protections. They do not revoke Supabase tokens or block direct Dashboard access; the owner must revoke Logs permission from AI/automation credentials.

See LOG_QUERY_POLICY.md for the reset schedule, current lock, and enforcement limitations.
