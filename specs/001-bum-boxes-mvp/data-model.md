# Phase 1 Data Model: BUM Boxes Platform MVP

**Feature**: `001-bum-boxes-mvp` | **Date**: 2026-12-04 | **Constitution**: `v2.0.0`

## 1. Database-per-Service Isolation Overview

Per Constitution v2.0.0 Principle I, each microservice owns its own isolated SQLite database file.
No service may open or query another service's SQLite database directly.

```text
services/catalog-service/data/catalog.sqlite   ──> catalog_sweets, catalog_pricing_rules
services/order-service/data/orders.sqlite      ──> orders
services/payment-service/data/payments.sqlite  ──> payments
services/auth-service/data/auth.sqlite         ──> staff_users, staff_sessions
```

---

## 2. Service Schemas & Constraints

### 2.1 `catalog-service` (`catalog.sqlite`)

#### `catalog_sweets`

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `TEXT` | `PRIMARY KEY` | `kinder_chocolate`, `kinder_bueno`, `ferrero_rocher`, `raffaello`, `giotto` |
| `name` | `TEXT` | `NOT NULL` | Display name in Serbian (e.g., `Kinder čokolada`) |
| `price_per_kg_rsd` | `INTEGER` | `NOT NULL CHECK (price_per_kg_rsd > 0)` | Price per kg in RSD |
| `weight_grams` | `REAL` | `NOT NULL CHECK (weight_grams > 0)` | Piece weight in grams |
| `active` | `INTEGER` | `NOT NULL DEFAULT 1 CHECK (active IN (0, 1))` | Active flag |

#### `catalog_pricing_rules`

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `rule_key` | `TEXT` | `PRIMARY KEY` | `base_box_rsd`, `decor_2d_rsd`, `cosmetics_combo_rsd`, `rounding_step_rsd`, `standard_side_count`, `standard_center_count`, `large_side_count`, `large_center_count` |
| `rule_value` | `INTEGER` | `NOT NULL CHECK (rule_value >= 0)` | Authoritative numeric value (2000, 250, 1900, 50, 8, 10, 16, 18) |

---

### 2.2 `order-service` (`orders.sqlite`)

#### `orders`

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Internal order identifier |
| `tracking_code` | `TEXT` | `NOT NULL UNIQUE` | Human-readable code, e.g. `BUM-2026-8F4K2A` |
| `status` | `TEXT` | `NOT NULL DEFAULT 'ordered' CHECK (status IN ('ordered', 'paid', 'created', 'shipped'))` | Canonical sequential status (Constitution v2.0.0 Principle III) |
| `customer_name` | `TEXT` | `NOT NULL` | Customer full name (2–120 chars) |
| `customer_phone` | `TEXT` | `NOT NULL` | Contact phone (6–30 chars) |
| `customer_email` | `TEXT` | `NOT NULL` | Valid email format |
| `delivery_address` | `TEXT` | `NOT NULL` | Street & number (3–200 chars) |
| `delivery_city` | `TEXT` | `NOT NULL` | City (2–100 chars) |
| `delivery_postal_code` | `TEXT` | `NOT NULL` | Postal code (3–20 chars) |
| `box_config_json` | `TEXT` | `NOT NULL` | Validated JSON snapshot of `BoxConfiguration` (see §3) |
| `quantity` | `INTEGER` | `NOT NULL CHECK (quantity >= 1)` | Number of configured boxes |
| `unit_price_rsd` | `INTEGER` | `NOT NULL CHECK (unit_price_rsd > 0)` | Authoritative unit price from `catalog-service` |
| `total_price_rsd` | `INTEGER` | `NOT NULL CHECK (total_price_rsd > 0)` | Authoritative `unit_price_rsd * quantity` |
| `payment_reference` | `TEXT` | `NULL` | Recorded when `payment-service` transitions order `ordered` → `paid` |
| `note` | `TEXT` | `NULL` | Optional dedication or delivery note (max 500 chars) |
| `created_at` | `TEXT` | `NOT NULL` | ISO-8601 UTC timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | ISO-8601 UTC timestamp |

**Indexes**:
- `UNIQUE INDEX idx_orders_tracking_code ON orders(tracking_code)`
- `INDEX idx_orders_status ON orders(status)`
- `INDEX idx_orders_created_at ON orders(created_at DESC)`

---

### 2.3 `payment-service` (`payments.sqlite`)

#### `payments`

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Internal payment record ID |
| `order_id` | `INTEGER` | `NOT NULL` | Logical reference to `order-service` order ID (no cross-DB FK) |
| `tracking_code` | `TEXT` | `NOT NULL` | Logical reference to `order-service` tracking code |
| `provider` | `TEXT` | `NOT NULL CHECK (provider IN ('stripe', 'mock'))` | Active payment adapter |
| `session_id` | `TEXT` | `NOT NULL UNIQUE` | External Stripe Checkout Session ID or mock session ID |
| `status` | `TEXT` | `NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'canceled'))` | Payment transaction state |
| `amount_rsd` | `INTEGER` | `NOT NULL CHECK (amount_rsd > 0)` | Authoritative charged amount in RSD |
| `provider_reference` | `TEXT` | `NULL` | Stripe PaymentIntent ID or mock confirmation reference |
| `created_at` | `TEXT` | `NOT NULL` | ISO-8601 UTC timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | ISO-8601 UTC timestamp |

