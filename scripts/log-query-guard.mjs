#!/usr/bin/env node
/**
 * LDD English Supabase Logs guard for Claude Code.
 * Default deny. A single call requires a fresh owner-verified budget snapshot,
 * a GB reservation, and the normal per-call confirmation prompt.
 * The reservation is not a Supabase-side preflight guarantee.
 */
import fs from "node:fs";
import path from "node:path";

const raw = fs.readFileSync(0, "utf8");
let event;
try {
  event = JSON.parse(raw || "{}");
} catch {
  throw new Error("Log Query Guard: invalid hook input; blocking for safety.");
}

const toolName = String(event.tool_name || "").toLowerCase();
const input = event.tool_input || {};
const serialized = JSON.stringify(input);
const haystack = toolName + "\n" + serialized.toLowerCase();

function pretoolDecision(decision, reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: decision,
      permissionDecisionReason: reason
    }
  }));
  process.exit(0);
}

// AI agents may not edit the policy, guard, or owner-only budget snapshots themselves.
// This also protects the Egress budget/guard files; the hook is an agent-side control,
// not a provider-side Egress firewall.
const protectedStateFiles = [
  "AGENTS.md",
  "CLAUDE.md",
  "GEMINI.md",
  "SUPABASE_SECURITY_POLICY.md",
  "LOG_QUERY_POLICY.md",
  "EGRESS_POLICY.md",
  ".github/copilot-instructions.md",
  ".github/CODEOWNERS",
  ".cursor/rules/supabase-logs.mdc",
  ".clinerules/supabase-logs.md",
  ".roo/rules/supabase-logs.md",
  ".continue/rules/supabase-logs.md",
  ".amazonq/rules/supabase-logs.md",
  ".windsurfrules",
  ".aider.conf.yml",
  "docs/SUPABASE_LOG_ACCESS_GATE.md",
  "scripts/check-supabase-security-policy.mjs",
  ".github/workflows/supabase-security-policy.yml",
  "docs/SUPABASE_USAGE_GUARD.md",
  "ldd-egress-guard.js",
  "scripts/supabase-usage-guard.mjs",
  ".github/workflows/supabase-usage-guard.yml",
  "log-query-budget.json",
  ".claude/settings.json",
  ".claude/log-query-budget.local.json",
  "scripts/log-query-guard.mjs"
];
const normalizedToolInput = serialized.replace(/\\\\/g, "/");
const protectedPathTouched = protectedStateFiles.some((name) => normalizedToolInput.includes(name));
const fileMutationTool = /(?:^|__)(?:write|write_file|edit|edit_file|create_file|update_file|delete_file|apply_patch)$/i.test(toolName);
const shellMutation = /(?:bash|powershell|terminal|shell)/i.test(toolName) &&
  /(?:>>?|\b(?:set-content|out-file|remove-item|del|erase|rm|mv|move-item|copy-item|tee|sed\s+-i|perl\s+-pi|git\s+apply|patch|writefilesync|writefile|appendfile|write_text|write_bytes|writealltext|writeallbytes)\b)/i.test(serialized);
if (protectedPathTouched && (fileMutationTool || shellMutation)) {
  pretoolDecision("deny", "LDD Supabase Guard: AI agents cannot modify protected Logs/Egress policies, guards, workflows, or owner-only budget state. Only the owner may change these files outside the agent session.");
}

const usageMeterOnly =
  /\/usage\/meters\/logs_queried\b/.test(haystack) &&
  !/analytics\/endpoints\/logs|logs-explorer|query_logs|from\s+["']?logs\b/.test(haystack);

const patterns = [
  /\bquery_logs\b/,
  /\b(?:get|fetch|read|search|tail|export|query|list)[_\s-]*(?:project[_\s-]*)?logs\b/,
  /\blogs[_\s-]*(?:explorer|query|search|reader)\b/,
  /\/analytics\/endpoints\/logs\b/,
  /\/logs-explorer\b/,
  /\bsupabase\s+(?:functions\s+)?logs\b/,
  /supabase\.com\/dashboard\/project\/[^"\s]*\/logs(?:[/?#]|$)/,
  /\bfrom\s+["']?logs["']?\b/,
  /\bfunction_edge_logs\b/,
  /\bedge_logs\b/,
  /\bpostgres_logs\b/
];

const notebookMayContainLogCell = toolName.includes("run_notebook");
const isLogsRead = !usageMeterOnly && (notebookMayContainLogCell || patterns.some((p) => p.test(haystack)));
if (!isLogsRead) process.exit(0);

function decide(decision, reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: decision,
      permissionDecisionReason: reason
    }
  }));
  process.exit(0);
}

