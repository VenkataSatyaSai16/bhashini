import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import { db } from '../src/db/db.js';

test('GET /api/health includes database health status without leaking secrets', async () => {
  const res = await request(app).get('/api/health');
  assert.ok([200, 503].includes(res.status));
  assert.ok(res.body.services);
  assert.ok(res.body.services.database);
  assert.ok(typeof res.body.services.database.isConfigured === 'boolean');
  
  // Ensure no password or URI secrets are exposed in response
  const responseStr = JSON.stringify(res.body);
  assert.equal(responseStr.includes('postgres://'), false);
  assert.equal(responseStr.includes('password'), false);
});

test('Database module handles connection check gracefully when DB is offline or missing', async () => {
  const health = await db.checkConnection();
  assert.ok(health);
  assert.ok(['UP', 'DOWN'].includes(health.status));
});

