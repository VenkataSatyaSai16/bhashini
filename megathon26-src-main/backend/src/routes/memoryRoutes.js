import { Router } from 'express';
import {
  getMemories,
  saveMemory,
  proposeMemory,
  confirmMemory,
  deleteMemory,
  clearUserMemories,
  togglePersonalization
} from '../controllers/memoryController.js';

const router = Router();

router.get('/:userId', getMemories);
router.post('/', saveMemory);
router.post('/propose', proposeMemory);
router.post('/personalization', togglePersonalization);
router.post('/:id/confirm', confirmMemory);
router.delete('/:id', deleteMemory);
router.delete('/user/:userId', clearUserMemories);

export default router;

