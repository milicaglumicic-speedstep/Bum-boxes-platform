import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config();

export interface AuthServiceEnv {
  port: number;
  dbPath: string;
  frontendUrl: string;
  internalServiceKey: string;
  staffSeedEmail: string;
  staffSeedPassword: string;
  staffSeedName: string;
  sessionTtlHours: number;
  loginRateLimitMax: number;
  loginRateLimitWindowMs: number;
}

export function loadEnv(overrides: Partial<AuthServiceEnv> = {}): AuthServiceEnv {
  return {
    port: overrides.port ?? Number(process.env.AUTH_SERVICE_PORT ?? 3004),
    dbPath:
      overrides.dbPath ??
      process.env.AUTH_DB_PATH ??
      path.resolve(process.cwd(), 'data/auth.sqlite'),
    frontendUrl: overrides.frontendUrl ?? process.env.FRONTEND_URL ?? 'http://localhost:5173',
    internalServiceKey:
      overrides.internalServiceKey ??
      process.env.INTERNAL_SERVICE_KEY ??
      'dev-internal-service-key',
    staffSeedEmail:
      overrides.staffSeedEmail ?? process.env.STAFF_SEED_EMAIL ?? 'radionica@bumkutije.rs',
    staffSeedPassword:
      overrides.staffSeedPassword ?? process.env.STAFF_SEED_PASSWORD ?? 'ChangeMe123!',
    staffSeedName: overrides.staffSeedName ?? process.env.STAFF_SEED_NAME ?? 'BUM Radionica',
    sessionTtlHours: overrides.sessionTtlHours ?? Number(process.env.SESSION_TTL_HOURS ?? 24),
    loginRateLimitMax:
      overrides.loginRateLimitMax ?? Number(process.env.LOGIN_RATE_LIMIT_MAX ?? 10),
    loginRateLimitWindowMs:
      overrides.loginRateLimitWindowMs ??
      Number(process.env.LOGIN_RATE_LIMIT_WINDOW_MS ?? 15 * 60 * 1000)
  };
}
