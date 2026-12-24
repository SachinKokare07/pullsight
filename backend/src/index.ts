import 'dotenv/config';
import { Buffer } from 'node:buffer';
import Fastify from 'fastify';
import { verifySignature } from './webhook/verify.js';
import { reviewQueue } from './queue/reviewQueue.js';
import { initDb } from './db/db.js';
import { registerApi } from './api/routes.js';

const app = Fastify({ logger: true });

// Keep the raw bytes: the signature is computed over the exact body GitHub sent.
app.addContentTypeParser('application/json', { parseAs: 'buffer' }, (_req, body, done) =>
  done(null, body)
);

app.get('/health', async () => ({ ok: true }));

const REVIEWABLE_ACTIONS = new Set(['opened', 'synchronize', 'reopened']);

app.post('/webhook', async (req, reply) => {
  const raw = req.body as Buffer;
  const sig = req.headers['x-hub-signature-256'] as string | undefined;

  if (!verifySignature(raw, sig, process.env.WEBHOOK_SECRET!)) {
    return reply.code(401).send({ error: 'invalid signature' });
  }

  const event = req.headers['x-github-event'] as string;
  const delivery = req.headers['x-github-delivery'] as string;
  const payload = JSON.parse(raw.toString('utf8'));

  req.log.info(
    {
      event,
      delivery,
      action: payload.action,
      pr: payload.pull_request?.number,
      repo: payload.repository?.full_name,
    },
    'webhook received'
  );

  if (event === 'pull_request' && REVIEWABLE_ACTIONS.has(payload.action)) {
    const repo: string = payload.repository.full_name;
    const prNumber: number = payload.pull_request.number;
    const headSha: string = payload.pull_request.head.sha;

    // Same repo + PR + commit = same job ID, so duplicate deliveries are ignored.
    const jobId = `${repo.replace('/', '_')}-pr${prNumber}-${headSha}`;

    await reviewQueue.add(
      'review-pr',
      {
        deliveryId: delivery,
        installationId: payload.installation?.id,
        repo,
        prNumber,
        headSha,
        action: payload.action,
      },
      { jobId, attempts: 5, backoff: { type: 'exponential', delay: 15000 } }
    );

    req.log.info({ jobId }, 'review job queued');
  }

  return reply.code(202).send({ received: true });
});

await initDb();
registerApi(app);

app.listen({ port: Number(process.env.PORT ?? 3000), host: '0.0.0.0' });
