# Defect & Escape Log — `bum-boxes-platform`

**Feature / Scope:** `001-bum-boxes-mvp` → `003-pricing-v2-custom-quotes`  
**QA Governance Reference:** `docs/QA_STRATEGY.md` | **Constitution:** `.specify/memory/constitution.md` (`v2.1.0`)

---

## 1. Purpose & Tracking Workflow

This log serves as the repository's versioned **Defect & Escape Register**, complementing GitHub Issues:
- Every bug, contract gap, security flaw, or spec-to-code mismatch gets a sequential ID (`DEF-###`), **Severity** (`S1`–`S4`), **Stage Detected** (for Defect Escape Rate / RCA), **Regression Test** reference, and **Prevention Guard**.
- Lifecycle states: `OPEN` → `FIXED (PENDING FINAL TEST RUN)` → `VERIFIED & CLOSED`.
- When mirrored in **GitHub Issues**, link commits/PRs with `Fixes #<issue-number>` and apply the label taxonomy in Section 4.

---

## 2. Defect & Escape Register

| ID | Severity | Title & Summary | Stage Detected | Service / Area | Root Cause | Fix & Regression Tests | Prevention Guard | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `DEF-001` | **S2 — Critical** | **Missing Contract API tests for staff order endpoints** (`/api/staff/orders`, `GET /:id`, `PATCH /:id/status`) — Constitution Principle IV gap (`D1`) | Pre-Impl `/speckit-analyze` & Pre-Commit QA Audit | `order-service` / `tests/contract` | Phase 6 (US4) tasks included integration tests but omitted contract API test tasks for `/api/staff/orders*`. | Added 4 contract test blocks (`401`/`200`/`400`/`404` + sequential `paid → created → shipped`) in `tests/contract/order-service.contract.test.ts`. | Constitution Principle IV checklist + Step 4 OpenAPI contract drift check. | **VERIFIED & CLOSED** *(passed `18/18` contract tests on 2026-12-04)* |
| `DEF-002` | **S3 — Major** | **`.agents/` removed from `.gitignore`**, exposing local Antigravity skills as untracked files | Pre-Commit QA Audit | Repo Root / `.gitignore` | `.gitignore` was overwritten during implementation without preserving the `.agents/` ignore rule. | Restored `.agents/` to `.gitignore`. | Automated `Git hygiene guard` in `.github/workflows/ci.yml` (`hygiene-and-build` job). | **VERIFIED & CLOSED** |
| `DEF-003` | **S1 — Blocker** | **Payment amount & tracking code tampering (`C2` / `R-01`)**: `POST /api/payments/sessions` trusted client-supplied `amountRsd` instead of fetching authoritative order data from `order-service` (violates FR-003) | `/speckit-analyze` & QE Step 1 Code Audit | `order-service` / `payment-service` | `order-service` had no internal lookup endpoint for `payment-service`, so `PaymentService.createSession` accepted `amountRsd` from the request body. | Added internal-key-protected `GET /api/orders/internal/:id` (`services/order-service/src/routes/order.routes.ts`); updated `PaymentService.createSession` (`services/payment-service/src/services/payment.service.ts`) to fetch `totalPriceRsd`/`trackingCode` and enforce `status === 'ordered'`. Regression tests added in `tests/contract/order-service.contract.test.ts`, `tests/contract/payment-service.contract.test.ts`, and `tests/integration/checkout-to-paid.integration.test.ts`. | Multi-layer contract + integration tamper-rejection tests executed by CI on every PR. | **VERIFIED & CLOSED** *(verified 2026-12-09 across all 4 test layers: `71/71` passing)* |
| `DEF-004` | **S3 — Major** | **Custom box dimension pricing ambiguity (`C1` / `R-05`)**: `sizePreset === 'custom'` (`6–30 cm`) silently falls back to `large` sweet counts (`16` side / `18` center) | `/speckit-analyze` & QE Step 1 Audit | `catalog-service` / `order-service` / `frontend` | Custom-dimension pricing rule was omitted from `spec.md` Assumptions and `data-model.md`. | Resolved in **Feature `003` (`003-pricing-v2-custom-quotes`)**: updated Standard (`12` side / `16` center) & Large (`16` side / `25` center) capacities, rejected unquoted `custom` on `POST /api/pricing/quote` & `POST /api/orders` (`400 CUSTOM_QUOTE_REQUIRED`), and built full `custom_quotes` (`requested → quoted → accepted / declined`) workflow with 1-click customer Checkout/Pay Link. | Multi-layer unit, contract (incl. OpenAPI drift), integration, and Playwright E2E regression tests. | **VERIFIED & CLOSED** *(verified 2026-12-10 across all 4 test layers: `103/103` passing)* |
| `DEF-005` | **S4 — Minor** | **OpenAPI contract doc drift after `DEF-003` fix**: `specs/001-bum-boxes-mvp/contracts/openapi.yaml` did not yet document `GET /api/orders/internal/:id`, `GET /api/health`, `429` login rate-limiting, or updated `POST /api/payments/sessions` contract | QE Independent Review of `DEF-003` | `specs/001-bum-boxes-mvp/contracts/openapi.yaml` | Contract YAML was not updated alongside endpoint changes. | Synced `openapi.yaml` across all 4 microservices (`GET /api/health`, `GET /api/orders/internal/:id`, `POST /api/payments/sessions`, `StaffUser` schemas, `429` + `ErrorResponse` envelopes). | Automated 1:1 endpoint inventory & response schema validation in `tests/contract/openapi-drift.contract.test.ts`. | **VERIFIED & CLOSED** *(verified 2026-12-09: `5/5` OpenAPI drift checks passing)* |
| `DEF-006` | **S2 — Critical** | **Unpaid (`ordered`) orders cannot resume payment from `/prati`, and *"Pokušaj ponovo"* on `/potvrda` creates a duplicate order**: Customers whose payment failed/canceled have no way to pay an existing `ordered` record from Order Tracking, and retrying via `/placanje` submits a brand-new `POST /api/orders` leaving the original `ordered` record orphaned | Exploratory (Human Walkthrough — 2026-12-10) | `frontend` (`TrackingPage.tsx`, `ConfirmationPage.tsx`) / `order-service` / `payment-service` | Automated UI tests only checked that failed payment stayed `ordered` and showed a retry link; they did not assert that retrying reuses the same `orderId` or that `/prati` provides a payment-resume action. | Added internal `GET /api/orders/internal/by-code/:trackingCode`, extended `POST /api/payments/sessions` to accept `trackingCode` (authoritative amount/status), converted *"Pokušaj ponovo"* on `/potvrda` to resume existing session (with `/prati` fallback), and added **"Plati porudžbinu"** on `/prati`. Regression tests in `payment-validation.unit.test.ts`, `order-service.contract.test.ts`, `payment-service.contract.test.ts`, `checkout-to-paid.integration.test.ts`, `checkout-payment.spec.ts`, and `order-tracking.spec.ts`. | Exploratory QA charter + unit/contract/integration/E2E tests asserting order count stays `1` across failed-payment → retry → paid. | **VERIFIED & CLOSED** *(verified 2026-12-10 across all 4 test layers: `93/93` passing)* |
| `DEF-007` | **S4 — Minor** | **OpenAPI `v2.2.0` missing `QuoteStatus`, `PublicCustomQuote`, and `StaffCustomQuote` component schemas & quote schema drift assertions**: Feature `003` added 7 custom-quote endpoints referencing those `$ref`s without defining them under `components.schemas` or calling `assertMatchesOpenApiResponse` on them | Independent QE Cross-Review (Feature `003` / PR #10 — 2026-12-10) | `specs/003-pricing-v2-custom-quotes/contracts/openapi.yaml` / `tests/contract` | Feature `003` checked route inventory (`1:1`) in `openapi-drift.contract.test.ts` without calling `assertMatchesOpenApiResponse` on the 7 new `/api/quotes*` and `/api/staff/quotes*` routes, leaving broken `$ref` definitions undetected. | Defined `QuoteStatus`, `PublicCustomQuote`, and `StaffCustomQuote` in `specs/003-pricing-v2-custom-quotes/contracts/openapi.yaml`, and added live response schema assertions for all 7 custom-quote endpoints in `tests/contract/openapi-drift.contract.test.ts`. | `openapi-drift.contract.test.ts` (`6/6`) validating every endpoint's live JSON response against `components.schemas` on every PR. | **VERIFIED & CLOSED** *(verified 2026-12-10 across all 4 test layers: `106/106` passing)* |

---

## 3. Escape Rate & Metrics Summary

| Metric | Count | Notes |
| --- | --- | --- |
| **Total Logged Defects** | **7** | `DEF-001` through `DEF-007` |
| **Verified & Closed** | **7** | `DEF-001` through `DEF-007` (100% closed) |
| **Fixed (Pending Final Test Run)** | **0** | All fixed defects verified across full 4-layer gate |
| **Accepted Risk (Deferred)** | **0** | All deferred items resolved |
| **Open** | **0** | Zero open defects remaining across Features `001`–`003` |
| **Stage Detected Breakdown** | `7/7` Pre-Production | Spec/Analyze + QE Audit (`5`), Pre-Commit Audit (`1`), Human Exploratory (`1`), **Production Escapes: `0`** |

---

## 4. Recommended GitHub Issues Label Taxonomy

If mirroring this register in **GitHub Issues**, configure these standard labels:
- **Severity:** `severity:S1-blocker`, `severity:S2-critical`, `severity:S3-major`, `severity:S4-minor`
- **Stage Detected (Escape Analysis):** `escape-stage:spec`, `escape-stage:unit`, `escape-stage:contract`, `escape-stage:integration`, `escape-stage:ui`, `escape-stage:exploratory`, `escape-stage:prod`
- **Component / Service:** `service:catalog`, `service:order`, `service:payment`, `service:auth`, `area:frontend`, `area:tests-ci`
- **Issue Form:** `.github/ISSUE_TEMPLATE/bug_report.yml` enforces these Severity, Area, Escape-Stage, RCA, and QE Closure fields on every new GitHub Issue.
