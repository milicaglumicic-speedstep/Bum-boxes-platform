import type { DatabaseSync } from 'node:sqlite';

export function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS catalog_sweets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      price_per_kg_rsd INTEGER NOT NULL CHECK (price_per_kg_rsd > 0),
      weight_grams REAL NOT NULL CHECK (weight_grams > 0),
      active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
    );

    CREATE TABLE IF NOT EXISTS catalog_pricing_rules (
      rule_key TEXT PRIMARY KEY,
      rule_value INTEGER NOT NULL CHECK (rule_value >= 0)
    );
  `);
}
