import cors from 'cors';
import express, { type Express } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { loadEnv, type CatalogServiceEnv } from './config/env.js';
import { createDatabase } from './db/connection.js';
import { initSchema } from './db/schema.js';
import { seedCatalog } from './db/seed.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { CatalogRepository } from './repositories/catalog.repository.js';
import { createCatalogRouter } from './routes/catalog.routes.js';
import { createHealthRouter } from './routes/health.routes.js';
import { createPricingRouter } from './routes/pricing.routes.js';
import { PricingService } from './services/pricing.service.js';

export interface CatalogAppInstance {
  app: Express;
  db: DatabaseSync;
  env: CatalogServiceEnv;
}

export function createCatalogApp(overrides: Partial<CatalogServiceEnv> = {}): CatalogAppInstance {
  const env = loadEnv(overrides);
  const db = createDatabase(env.dbPath);
  initSchema(db);
  seedCatalog(db);

  const catalogRepo = new CatalogRepository(db);
  const pricingService = new PricingService(catalogRepo);

  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });
  app.use(cors({ origin: env.frontendUrl, credentials: true }));
  app.use(express.json({ limit: '100kb' }));

  app.use('/api', createHealthRouter());
  app.use('/api', createCatalogRouter(catalogRepo));
  app.use('/api', createPricingRouter(pricingService));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return { app, db, env };
}
