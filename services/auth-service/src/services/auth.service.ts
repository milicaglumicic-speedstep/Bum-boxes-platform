import crypto from 'node:crypto';
import { AppError } from '../middleware/error-handler.js';
import type { StaffRepository } from '../repositories/staff.repository.js';
import { verifyPassword } from './password.service.js';

export const STAFF_SESSION_COOKIE = 'bum_staff_session';

export interface StaffProfile {
  id: number;
  email: string;
  displayName: string;
}

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export class AuthService {
  constructor(
    private readonly staffRepo: StaffRepository,
    private readonly sessionTtlHours: number
  ) {}

  login(email: string, password: string): { user: StaffProfile; token: string; maxAgeMs: number } {
    const userRow = this.staffRepo.findUserByEmail(email);
    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Neispravna email adresa ili lozinka.');
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashSessionToken(rawToken);
    const now = new Date();
    const maxAgeMs = this.sessionTtlHours * 60 * 60 * 1000;
    const expiresAt = new Date(now.getTime() + maxAgeMs).toISOString();

    this.staffRepo.createSession({
      tokenHash,
      staffUserId: userRow.id,
      expiresAt,
      now: now.toISOString()
    });

    return {
      user: {
        id: userRow.id,
        email: userRow.email,
        displayName: userRow.display_name
      },
      token: rawToken,
      maxAgeMs
    };
  }

  verifyToken(rawToken: string | undefined): StaffProfile {
    if (!rawToken) {
      throw new AppError(401, 'UNAUTHORIZED', 'Potrebna je prijava osoblja radionice.');
    }
    const session = this.staffRepo.findActiveSession(
      hashSessionToken(rawToken),
      new Date().toISOString()
    );
    if (!session) {
      throw new AppError(401, 'UNAUTHORIZED', 'Sesija nije validna ili je istekla.');
    }
    return {
      id: session.staff_user_id,
      email: session.email,
      displayName: session.display_name
    };
  }

  logout(rawToken: string | undefined): void {
    if (!rawToken) return;
    this.staffRepo.deleteSession(hashSessionToken(rawToken));
  }
}
