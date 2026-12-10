import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { HttpAuthClient, type AuthClient } from './clients/auth.client.js';
import { HttpCatalogClient, type CatalogClient } from './clients/catalog.client.js';
import { loadEnv, type OrderServiceEnv } from './config/env.js';
import { createDatabase } from './db/connection.js';
import { initSchema } from './db/schema.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { OrderRepository } from './repositories/order.repository.js';
import { QuoteRepository } from './repositories/quote.repository.js';
import { createHealthRouter } from './routes/health.routes.js';
import { createOrderRouter } from './routes/order.routes.js';
import { createQuoteRouter } from './routes/quote.routes.js';
import { createStaffOrderRouter } from './routes/staff-order.routes.js';
import { OrderService } from './services/order.service.js';
import { QuoteService } from './services/quote.service.js';

export interface OrderAppOptions extends Partial<OrderServiceEnv> {
  catalogClientOverride?: CatalogClient;
  authClientOverride?: AuthClient;
}

export interface OrderAppInstance {
  app: Express;
  db: DatabaseSync;
  env: OrderServiceEnv;
}

export function createOrderApp(options: OrderAppOptions = {}): OrderAppInstance {
  const env = loadEnv(options);
  const db = createDatabase(env.dbPath);
  initSchema(db);

  const orderRepo = new OrderRepository(db);
  const quoteRepo = new QuoteRepository(db);
  const catalogClient = options.catalogClientOverride ?? new HttpCatalogClient(env.catalogServiceUrl);
  const authClient =
    options.authClientOverride ?? new HttpAuthClient(env.authServiceUrl, env.internalServiceKey);
  const orderService = new OrderService(orderRepo, catalogClient);
  const quoteService = new QuoteService(quoteRepo, orderRepo);

  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });
  app.use(cors({ origin: env.frontendUrl, credentials: true }));
  app.use(cookieParser());
  app.use(express.json({ limit: '100kb' }));

  app.use('/api', createHealthRouter());
  app.use('/api', createOrderRouter(orderService, env.internalServiceKey));
  app.use('/api', createQuoteRouter(quoteService, authClient));
  app.use('/api', createStaffOrderRouter(orderService, authClient));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return { app, db, env };
}
