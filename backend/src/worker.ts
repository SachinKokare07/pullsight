import "dotenv/config";
import { createHash } from "node:crypto";
import { Worker, type Job } from "bullmq";
import { connection, type ReviewJobData } from "./queue/reviewQueue.js";
import { getInstallationClient } from "./github/app.js";
import {
  reviewFile,
  shouldReview,
  type ReviewedFinding,
} from "./review/reviewCode.js";

type FileFinding = ReviewedFinding & { file: string };

// A short, stable ID for a finding: same file + same problem type + same code line = same ID.
function fingerprint(x: FileFinding): string {
  return createHash("sha1")
    .update(`${x.file}|${x.category}|${x.lineText.trim()}`)
    .digest("hex")
    .slice(0, 12);
}

function formatComment(x: FileFinding): string {
  return (
    `**${x.severity.toUpperCase()}** (${x.category}): ${x.message}` +
    (x.suggestion ? `\n\n**Fix:** ${x.suggestion}` : "") +
    `\n\n<!-- pullsight:${fingerprint(x)} -->`
  );
}

async function processReview(job: Job<ReviewJobData>) {
  const { repo, prNumber, headSha, installationId } = job.data;
  console.log(
    `[worker] start ${job.id}: ${repo} PR #${prNumber} @ ${headSha.slice(0, 7)}`,
  );

  const octokit = await getInstallationClient(installationId);
  const [owner, name] = repo.split("/");

  const { data: files } = await octokit.rest.pulls.listFiles({
    owner,
    repo: name,
    pull_number: prNumber,
    per_page: 100,
  });

  const all: FileFinding[] = [];
  let reviewed = 0;
  for (const f of files) {
    console.log(
      `[worker]   ${f.status} ${f.filename} (+${f.additions} -${f.deletions})`,
    );
    if (!f.patch || !shouldReview(f.filename)) {
      console.log(`[worker]   skipped ${f.filename}`);
      continue;
    }
    const result = await reviewFile(f.filename, f.patch);
    reviewed++;
    console.log(
      `[worker]   ${f.filename}: ${result.findings.length} finding(s), ${result.dropped} dropped`,
    );
    for (const finding of result.findings)
      all.push({ ...finding, file: f.filename });
  }

  // Read the comments already on this PR and collect their fingerprints.
  const existing = await octokit.paginate(
    octokit.rest.pulls.listReviewComments,
    {
      owner,
      repo: name,
      pull_number: prNumber,
      per_page: 100,
    },
  );
  const seen = new Set<string>();
  for (const c of existing) {
    const m = c.body.match(/<!-- pullsight:([0-9a-f]{12}) -->/);
    if (m) seen.add(m[1]);
  }

  // Keep only findings we have not posted before, and drop repeats inside this run.
  const fresh: FileFinding[] = [];
  const inThisRun = new Set<string>();
  let alreadyPosted = 0;
  let repeatedInRun = 0;
  for (const x of all) {
    const fp = fingerprint(x);
    if (inThisRun.has(fp)) {
      repeatedInRun++;
      continue;
    }
    inThisRun.add(fp);
    if (seen.has(fp)) {
      alreadyPosted++;
      continue;
    }
    fresh.push(x);
  }
  console.log(
    `[worker]   ${all.length} finding(s): ${alreadyPosted} already posted, ${repeatedInRun} repeated in this run, ${fresh.length} new`,
  );

  if (fresh.length === 0) {
    console.log(`[worker] done ${job.id}: nothing new to post`);
    return { findings: 0 };
  }

  const header = `Pullsight reviewed ${reviewed} of ${files.length} changed file(s) in commit ${headSha.slice(0, 7)}.`;
  const comments = fresh.map((x) => ({
    path: x.file,
    line: x.line,
    side: "RIGHT" as const,
    body: formatComment(x),
  }));

  try {
    await octokit.rest.pulls.createReview({
      owner,
      repo: name,
      pull_number: prNumber,
      commit_id: headSha,
      event: "COMMENT",
      body: `${header}\n\nFound ${fresh.length} new issue(s). See the comments on the changed lines.`,
      comments,
    });
  } catch (err) {
    // If GitHub rejects an inline comment, post the findings as plain text instead of losing them.
    console.warn(
      `[worker] inline comments rejected, posting a text summary: ${(err as Error).message}`,
    );
    await octokit.rest.pulls.createReview({
      owner,
      repo: name,
      pull_number: prNumber,
      commit_id: headSha,
      event: "COMMENT",
      body:
        `${header}\n\n` +
        fresh
          .map(
            (x) =>
              `- \`${x.file}\` line ${x.line}: ${formatComment(x).replace(/\n\n/g, " ")}`,
          )
          .join("\n"),
    });
  }

  console.log(`[worker] done ${job.id}: ${fresh.length} new finding(s) posted`);
  return { findings: fresh.length };
}

const worker = new Worker<ReviewJobData>("review", processReview, {
  connection,
  concurrency: 1, // free API limits: review one job at a time
});

worker.on("failed", (job, err) => {
  console.error(
    `[worker] failed ${job?.id} (attempt ${job?.attemptsMade}): ${err.message}`,
  );
});

async function shutdown() {
  console.log("[worker] shutting down...");
  await worker.close();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

console.log('[worker] waiting for jobs on queue "review"');
