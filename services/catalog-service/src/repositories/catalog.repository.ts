import type { DatabaseSync } from 'node:sqlite';

export interface CatalogSweet {
  id: string;
  name: string;
  pricePerKgRsd: number;
  weightGrams: number;
}

export class CatalogRepository {
  constructor(private readonly db: DatabaseSync) {}

  listActiveSweets(): CatalogSweet[] {
    const rows = this.db
      .prepare(
        `SELECT id, name, price_per_kg_rsd, weight_grams
         FROM catalog_sweets
         WHERE active = 1
         ORDER BY rowid ASC`
      )
      .all() as Array<{
      id: string;
      name: string;
      price_per_kg_rsd: number;
      weight_grams: number;
    }>;

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      pricePerKgRsd: row.price_per_kg_rsd,
      weightGrams: row.weight_grams
    }));
  }

  getPricingRules(): Record<string, number> {
    const rows = this.db
      .prepare('SELECT rule_key, rule_value FROM catalog_pricing_rules')
      .all() as Array<{ rule_key: string; rule_value: number }>;

    const rules: Record<string, number> = {};
    for (const row of rows) {
      rules[row.rule_key] = row.rule_value;
    }
    return rules;
  }
}
