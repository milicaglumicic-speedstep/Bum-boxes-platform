import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createPaymentApp, type PaymentAppInstance } from '../../services/payment-service/src/app.js';

describe('payment-service API contract', () => {
  let instance: PaymentAppInstance;
  const mockMarkOrderPaid = vi.fn(async () => ({ status: 'paid' as const }));

  beforeAll(() => {
    instance = createPaymentApp({
      dbPath: ':memory:',
      paymentProvider: 'mock',
      orderClientOverride: {
        markOrderPaid: mockMarkOrderPaid
      }
    });
  });

  afterAll(() => {
    instance.db.close();
  });

  it('POST /api/payments/sessions creates a mock payment session (201)', async () => {
    const res = await request(instance.app).post('/api/payments/sessions').send({
      orderId: 1,
      trackingCode: 'BUM-2026-ABC123',
      amountRsd: 2450
    });
    expect(res.status).toBe(201);
    expect(res.body.provider).toBe('mock');
    expect(res.body.status).toBe('pending');
    expect(res.body.paymentSessionId).toBeTruthy();
    expect(res.body.checkoutUrl).toContain('/placanje/sandbox');
  });

  it('POST /api/payments/sessions returns 400 on invalid payload', async () => {
    const res = await request(instance.app).post('/api/payments/sessions').send({
      orderId: -1,
      trackingCode: '',
      amountRsd: 10
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/payments/confirm marks session paid and is idempotent (200)', async () => {
    const created = await request(instance.app).post('/api/payments/sessions').send({
      orderId: 2,
      trackingCode: 'BUM-2026-DEF456',
      amountRsd: 4100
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

  it('POST /api/payments/confirm returns 404 for unknown session', async () => {
    const res = await request(instance.app).post('/api/payments/confirm').send({
      paymentSessionId: 'non-existent-session',
      outcome: 'paid'
    });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
