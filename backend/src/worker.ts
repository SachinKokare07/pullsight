import 'dotenv/config';
import { Worker, type Job } from 'bullmq';
import { connection, type ReviewJobData } from './queue/reviewQueue.js';

async function processReview(job: Job<ReviewJobData>) {
  const { repo, prNumber, headSha } = job.data;
  console.log(`[worker] start ${job.id}: ${repo} PR #${prNumber} @ ${headSha.slice(0, 7)}`);

  // Placeholder for the real pipeline: fetch diff, build context, LLM review, post comments.
  await new Promise((resolve) => setTimeout(resolve, 2000));

  console.log(`[worker] done ${job.id}`);
  return { reviewed: true };
}

const worker = new Worker<ReviewJobData>('review', processReview, {
  connection,
  concurrency: 2,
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