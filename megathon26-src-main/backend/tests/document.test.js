import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';

test('POST /api/document/ask returns grounded AI response', async () => {
  const res = await request(app)
    .post('/api/document/ask')
    .send({
      question: 'Is there any vegetarian item?',
      documentText: '1. Paneer Butter Masala - ₹280 (Vegetarian)\n2. Chicken Biryani - ₹350',
      language: 'en',
      profile: 'visual'
    });

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.ok(res.body.data);
  assert.ok(typeof res.body.data.answer === 'string');
});

test('POST /api/assistant/intent parses voice commands', async () => {
  const res = await request(app)
    .post('/api/assistant/intent')
    .send({
      commandText: 'open upload document',
      language: 'en'
    });

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.intent, 'NAVIGATE');
  assert.equal(res.body.data.target, 'upload');
});

