# Implementation Plan: BUM Boxes Platform MVP

**Branch**: `001-bum-boxes-mvp` | **Date**: 2026-12-04 | **Spec**: [spec.md](./spec.md) | **Constitution**: `v2.0.0`

**Input**: Feature specification from `/specs/001-bum-boxes-mvp/spec.md`

## Summary

Build the full-stack MVP for **bum-boxes-platform** using a **modern single-repository
microservices architecture** (Constitution v2.0.0):
- **4 independently runnable Node.js + Express + TypeScript microservices** under `/services/*`,
  each with its own isolated SQLite database (database-per-service, HTTP/REST communication only):
  - `catalog-service` (`3001`, `catalog.sqlite`): BUM Kutija catalog options, sweets, and
    authoritative RSD pricing quotes.
  - `order-service` (`3002`, `orders.sqlite`): Order creation (`ordered`), strict sequential
    lifecycle enforcement (`ordered` → `paid` → `created` → `shipped`), customer tracking, and
    staff order management.
  - `payment-service` (`3003`, `payments.sqlite`): Stripe Checkout (test mode) + deterministic mock
    sandbox adapter, notifying `order-service` over HTTP on payment confirmation.
  - `auth-service` (`3004`, `auth.sqlite`): Workshop staff accounts (`scrypt` + `HttpOnly`
    server-side sessions) and HTTP session verification for sibling services.
- **Serbian-language Vite + React + TypeScript storefront** (`/frontend`) preserving the dark-luxury
  champagne-gold BUM Kutije identity, routing API requests via Vite proxy across the 4 services.
- **Shift-left 4-layer automated test pyramid** (`/tests/{unit,contract,integration,ui}`) covering
  unit logic, per-service contract API tests, real multi-service HTTP + SQLite integration tests,
  and Playwright UI E2E journeys.

## Technical Context

**Language/Version**: TypeScript 5.x on Node.js 20+ LTS (microservices & tests) and modern ES2022 browsers (frontend via Vite 6)

**Primary Dependencies**:
- `/frontend`: React 19, React Router 7, Vite 6
- `/services/*`: Express 5, `better-sqlite3`, Zod, `cookie-parser`, `cors` (plus `stripe` in `payment-service`)
- `/tests`: Vitest, Supertest, Playwright

**Storage**: Isolated SQLite database per microservice (`catalog.sqlite`, `orders.sqlite`, `payments.sqlite`, `auth.sqlite`) with `CHECK` constraints and zero shared database access

**Testing**: Shift-left 4-layer pyramid under `/tests`:
- `/tests/unit` (Vitest)
- `/tests/contract` (Vitest + Supertest)
- `/tests/integration` (Vitest + real multi-service HTTP & SQLite)
- `/tests/ui` (Playwright E2E)

**Target Platform**: Web application (desktop & mobile responsive browser UI + 4 Node.js HTTP microservices)

**Project Type**: Modern microservices platform in a single Git repository (`/services/*`, `/frontend`, `/tests`)

**Performance Goals**: Live configurator quote responses under 200 ms locally; order tracking lookup under 2 seconds; unit + contract suites under 15 seconds

**Constraints**:
- Strict database-per-service and zero cross-service internal code imports (HTTP/REST only)
- Sequential order state machine strictly constrained to `ordered` → `paid` → `created` → `shipped`
- No raw card data handled or stored by any service (Stripe Checkout test mode or mock sandbox adapter)
- Explicit HTTP status codes (`200`, `201`, `400`, `401`, `404`) and uniform JSON error envelope across every service

**Scale/Scope**: Single-product MVP (BUM Kutija), 4 microservices, 15 documented REST endpoints, 7 frontend views, 4 automated test layers

## Constitution Check

*GATE: Evaluated against Constitution v2.0.0 before Phase 0 research and re-checked after Phase 1 design.*

