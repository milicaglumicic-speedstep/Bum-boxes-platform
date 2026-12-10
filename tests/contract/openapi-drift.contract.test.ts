import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAuthApp, type AuthAppInstance } from '../../services/auth-service/src/app.js';
import { createCatalogApp, type CatalogAppInstance } from '../../services/catalog-service/src/app.js';
import { createOrderApp, type OrderAppInstance } from '../../services/order-service/src/app.js';
import { AppError as OrderAppError } from '../../services/order-service/src/middleware/error-handler.js';
import { createPaymentApp, type PaymentAppInstance } from '../../services/payment-service/src/app.js';
import { AppError as PaymentAppError } from '../../services/payment-service/src/middleware/error-handler.js';
import {
  assertMatchesOpenApiResponse,
  extractExpressRoutes,
  loadOpenApiSpec,
  type OpenApiSpec
} from './helpers/openapi-validator.js';

describe('OpenAPI Contract Drift Detection (all 4 microservices)', () => {
  let spec: OpenApiSpec;
  let catalogApp: CatalogAppInstance;
  let orderApp: OrderAppInstance;
  let paymentApp: PaymentAppInstance;
  let authApp: AuthAppInstance;

  const internalKey = 'openapi-drift-internal-key';
  const validStaffCookie = 'bum_staff_session=valid-staff-token';
  const orderRecords = new Map<
    number,
    {
      id: number;
      trackingCode: string;
      status: 'ordered' | 'paid' | 'created' | 'shipped' | 'canceled';
      totalPriceRsd: number;
    }
  >();

  beforeAll(() => {
    spec = loadOpenApiSpec();
    catalogApp = createCatalogApp({ dbPath: ':memory:' });
    authApp = createAuthApp({
      dbPath: ':memory:',
      internalServiceKey: internalKey,
      staffSeedEmail: 'drift-staff@bumkutije.rs',
      staffSeedPassword: 'DriftPassword123!',
      staffSeedName: 'Drift Tester',
      loginRateLimitMax: 100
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
            return { id: 1, email: 'drift-staff@bumkutije.rs', displayName: 'Drift Tester' };
          }
          throw new OrderAppError(401, 'UNAUTHORIZED', 'Sesija nije validna.');
        }
      }
    });
    paymentApp = createPaymentApp({
      dbPath: ':memory:',
      paymentProvider: 'mock',
      orderClientOverride: {
        getOrderForPayment: async (orderId: number) => {
          const found = orderRecords.get(orderId);
          if (!found) {
            throw new PaymentAppError(404, 'ORDER_NOT_FOUND', 'Porudžbina nije pronađena.');
          }
          return found;
        },
        getOrderForPaymentByCode: async (trackingCode: string) => {
          const normalized = trackingCode.trim().toUpperCase();
          const found = [...orderRecords.values()].find((o) => o.trackingCode === normalized);
          if (!found) {
            throw new PaymentAppError(404, 'ORDER_NOT_FOUND', 'Porudžbina nije pronađena.');
          }
          return found;
        },
        markOrderPaid: async (orderId: number) => {
          const found = orderRecords.get(orderId);
          if (found) found.status = 'paid';
          return { status: 'paid' as const };
        }
      }
    });
  });

  afterAll(() => {
    catalogApp.db.close();
    orderApp.db.close();
    paymentApp.db.close();
    authApp.db.close();
  });

  it('matches endpoint inventory 1:1 between live Express apps and specs/003-pricing-v2-custom-quotes/contracts/openapi.yaml', () => {
    const liveRoutes = new Set<string>();
    for (const instance of [catalogApp, orderApp, paymentApp, authApp]) {
      for (const route of extractExpressRoutes(instance.app)) {
        liveRoutes.add(`${route.method} ${route.path}`);
      }
    }

    const documentedRoutes = new Set<string>();
    for (const [pathKey, pathItem] of Object.entries(spec.paths)) {
      for (const method of Object.keys(pathItem)) {
        documentedRoutes.add(`${method.toUpperCase()} ${pathKey}`);
      }
    }

    const undocumentedLive = [...liveRoutes].filter((r) => !documentedRoutes.has(r));
    const missingFromLive = [...documentedRoutes].filter((r) => !liveRoutes.has(r));

    expect(undocumentedLive).toEqual([]);
    expect(missingFromLive).toEqual([]);
  });

  it('validates live catalog-service responses against openapi.yaml schemas', async () => {
    const health = await request(catalogApp.app).get('/api/health');
    expect(health.status).toBe(200);
    assertMatchesOpenApiResponse(spec, '/api/health', 'get', 200, health.body);

    const catalog = await request(catalogApp.app).get('/api/catalog');
    expect(catalog.status).toBe(200);
    assertMatchesOpenApiResponse(spec, '/api/catalog', 'get', 200, catalog.body);

    const validQuote = await request(catalogApp.app).post('/api/pricing/quote').send({
      sizePreset: 'standard',
      colorMode: 'single',
      primaryColor: 'Zlatna',
      mechanism: 'popup_cubes',
      sideFillingType: 'sweets',
      sideSweetId: 'kinder_chocolate',
      centerGiftType: 'sweets',
      centerSweetId: 'kinder_chocolate',
      quantity: 1
    });
    expect(validQuote.status).toBe(200);
    assertMatchesOpenApiResponse(spec, '/api/pricing/quote', 'post', 200, validQuote.body);

    const badQuote = await request(catalogApp.app).post('/api/pricing/quote').send({});
    expect(badQuote.status).toBe(400);
    assertMatchesOpenApiResponse(spec, '/api/pricing/quote', 'post', 400, badQuote.body);
  });

  it('validates live order-service responses against openapi.yaml schemas', async () => {
    const validOrderPayload = {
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
        name: 'Milica Glumicic',
        phone: '+381641234567',
        email: 'milica@example.com',
        address: 'Knez Mihailova 1',
        city: 'Beograd',
        postalCode: '11000'
      }
    };

    const created = await request(orderApp.app).post('/api/orders').send(validOrderPayload);
    expect(created.status).toBe(201);
    assertMatchesOpenApiResponse(spec, '/api/orders', 'post', 201, created.body);
    const orderId = created.body.id as number;
    const trackingCode = created.body.trackingCode as string;

    const badCreate = await request(orderApp.app).post('/api/orders').send({});
    expect(badCreate.status).toBe(400);
    assertMatchesOpenApiResponse(spec, '/api/orders', 'post', 400, badCreate.body);

    const tracked = await request(orderApp.app).get(`/api/orders/track/${trackingCode}`);
    expect(tracked.status).toBe(200);
    assertMatchesOpenApiResponse(spec, '/api/orders/track/{trackingCode}', 'get', 200, tracked.body);

    const missingTrack = await request(orderApp.app).get('/api/orders/track/BUM-2026-ZZZZZZ');
    expect(missingTrack.status).toBe(404);
    assertMatchesOpenApiResponse(
      spec,
      '/api/orders/track/{trackingCode}',
      'get',
      404,
      missingTrack.body
    );

    const internalUnauth = await request(orderApp.app).get(`/api/orders/internal/${orderId}`);
    expect(internalUnauth.status).toBe(401);
    assertMatchesOpenApiResponse(
      spec,
      '/api/orders/internal/{id}',
      'get',
      401,
      internalUnauth.body
    );

    const internalOk = await request(orderApp.app)
      .get(`/api/orders/internal/${orderId}`)
      .set('x-internal-service-key', internalKey);
    expect(internalOk.status).toBe(200);
    assertMatchesOpenApiResponse(spec, '/api/orders/internal/{id}', 'get', 200, internalOk.body);

    const internalByCodeUnauth = await request(orderApp.app).get(
      `/api/orders/internal/by-code/${trackingCode}`
    );
    expect(internalByCodeUnauth.status).toBe(401);
    assertMatchesOpenApiResponse(
      spec,
      '/api/orders/internal/by-code/{trackingCode}',
      'get',
      401,
      internalByCodeUnauth.body
    );

    const internalByCodeOk = await request(orderApp.app)
      .get(`/api/orders/internal/by-code/${trackingCode}`)
      .set('x-internal-service-key', internalKey);
    expect(internalByCodeOk.status).toBe(200);
    assertMatchesOpenApiResponse(
      spec,
      '/api/orders/internal/by-code/{trackingCode}',
      'get',
      200,
      internalByCodeOk.body
    );

    const internalByCodeMissing = await request(orderApp.app)
      .get('/api/orders/internal/by-code/BUM-2026-ZZZZZZ')
      .set('x-internal-service-key', internalKey);
    expect(internalByCodeMissing.status).toBe(404);
    assertMatchesOpenApiResponse(
      spec,
      '/api/orders/internal/by-code/{trackingCode}',
      'get',
      404,
      internalByCodeMissing.body
    );

    // Cancel flow on fresh ordered orders (customer + staff)
    const cancelTargetCustomer = await request(orderApp.app).post('/api/orders').send(validOrderPayload);
    const cancelCodeCustomer = cancelTargetCustomer.body.trackingCode as string;

    const customerCanceled = await request(orderApp.app).post(
      `/api/orders/track/${cancelCodeCustomer}/cancel`
    );
    expect(customerCanceled.status).toBe(200);
    assertMatchesOpenApiResponse(
      spec,
      '/api/orders/track/{trackingCode}/cancel',
      'post',
      200,
      customerCanceled.body
    );

    const customerCancelAgain = await request(orderApp.app).post(
      `/api/orders/track/${cancelCodeCustomer}/cancel`
    );
    expect(customerCancelAgain.status).toBe(400);
    assertMatchesOpenApiResponse(
      spec,
      '/api/orders/track/{trackingCode}/cancel',
      'post',
      400,
      customerCancelAgain.body
    );

    const customerCancelMissing = await request(orderApp.app).post(
      '/api/orders/track/BUM-2026-ZZZZZZ/cancel'
    );
    expect(customerCancelMissing.status).toBe(404);
    assertMatchesOpenApiResponse(
      spec,
      '/api/orders/track/{trackingCode}/cancel',
      'post',
      404,
      customerCancelMissing.body
    );

    const cancelTargetStaff = await request(orderApp.app).post('/api/orders').send(validOrderPayload);
    const cancelIdStaff = cancelTargetStaff.body.id as number;

    const staffBlockedPaid = await request(orderApp.app)
      .patch(`/api/staff/orders/${cancelIdStaff}/status`)
      .set('Cookie', validStaffCookie)
      .send({ status: 'paid' });
    expect(staffBlockedPaid.status).toBe(400);
    assertMatchesOpenApiResponse(
      spec,
      '/api/staff/orders/{id}/status',
      'patch',
      400,
      staffBlockedPaid.body
    );

    const staffCanceled = await request(orderApp.app)
      .patch(`/api/staff/orders/${cancelIdStaff}/status`)
      .set('Cookie', validStaffCookie)
      .send({ status: 'canceled' });
    expect(staffCanceled.status).toBe(200);
    assertMatchesOpenApiResponse(
      spec,
      '/api/staff/orders/{id}/status',
      'patch',
      200,
      staffCanceled.body
    );

    const markPaidUnauth = await request(orderApp.app)
      .post(`/api/orders/${orderId}/mark-paid`)
      .send({ paymentReference: 'pi_drift' });
    expect(markPaidUnauth.status).toBe(401);
    assertMatchesOpenApiResponse(
      spec,
      '/api/orders/{id}/mark-paid',
      'post',
      401,
      markPaidUnauth.body
    );

    const markedPaid = await request(orderApp.app)
      .post(`/api/orders/${orderId}/mark-paid`)
      .set('x-internal-service-key', internalKey)
      .send({ paymentReference: 'pi_drift' });
    expect(markedPaid.status).toBe(200);
    assertMatchesOpenApiResponse(spec, '/api/orders/{id}/mark-paid', 'post', 200, markedPaid.body);

    const staffUnauth = await request(orderApp.app).get('/api/staff/orders');
    expect(staffUnauth.status).toBe(401);
    assertMatchesOpenApiResponse(spec, '/api/staff/orders', 'get', 401, staffUnauth.body);

    const staffList = await request(orderApp.app)
      .get('/api/staff/orders')
      .set('Cookie', validStaffCookie);
    expect(staffList.status).toBe(200);
    assertMatchesOpenApiResponse(spec, '/api/staff/orders', 'get', 200, staffList.body);

    const staffGet = await request(orderApp.app)
      .get(`/api/staff/orders/${orderId}`)
      .set('Cookie', validStaffCookie);
    expect(staffGet.status).toBe(200);
    assertMatchesOpenApiResponse(spec, '/api/staff/orders/{id}', 'get', 200, staffGet.body);

    const staffMissing = await request(orderApp.app)
      .get('/api/staff/orders/999999')
      .set('Cookie', validStaffCookie);
    expect(staffMissing.status).toBe(404);
    assertMatchesOpenApiResponse(spec, '/api/staff/orders/{id}', 'get', 404, staffMissing.body);

    const staffPatch = await request(orderApp.app)
      .patch(`/api/staff/orders/${orderId}/status`)
      .set('Cookie', validStaffCookie)
      .send({ status: 'created' });
    expect(staffPatch.status).toBe(200);
    assertMatchesOpenApiResponse(
      spec,
      '/api/staff/orders/{id}/status',
      'patch',
      200,
      staffPatch.body
    );

    const staffBadPatch = await request(orderApp.app)
      .patch(`/api/staff/orders/${orderId}/status`)
      .set('Cookie', validStaffCookie)
      .send({ status: 'paid' });
    expect(staffBadPatch.status).toBe(400);
    assertMatchesOpenApiResponse(
      spec,
      '/api/staff/orders/{id}/status',
      'patch',
      400,
      staffBadPatch.body
    );
  });

  it('validates live custom-quote responses (Feature 003) against openapi.yaml v2.2.0 schemas', async () => {
    const validCustomPayload = {
      boxConfig: {
        sizePreset: 'custom',
        customDimensions: { lengthCm: 18, widthCm: 18, heightCm: 14 },
        colorMode: 'single',
        primaryColor: 'Zlatna',
        mechanism: 'combo',
        sideFillingType: 'sweets',
        sideSweetId: 'ferrero_rocher',
        centerGiftType: 'personalized',
        centerCustomDescription: 'Ručni sat',
        quantity: 1
      },
      customer: {
        name: 'Milica Custom',
        phone: '+381641234567',
        email: 'milica.custom@example.com',
        address: 'Knez Mihailova 1',
        city: 'Beograd',
        postalCode: '11000'
      }
    };

    const createdQuote = await request(orderApp.app).post('/api/quotes').send(validCustomPayload);
    expect(createdQuote.status).toBe(201);
    assertMatchesOpenApiResponse(spec, '/api/quotes', 'post', 201, createdQuote.body);
    const quoteCode = createdQuote.body.quoteCode as string;

    const badQuoteCreate = await request(orderApp.app).post('/api/quotes').send({});
    expect(badQuoteCreate.status).toBe(400);
    assertMatchesOpenApiResponse(spec, '/api/quotes', 'post', 400, badQuoteCreate.body);

    const getQuoteOk = await request(orderApp.app).get(`/api/quotes/${quoteCode}`);
    expect(getQuoteOk.status).toBe(200);
    assertMatchesOpenApiResponse(spec, '/api/quotes/{quoteCode}', 'get', 200, getQuoteOk.body);

    const getQuoteBad = await request(orderApp.app).get('/api/quotes/invalid-code');
    expect(getQuoteBad.status).toBe(400);
    assertMatchesOpenApiResponse(spec, '/api/quotes/{quoteCode}', 'get', 400, getQuoteBad.body);

    const getQuoteMissing = await request(orderApp.app).get('/api/quotes/QT-2026-ZZZZZZ');
    expect(getQuoteMissing.status).toBe(404);
    assertMatchesOpenApiResponse(spec, '/api/quotes/{quoteCode}', 'get', 404, getQuoteMissing.body);

    const staffQuotesUnauth = await request(orderApp.app).get('/api/staff/quotes');
    expect(staffQuotesUnauth.status).toBe(401);
    assertMatchesOpenApiResponse(spec, '/api/staff/quotes', 'get', 401, staffQuotesUnauth.body);

    const staffQuotesBadFilter = await request(orderApp.app)
      .get('/api/staff/quotes?status=invalid')
      .set('Cookie', validStaffCookie);
    expect(staffQuotesBadFilter.status).toBe(400);
    assertMatchesOpenApiResponse(spec, '/api/staff/quotes', 'get', 400, staffQuotesBadFilter.body);

    const staffQuotesOk = await request(orderApp.app)
      .get('/api/staff/quotes')
      .set('Cookie', validStaffCookie);
    expect(staffQuotesOk.status).toBe(200);
    assertMatchesOpenApiResponse(spec, '/api/staff/quotes', 'get', 200, staffQuotesOk.body);

    const quoteId = (staffQuotesOk.body.quotes as Array<{ id: number; quoteCode: string }>).find(
      (q) => q.quoteCode === quoteCode
    )!.id;

    const patchQuoteUnauth = await request(orderApp.app)
      .patch(`/api/staff/quotes/${quoteId}/quote`)
      .send({ unitPriceRsd: 3900 });
    expect(patchQuoteUnauth.status).toBe(401);
    assertMatchesOpenApiResponse(
      spec,
      '/api/staff/quotes/{id}/quote',
      'patch',
      401,
      patchQuoteUnauth.body
    );

    const patchQuoteBad = await request(orderApp.app)
      .patch(`/api/staff/quotes/${quoteId}/quote`)
      .set('Cookie', validStaffCookie)
      .send({ unitPriceRsd: 10 });
    expect(patchQuoteBad.status).toBe(400);
    assertMatchesOpenApiResponse(spec, '/api/staff/quotes/{id}/quote', 'patch', 400, patchQuoteBad.body);

    const patchQuoteMissing = await request(orderApp.app)
      .patch('/api/staff/quotes/999999/quote')
      .set('Cookie', validStaffCookie)
      .send({ unitPriceRsd: 3900 });
    expect(patchQuoteMissing.status).toBe(404);
    assertMatchesOpenApiResponse(
      spec,
      '/api/staff/quotes/{id}/quote',
      'patch',
      404,
      patchQuoteMissing.body
    );

    const patchQuoteOk = await request(orderApp.app)
      .patch(`/api/staff/quotes/${quoteId}/quote`)
      .set('Cookie', validStaffCookie)
      .send({ unitPriceRsd: 3900, workshopNote: 'Izrada 3 dana' });
    expect(patchQuoteOk.status).toBe(200);
    assertMatchesOpenApiResponse(spec, '/api/staff/quotes/{id}/quote', 'patch', 200, patchQuoteOk.body);

    const acceptOk = await request(orderApp.app).post(`/api/quotes/${quoteCode}/accept`);
    expect(acceptOk.status).toBe(201);
    assertMatchesOpenApiResponse(spec, '/api/quotes/{quoteCode}/accept', 'post', 201, acceptOk.body);

    const acceptAgain = await request(orderApp.app).post(`/api/quotes/${quoteCode}/accept`);
    expect(acceptAgain.status).toBe(400);
    assertMatchesOpenApiResponse(
      spec,
      '/api/quotes/{quoteCode}/accept',
      'post',
      400,
      acceptAgain.body
    );

    const acceptMissing = await request(orderApp.app).post('/api/quotes/QT-2026-ZZZZZZ/accept');
    expect(acceptMissing.status).toBe(404);
    assertMatchesOpenApiResponse(
      spec,
      '/api/quotes/{quoteCode}/accept',
      'post',
      404,
      acceptMissing.body
    );

    const patchDeclineUnauth = await request(orderApp.app)
      .patch(`/api/staff/quotes/${quoteId}/decline`)
      .send({});
    expect(patchDeclineUnauth.status).toBe(401);
    assertMatchesOpenApiResponse(
      spec,
      '/api/staff/quotes/{id}/decline',
      'patch',
      401,
      patchDeclineUnauth.body
    );

    const patchDeclineBad = await request(orderApp.app)
      .patch(`/api/staff/quotes/${quoteId}/decline`)
      .set('Cookie', validStaffCookie)
      .send({});
    expect(patchDeclineBad.status).toBe(400);
    assertMatchesOpenApiResponse(
      spec,
      '/api/staff/quotes/{id}/decline',
      'patch',
      400,
      patchDeclineBad.body
    );

    const patchDeclineMissing = await request(orderApp.app)
      .patch('/api/staff/quotes/999999/decline')
      .set('Cookie', validStaffCookie)
      .send({});
    expect(patchDeclineMissing.status).toBe(404);
    assertMatchesOpenApiResponse(
      spec,
      '/api/staff/quotes/{id}/decline',
      'patch',
      404,
      patchDeclineMissing.body
    );

    // Second quote for staff decline + customer decline schema validation
    const createdQuote2 = await request(orderApp.app).post('/api/quotes').send(validCustomPayload);
    const quoteCode2 = createdQuote2.body.quoteCode as string;
    const list2 = await request(orderApp.app)
      .get('/api/staff/quotes')
      .set('Cookie', validStaffCookie);
    const quoteId2 = (list2.body.quotes as Array<{ id: number; quoteCode: string }>).find(
      (q) => q.quoteCode === quoteCode2
    )!.id;

    const patchDeclineOk = await request(orderApp.app)
      .patch(`/api/staff/quotes/${quoteId2}/decline`)
      .set('Cookie', validStaffCookie)
      .send({ workshopNote: 'Popunjen termin' });
    expect(patchDeclineOk.status).toBe(200);
    assertMatchesOpenApiResponse(
      spec,
      '/api/staff/quotes/{id}/decline',
      'patch',
      200,
      patchDeclineOk.body
    );

    // Third quote for customer decline (200) + duplicate decline (400) + missing (404)
    const createdQuote3 = await request(orderApp.app).post('/api/quotes').send(validCustomPayload);
    const quoteCode3 = createdQuote3.body.quoteCode as string;
    const list3 = await request(orderApp.app)
      .get('/api/staff/quotes')
      .set('Cookie', validStaffCookie);
    const quoteId3 = (list3.body.quotes as Array<{ id: number; quoteCode: string }>).find(
      (q) => q.quoteCode === quoteCode3
    )!.id;
    await request(orderApp.app)
      .patch(`/api/staff/quotes/${quoteId3}/quote`)
      .set('Cookie', validStaffCookie)
      .send({ unitPriceRsd: 4100 });

    const customerDeclineOk = await request(orderApp.app).post(`/api/quotes/${quoteCode3}/decline`);
    expect(customerDeclineOk.status).toBe(200);
    assertMatchesOpenApiResponse(
      spec,
      '/api/quotes/{quoteCode}/decline',
      'post',
      200,
      customerDeclineOk.body
    );

    const customerDeclineBad = await request(orderApp.app).post(`/api/quotes/${quoteCode3}/decline`);
    expect(customerDeclineBad.status).toBe(400);
    assertMatchesOpenApiResponse(
      spec,
      '/api/quotes/{quoteCode}/decline',
      'post',
      400,
      customerDeclineBad.body
    );

    const customerDeclineMissing = await request(orderApp.app).post(
      '/api/quotes/QT-2026-ZZZZZZ/decline'
    );
    expect(customerDeclineMissing.status).toBe(404);
    assertMatchesOpenApiResponse(
      spec,
      '/api/quotes/{quoteCode}/decline',
      'post',
      404,
      customerDeclineMissing.body
    );
  });

  it('validates live payment-service responses against openapi.yaml schemas', async () => {
    orderRecords.set(10, {
      id: 10,
      trackingCode: 'BUM-2026-DRFT10',
      status: 'ordered',
      totalPriceRsd: 3500
    });

    const sessionRes = await request(paymentApp.app).post('/api/payments/sessions').send({
      orderId: 10
    });
    expect(sessionRes.status).toBe(201);
    assertMatchesOpenApiResponse(spec, '/api/payments/sessions', 'post', 201, sessionRes.body);

    const sessionByCodeRes = await request(paymentApp.app).post('/api/payments/sessions').send({
      trackingCode: 'BUM-2026-DRFT10'
    });
    expect(sessionByCodeRes.status).toBe(201);
    assertMatchesOpenApiResponse(spec, '/api/payments/sessions', 'post', 201, sessionByCodeRes.body);

    const missingBothRes = await request(paymentApp.app).post('/api/payments/sessions').send({});
    expect(missingBothRes.status).toBe(400);
    assertMatchesOpenApiResponse(spec, '/api/payments/sessions', 'post', 400, missingBothRes.body);

    orderRecords.set(11, {
      id: 11,
      trackingCode: 'BUM-2026-CANC11',
      status: 'canceled',
      totalPriceRsd: 2500
    });
    const canceledOrderSession = await request(paymentApp.app).post('/api/payments/sessions').send({
      trackingCode: 'BUM-2026-CANC11'
    });
    expect(canceledOrderSession.status).toBe(400);
    assertMatchesOpenApiResponse(
      spec,
      '/api/payments/sessions',
      'post',
      400,
      canceledOrderSession.body
    );

    const badSession = await request(paymentApp.app).post('/api/payments/sessions').send({
      orderId: -1
    });
    expect(badSession.status).toBe(400);
    assertMatchesOpenApiResponse(spec, '/api/payments/sessions', 'post', 400, badSession.body);

    const missingOrder = await request(paymentApp.app).post('/api/payments/sessions').send({
      orderId: 9999
    });
    expect(missingOrder.status).toBe(404);
    assertMatchesOpenApiResponse(spec, '/api/payments/sessions', 'post', 404, missingOrder.body);

    const confirmRes = await request(paymentApp.app).post('/api/payments/confirm').send({
      paymentSessionId: sessionRes.body.paymentSessionId,
      outcome: 'paid'
    });
    expect(confirmRes.status).toBe(200);
    assertMatchesOpenApiResponse(spec, '/api/payments/confirm', 'post', 200, confirmRes.body);

    const confirmMissing = await request(paymentApp.app).post('/api/payments/confirm').send({
      paymentSessionId: 'missing-session'
    });
    expect(confirmMissing.status).toBe(404);
    assertMatchesOpenApiResponse(spec, '/api/payments/confirm', 'post', 404, confirmMissing.body);

    const webhookRes = await request(paymentApp.app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .send('{}');
    expect(webhookRes.status).toBe(200);
    assertMatchesOpenApiResponse(spec, '/api/payments/webhook', 'post', 200, webhookRes.body);
  });

  it('validates live auth-service responses against openapi.yaml schemas', async () => {
    const badLogin = await request(authApp.app).post('/api/staff/auth/login').send({
      email: 'bad',
      password: ''
    });
    expect(badLogin.status).toBe(400);
    assertMatchesOpenApiResponse(spec, '/api/staff/auth/login', 'post', 400, badLogin.body);

    const wrongLogin = await request(authApp.app).post('/api/staff/auth/login').send({
      email: 'drift-staff@bumkutije.rs',
      password: 'WrongPassword123!'
    });
    expect(wrongLogin.status).toBe(401);
    assertMatchesOpenApiResponse(spec, '/api/staff/auth/login', 'post', 401, wrongLogin.body);

    const okLogin = await request(authApp.app).post('/api/staff/auth/login').send({
      email: 'drift-staff@bumkutije.rs',
      password: 'DriftPassword123!'
    });
    expect(okLogin.status).toBe(200);
    assertMatchesOpenApiResponse(spec, '/api/staff/auth/login', 'post', 200, okLogin.body);
    const cookie = okLogin.headers['set-cookie'];

    const meUnauth = await request(authApp.app).get('/api/staff/auth/me');
    expect(meUnauth.status).toBe(401);
    assertMatchesOpenApiResponse(spec, '/api/staff/auth/me', 'get', 401, meUnauth.body);

    const meOk = await request(authApp.app).get('/api/staff/auth/me').set('Cookie', cookie);
    expect(meOk.status).toBe(200);
    assertMatchesOpenApiResponse(spec, '/api/staff/auth/me', 'get', 200, meOk.body);

    const verifyUnauth = await request(authApp.app)
      .post('/api/staff/auth/verify')
      .send({ token: 'abc' });
    expect(verifyUnauth.status).toBe(401);
    assertMatchesOpenApiResponse(spec, '/api/staff/auth/verify', 'post', 401, verifyUnauth.body);

    const rawToken = /bum_staff_session=([^;]+)/.exec(String(cookie?.[0] ?? ''))?.[1] ?? '';
    const verifyOk = await request(authApp.app)
      .post('/api/staff/auth/verify')
      .set('x-internal-service-key', internalKey)
      .send({ token: rawToken });
    expect(verifyOk.status).toBe(200);
    assertMatchesOpenApiResponse(spec, '/api/staff/auth/verify', 'post', 200, verifyOk.body);

    const logoutRes = await request(authApp.app)
      .post('/api/staff/auth/logout')
      .set('Cookie', cookie);
    expect(logoutRes.status).toBe(200);
    assertMatchesOpenApiResponse(spec, '/api/staff/auth/logout', 'post', 200, logoutRes.body);
  });
});
