import { Router } from 'express';
import { ingestRecord, ingestBatch, getIngestionMetrics, assembleContextEndpoint } from '../controllers/ingestionController.js';

const router = Router();

router.post('/record', ingestRecord);
router.post('/batch', ingestBatch);
router.get('/metrics', getIngestionMetrics);
router.post('/assemble-context', assembleContextEndpoint);

export default router;

