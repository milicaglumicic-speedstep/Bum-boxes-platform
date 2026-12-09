import type { DatabaseSync } from 'node:sqlite';

const DEFAULT_SWEETS = [
  { id: 'kinder_chocolate', name: 'Kinder čokolada', price_per_kg_rsd: 2100, weight_grams: 12.5 },
  { id: 'kinder_bueno', name: 'Kinder Bueno', price_per_kg_rsd: 2400, weight_grams: 20.0 },
  { id: 'ferrero_rocher', name: 'Ferrero Rocher', price_per_kg_rsd: 3200, weight_grams: 12.5 },
  { id: 'raffaello', name: 'Raffaello', price_per_kg_rsd: 2800, weight_grams: 10.0 },
  { id: 'giotto', name: 'Giotto', price_per_kg_rsd: 3000, weight_grams: 15.0 }
] as const;

const DEFAULT_PRICING_RULES = [
  { rule_key: 'base_box_rsd', rule_value: 2000 },
  { rule_key: 'decor_2d_rsd', rule_value: 250 },
  { rule_key: 'cosmetics_combo_rsd', rule_value: 1900 },
  { rule_key: 'rounding_step_rsd', rule_value: 50 },
  { rule_key: 'standard_side_count', rule_value: 8 },
  { rule_key: 'standard_center_count', rule_value: 10 },
  { rule_key: 'large_side_count', rule_value: 16 },
  { rule_key: 'large_center_count', rule_value: 18 }
] as const;

export function seedCatalog(db: DatabaseSync): void {
  const insertSweet = db.prepare(`
    INSERT OR IGNORE INTO catalog_sweets (id, name, price_per_kg_rsd, weight_grams, active)
    VALUES (?, ?, ?, ?, 1)
  `);

  for (const sweet of DEFAULT_SWEETS) {
    insertSweet.run(sweet.id, sweet.name, sweet.price_per_kg_rsd, sweet.weight_grams);
  }

  const insertRule = db.prepare(`
    INSERT OR IGNORE INTO catalog_pricing_rules (rule_key, rule_value)
    VALUES (?, ?)
  `);

  for (const rule of DEFAULT_PRICING_RULES) {
    insertRule.run(rule.rule_key, rule.rule_value);
  }
}
