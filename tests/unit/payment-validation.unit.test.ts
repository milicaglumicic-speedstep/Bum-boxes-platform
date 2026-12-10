import { describe, expect, it } from 'vitest';
import { createPaymentSessionSchema } from '../../services/payment-service/src/validation/payment.schema.js';

describe('payment-service createPaymentSessionSchema validation (unit)', () => {
  it('accepts orderId alone or trackingCode alone (normalized uppercase)', () => {
    const byId = createPaymentSessionSchema.safeParse({ orderId: 42 });
    expect(byId.success).toBe(true);
    if (byId.success) {
      expect(byId.data.orderId).toBe(42);
    }

    const byCode = createPaymentSessionSchema.safeParse({ trackingCode: '  bum-2026-ab12cd  ' });
    expect(byCode.success).toBe(true);
    if (byCode.success) {
      expect(byCode.data.trackingCode).toBe('BUM-2026-AB12CD');
    }
  });

  it('preserves backward compatibility when orderId is sent with legacy amountRsd / trackingCode fields', () => {
    const legacy = createPaymentSessionSchema.safeParse({
      orderId: 1,
      trackingCode: 'TAMPERED-CODE',
      amountRsd: 50
    });
    expect(legacy.success).toBe(true);
  });

  it('rejects missing identifiers, non-positive orderId, or malformed trackingCode without orderId', () => {
    expect(createPaymentSessionSchema.safeParse({}).success).toBe(false);
    expect(createPaymentSessionSchema.safeParse({ amountRsd: 2500 }).success).toBe(false);
    expect(createPaymentSessionSchema.safeParse({ trackingCode: '   ' }).success).toBe(false);
    expect(createPaymentSessionSchema.safeParse({ orderId: 0 }).success).toBe(false);
    expect(createPaymentSessionSchema.safeParse({ orderId: -5 }).success).toBe(false);
    expect(createPaymentSessionSchema.safeParse({ trackingCode: 'INVALID-CODE' }).success).toBe(false);
  });
});
