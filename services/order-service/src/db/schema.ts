import type { DatabaseSync } from 'node:sqlite';

const ORDERS_TABLE_BODY_SQL = `
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tracking_code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'ordered'
    CHECK (status IN ('ordered', 'paid', 'created', 'shipped', 'canceled')),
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
`;

const ORDERS_INDEXES_SQL = `
  CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_tracking_code ON orders(tracking_code);
  CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
  CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
`;

export function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (${ORDERS_TABLE_BODY_SQL});
    ${ORDERS_INDEXES_SQL}
  `);

  // Migrate legacy v1 (4-state CHECK) orders tables in-place without losing rows.
  const tableDef = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'orders'")
    .get() as { sql?: string } | undefined;

  if (tableDef?.sql && !tableDef.sql.includes("'canceled'")) {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(`
        CREATE TABLE orders_migrated (${ORDERS_TABLE_BODY_SQL});
        INSERT INTO orders_migrated SELECT * FROM orders;
        DROP TABLE orders;
        ALTER TABLE orders_migrated RENAME TO orders;
        ${ORDERS_INDEXES_SQL}
      `);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS custom_quotes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quote_code TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'requested'
        CHECK (status IN ('requested', 'quoted', 'accepted', 'declined')),
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      delivery_address TEXT NOT NULL,
      delivery_city TEXT NOT NULL,
      delivery_postal_code TEXT NOT NULL,
      box_config_json TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity >= 1 AND quantity <= 50),
      quoted_unit_price_rsd INTEGER NULL
        CHECK (quoted_unit_price_rsd IS NULL OR quoted_unit_price_rsd >= 500),
      quoted_total_price_rsd INTEGER NULL
        CHECK (quoted_total_price_rsd IS NULL OR quoted_total_price_rsd >= 500),
      workshop_note TEXT NULL,
      order_id INTEGER NULL UNIQUE REFERENCES orders(id),
      order_tracking_code TEXT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_custom_quotes_code ON custom_quotes(quote_code);
    CREATE INDEX IF NOT EXISTS idx_custom_quotes_status ON custom_quotes(status);
    CREATE INDEX IF NOT EXISTS idx_custom_quotes_created_at ON custom_quotes(created_at DESC);
  `);
}
