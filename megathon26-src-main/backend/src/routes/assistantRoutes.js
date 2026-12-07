import { Router } from 'express';
import { handleMessage, handleIntent, handleOnboarding } from '../controllers/assistantController.js';

const router = Router();

router.post('/message', handleMessage);
router.post('/intent', handleIntent);
router.post('/onboard', handleOnboarding);

export default router;
