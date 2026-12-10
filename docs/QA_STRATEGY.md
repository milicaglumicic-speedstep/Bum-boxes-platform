# Quality Engineering & QA Strategy — `bum-boxes-platform`

**Scope:** `001-bum-boxes-mvp` → `003-pricing-v2-custom-quotes`  
**Constitution Baseline:** `.specify/memory/constitution.md` (`v2.1.0`)  
**Owner:** QA / Quality Engineering Lead

---

## 1. Purpose & Governance Authority

This document defines the Quality Engineering (QE) strategy, risk controls, release gates, and operational quality practices for `bum-boxes-platform`. All rules derive from and enforce **Engineering Constitution `v2.1.0`**:

- **Principle I — Modern Microservices Architecture (Single Repository):** Four independently runnable Node.js/Express microservices with strict database-per-service SQLite isolation and HTTP/REST-only communication:
  - `catalog-service` (`:3001`, `catalog.sqlite`) — options & authoritative RSD pricing quotes
  - `order-service` (`:3002`, `orders.sqlite`) — order lifecycle, tracking, and staff management
  - `payment-service` (`:3003`, `payments.sqlite`) — Stripe Checkout (test mode) + mock sandbox adapter
  - `auth-service` (`:3004`, `auth.sqlite`) — `scrypt` staff credentials & `HttpOnly` sessions
  - `/frontend` (Vite + React + TypeScript storefront) and `/tests` (isolated 4-layer suites).
- **Principle II — API Validation & Contract Consistency:** Zod payload/param validation before business logic or DB writes, explicit HTTP status codes (`200`, `201`, `400`, `401`, `404`), and uniform JSON error envelope `{ "error": { "code", "message", "details" } }` across all services.
- **Principle III — Explicit Order State Integrity:** Canonical sequential lifecycle `ordered` → `paid` → `created` → `shipped`, plus terminal pre-payment cancellation `ordered` → `canceled` strictly from `ordered` (staff cannot mark `ordered` → `paid`), enforced in both pure domain logic (`order-state.ts`) and SQLite `CHECK (status IN ('ordered', 'paid', 'created', 'shipped', 'canceled'))`.
- **Principle IV — Shift-Left Automated Testing Gate (NON-NEGOTIABLE):** Every feature must pass Unit, Contract API, Integration, and UI E2E tests before completion.
- **Principle V — Modular Code & Spec-Driven Git Workflow:** Single-responsibility modules developed on spec-scoped feature branches with focused commits and protected PRs into `main`.

---

## 2. Risk-Based Test Strategy & Active Risk Register

Testing effort is prioritized by **Business Impact × Failure Likelihood**. High-impact financial, state-integrity, and privacy risks receive deep multi-layer automated coverage before cosmetic or low-probability edge cases.

