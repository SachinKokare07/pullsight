import 'dotenv/config';
import Fastify from 'fastify';
import { verifySignature } from './webhook/verify.js';
import { Buffer } from 'node:buffer';

const app = Fastify({ logger: true });

// Keep the raw bytes: the signature is computed over the exact body GitHub sent.
app.addContentTypeParser('application/json', { parseAs: 'buffer' }, (_req, body, done) =>
  done(null, body)
);

app.get('/health', async () => ({ ok: true }));

app.post('/webhook', async (req, reply) => {
  const raw = req.body as Buffer;
  const sig = req.headers['x-hub-signature-256'] as string | undefined;

  if (!verifySignature(raw, sig, process.env.WEBHOOK_SECRET!)) {
    return reply.code(401).send({ error: 'invalid signature' });
  }

  const event = req.headers['x-github-event'];
  const delivery = req.headers['x-github-delivery'];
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

  return reply.code(202).send({ received: true });
});

app.listen({ port: Number(process.env.PORT ?? 3000), host: '0.0.0.0' });