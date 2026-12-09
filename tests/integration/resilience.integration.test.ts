import fs from 'node:fs';
import http, { type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';
import { createCatalogApp } from '../../services/catalog-service/src/app.js';
import { createOrderApp } from '../../services/order-service/src/app.js';
import { createPaymentApp } from '../../services/payment-service/src/app.js';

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

async function getDeadLocalUrl(): Promise<string> {
  const srv = http.createServer();
  await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', () => resolve()));
  const { port } = srv.address() as AddressInfo;
  await closeServer(srv);
  return `http://127.0.0.1:${port}`;
}

const sampleOrderPayload = {
  boxConfig: {
    sizePreset: 'standard' as const,
    colorMode: 'single' as const,
    primaryColor: 'Zlatna',
    mechanism: 'popup_cubes' as const,
    sideFillingType: 'sweets' as const,
    sideSweetId: 'kinder_chocolate' as const,
    centerGiftType: 'cosmetics_combo' as const,
    quantity: 1
  },
  customer: {
    name: 'Jelena Test',
    phone: '+381641112233',
    email: 'jelena@example.com',
    address: 'Knez Mihailova 10',
    city: 'Beograd',
    postalCode: '11000'
  }
};

describe('Integration: Microservice Failure-Mode & Resilience (R-04)', () => {
  const activeServers = new Set<Server>();
  const activeDbs: DatabaseSync[] = [];
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const server of activeServers) {
      await closeServer(server).catch(() => undefined);
    }
    activeServers.clear();
    for (const db of activeDbs) {
      try {
        db.close();
      } catch {
        // ignore if already closed
      }
    }
    activeDbs.length = 0;
    for (const dir of tempDirs) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
    tempDirs.length = 0;
  });

  function makeTempDir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bum-boxes-resilience-'));
    tempDirs.push(dir);
    return dir;
  }

  it('returns 503 CATALOG_UNAVAILABLE and persists zero partial orders when catalog-service is down', async () => {
    const dir = makeTempDir();
    const deadCatalogUrl = await getDeadLocalUrl();
    const deadAuthUrl = await getDeadLocalUrl();

    const orderInstance = createOrderApp({
      dbPath: path.join(dir, 'orders.sqlite'),
      frontendUrl: 'http://localhost:5174',
      catalogServiceUrl: deadCatalogUrl,
      authServiceUrl: deadAuthUrl,
      internalServiceKey: 'resilience-key'
    });
    activeDbs.push(orderInstance.db);
    const orderBound = await listenOnRandomPort(orderInstance.app);
    activeServers.add(orderBound.server);

    const res = await fetch(`${orderBound.url}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sampleOrderPayload)
    });

    expect(res.status).toBe(503);
    const body = (await res.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe('CATALOG_UNAVAILABLE');
    expect(body.error.message).toBeTruthy();

    const row = orderInstance.db.prepare('SELECT COUNT(*) AS count FROM orders').get() as {
      count: number;
    };
    expect(row.count).toBe(0);
  });

  it('fails closed (503 AUTH_UNAVAILABLE) on staff endpoints when auth-service is unreachable', async () => {
    const dir = makeTempDir();
    const deadCatalogUrl = await getDeadLocalUrl();
    const deadAuthUrl = await getDeadLocalUrl();

    const orderInstance = createOrderApp({
      dbPath: path.join(dir, 'orders.sqlite'),
      frontendUrl: 'http://localhost:5174',
      catalogServiceUrl: deadCatalogUrl,
      authServiceUrl: deadAuthUrl,
      internalServiceKey: 'resilience-key'
    });
    activeDbs.push(orderInstance.db);
    const orderBound = await listenOnRandomPort(orderInstance.app);
    activeServers.add(orderBound.server);

    const res = await fetch(`${orderBound.url}/api/staff/orders`, {
      method: 'GET',
      headers: { Cookie: 'bum_staff_session=any-session-token' }
    });

    expect(res.status).toBe(503);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe('AUTH_UNAVAILABLE');
  });

  it('returns 503 ORDER_SERVICE_UNAVAILABLE and persists zero payments when order-service is unreachable on session creation', async () => {
    const dir = makeTempDir();
    const deadOrderUrl = await getDeadLocalUrl();

    const paymentInstance = createPaymentApp({
      dbPath: path.join(dir, 'payments.sqlite'),
      frontendUrl: 'http://localhost:5174',
      orderServiceUrl: deadOrderUrl,
      internalServiceKey: 'resilience-key',
      paymentProvider: 'mock'
    });
    activeDbs.push(paymentInstance.db);
    const paymentBound = await listenOnRandomPort(paymentInstance.app);
    activeServers.add(paymentBound.server);

    const res = await fetch(`${paymentBound.url}/api/payments/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: 1 })
    });

    expect(res.status).toBe(503);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe('ORDER_SERVICE_UNAVAILABLE');

    const row = paymentInstance.db.prepare('SELECT COUNT(*) AS count FROM payments').get() as {
      count: number;
    };
    expect(row.count).toBe(0);
  });

  it('prevents payment-order split-brain: keeps payment in pending if order-service crashes before /mark-paid completes', async () => {
    const dir = makeTempDir();
    const internalKey = 'resilience-key';

    const catalogInstance = createCatalogApp({
      dbPath: path.join(dir, 'catalog.sqlite'),
      frontendUrl: 'http://localhost:5174'
    });
    activeDbs.push(catalogInstance.db);
    const catalogBound = await listenOnRandomPort(catalogInstance.app);
    activeServers.add(catalogBound.server);

    const orderInstance = createOrderApp({
      dbPath: path.join(dir, 'orders.sqlite'),
      frontendUrl: 'http://localhost:5174',
      catalogServiceUrl: catalogBound.url,
      authServiceUrl: await getDeadLocalUrl(),
      internalServiceKey: internalKey
    });
    activeDbs.push(orderInstance.db);
    const orderBound = await listenOnRandomPort(orderInstance.app);
    activeServers.add(orderBound.server);

    const paymentInstance = createPaymentApp({
      dbPath: path.join(dir, 'payments.sqlite'),
      frontendUrl: 'http://localhost:5174',
      orderServiceUrl: orderBound.url,
      internalServiceKey: internalKey,
      paymentProvider: 'mock'
    });
    activeDbs.push(paymentInstance.db);
    const paymentBound = await listenOnRandomPort(paymentInstance.app);
    activeServers.add(paymentBound.server);

    const orderRes = await fetch(`${orderBound.url}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sampleOrderPayload)
    });
    expect(orderRes.status).toBe(201);
    const order = (await orderRes.json()) as { id: number };

    const sessionRes = await fetch(`${paymentBound.url}/api/payments/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: order.id })
    });
    expect(sessionRes.status).toBe(201);
    const session = (await sessionRes.json()) as { paymentSessionId: string };

    // Simulate order-service outage right before payment confirmation notifies order-service
    await closeServer(orderBound.server);
    activeServers.delete(orderBound.server);

    const confirmRes = await fetch(`${paymentBound.url}/api/payments/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentSessionId: session.paymentSessionId, outcome: 'paid' })
    });
    expect(confirmRes.status).toBe(503);
    const confirmBody = (await confirmRes.json()) as { error: { code: string } };
    expect(confirmBody.error.code).toBe('ORDER_SERVICE_UNAVAILABLE');

    const paymentRow = paymentInstance.db
      .prepare('SELECT status FROM payments WHERE session_id = ?')
      .get(session.paymentSessionId) as { status: string } | undefined;
    expect(paymentRow?.status).toBe('pending');
  });
});
