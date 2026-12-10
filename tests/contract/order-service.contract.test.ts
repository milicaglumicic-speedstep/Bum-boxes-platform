import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOrderApp, type OrderAppInstance } from '../../services/order-service/src/app.js';
import { AppError } from '../../services/order-service/src/middleware/error-handler.js';

describe('order-service API contract', () => {
  let instance: OrderAppInstance;
  const internalKey = 'contract-internal-key';
  const validStaffCookie = 'bum_staff_session=valid-staff-token';

  beforeAll(() => {
    instance = createOrderApp({
      dbPath: ':memory:',
      internalServiceKey: internalKey,
      catalogClientOverride: {
        getQuote: async (cfg) => ({
          unitPriceRsd: 2450,
          totalPriceRsd: 2450 * cfg.quantity,
          currency: 'RSD'
        })
      },
      authClientOverride: {
        verifySession: async (token: string) => {
          if (token === 'valid-staff-token') {
            return { id: 1, email: 'staff@bumkutije.rs', displayName: 'Radionica' };
          }
          throw new AppError(401, 'UNAUTHORIZED', 'Sesija nije validna.');
        }
      }
    });
  });

  afterAll(() => {
    instance.db.close();
  });

  const validOrderBody = {
    boxConfig: {
      sizePreset: 'standard',
      colorMode: 'single',
      primaryColor: 'Zlatna',
      mechanism: 'popup_cubes',
      sideFillingType: 'sweets',
      sideSweetId: 'kinder_chocolate',
      centerGiftType: 'sweets',
      centerSweetId: 'kinder_chocolate',
      quantity: 1
    },
    customer: {
      name: 'Jelena Nikolić',
      phone: '+38164111222',
      email: 'jelena@example.com',
      address: 'Nemanjina 4',
      city: 'Beograd',
      postalCode: '11000'
    }
  };

  it('POST /api/orders creates order in ordered status (201) and GET /api/orders/track/:code returns it without PII (200)', async () => {
    const created = await request(instance.app).post('/api/orders').send(validOrderBody);
    expect(created.status).toBe(201);
    expect(created.body.status).toBe('ordered');
    expect(created.body.trackingCode).toMatch(/^BUM-\d{4}-[A-Z0-9]{6}$/);

    // Case-insensitive + whitespace lookup
    const tracked = await request(instance.app).get(
      `/api/orders/track/${encodeURIComponent(`  ${(created.body.trackingCode as string).toLowerCase()}  `)}`
    );
    expect(tracked.status).toBe(200);
    expect(tracked.body.status).toBe('ordered');
    expect(tracked.body.customer).toBeUndefined();
  });

  it('POST /api/orders returns 400 on invalid customer payload', async () => {
    const res = await request(instance.app).post('/api/orders').send({
      boxConfig: validOrderBody.boxConfig,
      customer: { name: 'A', phone: '1', email: 'bad', address: '', city: '', postalCode: '' }
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/orders/track/:code returns 400 for malformed code and 404 for unknown code', async () => {
    const bad = await request(instance.app).get('/api/orders/track/invalid-code');
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');

    const missing = await request(instance.app).get('/api/orders/track/BUM-2026-ZZZZZZ');
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('ORDER_NOT_FOUND');
  });

  it('GET /api/orders/internal/:id requires internal key (401), validates ID (400), handles missing (404), and returns authoritative payment summary (200)', async () => {
    const created = await request(instance.app).post('/api/orders').send(validOrderBody);
    const id = created.body.id as number;

    const unauth = await request(instance.app).get(`/api/orders/internal/${id}`);
    expect(unauth.status).toBe(401);
    expect(unauth.body.error.code).toBe('UNAUTHORIZED_SERVICE');

    const badId = await request(instance.app)
      .get('/api/orders/internal/not-a-number')
      .set('x-internal-service-key', internalKey);
    expect(badId.status).toBe(400);
    expect(badId.body.error.code).toBe('VALIDATION_ERROR');

    const missing = await request(instance.app)
      .get('/api/orders/internal/999999')
      .set('x-internal-service-key', internalKey);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('ORDER_NOT_FOUND');

    const ok = await request(instance.app)
      .get(`/api/orders/internal/${id}`)
      .set('x-internal-service-key', internalKey);
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({
      id,
      trackingCode: created.body.trackingCode,
      status: 'ordered',
      totalPriceRsd: 2450
    });
  });

  it('GET /api/orders/internal/by-code/:trackingCode requires internal key (401), validates code (400), handles missing (404), and resolves normalized tracking code (200)', async () => {
    const created = await request(instance.app).post('/api/orders').send(validOrderBody);
    const id = created.body.id as number;
    const trackingCode = created.body.trackingCode as string;

    const noKey = await request(instance.app).get(`/api/orders/internal/by-code/${trackingCode}`);
    expect(noKey.status).toBe(401);
    expect(noKey.body.error.code).toBe('UNAUTHORIZED_SERVICE');

    const forgedKey = await request(instance.app)
      .get(`/api/orders/internal/by-code/${trackingCode}`)
      .set('x-internal-service-key', 'forged-key');
    expect(forgedKey.status).toBe(401);
    expect(forgedKey.body.error.code).toBe('UNAUTHORIZED_SERVICE');

    const badCode = await request(instance.app)
      .get('/api/orders/internal/by-code/not-valid')
      .set('x-internal-service-key', internalKey);
    expect(badCode.status).toBe(400);
    expect(badCode.body.error.code).toBe('VALIDATION_ERROR');

    const missing = await request(instance.app)
      .get('/api/orders/internal/by-code/BUM-2026-ZZZZZZ')
      .set('x-internal-service-key', internalKey);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('ORDER_NOT_FOUND');

    const ok = await request(instance.app)
      .get(`/api/orders/internal/by-code/${encodeURIComponent(`  ${trackingCode.toLowerCase()}  `)}`)
      .set('x-internal-service-key', internalKey);
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({
      id,
      trackingCode,
      status: 'ordered',
      totalPriceRsd: 2450
    });
  });

  it('POST /api/orders/:id/mark-paid requires internal service key (401) and transitions ordered -> paid (200)', async () => {
    const created = await request(instance.app).post('/api/orders').send(validOrderBody);
    const id = created.body.id as number;

    const unauth = await request(instance.app)
      .post(`/api/orders/${id}/mark-paid`)
      .send({ paymentReference: 'pi_123' });
    expect(unauth.status).toBe(401);

    const paid = await request(instance.app)
      .post(`/api/orders/${id}/mark-paid`)
      .set('x-internal-service-key', internalKey)
      .send({ paymentReference: 'pi_123' });
    expect(paid.status).toBe(200);
    expect(paid.body.status).toBe('paid');
  });

  it('Staff order endpoints reject missing or invalid session cookies with 401', async () => {
    const noCookieList = await request(instance.app).get('/api/staff/orders');
    expect(noCookieList.status).toBe(401);
    expect(noCookieList.body.error.code).toBe('UNAUTHORIZED');

    const badCookieGet = await request(instance.app)
      .get('/api/staff/orders/1')
      .set('Cookie', 'bum_staff_session=invalid-token');
    expect(badCookieGet.status).toBe(401);
    expect(badCookieGet.body.error.code).toBe('UNAUTHORIZED');

    const noCookiePatch = await request(instance.app)
      .patch('/api/staff/orders/1/status')
      .send({ status: 'created' });
    expect(noCookiePatch.status).toBe(401);
    expect(noCookiePatch.body.error.code).toBe('UNAUTHORIZED');
  });

  it('GET /api/staff/orders lists orders (200), supports status filter, and rejects invalid status filter (400)', async () => {
    const allRes = await request(instance.app)
      .get('/api/staff/orders')
      .set('Cookie', validStaffCookie);
    expect(allRes.status).toBe(200);
    expect(Array.isArray(allRes.body.orders)).toBe(true);
    expect(allRes.body.orders.length).toBeGreaterThan(0);

    const paidRes = await request(instance.app)
      .get('/api/staff/orders?status=paid')
      .set('Cookie', validStaffCookie);
    expect(paidRes.status).toBe(200);
    expect(
      (paidRes.body.orders as Array<{ status: string }>).every((o) => o.status === 'paid')
    ).toBe(true);

    const badFilter = await request(instance.app)
      .get('/api/staff/orders?status=in_production')
      .set('Cookie', validStaffCookie);
    expect(badFilter.status).toBe(400);
    expect(badFilter.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/staff/orders/:id returns full order (200), 400 on bad ID, and 404 on unknown ID', async () => {
    const created = await request(instance.app).post('/api/orders').send(validOrderBody);
    const id = created.body.id as number;

    const ok = await request(instance.app)
      .get(`/api/staff/orders/${id}`)
      .set('Cookie', validStaffCookie);
    expect(ok.status).toBe(200);
    expect(ok.body.id).toBe(id);
    expect(ok.body.customer.email).toBe(validOrderBody.customer.email);

    const badId = await request(instance.app)
      .get('/api/staff/orders/abc')
      .set('Cookie', validStaffCookie);
    expect(badId.status).toBe(400);
    expect(badId.body.error.code).toBe('VALIDATION_ERROR');

    const missing = await request(instance.app)
      .get('/api/staff/orders/999999')
      .set('Cookie', validStaffCookie);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('ORDER_NOT_FOUND');
  });

  it('PATCH /api/staff/orders/:id/status enforces sequential paid -> created -> shipped (200) and rejects invalid transitions/IDs (400/404)', async () => {
    const created = await request(instance.app).post('/api/orders').send(validOrderBody);
    const id = created.body.id as number;

    // Cannot skip ordered -> created
    const skipOrdered = await request(instance.app)
      .patch(`/api/staff/orders/${id}/status`)
      .set('Cookie', validStaffCookie)
      .send({ status: 'created' });
    expect(skipOrdered.status).toBe(400);
    expect(skipOrdered.body.error.code).toBe('INVALID_STATE_TRANSITION');

    // Move ordered -> paid via internal mark-paid
    await request(instance.app)
      .post(`/api/orders/${id}/mark-paid`)
      .set('x-internal-service-key', internalKey)
      .send({ paymentReference: 'pi_staff_contract' });

    // Cannot skip paid -> shipped
    const skipPaid = await request(instance.app)
      .patch(`/api/staff/orders/${id}/status`)
      .set('Cookie', validStaffCookie)
      .send({ status: 'shipped' });
    expect(skipPaid.status).toBe(400);
    expect(skipPaid.body.error.code).toBe('INVALID_STATE_TRANSITION');

    // Valid paid -> created -> shipped
    const toCreated = await request(instance.app)
      .patch(`/api/staff/orders/${id}/status`)
      .set('Cookie', validStaffCookie)
      .send({ status: 'created' });
    expect(toCreated.status).toBe(200);
    expect(toCreated.body.status).toBe('created');

    const toShipped = await request(instance.app)
      .patch(`/api/staff/orders/${id}/status`)
      .set('Cookie', validStaffCookie)
      .send({ status: 'shipped' });
    expect(toShipped.status).toBe(200);
    expect(toShipped.body.status).toBe('shipped');

    // Cannot move backward shipped -> created
    const backward = await request(instance.app)
      .patch(`/api/staff/orders/${id}/status`)
      .set('Cookie', validStaffCookie)
      .send({ status: 'created' });
    expect(backward.status).toBe(400);
    expect(backward.body.error.code).toBe('INVALID_STATE_TRANSITION');

    // Unsupported status value -> 400
    const unsupported = await request(instance.app)
      .patch(`/api/staff/orders/${id}/status`)
      .set('Cookie', validStaffCookie)
      .send({ status: 'cancelled' });
    expect(unsupported.status).toBe(400);
    expect(unsupported.body.error.code).toBe('VALIDATION_ERROR');

    // Unknown order ID -> 404
    const missing = await request(instance.app)
      .patch('/api/staff/orders/999999/status')
      .set('Cookie', validStaffCookie)
      .send({ status: 'created' });
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('ORDER_NOT_FOUND');
  });

  it('POST /api/orders/track/:trackingCode/cancel cancels ordered orders without PII (200) and rejects malformed/missing/non-ordered orders', async () => {
    const unpaid = await request(instance.app).post('/api/orders').send(validOrderBody);
    const trackingCode = unpaid.body.trackingCode as string;

    const badCode = await request(instance.app).post('/api/orders/track/bad-code/cancel');
    expect(badCode.status).toBe(400);
    expect(badCode.body.error.code).toBe('VALIDATION_ERROR');

    const missing = await request(instance.app).post('/api/orders/track/BUM-2026-ZZZZZZ/cancel');
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('ORDER_NOT_FOUND');

    // Normalized lowercase/padded cancellation succeeds and omits PII
    const canceled = await request(instance.app).post(
      `/api/orders/track/${encodeURIComponent(`  ${trackingCode.toLowerCase()}  `)}/cancel`
    );
    expect(canceled.status).toBe(200);
    expect(canceled.body.trackingCode).toBe(trackingCode);
    expect(canceled.body.status).toBe('canceled');
    expect(canceled.body.customer).toBeUndefined();
    expect(canceled.body.id).toBeUndefined();

    // Re-canceling terminal canceled order fails with 400 INVALID_STATE_TRANSITION
    const secondCancel = await request(instance.app).post(`/api/orders/track/${trackingCode}/cancel`);
    expect(secondCancel.status).toBe(400);
    expect(secondCancel.body.error.code).toBe('INVALID_STATE_TRANSITION');

    // Paid / created / shipped orders cannot be canceled
    const paidOrder = await request(instance.app).post('/api/orders').send(validOrderBody);
    const paidId = paidOrder.body.id as number;
    const paidCode = paidOrder.body.trackingCode as string;

    await request(instance.app)
      .post(`/api/orders/${paidId}/mark-paid`)
      .set('x-internal-service-key', internalKey)
      .send({ paymentReference: 'pi_cancel_guard' });

    const cancelPaid = await request(instance.app).post(`/api/orders/track/${paidCode}/cancel`);
    expect(cancelPaid.status).toBe(400);
    expect(cancelPaid.body.error.code).toBe('INVALID_STATE_TRANSITION');

    await request(instance.app)
      .patch(`/api/staff/orders/${paidId}/status`)
      .set('Cookie', validStaffCookie)
      .send({ status: 'created' });
    const cancelCreated = await request(instance.app).post(`/api/orders/track/${paidCode}/cancel`);
    expect(cancelCreated.status).toBe(400);
    expect(cancelCreated.body.error.code).toBe('INVALID_STATE_TRANSITION');

    await request(instance.app)
      .patch(`/api/staff/orders/${paidId}/status`)
      .set('Cookie', validStaffCookie)
      .send({ status: 'shipped' });
    const cancelShipped = await request(instance.app).post(`/api/orders/track/${paidCode}/cancel`);
    expect(cancelShipped.status).toBe(400);
    expect(cancelShipped.body.error.code).toBe('INVALID_STATE_TRANSITION');
  });

  it('PATCH /api/staff/orders/:id/status allows ordered -> canceled, blocks staff ordered -> paid, and supports ?status=canceled filter', async () => {
    const unpaid = await request(instance.app).post('/api/orders').send(validOrderBody);
    const id = unpaid.body.id as number;

    // Staff payment-bypass blocked (F2)
    const staffMarkPaid = await request(instance.app)
      .patch(`/api/staff/orders/${id}/status`)
      .set('Cookie', validStaffCookie)
      .send({ status: 'paid' });
    expect(staffMarkPaid.status).toBe(400);
    expect(staffMarkPaid.body.error.code).toBe('INVALID_STATE_TRANSITION');

    // Staff cancels unpaid order
    const staffCancel = await request(instance.app)
      .patch(`/api/staff/orders/${id}/status`)
      .set('Cookie', validStaffCookie)
      .send({ status: 'canceled' });
    expect(staffCancel.status).toBe(200);
    expect(staffCancel.body.status).toBe('canceled');

    // Cannot transition out of terminal canceled
    const outOfCanceled = await request(instance.app)
      .patch(`/api/staff/orders/${id}/status`)
      .set('Cookie', validStaffCookie)
      .send({ status: 'created' });
    expect(outOfCanceled.status).toBe(400);
    expect(outOfCanceled.body.error.code).toBe('INVALID_STATE_TRANSITION');

    // Staff cannot cancel an already paid order
    const paidOrder = await request(instance.app).post('/api/orders').send(validOrderBody);
    await request(instance.app)
      .post(`/api/orders/${paidOrder.body.id}/mark-paid`)
      .set('x-internal-service-key', internalKey)
      .send({ paymentReference: 'pi_no_staff_cancel' });
    const cancelPaid = await request(instance.app)
      .patch(`/api/staff/orders/${paidOrder.body.id}/status`)
      .set('Cookie', validStaffCookie)
      .send({ status: 'canceled' });
    expect(cancelPaid.status).toBe(400);
    expect(cancelPaid.body.error.code).toBe('INVALID_STATE_TRANSITION');

    // Filter ?status=canceled returns canceled orders only
    const filtered = await request(instance.app)
      .get('/api/staff/orders?status=canceled')
      .set('Cookie', validStaffCookie);
    expect(filtered.status).toBe(200);
    const list = filtered.body.orders as Array<{ id: number; status: string }>;
    expect(list.some((o) => o.id === id)).toBe(true);
    expect(list.every((o) => o.status === 'canceled')).toBe(true);
  });
});
