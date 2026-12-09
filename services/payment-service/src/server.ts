import { createPaymentApp } from './app.js';

const { app, env } = createPaymentApp();

app.listen(env.port, () => {
  console.log(`[payment-service] listening on http://localhost:${env.port}`);
});
