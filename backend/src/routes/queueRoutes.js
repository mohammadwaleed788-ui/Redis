import { Router } from 'express';
import { 
  enqueueTask, 
  getQueueStats, 
  getWorkersInfo 
} from '../controllers/queueController.js';

const router = Router();

router.post('/enqueue', enqueueTask);
router.get('/stats', getQueueStats);
router.get('/workers', getWorkersInfo);

export default router;