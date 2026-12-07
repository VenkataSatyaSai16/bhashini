import { Router } from 'express';
import multer from 'multer';
import { uploadAndProcessOCR, askDocumentQuestion } from '../controllers/documentController.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit per problem spec
});

const router = Router();

router.post('/ocr', upload.single('file'), uploadAndProcessOCR);
router.post('/ask', askDocumentQuestion);

export default router;

