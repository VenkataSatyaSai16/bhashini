import test from 'node:test';
import assert from 'node:assert/strict';
import supertest from 'supertest';
import app from '../src/app.js';

test('GET /api/menu returns all dishes', async () => {
  const res = await supertest(app).get('/api/menu');
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.ok(res.body.count > 0);
});

test('GET /api/menu?vegOnly=true filters vegetarian items', async () => {
  const res = await supertest(app).get('/api/menu?vegOnly=true');
  assert.equal(res.status, 200);
  assert.ok(res.body.data.every(item => item.isVeg));
});

test('GET /api/menu/:id returns specific dish or 404', async () => {
  const validRes = await supertest(app).get('/api/menu/m1');
  assert.equal(validRes.status, 200);
  assert.equal(validRes.body.data.id, 'm1');

  const invalidRes = await supertest(app).get('/api/menu/nonexistent');
  assert.equal(invalidRes.status, 404);
});

