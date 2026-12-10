import { z } from 'zod';
import { ORDER_STATUSES } from '../domain/order-state.js';
import { boxConfigurationSchema } from './box-config.schema.js';

export const customerDetailsSchema = z.object({
  name: z.string().trim().min(2, 'Unesite ime i prezime.').max(120),
  phone: z.string().trim().min(6, 'Unesite ispravan broj telefona.').max(30),
  email: z.string().trim().email('Unesite ispravnu email adresu.'),
  address: z.string().trim().min(3, 'Unesite adresu isporuke.').max(200),
  city: z.string().trim().min(2, 'Unesite grad.').max(100),
  postalCode: z.string().trim().min(3, 'Unesite poštanski broj.').max(20)
});

export const createOrderSchema = z.object({
  boxConfig: boxConfigurationSchema,
  customer: customerDetailsSchema
});

export const markOrderPaidSchema = z.object({
  paymentReference: z.string().trim().min(1, 'Nedostaje referenca plaćanja.').max(200)
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES, {
    errorMap: () => ({
      message: 'Status mora biti jedan od: ordered, paid, created, shipped, canceled.'
    })
  })
});

export const trackingCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^BUM-\d{4}-[A-Z0-9]{6}$/, 'Neispravan format koda za praćenje (npr. BUM-2026-AB12CD).');

export const orderIdParamSchema = z.coerce
  .number()
  .int('ID porudžbine mora biti ceo broj.')
  .positive('ID porudžbine mora biti pozitivan broj.');

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type MarkOrderPaidInput = z.infer<typeof markOrderPaidSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
