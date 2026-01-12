import { Router } from 'express';
import queueRouter from './queueRoutes.js';

const router = Router();

router.get('/', (req, res) => {
  res.json({ message: 'Welcome to the API' });
});

router.use('/queue', queueRouter);

export default router;
