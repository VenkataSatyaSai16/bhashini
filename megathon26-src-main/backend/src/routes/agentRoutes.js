import { Router } from 'express';
import { startGoal, getRun, retryRun } from '../controllers/agentController.js';

const router = Router();

router.post('/goal', startGoal);
router.get('/runs/:runId', getRun);
router.post('/runs/:runId/retry', retryRun);

export default router;