// Claude Code hook defense-in-depth: block detected log-reading routes other than
// the one explicit query_logs operation whose exact scope can be validated below.
// Other AI clients must not receive direct Logs credentials; see SUPABASE_SECURITY_POLICY.md.
if (!toolName.includes("query_logs")) {
  decide("deny", "LDD Supabase Logs Guard: this Logs-reading route is not approved. Only the exact filtered query_logs operation can be considered, after owner approval. Do not switch tools or routes to bypass this denial.");
}

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const policyPath = path.join(root, "log-query-budget.json");
const localPath = path.join(root, ".claude", "log-query-budget.local.json");

if (!fs.existsSync(policyPath)) {
  decide("deny", "LDD Log Query Guard: policy file missing. Supabase Logs reads are blocked.");
}
if (!fs.existsSync(localPath)) {
  decide("deny", "LDD Log Query Guard: no owner-verified local budget snapshot. Logs are closed by default.");
}

let policy;
let budget;
try {
  policy = JSON.parse(fs.readFileSync(policyPath, "utf8"));
  budget = JSON.parse(fs.readFileSync(localPath, "utf8"));
} catch {
  decide("deny", "LDD Log Query Guard: policy or local budget JSON is invalid. Logs remain blocked.");
}

const timezone = policy.timezone || "Asia/Ho_Chi_Minh";
const now = new Date();

function partsInZone(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return { year: Number(map.year), month: Number(map.month), day: Number(map.day) };
}

function billingStart(date) {
  const p = partsInZone(date);
  const resetDay = Number(policy.billingCycleDay || 7);
  if (p.day >= resetDay) {
    return p.year + "-" + String(p.month).padStart(2, "0") + "-" + String(resetDay).padStart(2, "0");
  }
  const d = new Date(Date.UTC(p.year, p.month - 2, resetDay));
  return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
}

function fiveDayStart(date) {
  const anchor = new Date(policy.fiveDayAnchor);
  if (!Number.isFinite(anchor.getTime())) throw new Error("Invalid fiveDayAnchor in policy.");
  const width = Number(policy.fiveDayWindowDays || 5) * 86400000;
  const index = Math.max(0, Math.floor((date.getTime() - anchor.getTime()) / width));
  return new Date(anchor.getTime() + index * width).toISOString();
}

const currentBillingStart = billingStart(now);
const currentFiveDayStart = fiveDayStart(now);
const verifiedAt = new Date(budget.verifiedAt || "");
const verifiedAge = now.getTime() - verifiedAt.getTime();

if (budget.billingCycleStart !== currentBillingStart) {
  decide("deny", "LDD Log Query Guard: local budget belongs to a different billing cycle. Check Usage and refresh the budget snapshot.");
}
if (budget.fiveDayWindowStart !== currentFiveDayStart) {
  decide("deny", "LDD Log Query Guard: local five-day snapshot is stale. Check Usage and refresh the budget snapshot for " + currentFiveDayStart + ".");
}
if (!Number.isFinite(verifiedAt.getTime()) || verifiedAge < 0 || verifiedAge > 6 * 60 * 60 * 1000) {
  decide("deny", "LDD Log Query Guard: Usage must be verified within the last 6 hours. Logs remain blocked.");
}
if (budget.reconciliationRequired === true) {
  decide("deny", "LDD Log Query Guard: the previous one-query approval has not been reconciled against Usage. No further Logs reads are allowed.");
}

