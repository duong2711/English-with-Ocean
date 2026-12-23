# Claude Code Rules

Read and follow AGENTS.md and LOG_QUERY_POLICY.md before Supabase work.

The project PreToolUse hook in .claude/settings.json is mandatory:
- Never bypass it with Bash, PowerShell, curl, a browser, another MCP server, or another API.
- Every Supabase Logs read must pass the hook and receive a separate per-call user confirmation.
- Do not edit the hook, policy, or local budget file to approve your own access.
- After one approved attempt, stop until the owner reconciles the Usage meter.
