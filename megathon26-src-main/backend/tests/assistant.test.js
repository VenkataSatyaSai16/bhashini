import test from 'node:test';
import assert from 'node:assert/strict';
import supertest from 'supertest';
import app from '../src/app.js';

test('POST /api/assistant/message handles valid voice query', async () => {
  const res = await supertest(app)
    .post('/api/assistant/message')
    .send({
      message: 'Find vegetarian dishes',
      language: 'en',
      profile: 'visual'
    });

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.ok(res.body.data.text.length > 0);
  assert.equal(res.body.data.actionType, 'FILTER_MENU');
});

test('POST /api/assistant/message rejects empty message with 400', async () => {
  const res = await supertest(app)
    .post('/api/assistant/message')
    .send({ message: '' });

  assert.equal(res.status, 400);
  assert.equal(res.body.error, 'VALIDATION_ERROR');
});

