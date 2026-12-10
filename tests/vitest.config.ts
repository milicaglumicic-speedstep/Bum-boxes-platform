import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export default defineConfig({
  test: {
    environment: 'node',
    globals: false,
    testTimeout: 20000,
    hookTimeout: 20000,
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json-summary'],
      reportsDirectory: './coverage',
      allowExternal: true,
      all: true,
      include: [
        `${rootDir.replace(/\\/g, '/')}/services/*/src/domain/**/*.ts`,
        `${rootDir.replace(/\\/g, '/')}/services/*/src/validation/**/*.ts`,
        `${rootDir.replace(/\\/g, '/')}/services/catalog-service/src/services/pricing.service.ts`,
        `${rootDir.replace(/\\/g, '/')}/services/auth-service/src/services/password.service.ts`,
        `${rootDir.replace(/\\/g, '/')}/services/order-service/src/services/order.service.ts`,
        `${rootDir.replace(/\\/g, '/')}/services/order-service/src/services/quote.service.ts`,
        `${rootDir.replace(/\\/g, '/')}/services/payment-service/src/services/payment.service.ts`
      ],
      thresholds: {
        lines: 85,
        statements: 85,
        functions: 85,
        branches: 80
      }
    }
  }
});
