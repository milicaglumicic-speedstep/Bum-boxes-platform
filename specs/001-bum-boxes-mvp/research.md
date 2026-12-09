# Phase 0 Research: BUM Boxes Platform MVP

**Feature**: `001-bum-boxes-mvp` | **Date**: 2026-12-04 | **Constitution**: `v2.0.0`

This document records the technical decisions, rationales, and alternatives evaluated to satisfy
the [feature specification](./spec.md) and
[Constitution v2.0.0](../../.specify/memory/constitution.md).

---

## 1. Microservices Decomposition (Single Repository)

- **Decision**: Decompose backend capabilities into **4 independently runnable Node.js + Express +
  TypeScript microservices** under `/services/<service-name>`, each with its own isolated SQLite
  database (`better-sqlite3`), communicating exclusively over HTTP/REST:
  1. **`catalog-service`** (port `3001`, `catalog.sqlite`): Owns BUM Kutija catalog options, sweets,
     color presets, pricing rules, and authoritative `POST /api/pricing/quote`.
  2. **`order-service`** (port `3002`, `orders.sqlite`): Owns customer orders, tracking code lookup,
     staff order views, and strict sequential state transitions (`ordered` → `paid` → `created` →
     `shipped`). Calls `catalog-service` over HTTP for authoritative pricing and `auth-service` over
     HTTP to verify staff sessions.
  3. **`payment-service`** (port `3003`, `payments.sqlite`): Owns payment transactions, Stripe
     Checkout (test mode) + deterministic mock sandbox adapter, and webhooks. Calls `order-service`
     over HTTP to advance an order `ordered` → `paid` upon confirmed payment.
  4. **`auth-service`** (port `3004`, `auth.sqlite`): Owns workshop staff accounts (`scrypt`
     hashing), `HttpOnly` server-side sessions, sign-in/sign-out/me, and session verification
     (`POST /api/staff/auth/verify`) for sibling microservices.
- **Rationale**:
  - Directly satisfies Constitution v2.0.0 Principle I (database-per-service, no shared DB, no
    cross-service internal code imports, HTTP/REST only).
  - Cleanly maps to the 4 distinct bounded contexts in the MVP and enables real service-to-service
    HTTP integration tests.
  - Vite dev server proxy (`/frontend/vite.config.ts`) routes `/api/catalog` & `/api/pricing` →
    `3001`, `/api/orders` & `/api/staff/orders` → `3002`, `/api/payments` → `3003`, and
    `/api/staff/auth` → `3004`, keeping browser origins unified for `HttpOnly` cookies.
- **Alternatives Considered**:
  - *Single monolithic `/backend`*: Rejected — violates Constitution v2.0.0 Principle I.
  - *Separate API Gateway microservice*: Unnecessary extra hop for local MVP; Vite proxy in dev and
    reverse proxy in production handle path routing cleanly without duplicating service logic.

---

## 2. Frontend Framework & Styling Stack (`/frontend`)

- **Decision**: React 19 + TypeScript + Vite 6 + React Router 7, styled with modular CSS custom
  properties reproducing the BUM Kutije dark-luxury palette (`#0a0711` / `#150f24`, `#dfba68` /
  `#f5e6b3`, `Cinzel` / `Playfair Display` / `Plus Jakarta Sans`).
- **Rationale**:
  - Satisfies Constitution v2.0.0 (`/frontend` JS/TS + Vite) and preserves the brand identity from
    the previous `Bum_kutije` storefront.
  - Cleanly separates frontend views from microservices via a typed HTTP API client.

---

## 3. Sequential Order State Machine (`ordered` → `paid` → `created` → `shipped`)

- **Decision**: Enforce the exact sequential state machine in a dedicated pure domain module inside
  `order-service` (`allowedNextState = { ordered: 'paid', paid: 'created', created: 'shipped', shipped: null }`)
  AND at the SQLite schema level (`CHECK (status IN ('ordered', 'paid', 'created', 'shipped'))`).
- **Rationale**:
  - Directly enforces Constitution v2.0.0 Principle III.
  - Isolating transition rules in a pure function makes them trivially unit-testable in
    `/tests/unit/` and guarantees that skipped or backward transitions always return HTTP `400`.
  - `ordered` → `paid` is triggered by `payment-service` (with a shared internal service header
    `X-Internal-Service-Key` for inter-service calls); `paid` → `created` and `created` → `shipped`
    are triggered by authenticated workshop staff.

---

## 4. Online Card Payment Integration (`payment-service`)

- **Decision**: **Stripe Checkout** (test mode, `sk_test_...`) behind a `PaymentProvider` adapter
  interface inside `payment-service`, paired with a deterministic **Mock Sandbox Adapter**
  (`PAYMENT_PROVIDER=mock`) for offline development and automated test suites.
- **Rationale**:
  - Card numbers never touch `/frontend` or any microservice (PCI-safe).
  - Supports RSD (`amount * 100` in para) in Stripe test mode.
  - Keeps unit, contract, integration, and Playwright UI tests 100% deterministic without external
    network flakiness or committed API keys.

---

## 5. Staff Authentication & Session Verification (`auth-service`)

- **Decision**: `staff_users` and `staff_sessions` stored in `auth-service`'s isolated
  `auth.sqlite`, using Node.js built-in `crypto.scrypt` password hashing and `HttpOnly`,
  `SameSite=Lax` session cookies. `order-service` verifies incoming staff cookies by calling
  `POST http://<auth-service>/api/staff/auth/verify` over HTTP.
- **Rationale**:
  - Preserves strict database-per-service isolation (`order-service` never reads `auth.sqlite`).
  - Server-side sessions guarantee immediate invalidation upon logout.
  - Zero native C++ build issues on Windows (unlike `bcrypt`).

---

## 6. Shift-Left 4-Layer Automated Testing Pyramid (`/tests`)

- **Decision**: Dedicated `/tests` workspace structured into the 4 layers mandated by Constitution
  v2.0.0 Principle IV:
  1. **Unit Tests (`/tests/unit`)** — Vitest: pricing calculation formulas, Zod validators, and
     sequential state-transition rules (`ordered` → `paid` → `created` → `shipped`).
  2. **Contract API Tests (`/tests/contract`)** — Vitest + Supertest against each microservice's
     Express app verifying schemas, status codes (`200`, `201`, `400`, `401`, `404`), and uniform
     JSON error envelopes.
  3. **Integration Tests (`/tests/integration`)** — Vitest spinning up real microservice HTTP
     servers backed by isolated temp SQLite files to verify real persistence and inter-service HTTP
     workflows (`order-service` ↔ `catalog-service`, `payment-service` ↔ `order-service`,
     `order-service` ↔ `auth-service`).
  4. **UI Tests (`/tests/ui`)** — Playwright E2E tests running against all 4 live microservices +
     Vite frontend covering browsing/configuring boxes, checkout/payment, order tracking, and staff
     status updates.
- **Rationale**:
  - Enforces shift-left quality at every layer before merge while keeping `/tests` completely
    isolated from production runtime bundles.