| ID | Risk | Area | Likelihood | Impact | Priority | Status | Mitigation / Verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `R-01` | **C2 — Payment Amount Tampering:** `POST /api/payments/sessions` previously trusted client-supplied `amountRsd` instead of fetching authoritative `totalPriceRsd` and `status` from `order-service` | `payment-service` / `order-service` | High | Critical (Financial) | **P0 (Blocker)** | **MITIGATED** *(Verified 2026-12-09 — `DEF-003` closed)* | Internal-key-protected `GET /api/orders/internal/:id` added; `payment-service` fetches authoritative `totalPriceRsd` & verifies `status === 'ordered'`; contract + integration tamper tests passing. |
| `R-02` | **Illegal Order State Transition / Staff Payment Bypass (`F2`):** Skipping/reversing states, canceling non-`ordered` orders, or staff forcing `ordered` → `paid` | `order-service` | Medium | Critical | **P0** | **MITIGATED** *(Verified 2026-12-10)* | Enforced by `canTransitionOrderStatus` + `canStaffTransitionOrderStatus` + SQLite 5-state `CHECK` (with atomic `v1 → v2` forward migration); verified across unit, contract, integration, and `order-schema-migration.integration.test.ts`. |
| `R-03` | **Unauthorized Workshop Access / PII Leak:** Unauthenticated access to `/api/staff/orders*` or customer PII exposed on `/api/orders/track/:code*` | `auth-service` / `order-service` | Medium | Critical (Privacy) | **P0** | **MITIGATED** | Verified `401` guards + PII-stripped `TrackedOrder` projection across `/track/:code` GET/POST cancel, contract, integration, and `staff-workflow.spec.ts`. |
| `R-04` | **Inter-Service Partial Outage / Split-Brain:** `payment-service` confirms payment while `order-service` `/mark-paid` times out, or `catalog-service`/`auth-service` is unreachable | Cross-service HTTP | Medium | High | **P1** | **MITIGATED** *(Verified 2026-12-09)* | Covered by 4 fault-injection tests in `tests/integration/resilience.integration.test.ts` (`503` clean errors, fail-closed auth, zero partial orders/payments, split-brain prevention). |
| `R-05` | **C1 — Custom Box Dimension Pricing Ambiguity (`DEF-004`):** `sizePreset === 'custom'` (`6–30 cm`) previously fell back to `large` sweet counts | `catalog-service` / `order-service` / `spec.md` | High | Medium | **P2** | **MITIGATED** *(Verified 2026-12-10 — Feature `003`, `DEF-004` & Issue `#6` closed)* | Accurate preset capacities (`12/16` Standard, `16/25` Large), unquoted `custom` rejected with `400 CUSTOM_QUOTE_REQUIRED`, and full Structured Custom Quote workflow live across all 4 test layers. |
| `R-06` | **Cross-Browser, Mobile & Serbian Localization Regressions:** Playwright originally ran Chromium desktop only without WCAG or mobile layout checks | `/frontend` / `tests/ui` | Medium | Medium | **P2** | **MITIGATED (Chromium Desktop + Mobile 375×812 + WCAG 2.1 A/AA)** *(Verified 2026-12-10)* | `tests/ui/a11y-mobile.spec.ts` verifies zero critical/serious WCAG 2.1 A/AA violations via `@axe-core/playwright`, `<html lang="sr">`, and zero overflow at `375×812` across `/`, `/konfigurator`, `/ponuda/zahtev`, `/prati`, and `/radionica/prijava`. |
| `R-07` | **OpenAPI Contract Drift:** Canonical OpenAPI specification could drift from live Express microservice routes and component schemas | `/services/*` / `tests/contract` | Medium | Medium | **P2** | **MITIGATED** *(Verified 2026-12-10 — v2.2.0 OpenAPI synced, `DEF-007` closed)* | Automated 1:1 endpoint inventory & response schema validation against `specs/003-pricing-v2-custom-quotes/contracts/openapi.yaml` (`6/6` drift tests passing in `tests/contract/openapi-drift.contract.test.ts`). |
| `R-08` | **Duplicate Order Creation on Payment Retry (`DEF-006`):** Failed/canceled payment retry creating new orders instead of resuming the unpaid `ordered` record | `frontend` / `payment-service` / `order-service` | High | High | **P1** | **MITIGATED** *(Verified 2026-12-10 — `DEF-006` closed)* | Added `GET /api/orders/internal/by-code/:trackingCode`, `trackingCode`-based `POST /api/payments/sessions`, `/potvrda` **"Pokušaj ponovo"** resume, and `/prati` **"Plati porudžbinu"**; 4-layer tests assert zero duplicate orders. |
| `R-09` | **Custom Quote Pricing Bypass or Double-Accept Race:** Client self-pricing a custom quote, accepting twice, or spawning duplicate orders | `order-service` / `frontend` | Medium | Critical | **P0** | **MITIGATED** *(Verified 2026-12-10)* | Enforced `quote-state.ts`, staff-only `PATCH /api/staff/quotes/:id/quote`, atomic `BEGIN IMMEDIATE` `acceptAndCreateOrder` transaction in `quote.repository.ts`, `quote.service.ts` coverage gate (`91.66%` Lines, `82.92%` Branches), and inline customer decline confirmation on `QuotePage.tsx`. |

---

## 3. Shift-Left 4-Layer Test Pyramid (Baseline & Targets)

The test suite follows a strict bottom-heavy pyramid under `/tests` so defects are caught at the fastest, cheapest layer.

| Layer | Tooling | Directory | Current Baseline | Target Runtime | Scope & Ownership |
| --- | --- | --- | --- | --- | --- |
| **1. Unit** | Vitest + v8 | `tests/unit/` | **6 files / 35 tests** (passing) | `< 5 s` | Pure RSD pricing (`12/16`, `16/25`, `custom` guard) & 50-RSD rounding, `BoxConfiguration` Zod edge rules (`catalog` & `order`), 5-state order & 4-state custom-quote validators, `createPaymentSessionSchema`, `scrypt` password hashing. |
| **2. Contract API** | Vitest + Supertest | `tests/contract/` | **7 files / 45 tests** (passing; includes Security, Custom Quotes & OpenAPI v2.2.0 Drift) | `< 15 s` | Every microservice HTTP endpoint (`200`, `201`, `400`, `401`, `404`, `413`, `429`), uniform JSON error envelope, OpenAPI 3.1 schema compliance across all routes (incl. `/api/quotes*` & `/api/staff/quotes*`), security probes, PII exclusion. |
| **3. Integration** | Vitest + `service-cluster` | `tests/integration/` | **5 files / 13 tests** (passing; includes Migration, Custom Quote E2E & Resilience) | `< 15 s` | Real 4-service HTTP cluster with isolated temp SQLite files verifying `order → catalog`, `payment → order` (`orderId` & `trackingCode` resume), custom quote → staff approval → atomic order → `paid`, `auth ↔ order`, partial-outage resilience, and `v1 → v2` SQLite migration. |
| **4. UI E2E** | Playwright + `axe-core` | `tests/ui/` | **6 specs / 13 tests** (passing; Desktop + Mobile `375×812` + WCAG 2.1 A/AA) | `< 90 s` | Core customer & workshop journeys (payment resume, inline unpaid cancel, login password toggle, custom quote request → staff approve → 1-click pay & inline decline confirm), WCAG 2.1 A/AA (`@axe-core/playwright`), and `375×812` mobile checks incl. `/ponuda/zahtev`. |

