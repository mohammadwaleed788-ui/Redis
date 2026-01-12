import { createClient } from 'redis';
import { v4 as uuidv4 } from 'uuid';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const QUEUE_KEY = process.env.REDIS_QUEUE_KEY || 'task:queue';
const PROCESSING_KEY = process.env.REDIS_PROCESSING_QUEUE || 'task:processing_list';
const DEFAULT_CONCURRENCY = Number(process.env.QUEUE_CONCURRENCY || 5);

export class RedisQueue {
  constructor({
    redisUrl = REDIS_URL,
    queueKey = QUEUE_KEY,
    processingKey = PROCESSING_KEY,
    concurrency = DEFAULT_CONCURRENCY
  } = {}) {
    this.queueKey = queueKey;
    this.processingKey = processingKey;
    this._concurrency = concurrency;
    this.client = createClient({ url: redisUrl });
    this.connected = false;
    this.workers = [];
    this.isRunning = false;
    this.activeCount = 0;
  }

  get concurrency() {
    return this._concurrency;
  }

  set concurrency(value) {
    this._concurrency = Math.max(1, DEFAULT_CONCURRENCY);
  }

  async connect() {
    if (this.connected) return;
    this.client.on('error', (err) => console.error('Redis Client Error', err));
    await this.client.connect();
    this.connected = true;
    await this.recover();
  }

  async recover() {
    try {
      const count = await this.client.lLen(this.processingKey);
      if (count > 0) {
        console.log(`[Queue] Recovering ${count} stuck tasks...`);
        for (let i = 0; i < count; i++) {
          await this.client.lMove(this.processingKey, this.queueKey, 'RIGHT', 'RIGHT');
        }
      }
    } catch (error) {
      console.error('[Queue] Recovery failed:', error.message);
    }
  }

  async enqueue(payload) {
    await this.connect();
    const task = {
      id: uuidv4(),
      payload,
      enqueuedAt: Date.now()
    };
    await this.client.rPush(this.queueKey, JSON.stringify(task));
    console.log(`[Queue] Enqueued task ${task.id}`);
    return task;
  }

  async size() {
    await this.connect();
    return this.client.lLen(this.queueKey);
  }

  async processingCount() {
    await this.connect();
    return this.client.lLen(this.processingKey);
  }

  async _safeFetchNext() {
    const processingCount = await this.processingCount();

    if (processingCount >= this._concurrency) {
      return null;
    }

    const taskStr = await this.client.lMove(this.queueKey, this.processingKey, 'LEFT', 'RIGHT');
    return taskStr ? JSON.parse(taskStr) : null;
  }

  async _complete(task) {
    try {
      await this.client.lRem(this.processingKey, 1, JSON.stringify(task));
    } catch (e) {
      console.error('[Queue] Error completing task:', e);
    }
  }

  async process(handler) {
    await this.connect();

    console.log(`[Queue] Starting processor with concurrency: ${this._concurrency}`);
    this.isRunning = true;

    for (let i = 0; i < this._concurrency; i++) {
      this._startWorker(i, handler);
    }
  }

  async _startWorker(workerId, handler) {
    const workerLoop = async () => {
      console.log(`[Worker ${workerId}] Started`);

      while (this.isRunning) {
        try {
          const task = await this._safeFetchNext();

          if (task) {
            console.log(`[Worker ${workerId}] Processing task ${task.id}`);

            try {
              await handler(task);
              console.log(`[Worker ${workerId}] Completed task ${task.id}`);
            } catch (error) {
              console.error(`[Worker ${workerId}] Task ${task.id} failed:`, error);
            } finally {
              await this._complete(task);
            }
          } else {
            await new Promise(resolve => setTimeout(resolve, 100));
          }
        } catch (error) {
          console.error(`[Worker ${workerId}] Error in loop:`, error);
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }

      console.log(`[Worker ${workerId}] Stopped`);
    };

    workerLoop();
    this.workers.push(workerLoop);
  }

  async stop() {
    console.log('[Queue] Stopping all workers...');
    this.isRunning = false;

    await new Promise(resolve => setTimeout(resolve, 2000));
  }
}

export const queue = new RedisQueue({});