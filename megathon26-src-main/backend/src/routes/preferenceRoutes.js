import { Router } from 'express';
import { getPreferences, updatePreferences, clearPreferences, deletePreferences } from '../controllers/preferenceController.js';

const router = Router();

router.get('/:userId', getPreferences);
router.post('/', updatePreferences);
router.delete('/:userId/clear', clearPreferences);
router.delete('/:userId', deletePreferences);

export default router;