**Measured & Enforced Quality Gates (`npm run test:coverage`):**
- **Coverage Thresholds (Active & Passing):** Enforced via `@vitest/coverage-v8` on domain, validation, and core service files (`>= 85%` lines/statements/functions, `>= 80%` branches, incl. `quote.service.ts`) — **Measured: `95.79%` Statements / `95.79%` Lines / `100%` Functions / `86.45%` Branches**.
- **Contract Alignment (Active & Passing):** Zero undocumented endpoints or payload mismatches against `specs/003-pricing-v2-custom-quotes/contracts/openapi.yaml` (`6/6` drift tests passing across all endpoints).
- **Suite Stability:** `0%` flaky test rate across `106/106` tests (`0` `waitForTimeout` sleeps; deterministic selectors and isolated temp DBs).

---

## 4. Microservice Failure-Mode & Resilience Testing Plan

Because the platform splits state across 4 independent HTTP services, QE explicitly tests boundary failures rather than assuming happy-path availability:

1. **`catalog-service` Unavailable During Checkout:** `POST /api/orders` fails cleanly without creating partial/unpriced rows in `orders.sqlite`.
2. **`auth-service` Unavailable During Staff Requests:** `/api/staff/orders*` fails closed (never defaults to allowing access).
3. **Payment Confirmation After Upstream Failure / Duplicate Webhooks:**
   - Duplicate `POST /api/payments/confirm` or Stripe webhook for an already `paid` order returns `200` idempotently without triggering an illegal `paid → paid` error.
   - If `order-service` `/mark-paid` fails, `payments.sqlite` must **not** record `paid` prematurely (preventing split-brain between payment and order state).
4. **Malformed JSON & Unexpected Content Types:** Every service returns `400` with `{ error: { code: "INVALID_JSON", ... } }` instead of `500` HTML stack traces.

---

## 5. Human-Led Exploratory, Cross-Browser, Mobile & Localization QA Charters

Automation verifies known contracts; time-boxed human exploratory charters uncover UX, concurrency, and state-sync defects.

- **Charter 1 — Double-Submit & Navigation Mid-Checkout (20 min):** Rapidly double-click "Plati" / checkout submit, use browser Back/Forward during `/placanje/:sessionId`, and confirm no duplicate orders or corrupted states are created.
- **Charter 2 — Session Expiry & Tab Concurrency (15 min):** Open `/radionica/porudzbine` in two tabs, sign out in Tab 1, trigger a status transition in Tab 2, and verify clean `401` redirect to `/radionica/prijava` with no partial UI state update.
- **Charter 3 — Cross-Browser & Mobile Viewport (`375×812`) (20 min):** Exercise the 5-step configurator, tracking stepper, and workshop orders table in Chromium, Firefox, and WebKit on mobile widths—checking horizontal overflow, touch targets, and readability.
- **Charter 4 — Serbian Localization & Currency QA (15 min):** Verify natural Serbian Latin diacritics (`č, ć, š, ž, đ`) across all UI labels and error banners, consistent `RSD` formatting rounded to 50 RSD, and zero untranslated English error strings leaking to customers.

---

## 6. Test Data Management (TDM), Environments & DB Migration Governance

- **Test Isolation:** Unit and Contract tests use ephemeral `:memory:` SQLite databases; Integration tests spin up a per-run temp directory via `tests/integration/helpers/service-cluster.ts` and clean up afterward so tests are order-independent and parallel-safe.
- **Payment Provider Switching:** Automated suites and local dev default to `PAYMENT_PROVIDER=mock` for deterministic outcomes (`paid`, `failed`, `canceled`); pre-release staging validates `PAYMENT_PROVIDER=stripe` with Stripe test-mode keys and webhook signature verification.
- **Secrets & Staff Seed Hygiene:** Staff accounts and `INTERNAL_SERVICE_KEY` are injected via `.env` / CI secrets (`.env.example` documents safe local defaults; `.env` is gitignored).
- **Schema Migration Testing:** Any future SQLite schema change (`ALTER TABLE` or new `CHECK` constraint) must include a forward migration test against a seeded prior-version DB file proving zero order/payment data loss.

