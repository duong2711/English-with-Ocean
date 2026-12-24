PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS requests (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  purpose TEXT NOT NULL,
  source TEXT NOT NULL,
  start_utc TEXT NOT NULL,
  end_utc TEXT NOT NULL,
  filters_json TEXT NOT NULL,
  row_limit INTEGER NOT NULL CHECK (row_limit BETWEEN 1 AND 100),
  sql_text TEXT NOT NULL,
  query_sha256 TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'rejected', 'executing', 'executed', 'failed', 'expired')),
  approved_by TEXT,
  approved_at TEXT,
  completed_at TEXT,
  response_status INTEGER
);

CREATE INDEX IF NOT EXISTS requests_status_expiry_idx
  ON requests(status, expires_at, created_at);

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  actor TEXT NOT NULL,
  event TEXT NOT NULL,
  request_id TEXT,
  details_json TEXT NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS audit_events_created_idx
  ON audit_events(created_at);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket TEXT PRIMARY KEY,
  hits INTEGER NOT NULL CHECK (hits >= 0)
);

CREATE TABLE IF NOT EXISTS control_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  reconciliation_required INTEGER NOT NULL DEFAULT 1 CHECK (reconciliation_required IN (0, 1)),
  active_request_id TEXT,
  last_attempt_at TEXT,
  last_reconciled_at TEXT,
  last_snapshot_json TEXT NOT NULL DEFAULT '{}'
);

-- Start locked. Owner must verify Usage after the current billing-cycle reset
-- and explicitly reconcile before any future operation can be considered.
INSERT OR IGNORE INTO control_state
  (id, reconciliation_required, active_request_id, last_snapshot_json)
VALUES
  (1, 1, NULL, '{}');
