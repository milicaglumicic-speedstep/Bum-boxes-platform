# Implementation Plan: Order Payment Resume, Unpaid Cancellation & Login Password Toggle

**Branch**: `002-order-payment-resume-and-cancel` | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md) | **Constitution**: `v2.1.0`

**Input**: Feature specification from `/specs/002-order-payment-resume-and-cancel/spec.md`

## Summary

Resolve exploratory defect `DEF-006` and deliver three tightly scoped improvements while preserving strict Constitution `v2.1.0` microservice boundaries:
1. **Payment Resume for `ordered` Orders (US1 / `DEF-006`):** Add internal-key-protected `GET /api/orders/internal/by-code/:trackingCode` on `order-service`, extend `payment-service` (`POST /api/payments/sessions`) to accept `trackingCode` alongside `orderId` while fetching authoritative `totalPriceRsd` and `status === 'ordered'`, add **"Plati porudžbinu"** on `/prati` (`TrackingPage.tsx`), and update *"Pokušaj ponovo"* on `/potvrda` (`ConfirmationPage.tsx`) to resume payment for the existing order instead of creating duplicates.
2. **Unpaid (`ordered`) Order Cancellation (US2):** Extend `order-state.ts` and `orders.sqlite` `CHECK` constraint (via atomic zero-data-loss SQLite migration) to support terminal `canceled` strictly via `ordered → canceled`; expose public `POST /api/orders/track/:trackingCode/cancel` (PII-free) and reuse `PATCH /api/staff/orders/:id/status` with `{ status: 'canceled' }`; add inline accessible confirmation controls on `/prati` and `/radionica/porudzbine` (plus `canceled` status filter and `StatusStepper` canceled badge).
3. **Workshop Login Password Toggle (US3):** Add an accessible `Prikaži šifru` / `Sakrij šifru` button with `aria-pressed` and `aria-label` on `/radionica/prijava` (`StaffLoginPage.tsx`).

## Technical Context

**Language/Version**: TypeScript 5.x on Node.js 24 LTS (microservices & tests; required for built-in `node:sqlite`) and ES2022 browsers (Vite 6 frontend)

**Primary Dependencies**:
- `/frontend`: React 19, React Router 7, Vite 6
- `/services/*`: Express 5, `node:sqlite` (`DatabaseSync`), Zod, `cookie-parser`, `cors` (plus `stripe` in `payment-service`)
- `/tests`: Vitest (`@vitest/coverage-v8`), Supertest, Playwright, `@axe-core/playwright`, `yaml`

**Storage**: Isolated per-service SQLite databases; `services/order-service/data/orders.sqlite` updated with 5-state `CHECK (status IN ('ordered', 'paid', 'created', 'shipped', 'canceled'))` and atomic startup forward-migration from MVP `v1` schemas.

**Testing**: Shift-left 4-layer pyramid under `/tests`:
- `/tests/unit` (Vitest + v8 thresholds `>= 85%` lines/stmts/funcs, `>= 80%` branches)
- `/tests/contract` (Vitest + Supertest + `openapi-drift.contract.test.ts` + `security.contract.test.ts`)
- `/tests/integration` (Vitest + real 4-service HTTP cluster + temp SQLite + `resilience.integration.test.ts`)
- `/tests/ui` (Playwright E2E + `@axe-core/playwright` WCAG 2.1 A/AA + `375×812` mobile)

**Target Platform**: Web application (desktop & mobile responsive browser UI + 4 Node.js HTTP microservices)

**Project Type**: Modern single-repository microservices platform (`/services/*`, `/frontend`, `/tests`)

**Performance Goals**: Tracking/cancel/session-resume responses under 200 ms locally; UI E2E flows under 2 seconds per interaction; unit + contract coverage run under 45 seconds.

**Constraints**:
- Strict database-per-service and HTTP/REST-only inter-service communication (no numeric order ID leaked on public `/prati` responses)
- Terminal `canceled` reachable **strictly** from `ordered` (`paid`/`created`/`shipped` orders MUST reject cancellation with `400`)
- Uniform JSON error envelope `{ error: { code, message, details } }` and explicit status codes (`200`, `201`, `400`, `401`, `404`)
- Zero critical/serious WCAG 2.1 A/AA violations and zero mobile (`375×812`) horizontal overflow

**Scale/Scope**: 2 microservices modified (`order-service`, `payment-service`), 8 frontend files updated, 4 test layers expanded, 1 canonical OpenAPI contract updated (`specs/002-order-payment-resume-and-cancel/contracts/openapi.yaml`).

## Constitution Check

*GATE: Evaluated against Constitution `v2.1.0` before Phase 0 research and re-checked after Phase 1 design.*

| Principle | Gate Requirement (`v2.1.0`) | Pre-Research | Post-Design | Evidence in Design |
| --- | --- | --- | --- | --- |
| **I. Modern Microservices Architecture** | Isolated services under `/services/<name>` with DB-per-service SQLite; HTTP/REST only; separated `/frontend` and `/tests` | PASS | PASS | `payment-service` communicates with `order-service` exclusively via HTTP `GET /api/orders/internal/by-code/:trackingCode` using `X-Internal-Service-Key`. Zero shared DB or internal imports. |
| **II. API Validation & Contract Consistency** | Validate all payloads/params; explicit codes (`200`, `201`, `400`, `401`, `404`); uniform JSON error envelope | PASS | PASS | `trackingCodeSchema`, `createPaymentSessionSchema`, and `updateOrderStatusSchema` validate inputs before logic/DB writes; documented 1:1 in `contracts/openapi.yaml`. |
| **III. Explicit Order State Integrity** | `ordered → paid → created → shipped` plus terminal unpaid `ordered → canceled` enforced at domain + SQLite `CHECK` layers | PASS | PASS | `order-state.ts` explicit transition matrix + atomic SQLite `CHECK (status IN ('ordered', 'paid', 'created', 'shipped', 'canceled'))` migration in `schema.ts`. |
| **IV. Shift-Left Automated Testing Gate** | Mandatory Unit, Contract API, Integration, and UI tests passing with coverage thresholds | PASS | PASS | Tests planned across all 4 layers (`order-state.unit`, `payment-schema` unit, `order/payment/openapi-drift` contract, `checkout-to-paid`/`migration` integration, `checkout-payment`/`order-tracking`/`staff-workflow`/`a11y-mobile` UI). |
| **V. Modular Code & Spec-Driven Workflow** | Modular single-responsibility code on feature branch `002-order-payment-resume-and-cancel` | PASS | PASS | Scoped cleanly on `002-order-payment-resume-and-cancel` with small modular edits across domain, validation, clients, routes, and components. |