---

## 7. Defect Triage, SLAs, Escape Analysis & RCA

### Severity Classification & Release Gate
| Severity | Definition | Release / Merge Gate | Target Fix SLA |
| --- | --- | --- | --- |
| **S1 — Blocker** | Data/payment tampering (`R-01`), PII leak, auth bypass, illegal state transition, data loss | **Hard Block** (no merge/deploy) | Immediate |
| **S2 — Critical** | Core user story broken (cannot configure, pay, track, or advance status), test gate failing | **Hard Block** | Same sprint / before merge |
| **S3 — Major** | Non-blocking functional bug with workaround, missing edge-case validation, mobile layout flaw | Tracked; fix before release or logged as accepted risk | Next milestone |
| **S4 — Minor** | Minor copy/styling polish, non-functional doc drift | Does not block release | Backlog |

### Defect Escape Tracking & RCA Rule
All active and closed defects are recorded in the live register at **`docs/DEFECT_LOG.md`**. Every defect is tagged with **Stage Detected** (`Spec / Analyze` → `Unit` → `Contract` → `Integration` → `UI` → `Exploratory` → `Prod`). Whenever a defect escapes past the stage that should have caught it, Root Cause Analysis (RCA) must produce a **permanent automated check or CI guard**:
- *Example 1 (Git Hygiene Escape):* `.agents/` was accidentally dropped from `.gitignore` during implementation → **Guard:** add an automated CI check verifying `.agents/` remains ignored and untracked.
- *Example 2 (Contract Coverage Escape — `D1`):* `/api/staff/orders*` shipped without Contract API tests → **Guard:** resolved in `tests/contract/order-service.contract.test.ts` and enforced via PR Constitution checklist.
- *Example 3 (Financial Validation Escape — `C2` / `R-01`):* `payment-service` trusted client `amountRsd` → **Guard:** Engineering Track fix + mandatory tamper-rejection integration test.

---

## 8. Non-Functional Quality, Security, Privacy (GDPR/PCI-DSS) & Observability

- **Performance SLOs (from `plan.md`):** Live pricing quote `< 200 ms` locally; customer tracking lookup `< 2 s`; Unit + Contract suites `< 15 s`. (Future `k6` smoke profile to validate concurrency before production.)
- **PCI-DSS & Payment Hygiene:** Platform must never collect, log, or store raw PAN/CVV/expiry card data—all card handling stays delegated to Stripe Checkout (or mock adapter in test).
- **GDPR & Privacy:**
  - Customer PII (`name`, `phone`, `email`, `address`) resides strictly in `order-service` (`orders.sqlite`), never returned on public `GET /api/orders/track/:code`, and never written to application logs.
  - Staff auth cookies require `HttpOnly`, `SameSite=Lax`, `scrypt` salted hashes, and `Secure` flag in HTTPS production; login brute-force rate limiting is planned prior to public internet exposure.
- **Accessibility (Step 5):** Enforce automated WCAG 2.1 AA checks in Playwright via `@axe-core/playwright` across storefront and workshop pages.
- **Observability & QE/DORA Metrics:**
  - *Engineering Observability:* Structured JSON logs with `X-Request-Id` correlation headers propagated across all 4 services, plus `/api/health` readiness probes.
  - *QE Metrics Tracked:* Pass rate by test layer, code coverage % on domain/validation code, suite execution duration, flaky test rate, and defect escape stage.

---

## 9. AI-Assisted Multi-Agent QA Governance

When multiple AI agents collaborate on `bum-boxes-platform` (e.g., an Engineering agent and a QE/Review agent):

1. **Strict File-Ownership Boundaries:** Parallel agents must operate on non-overlapping paths (e.g., Engineering owns `services/`, `frontend/`; QE owns `docs/`, `.github/`, new `tests/` suites) to prevent overwrites and stale edits.
2. **Mandatory Independent Cross-Review:** No AI-implemented feature is complete until independently audited against `.specify/memory/constitution.md` (`v2.0.0`), `spec.md`, and `tasks.md`—explicitly checking edge cases and negative paths.
3. **No Assertion Weakening:** Agents must never relax test assertions, delete `.gitignore` protections, or skip failing tests merely to report a green suite.
4. **Honest Risk & Verification Reporting:** Findings must distinguish **Verified & Closed** items from **Open Risks**; claims of passing checks must cite exact post-edit test runs.