| Principle | Gate Requirement (v2.0.0) | Pre-Research | Post-Design | Evidence in Design |
| --- | --- | --- | --- | --- |
| **I. Modern Microservices Architecture** | Independently runnable services under `/services/<name>` with isolated SQLite DBs; HTTP/REST only; separated `/frontend` and `/tests` | PASS | PASS | 4 services (`catalog-service`, `order-service`, `payment-service`, `auth-service`), each with its own `package.json`, port, and SQLite DB; zero shared DB or internal imports. |
| **II. API Validation & Contract Consistency** | Validate all payloads; explicit status codes (`200`, `201`, `400`, `404`, plus `401` for auth); uniform JSON error envelope across all services | PASS | PASS | Zod validation + centralized error middleware emitting `{ error: { code, message, details } }` in every service; documented in `contracts/openapi.yaml`. |
| **III. Explicit Order State Integrity** | Sequential states `ordered` → `paid` → `created` → `shipped` enforced at validation, domain logic, and SQLite `CHECK` layers | PASS | PASS | Pure `order-state.ts` transition validator + SQLite `CHECK (status IN ('ordered', 'paid', 'created', 'shipped'))` in `order-service`. |
| **IV. Shift-Left Automated Testing Gate** | Mandatory 4-layer pyramid: Unit, Contract API, Integration (SQLite + inter-service HTTP), and UI E2E tests | PASS | PASS | `/tests/unit`, `/tests/contract`, `/tests/integration`, and `/tests/ui` cover every service, inter-service workflow, and customer/staff UI journey. |
| **V. Modular Code & Spec-Driven Workflow** | Modular single-responsibility code; feature branch `001-bum-boxes-mvp` with focused commits | PASS | PASS | Clean layered modules per service (`config`, `db`, `validation`, `repositories`, `services`, `routes`, `middleware`); feature branch `001-bum-boxes-mvp`. |

**Gate Result**: ALL PASS — Zero constitution violations.

## Project Structure

### Documentation (this feature)

```text
specs/001-bum-boxes-mvp/
├── plan.md              # This file (/speckit-plan output)
├── research.md          # Phase 0 technical decisions
├── data-model.md        # Phase 1 database-per-service schemas & sequential state machine
├── quickstart.md        # Phase 1 multi-service setup & 4-layer validation guide
├── contracts/
│   └── openapi.yaml     # Phase 1 microservice REST contracts
├── checklists/
│   └── requirements.md  # Specification quality checklist
└── tasks.md             # Phase 2 output (/speckit-tasks)
```

### Source Code (repository root)

