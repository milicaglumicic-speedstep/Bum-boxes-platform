import { z } from 'zod';

export const createPaymentSessionSchema = z.object({
  orderId: z.number().int().positive('Neispravan ID porudžbine.'),
  trackingCode: z.string().trim().min(5, 'Neispravan kod za praćenje.').max(40),
  amountRsd: z.number().int().min(50, 'Iznos mora biti najmanje 50 RSD.')
});

export const confirmPaymentSchema = z.object({
  paymentSessionId: z.string().trim().min(1, 'Nedostaje ID sesije plaćanja.'),
  outcome: z.enum(['paid', 'failed', 'canceled']).optional()
});

export type CreatePaymentSessionInput = z.infer<typeof createPaymentSessionSchema>;
export type ConfirmPaymentInput = z.infer<typeof confirmPaymentSchema>;
