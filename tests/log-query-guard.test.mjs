import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const guard = path.join(root, "scripts", "log-query-guard.mjs");

function runHook(event) {
  const result = spawnSync(process.execPath, [guard], {
    cwd: root,
    env: { ...process.env, CLAUDE_PROJECT_DIR: root },
    input: JSON.stringify(event),
    encoding: "utf8"
  });
  assert.equal(result.status, 0, result.stderr || "guard exited unexpectedly");
  return result.stdout.trim();
}

function decision(output) {
  assert.ok(output, "expected a structured hook decision");
  return JSON.parse(output).hookSpecificOutput;
}

// With no owner-only local budget snapshot in CI, every Logs-read path must deny.
const directMcp = decision(runHook({
  tool_name: "mcp__Supabase__query_logs",
  tool_input: {
    project_id: "example",
    iso_timestamp_start: "2026-12-23T00:00:00Z",
    iso_timestamp_end: "2026-12-23T00:30:00Z",
    sql: "select count() from logs where source = 'edge_logs'"
  }
}));
assert.equal(directMcp.permissionDecision, "deny");

const managementApi = decision(runHook({
  tool_name: "Bash",
  tool_input: {
    command: "curl https://api.supabase.com/v1/projects/example/analytics/endpoints/logs"
  }
}));
assert.equal(managementApi.permissionDecision, "deny");

const dashboard = decision(runHook({
  tool_name: "mcp__Browser__open",
  tool_input: { url: "https://supabase.com/dashboard/project/example/logs/explorer" }
}));
assert.equal(dashboard.permissionDecision, "deny");

const notebook = decision(runHook({
  tool_name: "mcp__Supabase__run_notebook",
  tool_input: { project_id: "example", notebook_id: "notebook-id" }
}));
assert.equal(notebook.permissionDecision, "deny");

const selfApprovalAttempt = decision(runHook({
  tool_name: "mcp__GitHub__update_file",
  tool_input: { path: ".claude/log-query-budget.local.json", content: "{ \\"reservationGb\\": 16 }" }
}));
assert.equal(selfApprovalAttempt.permissionDecision, "deny");

const shellSelfApprovalAttempt = decision(runHook({
  tool_name: "Bash",
  tool_input: { command: "Set-Content .claude/log-query-budget.local.json '{\\"reservationGb\\":16}'" }
}));
assert.equal(shellSelfApprovalAttempt.permissionDecision, "deny");

// Usage Meter reads are not Logs scans and must remain available for reconciliation.
assert.equal(runHook({
  tool_name: "Bash",
  tool_input: {
    command: "curl https://api.supabase.com/v2/organizations/example/usage/meters/logs_queried"
  }
}), "");

// Unrelated Supabase operations must pass through the hook unchanged.
assert.equal(runHook({
  tool_name: "mcp__Supabase__list_projects",
  tool_input: {}
}), "");

console.log("Log Query Guard tests passed.");
