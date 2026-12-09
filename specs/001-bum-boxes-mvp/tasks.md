---

description: "Actionable, dependency-ordered task list for BUM Boxes Platform MVP (Constitution v2.0.0 Microservices)"
---

# Tasks: BUM Boxes Platform MVP

**Input**: Design documents from `/specs/001-bum-boxes-mvp/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/openapi.yaml](./contracts/openapi.yaml), [quickstart.md](./quickstart.md)

**Tests**: MANDATORY per Constitution v2.0.0 Principle IV (Shift-Left Automated Testing Gate — NON-NEGOTIABLE). Every feature requires all 4 test layers under `/tests`:
- **Unit** (`tests/unit/`), **Contract API** (`tests/contract/`), **Integration** (`tests/integration/`), and **UI** (`tests/ui/`).

**Organization**: Tasks are grouped by user story in priority order (`US1` → `US2` → `US3` → `US4`) across the 4 independent microservices (`catalog-service`, `order-service`, `payment-service`, `auth-service`) and `/frontend`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story label (`[US1]`, `[US2]`, `[US3]`, `[US4]`) — used in user story phases only
- Every task includes exact repository-relative file paths

## Path Conventions

- Root: `package.json`, `.env.example`
- Microservices: `services/catalog-service/`, `services/order-service/`, `services/payment-service/`, `services/auth-service/`
- Frontend: `frontend/src/`
- Automated Tests: `tests/unit/`, `tests/contract/`, `tests/integration/`, `tests/ui/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Initialize the single-repository microservices workspace (`/services/*`, `/frontend`, `/tests`), root runner scripts, and environment template.

