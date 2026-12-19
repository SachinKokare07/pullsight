import "dotenv/config";
import { Worker, type Job } from "bullmq";
import { connection, type ReviewJobData } from "./queue/reviewQueue.js";
import { getInstallationClient } from "./github/app.js";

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

  for (const f of files) {
    console.log(
      `[worker]   ${f.status} ${f.filename} (+${f.additions} -${f.deletions})`,
    );
  }
  const summary =
    `Pullsight looked at ${files.length} changed file(s) in commit ${headSha.slice(0, 7)}:\n\n` +
    files
      .map(
        (f) => `- ${f.filename} (${f.status}, +${f.additions} -${f.deletions})`,
      )
      .join("\n");

  await octokit.rest.pulls.createReview({
    owner,
    repo: name,
    pull_number: prNumber,
    commit_id: headSha,
    event: "COMMENT",
    body: summary,
  });
  console.log(`[worker] done ${job.id}: ${files.length} file(s)`);
  return { files: files.length };
}

const worker = new Worker<ReviewJobData>("review", processReview, {
  connection,
  concurrency: 2,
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
