# LDD English — Mandatory Supabase Logs Access Policy

**Classification:** Critical security control  
**Authority:** Project owner only  
**Default:** DENY  
**Maximum per approved read:** 24 consecutive hours  
**Timezone for approval statements:** Asia/Ho_Chi_Minh

This policy applies to every human operator, AI model, coding assistant, agent, MCP server, plugin, automation, cron job, shell, script, notebook, browser session, API client, and future tool that can interact with LDD English or its Supabase organization.

Existing long-running AI sessions must reload this canonical policy before any Supabase task. A repository update cannot retroactively change a session that has already loaded old context or an external AI that does not load this repository.

## 1. Permission is not approval

Having a credential, role, token, API key, browser session, database permission, repository permission, or technical ability to read logs does **not** authorize a Logs Query.

No AI or automation may read Supabase Logs merely because:
- it has full or partial Supabase permissions;
- it can see a Management API token or authenticated Dashboard session;
- a debugging task would be easier with logs;
- another AI, developer, or previous task read logs;
- a tool exposes a `query_logs`, Logs Explorer, notebook, CLI, SQL, or HTTP operation.

Only explicit approval from the project owner for the exact proposed read authorizes that one operation. General requests such as "debug this", "investigate the issue", "fix Supabase", or "check what happened" are not Logs approval.

## 2. Required request before every read

Before attempting any Logs read, the AI must stop and present all of the following in the conversation:

1. **Project / organization:** exact Supabase project and organization.
2. **Purpose:** the specific incident or question that cannot be answered using Metrics, Reports, database health information, or other non-log sources.
3. **Log source:** exact source/type (for example Edge Function Logs or Postgres Logs).
4. **Filters:** exact function, endpoint, severity, event, user-independent identifiers, or SQL filter. Never include passwords, tokens, secrets, or unnecessary personal data.
5. **Start timestamp:** exact date and time with timezone.
6. **End timestamp:** exact date and time with timezone.
7. **Duration:** explicit number of minutes/hours, calculated from the two timestamps.
8. **Expected query scope:** exact query/tool operation and any known scan-size uncertainty.
9. **Budget status:** verified current five-day and billing-cycle Logs Query usage. If unknown, stale, or not owner-verified, deny the read.

The AI must wait for an unmistakable affirmative response from the project owner **after** this complete request is presented. A previous approval, inferred consent, silence, a reaction, or permission granted to the tool is not approval.

## 3. Hard time boundary

- One approval authorizes at most **24 consecutive hours**.
- The requested start and end timestamps must be explicit.
- End must be later than start.
- A range longer than 24 hours is always rejected.
- The AI must query only the approved source, filters, start, and end.
- No automatic widening, retries with a wider range, parallel queries, chained queries, pagination across time windows, or splitting a longer incident into smaller windows to bypass the 24-hour ceiling.
- A follow-up outside the approved interval is a new operation and requires a new full request and new owner approval.
- A newly requested read must not be used to continue a previously approved investigation unless the owner explicitly authorizes that new exact scope.
- One approval is single-use. It cannot be reused by another agent, tool, session, or automation.

Twenty-four hours is the absolute maximum, not the default. Use the shortest interval that can answer the specific question.

## 4. Deny-by-default routes

Do not read logs using any route without the exact approval above. This includes:
- Supabase Dashboard Logs Explorer, including Live mode;
- Supabase Management API or analytics log endpoints;
- Supabase MCP, third-party MCP, plugins, or connected tools;
- Supabase CLI, SQL/notebooks, shell scripts, curl, direct HTTP, SDKs, or browser automation;
- exported logs, copied log files, or a proxy that reads logs on the AI's behalf.

A proxy, gateway, human-operated tool, or another AI cannot be used to evade this policy.

## 5. Usage limits and reconciliation

The repository's current internal Logs Query limits remain:
- 16 GB per fixed five-day window;
- 100 GB per Supabase billing cycle;
- billing cycle reset configured as day 7 in Asia/Ho_Chi_Minh.

If either usage figure is at or above its limit, or either figure is missing, stale, or uncertain, all Logs reads are denied.

After one approved attempt:
- stop all further Logs reads;
- have the owner verify actual Usage Meter consumption;
- reconcile the one-use approval before a later request can be considered.

The estimated GB reservation is not a provider-enforced preflight cap. If a strict scan ceiling cannot be guaranteed, leave Logs access disabled.

## 6. Prefer non-log diagnostics

For normal operations, use Supabase Reports, Usage Meters, Metrics, database health indicators, application-level counters, and reproducible error reports. These do not grant permission to read raw Logs.

Do not read Logs merely to monitor Egress, Edge Function invocation counts, or general website health.

## 7. Credential and infrastructure rule

The safest enforcement is to **not give AI agents direct Logs-capable credentials or an owner-authenticated Supabase Dashboard session**.

- Keep Supabase Owner credentials, Management API tokens, and owner browser sessions under owner control.
- Revoke any Logs-capable credential or connection previously supplied to an AI/agent if it is not strictly required.
- AI agents may only submit structured requests to the staged gateway; they cannot approve requests or retrieve raw result payloads. The Cloudflare Worker remains deny-only until direct credentials are revoked, a strict provider-side scanned-bytes ceiling is verified, owner-controlled Cloudflare Access is configured, current Usage is reconciled, and the owner deploys/activates it. No agent may receive the gateway's Supabase credential.
- Do not treat a prompt, AGENTS.md, CODEOWNERS, or a Claude hook as a security boundary against an agent that has direct Owner credentials or can change repository/organization settings.

**Important limitation:** No repository instruction can technically force an arbitrary AI to obey when that AI is given direct Supabase Owner credentials, an owner Dashboard session, or equivalent unrestricted access. Such an identity can bypass any repository-side rule, create new credentials, or disable a local hook. To make the rule mandatory even for a noncompliant AI, the owner must not grant it those direct credentials; all AI access must be mediated by a restricted gateway, and GitHub/Supabase admin access must remain owner-only.

## 8. Required behavior when unsure

If any part of this policy, the scope, owner approval, Usage budget, or enforcement state is uncertain:
- do not read Logs;
- do not try a different tool or route;
- report the exact blocker;
- use non-log diagnostic sources where possible.

## 9. Protected policy files

The following files define or enforce this policy and must not be modified, deleted, weakened, or bypassed by AI/automation without explicit owner approval:

- `SUPABASE_SECURITY_POLICY.md`
- `LOG_QUERY_POLICY.md`
- `AGENTS.md`
- `CLAUDE.md`
- `GEMINI.md`
- `.github/copilot-instructions.md`
- `.cursor/rules/supabase-logs.mdc`
- `.clinerules/supabase-logs.md`
- `.roo/rules/supabase-logs.md`
- `.continue/rules/supabase-logs.md`
- `.amazonq/rules/supabase-logs.md`
- `.windsurfrules`
- `.aider.conf.yml`
- `scripts/log-query-guard.mjs`
- `.claude/settings.json`
- `.github/CODEOWNERS`
- `.github/workflows/supabase-security-policy.yml`
- `.github/workflows/supabase-logs-gateway-check.yml`
- `.github/workflows/log-query-guard.yml`
- `docs/SUPABASE_LOG_ACCESS_GATE.md`
- `workers/supabase-logs-gateway/**`
- `scripts/check-supabase-security-policy.mjs`

This list is also protected by CODEOWNERS where supported. GitHub branch protection / a ruleset must require owner review for these paths. See `docs/SUPABASE_LOG_ACCESS_GATE.md`.
