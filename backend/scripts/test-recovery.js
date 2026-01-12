import { createClient } from 'redis';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config({ path: path.join(path.dirname(fileURLToPath(import.meta.url)), '../.env') });

const { RedisQueue } = await import('../src/queue/queue.js');

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const QUEUE_KEY = 'test:task:queue';
const PROCESSING_QUEUE = 'test:task:processing_list';

async function testRecovery() {
  console.log('--- Starting Recovery Test ---');
  console.log('Test Config:', { REDIS_URL, QUEUE_KEY, PROCESSING_QUEUE });

  const client = createClient({ url: REDIS_URL });
  await client.connect();

  await client.del(QUEUE_KEY);
  await client.del(PROCESSING_QUEUE);

  const stuckTask = { id: 'stuck-task-1', payload: { type: 'test' }, enqueuedAt: Date.now() };
  await client.rPush(PROCESSING_QUEUE, JSON.stringify(stuckTask));
  console.log('Simulated stuck task:', stuckTask.id);

  const countBefore = await client.lLen(PROCESSING_QUEUE);
  console.log('Processing list size before recovery:', countBefore);

  const queue = new RedisQueue({
    queueKey: QUEUE_KEY,
    processingKey: PROCESSING_QUEUE,
    redisUrl: REDIS_URL
  });
  console.log('Queue Config:', {
    queueKey: queue.queueKey,
    processingKey: queue.processingKey
  });

  await queue.connect();

  await new Promise(r => setTimeout(r, 1000));

  const countAfterProcessing = await client.lLen(PROCESSING_QUEUE);
  const countQueue = await client.lLen(QUEUE_KEY);

  const itemsInProcessing = await client.lRange(PROCESSING_QUEUE, 0, -1);
  const itemsInQueue = await client.lRange(QUEUE_KEY, 0, -1);

  console.log('Processing list size after recovery:', countAfterProcessing);
  console.log('Items in Processing:', itemsInProcessing);
  console.log('Queue size after recovery:', countQueue);
  console.log('Items in Queue:', itemsInQueue);

  await client.disconnect();

  if (countAfterProcessing === 0 && countQueue === 1) {
    console.log('SUCCESS: Task recovered/moved back to queue.');
    process.exit(0);
  } else {
    console.error('FAILURE: Recovery did not work as expected.');
    process.exit(1);
  }
}

testRecovery().catch((err) => {
  console.error(err);
  process.exit(1);
});
