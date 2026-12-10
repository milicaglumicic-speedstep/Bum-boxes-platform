import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const catalogTarget = process.env.CATALOG_SERVICE_URL ?? 'http://localhost:3001';
const orderTarget = process.env.ORDER_SERVICE_URL ?? 'http://localhost:3002';
const paymentTarget = process.env.PAYMENT_SERVICE_URL ?? 'http://localhost:3003';
const authTarget = process.env.AUTH_SERVICE_URL ?? 'http://localhost:3004';

export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.FRONTEND_PORT ?? 5173),
    proxy: {
      '/api/catalog': { target: catalogTarget, changeOrigin: true },
      '/api/pricing': { target: catalogTarget, changeOrigin: true },
      '/api/orders': { target: orderTarget, changeOrigin: true },
      '/api/staff/orders': { target: orderTarget, changeOrigin: true },
      '/api/quotes': { target: orderTarget, changeOrigin: true },
      '/api/staff/quotes': { target: orderTarget, changeOrigin: true },
      '/api/payments': { target: paymentTarget, changeOrigin: true },
      '/api/staff/auth': { target: authTarget, changeOrigin: true }
    }
  }
});
