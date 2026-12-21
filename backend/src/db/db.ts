import pg from 'pg';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('Missing DATABASE_URL in .env');

// A pool keeps a few connections open and reuses them, so each query is fast.
export const pool = new pg.Pool({ connectionString });

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS review_runs (
  id              SERIAL PRIMARY KEY,
  repo            TEXT NOT NULL,
  pr_number       INT  NOT NULL,
  commit_sha      TEXT NOT NULL,
  model           TEXT NOT NULL,
  files_reviewed  INT  NOT NULL DEFAULT 0,
  findings_found  INT  NOT NULL DEFAULT 0,
  findings_posted INT  NOT NULL DEFAULT 0,
  duration_ms     INT  NOT NULL DEFAULT 0,
  status          TEXT NOT NULL DEFAULT 'running',
  error           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS findings (
  id          SERIAL PRIMARY KEY,
  run_id      INT  NOT NULL REFERENCES review_runs(id) ON DELETE CASCADE,
  file        TEXT NOT NULL,
  line        INT  NOT NULL,
  category    TEXT NOT NULL,
  severity    TEXT NOT NULL,
  message     TEXT NOT NULL,
  suggestion  TEXT NOT NULL DEFAULT '',
  fingerprint TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'posted',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS findings_run_idx ON findings (run_id);
CREATE INDEX IF NOT EXISTS findings_fingerprint_idx ON findings (fingerprint);
CREATE INDEX IF NOT EXISTS runs_repo_pr_idx ON review_runs (repo, pr_number);
`;

export async function initDb(): Promise<void> {
  await pool.query(SCHEMA_SQL);
}