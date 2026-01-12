import { createClient } from 'redis';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config({ path: path.join(path.dirname(fileURLToPath(import.meta.url)), '../.env') });

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const QUEUE_KEY = process.env.REDIS_QUEUE_KEY || 'task:queue';
const PROCESSING_QUEUE = process.env.REDIS_PROCESSING_QUEUE || 'task:processing_list';

async function check() {
    const client = createClient({ url: REDIS_URL });
    client.on('error', (err) => console.log('Redis Client Error', err));

    await client.connect();

    const queueLength = await client.lLen(QUEUE_KEY);
    const processingCount = await client.lLen(PROCESSING_QUEUE);
    const processingItems = await client.lRange(PROCESSING_QUEUE, 0, -1);

    console.log('--- Configuration ---');
    console.log('REDIS_URL:', REDIS_URL);
    console.log('QUEUE_KEY:', QUEUE_KEY);
    console.log('PROCESSING_LIST:', PROCESSING_QUEUE);

    console.log('\n--- State ---');
    console.log('Queue Length (Wait):', queueLength);
    console.log('Processing Count (Active):', processingCount);
    console.log('Processing Items:', processingItems);

    await client.disconnect();
}

check().catch(console.error);
