import { queue } from './queue.js';

async function handler(task) {
  const { id, payload } = task;
  const duration = payload?.durationMs || payload?.duration || 2000;

  console.log(`[Worker] Starting task ${task.id}, duration: ${duration}ms`);

  await new Promise((resolve) => setTimeout(resolve, duration));

  console.log(`[Worker] Completed task ${task.id}`);
  return { success: true, taskId: id };
}

export function startWorker() {
  queue.process(handler);
  console.log(`Worker started with concurrency: ${queue.concurrency}`);
}

export function stopWorker() {
  return queue.stop();
}

process.on('SIGINT', async () => {
  console.log('Received SIGINT. Shutting down worker...');
  await stopWorker();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('Received SIGTERM. Shutting down worker...');
  await stopWorker();
  process.exit(0);
});