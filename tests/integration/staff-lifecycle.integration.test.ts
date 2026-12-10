import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startServiceCluster, type ServiceCluster } from './helpers/service-cluster.js';

describe('Integration: auth-service <-> order-service sequential staff lifecycle', () => {
  let cluster: ServiceCluster;

  beforeAll(async () => {
    cluster = await startServiceCluster();
  });

  afterAll(async () => {
    await cluster.close();
  });

  it('blocks unauthenticated staff calls (401), allows paid -> created -> shipped, and rejects skipped/backward transitions (400)', async () => {
    // 1. Unauthenticated access rejected
    const unauth = await fetch(`${cluster.urls.order}/api/staff/orders`);
    expect(unauth.status).toBe(401);

    // 2. Create order (ordered) and confirm payment (paid)
    const orderRes = await fetch(`${cluster.urls.order}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        boxConfig: {
          sizePreset: 'standard',
          colorMode: 'single',
          primaryColor: 'Crvena',
          mechanism: 'combo',
          sideFillingType: 'decor_2d',
          sideDecorDescription: '4 fotografije',
          centerGiftType: 'sweets',
          centerSweetId: 'ferrero_rocher',
          quantity: 1
        },
        customer: {
          name: 'Petar Petrović',
          phone: '+38164123123',
          email: 'petar@example.com',
          address: 'Bulevar kralja Aleksandra 73',
          city: 'Beograd',
          postalCode: '11000'
        }
      })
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

    await fetch(`${cluster.urls.payment}/api/payments/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentSessionId: session.paymentSessionId, outcome: 'paid' })
    });

    // 3. Staff login via auth-service
    const loginRes = await fetch(`${cluster.urls.auth}/api/staff/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cluster.staffEmail, password: cluster.staffPassword })
    });
    expect(loginRes.status).toBe(200);
    const cookieHeader = loginRes.headers.get('set-cookie')?.split(';')[0] ?? '';
    expect(cookieHeader).toContain('bum_staff_session=');

    // 4. Staff lists orders
    const listRes = await fetch(`${cluster.urls.order}/api/staff/orders`, {
      headers: { Cookie: cookieHeader }
    });
    expect(listRes.status).toBe(200);
    const listData = (await listRes.json()) as { orders: Array<{ id: number; status: string }> };
    expect(listData.orders.some((o) => o.id === order.id && o.status === 'paid')).toBe(true);

    // 5. Skipped transition paid -> shipped MUST fail with 400
    const skipped = await fetch(`${cluster.urls.order}/api/staff/orders/${order.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ status: 'shipped' })
    });
    expect(skipped.status).toBe(400);

    // 6. Valid sequential transitions paid -> created -> shipped
    const toCreated = await fetch(`${cluster.urls.order}/api/staff/orders/${order.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ status: 'created' })
    });
    expect(toCreated.status).toBe(200);

    const toShipped = await fetch(`${cluster.urls.order}/api/staff/orders/${order.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ status: 'shipped' })
    });
    expect(toShipped.status).toBe(200);

    // 7. Backward transition shipped -> created MUST fail with 400
    const backward = await fetch(`${cluster.urls.order}/api/staff/orders/${order.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ status: 'created' })
    });
    expect(backward.status).toBe(400);

    // 8. Customer tracking immediately reflects shipped
    const trackRes = await fetch(`${cluster.urls.order}/api/orders/track/${order.trackingCode}`);
    const tracked = (await trackRes.json()) as { status: string };
    expect(tracked.status).toBe('shipped');

    // 9. Logout revokes access
    await fetch(`${cluster.urls.auth}/api/staff/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookieHeader }
    });
    const listAfterLogout = await fetch(`${cluster.urls.order}/api/staff/orders`, {
      headers: { Cookie: cookieHeader }
    });
    expect(listAfterLogout.status).toBe(401);
  });

  it('blocks staff ordered -> paid bypass (400), allows staff ordered -> canceled (200), filters canceled, and blocks payment afterward (400)', async () => {
    const orderRes = await fetch(`${cluster.urls.order}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        boxConfig: {
          sizePreset: 'standard',
          colorMode: 'single',
          primaryColor: 'Crvena',
          mechanism: 'combo',
          sideFillingType: 'decor_2d',
          sideDecorDescription: '4 fotografije',
          centerGiftType: 'sweets',
          centerSweetId: 'ferrero_rocher',
          quantity: 1
        },
        customer: {
          name: 'Ana Otkazivanje',
          phone: '+38164999000',
          email: 'ana.cancel@example.com',
          address: 'Nemanjina 12',
          city: 'Beograd',
          postalCode: '11000'
        }
      })
    });
    expect(orderRes.status).toBe(201);
    const order = (await orderRes.json()) as { id: number; trackingCode: string };

    const loginRes = await fetch(`${cluster.urls.auth}/api/staff/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cluster.staffEmail, password: cluster.staffPassword })
    });
    const cookieHeader = loginRes.headers.get('set-cookie')?.split(';')[0] ?? '';

    const staffMarkPaid = await fetch(`${cluster.urls.order}/api/staff/orders/${order.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ status: 'paid' })
    });
    expect(staffMarkPaid.status).toBe(400);

    const cancelRes = await fetch(`${cluster.urls.order}/api/staff/orders/${order.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ status: 'canceled' })
    });
    expect(cancelRes.status).toBe(200);
    const canceled = (await cancelRes.json()) as { status: string };
    expect(canceled.status).toBe('canceled');

    const filteredRes = await fetch(`${cluster.urls.order}/api/staff/orders?status=canceled`, {
      headers: { Cookie: cookieHeader }
    });
    expect(filteredRes.status).toBe(200);
    const filtered = (await filteredRes.json()) as { orders: Array<{ id: number; status: string }> };
    expect(filtered.orders.some((o) => o.id === order.id && o.status === 'canceled')).toBe(true);

    const sessionRes = await fetch(`${cluster.urls.payment}/api/payments/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trackingCode: order.trackingCode })
    });
    expect(sessionRes.status).toBe(400);
  });
});
