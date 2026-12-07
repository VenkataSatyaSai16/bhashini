import { Router } from 'express';
import multer from 'multer';
import { testTTS, testNMT, testASR, testOCR, testPipelineA, testPipelineB } from '../controllers/bhashiniController.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
const router = Router();

router.post('/test-tts', testTTS);
router.post('/test-nmt', testNMT);
router.post('/test-asr', upload.single('audio_file'), testASR);
router.post('/test-ocr', upload.single('file'), testOCR);
router.post('/pipeline-a', upload.single('file'), testPipelineA);
router.post('/pipeline-b', upload.single('audio_file'), testPipelineB);

export default router;
