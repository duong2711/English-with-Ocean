# Supabase Logs Access Gate — deployment requirements

This document describes the infrastructure controls required to make `SUPABASE_SECURITY_POLICY.md` enforceable even when an AI agent ignores repository instructions.

## Current repository-side controls

- One canonical policy applies across the repository.
- Agent-specific instruction files load or reference the same policy for common coding assistants.
- Claude Code has a PreToolUse hook that defaults to deny, validates an exact filtered Logs query window up to 24 hours, shows exact timestamps and duration in the approval prompt, and locks after one attempt until Usage reconciliation.
- CODEOWNERS assigns policy and guard changes to @duong2711.
- A policy-check workflow validates critical policy language and the 24-hour guard.
- These controls are defense in depth. They do not revoke Supabase credentials or prevent a direct API call made outside the agent runtime.

## Mandatory owner-side controls

### 1. Remove direct Logs credentials from all AI identities

- Do not connect AI tools to a Supabase Owner account or owner-authenticated browser session.
- Remove Management API tokens, PATs, service credentials, or other credentials that permit raw Logs access from AI integrations, MCP servers, IDEs, automation secrets, local agent environments, and shared workspaces.
- Revoke and rotate any credential previously supplied to an AI if it is not strictly required.
- Keep the owner account, owner browser session, and credential-management ability under the project owner's control.
- Do not grant repository or Supabase organization administrator roles to agents that would let them remove these controls.

A public Supabase anon/publishable key is not the same thing as a Management API credential. Do not rely on hiding the anon key as the Logs security boundary; protect Management API access and the owner Dashboard session.

### 2. Enable GitHub branch protection

The current `main` branch was observed with `protected: false` and no repository rulesets. CODEOWNERS does not block changes until GitHub branch protection / a ruleset requires code-owner review.

In GitHub repository Settings → Rules → Rulesets, create an active ruleset for the default branch with:
- Require a pull request before merging.
- Require at least one approval.
- Require review from Code Owners.
- Dismiss stale approvals when new commits are pushed.
- Require the security policy check workflow to pass.
- Block force pushes and branch deletion.
- Restrict bypass permissions to the owner only; do not add AI apps, bots, or agent identities as bypass actors.

Do not treat a draft PR, CODEOWNERS file, CI workflow, or repository instructions as equivalent to an active branch ruleset.

### 3. Use an owner-controlled Logs gateway if AI investigation is needed

The only supported AI path for Logs should be a dedicated approval gateway. The gateway must:
- Hold the only Logs-capable credential; never return it to AI.
- Require an owner-authenticated approval for each operation.
- Bind the approval to project, source, exact filters, exact start/end timestamps, duration, query hash, one-time nonce, and short expiry.
- Reject ranges longer than 24 consecutive hours.
- Reject query changes, different sources, time expansion, retries, replay, chaining, parallelization, and pagination/splitting outside the exact approved scope.
- Consume the approval before executing.
- Record an audit event that does not itself contain sensitive log payloads.
- Deny access when Usage is unknown, stale, or over the configured budget.
- Never expose a general-purpose arbitrary Logs query endpoint to an AI.

The gateway is not deployed by this repository change. It requires owner-controlled hosting, secret provisioning, Supabase credential configuration, and end-to-end security testing. Until that exists, the safe setting is no AI Logs access.


## Gateway implementation staged in this repository

The Cloudflare Worker implementation now lives in `workers/supabase-logs-gateway/` on the deployment branch. It is **not deployed** and does not yet grant or exercise Logs access.

Implemented source controls:
- Agent request API accepts only structured fields; arbitrary SQL, project refs, URLs and custom endpoints are rejected.
- Fixed allowlisted source names, explicit minute-aligned UTC timestamps, at least one narrow filter, a maximum 24-hour range and at most 100 returned rows.
- Worker constructs SQL against the unified `logs` stream and pins the source/time predicates server-side.
- Owner panel validates the Cloudflare Access JWT signature, issuer, audience, expiry and exact owner email.
- The worker has no agent result-download route. Raw query response is returned only to the authenticated owner page and is not persisted in D1.
- Each attempted owner execution atomically claims the global one-use lock before one upstream POST. An upstream error or timeout consumes the ticket; no retry is allowed.
- D1 records request metadata, query hash, state and audit metadata, not raw log payloads.
- CI includes offline syntax and unit tests. Tests do not contact Supabase.

### Fail-closed activation

The Wrangler configuration intentionally sets these to false:
- `LOGS_QUERY_EXECUTION_ENABLED`
- `DIRECT_LOGS_CREDENTIALS_REVOKED`
- `LOGS_SCAN_CEILING_VERIFIED`

The initial D1 state is locked and `LOGS_LOCKED_UNTIL` remains set to 2027-01-07 00:00 Asia/Ho_Chi_Minh, based on the last recorded over-budget cycle figure. After that date, the owner still must independently inspect Usage and reconcile.

**Do not enable the gateway just because Cloudflare deployment succeeds.** A SQL `LIMIT` bounds returned rows, not bytes scanned. The Worker intentionally refuses all upstream calls unless the owner has separately established a real provider-side scanned-bytes ceiling. The currently available evidence does not establish such a ceiling. Therefore the correct safe state is deny-only until that gap is resolved.

Deployment instructions, D1 schema, Access setup, secret provisioning, and test requirements are in `workers/supabase-logs-gateway/README.md`. Cloudflare and Supabase account-side actions are still outstanding. No Logs were read to build or test this gateway.

## What cannot be guaranteed by repository files

If an AI is given a Supabase Owner credential, a usable owner Dashboard session, administrator access that can create another credential, or direct access to the provider-side gateway secret, it can bypass every repository prompt and local hook. No `AGENTS.md`, system prompt, CODEOWNERS file, or CI script can prevent a fully privileged identity from calling the provider directly.

Therefore, the requirement "all AI must obey even if they have full permissions" is achieved by not giving AI direct unrestricted provider permissions. Give AI only non-Logs permissions or the restricted gateway. Keep Owner/admin access owner-only.

## Verification checklist

- [ ] All AI identities and integrations have been inventoried.
- [ ] No AI has direct Logs-capable Management API credentials.
- [ ] No AI has an owner-authenticated Supabase Dashboard session.
- [ ] Old or shared Logs-capable credentials have been revoked/rotated.
- [ ] GitHub main branch ruleset is active and requires @duong2711 code-owner review.
- [ ] Security policy workflow is required before merge.
- [ ] Any future Logs gateway passes replay, wider-than-24h, wrong-source, changed-filter, multiple-use, and no-approval denial tests.
- [ ] Without the gateway, Logs access remains fully denied to AI.

No Supabase Logs need to be read to perform these setup steps.
