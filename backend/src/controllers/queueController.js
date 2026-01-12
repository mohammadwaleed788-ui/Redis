import { queue } from '../queue/queue.js';

export const enqueueTask = async (req, res, next) => {
    try {
        const { payload, durationMs } = req.body;
        const duration = Math.max(0, Number(durationMs ?? 2000));
        const task = await queue.enqueue({ payload, duration });
        res.status(202).json({ message: 'Enqueued', task });
    } catch (err) {
        next(err);
    }
};

export const getQueueStats = async (req, res, next) => {
    try {
        const [queued, processing] = await Promise.all([
            queue.size(),
            queue.processingCount(),
        ]);
        res.json({ queued, processing, concurrency: queue.concurrency });
    } catch (err) {
        next(err);
    }
};

export const getWorkersInfo = async (req, res) => {
    res.json({
        active: queue.workers.length,
        concurrency: queue.concurrency,
        isRunning: queue.isRunning
    });
};