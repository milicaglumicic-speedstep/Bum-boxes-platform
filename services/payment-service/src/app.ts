import cors from 'cors';
import express, { type Express } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { HttpOrderClient, type OrderPaymentUpdateClient } from './clients/order.client.js';
import { loadEnv, type PaymentServiceEnv } from './config/env.js';
import { createDatabase } from './db/connection.js';
import { initSchema } from './db/schema.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { PaymentRepository } from './repositories/payment.repository.js';
import { createHealthRouter } from './routes/health.routes.js';
import { createPaymentRouter } from './routes/payment.routes.js';
import { PaymentService } from './services/payment.service.js';
import { MockPaymentProvider } from './services/providers/mock.provider.js';
import type { PaymentProvider } from './services/providers/payment.provider.js';
import { StripePaymentProvider } from './services/providers/stripe.provider.js';

export interface PaymentAppOptions extends Partial<PaymentServiceEnv> {
  orderClientOverride?: OrderPaymentUpdateClient;
}

export interface PaymentAppInstance {
  app: Express;
  db: DatabaseSync;
  env: PaymentServiceEnv;
}

export function createPaymentApp(options: PaymentAppOptions = {}): PaymentAppInstance {
  const env = loadEnv(options);
  const db = createDatabase(env.dbPath);
  initSchema(db);

  const paymentRepo = new PaymentRepository(db);
  const provider: PaymentProvider =
    env.paymentProvider === 'stripe'
      ? new StripePaymentProvider(env.stripeSecretKey, env.stripeWebhookSecret)
      : new MockPaymentProvider();
  const orderClient =
    options.orderClientOverride ??
    new HttpOrderClient(env.orderServiceUrl, env.internalServiceKey);
  const paymentService = new PaymentService(paymentRepo, provider, orderClient, env.frontendUrl);

  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });
  app.use(cors({ origin: env.frontendUrl, credentials: true }));

  app.use('/api', createHealthRouter());
  app.use('/api', createPaymentRouter(paymentService, provider));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return { app, db, env };
}
