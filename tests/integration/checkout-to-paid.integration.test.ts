import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startServiceCluster, type ServiceCluster } from './helpers/service-cluster.js';

describe('Integration: checkout -> catalog pricing -> ordered -> payment -> paid', () => {
  let cluster: ServiceCluster;

  beforeAll(async () => {
    cluster = await startServiceCluster();
  });

  afterAll(async () => {
    await cluster.close();
  });

  const samplePayload = {
    boxConfig: {
      sizePreset: 'standard',
      colorMode: 'single',
      primaryColor: 'Zlatna',
      mechanism: 'popup_cubes',
      sideFillingType: 'sweets',
      sideSweetId: 'kinder_chocolate',
      centerGiftType: 'cosmetics_combo',
      quantity: 2
    },
    customer: {
      name: 'Ana Petrović',
      phone: '+381641112233',
      email: 'ana@example.com',
      address: 'Knez Mihailova 10',
      city: 'Beograd',
      postalCode: '11000'
    }
  };

  it('creates an order via order-service using catalog-service pricing and transitions ordered -> paid via payment-service', async () => {
    const orderRes = await fetch(`${cluster.urls.order}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(samplePayload)
    });
    expect(orderRes.status).toBe(201);
    const order = (await orderRes.json()) as {
      id: number;
      trackingCode: string;
      status: string;
      totalPriceRsd: number;
    };
    expect(order.status).toBe('ordered');
    expect(order.totalPriceRsd).toBe(8200);

    const sessionRes = await fetch(`${cluster.urls.payment}/api/payments/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: order.id,
        trackingCode: order.trackingCode,
        amountRsd: order.totalPriceRsd
      })
    });
    expect(sessionRes.status).toBe(201);
    const session = (await sessionRes.json()) as { paymentSessionId: string };

    const confirmRes = await fetch(`${cluster.urls.payment}/api/payments/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentSessionId: session.paymentSessionId, outcome: 'paid' })
    });
    expect(confirmRes.status).toBe(200);
    const confirmed = (await confirmRes.json()) as { paymentStatus: string; orderStatus: string };
    expect(confirmed.paymentStatus).toBe('paid');
    expect(confirmed.orderStatus).toBe('paid');

    const trackRes = await fetch(`${cluster.urls.order}/api/orders/track/${order.trackingCode}`);
    expect(trackRes.status).toBe(200);
    const tracked = (await trackRes.json()) as { status: string; customer?: unknown };
    expect(tracked.status).toBe('paid');
    expect(tracked.customer).toBeUndefined();
  });

  it('keeps order in ordered status when payment fails or is canceled', async () => {
    const orderRes = await fetch(`${cluster.urls.order}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(samplePayload)
    });
    const order = (await orderRes.json()) as {
      id: number;
      trackingCode: string;
      totalPriceRsd: number;
    };

    const sessionRes = await fetch(`${cluster.urls.payment}/api/payments/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: order.id,
        trackingCode: order.trackingCode,
        amountRsd: order.totalPriceRsd
      })
    });
    const session = (await sessionRes.json()) as { paymentSessionId: string };

    const failRes = await fetch(`${cluster.urls.payment}/api/payments/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentSessionId: session.paymentSessionId, outcome: 'failed' })
    });
    expect(failRes.status).toBe(200);
    const failed = (await failRes.json()) as { paymentStatus: string; orderStatus: string };
    expect(failed.paymentStatus).toBe('failed');
    expect(failed.orderStatus).toBe('ordered');

    const trackRes = await fetch(`${cluster.urls.order}/api/orders/track/${order.trackingCode}`);
    const tracked = (await trackRes.json()) as { status: string };
    expect(tracked.status).toBe('ordered');
  });

  it('ignores tampered client amountRsd by fetching authoritative totalPriceRsd from order-service, and rejects paid/missing orders', async () => {
    const orderRes = await fetch(`${cluster.urls.order}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(samplePayload)
    });
    const order = (await orderRes.json()) as {
      id: number;
      trackingCode: string;
      totalPriceRsd: number;
    };
    expect(order.totalPriceRsd).toBe(8200);

    // Client attempts to tamper with amountRsd (50 instead of 8200) and trackingCode
    const sessionRes = await fetch(`${cluster.urls.payment}/api/payments/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: order.id,
        trackingCode: 'BUM-9999-FAKE00',
        amountRsd: 50
      })
    });
    expect(sessionRes.status).toBe(201);
    const session = (await sessionRes.json()) as {
      paymentSessionId: string;
      amountRsd: number;
      trackingCode: string;
      checkoutUrl: string;
    };
    expect(session.amountRsd).toBe(8200);
    expect(session.trackingCode).toBe(order.trackingCode);
    expect(session.checkoutUrl).toContain('amount_rsd=8200');

    // Confirm payment -> order becomes 'paid'
    const confirmRes = await fetch(`${cluster.urls.payment}/api/payments/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentSessionId: session.paymentSessionId, outcome: 'paid' })
    });
    expect(confirmRes.status).toBe(200);

    // Attempting to create another payment session for an already-paid order -> 400
    const duplicateSessionRes = await fetch(`${cluster.urls.payment}/api/payments/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: order.id })
    });
    expect(duplicateSessionRes.status).toBe(400);

    // Attempting to create a payment session for a non-existent order -> 404
    const missingOrderRes = await fetch(`${cluster.urls.payment}/api/payments/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: 999999 })
    });
    expect(missingOrderRes.status).toBe(404);
  });

  it('resumes payment via lowercase/padded trackingCode after failed payment without creating duplicate orders', async () => {
    const orderRes = await fetch(`${cluster.urls.order}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(samplePayload)
    });
    expect(orderRes.status).toBe(201);
    const order = (await orderRes.json()) as {
      id: number;
      trackingCode: string;
      totalPriceRsd: number;
    };

    const firstSessionRes = await fetch(`${cluster.urls.payment}/api/payments/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: order.id })
    });
    const firstSession = (await firstSessionRes.json()) as { paymentSessionId: string };

    const failRes = await fetch(`${cluster.urls.payment}/api/payments/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentSessionId: firstSession.paymentSessionId, outcome: 'failed' })
    });
    expect(failRes.status).toBe(200);

    // Malformed trackingCode -> 400
    const badResumeRes = await fetch(`${cluster.urls.payment}/api/payments/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trackingCode: 'INVALID' })
    });
    expect(badResumeRes.status).toBe(400);

    // Resume via normalized trackingCode -> 201 with authoritative amount and same trackingCode
    const resumeSessionRes = await fetch(`${cluster.urls.payment}/api/payments/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        trackingCode: `  ${order.trackingCode.toLowerCase()}  `,
        amountRsd: 1
      })
    });
    expect(resumeSessionRes.status).toBe(201);
    const resumeSession = (await resumeSessionRes.json()) as {
      paymentSessionId: string;
      amountRsd: number;
      trackingCode: string;
    };
    expect(resumeSession.amountRsd).toBe(order.totalPriceRsd);
    expect(resumeSession.trackingCode).toBe(order.trackingCode);

    const confirmRes = await fetch(`${cluster.urls.payment}/api/payments/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentSessionId: resumeSession.paymentSessionId, outcome: 'paid' })
    });
    expect(confirmRes.status).toBe(200);

    const trackRes = await fetch(`${cluster.urls.order}/api/orders/track/${order.trackingCode}`);
    const tracked = (await trackRes.json()) as { status: string };
    expect(tracked.status).toBe('paid');

    // Verify staff orders list holds strictly 1 record for this trackingCode
    const loginRes = await fetch(`${cluster.urls.auth}/api/staff/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cluster.staffEmail, password: cluster.staffPassword })
    });
    const cookie = loginRes.headers.get('set-cookie')?.split(';')[0] ?? '';
    const listRes = await fetch(`${cluster.urls.order}/api/staff/orders`, {
      headers: { Cookie: cookie }
    });
    const listData = (await listRes.json()) as { orders: Array<{ trackingCode: string }> };
    expect(listData.orders.filter((o) => o.trackingCode === order.trackingCode)).toHaveLength(1);
  });

  it('cancels an unpaid ordered order via customer tracking and rejects subsequent payment attempts (400)', async () => {
    const orderRes = await fetch(`${cluster.urls.order}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(samplePayload)
    });
    expect(orderRes.status).toBe(201);
    const order = (await orderRes.json()) as { id: number; trackingCode: string };

    const cancelRes = await fetch(`${cluster.urls.order}/api/orders/track/${order.trackingCode}/cancel`, {
      method: 'POST'
    });
    expect(cancelRes.status).toBe(200);
    const canceled = (await cancelRes.json()) as { status: string; customer?: unknown };
    expect(canceled.status).toBe('canceled');
    expect(canceled.customer).toBeUndefined();

    const payById = await fetch(`${cluster.urls.payment}/api/payments/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: order.id })
    });
    expect(payById.status).toBe(400);

    const payByCode = await fetch(`${cluster.urls.payment}/api/payments/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trackingCode: order.trackingCode })
    });
    expect(payByCode.status).toBe(400);
  });
});
