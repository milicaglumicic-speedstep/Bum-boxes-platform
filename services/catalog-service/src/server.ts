import { createCatalogApp } from './app.js';

const { app, env } = createCatalogApp();

app.listen(env.port, () => {
  console.log(`[catalog-service] listening on http://localhost:${env.port}`);
});
