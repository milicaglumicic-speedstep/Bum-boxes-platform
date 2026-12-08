import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { loadEnv, type AuthServiceEnv } from './config/env.js';
import { createDatabase } from './db/connection.js';
import { initSchema } from './db/schema.js';
import { seedStaffAccount } from './db/seed.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { StaffRepository } from './repositories/staff.repository.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createHealthRouter } from './routes/health.routes.js';
import { AuthService } from './services/auth.service.js';

export interface AuthAppInstance {
  app: Express;
  db: DatabaseSync;
  env: AuthServiceEnv;
}

export function createAuthApp(overrides: Partial<AuthServiceEnv> = {}): AuthAppInstance {
  const env = loadEnv(overrides);
  const db = createDatabase(env.dbPath);
  initSchema(db);

  const staffRepo = new StaffRepository(db);
  seedStaffAccount(staffRepo, {
    email: env.staffSeedEmail,
    password: env.staffSeedPassword,
    displayName: env.staffSeedName
  });
  const authService = new AuthService(staffRepo, env.sessionTtlHours);

  const app = express();
  app.use(cors({ origin: env.frontendUrl, credentials: true }));
  app.use(cookieParser());
  app.use(express.json());

  app.use('/api', createHealthRouter());
  app.use('/api', createAuthRouter(authService, env.internalServiceKey));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return { app, db, env };
}
