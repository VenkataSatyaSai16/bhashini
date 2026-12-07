import { Router } from 'express';
import { getUserPermissions, updateUserPermissions, getAuditLogs } from '../controllers/securityController.js';
import { requireAuth, enforceUserMatch } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/permissions/:userId', requireAuth, enforceUserMatch, getUserPermissions);
router.post('/permissions', requireAuth, enforceUserMatch, updateUserPermissions);
router.get('/audit-logs/:userId', requireAuth, enforceUserMatch, getAuditLogs);

export default router;

