---

description: "Actionable, dependency-ordered task list for Feature 002: Order Payment Resume, Unpaid Cancellation & Login Password Toggle"
---

# Tasks: Order Payment Resume, Unpaid Cancellation & Login Password Toggle

**Input**: Design documents from `/specs/002-order-payment-resume-and-cancel/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/openapi.yaml](./contracts/openapi.yaml), [quickstart.md](./quickstart.md)

**Tests**: MANDATORY per Constitution `v2.1.0` Principle IV (Shift-Left Automated Testing Gate — NON-NEGOTIABLE). Tests MUST be written FIRST within each user story phase across Unit, Contract API, Integration, and UI E2E layers.

**Organization**: Tasks are grouped by user story in priority order (`US1` → `US2` → `US3`) across `order-service`, `payment-service`, `/frontend`, and `/tests`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story label (`[US1]`, `[US2]`, `[US3]`) — used in user story phases only
- Every task includes exact repository-relative file paths

## Path Conventions

- Microservices: `services/order-service/src/`, `services/payment-service/src/`
- Frontend: `frontend/src/`
- Automated Tests: `tests/unit/`, `tests/contract/`, `tests/integration/`, `tests/ui/`
- Governance / QE Docs: `docs/`, `LEARNING_BOOK.md`

---

## Phase 1: Setup (Canonical Contract & Test Alignment)

**Purpose**: Align the automated OpenAPI drift validator with Feature `002`'s canonical contract (`v2.1.0`) and confirm baseline build health.

- [ ] T001 Verify clean baseline build (`npm run build`) and current 4-layer test health before modifying Feature `002` modules (`tests/contract/helpers/openapi-validator.ts` switches to `002` contract in `T027`)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Extend the canonical 5-state order lifecycle (`ordered`, `paid`, `created`, `shipped`, terminal `canceled`), apply the zero-data-loss SQLite forward migration, and update shared frontend API client contracts.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T002 [P] Extend `ORDER_STATUSES`, `ALLOWED_TRANSITIONS`, `canTransitionOrderStatus`, `canStaffTransitionOrderStatus` (blocking staff `ordered → paid`), and `canCancelOrder` in `services/order-service/src/domain/order-state.ts`, and wire `canStaffTransitionOrderStatus` in `services/order-service/src/services/order.service.ts` enforcing `data-model.md` constraints for `orders.status`
- [ ] T003 [P] Update `orders` table `CHECK` constraint to 5 states and implement atomic `v1 → v2` forward migration in `services/order-service/src/db/schema.ts` enforcing `data-model.md` constraints for `orders.id`, `orders.tracking_code`, and `orders.status`
- [ ] T004 [P] Update `updateOrderStatusSchema` to include `'canceled'` in `services/order-service/src/validation/order.schema.ts` enforcing `data-model.md` constraints for `orders.status` and `orders.tracking_code`
- [ ] T005 [P] Update `OrderStatus` union (`'canceled'`), `createPaymentSession` (`{ orderId?: number; trackingCode?: string }`), and `cancelTrackedOrder(trackingCode)` in `frontend/src/api/client.ts`
- [ ] T006 Write SQLite forward-migration integration test proving a seeded `v1` 4-state `orders.sqlite` migrates via `initSchema(db)` with zero data loss and supports `ordered → canceled` in `tests/integration/order-schema-migration.integration.test.ts` (depends on T003)

**Checkpoint**: 5-state domain logic, atomic SQLite migration, and shared frontend client types are ready.

---

## Phase 3: User Story 1 - Resume Payment for an Existing Unpaid (`ordered`) Order (Priority: P1) 🎯 Fixes `DEF-006`

**Goal**: Customers with an unpaid `ordered` order can resume online payment directly from `/prati` (**"Plati porudžbinu"**) or retry from `/potvrda` (**"Pokušaj ponovo"**) for that exact existing order without creating duplicate orders.

**Independent Test**: Run `payment-validation.unit.test.ts`, `order-service.contract.test.ts` (`/internal/by-code/:trackingCode`), `payment-service.contract.test.ts` (`trackingCode` sessions), `checkout-to-paid.integration.test.ts`, `checkout-payment.spec.ts`, and `order-tracking.spec.ts` verifying zero duplicate orders on retry.

### Tests for User Story 1 ⚠️

> **NOTE: Write these tests FIRST and ensure they FAIL before implementation.**

- [ ] T007 [P] [US1] Write unit tests for `createPaymentSessionSchema` (`orderId`, `trackingCode`, missing-both rejection, ignored `amountRsd`) in `tests/unit/payment-validation.unit.test.ts`
- [ ] T008 [P] [US1] Add contract API tests for `GET /api/orders/internal/by-code/:trackingCode` (`401` missing/forged key, `400` malformed code, `404` unknown code, `200` normalized lookup) in `tests/contract/order-service.contract.test.ts`
- [ ] T009 [P] [US1] Add contract API tests for `POST /api/payments/sessions` via `trackingCode` (`201` authoritative amount incl. lowercase/padded `trackingCode`, `400` missing both identifiers or malformed `trackingCode`, `400` on `paid`/`canceled` order, `404` unknown code) in `tests/contract/payment-service.contract.test.ts`
- [ ] T010 [P] [US1] Add multi-service integration test verifying failed payment → resume via lowercase/padded `trackingCode` → `paid` reuses the original order (count stays `1`) and malformed `trackingCode` returns `400` in `tests/integration/checkout-to-paid.integration.test.ts`
- [ ] T011 [P] [US1] Add Playwright E2E tests for *"Pokušaj ponovo"* retry on `/potvrda` (`tests/ui/checkout-payment.spec.ts`) and **"Plati porudžbinu"** resume on `/prati` (`tests/ui/order-tracking.spec.ts`) preserving the same tracking code with zero duplicate orders

### Implementation for User Story 1

- [ ] T012 [P] [US1] Implement `getInternalOrderByCode(trackingCode)` in `services/order-service/src/services/order.service.ts` and mount `GET /api/orders/internal/by-code/:trackingCode` (`requireInternalServiceKey` + `trackingCodeSchema`) in `services/order-service/src/routes/order.routes.ts`
- [ ] T013 [P] [US1] Update `createPaymentSessionSchema` in `services/payment-service/src/validation/payment.schema.ts` enforcing `data-model.md` constraints for `createPaymentSessionSchema.orderId`, `createPaymentSessionSchema.trackingCode`, and `createPaymentSessionSchema.amountRsd`, and implement `getOrderForPaymentByCode(trackingCode)` in `services/payment-service/src/clients/order.client.ts`
- [ ] T014 [US1] Update `PaymentService.createSession` to resolve orders via `orderId` or `trackingCode` and enforce `status === 'ordered'` in `services/payment-service/src/services/payment.service.ts` (depends on T012, T013)
- [ ] T015 [P] [US1] Update *"Pokušaj ponovo"* on `frontend/src/pages/ConfirmationPage.tsx` to resume payment via `createPaymentSession({ trackingCode })` (with `/prati` fallback when `trackingCode` is absent, plus `/prati?code=...` link) and align `createPaymentSession` call in `frontend/src/pages/CheckoutPage.tsx` (depends on T005)
- [ ] T016 [US1] Add **"Plati porudžbinu"** action for `ordered` orders calling `createPaymentSession({ trackingCode })` in `frontend/src/pages/TrackingPage.tsx` (depends on T005, T014)

**Checkpoint**: User Story 1 passes unit, contract, integration, and UI E2E tests independently, resolving `DEF-006`.

---

## Phase 4: User Story 2 - Cancel Unpaid (`ordered`) Order from Customer & Workshop Sides (Priority: P1)

**Goal**: Customers on `/prati` and authenticated workshop staff on `/radionica/porudzbine` can cancel unpaid `ordered` orders via an explicit inline confirmation step (`ordered → canceled`), while `paid`, `created`, `shipped`, and `canceled` orders strictly reject cancellation.

**Independent Test**: Run `order-state.unit.test.ts`, `order-service.contract.test.ts`, `checkout-to-paid.integration.test.ts`, `staff-lifecycle.integration.test.ts`, `order-tracking.spec.ts`, and `staff-workflow.spec.ts` verifying both cancellation paths and blocked non-`ordered` cancellations.

### Tests for User Story 2 ⚠️

> **NOTE: Write these tests FIRST and ensure they FAIL before implementation.**

- [ ] T017 [P] [US2] Expand `tests/unit/order-state.unit.test.ts` for `ordered → canceled` allowed, `canStaffTransitionOrderStatus('ordered', 'paid') === false`, `paid`/`created`/`shipped`/`canceled` → `canceled` rejected, and `canceled` → any state rejected
- [ ] T018 [P] [US2] Add contract API tests for `POST /api/orders/track/:trackingCode/cancel` (`200` PII-free `canceled`, normalized lookup, `400` malformed/non-`ordered`, `404` missing) and `PATCH /api/staff/orders/:id/status` (`200` `ordered → canceled`, `400` `ordered → paid` and `paid`/`created`/`shipped`/`canceled` → `canceled`, `401`/`404`) in `tests/contract/order-service.contract.test.ts`
- [ ] T019 [P] [US2] Add integration tests verifying customer and staff cancellation transition `ordered → canceled` and block subsequent payment attempts (`400`) in `tests/integration/checkout-to-paid.integration.test.ts` and `tests/integration/staff-lifecycle.integration.test.ts`
- [ ] T020 [P] [US2] Add Playwright E2E tests for inline cancel confirmation (dismiss vs. confirm) on `/prati` (`tests/ui/order-tracking.spec.ts`) and on `/radionica/porudzbine` with `canceled` filter (`tests/ui/staff-workflow.spec.ts`)

### Implementation for User Story 2

- [ ] T021 [US2] Implement `cancelTrackedOrder(trackingCode)` in `services/order-service/src/services/order.service.ts` and mount `POST /api/orders/track/:trackingCode/cancel` returning PII-stripped `TrackedOrderDto` in `services/order-service/src/routes/order.routes.ts`
- [ ] T022 [P] [US2] Update `frontend/src/components/StatusStepper.tsx` to display a clear terminal `canceled` status banner when `status === 'canceled'`
- [ ] T023 [P] [US2] Add **"Otkaži porudžbinu"** with inline confirmation (`Potvrdi otkazivanje` / `Odustani`) for `ordered` orders in `frontend/src/pages/TrackingPage.tsx` (after T016)
- [ ] T024 [P] [US2] Add `canceled` filter option, inline **"Otkaži porudžbinu"** confirmation (`Potvrdi otkazivanje` / `Odustani`) for `ordered` orders, and *"Otkazano"* label for `canceled` orders in `frontend/src/pages/StaffOrdersPage.tsx`

**Checkpoint**: User Stories 1 and 2 work end-to-end across services, DB, and UI with strict `ordered → canceled` enforcement.

---

## Phase 5: User Story 3 - Show / Hide Password Toggle on Workshop Staff Login (Priority: P2)

**Goal**: Workshop staff can toggle password visibility on `/radionica/prijava` via an accessible **"Prikaži šifru"** / **"Sakrij šifru"** button while keeping the field masked by default.

**Independent Test**: Run `tests/ui/staff-workflow.spec.ts` verifying masked default, `Prikaži šifru` ↔ `Sakrij šifru` toggle (`type` and `aria-pressed`), and successful staff login.

### Tests for User Story 3 ⚠️

> **NOTE: Write these tests FIRST and ensure they FAIL before implementation.**

- [ ] T025 [P] [US3] Add Playwright E2E test verifying default masked password, accessible `Prikaži šifru` / `Sakrij šifru` toggle (`aria-pressed`, `type`), and staff sign-in in `tests/ui/staff-workflow.spec.ts`

### Implementation for User Story 3

- [ ] T026 [US3] Implement accessible Show/Hide password toggle (`Prikaži šifru` / `Sakrij šifru`, `type="button"`, `aria-pressed`, `aria-label`) in `frontend/src/pages/StaffLoginPage.tsx` and minimal button alignment styling in `frontend/src/styles/global.css`

**Checkpoint**: All 3 user stories are independently functional and pass story-level tests.

---

## Phase 6: Polish, OpenAPI Drift Verification & 4-Layer QE Gate

**Purpose**: Confirm 1:1 OpenAPI 3.1 contract sync, WCAG 2.1 A/AA & mobile responsiveness, Vitest coverage thresholds, and update QE living logs.

- [ ] T027 [P] Point `tests/contract/helpers/openapi-validator.ts` to `specs/002-order-payment-resume-and-cancel/contracts/openapi.yaml` and expand `tests/contract/openapi-drift.contract.test.ts` to validate `GET /api/orders/internal/by-code/{trackingCode}`, `POST /api/orders/track/{trackingCode}/cancel`, `POST /api/payments/sessions` via `trackingCode`, and `canceled` responses against the canonical v2.1.0 contract
- [ ] T028 [P] Verify WCAG 2.1 A/AA (`@axe-core/playwright`) and `375×812` mobile zero-overflow checks in `tests/ui/a11y-mobile.spec.ts` remain green with new login/tracking/cancel controls
- [ ] T029 Run full 4-layer gate (`npm run build`, `npm run test:coverage`, `npm run test:integration`, `npm run test:ui`) and update `docs/DEFECT_LOG.md` (close `DEF-006`), `docs/QA_STRATEGY.md`, and `LEARNING_BOOK.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Starts immediately (`T001`).
- **Foundational (Phase 2)**: Depends on `T001` — **BLOCKS** all user stories (`T002`–`T006`).
- **User Story 1 (Phase 3)**: Starts after Phase 2 (`T007`–`T016`).
- **User Story 2 (Phase 4)**: Starts after Phase 2 (`T017`–`T024`; UI edit `T023` sequences cleanly after `T016` on `TrackingPage.tsx`).
- **User Story 3 (Phase 5)**: Starts after Phase 2 (`T025`–`T026`; independent of US1/US2 backend work).
- **Polish & QE Gate (Phase 6)**: Depends on Phases 3–5 (`T027`–`T029`).

