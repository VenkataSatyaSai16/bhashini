import { Router } from 'express';
import { 
  createServiceRequest, 
  getServiceRequestById, 
  updateStatus 
} from '../controllers/serviceRequestController.js';

const router = Router();

router.post('/', createServiceRequest);
router.get('/:id', getServiceRequestById);
router.patch('/:id/status', updateStatus);

export default router;

