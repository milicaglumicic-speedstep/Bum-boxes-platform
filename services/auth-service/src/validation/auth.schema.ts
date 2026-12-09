import { z } from 'zod';

export const staffLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Unesite ispravnu email adresu.'),
  password: z.string().min(1, 'Unesite lozinku.')
});

export const verifyTokenSchema = z.object({
  token: z.string().trim().min(1, 'Nedostaje token sesije.')
});

export type StaffLoginInput = z.infer<typeof staffLoginSchema>;
export type VerifyTokenInput = z.infer<typeof verifyTokenSchema>;