const monthlyLimit = Number(policy.billingCycleLimitGb || 100);
const fiveDayLimit = Number(policy.fiveDayLimitGb || 16);
let monthlyUsed = Number(budget.billingCycleUsedGb);
const fiveDayUsed = Number(budget.fiveDayUsedGb);
const reservation = Number(budget.reservationGb);

// Never let a local file lower the known starting usage during the already-over-limit cycle.
if (currentBillingStart === policy.initialOverLimitBillingCycleStart) {
  monthlyUsed = Math.max(monthlyUsed, Number(policy.initialOverLimitUsageGb || 0));
}

if (![monthlyUsed, fiveDayUsed, reservation].every(Number.isFinite) || reservation <= 0) {
  decide("deny", "LDD Log Query Guard: exact monthly usage, five-day usage, and a positive GB reservation are required. Unknown means deny.");
}
if (monthlyUsed >= monthlyLimit || fiveDayUsed >= fiveDayLimit) {
  decide("deny", "LDD Log Query Guard: hard budget reached (" + monthlyUsed + "/" + monthlyLimit + " GB monthly; " + fiveDayUsed + "/" + fiveDayLimit + " GB per five days). All Logs reads are blocked.");
}
if (monthlyUsed + reservation > monthlyLimit || fiveDayUsed + reservation > fiveDayLimit) {
  decide("deny", "LDD Log Query Guard: reservation would exceed a limit. Monthly remaining: " + (monthlyLimit - monthlyUsed).toFixed(2) + " GB; five-day remaining: " + (fiveDayLimit - fiveDayUsed).toFixed(2) + " GB.");
}

// The one permitted tool route must supply an exact, filtered scope of at most 24 hours.
const start = new Date(input.iso_timestamp_start || "");
const end = new Date(input.iso_timestamp_end || "");
const sql = String(input.sql || "");
if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) ||
    end <= start || end.getTime() - start.getTime() > 24 * 60 * 60 * 1000) {
  decide("deny", "LDD Supabase Logs Guard: explicit start/end timestamps covering at most 24 consecutive hours are required. Wider or implicit scans are blocked.");
}
if (!/\bwhere\b/i.test(sql) || !/\bsource\s*=/i.test(sql)) {
  decide("deny", "LDD Supabase Logs Guard: query_logs requires a WHERE clause filtering source. Unfiltered scans are blocked.");
}
const sourceMatch = sql.match(/\bsource\s*=\s*['"]?([a-zA-Z0-9_.-]+)/i);
const sourceLabel = sourceMatch ? sourceMatch[1] : "not-resolved";
const requestedDurationHours = (end.getTime() - start.getTime()) / 3600000;

// Consume the one-call ticket before prompting. If declined, the budget stays locked
// until the owner refreshes the Usage snapshot, which is intentionally fail-closed.
budget.reconciliationRequired = true;
budget.pendingReservationGb = reservation;
budget.lastApprovalPromptAt = now.toISOString();
budget.reservationGb = 0;
fs.mkdirSync(path.dirname(localPath), { recursive: true });
const temp = localPath + ".tmp";
fs.writeFileSync(temp, JSON.stringify(budget, null, 2) + "\n", "utf8");
fs.renameSync(temp, localPath);

decide(
  "ask",
  "LDD Supabase Logs Guard — confirm this exact one-time read. " +
    "Source filter: " + sourceLabel + ". " +
    "Exact start: " + start.toISOString() + ". " +
    "Exact end: " + end.toISOString() + ". " +
    "Duration: " + requestedDurationHours.toFixed(2) + " hour(s), hard maximum 24. " +
    "SQL/filter: " + sql + ". " +
    "Usage snapshot: " + monthlyUsed.toFixed(2) + "/" + monthlyLimit + " GB this billing cycle; " +
    fiveDayUsed.toFixed(2) + "/" + fiveDayLimit + " GB in this five-day window. " +
    "Owner-entered reservation: " + reservation.toFixed(2) + " GB; this is not a provider-guaranteed preflight estimate. " +
    "This approval is single-use and does not authorize retries, splitting, chaining, wider ranges, or another source. " +
    "After this one attempt, further Logs reads are blocked until Usage is checked and reconciled."
);
