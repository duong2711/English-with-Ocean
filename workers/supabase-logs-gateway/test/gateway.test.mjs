import test from "node:test";
import assert from "node:assert/strict";
import {
  validateRequestInput,
  buildSql,
  validateUsageSnapshot,
  getExecutionBlockers,
} from "../src/index.mjs";

const NOW = Date.parse("2026-12-24T05:00:00.000Z");
const validRequest = {
  purpose: "Investigate one known function failure",
  source: "function_edge_logs",
  start: "2026-12-24T04:00:00Z",
  end: "2026-12-24T04:30:00Z",
  messageContains: "timeout",
  attributeFilters: [],
  limit: 50,
};

test("accepts a bounded and specifically filtered request", () => {
  const result = validateRequestInput(validRequest, NOW);
  assert.equal(result.ok, true);
  assert.equal(result.value.source, "function_edge_logs");
  assert.equal(result.value.limit, 50);
});

test("rejects a window over 24 consecutive hours", () => {
  const result = validateRequestInput({
    ...validRequest,
    start: "2026-12-22T04:00:00Z",
    end: "2026-12-24T04:01:00Z",
  }, NOW);
  assert.equal(result.ok, false);
  assert.match(result.error, /24 consecutive hours/);
});

test("rejects missing explicit time zone and non-minute timestamps", () => {
  assert.equal(validateRequestInput({ ...validRequest, start: "2026-12-24T04:00:00" }, NOW).ok, false);
  assert.equal(validateRequestInput({ ...validRequest, end: "2026-12-24T04:30:37Z" }, NOW).ok, false);
});

test("rejects a broad request without a narrow filter", () => {
  const result = validateRequestInput({ ...validRequest, messageContains: "", attributeFilters: [] }, NOW);
  assert.equal(result.ok, false);
  assert.match(result.error, /narrow message or exact attribute filter/);
});

test("rejects arbitrary SQL, unknown properties and unsupported sources", () => {
  assert.equal(validateRequestInput({ ...validRequest, sql: "SELECT * FROM logs" }, NOW).ok, false);
  assert.equal(validateRequestInput({ ...validRequest, source: "all_logs" }, NOW).ok, false);
});

test("builds a fixed ClickHouse query with a mandatory source and bounded time", () => {
  const value = validateRequestInput(validRequest, NOW).value;
  const sql = buildSql(value);
  assert.match(sql, /FROM logs/);
  assert.match(sql, /WHERE source = 'function_edge_logs'/);
  assert.match(sql, /timestamp >= toDateTime64/);
  assert.match(sql, /timestamp <= toDateTime64/);
  assert.match(sql, /LIMIT 50$/);
  assert.doesNotMatch(sql, /SELECT \*/i);
});

test("escapes user text before interpolating it into ClickHouse literals", () => {
  const input = { ...validRequest, messageContains: "x'); SELECT * FROM logs --" };
  const result = validateRequestInput(input, NOW);
  assert.equal(result.ok, true);
  const sql = buildSql(result.value);
  assert.match(sql, /positionCaseInsensitive\(event_message/);
  assert.doesNotMatch(sql, /\nSELECT \* FROM logs/);
});

test("usage snapshot must be recent, owner-checked and below both internal caps", () => {
  const snapshot = {
    fiveDayUsedGb: 1.5,
    cycleUsedGb: 10,
    fiveDayWindowStart: "2026-12-23T00:00:00+07:00",
    billingCycleStart: "2026-12-07T00:00:00+07:00",
    verifiedAt: new Date(NOW).toISOString(),
    usagePageChecked: true,
  };
  assert.equal(validateUsageSnapshot(snapshot, NOW).ok, true);
  assert.equal(validateUsageSnapshot({ ...snapshot, cycleUsedGb: 100 }, NOW).ok, false);
  assert.equal(validateUsageSnapshot({ ...snapshot, verifiedAt: "2026-12-24T00:00:00Z" }, NOW).ok, false);
  assert.equal(validateUsageSnapshot({ ...snapshot, usagePageChecked: false }, NOW).ok, false);
  assert.equal(validateUsageSnapshot({ ...snapshot, fiveDayWindowStart: "2026-12-22T00:00:00+07:00" }, NOW).ok, false);
  assert.equal(validateUsageSnapshot({ ...snapshot, billingCycleStart: "2026-12-08T00:00:00+07:00" }, NOW).ok, false);
  assert.equal(validateUsageSnapshot({ ...snapshot, billingCycleStart: "2026-11-07T00:00:00+07:00" }, NOW).ok, false);
});

test("execution is fail-closed unless every infrastructure condition is satisfied", () => {
  const env = {
    LOGS_QUERY_EXECUTION_ENABLED: "false",
    DIRECT_LOGS_CREDENTIALS_REVOKED: "false",
    LOGS_SCAN_CEILING_VERIFIED: "false",
  };
  const blockers = getExecutionBlockers(env, { reconciliation_required: 1, active_request_id: null }, NOW);
  assert.ok(blockers.some(x => x.includes("disabled by default")));
  assert.ok(blockers.some(x => x.includes("direct AI Logs")));
  assert.ok(blockers.some(x => x.includes("scanned-bytes ceiling")));
  assert.ok(blockers.some(x => x.includes("reconcile Usage")));
});
