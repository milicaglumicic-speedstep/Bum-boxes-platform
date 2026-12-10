# Phase 0 Technical Research: Order Payment Resume, Unpaid Cancellation & Login Password Toggle

**Feature**: `002-order-payment-resume-and-cancel` | **Date**: 2026-12-10 | **Constitution**: `v2.1.0`

---

## 1. Payment Resume Without Exposing Internal Order ID (Fixes `DEF-006`)

- **Decision**: Support `trackingCode` alongside `orderId` in `payment-service` (`POST /api/payments/sessions`), backed by a new internal-key-protected `GET /api/orders/internal/by-code/:trackingCode` endpoint on `order-service`. On `/potvrda` (`ConfirmationPage.tsx`), *"Pokušaj ponovo"* triggers `createPaymentSession({ trackingCode })` for the failed/canceled order instead of navigating back to `/placanje` (which previously ran `POST /api/orders` and created a duplicate order). On `/prati` (`TrackingPage.tsx`), orders in `ordered` status expose a **"Plati porudžbinu"** button calling the same `createPaymentSession({ trackingCode })` flow.
- **Rationale**:
  - Preserves public anti-enumeration security: `TrackedOrder` returned by public `/api/orders/track/:trackingCode` continues to omit internal sequential `id` and customer PII.
  - Keeps payment amounts 100% server-authoritative (`payment-service` fetches `totalPriceRsd`, `id`, `trackingCode`, and `status === 'ordered'` from `order-service` over `X-Internal-Service-Key`).
  - Stays 100% backwards-compatible with existing `{ orderId }` callers (`CheckoutPage.tsx`, contract/integration tests).
- **Alternatives considered**:
  - Exposing numeric `id` on public `TrackedOrder`: rejected because exposing auto-incrementing order IDs invites sequential probing alongside `POST /api/payments/sessions`.
  - Storing `orderId` only in React navigation state / `sessionStorage`: rejected because refreshing `/potvrda` or returning days later via `/prati?code=...` would lose the ID and fail to resume payment.

---

## 2. Customer & Staff Unpaid Order Cancellation Architecture

- **Decision**:
  - **Domain State Machine (`services/order-service/src/domain/order-state.ts`)**: Extend `ORDER_STATUSES` to `['ordered', 'paid', 'created', 'shipped', 'canceled']` (matching Constitution `v2.1.0` Principle III) and allow `ordered` → `['paid', 'canceled']`. `canceled` is strictly terminal (`[]` outgoing transitions), and `paid`, `created`, and `shipped` MUST reject transitions to `canceled` with HTTP `400` (`INVALID_STATE_TRANSITION`).
  - **Customer Endpoint**: Add public `POST /api/orders/track/:trackingCode/cancel` on `order-service`, normalizing `trackingCode` via `trackingCodeSchema`, enforcing `ordered → canceled`, and returning the PII-stripped `TrackedOrderDto` (`200`).
  - **Workshop Staff Endpoint**: Reuse existing `PATCH /api/staff/orders/:id/status` with `{ "status": "canceled" }`, protected by `requireStaffAuth` (`401`) and reusing `orderService.updateOrderStatus`.
- **Rationale**: Single domain state machine governs both customer and staff cancellation, preventing split logic or inconsistent `400` error envelopes across routes.
- **Alternatives considered**:
  - Adding a separate `POST /api/staff/orders/:id/cancel` endpoint: rejected as redundant when `PATCH /api/staff/orders/:id/status` already validates state transitions via `order-state.ts` and `updateOrderStatusSchema`.

---

## 3. Zero-Data-Loss SQLite `CHECK` Constraint Migration

- **Decision**: Update `services/order-service/src/db/schema.ts` (`initSchema(db)`) so fresh databases create `orders` with `CHECK (status IN ('ordered', 'paid', 'created', 'shipped', 'canceled'))`, AND inspect `SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'orders'` on startup: if an existing `orders` table lacks `'canceled'` in its DDL, execute an atomic `BEGIN IMMEDIATE ... COMMIT` migration (`CREATE TABLE orders_v2 ...` → `INSERT INTO orders_v2 SELECT ... FROM orders` → `DROP TABLE orders` → `ALTER TABLE orders_v2 RENAME TO orders` → recreate indexes).
- **Rationale**: SQLite does not support `ALTER TABLE ... DROP/ADD CONSTRAINT` for `CHECK` constraints. Inspecting `sqlite_master` makes migration idempotent and zero-data-loss for any existing `orders.sqlite` file from MVP `001`, and can be verified directly by a unit/integration migration test.
- **Alternatives considered**:
  - Dropping and recreating `orders` on schema mismatch: rejected because it destroys existing customer orders.
  - Leaving `CHECK` constraint out of SQLite: rejected because it violates Constitution `v2.1.0` Technology Stack & Architecture Constraints.

---

## 4. Accessible Inline Confirmation UI & Show/Hide Password Toggle

- **Decision**:
  - **Cancellation Confirmation (`/prati` and `/radionica/porudzbine`)**: Render an inline confirmation state (`Potvrdi otkazivanje` / `Odustani`) instead of `window.confirm()`, ensuring clean mobile `375×812` layout, full keyboard/screen-reader accessibility (WCAG 2.1 A/AA), and deterministic Playwright testing without native dialog coupling.
  - **Password Visibility Toggle (`/radionica/prijava`)**: Add a `type="button"` toggle adjacent to `#staff-password` defaulting to masked `type="password"`, switching to `type="text"` when active, with dynamic `aria-label` and button text (`Prikaži šifru` ↔ `Sakrij šifru`) and `aria-pressed={showPassword}`.
- **Rationale**: Prevents accidental 1-click unpaid order cancellations while keeping UI automation and mobile accessibility rock-solid.
- **Alternatives considered**:
  - Native `window.confirm()`: rejected due to inconsistent mobile styling, poor screen-reader integration, and brittle browser dialog handling.

---

## 5. Canonical OpenAPI Drift Contract Source

- **Decision**: Maintain the complete 4-service OpenAPI 3.1 contract in `specs/002-order-payment-resume-and-cancel/contracts/openapi.yaml` and update `tests/contract/helpers/openapi-validator.ts` to point to this canonical contract so CI continues verifying 1:1 endpoint inventory and live response schemas across all 4 microservices.
- **Rationale**: Keeps `openapi-drift.contract.test.ts` validating the newest feature endpoints (`GET /api/orders/internal/by-code/{trackingCode}`, `POST /api/orders/track/{trackingCode}/cancel`, and `canceled` enum) without duplicating drift suites.
- **Alternatives considered**:
  - Updating `specs/001-bum-boxes-mvp/contracts/openapi.yaml` directly: rejected to preserve historical `001` MVP design artifacts untouched per Spec Kit convention.
