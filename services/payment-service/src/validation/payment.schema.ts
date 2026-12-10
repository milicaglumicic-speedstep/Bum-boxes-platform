import { z } from 'zod';

const TRACKING_CODE_REGEX = /^BUM-\d{4}-[A-Z0-9]{6}$/;

export const createPaymentSessionSchema = z
  .object({
    orderId: z.number().int().positive('Neispravan ID porudžbine.').optional(),
    trackingCode: z
      .string()
      .trim()
      .max(40)
      .transform((value) => value.toUpperCase())
      .optional(),
    // Ignored in favor of authoritative order-service values; kept optional for compatibility
    amountRsd: z.number().optional()
  })
  .superRefine((value, ctx) => {
    const hasOrderId = value.orderId !== undefined;
    const hasTrackingCode = value.trackingCode !== undefined && value.trackingCode.length > 0;

    if (!hasOrderId && !hasTrackingCode) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['orderId'],
        message: 'Potrebno je proslediti orderId ili trackingCode.'
      });
      return;
    }

    if (!hasOrderId && value.trackingCode !== undefined && !TRACKING_CODE_REGEX.test(value.trackingCode)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['trackingCode'],
        message: 'Kod za praćenje mora biti u formatu BUM-YYYY-XXXXXX.'
      });
    }
  });

export const confirmPaymentSchema = z.object({
  paymentSessionId: z.string().trim().min(1, 'Nedostaje ID sesije plaćanja.'),
  outcome: z.enum(['paid', 'failed', 'canceled']).optional()
});

export type CreatePaymentSessionInput = z.infer<typeof createPaymentSessionSchema>;
export type ConfirmPaymentInput = z.infer<typeof confirmPaymentSchema>;