### Parallel Opportunities

- **Foundational (`Phase 2`)**: `T002`, `T003`, `T004`, and `T005` edit separate files and run in parallel.
- **Within each Story (`Phase 3`, `Phase 4`, `Phase 5`)**: All test tasks (`[P]`) launch together first; backend `order-service` vs. `payment-service` vs. separate frontend page edits (`[P]`) run in parallel.
- **Polish (`Phase 6`)**: `T027` (OpenAPI drift) and `T028` (WCAG/mobile UI) run in parallel before `T029` (full gate + QE docs).

### Parallel Example: User Story 1

```text
# Tests FIRST (parallel across separate files):
T007 (unit/payment-validation) + T008 (contract/order-service) + T009 (contract/payment-service) + T010 (integration/checkout-to-paid) + T011 (ui/checkout + tracking)

# Service & UI Implementation (parallel across separate services/pages):
T012 (order-service /internal/by-code) + T013 (payment-service schema + client) + T015 (ConfirmationPage + CheckoutPage)
```

---

## Implementation Strategy

- **MVP Increment (US1 — P1):** Setup + Foundational + US1 (`T001`–`T016`) immediately resolves `DEF-006` so unpaid `ordered` orders can resume payment without duplicates.
- **Full Feature `002` Increment:** Add US2 (customer + workshop `ordered → canceled`) + US3 (login password toggle) + Phase 6 (OpenAPI drift, WCAG/mobile verification, coverage gate, QE docs) → Protected PR to `main`.
