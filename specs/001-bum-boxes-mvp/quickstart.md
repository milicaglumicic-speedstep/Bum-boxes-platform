# Quickstart & Validation Guide: BUM Boxes Platform MVP

**Feature**: `001-bum-boxes-mvp` | **Date**: 2026-12-04 | **Constitution**: `v2.0.0`

This guide describes how to set up, run all 4 microservices + frontend locally, and execute the
4-layer shift-left test suite. See [data-model.md](./data-model.md) for database-per-service schemas
and [contracts/openapi.yaml](./contracts/openapi.yaml) for endpoint contracts.

---

## 1. Prerequisites

- **Node.js 20+ LTS** and **npm 10+** on `PATH`
- **Git** on feature branch `001-bum-boxes-mvp`:
  ```bash
  git checkout -b 001-bum-boxes-mvp
  ```
- *(Optional for live Stripe Test Mode)* Stripe test secret key (`sk_test_...`) and webhook secret
  (`whsec_...`). Without Stripe keys, `PAYMENT_PROVIDER=mock` runs deterministic sandbox card flows.

---

## 2. Environment Configuration

Copy `.env.example` to `.env` (or per-service `.env` overrides):

```env
CATALOG_SERVICE_PORT=3001
ORDER_SERVICE_PORT=3002
PAYMENT_SERVICE_PORT=3003
AUTH_SERVICE_PORT=3004

CATALOG_SERVICE_URL=http://localhost:3001
ORDER_SERVICE_URL=http://localhost:3002
PAYMENT_SERVICE_URL=http://localhost:3003
AUTH_SERVICE_URL=http://localhost:3004
FRONTEND_URL=http://localhost:5173

INTERNAL_SERVICE_KEY=dev-internal-service-key

# Payment provider: "mock" (offline sandbox) or "stripe" (Stripe Test Mode)
PAYMENT_PROVIDER=mock
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=

# Seeded initial workshop staff account (auth-service)
STAFF_SEED_EMAIL=radionica@bumkutije.rs
STAFF_SEED_PASSWORD=ChangeMe123!
```

---

## 3. Install & Run All Services Locally

```bash
# Install dependencies across root, /services/*, /frontend, and /tests
npm install

# Start all 4 microservices (ports 3001-3004) + Vite frontend (port 5173)
npm run dev
```

Verify each microservice health endpoint independently:
- `GET http://localhost:3001/api/health` (`catalog-service`) → `200 OK`
- `GET http://localhost:3002/api/health` (`order-service`) → `200 OK`
- `GET http://localhost:3003/api/health` (`payment-service`) → `200 OK`
- `GET http://localhost:3004/api/health` (`auth-service`) → `200 OK`

---

## 4. Shift-Left Automated Test Gates (Definition of Done)

Per Constitution v2.0.0 Principle IV, all 4 test layers must pass before completion:

```bash
npm run test:unit         # Layer 1: Pure logic, validators & state machine rules (/tests/unit)
npm run test:contract     # Layer 2: Per-service endpoint contract tests (/tests/contract)
npm run test:integration  # Layer 3: Multi-service HTTP + SQLite persistence flows (/tests/integration)
npm run test:ui           # Layer 4: Playwright E2E customer & staff UI journeys (/tests/ui)

npm test                  # Runs all 4 layers sequentially
```

---

## 5. End-to-End Validation Scenarios

1. **Browse & Configure BUM Kutija (US1 — `frontend` → `catalog-service`)**
   - Open `http://localhost:5173`, explore the brand showcase, open `/konfigurator`, test Standard,
     Large, and Custom (`6–30 cm`) dimensions, colors, mechanisms, fillings, and quantity.
   - Verify live RSD quotes update via `POST /api/pricing/quote` (`200`) and invalid inputs fail
     with clear `400` validation errors.
2. **Checkout & Online Payment (US2 — `frontend` → `order-service` → `catalog-service` + `payment-service` → `order-service`)**
   - Submit valid delivery details → `order-service` queries `catalog-service` for authoritative
     pricing and creates the order in `ordered` status (`201`).
   - `payment-service` creates a checkout session (`201`). On confirmed payment (`paid`),
     `payment-service` calls `order-service` over HTTP to transition `ordered` → `paid`.
   - On failed/canceled payment, order remains in `ordered` status and customer can retry.
3. **Customer Order Tracking (US3 — `frontend` → `order-service`)**
   - Open `/prati`, enter tracking code → verify 4-stage progress (`ordered` → `paid` → `created` →
     `shipped`) with zero customer PII exposed (`200`), and unknown codes return `404`.
4. **Staff Login & Sequential Status Updates (US4 — `frontend` → `auth-service` + `order-service` → `auth-service`)**
   - Unauthenticated access to `/radionica/porudzbine` or `GET /api/staff/orders` returns `401`.
   - Sign in via `auth-service` (`200` + `HttpOnly` cookie), view orders via `order-service`
     (verifying cookie against `auth-service` over HTTP), advance `paid` → `created` → `shipped`.
   - Verify out-of-sequence transitions (e.g., `ordered` → `shipped`, `paid` → `shipped`, `shipped`
     → `created`) return `400` and leave status unchanged.