```text
package.json                                   # Root scripts: dev (all 4 services + frontend), build, test:unit, test:contract, test:integration, test:ui, test
.env.example                                   # Ports, service URLs, INTERNAL_SERVICE_KEY, PAYMENT_PROVIDER, STRIPE_*, STAFF_SEED_*

services/
├── catalog-service/                           # Port 3001 | catalog.sqlite
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── server.ts
│       ├── app.ts
│       ├── config/env.ts
│       ├── db/{connection.ts,schema.ts,seed.ts}
│       ├── validation/box-config.schema.ts
│       ├── middleware/{validate.ts,error-handler.ts}
│       ├── repositories/catalog.repository.ts
│       ├── services/pricing.service.ts
│       └── routes/{health.routes.ts,catalog.routes.ts,pricing.routes.ts}
│
├── order-service/                             # Port 3002 | orders.sqlite
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── server.ts
│       ├── app.ts
│       ├── config/env.ts
│       ├── db/{connection.ts,schema.ts}
│       ├── domain/order-state.ts              # Pure sequential state machine: ordered -> paid -> created -> shipped
│       ├── validation/{box-config.schema.ts,order.schema.ts}
│       ├── clients/{catalog.client.ts,auth.client.ts}  # HTTP-only sibling service clients
│       ├── middleware/{validate.ts,auth.ts,internal-auth.ts,error-handler.ts}
│       ├── repositories/order.repository.ts
│       ├── services/order.service.ts
│       └── routes/{health.routes.ts,order.routes.ts,staff-order.routes.ts}
│
├── payment-service/                           # Port 3003 | payments.sqlite
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── server.ts
│       ├── app.ts
│       ├── config/env.ts
│       ├── db/{connection.ts,schema.ts}
│       ├── validation/payment.schema.ts
│       ├── clients/order.client.ts            # HTTP-only client calling order-service /mark-paid
│       ├── middleware/{validate.ts,error-handler.ts}
│       ├── repositories/payment.repository.ts
│       ├── services/
│       │   ├── payment.service.ts
│       │   └── providers/{payment.provider.ts,stripe.provider.ts,mock.provider.ts}
│       └── routes/{health.routes.ts,payment.routes.ts}
│
└── auth-service/                              # Port 3004 | auth.sqlite
    ├── package.json
    ├── tsconfig.json
    └── src/
        ├── server.ts
        ├── app.ts
        ├── config/env.ts
        ├── db/{connection.ts,schema.ts,seed.ts}
        ├── validation/auth.schema.ts
        ├── middleware/{validate.ts,internal-auth.ts,error-handler.ts}
        ├── repositories/staff.repository.ts
        ├── services/{password.service.ts,auth.service.ts}
        └── routes/{health.routes.ts,auth.routes.ts}

frontend/                                      # Port 5173 | Vite + React + TypeScript
├── package.json
├── tsconfig.json
├── vite.config.ts                             # Dev proxy routing /api/* to services 3001-3004
├── index.html
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── styles/{tokens.css,global.css}
    ├── api/client.ts
    ├── context/ConfiguratorContext.tsx
    ├── components/{Navbar.tsx,PriceSummaryCard.tsx,StatusStepper.tsx,ErrorBanner.tsx}
    └── pages/
        ├── HomePage.tsx
        ├── ConfiguratorPage.tsx
        ├── CheckoutPage.tsx
        ├── SandboxPayPage.tsx
        ├── ConfirmationPage.tsx
        ├── TrackingPage.tsx
        ├── StaffLoginPage.tsx
        └── StaffOrdersPage.tsx

tests/                                         # Isolated 4-layer shift-left test suite
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── playwright.config.ts
├── unit/
│   ├── pricing.unit.test.ts                   # catalog-service pricing math & rounding
│   ├── box-config-validation.unit.test.ts     # BoxConfiguration boundary & conditional rules
│   ├── order-state.unit.test.ts               # ordered -> paid -> created -> shipped transition rules
│   └── password.unit.test.ts                  # auth-service scrypt hashing & verification
├── contract/
│   ├── catalog-service.contract.test.ts       # /api/catalog, /api/pricing/quote (200/400)
│   ├── order-service.contract.test.ts         # /api/orders, /track, /mark-paid, /staff/orders (200/201/400/401/404)
│   ├── payment-service.contract.test.ts       # /api/payments/sessions, /confirm, /webhook (200/201/400/404)
│   └── auth-service.contract.test.ts          # /api/staff/auth/login, /logout, /me, /verify (200/400/401)
├── integration/
│   ├── helpers/service-cluster.ts             # Boots all 4 real HTTP microservices with isolated temp SQLite DBs
│   ├── checkout-to-paid.integration.test.ts   # order-service -> catalog-service & payment-service -> order-service
│   └── staff-lifecycle.integration.test.ts    # auth-service <-> order-service full ordered->paid->created->shipped
└── ui/
    ├── configurator.spec.ts                   # Browse & configure BUM Kutija + live RSD pricing + validation
    ├── checkout-payment.spec.ts               # Checkout + sandbox payment (paid/failed/canceled) + tracking code
    ├── order-tracking.spec.ts                 # 4-stage tracking (ordered/paid/created/shipped) + not-found
    └── staff-workflow.spec.ts                 # Staff login -> paid -> created -> shipped -> customer tracking reflects
```

**Structure Decision**: Single-repository microservices architecture under `/services/*`,
`/frontend`, and `/tests/{unit,contract,integration,ui}` strictly fulfilling Constitution v2.0.0.

## Complexity Tracking

No constitution violations — section intentionally empty.
