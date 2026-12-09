import { z } from 'zod';

export const createPaymentSessionSchema = z.object({
  orderId: z.number().int().positive('Neispravan ID porudžbine.'),
  // Optional for backwards compatibility; ignored in favor of authoritative order-service values
  trackingCode: z.string().trim().max(40).optional(),
  amountRsd: z.number().optional()
});

export const confirmPaymentSchema = z.object({
  paymentSessionId: z.string().trim().min(1, 'Nedostaje ID sesije plaćanja.'),
  outcome: z.enum(['paid', 'failed', 'canceled']).optional()
});

export type CreatePaymentSessionInput = z.infer<typeof createPaymentSessionSchema>;
export type ConfirmPaymentInput = z.infer<typeof confirmPaymentSchema>;
