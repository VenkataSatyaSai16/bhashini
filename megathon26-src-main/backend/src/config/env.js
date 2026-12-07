import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

export const config = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:3000',
  databaseUrl: process.env.DATABASE_URL || '',
  gemini: {
    apiKey: process.env.GROQ_API_KEY || process.env.groq_api_key || process.env.GEMINI_API_KEY || '',
    model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile'
  },
  groq: {
    apiKey: process.env.GROQ_API_KEY || process.env.groq_api_key || '',
    model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile'
  },
  anuvaad: {
    accessToken: process.env.ANUVAAD_ACCESS_TOKEN || '',
    ttsUrl: process.env.ANUVAAD_TTS_URL || '',
    asrUrl: process.env.ANUVAAD_ASR_URL || '',
    nmtUrl: process.env.ANUVAAD_NMT_URL || '',
    ocrUrl: process.env.ANUVAAD_OCR_URL || ''
  }
};
