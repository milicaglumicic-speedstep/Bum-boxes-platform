import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config();

export interface CatalogServiceEnv {
  port: number;
  dbPath: string;
  frontendUrl: string;
}

export function loadEnv(overrides: Partial<CatalogServiceEnv> = {}): CatalogServiceEnv {
  return {
    port: overrides.port ?? Number(process.env.CATALOG_SERVICE_PORT ?? 3001),
    dbPath:
      overrides.dbPath ??
      process.env.CATALOG_DB_PATH ??
      path.resolve(process.cwd(), 'data/catalog.sqlite'),
    frontendUrl: overrides.frontendUrl ?? process.env.FRONTEND_URL ?? 'http://localhost:5173'
  };
}
