import { createAuthApp } from './app.js';

const { app, env } = createAuthApp();

app.listen(env.port, () => {
  console.log(`[auth-service] listening on http://localhost:${env.port}`);
});
