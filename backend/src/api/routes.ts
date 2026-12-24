import type { FastifyInstance } from 'fastify';
import { pool } from '../db/db.js';

// Column names in the database use snake_case. The frontend expects camelCase,
// so we rename them in the query.
const RUN_COLUMNS = `
  id, repo, pr_number AS "prNumber", commit_sha AS "commitSha", model, status,
  files_reviewed AS "filesReviewed", findings_found AS "findingsFound",
  findings_posted AS "findingsPosted", duration_ms AS "durationMs", error,
  created_at AS "createdAt"`;

export function registerApi(app: FastifyInstance): void {
  app.get('/api/stats', async () => {
    const { rows } = await pool.query(`
      SELECT
        count(*)::int AS "totalRuns",
        count(*) FILTER (WHERE status = 'failed')::int AS "failedRuns",
        COALESCE(sum(findings_found), 0)::int AS "findingsFound",
        COALESCE(sum(findings_posted), 0)::int AS "findingsPosted",
        COALESCE(avg(duration_ms) FILTER (WHERE status = 'done'), 0)::int AS "avgDurationMs"
      FROM review_runs`);
    return rows[0];
  });

  app.get('/api/runs', async (req) => {
    const raw = Number((req.query as { limit?: string }).limit ?? 20);
    const limit = Number.isInteger(raw) ? Math.min(Math.max(raw, 1), 100) : 20;
    const { rows } = await pool.query(
      `SELECT ${RUN_COLUMNS} FROM review_runs ORDER BY id DESC LIMIT $1`,
      [limit]
    );
    return rows;
  });

  app.get('/api/runs/:id', async (req, reply) => {
    const id = Number((req.params as { id: string }).id);
    if (!Number.isInteger(id) || id <= 0) return reply.code(400).send({ error: 'invalid id' });

    const run = await pool.query(`SELECT ${RUN_COLUMNS} FROM review_runs WHERE id = $1`, [id]);
    if (run.rows.length === 0) return reply.code(404).send({ error: 'run not found' });

    const findings = await pool.query(
      `SELECT id, file, line, category, severity, message, suggestion, status
       FROM findings WHERE run_id = $1 ORDER BY line, id`,
      [id]
    );
    return { ...run.rows[0], findings: findings.rows };
  });

  app.get('/api/findings/summary', async () => {
    const [byCategory, bySeverity, byDecision] = await Promise.all([
      pool.query(`SELECT category, count(*)::int AS count FROM findings GROUP BY category ORDER BY count DESC`),
      pool.query(`SELECT severity, count(*)::int AS count FROM findings GROUP BY severity ORDER BY count DESC`),
      pool.query(`SELECT status, count(*)::int AS count FROM findings GROUP BY status ORDER BY count DESC`),
    ]);
    return {
      byCategory: byCategory.rows,
      bySeverity: bySeverity.rows,
      byDecision: byDecision.rows,
    };
  });
}