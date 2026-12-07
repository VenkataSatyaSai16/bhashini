import test from 'node:test';
import assert from 'node:assert/strict';
import supertest from 'supertest';
import app from '../src/app.js';

test('POST /api/orders creates order with server calculated prices', async () => {
  const res = await supertest(app)
    .post('/api/orders')
    .send({
      items: [
        { dishId: 'm1', quantity: 2 } // m1 price is 240. Subtotal = 480. Tax = 24. Total = 504.
      ],
      tableNumber: 4,
      confirmedExplicitly: true
    });

  assert.equal(res.status, 201);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.totals.subtotal, 480);
  assert.equal(res.body.data.totals.grandTotal, 504);

  // Retrieve order
  const orderId = res.body.data.id;
  const getRes = await supertest(app).get(`/api/orders/${orderId}`);
  assert.equal(getRes.status, 200);
  assert.equal(getRes.body.data.id, orderId);
});

test('POST /api/orders fails if confirmedExplicitly is false or missing', async () => {
  const res = await supertest(app)
    .post('/api/orders')
    .send({
      items: [{ dishId: 'm1', quantity: 1 }],
      confirmedExplicitly: false
    });

  assert.equal(res.status, 400);
});

