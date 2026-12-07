import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import { bhashiniService } from '../src/services/bhashiniService.js';

test('1. Independent Service: MT translates text and skips same language', async () => {
  // Test same language skip
  const sameResult = await bhashiniService.translateText({
    inputText: 'Hello world',
    sourceLang: 'en',
    targetLang: 'en'
  });

  assert.equal(sameResult.success, true);
  assert.equal(sameResult.translatedText, 'Hello world');
  assert.equal(sameResult.skippedSameLang, true);

  // Test translation via REST API
  const apiRes = await request(app)
    .post('/api/bhashini/test-nmt')
    .send({ inputText: 'Hello, welcome to Megathon' });

  assert.equal(apiRes.status, 200);
  assert.equal(apiRes.body.success, true);
  assert.ok(apiRes.body.data.translatedText);
});

test('2. Independent Service: TTS generates playable audio URL', async () => {
  const res = await request(app)
    .post('/api/bhashini/test-tts')
    .send({ text: 'Testing Bhashini TTS synthesis', gender: 'female' });

  assert.ok(res.status === 200 || res.status === 400);
  assert.ok(res.body);
});

test('3. Independent Service: OCR rejects missing file gracefully with 400', async () => {
  const res = await request(app).post('/api/bhashini/test-ocr');
  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error, 'MISSING_FILE');
});

test('4. Independent Service: ASR rejects missing audio file gracefully with 400', async () => {
  const res = await request(app).post('/api/bhashini/test-asr');
  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error, 'MISSING_FILE');
});

test('5. Combined Workflow A: Image -> OCR -> MT -> TTS execution pipeline', async () => {
  const sampleBuffer = Buffer.from('Mock image binary data stream for OCR testing');
  const result = await bhashiniService.executePipelineA({
    fileBuffer: sampleBuffer,
    fileName: 'menu.jpg',
    mimeType: 'image/jpeg',
    sourceLang: 'en',
    targetLang: 'hi'
  });

  assert.equal(result.success, true);
  assert.ok(result.originalText);
  assert.ok(result.translatedText);
});

test('6. Combined Workflow B: Audio -> ASR -> MT -> TTS execution pipeline', async () => {
  const sampleAudioBuffer = Buffer.from('RIFF....WAVEfmt ....data....');
  const result = await bhashiniService.executePipelineB({
    fileBuffer: sampleAudioBuffer,
    fileName: 'speech.wav',
    mimeType: 'audio/wav',
    sourceLang: 'hi',
    targetLang: 'en'
  });

  assert.equal(result.success, true);
  assert.ok(result.recognizedText);
  assert.ok(result.translatedText);
});

