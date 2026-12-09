import type { StaffRepository } from '../repositories/staff.repository.js';
import { hashPassword } from '../services/password.service.js';

export function seedStaffAccount(
  staffRepo: StaffRepository,
  params: { email: string; password: string; displayName: string }
): void {
  const existing = staffRepo.findUserByEmail(params.email);
  if (existing) return;

  staffRepo.createUserIfNotExists({
    email: params.email,
    displayName: params.displayName,
    passwordHash: hashPassword(params.password),
    now: new Date().toISOString()
  });
}
