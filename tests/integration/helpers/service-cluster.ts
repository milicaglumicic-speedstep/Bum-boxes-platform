import fs from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { createAuthApp } from '../../../services/auth-service/src/app.js';
import { createCatalogApp } from '../../../services/catalog-service/src/app.js';
import { createOrderApp } from '../../../services/order-service/src/app.js';
import { createPaymentApp } from '../../../services/payment-service/src/app.js';

export interface ServiceCluster {
  tempDir: string;
  internalServiceKey: string;
  staffEmail: string;
  staffPassword: string;
  urls: {
    catalog: string;
    order: string;
    payment: string;
    auth: string;
  };
  close: () => Promise<void>;
}

function listenOnRandomPort(app: { listen: (port: number, cb: () => void) => Server }): Promise<{
  server: Server;
  url: string;
}> {
  return new Promise((resolve) => {
    const server = app.listen(0, () => {
      const { port } = server.address() as AddressInfo;
      resolve({ server, url: `http://127.0.0.1:${port}` });
    });
  });
}

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
}

export async function startServiceCluster(): Promise<ServiceCluster> {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bum-boxes-cluster-'));
  const internalServiceKey = 'test-internal-key';
  const staffEmail = 'radionica@bumkutije.rs';
  const staffPassword = 'ChangeMe123!';

  const dbs: DatabaseSync[] = [];
  const servers: Server[] = [];

  const catalogInstance = createCatalogApp({
    dbPath: path.join(tempDir, 'catalog.sqlite'),
    frontendUrl: 'http://localhost:5174'
  });
  dbs.push(catalogInstance.db);
  const catalogBound = await listenOnRandomPort(catalogInstance.app);
  servers.push(catalogBound.server);

  const authInstance = createAuthApp({
    dbPath: path.join(tempDir, 'auth.sqlite'),
    frontendUrl: 'http://localhost:5174',
    internalServiceKey,
    staffSeedEmail: staffEmail,
    staffSeedPassword: staffPassword,
    staffSeedName: 'BUM Radionica'
  });
  dbs.push(authInstance.db);
  const authBound = await listenOnRandomPort(authInstance.app);
  servers.push(authBound.server);

  const orderInstance = createOrderApp({
    dbPath: path.join(tempDir, 'orders.sqlite'),
    frontendUrl: 'http://localhost:5174',
    catalogServiceUrl: catalogBound.url,
    authServiceUrl: authBound.url,
    internalServiceKey
  });
  dbs.push(orderInstance.db);
  const orderBound = await listenOnRandomPort(orderInstance.app);
  servers.push(orderBound.server);

  const paymentInstance = createPaymentApp({
    dbPath: path.join(tempDir, 'payments.sqlite'),
    frontendUrl: 'http://localhost:5174',
    orderServiceUrl: orderBound.url,
    internalServiceKey,
    paymentProvider: 'mock'
  });
  dbs.push(paymentInstance.db);
  const paymentBound = await listenOnRandomPort(paymentInstance.app);
  servers.push(paymentBound.server);

  return {
    tempDir,
    internalServiceKey,
    staffEmail,
    staffPassword,
    urls: {
      catalog: catalogBound.url,
      order: orderBound.url,
      payment: paymentBound.url,
      auth: authBound.url
    },
    close: async () => {
      for (const server of servers) {
        await closeServer(server);
      }
      for (const db of dbs) {
        db.close();
      }
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  };
}
