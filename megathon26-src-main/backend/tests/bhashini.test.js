import test from 'node:test';
import assert from 'node:assert/strict';
import supertest from 'supertest';
import app from '../src/app.js';

test('POST /api/bhashini/test-tts handles AnuvaadHub payload', async () => {
  const res = await supertest(app)
    .post('/api/bhashini/test-tts')
    .send({
      text: 'Hello, I am a voice synthesis request.',
      gender: 'male'
    });

  assert.ok(res.status === 200 || res.status === 400);
  assert.ok(res.body.message);
});

test('POST /api/bhashini/test-nmt handles AnuvaadHub payload', async () => {
  const res = await supertest(app)
    .post('/api/bhashini/test-nmt')
    .send({
      inputText: 'Hello, how are you?'
    });

  assert.ok(res.status === 200 || res.status === 400);
  assert.ok(res.body.message);
});

test('POST /api/bhashini/test-asr rejects missing file with 400', async () => {
  const res = await supertest(app)
    .post('/api/bhashini/test-asr');

  assert.equal(res.status, 400);
  assert.equal(res.body.error, 'MISSING_FILE');
});

test('POST /api/bhashini/test-ocr rejects missing file with 400', async () => {
  const res = await supertest(app)
    .post('/api/bhashini/test-ocr');

  assert.equal(res.status, 400);
  assert.equal(res.body.error, 'MISSING_FILE');
});
