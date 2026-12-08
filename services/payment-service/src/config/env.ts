import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config();

export interface PaymentServiceEnv {
  port: number;
  dbPath: string;
  frontendUrl: string;
  orderServiceUrl: string;
  internalServiceKey: string;
  paymentProvider: 'mock' | 'stripe';
  stripeSecretKey: string;
  stripeWebhookSecret: string;
}

export function loadEnv(overrides: Partial<PaymentServiceEnv> = {}): PaymentServiceEnv {
  const providerRaw = overrides.paymentProvider ?? process.env.PAYMENT_PROVIDER ?? 'mock';
  const paymentProvider: 'mock' | 'stripe' = providerRaw === 'stripe' ? 'stripe' : 'mock';
  return {
    port: overrides.port ?? Number(process.env.PAYMENT_SERVICE_PORT ?? 3003),
    dbPath:
      overrides.dbPath ??
      process.env.PAYMENT_DB_PATH ??
      path.resolve(process.cwd(), 'data/payments.sqlite'),
    frontendUrl: overrides.frontendUrl ?? process.env.FRONTEND_URL ?? 'http://localhost:5173',
    orderServiceUrl:
      overrides.orderServiceUrl ?? process.env.ORDER_SERVICE_URL ?? 'http://localhost:3002',
    internalServiceKey:
      overrides.internalServiceKey ??
      process.env.INTERNAL_SERVICE_KEY ??
      'dev-internal-service-key',
    paymentProvider,
    stripeSecretKey: overrides.stripeSecretKey ?? process.env.STRIPE_SECRET_KEY ?? '',
    stripeWebhookSecret:
      overrides.stripeWebhookSecret ?? process.env.STRIPE_WEBHOOK_SECRET ?? ''
  };
}
