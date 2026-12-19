import 'dotenv/config';
import { Worker, type Job } from 'bullmq';
import { connection, type ReviewJobData } from './queue/reviewQueue.js';
import { getInstallationClient } from './github/app.js';
import { reviewFile, shouldReview, type Finding } from './review/reviewCode.js';

type FileFinding = Finding & { file: string };

async function processReview(job: Job<ReviewJobData>) {
  const { repo, prNumber, headSha, installationId } = job.data;
  console.log(`[worker] start ${job.id}: ${repo} PR #${prNumber} @ ${headSha.slice(0, 7)}`);

  const octokit = await getInstallationClient(installationId);
  const [owner, name] = repo.split('/');

  const { data: files } = await octokit.rest.pulls.listFiles({
    owner,
    repo: name,
    pull_number: prNumber,
    per_page: 100,
  });

  const all: FileFinding[] = [];
  for (const f of files) {
    console.log(`[worker]   ${f.status} ${f.filename} (+${f.additions} -${f.deletions})`);
    if (!f.patch || !shouldReview(f.filename)) {
      console.log(`[worker]   skipped ${f.filename}`);
      continue;
    }
    const result = await reviewFile(f.filename, f.patch);
    console.log(
      `[worker]   ${f.filename}: ${result.findings.length} finding(s), ${result.dropped} dropped`
    );
    for (const finding of result.findings) all.push({ ...finding, file: f.filename });
  }

  const header = `Pullsight reviewed ${files.length} changed file(s) in commit ${headSha.slice(0, 7)}.`;
  const body =
    all.length === 0
      ? `${header}\n\nNo backend issues found.`
      : `${header}\n\n` +
        all
          .map(
            (x) =>
              `- **${x.severity.toUpperCase()}** \`${x.file}\` line ${x.line} (${x.category}): ${x.message}` +
              (x.suggestion ? ` Fix: ${x.suggestion}` : '')
          )
          .join('\n');

  await octokit.rest.pulls.createReview({
    owner,
    repo: name,
    pull_number: prNumber,
    commit_id: headSha,
    event: 'COMMENT',
    body,
  });

  console.log(`[worker] done ${job.id}: ${all.length} finding(s) posted`);
  return { findings: all.length };
}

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
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

console.log('[worker] waiting for jobs on queue "review"');