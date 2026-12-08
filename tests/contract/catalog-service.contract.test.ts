import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createCatalogApp, type CatalogAppInstance } from '../../services/catalog-service/src/app.js';

describe('catalog-service API contract', () => {
  let instance: CatalogAppInstance;

  beforeAll(() => {
    instance = createCatalogApp({ dbPath: ':memory:' });
  });

  afterAll(() => {
    instance.db.close();
  });

  it('GET /api/health returns 200', async () => {
    const res = await request(instance.app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.service).toBe('catalog-service');
  });

  it('GET /api/catalog returns sweets, presets, mechanisms, and pricing rules', async () => {
    const res = await request(instance.app).get('/api/catalog');
    expect(res.status).toBe(200);
    expect(res.body.sweets.length).toBe(5);
    expect(res.body.sizePresets.length).toBe(3);
    expect(res.body.mechanisms.length).toBe(3);
    expect(res.body.pricingRules.base_box_rsd).toBe(2000);
  });

  it('POST /api/pricing/quote returns 200 with authoritative RSD quote', async () => {
    const res = await request(instance.app).post('/api/pricing/quote').send({
      sizePreset: 'standard',
      colorMode: 'single',
      primaryColor: 'Zlatna',
      mechanism: 'popup_cubes',
      sideFillingType: 'sweets',
      sideSweetId: 'kinder_chocolate',
      centerGiftType: 'cosmetics_combo',
      quantity: 2
    });
    expect(res.status).toBe(200);
    expect(res.body.currency).toBe('RSD');
    expect(res.body.unitPriceRsd).toBe(4100);
    expect(res.body.totalPriceRsd).toBe(8200);
  });

  it('POST /api/pricing/quote returns 400 with uniform JSON error envelope on invalid payload', async () => {
    const res = await request(instance.app).post('/api/pricing/quote').send({
      sizePreset: 'custom',
      customDimensions: { lengthCm: 3, widthCm: 10, heightCm: 10 },
      colorMode: 'single',
      primaryColor: '',
      mechanism: 'popup_cubes',
      sideFillingType: 'sweets',
      centerGiftType: 'sweets',
      quantity: 0
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.error.details)).toBe(true);
  });
});
