import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterAll, describe, expect, it } from 'vitest';
import { initSchema } from '../../services/order-service/src/db/schema.js';

describe('Integration: order-service v1 -> v2 SQLite forward schema migration', () => {
  const tempDirs: string[] = [];

  afterAll(() => {
    for (const dir of tempDirs) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('migrates a seeded v1 4-state orders table to 5-state CHECK without data loss and enforces the updated constraint', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bum-orders-migrate-'));
    tempDirs.push(tempDir);
    const dbPath = path.join(tempDir, 'orders.sqlite');

    const db = new DatabaseSync(dbPath);
    try {
      // Seed legacy v1 schema (4-state CHECK) with existing ordered and paid rows
      db.exec(`
        CREATE TABLE orders (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          tracking_code TEXT NOT NULL UNIQUE,
          status TEXT NOT NULL DEFAULT 'ordered'
            CHECK (status IN ('ordered', 'paid', 'created', 'shipped')),
          customer_name TEXT NOT NULL,
          customer_phone TEXT NOT NULL,
          customer_email TEXT NOT NULL,
          delivery_address TEXT NOT NULL,
          delivery_city TEXT NOT NULL,
          delivery_postal_code TEXT NOT NULL,
          box_config_json TEXT NOT NULL,
          quantity INTEGER NOT NULL CHECK (quantity >= 1),
          unit_price_rsd INTEGER NOT NULL CHECK (unit_price_rsd > 0),
          total_price_rsd INTEGER NOT NULL CHECK (total_price_rsd > 0),
          payment_reference TEXT NULL,
          note TEXT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE UNIQUE INDEX idx_orders_tracking_code ON orders(tracking_code);
        CREATE INDEX idx_orders_status ON orders(status);
        CREATE INDEX idx_orders_created_at ON orders(created_at DESC);
      `);

      const insert = db.prepare(`
        INSERT INTO orders (
          tracking_code, status, customer_name, customer_phone, customer_email,
          delivery_address, delivery_city, delivery_postal_code, box_config_json,
          quantity, unit_price_rsd, total_price_rsd, payment_reference, note,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      insert.run(
        'BUM-2026-MIG001',
        'ordered',
        'Milica Test',
        '+38164111222',
        'milica@example.com',
        'Knez Mihailova 1',
        'Beograd',
        '11000',
        '{"sizePreset":"standard"}',
        1,
        2450,
        2450,
        null,
        null,
        '2026-12-01T10:00:00.000Z',
        '2026-12-01T10:00:00.000Z'
      );

      insert.run(
        'BUM-2026-MIG002',
        'paid',
        'Nikola Test',
        '+38164333444',
        'nikola@example.com',
        'Bulevar 2',
        'Novi Sad',
        '21000',
        '{"sizePreset":"large"}',
        2,
        3200,
        6400,
        'pi_legacy_1',
        'Poklon',
        '2026-12-01T11:00:00.000Z',
        '2026-12-01T11:05:00.000Z'
      );

      // Run forward migration
      initSchema(db);

      const ddl = db
        .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'orders'")
        .get() as { sql: string };
      expect(ddl.sql).toContain("'canceled'");

      const rows = db
        .prepare('SELECT id, tracking_code, status, total_price_rsd, payment_reference FROM orders ORDER BY id ASC')
        .all() as Array<{
        id: number;
        tracking_code: string;
        status: string;
        total_price_rsd: number;
        payment_reference: string | null;
      }>;
      expect(rows).toHaveLength(2);
      expect(rows[0]).toMatchObject({
        tracking_code: 'BUM-2026-MIG001',
        status: 'ordered',
        total_price_rsd: 2450,
        payment_reference: null
      });
      expect(rows[1]).toMatchObject({
        tracking_code: 'BUM-2026-MIG002',
        status: 'paid',
        total_price_rsd: 6400,
        payment_reference: 'pi_legacy_1'
      });

      // Migrated table accepts 'canceled' and still rejects illegal values
      db.prepare("UPDATE orders SET status = 'canceled' WHERE tracking_code = 'BUM-2026-MIG001'").run();
      const updated = db
        .prepare("SELECT status FROM orders WHERE tracking_code = 'BUM-2026-MIG001'")
        .get() as { status: string };
      expect(updated.status).toBe('canceled');

      expect(() =>
        db.prepare("UPDATE orders SET status = 'refunded' WHERE tracking_code = 'BUM-2026-MIG002'").run()
      ).toThrow();

      // Re-running initSchema is idempotent
      initSchema(db);
      const count = db.prepare('SELECT COUNT(*) as cnt FROM orders').get() as { cnt: number };
      expect(count.cnt).toBe(2);
    } finally {
      db.close();
    }
  });
});
