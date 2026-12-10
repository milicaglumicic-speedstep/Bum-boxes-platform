# Implementation Plan: Accurate Preset Capacities & Structured Custom Quotes

**Branch**: `003-pricing-v2-custom-quotes` | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md) | **Constitution**: `v2.1.0`

**Closes**: GitHub Issue `#6` (`DEF-004`)

## Summary

Resolve `DEF-004` and upgrade BUM Kutija pricing to physical workshop capacities:
1. Update `catalog-service` preset capacities to **Standard `12` side / `16` center** and **Large
   `16` side / `25` center**, and reject `sizePreset === 'custom'` in `POST /api/pricing/quote`
   with `400 CUSTOM_QUOTE_REQUIRED`.
2. Add the **`custom_quotes`** domain (`requested → quoted → accepted / declined`) to
   `order-service` (`orders.sqlite`), rejecting unquoted `custom` orders in `POST /api/orders` and
   atomically spawning a standard `Order` (`ordered`) when a customer accepts a `quoted` offer.
3. Update `/frontend` (`ConfiguratorPage`, new `CustomQuoteRequestPage` & `QuotePage`, and
   `StaffOrdersPage` Custom Quotes tab) so customers request custom quotes, workshop staff approve
   authoritative RSD prices, and customers pay via a 1-click Quote Link (`/ponuda/:quoteCode`).
4. Cover every new rule and endpoint across all 4 shift-left test layers (`unit`, `contract`,
   `integration`, `ui`).

## Technical Context

**Language/Version**: TypeScript 5.x on Node.js 24+ (built-in `node:sqlite`) & Vite 6 / React 19

**Primary Dependencies**: Express 5, Zod, `node:sqlite`, React Router 7, Vitest, Supertest, Playwright

**Storage**: `catalog.sqlite` (updated preset capacity rules) + `orders.sqlite` (new `custom_quotes` table with `CHECK` constraints and atomic transaction to `orders`)

**Testing**: Shift-left 4-layer pyramid (`/tests/{unit,contract,integration,ui}`)

**Target Platform**: Web application + 4 Node.js HTTP microservices (database-per-service)

## Constitution Check (`v2.1.0`)

| Principle | Gate | Status | Evidence |
| --- | --- | --- | --- |
| **I. Microservices (Database-per-Service)** | No shared DB, HTTP-only inter-service calls | PASS | `custom_quotes` lives inside `order-service` (`orders.sqlite`); staff routes verify sessions via `auth-service` HTTP; payment uses `payment-service` HTTP. |
| **II. API Validation & Contract Consistency** | Zod validation + `200`/`201`/`400`/`401`/`404` + uniform JSON error envelope | PASS | All 7 new quote endpoints validated with Zod; `openapi.yaml` updated and guarded by `openapi-drift.contract.test.ts`. |
| **III. Explicit State Integrity** | `orders` keeps `ordered → paid → created → shipped` + `ordered → canceled`; `custom_quotes` enforces closed state machine | PASS | Pure `quote-state.ts` + SQLite `CHECK (status IN ('requested', 'quoted', 'accepted', 'declined'))`; accepted quote spawns standard `ordered` order. |
| **IV. Shift-Left 4-Layer Test Gate** | Unit + Contract + Integration + UI tests | PASS | Dedicated unit (`quote-state`, `pricing` 12/16 & 16/25), contract (`quotes`), integration (`custom-quote-to-paid`), and Playwright UI E2E (`custom-quote.spec.ts`). |
| **V. Modular Code & Feature Branch** | Feature branch `003-pricing-v2-custom-quotes`, focused commits | PASS | Isolated branch/worktree; rebase onto `main` after `002` merges before implementing code. |

## Project Structure (Affected Files)

```text
services/catalog-service/src/
├── db/seed.ts                              # Update standard (12/16) & large (16/25) via UPSERT
└── services/pricing.service.ts             # Reject sizePreset === 'custom' (400 CUSTOM_QUOTE_REQUIRED)

services/order-service/src/
├── db/schema.ts                            # Add custom_quotes table + indexes + CHECK constraints
├── domain/quote-state.ts                   # Pure state machine: requested -> quoted -> accepted/declined
├── validation/quote.schema.ts              # Zod schemas for create/quote/decline/quoteCode
├── repositories/quote.repository.ts        # SQLite CRUD + atomic acceptAndCreateOrder transaction
├── services/quote.service.ts               # Quote lifecycle orchestration + PII stripping
├── routes/quote.routes.ts                  # Public /api/quotes/* + staff /api/staff/quotes/*
└── services/order.service.ts               # Reject direct POST /api/orders with sizePreset === 'custom'

frontend/
├── vite.config.ts                          # Proxy /api/quotes & /api/staff/quotes -> order-service (3002)
└── src/
    ├── api/client.ts                       # Typed quote API methods
    ├── App.tsx                             # Routes /ponuda/zahtev and /ponuda/:quoteCode
    ├── pages/ConfiguratorPage.tsx          # Show 12/16 & 16/25 capacities; route custom -> /ponuda/zahtev
    ├── pages/CustomQuoteRequestPage.tsx    # Submit custom quote request + confirmation with Quote Link
    ├── pages/QuotePage.tsx                 # Customer /ponuda/:quoteCode view + 1-click Accept & Pay / Decline
    └── pages/StaffOrdersPage.tsx           # Workshop Custom Quotes tab (price approval, copy link, decline)

tests/
├── unit/quote-state.unit.test.ts
├── unit/pricing.unit.test.ts               # Updated for 12/16 & 16/25 + custom rejection
├── contract/quote-service.contract.test.ts
├── integration/custom-quote-to-paid.integration.test.ts
└── ui/custom-quote.spec.ts
```

## Complexity Tracking

No constitution violations.
