import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createPaymentApp, type PaymentAppInstance } from '../../services/payment-service/src/app.js';
import type { InternalOrderForPayment } from '../../services/payment-service/src/clients/order.client.js';
import { AppError } from '../../services/payment-service/src/middleware/error-handler.js';

describe('payment-service API contract', () => {
  let instance: PaymentAppInstance;
  const mockOrders = new Map<number, InternalOrderForPayment>([
    [1, { id: 1, trackingCode: 'BUM-2026-ABC123', status: 'ordered', totalPriceRsd: 2450 }],
    [2, { id: 2, trackingCode: 'BUM-2026-DEF456', status: 'ordered', totalPriceRsd: 4100 }],
    [3, { id: 3, trackingCode: 'BUM-2026-PAID01', status: 'paid', totalPriceRsd: 3200 }]
  ]);

  const mockGetOrderForPayment = vi.fn(async (orderId: number) => {
    const found = mockOrders.get(orderId);
    if (!found) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Porudžbina nije pronađena.');
    }
    return found;
  });

  const mockMarkOrderPaid = vi.fn(async () => ({ status: 'paid' as const }));

  beforeAll(() => {
    instance = createPaymentApp({
      dbPath: ':memory:',
      paymentProvider: 'mock',
      orderClientOverride: {
        getOrderForPayment: mockGetOrderForPayment,
        markOrderPaid: mockMarkOrderPaid
      }
    });
  });

  afterAll(() => {
    instance.db.close();
  });

  it('POST /api/payments/sessions fetches authoritative order amount and ignores client-supplied amountRsd (201)', async () => {
    const res = await request(instance.app).post('/api/payments/sessions').send({
      orderId: 1,
      trackingCode: 'TAMPERED-CODE',
      amountRsd: 50
    });
    expect(res.status).toBe(201);
    expect(res.body.provider).toBe('mock');
    expect(res.body.status).toBe('pending');
    expect(res.body.amountRsd).toBe(2450);
    expect(res.body.trackingCode).toBe('BUM-2026-ABC123');
    expect(res.body.paymentSessionId).toBeTruthy();
    expect(res.body.checkoutUrl).toContain('amount_rsd=2450');
    expect(res.body.checkoutUrl).toContain('tracking_code=BUM-2026-ABC123');
  });

  it('POST /api/payments/sessions returns 400 on invalid orderId, 404 for missing order, and 400 when status != ordered', async () => {
    const badId = await request(instance.app).post('/api/payments/sessions').send({
      orderId: -1
    });
    expect(badId.status).toBe(400);
    expect(badId.body.error.code).toBe('VALIDATION_ERROR');

    const missing = await request(instance.app).post('/api/payments/sessions').send({
      orderId: 9999
    });
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('ORDER_NOT_FOUND');

    const alreadyPaid = await request(instance.app).post('/api/payments/sessions').send({
      orderId: 3
    });
    expect(alreadyPaid.status).toBe(400);
    expect(alreadyPaid.body.error.code).toBe('INVALID_ORDER_STATE');
  });

  it('POST /api/payments/confirm marks session paid and is idempotent (200)', async () => {
    const created = await request(instance.app).post('/api/payments/sessions').send({
      orderId: 2
    });
    const sessionId = created.body.paymentSessionId as string;

    const first = await request(instance.app).post('/api/payments/confirm').send({
      paymentSessionId: sessionId,
      outcome: 'paid'
    });
    expect(first.status).toBe(200);
    expect(first.body.paymentStatus).toBe('paid');
    expect(first.body.orderStatus).toBe('paid');

    const second = await request(instance.app).post('/api/payments/confirm').send({
      paymentSessionId: sessionId,
      outcome: 'paid'
    });
    expect(second.status).toBe(200);
    expect(second.body.paymentStatus).toBe('paid');
  });

  it('POST /api/payments/confirm handles canceled outcome without marking order paid (200)', async () => {
    const created = await request(instance.app).post('/api/payments/sessions').send({
      orderId: 2
    });
    const sessionId = created.body.paymentSessionId as string;

    const canceled = await request(instance.app).post('/api/payments/confirm').send({
      paymentSessionId: sessionId,
      outcome: 'canceled'
    });
    expect(canceled.status).toBe(200);
    expect(canceled.body.paymentStatus).toBe('canceled');
    expect(canceled.body.orderStatus).toBe('ordered');
  });

  it('POST /api/payments/confirm returns 404 for unknown session', async () => {
    const res = await request(instance.app).post('/api/payments/confirm').send({
      paymentSessionId: 'non-existent-session',
      outcome: 'paid'
    });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
