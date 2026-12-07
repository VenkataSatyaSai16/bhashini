import test from 'node:test';
import assert from 'node:assert/strict';
import supertest from 'supertest';
import app from '../src/app.js';

test('POST /api/service-requests creates request and tracks status', async () => {
  const res = await supertest(app)
    .post('/api/service-requests')
    .send({
      tableNumber: 4,
      requestType: 'WAITER_CALL',
      details: 'Assistance needed'
    });

  assert.equal(res.status, 201);
  assert.equal(res.body.data.status, 'SUBMITTED');

  const reqId = res.body.data.id;
  const updateRes = await supertest(app)
    .patch(`/api/service-requests/${reqId}/status`)
    .send({ status: 'ACKNOWLEDGED' });

  assert.equal(updateRes.status, 200);
  assert.equal(updateRes.body.data.status, 'ACKNOWLEDGED');
});

