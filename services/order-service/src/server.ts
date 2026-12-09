import { createOrderApp } from './app.js';

const { app, env } = createOrderApp();

app.listen(env.port, () => {
  console.log(`[order-service] listening on http://localhost:${env.port}`);
});
