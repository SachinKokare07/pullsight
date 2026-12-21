import { pool } from './db.js';

export type StoredFinding = {
  file: string;
  line: number;
  category: string;
  severity: string;
  message: string;
  suggestion: string;
  fingerprint: string;
  status: 'posted' | 'already_posted' | 'repeated_in_run' | 'near_existing';
};

export async function startRun(
  repo: string,
  prNumber: number,
  commitSha: string,
  model: string
): Promise<number> {
  const { rows } = await pool.query(
    'INSERT INTO review_runs (repo, pr_number, commit_sha, model) VALUES ($1, $2, $3, $4) RETURNING id',
    [repo, prNumber, commitSha, model]
  );
  return rows[0].id as number;
}

export async function finishRun(
  runId: number,
  stats: { filesReviewed: number; found: number; posted: number; durationMs: number }
): Promise<void> {
  await pool.query(
    `UPDATE review_runs
     SET status = 'done', files_reviewed = $2, findings_found = $3, findings_posted = $4, duration_ms = $5
     WHERE id = $1`,
    [runId, stats.filesReviewed, stats.found, stats.posted, stats.durationMs]
  );
}

export async function failRun(runId: number, durationMs: number, error: string): Promise<void> {
  await pool.query(
    `UPDATE review_runs SET status = 'failed', duration_ms = $2, error = $3 WHERE id = $1`,
    [runId, durationMs, error.slice(0, 500)]
  );
}

// One INSERT for all findings, not one per finding.
export async function saveFindings(runId: number, items: StoredFinding[]): Promise<void> {
  if (items.length === 0) return;

  const columns = 9;
  const rows = items.map((_, i) => {
    const placeholders = Array.from({ length: columns }, (_, j) => `$${i * columns + j + 1}`);
    return `(${placeholders.join(', ')})`;
  });
  const params = items.flatMap((x) => [
    runId,
    x.file,
    x.line,
    x.category,
    x.severity,
    x.message,
    x.suggestion,
    x.fingerprint,
    x.status,
  ]);

  await pool.query(
    `INSERT INTO findings (run_id, file, line, category, severity, message, suggestion, fingerprint, status)
     VALUES ${rows.join(', ')}`,
    params
  );
}