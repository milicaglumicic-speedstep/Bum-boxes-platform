# Phase 1 Data Model: Order Payment Resume, Unpaid Cancellation & Login Password Toggle

**Feature**: `002-order-payment-resume-and-cancel` | **Date**: 2026-12-10 | **Constitution**: `v2.1.0`

---

## 1. Database-per-Service Ownership

No new databases or cross-service database accesses are introduced (Constitution `v2.1.0` Principle I preserved):
- `services/order-service/data/orders.sqlite` → `orders` (updated `CHECK` constraint + zero-data-loss migration)
- `services/payment-service/data/payments.sqlite` → `payments` (unchanged schema; multiple sequential payment sessions per `order_id` already supported by `INDEX idx_payments_order_id`)
- `catalog-service` and `auth-service` databases remain unchanged.

---

## 2. Updated Schema & Migration (`order-service` — `orders.sqlite`)

### `orders` Table (v2)

| Column | Type | Constraints | Change vs. `001` |
| --- | --- | --- | --- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Unchanged |
| `tracking_code` | `TEXT` | `NOT NULL UNIQUE` | Unchanged |
| `status` | `TEXT` | `NOT NULL DEFAULT 'ordered' CHECK (status IN ('ordered', 'paid', 'created', 'shipped', 'canceled'))` | **Added `'canceled'`** |
| `customer_name` .. `updated_at` | *(same as 001)* | *(same constraints as 001)* | Unchanged |

### Atomic Forward Migration (`v1` → `v2`)
Executed inside `initSchema(db)` in `services/order-service/src/db/schema.ts`:
1. Create `orders` with the 5-state `CHECK` constraint if the table does not yet exist (`CREATE TABLE IF NOT EXISTS ...`).
2. Inspect existing table DDL via `SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'orders'`.
3. If `sql` does not contain `'canceled'`:
   - Execute `BEGIN IMMEDIATE;`
   - `CREATE TABLE orders_migrated (...)` with the 5-state `CHECK` constraint.
   - `INSERT INTO orders_migrated SELECT * FROM orders;`
   - `DROP TABLE orders;`
   - `ALTER TABLE orders_migrated RENAME TO orders;`
   - Recreate `idx_orders_tracking_code`, `idx_orders_status`, `idx_orders_created_at`.
   - `COMMIT;` (rollback on any failure).

---

## 3. Updated Order State Machine (`OrderStatus`)

Strictly enforced at validation, domain (`order-state.ts`), and SQLite `CHECK` layers (Constitution `v2.1.0` Principle III):

```text
               ┌──(customer or staff cancel)──> canceled  [TERMINAL]
               │
ordered ───────┴──(payment confirmed)──> paid ──(staff)──> created ──(staff)──> shipped  [TERMINAL]
```

### Transition Matrix

| From \ To | `ordered` | `paid` | `created` | `shipped` | `canceled` |
| --- | :---: | :---: | :---: | :---: | :---: |
| **`ordered`** | *(idempotent N/A)* | ✅ Allowed (`payment-service`) | ❌ `400` | ❌ `400` | ✅ Allowed (Customer or Staff) |
| **`paid`** | ❌ `400` | ✅ Idempotent on duplicate `mark-paid` | ✅ Allowed (Staff) | ❌ `400` | ❌ `400` *(paid orders cannot cancel)* |
| **`created`** | ❌ `400` | ❌ `400` | ❌ `400` | ✅ Allowed (Staff) | ❌ `400` |
| **`shipped`** | ❌ `400` | ❌ `400` | ❌ `400` | ❌ `400` | ❌ `400` |
| **`canceled`** | ❌ `400` | ❌ `400` | ❌ `400` | ❌ `400` | ❌ `400` *(terminal; duplicate cancel rejected with `400`)* |

- **Next-Step Helper (`getNextOrderStatus`)**: Continues returning the linear fulfillment next step (`ordered → paid`, `paid → created`, `created → shipped`, `shipped → null`, `canceled → null`).
- **Transition Validator (`canTransitionOrderStatus`)**: Uses an explicit `ALLOWED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]>` map:
  - `ordered`: `['paid', 'canceled']`
  - `paid`: `['created']`
  - `created`: `['shipped']`
  - `shipped`: `[]`
  - `canceled`: `[]`
- **Staff Transition Guard (`canStaffTransitionOrderStatus`)**: Enforces that workshop staff (`PATCH /api/staff/orders/:id/status`) can perform **only**:
  - `ordered` → `canceled`
  - `paid` → `created`
  - `created` → `shipped`
  Staff requests attempting `ordered → paid` MUST be rejected with HTTP `400` (`INVALID_STATE_TRANSITION`), because `ordered → paid` is reserved exclusively for verified payment confirmation via `payment-service` (`/mark-paid`).

---

## 4. Validation & DTO Contracts

### `order-service` (`services/order-service/src/validation/order.schema.ts`)
- **`updateOrderStatusSchema`**: `status: z.enum(['ordered', 'paid', 'created', 'shipped', 'canceled'])` (paired with `canStaffTransitionOrderStatus` in `OrderService.updateOrderStatus` to restrict staff transitions strictly to `ordered → canceled`, `paid → created`, `created → shipped`, rejecting `ordered → paid` and other illegal transitions with `400 INVALID_STATE_TRANSITION`).
- **`trackingCodeSchema`**: Reused on `GET /api/orders/track/:trackingCode`, `POST /api/orders/track/:trackingCode/cancel`, and `GET /api/orders/internal/by-code/:trackingCode` (trims whitespace, normalizes uppercase, validates `BUM-YYYY-XXXXXX` format).

### `payment-service` (`services/payment-service/src/validation/payment.schema.ts`)
- **`createPaymentSessionSchema`**:
  - `orderId`: optional positive integer (`z.number().int().positive().optional()`)
  - `trackingCode`: optional normalized tracking code string (`z.string().trim().min(5).max(40).optional()`)
  - `amountRsd`: optional ignored field (kept optional for backwards compatibility; server-authoritative `order.totalPriceRsd` always used)
  - `.refine((v) => v.orderId !== undefined || (v.trackingCode !== undefined && v.trackingCode.length >= 5), { message: 'Potreban je orderId ili kod za praćenje.' })`
- **Authoritative Lookup Routing in `PaymentService.createSession`**:
  - If `input.orderId !== undefined`, call `orderClient.getOrderForPayment(input.orderId)` (`GET /api/orders/internal/:id`).
  - Otherwise, call `orderClient.getOrderForPaymentByCode(input.trackingCode!)` (`GET /api/orders/internal/by-code/:trackingCode`).
  - Enforce `order.status === 'ordered'` in both cases (rejects `paid`, `created`, `shipped`, and `canceled` with `400 INVALID_ORDER_STATE`).

### Frontend DTOs (`frontend/src/api/client.ts`)
- `OrderStatus = 'ordered' | 'paid' | 'created' | 'shipped' | 'canceled'`
- `apiClient.createPaymentSession(params: { orderId?: number; trackingCode?: string })`
- `apiClient.cancelTrackedOrder(trackingCode: string)` → `POST /api/orders/track/:trackingCode/cancel`
