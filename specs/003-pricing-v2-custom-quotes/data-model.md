# Phase 1 Data Model: Accurate Preset Capacities & Structured Custom Quotes

**Feature**: `003-pricing-v2-custom-quotes` | **Date**: 2026-12-10 | **Constitution**: `v2.1.0`

## 1. Updated `catalog-service` (`catalog.sqlite`)

### `catalog_pricing_rules` (Updated Capacity Baseline)

| `rule_key` | Old Value (`001`) | New Value (`003`) | Physical Basis |
| --- | --- | --- | --- |
| `standard_side_count` | `8` | **`12`** | Standard `11×8×10 cm`: `3` bars × `4` sides |
| `standard_center_count` | `10` | **`16`** | Standard center compartment capacity |
| `large_side_count` | `16` | **`16`** | Large `15×15×12 cm`: `4` bars × `4` sides |
| `large_center_count` | `18` | **`25`** | Large center compartment capacity |

---

## 2. New Table in `order-service` (`orders.sqlite`)

### `custom_quotes`

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Internal quote ID |
| `quote_code` | `TEXT` | `NOT NULL UNIQUE` | Human-readable code `QT-YYYY-XXXXXX` |
| `status` | `TEXT` | `NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'quoted', 'accepted', 'declined'))` | Closed quote lifecycle |
| `customer_name` | `TEXT` | `NOT NULL` | Customer full name (`2..120` chars) |
| `customer_phone` | `TEXT` | `NOT NULL` | Contact phone (`6..30` chars) |
| `customer_email` | `TEXT` | `NOT NULL` | Valid email |
| `delivery_address` | `TEXT` | `NOT NULL` | Street & number (`3..200` chars) |
| `delivery_city` | `TEXT` | `NOT NULL` | City (`2..100` chars) |
| `delivery_postal_code` | `TEXT` | `NOT NULL` | Postal code (`3..20` chars) |
| `box_config_json` | `TEXT` | `NOT NULL` | Validated `BoxConfiguration` with `sizePreset === 'custom'` and `customDimensions` (`6..30 cm`) |
| `quantity` | `INTEGER` | `NOT NULL CHECK (quantity >= 1 AND quantity <= 50)` | Requested box quantity |
| `quoted_unit_price_rsd` | `INTEGER` | `NULL CHECK (quoted_unit_price_rsd IS NULL OR quoted_unit_price_rsd >= 500)` | Set by workshop staff (`requested → quoted`) |
| `quoted_total_price_rsd` | `INTEGER` | `NULL CHECK (quoted_total_price_rsd IS NULL OR quoted_total_price_rsd >= 500)` | `quoted_unit_price_rsd * quantity` |
| `workshop_note` | `TEXT` | `NULL` | Optional pricing/crafting note or decline reason (`0..500` chars) |
| `order_id` | `INTEGER` | `NULL UNIQUE REFERENCES orders(id)` | Linked `Order` created atomically on `quoted → accepted` |
| `order_tracking_code` | `TEXT` | `NULL` | Denormalized tracking code of spawned `Order` for customer redirect |
| `created_at` | `TEXT` | `NOT NULL` | ISO-8601 UTC timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | ISO-8601 UTC timestamp |

**Indexes**:
- `UNIQUE INDEX idx_custom_quotes_code ON custom_quotes(quote_code)`
- `INDEX idx_custom_quotes_status ON custom_quotes(status)`
- `INDEX idx_custom_quotes_created_at ON custom_quotes(created_at DESC)`

---

## 3. Quote State Machine (`custom_quotes.status`)

```text
requested ──(staff quotes price)──> quoted ──(customer accepts)──> accepted (spawns Order in 'ordered')
   │                                  │
   └──(staff declines)──> declined <──┴──(customer declines)
```

- Terminal states: `accepted`, `declined`.
- Any transition outside the 4 edges above returns HTTP `400 INVALID_QUOTE_TRANSITION`.
