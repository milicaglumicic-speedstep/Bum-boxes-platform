import { z } from 'zod';

export const SWEET_IDS = [
  'kinder_chocolate',
  'kinder_bueno',
  'ferrero_rocher',
  'raffaello',
  'giotto'
] as const;

export const boxConfigurationSchema = z
  .object({
    sizePreset: z.enum(['standard', 'large', 'custom']),
    customDimensions: z
      .object({
        lengthCm: z.number().int().min(6, 'Dužina mora biti između 6 i 30 cm.').max(30, 'Dužina mora biti između 6 i 30 cm.'),
        widthCm: z.number().int().min(6, 'Širina mora biti između 6 i 30 cm.').max(30, 'Širina mora biti između 6 i 30 cm.'),
        heightCm: z.number().int().min(6, 'Visina mora biti između 6 i 30 cm.').max(30, 'Visina mora biti između 6 i 30 cm.')
      })
      .optional(),
    colorMode: z.enum(['single', 'two_tone']),
    primaryColor: z.string().trim().min(1, 'Unesite osnovnu boju kutije.').max(60),
    secondaryColor: z.string().trim().max(60).optional(),
    mechanism: z.enum(['popup_cubes', 'flying_butterflies', 'combo']),
    sideFillingType: z.enum(['sweets', 'decor_2d']),
    sideSweetId: z.enum(SWEET_IDS).optional(),
    sideDecorDescription: z.string().trim().max(300).optional(),
    centerGiftType: z.enum(['sweets', 'cosmetics_combo', 'personalized']),
    centerSweetId: z.enum(SWEET_IDS).optional(),
    centerCustomDescription: z.string().trim().max(300).optional(),
    quantity: z.number().int().min(1, 'Količina mora biti najmanje 1.').max(50, 'Maksimalna količina je 50.'),
    note: z.string().trim().max(500).optional()
  })
  .superRefine((data, ctx) => {
    if (data.sizePreset === 'custom' && !data.customDimensions) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['customDimensions'],
        message: 'Unesite prilagođene dimenzije (6–30 cm).'
      });
    }
    if (data.colorMode === 'two_tone' && (!data.secondaryColor || data.secondaryColor.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['secondaryColor'],
        message: 'Unesite drugu boju za dvobojnu kutiju.'
      });
    }
    if (data.sideFillingType === 'sweets' && !data.sideSweetId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['sideSweetId'],
        message: 'Izaberite slatkiš za unutrašnje stranice.'
      });
    }
    if (
      data.sideFillingType === 'decor_2d' &&
      (!data.sideDecorDescription || data.sideDecorDescription.length < 2)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['sideDecorDescription'],
        message: 'Opišite 2D ukrase ili fotografije za stranice (najmanje 2 znaka).'
      });
    }
    if (data.centerGiftType === 'sweets' && !data.centerSweetId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['centerSweetId'],
        message: 'Izaberite slatkiš ispod čepa.'
      });
    }
    if (
      data.centerGiftType === 'personalized' &&
      (!data.centerCustomDescription || data.centerCustomDescription.length < 2)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['centerCustomDescription'],
        message: 'Opišite personalizovani poklon ispod čepa (najmanje 2 znaka).'
      });
    }
  });

export type BoxConfigurationInput = z.infer<typeof boxConfigurationSchema>;
