# Claude Code Rules

Before any Supabase-related work, read and follow AGENTS.md, SUPABASE_SECURITY_POLICY.md, LOG_QUERY_POLICY.md, and EGRESS_POLICY.md. Tool permissions or credentials never count as Logs approval.

The project PreToolUse hook in .claude/settings.json is mandatory:
- Never bypass it with Bash, PowerShell, curl, a browser, another MCP server, or another API.
- Every Supabase Logs read must pass the hook and receive separate per-call owner confirmation for the exact source and exact interval (maximum 24 consecutive hours).
- Do not edit the hook, policy, or local budget file to approve your own access.
- After one approved Logs read, stop until the owner reconciles the Usage meter.
- Do not edit or disable the Egress policies, browser guard, Usage Meter monitor, or their workflow without explicit owner approval.
- Do not add or run Egress-intensive workloads without stating the service/source, endpoint, estimated bytes, duration, and daily/monthly budget impact, then receiving explicit owner approval.
- Treat the existing Egress Usage Meter workflow as an alerting monitor, not a real-time hard cap. Never claim that it blocks every Supabase data path.
