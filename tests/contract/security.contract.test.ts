import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAuthApp, type AuthAppInstance } from '../../services/auth-service/src/app.js';
import { createCatalogApp, type CatalogAppInstance } from '../../services/catalog-service/src/app.js';
import { createOrderApp, type OrderAppInstance } from '../../services/order-service/src/app.js';
import { AppError } from '../../services/order-service/src/middleware/error-handler.js';

describe('Adversarial & Security Contract Tests', () => {
  let catalogApp: CatalogAppInstance;
  let orderApp: OrderAppInstance;
  let authApp: AuthAppInstance;

  const internalKey = 'security-test-internal-key';
  const staffEmail = 'radionica@bumkutije.rs';
  const staffPassword = 'ChangeMe123!';

  beforeAll(() => {
    catalogApp = createCatalogApp({ dbPath: ':memory:' });
    authApp = createAuthApp({
      dbPath: ':memory:',
      internalServiceKey: internalKey,
      staffSeedEmail: staffEmail,
      staffSeedPassword: staffPassword,
      loginRateLimitMax: 3,
      loginRateLimitWindowMs: 60_000
    });
    orderApp = createOrderApp({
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
            return { id: 1, email: staffEmail, displayName: 'Radionica' };
          }
          throw new AppError(401, 'UNAUTHORIZED', 'Sesija nije validna.');
        }
      }
    });
  });

  afterAll(() => {
    catalogApp.db.close();
    orderApp.db.close();
    authApp.db.close();
  });

  const baseValidOrder = {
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
      name: 'Ana Test',
      phone: '+38164111222',
      email: 'ana@example.com',
      address: 'Nemanjina 4',
      city: 'Beograd',
      postalCode: '11000'
    }
  };

  it('sets hardened security headers and omits X-Powered-By across services', async () => {
    for (const app of [catalogApp.app, orderApp.app, authApp.app]) {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.headers['x-powered-by']).toBeUndefined();
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-frame-options']).toBe('DENY');
      expect(res.headers['referrer-policy']).toBe('no-referrer');
    }
  });

  it('resists SQL injection probes without corrupting SQLite tables', async () => {
    // SQLi on tracking code
    const sqliTrack = await request(orderApp.app).get(
      `/api/orders/track/${encodeURIComponent("' OR '1'='1")}`
    );
    expect(sqliTrack.status).toBe(400);

    // SQLi on status filter
    const sqliFilter = await request(orderApp.app)
      .get(`/api/staff/orders?status=${encodeURIComponent("ordered'; DROP TABLE orders; --")}`)
      .set('Cookie', 'bum_staff_session=valid-staff-token');
    expect(sqliFilter.status).toBe(400);

    // SQLi inside valid-length string field (primaryColor) should be safely stored via parameterized query
    const created = await request(orderApp.app)
      .post('/api/orders')
      .send({
        ...baseValidOrder,
        boxConfig: {
          ...baseValidOrder.boxConfig,
          primaryColor: "Zlatna'; DROP TABLE orders; --"
        }
      });
    expect(created.status).toBe(201);

    // Confirm orders table still exists and holds the order
    const tracked = await request(orderApp.app).get(`/api/orders/track/${created.body.trackingCode}`);
    expect(tracked.status).toBe(200);
    expect(tracked.body.boxConfig.primaryColor).toBe("Zlatna'; DROP TABLE orders; --");

    // SQLi on staff login
    const sqliLogin = await request(authApp.app)
      .post('/api/staff/auth/login')
      .send({ email: "admin@bum.rs' OR '1'='1", password: "' OR '1'='1" });
    expect([400, 401]).toContain(sqliLogin.status);
  });

  it('prevents mass assignment and prototype pollution on order creation', async () => {
    const payload = JSON.stringify({
      ...baseValidOrder,
      id: 9999,
      status: 'shipped',
      totalPriceRsd: 1,
      unitPriceRsd: 1,
      paymentReference: 'forged_pi',
      __proto__: { pollutedAdmin: true }
    });

    const res = await request(orderApp.app)
      .post('/api/orders')
      .set('Content-Type', 'application/json')
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('ordered');
    expect(res.body.totalPriceRsd).toBe(2450);
    expect(res.body.id).not.toBe(9999);
    expect(({} as { pollutedAdmin?: boolean }).pollutedAdmin).toBeUndefined();
  });

  it('rejects forged (wrong) X-Internal-Service-Key with 401 on internal endpoints', async () => {
    const forgedOrderInternal = await request(orderApp.app)
      .get('/api/orders/internal/1')
      .set('x-internal-service-key', 'wrong-forged-key');
    expect(forgedOrderInternal.status).toBe(401);
    expect(forgedOrderInternal.body.error.code).toBe('UNAUTHORIZED_SERVICE');

    const forgedAuthVerify = await request(authApp.app)
      .post('/api/staff/auth/verify')
      .set('x-internal-service-key', 'wrong-forged-key')
      .send({ token: 'some-token' });
    expect(forgedAuthVerify.status).toBe(401);
    expect(forgedAuthVerify.body.error.code).toBe('UNAUTHORIZED_SERVICE');
  });

  it('sets HttpOnly and SameSite=Lax on staff session cookies and enforces login brute-force rate limiting (429)', async () => {
    const okLogin = await request(authApp.app)
      .post('/api/staff/auth/login')
      .send({ email: staffEmail, password: staffPassword });
    expect(okLogin.status).toBe(200);

    const cookie = okLogin.headers['set-cookie']?.[0] ?? '';
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');

    // Trigger rate limit (maxAttempts = 3) for a targeted email
    const targetEmail = 'bruteforce@bumkutije.rs';
    for (let i = 0; i < 3; i++) {
      const attempt = await request(authApp.app)
        .post('/api/staff/auth/login')
        .send({ email: targetEmail, password: `WrongPass${i}` });
      expect(attempt.status).toBe(401);
    }

    const blocked = await request(authApp.app)
      .post('/api/staff/auth/login')
      .send({ email: targetEmail, password: 'WrongPassFinal' });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });

  it('rejects oversized JSON payloads (>100kb) with 413 PAYLOAD_TOO_LARGE', async () => {
    const hugeNote = 'A'.repeat(120 * 1024);
    const res = await request(catalogApp.app)
      .post('/api/pricing/quote')
      .send({
        ...baseValidOrder.boxConfig,
        note: hugeNote
      });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('serves stored XSS payloads strictly as JSON with nosniff header (never HTML)', async () => {
    const xss = '<script>alert("xss")</script>';
    const created = await request(orderApp.app)
      .post('/api/orders')
      .send({
        ...baseValidOrder,
        boxConfig: { ...baseValidOrder.boxConfig, note: xss },
        customer: { ...baseValidOrder.customer, name: xss }
      });
    expect(created.status).toBe(201);

    const tracked = await request(orderApp.app).get(`/api/orders/track/${created.body.trackingCode}`);
    expect(tracked.status).toBe(200);
    expect(tracked.headers['content-type']).toContain('application/json');
    expect(tracked.headers['x-content-type-options']).toBe('nosniff');
  });
});
