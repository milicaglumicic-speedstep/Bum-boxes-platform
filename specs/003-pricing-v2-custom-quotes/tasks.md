---

description: "Actionable, dependency-ordered task list for Feature 003 (Preset Capacities v2 & Structured Custom Quotes)"
---

# Tasks: Accurate Preset Capacities & Structured Custom Quotes

**Input**: Design documents from `/specs/003-pricing-v2-custom-quotes/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/openapi.yaml](./contracts/openapi.yaml), [quickstart.md](./quickstart.md)

**Related Issue**: Fixes `#6` (`DEF-004`)

**Tests**: MANDATORY per Constitution `v2.1.0` Principle IV (Shift-Left 4-Layer Automated Testing Gate: Unit, Contract API, Integration, and Playwright UI E2E).

---

## Phase 1: Branch Sync & Schema Foundation

**Purpose**: Rebase onto `main` (after `002` merges), add `custom_quotes` schema in `order-service`, and configure frontend Vite proxy for `/api/quotes` and `/api/staff/quotes`.

- [X] T001 Rebase `003-pricing-v2-custom-quotes` onto `origin/main` so Feature `002` and Constitution `v2.1.0` changes are included
- [X] T002 Add `custom_quotes` table and indexes to `services/order-service/src/db/schema.ts` enforcing `data-model.md` constraints for `custom_quotes.id`, `custom_quotes.quote_code`, `custom_quotes.status`, `custom_quotes.customer_name`, `custom_quotes.customer_phone`, `custom_quotes.customer_email`, `custom_quotes.delivery_address`, `custom_quotes.delivery_city`, `custom_quotes.delivery_postal_code`, `custom_quotes.box_config_json`, `custom_quotes.quantity`, `custom_quotes.quoted_unit_price_rsd`, `custom_quotes.quoted_total_price_rsd`, `custom_quotes.workshop_note`, `custom_quotes.order_id`, `custom_quotes.order_tracking_code`, `custom_quotes.created_at`, and `custom_quotes.updated_at`
- [X] T003 [P] Add `/api/quotes` and `/api/staff/quotes` proxy entries targeting `order-service` in `frontend/vite.config.ts` and typed quote client methods in `frontend/src/api/client.ts`

---

## Phase 2: User Story 1 - Accurate Preset Sweet Capacities (12/16 & 16/25) (Priority: P1)

**Goal**: Update Standard (`12` side / `16` center) and Large (`16` side / `25` center) sweet counts across `catalog-service`, display capacities clearly in the configurator, and reject `custom` on `POST /api/pricing/quote`.

### Tests for User Story 1 âš ï¸

- [X] T004 [P] [US1] Update unit tests in `tests/unit/pricing.unit.test.ts` for Standard (`12/16`), Large (`16/25`), and `400 CUSTOM_QUOTE_REQUIRED` rejection on `sizePreset === 'custom'`
- [X] T005 [P] [US1] Update contract tests in `tests/contract/catalog-service.contract.test.ts` verifying `GET /api/catalog` returns `12/16` and `16/25` rules and `POST /api/pricing/quote` returns `400 CUSTOM_QUOTE_REQUIRED` for `custom`

### Implementation for User Story 1

- [X] T006 [US1] Update `catalog_pricing_rules` seed (`standard_side_count=12`, `standard_center_count=16`, `large_side_count=16`, `large_center_count=25` via `ON CONFLICT DO UPDATE`) in `services/catalog-service/src/db/seed.ts` citing `data-model.md` `catalog_pricing_rules.rule_key` and `catalog_pricing_rules.rule_value`
- [X] T007 [US1] Reject `sizePreset === 'custom'` with `AppError(400, 'CUSTOM_QUOTE_REQUIRED', ...)` in `services/catalog-service/src/services/pricing.service.ts`
- [X] T008 [US1] Update preset descriptions (`12` / `16` and `16` / `25`) and custom-dimension "Cena na upit" branch in `frontend/src/pages/ConfiguratorPage.tsx` and `frontend/src/components/PriceSummaryCard.tsx`

---

## Phase 3: User Story 2 - Submit Custom Dimension Quote Request (Priority: P1)

**Goal**: Customers with `6â€“30 cm` custom dimensions submit a validated Custom Quote Request (`requested`, `QT-YYYY-XXXXXX`), while direct `POST /api/orders` rejects `sizePreset === 'custom'`.

### Tests for User Story 2 âš ï¸

- [X] T009 [P] [US2] Write unit tests for `quote-state.ts` (`requested â†’ quoted`, `requested â†’ declined`, `quoted â†’ accepted`, `quoted â†’ declined`, rejecting all invalid transitions) in `tests/unit/quote-state.unit.test.ts`
- [X] T010 [P] [US2] Write contract tests for `POST /api/quotes` (`201`, `400`), `GET /api/quotes/:quoteCode` (`200` PII-stripped, `400`, `404`), and `POST /api/orders` rejecting `custom` (`400 CUSTOM_QUOTE_REQUIRED`) in `tests/contract/quote-service.contract.test.ts`

