# LDD English Supabase Logs Approval Gateway

A separate Cloudflare Worker that keeps the Supabase Management API credential outside the repository and outside AI clients.

## Security model

- AI agents can only submit a bounded request and poll its status using `AGENT_REQUEST_TOKEN`.
- The request schema does not accept SQL, a project ref, a URL, or arbitrary query parameters.
- The Worker constructs the ClickHouse SQL itself with one allowlisted `source`, an explicit start/end, at least one narrow filter, and a maximum of 100 returned rows.
- Owner approval is protected by Cloudflare Access and a cryptographically verified `Cf-Access-Jwt-Assertion`; the email must exactly match `OWNER_EMAIL`.
- Owner approval consumes a global one-use lock before the single upstream POST. Errors/timeouts also consume the approval. There are no retries, pagination, range expansion, parallel queries, or split queries.
- The raw response is returned only to the authenticated owner page. It is not stored in D1 and there is no agent result-download endpoint.
- D1 stores request metadata, query hash, one-use state, Usage reconciliation state, and an audit trail. It does not store raw Logs payloads.
- Usage must be manually verified on Supabase Organization → Usage. The UI explicitly instructs the owner not to open Logs Explorer.
- The initial D1 state is locked and the Worker config includes the known billing-cycle lock through 2027-01-07 00:00 Asia/Ho_Chi_Minh.

## Critical default: deny-only

The Worker is intentionally not allowed to query Logs after deployment by default. These three flags remain false:

- `LOGS_QUERY_EXECUTION_ENABLED`
- `DIRECT_LOGS_CREDENTIALS_REVOKED`
- `LOGS_SCAN_CEILING_VERIFIED`

Do not turn them on merely to make the UI green.

The Supabase Management API's `LIMIT` caps returned rows, not the number of bytes scanned. The repository's prior Usage investigation did not establish a reliable query-scan preflight ceiling. A strict internal GB cap cannot be guaranteed by a row limit or a manual reservation. Therefore, unless the owner has separately verified and installed an enforceable provider-side scanned-bytes ceiling, `LOGS_SCAN_CEILING_VERIFIED` must remain false and all requests must remain blocked.

The gateway also starts locked because the last owner-provided billing-cycle Logs Query figure was over the internal 100 GB cap. The date in `LOGS_LOCKED_UNTIL` is an initial lock, not proof that usage has reset. After the date passes, the owner must open Usage, verify fresh figures, and use Reconcile. A five-day figure at or above 16 GB or a billing-cycle figure at or above 100 GB is always denied.

## Deploy prerequisites

You need owner/admin access to the Cloudflare account and Supabase project. This repository connection cannot create Cloudflare resources, add Access applications, provision D1, create secrets, deploy Workers, or revoke Supabase PATs.

1. Confirm the Supabase project ref. Do not assume the organization slug is the project ref.
2. In Cloudflare, create a D1 database named `ldd-supabase-logs-gateway`.
3. Edit `wrangler.toml`: set the D1 database ID, the fixed Supabase organization slug, the 20-character Supabase project ref, owner email, Cloudflare Access team domain, and Access application audience.
4. Create a Cloudflare Access self-hosted application for `logs-gateway.lddenglish.page/owner*`. Its only Allow policy must identify the owner email. Do not add AI identities, service tokens, or other people.
5. Confirm that `logs-gateway.lddenglish.page` is not already assigned to another DNS record/Worker. The Wrangler config attaches it as a Custom Domain. Cloudflare must own the active `lddenglish.page` zone.
6. Create a long random agent request secret and set it only as a Worker secret:
   `npx wrangler secret put AGENT_REQUEST_TOKEN`
7. After direct AI access has been revoked and reviewed, create a Supabase fine-grained Management API token with only the required Logs read permission (`analytics_logs_read`) for the single project. Keep it only as a Worker secret:
   `npx wrangler secret put SUPABASE_ACCESS_TOKEN`
8. Apply the schema:
   `npx wrangler d1 execute ldd-supabase-logs-gateway --remote --file=workers/supabase-logs-gateway/schema.sql`
9. Deploy from this directory:
   `cd workers/supabase-logs-gateway && npx wrangler deploy`
10. Protect `/owner*` with Access before giving anyone the URL. Check `/healthz` returns `deny-only` and verify the owner page rejects all non-owner identities.

## Before any future activation

All of the following are required, not optional:

1. Inventory every AI, IDE, MCP server, plugin, automation, browser session, GitHub Action, local machine, and service that can interact with Supabase.
2. Revoke all direct Logs-capable PATs and tokens from AI identities; terminate owner Dashboard sessions on AI-controlled environments. Keep Owner/admin identities owner-only.
3. Provision the fine-grained Logs token only in the Worker secret store.
4. Establish an actual provider-side maximum scanned-bytes control for each request and prove it with a non-Logs test or provider documentation. Do not mistake a returned-row limit for a scanned-byte limit.
5. Wait until the known billing lock has passed. Open Usage (not Logs Explorer), verify both current periods, and reconcile. The snapshot expires after 10 minutes.
6. Keep all approvals single-use. After each attempted query, check Usage and reconcile before another request.
7. Run security tests for wrong owner, invalid JWT, no approval, expired request, replay, concurrent approval, wider-than-24-hour range, wrong source, changed filter, raw SQL injection, rate-limit overflow, stale Usage, over-budget Usage, and timeout/no-retry behavior.

If any condition is unknown, leave the execution flags false.

## API contract

### Submit a request (AI/client; never runs Logs)

`POST /v1/requests`

Authorization: `Bearer <AGENT_REQUEST_TOKEN>`

Example body:

```json
{
  "purpose": "Investigate one known function failure",
  "source": "function_edge_logs",
  "start": "2026-12-24T04:00:00Z",
  "end": "2026-12-24T04:30:00Z",
  "messageContains": "timeout",
  "attributeFilters": [],
  "limit": 50
}
```

A request expires after 15 minutes. Maximum five requests per UTC hour. It must contain a narrow filter in addition to a source and a bounded time range.

Allowed source values: `edge_logs`, `function_logs`, `function_edge_logs`, `postgres_logs`, `auth_logs`, `storage_logs`, `realtime_logs`.

Allowed exact attribute filters: `request_id`, `execution_id`, `response.status_code`, `parsed.sql_state_code`.

### Poll request status (AI/client)

`GET /v1/requests/{requestId}`

Only status and scope metadata are returned. No log content is returned to the AI.

### Owner interface

`https://logs-gateway.lddenglish.page/owner`

Cloudflare Access protects this path. Owner reviews exact organization, project, purpose, source, Vietnamese-time and UTC timestamps, duration, filters, generated SQL, query hash, and the explicitly unknown scan-byte estimate. The owner supplies a fresh Usage snapshot before approve or reconcile.

## Important limitation

This Worker is source code only until the owner completes Cloudflare resource creation, Access configuration, secret provisioning, token revocation and deployment. Do not claim that the infrastructure gate is active before those steps have been completed and independently tested.
