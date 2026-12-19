import { Queue } from 'bullmq';
import { config } from '../config.js';

/** Shared queue name for assessment AI / report jobs. */
export const QUEUE_NAME = 'gccyuga';

let queue;

export function getQueue() {
  if (!queue) {
    queue = new Queue(QUEUE_NAME, {
      connection: { url: config.redisUrl },
    });
  }
  return queue;
}
