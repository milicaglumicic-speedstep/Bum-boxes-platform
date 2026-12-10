import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOrderApp, type OrderAppInstance } from '../../services/order-service/src/app.js';
import { AppError } from '../../services/order-service/src/middleware/error-handler.js';

describe('order-service Custom Quotes API contract', () => {
  let instance: OrderAppInstance;
  const validStaffCookie = 'bum_staff_session=valid-staff-token';

  beforeAll(() => {
    instance = createOrderApp({
      dbPath: ':memory:',
      internalServiceKey: 'quote-contract-key',
      catalogClientOverride: {
        getQuote: async (cfg) => ({
          unitPriceRsd: 2750,
          totalPriceRsd: 2750 * cfg.quantity,
          currency: 'RSD'
        })
      },
      authClientOverride: {
        verifySession: async (token: string) => {
          if (token === 'valid-staff-token') {
            return { id: 1, email: 'radionica@bumkutije.rs', displayName: 'Radionica' };
          }
          throw new AppError(401, 'UNAUTHORIZED', 'Sesija nije validna.');
        }
      }
    });
  });

  afterAll(() => {
    instance.db.close();
  });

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
      quantity: 2
    },
    customer: {
      name: 'Ana Custom',
      phone: '+38164111222',
      email: 'ana.custom@example.com',
      address: 'Kralja Milana 12',
      city: 'Beograd',
      postalCode: '11000'
    }
  };

  it('rejects direct POST /api/orders when sizePreset is custom (400 CUSTOM_QUOTE_REQUIRED)', async () => {
    const res = await request(instance.app).post('/api/orders').send(validCustomPayload);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('CUSTOM_QUOTE_REQUIRED');
  });

  it('creates a custom quote (201), exposes PII-stripped lookup (200), and blocks unauthenticated staff routes (401)', async () => {
    const created = await request(instance.app).post('/api/quotes').send(validCustomPayload);
    expect(created.status).toBe(201);
    expect(created.body.status).toBe('requested');
    expect(created.body.quoteCode).toMatch(/^QT-\d{4}-[A-Z0-9]{6}$/);
    expect(created.body.customer).toBeUndefined();

    const lookup = await request(instance.app).get(`/api/quotes/${created.body.quoteCode}`);
    expect(lookup.status).toBe(200);
    expect(lookup.body.status).toBe('requested');
    expect(lookup.body.customer).toBeUndefined();

    const badCode = await request(instance.app).get('/api/quotes/not-valid');
    expect(badCode.status).toBe(400);

    const missingCode = await request(instance.app).get('/api/quotes/QT-2026-ZZZZZZ');
    expect(missingCode.status).toBe(404);

    const unauthStaff = await request(instance.app).get('/api/staff/quotes');
    expect(unauthStaff.status).toBe(401);
  });

  it('supports staff pricing (requested->quoted), customer accept (quoted->accepted + atomic Order), and blocks double-accept (400)', async () => {
    const created = await request(instance.app).post('/api/quotes').send(validCustomPayload);
    const quoteCode = created.body.quoteCode as string;

    // Cannot accept before workshop quotes price
    const earlyAccept = await request(instance.app).post(`/api/quotes/${quoteCode}/accept`);
    expect(earlyAccept.status).toBe(400);
    expect(earlyAccept.body.error.code).toBe('INVALID_QUOTE_TRANSITION');

    // Staff lists quotes and finds its ID
    const listRes = await request(instance.app)
      .get('/api/staff/quotes?status=requested')
      .set('Cookie', validStaffCookie);
    expect(listRes.status).toBe(200);
    const match = (listRes.body.quotes as Array<{ id: number; quoteCode: string }>).find(
      (q) => q.quoteCode === quoteCode
    );
    expect(match).toBeDefined();

    // Staff quotes 3800 RSD/unit -> total 7600 RSD (qty=2)
    const priced = await request(instance.app)
      .patch(`/api/staff/quotes/${match!.id}/quote`)
      .set('Cookie', validStaffCookie)
      .send({ unitPriceRsd: 3800, workshopNote: 'Izrada 3 dana' });
    expect(priced.status).toBe(200);
    expect(priced.body.status).toBe('quoted');
    expect(priced.body.quotedUnitPriceRsd).toBe(3800);
    expect(priced.body.quotedTotalPriceRsd).toBe(7600);

    // Customer accepts -> 201 + linked Order in ordered status
    const accepted = await request(instance.app).post(`/api/quotes/${quoteCode}/accept`);
    expect(accepted.status).toBe(201);
    expect(accepted.body.quote.status).toBe('accepted');
    expect(accepted.body.order.status).toBe('ordered');
    expect(accepted.body.order.totalPriceRsd).toBe(7600);

    // Double-accept blocked with 400
    const doubleAccept = await request(instance.app).post(`/api/quotes/${quoteCode}/accept`);
    expect(doubleAccept.status).toBe(400);
    expect(doubleAccept.body.error.code).toBe('INVALID_QUOTE_TRANSITION');
  });

  it('supports staff decline (requested->declined) and customer decline (quoted->declined)', async () => {
    const q1 = await request(instance.app).post('/api/quotes').send(validCustomPayload);
    const listRes = await request(instance.app)
      .get('/api/staff/quotes')
      .set('Cookie', validStaffCookie);
    const row1 = (listRes.body.quotes as Array<{ id: number; quoteCode: string }>).find(
      (q) => q.quoteCode === q1.body.quoteCode
    )!;

    const staffDeclined = await request(instance.app)
      .patch(`/api/staff/quotes/${row1.id}/decline`)
      .set('Cookie', validStaffCookie)
      .send({ workshopNote: 'Van kapaciteta' });
    expect(staffDeclined.status).toBe(200);
    expect(staffDeclined.body.status).toBe('declined');

    const q2 = await request(instance.app).post('/api/quotes').send(validCustomPayload);
    const list2 = await request(instance.app)
      .get('/api/staff/quotes')
      .set('Cookie', validStaffCookie);
    const row2 = (list2.body.quotes as Array<{ id: number; quoteCode: string }>).find(
      (q) => q.quoteCode === q2.body.quoteCode
    )!;

    await request(instance.app)
      .patch(`/api/staff/quotes/${row2.id}/quote`)
      .set('Cookie', validStaffCookie)
      .send({ unitPriceRsd: 4000 });

    const custDeclined = await request(instance.app).post(`/api/quotes/${q2.body.quoteCode}/decline`);
    expect(custDeclined.status).toBe(200);
    expect(custDeclined.body.status).toBe('declined');
  });

  it('rejects invalid staff filters, unknown IDs/codes, invalid transitions, and duplicate transitions (400/404)', async () => {
    const qReq = await request(instance.app).post('/api/quotes').send(validCustomPayload);
    const reqCode = qReq.body.quoteCode as string;

    // Customer cannot decline a requested quote before staff quotes price
    const earlyCustomerDecline = await request(instance.app).post(`/api/quotes/${reqCode}/decline`);
    expect(earlyCustomerDecline.status).toBe(400);
    expect(earlyCustomerDecline.body.error.code).toBe('INVALID_QUOTE_TRANSITION');

    // Malformed & missing quoteCode paths
    const badAcceptCode = await request(instance.app).post('/api/quotes/not-valid/accept');
    expect(badAcceptCode.status).toBe(400);
    const missingAccept = await request(instance.app).post('/api/quotes/QT-2026-ZZZZZZ/accept');
    expect(missingAccept.status).toBe(404);
    const missingDecline = await request(instance.app).post('/api/quotes/QT-2026-ZZZZZZ/decline');
    expect(missingDecline.status).toBe(404);

    // Invalid staff status filter & IDs
    const badFilter = await request(instance.app)
      .get('/api/staff/quotes?status=pending')
      .set('Cookie', validStaffCookie);
    expect(badFilter.status).toBe(400);

    const badQuoteId = await request(instance.app)
      .patch('/api/staff/quotes/abc/quote')
      .set('Cookie', validStaffCookie)
      .send({ unitPriceRsd: 3500 });
    expect(badQuoteId.status).toBe(400);

    const missingStaffQuote = await request(instance.app)
      .patch('/api/staff/quotes/999999/quote')
      .set('Cookie', validStaffCookie)
      .send({ unitPriceRsd: 3500 });
    expect(missingStaffQuote.status).toBe(404);

    const missingStaffDecline = await request(instance.app)
      .patch('/api/staff/quotes/999999/decline')
      .set('Cookie', validStaffCookie)
      .send({});
    expect(missingStaffDecline.status).toBe(404);

    // Locate requested quote ID, price it without workshopNote, then test transition guards
    const listRes = await request(instance.app)
      .get('/api/staff/quotes?status=requested')
      .set('Cookie', validStaffCookie);
    const row = (listRes.body.quotes as Array<{ id: number; quoteCode: string }>).find(
      (q) => q.quoteCode === reqCode
    )!;

    const pricedNoNote = await request(instance.app)
      .patch(`/api/staff/quotes/${row.id}/quote`)
      .set('Cookie', validStaffCookie)
      .send({ unitPriceRsd: 3500 });
    expect(pricedNoNote.status).toBe(200);
    expect(pricedNoNote.body.workshopNote).toBeNull();

    // Staff cannot re-quote an already quoted offer
    const reQuote = await request(instance.app)
      .patch(`/api/staff/quotes/${row.id}/quote`)
      .set('Cookie', validStaffCookie)
      .send({ unitPriceRsd: 3600 });
    expect(reQuote.status).toBe(400);
    expect(reQuote.body.error.code).toBe('INVALID_QUOTE_TRANSITION');

    // Customer accepts -> staff cannot decline after acceptance
    const accepted = await request(instance.app).post(`/api/quotes/${reqCode}/accept`);
    expect(accepted.status).toBe(201);

    const declineAccepted = await request(instance.app)
      .patch(`/api/staff/quotes/${row.id}/decline`)
      .set('Cookie', validStaffCookie)
      .send({});
    expect(declineAccepted.status).toBe(400);
    expect(declineAccepted.body.error.code).toBe('INVALID_QUOTE_TRANSITION');
  });
});