**Indexes**:
- `UNIQUE INDEX idx_payments_session_id ON payments(session_id)`
- `INDEX idx_payments_order_id ON payments(order_id)`

---

### 2.4 `auth-service` (`auth.sqlite`)

#### `staff_users`

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Staff user ID |
| `email` | `TEXT` | `NOT NULL UNIQUE` | Lowercased unique login email |
| `display_name` | `TEXT` | `NOT NULL` | Staff display name |
| `password_hash` | `TEXT` | `NOT NULL` | `scrypt` hash formatted as `<saltHex>:<derivedKeyHex>` |
| `created_at` | `TEXT` | `NOT NULL` | ISO-8601 UTC timestamp |

#### `staff_sessions`

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `token_hash` | `TEXT` | `PRIMARY KEY` | SHA-256 hex digest of the random 32-byte session cookie token |
| `staff_user_id` | `INTEGER` | `NOT NULL REFERENCES staff_users(id) ON DELETE CASCADE` | Owning staff member |
| `expires_at` | `TEXT` | `NOT NULL` | ISO-8601 UTC expiration timestamp (24h TTL) |
| `created_at` | `TEXT` | `NOT NULL` | ISO-8601 UTC timestamp |

**Indexes**:
- `INDEX idx_staff_sessions_user ON staff_sessions(staff_user_id)`

---

## 3. Box Configuration Schema (`BoxConfiguration`)

Validated with Zod on `catalog-service` (`POST /api/pricing/quote`) and `order-service` (`POST /api/orders`):

| Field | Allowed Values / Constraints |
| --- | --- |
| `sizePreset` | `'standard'` (`11×8×10 cm`), `'large'` (`15×15×12 cm`), or `'custom'` |
| `customDimensions` | Required iff `sizePreset === 'custom'`; `{ lengthCm, widthCm, heightCm }` each integer `6..30` |
| `colorMode` | `'single'` or `'two_tone'` |
| `primaryColor` | Required non-empty trimmed string (`1..60` chars) |
| `secondaryColor` | Required non-empty trimmed string (`1..60` chars) iff `colorMode === 'two_tone'` |
| `mechanism` | `'popup_cubes'`, `'flying_butterflies'`, or `'combo'` |
| `sideFillingType` | `'sweets'` or `'decor_2d'` |
| `sideSweetId` | Required valid sweet ID (`kinder_chocolate`, `kinder_bueno`, `ferrero_rocher`, `raffaello`, `giotto`) iff `sideFillingType === 'sweets'` |
| `sideDecorDescription` | Required non-empty trimmed string (`2..300` chars) iff `sideFillingType === 'decor_2d'` |
| `centerGiftType` | `'sweets'`, `'cosmetics_combo'`, or `'personalized'` |
| `centerSweetId` | Required valid sweet ID (same 5 choices) iff `centerGiftType === 'sweets'` |
| `centerCustomDescription` | Required non-empty trimmed string (`2..300` chars) iff `centerGiftType === 'personalized'` |
| `quantity` | Integer `>= 1` and `<= 50` |
| `note` | Optional trimmed string (`0..500` chars) |

---

## 4. State Machines

### 4.1 Canonical Sequential Order Lifecycle (`orders.status`)

Strictly enforced sequential transitions (Constitution v2.0.0 Principle III):

```text
ordered ──(payment confirmed)──> paid ──(staff)──> created ──(staff)──> shipped
```

- **Allowed transitions ONLY**:
  - `ordered` → `paid` (triggered by `payment-service` upon confirmed payment)
  - `paid` → `created` (triggered by authenticated workshop staff)
  - `created` → `shipped` (triggered by authenticated workshop staff)
- **Rejected transitions** (HTTP `400` + uniform JSON error envelope):
  - Any unknown status value
  - Skipping states (e.g., `ordered` → `created`, `ordered` → `shipped`, `paid` → `shipped`)
  - Backward transitions (e.g., `shipped` → `created`, `created` → `paid`, `paid` → `ordered`)
  - Transitioning out of terminal state `shipped`
- **Idempotency note**: Duplicate payment confirmation for an order already in `paid` status is
  handled idempotently by `payment-service` (returns `200` without re-triggering an illegal
  transition).

### 4.2 Payment Transaction Lifecycle (`payments.status`)

```text
pending ──> paid      (triggers HTTP call to order-service: ordered -> paid)
pending ──> failed    (order remains in 'ordered')
pending ──> canceled  (order remains in 'ordered')
```