### Implementation for User Story 2

- [X] T011 [P] [US2] Implement pure `quote-state.ts` transition validator in `services/order-service/src/domain/quote-state.ts` and Zod validation schemas (`createQuoteSchema`, `quoteCodeSchema`, `staffPriceQuoteSchema`, `staffDeclineQuoteSchema`) in `services/order-service/src/validation/quote.schema.ts`
- [X] T012 [US2] Implement `quote.repository.ts` (`create`, `findById`, `findByCode`, `listAll`) in `services/order-service/src/repositories/quote.repository.ts`
- [X] T013 [US2] Implement `quote.service.ts` (`createQuote`, PII-stripped `getPublicQuote`) in `services/order-service/src/services/quote.service.ts`, reject `sizePreset === 'custom'` in `services/order-service/src/services/order.service.ts`, and mount `POST /api/quotes` + `GET /api/quotes/:quoteCode` in `services/order-service/src/routes/quote.routes.ts` and `services/order-service/src/app.ts`
- [X] T014 [US2] Build `CustomQuoteRequestPage.tsx` (`/ponuda/zahtev`) displaying submitted `QT-YYYY-XXXXXX` code and copyable `/ponuda/:quoteCode` link in `frontend/src/pages/CustomQuoteRequestPage.tsx` and wire route in `frontend/src/App.tsx`

---

## Phase 4: User Story 3 - Workshop Quote Approval & 1-Click Customer Checkout/Pay Link (Priority: P1)

**Goal**: Authenticated workshop staff price (`requested â†’ quoted`) or decline (`requested â†’ declined`) custom quotes in `/radionica`; customers open `/ponuda/:quoteCode` and click **Prihvati i plati** (`quoted â†’ accepted` + atomic `Order` creation + payment redirect) or **Odbij ponudu** (`quoted â†’ declined`).

### Tests for User Story 3 âš ï¸

- [X] T015 [P] [US3] Extend `tests/contract/quote-service.contract.test.ts` with staff auth (`401`), `GET /api/staff/quotes`, `PATCH /api/staff/quotes/:id/quote`, `PATCH /api/staff/quotes/:id/decline`, `POST /api/quotes/:code/accept` (`201` + `400` on double-accept/unquoted), and `POST /api/quotes/:code/decline`
- [X] T016 [P] [US3] Write multi-service integration test (`POST /api/quotes` â†’ staff login via `auth-service` â†’ staff quotes price â†’ customer accepts â†’ atomic `Order` created â†’ `payment-service` charges exact quoted price â†’ `paid`) in `tests/integration/custom-quote-to-paid.integration.test.ts`
- [X] T017 [P] [US3] Write Playwright UI E2E test covering custom box configurator â†’ quote request â†’ staff approval in `/radionica` â†’ customer 1-click **Prihvati i plati** â†’ sandbox payment confirmation in `tests/ui/custom-quote.spec.ts`

### Implementation for User Story 3

- [X] T018 [US3] Implement atomic `acceptAndCreateOrder` SQLite transaction and `updateQuotePrice` / `declineQuote` methods in `services/order-service/src/repositories/quote.repository.ts` and `services/order-service/src/services/quote.service.ts`
- [X] T019 [US3] Implement `POST /api/quotes/:quoteCode/accept`, `POST /api/quotes/:quoteCode/decline`, `GET /api/staff/quotes`, `PATCH /api/staff/quotes/:id/quote`, and `PATCH /api/staff/quotes/:id/decline` in `services/order-service/src/routes/quote.routes.ts`
- [X] T020 [P] [US3] Build customer quote view & 1-click **Prihvati i plati** / **Odbij ponudu** page in `frontend/src/pages/QuotePage.tsx` and wire `/ponuda/:quoteCode` in `frontend/src/App.tsx`
- [X] T021 [US3] Add **PrilagoÄ‘ene ponude** section/tab (list custom quotes, inspect `D Ã— Å  Ã— V`, enter RSD price + note, copy Quote Link, decline) in `frontend/src/pages/StaffOrdersPage.tsx`

---

## Phase 5: Contract Sync, Polish & Full 4-Layer Test Gate

- [X] T022 Merge Feature `003` endpoints into master `specs/001-bum-boxes-mvp/contracts/openapi.yaml` (or unified contract checked by `tests/contract/openapi-drift.contract.test.ts`) and update existing tests affected by `12/16` and `16/25` preset prices
- [X] T023 Run full build and all 4 shift-left test layers (`npm run build && npm test`), verify `openapi-drift.contract.test.ts` passes, and open PR with `Fixes #6`