**Gate Result**: ALL PASS — Zero constitution violations.

## Project Structure

### Documentation (this feature)

```text
specs/002-order-payment-resume-and-cancel/
├── spec.md              # Feature specification (/speckit-specify)
├── plan.md              # This file (/speckit-plan)
├── research.md          # Phase 0 technical decisions
├── data-model.md        # Phase 1 SQLite migration & 5-state transition matrix
├── quickstart.md        # Phase 1 automated & exploratory validation guide
├── contracts/
│   └── openapi.yaml     # Phase 1 canonical 4-service OpenAPI 3.1 contract (v2.1.0)
├── checklists/
│   └── requirements.md  # Spec quality checklist
└── tasks.md             # Phase 2 output (/speckit-tasks — next step)
```

### Source Code (repository root)

```text
services/
├── order-service/src/
│   ├── db/schema.ts                               # 5-state CHECK constraint + atomic v1->v2 SQLite table migration
│   ├── domain/order-state.ts                      # Explicit ALLOWED_TRANSITIONS + canStaffTransitionOrderStatus (blocks staff ordered->paid)
│   ├── validation/order.schema.ts                 # Allow 'canceled' in updateOrderStatusSchema
│   ├── services/order.service.ts                  # cancelTrackedOrder(trackingCode) + getInternalOrderByCode(trackingCode)
│   └── routes/order.routes.ts                     # POST /api/orders/track/:trackingCode/cancel & GET /api/orders/internal/by-code/:trackingCode
│
└── payment-service/src/
    ├── validation/payment.schema.ts               # Require orderId or trackingCode; keep amountRsd optional/ignored
    ├── clients/order.client.ts                    # Add getOrderForPaymentByCode(trackingCode)
    └── services/payment.service.ts                # Resolve order by orderId or trackingCode; enforce status === 'ordered'

frontend/src/
├── api/client.ts                                  # OrderStatus += 'canceled', createPaymentSession({ orderId | trackingCode }), cancelTrackedOrder()
├── styles/global.css                              # Accessible inline confirmation & password-toggle row alignment
├── components/StatusStepper.tsx                   # Dedicated canceled status banner alongside 4-stage fulfillment stepper
└── pages/
    ├── CheckoutPage.tsx                           # Align createPaymentSession({ orderId }) caller signature
    ├── TrackingPage.tsx                           # "Plati porudžbinu" + inline "Otkaži porudžbinu" confirmation for ordered orders
    ├── ConfirmationPage.tsx                       # "Pokušaj ponovo" resumes payment for same trackingCode (fixes DEF-006)
    ├── StaffLoginPage.tsx                         # Accessible "Prikaži šifru" / "Sakrij šifru" password visibility toggle
    └── StaffOrdersPage.tsx                        # 'canceled' filter + inline "Otkaži porudžbinu" confirmation for ordered orders

tests/
├── unit/
│   ├── order-state.unit.test.ts                   # ordered -> canceled allowed; paid/created/shipped/canceled -> canceled rejected
│   └── payment-validation.unit.test.ts            # createPaymentSessionSchema orderId/trackingCode validation
├── contract/
│   ├── helpers/openapi-validator.ts               # Point canonical contract validator to specs/002-.../contracts/openapi.yaml
│   ├── order-service.contract.test.ts             # /track/:code/cancel, /internal/by-code/:code, staff PATCH canceled & 400/401/404
│   └── payment-service.contract.test.ts           # Resume session by trackingCode, reject canceled order (400)
├── integration/
│   ├── checkout-to-paid.integration.test.ts       # Fail -> resume by trackingCode -> paid (order count = 1); customer/staff cancel blocks future payment
│   └── order-schema-migration.integration.test.ts # Forward-migrates seeded v1 4-state orders.sqlite to v2 5-state schema with zero data loss
└── ui/
    ├── checkout-payment.spec.ts                   # Fail/cancel -> "Pokušaj ponovo" resumes same tracking code (zero duplicates)
    ├── order-tracking.spec.ts                     # Resume payment from /prati + cancel ordered order via inline confirm
    ├── staff-workflow.spec.ts                     # Staff password toggle + cancel ordered order + filter canceled
    └── a11y-mobile.spec.ts                        # WCAG 2.1 A/AA & 375x812 overflow coverage on new interactive controls

docs/
├── DEFECT_LOG.md                                  # Verify & close DEF-006 after full 4-layer pass
└── QA_STRATEGY.md                                 # Update pyramid baselines & risk register
```

**Structure Decision**: Scoped cleanly to `order-service`, `payment-service`, `frontend`, `tests`, and `docs` under the existing single-repository microservices layout (`catalog-service` and `auth-service` require zero code changes).

## Complexity Tracking

No constitution violations — section intentionally empty.
