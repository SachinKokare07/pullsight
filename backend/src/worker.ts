import 'dotenv/config';
import { createHash } from 'node:crypto';
import { Worker, type Job } from 'bullmq';
import { connection, type ReviewJobData } from './queue/reviewQueue.js';
import { getInstallationClient } from './github/app.js';
import { reviewFile, shouldReview, modelName, type ReviewedFinding } from './review/reviewCode.js';
import { initDb, pool } from './db/db.js';
import { startRun, finishRun, failRun, saveFindings, type StoredFinding } from './db/store.js';

type FileFinding = ReviewedFinding & { file: string };
type Spot = { path: string; line: number; category: string };

// For "something is missing" categories, one comment per area is enough.
const NEARBY_CATEGORIES = new Set([
  'missing_error_handling',
  'missing_validation',
  'missing_index',
  'missing_tests',
]);
const NEARBY_LINES = 3;

// A short, stable ID: same file + same problem type + same code line (+ which copy of that line).
// The first copy keeps the original format, so comments posted earlier still match.
function fingerprint(x: FileFinding): string {
  const base = `${x.file}|${x.category}|${x.lineText.trim()}`;
  const text = x.occurrence > 1 ? `${base}|${x.occurrence}` : base;
  return createHash('sha1').update(text).digest('hex').slice(0, 12);
}

function isNearby(spots: Spot[], x: FileFinding): boolean {
  if (!NEARBY_CATEGORIES.has(x.category)) return false;
  return spots.some(
    (s) =>
      s.path === x.file &&
      s.category === x.category &&
      Math.abs(s.line - x.line) <= NEARBY_LINES
  );
}

function formatComment(x: FileFinding): string {
  return (
    `**${x.severity.toUpperCase()}** (${x.category}): ${x.message}` +
    (x.suggestion ? `\n\n**Fix:** ${x.suggestion}` : '') +
    `\n\n<!-- pullsight:${fingerprint(x)} -->`
  );
}

async function processReview(job: Job<ReviewJobData>) {
  const { repo, prNumber, headSha, installationId } = job.data;
  console.log(`[worker] start ${job.id}: ${repo} PR #${prNumber} @ ${headSha.slice(0, 7)}`);

  const startedAt = Date.now();
  const runId = await startRun(repo, prNumber, headSha, modelName);

  try {
    const octokit = await getInstallationClient(installationId);
    const [owner, name] = repo.split('/');

    const { data: files } = await octokit.rest.pulls.listFiles({
      owner,
      repo: name,
      pull_number: prNumber,
      per_page: 100,
    });

    const all: FileFinding[] = [];
    let reviewed = 0;
    for (const f of files) {
      console.log(`[worker]   ${f.status} ${f.filename} (+${f.additions} -${f.deletions})`);
      if (!f.patch || !shouldReview(f.filename)) {
        console.log(`[worker]   skipped ${f.filename}`);
        continue;
      }
      const result = await reviewFile(f.filename, f.patch);
      reviewed++;
      console.log(
        `[worker]   ${f.filename}: ${result.findings.length} finding(s), ${result.dropped} dropped`
      );
      for (const finding of result.findings) all.push({ ...finding, file: f.filename });
    }

    // Read the comments already on this PR: their fingerprints, and where they sit.
    const existing = await octokit.paginate(octokit.rest.pulls.listReviewComments, {
      owner,
      repo: name,
      pull_number: prNumber,
      per_page: 100,
    });
    const seen = new Set<string>();
    const spots: Spot[] = [];
    for (const c of existing) {
      const marker = c.body.match(/<!-- pullsight:([0-9a-f]{12}) -->/);
      if (marker) seen.add(marker[1]);
      const cat = c.body.match(/^\*\*(?:HIGH|MEDIUM|LOW)\*\* \(([a-z_]+)\):/);
      const line = c.line ?? c.original_line;
      if (cat && line) spots.push({ path: c.path, line, category: cat[1] });
    }

    // Decide what to do with every finding, and remember the decision for the database.
    all.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
    const records: StoredFinding[] = [];
    const fresh: FileFinding[] = [];
    const inThisRun = new Set<string>();
    let alreadyPosted = 0;
    let nearExisting = 0;
    let repeatedInRun = 0;
    for (const x of all) {
      const fp = fingerprint(x);
      const base = {
        file: x.file,
        line: x.line,
        category: x.category,
        severity: x.severity,
        message: x.message,
        suggestion: x.suggestion,
        fingerprint: fp,
      };
      if (inThisRun.has(fp)) {
        repeatedInRun++;
        records.push({ ...base, status: 'repeated_in_run' });
        continue;
      }
      inThisRun.add(fp);
      if (seen.has(fp)) {
        alreadyPosted++;
        records.push({ ...base, status: 'already_posted' });
        continue;
      }
      if (isNearby(spots, x)) {
        nearExisting++;
        records.push({ ...base, status: 'near_existing' });
        continue;
      }
      fresh.push(x);
      spots.push({ path: x.file, line: x.line, category: x.category });
      records.push({ ...base, status: 'posted' });
    }
    console.log(
      `[worker]   ${all.length} finding(s): ${alreadyPosted} already posted, ${nearExisting} near an existing comment, ${repeatedInRun} repeated in this run, ${fresh.length} new`
    );

    if (fresh.length > 0) {
      const header = `Pullsight reviewed ${reviewed} of ${files.length} changed file(s) in commit ${headSha.slice(0, 7)}.`;
      const comments = fresh.map((x) => ({
        path: x.file,
        line: x.line,
        side: 'RIGHT' as const,
        body: formatComment(x),
      }));

      try {
        await octokit.rest.pulls.createReview({
          owner,
          repo: name,
          pull_number: prNumber,
          commit_id: headSha,
          event: 'COMMENT',
          body: `${header}\n\nFound ${fresh.length} new issue(s). See the comments on the changed lines.`,
          comments,
        });
      } catch (err) {
        // If GitHub rejects an inline comment, post the findings as plain text instead of losing them.
        console.warn(`[worker] inline comments rejected, posting a text summary: ${(err as Error).message}`);
        await octokit.rest.pulls.createReview({
          owner,
          repo: name,
          pull_number: prNumber,
          commit_id: headSha,
          event: 'COMMENT',
          body:
            `${header}\n\n` +
            fresh.map((x) => `- \`${x.file}\` line ${x.line}: ${formatComment(x).replace(/\n\n/g, ' ')}`).join('\n'),
        });
      }
    }

    await saveFindings(runId, records);
    await finishRun(runId, {
      filesReviewed: reviewed,
      found: all.length,
      posted: fresh.length,
      durationMs: Date.now() - startedAt,
    });

    console.log(`[worker] done ${job.id}: ${fresh.length} new finding(s) posted, run #${runId} saved`);
    return { findings: fresh.length };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await failRun(runId, Date.now() - startedAt, message).catch((e) =>
      console.error(`[worker] could not record failure: ${(e as Error).message}`)
    );
    throw err; // BullMQ still sees the failure and retries
  }
}

await initDb();

const worker = new Worker<ReviewJobData>('review', processReview, {
  connection,
  concurrency: 1, // free API limits: review one job at a time
});

worker.on('failed', (job, err) => {
  console.error(`[worker] failed ${job?.id} (attempt ${job?.attemptsMade}): ${err.message}`);
});

async function shutdown() {
  console.log('[worker] shutting down...');
  await worker.close();
  await pool.end();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

console.log('[worker] waiting for jobs on queue "review"');