- [X] T001 Create root workspace configuration and scripts (`dev`, `build`, `test:unit`, `test:contract`, `test:integration`, `test:ui`, `test`) in `package.json` and environment template in `.env.example`
- [X] T002 [P] Initialize `catalog-service` TypeScript + Express + SQLite workspace in `services/catalog-service/package.json` and `services/catalog-service/tsconfig.json`
- [X] T003 [P] Initialize `order-service` TypeScript + Express + SQLite workspace in `services/order-service/package.json` and `services/order-service/tsconfig.json`
- [X] T004 [P] Initialize `payment-service` TypeScript + Express + SQLite + Stripe workspace in `services/payment-service/package.json` and `services/payment-service/tsconfig.json`
- [X] T005 [P] Initialize `auth-service` TypeScript + Express + SQLite workspace in `services/auth-service/package.json` and `services/auth-service/tsconfig.json`
- [X] T006 [P] Initialize frontend Vite + React + TypeScript workspace (with `/api/*` dev proxy to ports `3001–3004`) in `frontend/package.json`, `frontend/tsconfig.json`, `frontend/vite.config.ts`, and `frontend/index.html`
- [X] T007 [P] Initialize dedicated 4-layer test workspace (Vitest, Supertest, Playwright) in `tests/package.json`, `tests/tsconfig.json`, `tests/vitest.config.ts`, and `tests/playwright.config.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Isolated SQLite database schemas, env loaders, Zod validation & uniform JSON error middleware, health routes, Express app factories for all 4 microservices, frontend shell/theme, and multi-service integration test harness.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T008 [P] Implement `catalog-service` env config, isolated SQLite connection, schema, and seed in `services/catalog-service/src/config/env.ts`, `services/catalog-service/src/db/connection.ts`, `services/catalog-service/src/db/schema.ts`, and `services/catalog-service/src/db/seed.ts` enforcing `data-model.md` constraints for `catalog_sweets.id`, `catalog_sweets.name`, `catalog_sweets.price_per_kg_rsd`, `catalog_sweets.weight_grams`, `catalog_sweets.active`, `catalog_pricing_rules.rule_key`, and `catalog_pricing_rules.rule_value`
- [X] T009 [P] Implement `order-service` env config, isolated SQLite connection, and schema in `services/order-service/src/config/env.ts`, `services/order-service/src/db/connection.ts`, and `services/order-service/src/db/schema.ts` enforcing `data-model.md` constraints for `orders.id`, `orders.tracking_code`, `orders.status`, `orders.customer_name`, `orders.customer_phone`, `orders.customer_email`, `orders.delivery_address`, `orders.delivery_city`, `orders.delivery_postal_code`, `orders.box_config_json`, `orders.quantity`, `orders.unit_price_rsd`, `orders.total_price_rsd`, `orders.payment_reference`, `orders.note`, `orders.created_at`, and `orders.updated_at`
- [X] T010 [P] Implement `payment-service` env config, isolated SQLite connection, and schema in `services/payment-service/src/config/env.ts`, `services/payment-service/src/db/connection.ts`, and `services/payment-service/src/db/schema.ts` enforcing `data-model.md` constraints for `payments.id`, `payments.order_id`, `payments.tracking_code`, `payments.provider`, `payments.session_id`, `payments.status`, `payments.amount_rsd`, `payments.provider_reference`, `payments.created_at`, and `payments.updated_at`
- [X] T011 [P] Implement `auth-service` env config, isolated SQLite connection, and schema in `services/auth-service/src/config/env.ts`, `services/auth-service/src/db/connection.ts`, and `services/auth-service/src/db/schema.ts` enforcing `data-model.md` constraints for `staff_users.id`, `staff_users.email`, `staff_users.display_name`, `staff_users.password_hash`, `staff_users.created_at`, `staff_sessions.token_hash`, `staff_sessions.staff_user_id`, `staff_sessions.expires_at`, and `staff_sessions.created_at`
- [X] T012 [P] Implement Zod validation middleware, uniform JSON error handler, health route (`GET /api/health`), Express `app.ts`, and `server.ts` in `services/catalog-service/src/middleware/{validate.ts,error-handler.ts}`, `services/catalog-service/src/routes/health.routes.ts`, `services/catalog-service/src/app.ts`, and `services/catalog-service/src/server.ts`
- [X] T013 [P] Implement Zod validation middleware, internal-service key middleware, uniform JSON error handler, health route, `app.ts`, and `server.ts` in `services/order-service/src/middleware/{validate.ts,internal-auth.ts,error-handler.ts}`, `services/order-service/src/routes/health.routes.ts`, `services/order-service/src/app.ts`, and `services/order-service/src/server.ts`
- [X] T014 [P] Implement Zod validation middleware, uniform JSON error handler, health route, `app.ts`, and `server.ts` in `services/payment-service/src/middleware/{validate.ts,error-handler.ts}`, `services/payment-service/src/routes/health.routes.ts`, `services/payment-service/src/app.ts`, and `services/payment-service/src/server.ts`
- [X] T015 [P] Implement Zod validation middleware, internal-service key middleware, uniform JSON error handler, health route, `app.ts`, and `server.ts` in `services/auth-service/src/middleware/{validate.ts,internal-auth.ts,error-handler.ts}`, `services/auth-service/src/routes/health.routes.ts`, `services/auth-service/src/app.ts`, and `services/auth-service/src/server.ts`
- [X] T016 [P] Create BUM Kutije dark-luxury theme tokens, global styles, typed REST API client, `ErrorBanner`, `Navbar`, `App.tsx`, and `main.tsx` in `frontend/src/styles/{tokens.css,global.css}`, `frontend/src/api/client.ts`, `frontend/src/components/{ErrorBanner.tsx,Navbar.tsx}`, `frontend/src/App.tsx`, and `frontend/src/main.tsx`
- [X] T017 Create multi-service HTTP + isolated temp-SQLite test cluster helper in `tests/integration/helpers/service-cluster.ts`

**Checkpoint**: All 4 isolated microservices, frontend shell, and test cluster harness are ready.

---

## Phase 3: User Story 1 - Explore Brand & Configure Custom BUM Box (Priority: P1) 🎯 MVP

**Goal**: Customers explore the BUM Kutije showcase, configure a custom BUM Kutija across all 5 steps with live authoritative RSD quotes from `catalog-service`, and see clear validation errors for invalid inputs.

**Independent Test**: Run `pricing.unit.test.ts`, `box-config-validation.unit.test.ts`, `catalog-service.contract.test.ts`, and `configurator.spec.ts` to verify showcase, live RSD pricing, and validation independently.

### Tests for User Story 1 ⚠️

> **NOTE: Write these tests FIRST and ensure they FAIL before implementation.**

- [X] T018 [P] [US1] Write unit tests for RSD pricing math/rounding in `tests/unit/pricing.unit.test.ts` and `BoxConfiguration` validation rules in `tests/unit/box-config-validation.unit.test.ts`
- [X] T019 [P] [US1] Write contract API tests for `catalog-service` (`GET /api/health`, `GET /api/catalog`, `POST /api/pricing/quote` covering `200` and `400` envelopes) in `tests/contract/catalog-service.contract.test.ts`
- [X] T020 [P] [US1] Write Playwright UI E2E tests for browsing the BUM Kutije showcase, configuring presets/custom dimensions/colors/fillings, live RSD pricing, and validation errors in `tests/ui/configurator.spec.ts`

### Implementation for User Story 1

- [X] T021 [P] [US1] Implement `BoxConfiguration` Zod schema in `services/catalog-service/src/validation/box-config.schema.ts` enforcing `data-model.md` constraints for `BoxConfiguration.sizePreset`, `BoxConfiguration.customDimensions`, `BoxConfiguration.colorMode`, `BoxConfiguration.primaryColor`, `BoxConfiguration.secondaryColor`, `BoxConfiguration.mechanism`, `BoxConfiguration.sideFillingType`, `BoxConfiguration.sideSweetId`, `BoxConfiguration.sideDecorDescription`, `BoxConfiguration.centerGiftType`, `BoxConfiguration.centerSweetId`, `BoxConfiguration.centerCustomDescription`, `BoxConfiguration.quantity`, and `BoxConfiguration.note`
- [X] T022 [P] [US1] Implement `catalog.repository.ts` reading sweets and pricing rules from `catalog.sqlite` in `services/catalog-service/src/repositories/catalog.repository.ts`
- [X] T023 [US1] Implement authoritative RSD pricing service (rounded to nearest 50 RSD) in `services/catalog-service/src/services/pricing.service.ts` (depends on T021, T022)
- [X] T024 [US1] Implement `GET /api/catalog` in `services/catalog-service/src/routes/catalog.routes.ts` and `POST /api/pricing/quote` in `services/catalog-service/src/routes/pricing.routes.ts`, and mount in `services/catalog-service/src/app.ts`
- [X] T025 [P] [US1] Implement `ConfiguratorContext` in `frontend/src/context/ConfiguratorContext.tsx`, `HomePage` brand showcase in `frontend/src/pages/HomePage.tsx`, and `PriceSummaryCard` in `frontend/src/components/PriceSummaryCard.tsx`
- [X] T026 [US1] Implement 5-step BUM Kutija configurator (size presets + custom `6–30 cm`, 1–2 colors + quick swatches, mechanism, conditional side/center fillings, quantity, note, validation) in `frontend/src/pages/ConfiguratorPage.tsx` and wire routes in `frontend/src/App.tsx`

**Checkpoint**: User Story 1 passes unit, contract, and UI tests independently.

---

## Phase 4: User Story 2 - Place Order & Complete Online Payment (Priority: P1)

**Goal**: Customers submit checkout details to `order-service` (which fetches authoritative RSD pricing from `catalog-service` over HTTP and persists the order in `ordered` status), complete online card payment via `payment-service` (Stripe test mode or deterministic mock sandbox), and `payment-service` calls `order-service` over HTTP to transition `ordered` → `paid` idempotently.

**Independent Test**: Run `order-state.unit.test.ts`, `order-service.contract.test.ts`, `payment-service.contract.test.ts`, `checkout-to-paid.integration.test.ts`, and `checkout-payment.spec.ts`.

### Tests for User Story 2 ⚠️

> **NOTE: Write these tests FIRST and ensure they FAIL before implementation.**

- [X] T027 [P] [US2] Write unit tests for the sequential order state machine (`ordered` → `paid` → `created` → `shipped`, rejecting skipped/backward/unknown states) in `tests/unit/order-state.unit.test.ts`
- [X] T028 [P] [US2] Write contract API tests for `payment-service` (`POST /api/payments/sessions`, `POST /api/payments/confirm`, `POST /api/payments/webhook` covering `201`/`200`/`400`/`404`) in `tests/contract/payment-service.contract.test.ts`
- [X] T029 [P] [US2] Write multi-service integration tests verifying `order-service` → `catalog-service` pricing quote, `ordered` creation, `payment-service` → `order-service` `ordered` → `paid` confirmation, idempotency, and failed/canceled payment keeping `ordered` in `tests/integration/checkout-to-paid.integration.test.ts`
- [X] T030 [P] [US2] Write Playwright UI E2E tests for end-to-end checkout, sandbox payment confirmation displaying tracking code, checkout validation errors, and failed/canceled payment retry in `tests/ui/checkout-payment.spec.ts`

### Implementation for User Story 2

- [X] T031 [P] [US2] Implement pure sequential order state machine (`ordered` → `paid` → `created` → `shipped`) in `services/order-service/src/domain/order-state.ts`
- [X] T032 [P] [US2] Implement `BoxConfiguration` and order creation/mark-paid Zod schemas in `services/order-service/src/validation/box-config.schema.ts` and `services/order-service/src/validation/order.schema.ts` enforcing `data-model.md` constraints for `orders.customer_name`, `orders.customer_phone`, `orders.customer_email`, `orders.delivery_address`, `orders.delivery_city`, `orders.delivery_postal_code`, `orders.status`, and `orders.payment_reference`
- [X] T033 [P] [US2] Implement HTTP-only `catalog-service` pricing client in `services/order-service/src/clients/catalog.client.ts`
- [X] T034 [US2] Implement SQLite `order.repository.ts` and `order.service.ts` (unique `tracking_code`, `ordered` creation via `catalog.client.ts`, idempotent `ordered` → `paid` transition) in `services/order-service/src/repositories/order.repository.ts` and `services/order-service/src/services/order.service.ts`
- [X] T035 [US2] Implement `POST /api/orders` and internal `POST /api/orders/:id/mark-paid` in `services/order-service/src/routes/order.routes.ts` and mount in `services/order-service/src/app.ts`
- [X] T036 [P] [US2] Implement `payment-service` Zod schemas in `services/payment-service/src/validation/payment.schema.ts`, SQLite repository in `services/payment-service/src/repositories/payment.repository.ts`, and HTTP-only `order-service` client in `services/payment-service/src/clients/order.client.ts`
- [X] T037 [P] [US2] Implement `PaymentProvider` interface, deterministic mock sandbox adapter, and Stripe Checkout test-mode adapter (with webhook verification) in `services/payment-service/src/services/providers/{payment.provider.ts,mock.provider.ts,stripe.provider.ts}`
- [X] T038 [US2] Implement `payment.service.ts` and routes (`POST /api/payments/sessions`, `POST /api/payments/confirm`, `POST /api/payments/webhook`) in `services/payment-service/src/services/payment.service.ts` and `services/payment-service/src/routes/payment.routes.ts`, and mount in `services/payment-service/src/app.ts`
- [X] T039 [P] [US2] Build checkout page in `frontend/src/pages/CheckoutPage.tsx` and local sandbox payment page in `frontend/src/pages/SandboxPayPage.tsx`
- [X] T040 [US2] Build order confirmation page (displaying unique Order Tracking Code and failure/retry handling) in `frontend/src/pages/ConfirmationPage.tsx` and wire checkout/payment/confirmation routes in `frontend/src/App.tsx`

**Checkpoint**: User Stories 1 and 2 work end to end across `catalog-service`, `order-service`, `payment-service`, and `/frontend`.

---

## Phase 5: User Story 3 - Track Order Status (Priority: P2)

**Goal**: Customers look up any order by its Order Tracking Code (case/whitespace normalized) and view its 4-stage fulfillment progress (`ordered` → `paid` → `created` → `shipped`), box configuration summary, total price, and timestamps without exposing customer PII.

**Independent Test**: Run `order-service.contract.test.ts` (tracking cases) and `order-tracking.spec.ts`.

### Tests for User Story 3 ⚠️

> **NOTE: Write these tests FIRST and ensure they FAIL before implementation.**

- [X] T041 [P] [US3] Write contract API tests for `order-service` (`POST /api/orders`, `POST /api/orders/:id/mark-paid`, `GET /api/orders/track/:trackingCode` verifying `200`/`201`/`400`/`404` and zero customer PII in public tracking responses) in `tests/contract/order-service.contract.test.ts`
- [X] T042 [P] [US3] Write Playwright UI E2E tests for 4-stage customer order tracking (`ordered`/`paid`/`created`/`shipped`), unknown tracking code not-found message, and empty-code validation in `tests/ui/order-tracking.spec.ts`

### Implementation for User Story 3

- [X] T043 [US3] Add tracking code validation in `services/order-service/src/validation/order.schema.ts`, `findByTrackingCode` lookup in `services/order-service/src/repositories/order.repository.ts`, PII-stripped `TrackedOrder` projection in `services/order-service/src/services/order.service.ts`, and `GET /api/orders/track/:trackingCode` in `services/order-service/src/routes/order.routes.ts`
- [X] T044 [P] [US3] Build 4-stage visual stepper (`ordered` → `paid` → `created` → `shipped`) in `frontend/src/components/StatusStepper.tsx`
- [X] T045 [US3] Build customer Order Tracking page in `frontend/src/pages/TrackingPage.tsx` and wire `/prati` route in `frontend/src/App.tsx`

**Checkpoint**: User Story 3 passes contract and UI tests independently.

---

## Phase 6: User Story 4 - Staff Authentication & Workshop Order Management (Priority: P2)

**Goal**: Workshop staff sign in through `auth-service` (`scrypt` + `HttpOnly` session cookie); `order-service` verifies incoming staff cookies by calling `auth-service` over HTTP, allows authenticated staff to list/inspect orders and advance paid orders sequentially (`paid` → `created` → `shipped`), and rejects unauthenticated requests (`401`) or illegal transitions (`400`).

**Independent Test**: Run `password.unit.test.ts`, `auth-service.contract.test.ts`, `staff-lifecycle.integration.test.ts`, and `staff-workflow.spec.ts`.

### Tests for User Story 4 ⚠️

> **NOTE: Write these tests FIRST and ensure they FAIL before implementation.**

- [X] T046 [P] [US4] Write unit tests for `scrypt` password hashing and verification in `tests/unit/password.unit.test.ts`
- [X] T047 [P] [US4] Write contract API tests for `auth-service` (`POST /api/staff/auth/login`, `POST /api/staff/auth/logout`, `GET /api/staff/auth/me`, `POST /api/staff/auth/verify` covering `200`/`400`/`401`) in `tests/contract/auth-service.contract.test.ts`
- [X] T048 [P] [US4] Write multi-service integration tests verifying `auth-service` ↔ `order-service` staff session verification, `401` when unauthenticated/logged out, sequential `paid` → `created` → `shipped` updates, and `400` on skipped/backward transitions in `tests/integration/staff-lifecycle.integration.test.ts`
- [X] T049 [P] [US4] Write Playwright UI E2E tests for unauthenticated redirect, staff sign-in, viewing full order details, advancing `paid` → `created` → `shipped`, verifying `/prati` reflects updates, and staff sign-out in `tests/ui/staff-workflow.spec.ts`

### Implementation for User Story 4

- [X] T050 [P] [US4] Implement `auth-service` Zod schema, `scrypt` password service, staff repository, and seed script in `services/auth-service/src/validation/auth.schema.ts`, `services/auth-service/src/services/password.service.ts`, `services/auth-service/src/repositories/staff.repository.ts`, and `services/auth-service/src/db/seed.ts`
- [X] T051 [US4] Implement `auth.service.ts` and routes (`POST /api/staff/auth/login`, `POST /api/staff/auth/logout`, `GET /api/staff/auth/me`, `POST /api/staff/auth/verify`) in `services/auth-service/src/services/auth.service.ts` and `services/auth-service/src/routes/auth.routes.ts`, and mount in `services/auth-service/src/app.ts`
- [X] T052 [P] [US4] Implement HTTP-only `auth-service` verification client and staff auth middleware (`401` on invalid/missing cookie) in `services/order-service/src/clients/auth.client.ts` and `services/order-service/src/middleware/auth.ts`
- [X] T053 [US4] Add staff order listing (optional `status` filter), single-order lookup, and sequential `PATCH /api/staff/orders/:id/status` (`paid` → `created` → `shipped` enforced via `order-state.ts`) in `services/order-service/src/repositories/order.repository.ts`, `services/order-service/src/services/order.service.ts`, and `services/order-service/src/routes/staff-order.routes.ts`, and mount in `services/order-service/src/app.ts`
- [X] T054 [P] [US4] Build Workshop Staff Sign-In page in `frontend/src/pages/StaffLoginPage.tsx`
- [X] T055 [US4] Build protected Workshop Orders management page (order list, status filter, full custom box & delivery details, sequential next-status action button, sign-out) in `frontend/src/pages/StaffOrdersPage.tsx` and wire `/radionica/prijava` and `/radionica/porudzbine` routes in `frontend/src/App.tsx`

**Checkpoint**: All 4 user stories are independently functional and pass all 4 shift-left test layers.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Documentation, microservice boundary verification, TypeScript build checks, and full 4-layer test gate execution.

- [X] T056 [P] Update repository setup and microservices architecture documentation in `README.md` (linking `quickstart.md` and `.env.example`)
- [X] T057 Verify strict microservice boundaries (database-per-service, zero cross-service imports across `/services/*`, `/frontend`, and `/tests`), clean TypeScript builds across all workspaces (`npm run build`), and responsive mobile styling in `frontend/src/styles/global.css`
- [X] T058 Execute the complete 4-layer shift-left verification gate (`npm run test:unit`, `npm run test:contract`, `npm run test:integration`, `npm run test:ui`) and validate all scenarios in `specs/001-bum-boxes-mvp/quickstart.md`

---

## Dependencies & Execution Order

- **Phase 1 (Setup)** → **Phase 2 (Foundational)** (blocks all user stories) → **US1 (P1)** → **US2 (P1)** → **US3 (P2)** → **US4 (P2)** → **Phase 7 (Polish)**.
- Within each story: **Unit + Contract + Integration + UI tests FIRST** → Service repositories & domain logic → REST routes → Frontend UI → Verify all story tests pass.

## Implementation Strategy

- **MVP Increment (P1)**: Setup + Foundational + **US1** (`catalog-service` + storefront configurator) + **US2** (`order-service` + `payment-service` + checkout/payment).
- **Full MVP (P2)**: Add **US3** (4-stage customer tracking) + **US4** (`auth-service` + protected sequential workshop order management) + Polish & full 4-layer `npm test` gate on branch `001-bum-boxes-mvp`.
