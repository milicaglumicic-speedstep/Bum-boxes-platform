import type { DatabaseSync } from 'node:sqlite';

export interface StaffUserRow {
  id: number;
  email: string;
  display_name: string;
  password_hash: string;
  created_at: string;
}

export interface StaffSessionJoinRow {
  token_hash: string;
  staff_user_id: number;
  expires_at: string;
  email: string;
  display_name: string;
}

export class StaffRepository {
  constructor(private readonly db: DatabaseSync) {}

  findUserByEmail(email: string): StaffUserRow | null {
    const row = this.db
      .prepare('SELECT * FROM staff_users WHERE email = ?')
      .get(email.toLowerCase()) as StaffUserRow | undefined;
    return row ?? null;
  }

  createUserIfNotExists(params: {
    email: string;
    displayName: string;
    passwordHash: string;
    now: string;
  }): void {
    this.db
      .prepare(
        `INSERT OR IGNORE INTO staff_users (email, display_name, password_hash, created_at)
         VALUES (?, ?, ?, ?)`
      )
      .run(params.email.toLowerCase(), params.displayName, params.passwordHash, params.now);
  }

  createSession(params: {
    tokenHash: string;
    staffUserId: number;
    expiresAt: string;
    now: string;
  }): void {
    this.db
      .prepare(
        `INSERT INTO staff_sessions (token_hash, staff_user_id, expires_at, created_at)
         VALUES (?, ?, ?, ?)`
      )
      .run(params.tokenHash, params.staffUserId, params.expiresAt, params.now);
  }

  findActiveSession(tokenHash: string, nowIso: string): StaffSessionJoinRow | null {
    const row = this.db
      .prepare(
        `SELECT s.token_hash, s.staff_user_id, s.expires_at, u.email, u.display_name
         FROM staff_sessions s
         INNER JOIN staff_users u ON u.id = s.staff_user_id
         WHERE s.token_hash = ? AND s.expires_at > ?`
      )
      .get(tokenHash, nowIso) as StaffSessionJoinRow | undefined;
    return row ?? null;
  }

  deleteSession(tokenHash: string): void {
    this.db.prepare('DELETE FROM staff_sessions WHERE token_hash = ?').run(tokenHash);
  }
}
