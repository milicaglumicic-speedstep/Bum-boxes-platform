import { z } from 'zod';
import { boxConfigurationSchema } from './box-config.schema.js';
import { customerDetailsSchema } from './order.schema.js';

export const createQuoteSchema = z.object({
  boxConfig: boxConfigurationSchema.refine((cfg) => cfg.sizePreset === 'custom', {
    path: ['sizePreset'],
    message: 'Zahtev za prilagođenu ponudu zahteva sizePreset = custom.'
  }),
  customer: customerDetailsSchema
});

export const quoteCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^QT-\d{4}-[A-Z0-9]{6}$/, 'Neispravan format koda ponude (npr. QT-2026-AB12CD).');

export const staffPriceQuoteSchema = z.object({
  unitPriceRsd: z
    .number()
    .int('Cena po komadu mora biti ceo broj u RSD.')
    .min(500, 'Minimalna cena po komadu je 500 RSD.')
    .max(500000, 'Maksimalna cena po komadu je 500.000 RSD.'),
  workshopNote: z.string().trim().max(500).optional()
});

export const staffDeclineQuoteSchema = z.object({
  workshopNote: z.string().trim().max(500).optional()
});

export type CreateQuoteInput = z.infer<typeof createQuoteSchema>;
export type StaffPriceQuoteInput = z.infer<typeof staffPriceQuoteSchema>;
export type StaffDeclineQuoteInput = z.infer<typeof staffDeclineQuoteSchema>;
