# LDD English — Supabase Logs Query Protection

## Limits

| Control | Limit |
|---|---:|
| Fixed five-day window | 16 GB |
| Supabase billing cycle | 100 GB |
| Billing cycle reset | Day 7, Asia/Ho_Chi_Minh |
| Default access | Deny |
| Approval | Explicit confirmation for each individual read |
| Maximum approved time window | 24 consecutive hours |
| After one read | Lock until Usage is reconciled |

Five-day windows are consecutive fixed windows anchored at 2026-12-23 00:00 Asia/Ho_Chi_Minh. They reset every five days. The monthly allowance follows the Supabase billing cycle, which resets on day 7.

## Initial lock

The latest Usage figure supplied for this organization was 144.73 GB in the current billing period, above the 100 GB monthly ceiling. The guard therefore starts locked for the current cycle. The next billing reset is 2027-01-07. With the chosen five-day anchor, a new five-day window also starts on that date.

## Cross-agent policy

- `SUPABASE_SECURITY_POLICY.md` is the canonical policy for every AI/agent and access route.
- Agent-specific instructions are provided for Codex/AGENTS, Claude, Gemini, GitHub Copilot, Cursor, Cline, Roo, Continue, Amazon Q, Windsurf, and Aider.
- Permission or possession of a token is not authorization.
- Each read requires an exact owner-approved source, filters, start timestamp, end timestamp, and duration; the absolute maximum is 24 consecutive hours.
- Existing long-running AI sessions must reload the canonical policy before any Supabase work. A repository update cannot retroactively update an already-running external session.

## Guard components

- AGENTS.md gives the deny-by-default rule to repository-aware AI agents.
- CLAUDE.md makes the rule explicit for Claude Code.
- .claude/settings.json runs a PreToolUse hook before Claude Code tool calls.
- scripts/log-query-guard.mjs detects Supabase Logs-reading calls and Supabase notebook runs (which may contain log cells), denies by default, requires a recent owner-verified budget snapshot and a GB reservation, restricts the query_logs MCP tool to explicit filtered windows of at most 24 consecutive hours, consumes the one-call ticket before asking the user, and blocks subsequent reads until reconciliation.
- The owner-only local state file is .claude/log-query-budget.local.json. It is ignored by Git and must never contain API tokens.

## Owner workflow when a read is genuinely necessary

1. Open Supabase Organization → Usage. Do not open Logs Explorer.
2. Check organization-level Logs Query usage and the current five-day period amount. Verify the current billing-cycle start.
3. If monthly usage is 100 GB or more, or five-day usage is 16 GB or more, do not authorize a read.
4. If both values are below the limits, create/update .claude/log-query-budget.local.json using .claude/log-query-budget.example.json. Set verifiedAt to the current time with the Vietnam offset, set exact billingCycleStart and fiveDayWindowStart, enter actual usage values, choose a conservative reservationGb, and set reconciliationRequired to false.
5. Claude Code will still ask for confirmation for that exact operation. Review the purpose, filter, time window, and reservation before approving.
6. After the one attempt, the guard locks again. Check Usage and reconcile actual GB before preparing another one-query approval.

## Critical limitation — strict GB ceiling

Supabase does not expose a reliable per-query scan-size preflight to this organization through the Usage Meter API available to us; the organization's Usage Meter endpoint returned HTTP 403 during setup. Therefore, reservationGb is an owner-entered reservation, not a provider-enforced maximum. A single approved query could scan more than its reservation before the meter updates.

For a mathematically strict 16 GB cap, all direct Supabase Logs permissions must remain revoked and reads must pass only through a provider-side gateway that owns the sole Logs-capable credential and enforces admission. The current connected tools cannot revoke existing PATs, disable owner Dashboard access, or install that gateway without additional account-side credential and permission changes. Until provider-side access is locked, the only absolute guarantee is to keep all Logs reads denied.

## What this policy does not disable

This policy blocks reading/querying Logs. It does not disable normal log generation (Logs Ingest), Edge Functions, Auth, database operations, student learning flows, or website functionality.
