import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startServiceCluster, type ServiceCluster } from './helpers/service-cluster.js';

describe('Integration: Custom Quote Request -> Staff Approval -> 1-Click Accept -> Payment -> Paid', () => {
  let cluster: ServiceCluster;

  beforeAll(async () => {
    cluster = await startServiceCluster();
  });

  afterAll(async () => {
    await cluster.close();
  });

  it('completes end-to-end custom quote lifecycle across auth-service, order-service, and payment-service', async () => {
    // 1. Customer submits custom quote request (18x18x14, qty 2)
    const createRes = await fetch(`${cluster.urls.order}/api/quotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        boxConfig: {
          sizePreset: 'custom',
          customDimensions: { lengthCm: 18, widthCm: 18, heightCm: 14 },
          colorMode: 'single',
          primaryColor: 'Crna',
          mechanism: 'combo',
          sideFillingType: 'sweets',
          sideSweetId: 'ferrero_rocher',
          centerGiftType: 'personalized',
          centerCustomDescription: 'Parfem',
          quantity: 2
        },
        customer: {
          name: 'Sara Custom',
          phone: '+38164112233',
          email: 'sara@example.com',
          address: 'Bulevar 10',
          city: 'Novi Sad',
          postalCode: '21000'
        }
      })
    });
    expect(createRes.status).toBe(201);
    const quote = (await createRes.json()) as { quoteCode: string; status: string };
    expect(quote.status).toBe('requested');

    // 2. Staff signs in via auth-service
    const loginRes = await fetch(`${cluster.urls.auth}/api/staff/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cluster.staffEmail, password: cluster.staffPassword })
    });
    expect(loginRes.status).toBe(200);
    const cookieHeader = loginRes.headers.get('set-cookie')?.split(';')[0] ?? '';

    // 3. Staff lists quotes & sets 3900 RSD/unit (total 7800 RSD)
    const listRes = await fetch(`${cluster.urls.order}/api/staff/quotes`, {
      headers: { Cookie: cookieHeader }
    });
    expect(listRes.status).toBe(200);
    const listData = (await listRes.json()) as {
      quotes: Array<{ id: number; quoteCode: string }>;
    };
    const staffQuote = listData.quotes.find((q) => q.quoteCode === quote.quoteCode)!;

    const priceRes = await fetch(`${cluster.urls.order}/api/staff/quotes/${staffQuote.id}/quote`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ unitPriceRsd: 3900, workshopNote: 'Spremno za 2 dana' })
    });
    expect(priceRes.status).toBe(200);

    // 4. Customer accepts quote -> spawns Order in ordered status at 7800 RSD
    const acceptRes = await fetch(`${cluster.urls.order}/api/quotes/${quote.quoteCode}/accept`, {
      method: 'POST'
    });
    expect(acceptRes.status).toBe(201);
    const accepted = (await acceptRes.json()) as {
      order: { id: number; trackingCode: string; totalPriceRsd: number; status: string };
    };
    expect(accepted.order.status).toBe('ordered');
    expect(accepted.order.totalPriceRsd).toBe(7800);

    // 5. Payment-service fetches authoritative 7800 RSD from order-service & marks order paid
    const sessionRes = await fetch(`${cluster.urls.payment}/api/payments/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: accepted.order.id })
    });
    expect(sessionRes.status).toBe(201);
    const session = (await sessionRes.json()) as { paymentSessionId: string; amountRsd: number };
    expect(session.amountRsd).toBe(7800);

    const confirmRes = await fetch(`${cluster.urls.payment}/api/payments/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentSessionId: session.paymentSessionId, outcome: 'paid' })
    });
    expect(confirmRes.status).toBe(200);
    const confirmed = (await confirmRes.json()) as { orderStatus: string };
    expect(confirmed.orderStatus).toBe('paid');
  });
});
