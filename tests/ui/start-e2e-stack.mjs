import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bum-boxes-e2e-'));

const sharedEnv = {
  ...process.env,
  CATALOG_SERVICE_PORT: '3101',
  ORDER_SERVICE_PORT: '3102',
  PAYMENT_SERVICE_PORT: '3103',
  AUTH_SERVICE_PORT: '3104',
  FRONTEND_PORT: '5174',
  CATALOG_SERVICE_URL: 'http://127.0.0.1:3101',
  ORDER_SERVICE_URL: 'http://127.0.0.1:3102',
  PAYMENT_SERVICE_URL: 'http://127.0.0.1:3103',
  AUTH_SERVICE_URL: 'http://127.0.0.1:3104',
  FRONTEND_URL: 'http://localhost:5174',
  CATALOG_DB_PATH: path.join(tempDir, 'catalog.sqlite'),
  ORDER_DB_PATH: path.join(tempDir, 'orders.sqlite'),
  PAYMENT_DB_PATH: path.join(tempDir, 'payments.sqlite'),
  AUTH_DB_PATH: path.join(tempDir, 'auth.sqlite'),
  INTERNAL_SERVICE_KEY: 'e2e-internal-key',
  PAYMENT_PROVIDER: 'mock',
  STAFF_SEED_EMAIL: 'radionica@bumkutije.rs',
  STAFF_SEED_PASSWORD: 'ChangeMe123!',
  STAFF_SEED_NAME: 'BUM Radionica'
};

const viteBin = path.join(repoRoot, 'node_modules/vite/bin/vite.js');

const children = [
  spawn(process.execPath, [path.join(repoRoot, 'services/catalog-service/dist/server.js')], {
    cwd: path.join(repoRoot, 'services/catalog-service'),
    env: sharedEnv,
    stdio: 'inherit'
  }),
  spawn(process.execPath, [path.join(repoRoot, 'services/order-service/dist/server.js')], {
    cwd: path.join(repoRoot, 'services/order-service'),
    env: sharedEnv,
    stdio: 'inherit'
  }),
  spawn(process.execPath, [path.join(repoRoot, 'services/payment-service/dist/server.js')], {
    cwd: path.join(repoRoot, 'services/payment-service'),
    env: sharedEnv,
    stdio: 'inherit'
  }),
  spawn(process.execPath, [path.join(repoRoot, 'services/auth-service/dist/server.js')], {
    cwd: path.join(repoRoot, 'services/auth-service'),
    env: sharedEnv,
    stdio: 'inherit'
  }),
  spawn(process.execPath, [viteBin, '--port', '5174', '--strictPort'], {
    cwd: path.join(repoRoot, 'frontend'),
    env: sharedEnv,
    stdio: 'inherit'
  })
];

function shutdown() {
  for (const child of children) {
    child.kill();
  }
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup errors on Windows
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
