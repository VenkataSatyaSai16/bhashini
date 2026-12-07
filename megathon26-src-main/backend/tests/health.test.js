import test from 'node:test';
import assert from 'node:assert/strict';
import supertest from 'supertest';
import app from '../src/app.js';

test('GET /api/health returns UP status', async () => {
  const res = await supertest(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'UP');
  assert.equal(res.body.name, 'Drishti Multilingual Accessibility API');
});

