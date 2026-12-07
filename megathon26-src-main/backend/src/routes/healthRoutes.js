import { Router } from 'express';
import { getHealth, verifyDbReadWrite } from '../controllers/healthController.js';

const router = Router();

router.get('/', getHealth);
router.get('/db-test', verifyDbReadWrite);

export default router;
