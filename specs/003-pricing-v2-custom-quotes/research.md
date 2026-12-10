# Phase 0 Research: Accurate Preset Capacities & Structured Custom Quotes

**Feature**: `003-pricing-v2-custom-quotes` | **Date**: 2026-12-10 | **Constitution**: `v2.1.0`

---

## 1. Service Ownership for `custom_quotes`

- **Decision**: Place `custom_quotes` inside **`order-service`** (`orders.sqlite`), alongside `orders`.
- **Rationale**:
  - Accepting a custom quote (`quoted → accepted`) must atomically create a linked `Order` in
    `ordered` status with the exact workshop-approved price and prevent double-submission races.
  - Keeping `custom_quotes` and `orders` in `order-service`'s single SQLite transaction guarantees
    ACID atomicity (`BEGIN` → guard `status === 'quoted'` → insert `orders` → update `custom_quotes`
    to `accepted` with `order_id` → `COMMIT`) without distributed-transaction sagas.
  - Preserves Constitution Principle I (database-per-service, zero shared DBs, HTTP-only calls to
    `auth-service` for staff quote endpoints and `catalog-service` for preset quotes).
- **Alternatives Considered**:
  - *5th standalone `quote-service`*: Adds a 5th process, 5th SQLite DB, and distributed-transaction
    compensation complexity when `accept` spawns an `Order`. Unjustified for MVP+.

---

## 2. Preset Capacity Update Strategy (`catalog-service`)

- **Decision**: Update `catalog_pricing_rules` seed values in `services/catalog-service/src/db/seed.ts`
  to `standard_side_count = 12`, `standard_center_count = 16`, `large_side_count = 16`,
  `large_center_count = 25` using `INSERT ... ON CONFLICT(rule_key) DO UPDATE` for capacity rules,
  and reject `sizePreset === 'custom'` in `POST /api/pricing/quote` with `400 CUSTOM_QUOTE_REQUIRED`.
- **Rationale**:
  - Ensures both brand-new and existing local `catalog.sqlite` files immediately reflect accurate
    physical box capacities without breaking already-persisted orders in `orders.sqlite`.
  - Rejecting `custom` in `POST /api/pricing/quote` and `POST /api/orders` guarantees `DEF-004`
    can never recur via direct API calls.

---

## 3. Quote State Machine (`requested → quoted → accepted / declined`)

- **Decision**: Implement pure transition validator in `services/order-service/src/domain/quote-state.ts`
  paired with SQLite `CHECK (status IN ('requested', 'quoted', 'accepted', 'declined'))`.
- **Allowed Transitions**:
  - `requested → quoted` (authenticated staff sets authoritative `unitPriceRsd`)
  - `requested → declined` (authenticated staff declines with optional note)
  - `quoted → accepted` (customer accepts; atomically creates linked `Order`)
  - `quoted → declined` (customer declines)
- **Rationale**: Mirrors `order-state.ts`, cleanly unit-testable, and prevents duplicate orders or
  re-quoting finalized quotes.
