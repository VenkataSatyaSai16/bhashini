import { bhashiniService } from '../services/bhashiniService.js';
import { testTtsSchema, testNmtSchema } from '../validators/bhashiniValidator.js';

export const testTTS = async (req, res, next) => {
  try {
    const validated = testTtsSchema.parse(req.body);
    const result = await bhashiniService.synthesizeSpeech(validated);

    if (!result.success) {
      return res.status(result.status || 400).json({
        success: false,
        message: result.message,
        data: result
      });
    }

    res.json({
      success: true,
      message: "AnuvaadHub TTS synthesized audio successfully",
      data: result
    });
  } catch (error) {
    next(error);
  }
};

export const testNMT = async (req, res, next) => {
  try {
    const validated = testNmtSchema.parse(req.body);
    const result = await bhashiniService.translateText(validated);

    if (!result.success) {
      return res.status(result.status || 400).json({
        success: false,
        message: result.message,
        data: result
      });
    }

    res.json({
      success: true,
      message: "AnuvaadHub NMT translated text successfully",
      data: result
    });
  } catch (error) {
    next(error);
  }
};

export const testASR = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'MISSING_FILE',
        message: "No audio file uploaded under field name 'audio_file'"
      });
    }

    const result = await bhashiniService.transcribeAudio({
      fileBuffer: req.file.buffer,
      fileName: req.file.originalname || 'audio.wav',
      mimeType: req.file.mimetype || 'audio/wav'
    });

    if (!result.success) {
      return res.status(result.status || 400).json({
        success: false,
        message: result.message,
        data: result
      });
    }

    res.json({
      success: true,
      message: "AnuvaadHub ASR transcribed audio successfully",
      data: result
    });
  } catch (error) {
    next(error);
  }
};

export const testOCR = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'MISSING_FILE',
        message: "No image file uploaded under field name 'file'"
      });
    }

    const targetLang = req.body.language || req.body.targetLang || req.query.language || 'en';

    const result = await bhashiniService.performOCR({
      fileBuffer: req.file.buffer,
      fileName: req.file.originalname || 'image.jpg',
      mimeType: req.file.mimetype || 'image/jpeg',
      targetLang
    });

    if (!result.success) {
      return res.status(result.status || 400).json({
        success: false,
        message: result.message,
        data: result
      });
    }

    res.json({
      success: true,
      message: "AnuvaadHub OCR decoded image successfully",
      data: result
    });
  } catch (error) {
    next(error);
  }
};

export const testPipelineA = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No image file uploaded under field name 'file'"
      });
    }

    const { sourceLang = 'en', targetLang = 'hi' } = req.body;
    const result = await bhashiniService.executePipelineA({
      fileBuffer: req.file.buffer,
      fileName: req.file.originalname || 'image.jpg',
      mimeType: req.file.mimetype || 'image/jpeg',
      sourceLang,
      targetLang
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

export const testPipelineB = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No audio file uploaded under field name 'audio_file'"
      });
    }

    const { sourceLang = 'hi', targetLang = 'en' } = req.body;
    const result = await bhashiniService.executePipelineB({
      fileBuffer: req.file.buffer,
      fileName: req.file.originalname || 'audio.wav',
      mimeType: req.file.mimetype || 'audio/wav',
      sourceLang,
      targetLang
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};
