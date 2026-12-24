import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const requiredFiles = [
  "SUPABASE_SECURITY_POLICY.md",
  "LOG_QUERY_POLICY.md",
  "AGENTS.md",
  "CLAUDE.md",
  "GEMINI.md",
  ".github/copilot-instructions.md",
  ".cursor/rules/supabase-logs.mdc",
  ".clinerules/supabase-logs.md",
  ".roo/rules/supabase-logs.md",
  ".continue/rules/supabase-logs.md",
  ".amazonq/rules/supabase-logs.md",
  ".windsurfrules",
  ".aider.conf.yml",
  ".github/CODEOWNERS",
  "scripts/log-query-guard.mjs",
  "docs/SUPABASE_LOG_ACCESS_GATE.md"
];

const missing = requiredFiles.filter(file => !fs.existsSync(path.join(root, file)));
if (missing.length) {
  console.error("Missing required Supabase policy files:", missing.join(", "));
  process.exit(1);
}

const policy = fs.readFileSync(path.join(root, "SUPABASE_SECURITY_POLICY.md"), "utf8");
const guard = fs.readFileSync(path.join(root, "scripts/log-query-guard.mjs"), "utf8");
const codeowners = fs.readFileSync(path.join(root, ".github/CODEOWNERS"), "utf8");
const docs = fs.readFileSync(path.join(root, "docs/SUPABASE_LOG_ACCESS_GATE.md"), "utf8");

const policyChecks = [
  ["deny by default", /Default:\s*DENY/i.test(policy)],
  ["credential permission is not approval", /Permission is not approval/i.test(policy)],
  ["exact owner approval required", /explicit approval from the project owner/i.test(policy)],
  ["24-hour hard boundary", /24 consecutive hours/i.test(policy)],
  ["no split or chain bypass", /splitting a longer incident/i.test(policy)],
  ["single-use approval", /single-use/i.test(policy)],
  ["no direct AI Logs credential", /not give AI agents direct Logs-capable credentials/i.test(policy)]
];

const guardChecks = [
  ["24-hour guard limit", /end\.getTime\(\) - start\.getTime\(\) > 24 \* 60 \* 60 \* 1000/.test(guard)],
  ["explicit start and end", /input\.iso_timestamp_start/.test(guard) && /input\.iso_timestamp_end/.test(guard)],
  ["source filter required", /source\\s\*=/.test(guard)],
  ["non-query Logs routes denied", /if \(!toolName\.includes\("query_logs"\)\)/.test(guard)],
  ["approval displays exact timestamps", /Exact start:/.test(guard) && /Exact end:/.test(guard)],
  ["approval displays duration", /Duration:/.test(guard)],
  ["approval blocks splitting/retries", /does not authorize retries, splitting, chaining/.test(guard)]
];

const ownerChecks = [
  ["CODEOWNERS assigns security policy to owner", /SUPABASE_SECURITY_POLICY\.md\s+@duong2711/.test(codeowners)],
  ["infra gate explains direct Owner bypass", /direct Supabase Owner credential/i.test(docs)],
  ["infra gate requires branch ruleset", /Enable GitHub branch protection/i.test(docs)]
];

const failures = [...policyChecks, ...guardChecks, ...ownerChecks].filter(([, ok]) => !ok);
for (const [label, ok] of [...policyChecks, ...guardChecks, ...ownerChecks]) {
  console.log((ok ? "PASS " : "FAIL ") + label);
}
if (failures.length) {
  console.error("\nSupabase security policy validation failed.");
  process.exit(1);
}
console.log("\nSupabase security policy static checks passed.");
