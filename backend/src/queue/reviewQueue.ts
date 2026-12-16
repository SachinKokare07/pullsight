import { Queue } from 'bullmq';
import { Redis } from 'ioredis';

// BullMQ requires maxRetriesPerRequest to be null on its Redis connection.
export const connection = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

export type ReviewJobData = {
  deliveryId: string;
  installationId: number;
  repo: string;
  prNumber: number;
  headSha: string;
  action: string;
};

export const reviewQueue = new Queue<ReviewJobData>('review', { connection });