import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config();

export interface OrderServiceEnv {
  port: number;
  dbPath: string;
  frontendUrl: string;
  catalogServiceUrl: string;
  authServiceUrl: string;
  internalServiceKey: string;
}

export function loadEnv(overrides: Partial<OrderServiceEnv> = {}): OrderServiceEnv {
  return {
    port: overrides.port ?? Number(process.env.ORDER_SERVICE_PORT ?? 3002),
    dbPath:
      overrides.dbPath ??
      process.env.ORDER_DB_PATH ??
      path.resolve(process.cwd(), 'data/orders.sqlite'),
    frontendUrl: overrides.frontendUrl ?? process.env.FRONTEND_URL ?? 'http://localhost:5173',
    catalogServiceUrl:
      overrides.catalogServiceUrl ?? process.env.CATALOG_SERVICE_URL ?? 'http://localhost:3001',
    authServiceUrl:
      overrides.authServiceUrl ?? process.env.AUTH_SERVICE_URL ?? 'http://localhost:3004',
    internalServiceKey:
      overrides.internalServiceKey ??
      process.env.INTERNAL_SERVICE_KEY ??
      'dev-internal-service-key'
  };
}
