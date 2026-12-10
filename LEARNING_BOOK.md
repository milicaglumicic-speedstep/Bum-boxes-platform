# Bum-Boxes Platform — Learning Book & Handoff Log

> **Instructions for Antigravity Agent:**  
> This file is a living learning log and project handoff document for the repository owner.  
> When continuing work in this repository:
> 1. Act as both a **Senior Full-Stack Engineer** and a **QA Leadership Coach** (explain the *why* behind architectural, Git, and testing decisions concisely).
> 2. Strictly follow the project's `.specify/memory/constitution.md` and the Spec Kit workflow (`/speckit-constitution` → `/speckit-specify` → `/speckit-plan` → `/speckit-tasks` → `/speckit-implement`).
> 3. After completing any major milestone (amending the constitution, writing a spec, finishing a feature, or passing a test gate), **append a short update to the relevant chapter below** and check off completed items.

---

## 1. Project Vision & Learning Goals

- **Project:** `Bum-boxes-platform` — a full-stack web application for configuring/ordering custom boxes (client frontend) and tracking/managing orders (backend API + SQLite).
- **Learning Objectives:**
  - Master **Spec-Driven Development (SDD)** using GitHub's Spec Kit inside Antigravity.
  - Practice **Shift-Left QA & Quality Gates** (enforcing API validation, contract consistency, and automated API + UI tests before any feature is considered done).
  - Practice clean **Git workflows** (feature branches, focused commits, Pull Requests).
- **Target Architecture (Modern Microservices in One Repo):**
  - `/services/<service-name>` — Independently runnable Node.js/Express microservices, each with its own isolated SQLite database (HTTP-only communication)
  - `/frontend` — Client web app (JavaScript/TypeScript + Vite)
  - `/tests` — Shift-left automated tests (Unit, Contract API, Integration, and UI tests)
  - `.specify/` — Spec Kit templates, scripts, constitution, specs, plans, and tasks
  - `.agents/` — Antigravity agent skills (should be added to `.gitignore`)

---

## 2. Progress Roadmap

- [x] **Phase 1: Environment & Spec Kit Setup**
  - [x] Install `uv` and `specify-cli`
  - [x] Initialize Spec Kit in `Bum-boxes-platform` with Antigravity (`agy`) integration
  - [x] Ratify initial Engineering Constitution (`v1.0.0`)
  - [x] Amend Constitution to `v2.0.0` (Modern Microservices in single repo, states `ordered → paid → created → shipped`, Shift-Left Unit/Contract API/Integration/UI testing gate)
  - [x] Remove temporary Sync Impact Report HTML comment from `constitution.md` and add `.agents/` to `.gitignore`
  - [x] Commit clean baseline on a feature branch (`chore/init-speckit`) and merge to `main`
- [x] **Phase 2: Specification & Planning**
  - [x] Run `/speckit-specify` for Core Box Ordering & Order Tracking (`specs/001-bum-boxes-mvp/spec.md`)
  - [x] Review user stories & acceptance criteria from a QA perspective (`/speckit-analyze`)
  - [x] Run `/speckit-plan` to design 4 microservices, API contracts (`openapi.yaml`), isolated SQLite schemas (`data-model.md`), and Vite frontend structure
  - [x] Run `/speckit-tasks` to break the plan into 58 testable tasks (`tasks.md`)
- [x] **Phase 3: Implementation & Shift-Left Automated Testing Gate**
  - [x] Install Node.js 20+ LTS (`v26.14.0`) and scaffold workspaces
  - [x] Complete `/speckit-implement` (`58/58` tasks) and pass all 4 shift-left test layers (`39/39` tests green)
  - [x] Resolve pre-commit QA audit findings (`.gitignore` `.agents/` + `/api/staff/orders*` contract tests) and commit focused history on `001-bum-boxes-mvp`
- [x] **Phase 4: Polish, Review & QE Governance / CI/CD (MVP `001` Complete)**
  - [x] **QE Step 1:** Risk Audit of `001-bum-boxes-mvp` (confirmed P0 `C2` payment amount tampering -> Engineering Track; logged P2 `C1` custom-dimension pricing fallback)
  - [x] **QE Step 2:** Author comprehensive `docs/QA_STRATEGY.md` (Risk Matrix, 4-layer pyramid, resilience, exploratory/a11y/localization charters, TDM, RCA, GDPR/PCI, multi-agent governance)
  - [x] **QE Step 3:** Add GitHub Actions 4-layer CI Quality Gate (`.github/workflows/ci.yml`)
  - [x] **QE Step 4:** Add Vitest coverage thresholds & OpenAPI contract drift detection (`96.96%` lines/stmts, `92.30%` branches, `71/71` tests green)
  - [x] **QE Step 5:** Add microservice resilience, accessibility (`@axe-core/playwright`), and mobile `375×812` UI tests (`77/77` tests green) + `.github/pull_request_template.md`
  - [x] **QE Step 6:** Enable GitHub Ruleset protection on `main`, merge PR #1 (`feat/qe-step5-resilience-a11y` → `main`), and publish QE Release Readiness Sign-Off (`docs/RELEASE_READINESS.md`)
- [x] **Phase 5: Feature `002` — Payment Resume, Unpaid Cancellation & Login Password Toggle (`002-order-payment-resume-and-cancel`)**
  - [x] Log Human Exploratory Defect `DEF-006` in `docs/DEFECT_LOG.md`
  - [x] Amend Constitution `.specify/memory/constitution.md` to `v2.1.0` (add `401` + terminal unpaid cancellation `ordered → canceled`)
  - [x] Run `/speckit-specify` for `002-order-payment-resume-and-cancel` (`spec.md` + quality checklist)
  - [x] Run `/speckit-plan` (`plan.md`, `research.md`, `data-model.md`, `contracts/openapi.yaml`, `quickstart.md`)
  - [x] Run `/speckit-tasks` (`29` dependency-ordered, test-first tasks in `specs/002-order-payment-resume-and-cancel/tasks.md`)
  - [x] Run `/speckit-analyze` & apply remediations (`F2` staff `ordered → paid` guard, `C1`, `E1`, `F1`, `F3`)
  - [x] Run `/speckit-implement` (`29/29` tasks) & pass full 4-layer QE Gate (`93/93` tests green, `97.05%` Stmts/Lines, `93.00%` Branches, `DEF-006` closed)
  - [x] Merged **PR #9** (`002-order-payment-resume-and-cancel` → `main` @ `deec7c6`, all 4 CI checks green)
- [x] **Phase 6: Feature `003` — Accurate Preset Capacities & Structured Custom Quotes (`003-pricing-v2-custom-quotes`)**
  - [x] Standard `12` side / `16` center; Large `16` side / `25` center; Custom Quote Request → Workshop Price Approval → Customer Pay Link (merged **PR #10** @ `11083bd`, closes `DEF-004` / Issue `#6`)
  - [x] Independent QE Cross-Review & Hardening PR (`quote.service.ts` coverage gate, OpenAPI `v2.2.0` schemas fixing `DEF-007`, `/ponuda/zahtev` WCAG/mobile checks, inline decline confirmation, `106/106` tests green)
- [ ] **Phase 7: Feature `004` — AI Gift Consultation Agent**
  - [ ] Layer Serbian AI gift assistant on top of Feature `003`'s deterministic catalog & custom-quote REST APIs (with prompt-injection & accuracy evals)

---

## 3. Chapter 1: Setup, Tooling & Constitution (Completed)

### What We Did
1. **Installed `uv`:** Installed Astral's `uv` package manager on Windows to run `specify-cli` cleanly via `uvx`.
2. **Initialized Spec Kit for Antigravity:**
   ```powershell
   uvx --from specify-cli specify init --here --force --integration agy --script ps --ignore-agent-tools
   ```
   This created `.specify/` (templates and PowerShell scripts) and `.agents/skills/` (Antigravity slash commands).
3. **Connected Project in Antigravity:** Selected `Bum-boxes-platform` in Antigravity's Agent Manager so `/speckit-*` slash commands became available.
4. **Ratified Constitution (`v1.0.0`) and Amended to `v2.0.0` (2026-12-04):**
   - **Principle I:** Modern Microservices Architecture (Single Repository) — independently runnable services under `/services/<service-name>` with database-per-service SQLite isolation, `/frontend`, and `/tests`; HTTP/REST-only communication.
   - **Principle II:** API Validation & Contract Consistency (`200`, `201`, `400`, `404` + uniform JSON error envelope across all microservices).
   - **Principle III:** Explicit Order State Integrity — canonical sequential lifecycle `ordered` → `paid` → `created` → `shipped`, enforced at both API validation and SQLite `CHECK` layers.
   - **Principle IV:** Shift-Left Automated Testing Gate (NON-NEGOTIABLE) — mandatory **Unit**, **Contract API**, **Integration**, and **UI** tests before any feature is done.
   - **Principle V:** Modular Code & Spec-Driven Git Workflow (single-responsibility files + feature branches with focused commits).

### Troubleshooting & Lessons Learned
- **GitHub Desktop vs. CLI Git:** GitHub Desktop bundles Git privately; `uvx` and PowerShell require standalone **Git for Windows** on `PATH` for terminal Git workflows.
- **Windows `PATH` Refresh:** Newly installed CLI tools (`uv`, `specify`, `git`) require refreshing `$env:Path` or restarting Antigravity completely.
- **Spec Kit Flags:** `--ignore-agent-tools` bypasses local `agy` CLI detection when using the Antigravity desktop app; `--integration agy` registers skills in `.agents/skills/`.
- **Antigravity App vs. IDE:** The standalone Antigravity App is the Agent Manager (chat + project switcher); **Antigravity IDE** (or VS Code) provides the traditional file explorer and code editor for browsing files side-by-side.
- **Why `v1.0.0` → `v2.0.0` (MAJOR bump):** Switching from a monolithic `/backend` to microservices with database-per-service isolation and redefining the canonical order states are backward-incompatible architectural/contract changes under Semantic Versioning.
- **Ignoring Already-Tracked Folders in Git:** Adding `.agents/` to `.gitignore` only ignores *untracked* files. Because `.agents/` was already committed earlier, running `git rm -r --cached .agents` removes it from Git tracking while keeping the local files intact on disk so Antigravity skills continue working.

---

## 4. Immediate Next Steps (Start Here in Antigravity)

1. **Human Exploratory QA Walkthrough (Features `002` + `003`):**
   - Run through payment resume (`/potvrda` retry & `/prati` **"Plati porudžbinu"**), unpaid order cancellation, staff login Show/Hide password toggle, updated `12/16` & `16/25` preset prices, and Custom Quote Request → Workshop Quote Approval → 1-Click Pay/Decline in the live browser.
2. **Kick Off Feature `004` (`004-ai-gift-consultation-agent`):**
   - Run `/speckit-specify` to layer a Serbian AI gift consultation assistant on top of Feature `003`'s deterministic catalog and custom-quote REST APIs (paired with prompt-injection & hallucination evals).

---

## 5. Chapters 2–4 (Living Progress Log)

### Chapter 2: Feature Specification (`/speckit-specify`) — Completed
- **Artifact:** `specs/001-bum-boxes-mvp/spec.md` (branch `001-bum-boxes-mvp`).
- **MVP Scope:** Single-product **BUM Kutija** custom box ordering and fulfillment tracking in Serbian (RSD rounded to nearest 50 RSD), replacing legacy WhatsApp ordering with online checkout and sandbox card payment.
- **4 User Stories:**
  - **US1 (P1):** Explore brand showcase & configure a custom BUM Kutija (5 steps: size preset or `6–30 cm` custom dimensions, 1–2 colors, mechanism, side filling, center gift, quantity, note) with live RSD pricing.
  - **US2 (P1):** Place order (`ordered` status + unique tracking code) and complete online card payment (`ordered` → `paid`), keeping `ordered` on failed/canceled payment with retry.
  - **US3 (P2):** Self-service customer order tracking by Order Tracking Code across `ordered` → `paid` → `created` → `shipped` without exposing customer PII.
  - **US4 (P2):** Protected workshop staff sign-in/out and sequential order status management (`paid` → `created` → `shipped`), rejecting unauthorized (`401`) or illegal/skipped transitions (`400`).
- **QA Edge Cases Captured:** Out-of-range custom dimensions, missing conditional fields (2nd color, 2D decor/personalized descriptions), tamper-proof server-side price recalculation, idempotent duplicate payment confirmations, and whitespace/case-normalized tracking code lookups.

### Chapter 3: Technical Plan, Tasks & QA Analysis (`/speckit-plan`, `/speckit-tasks`, `/speckit-analyze`) — Completed
- **Architecture (`plan.md` & `data-model.md`):**
  - **4 Independent Node.js/Express/TypeScript Microservices** (database-per-service SQLite, HTTP/REST only):
    - `catalog-service` (`:3001`, `catalog.sqlite`) — options & authoritative RSD pricing quotes.
    - `order-service` (`:3002`, `orders.sqlite`) — order creation, sequential `ordered → paid → created → shipped` state machine (`CHECK` constraint + domain validator), PII-free tracking, and staff management.
    - `payment-service` (`:3003`, `payments.sqlite`) — Stripe test mode + deterministic mock sandbox adapter.
    - `auth-service` (`:3004`, `auth.sqlite`) — `scrypt` staff passwords + `HttpOnly` server-side sessions.
  - **Frontend (`/frontend`):** Vite 6 + React 19 + TypeScript storefront preserving the dark-luxury gold-accent BUM Kutije identity, routing `/api/*` via Vite dev proxy.
  - **Shift-Left Test Pyramid (`/tests`):** `unit/` (Vitest), `contract/` (Vitest + Supertest), `integration/` (real 4-service HTTP + temp SQLite cluster), `ui/` (Playwright E2E).
- **Tasks (`tasks.md`):** 58 dependency-ordered tasks (`T001–T058`) grouped by user story, writing tests first.
- **Pre-Implementation QA Gate (`/speckit-analyze`):** Caught 1 CRITICAL gap (missing contract API test task for `order-service` `/api/staff/orders*` endpoints) and 3 HIGH items (custom-dimension pricing rule, internal order-amount verification between `payment-service` and `order-service`, and moving `order-service.contract.test.ts` creation into Phase 4).

### Chapter 4: Implementation & QA Verification (`/speckit-implement`) — Completed
- **Implemented Modules (`58/58` tasks on branch `001-bum-boxes-mvp`):**
  - **4 Microservices (`/services/*`):** `catalog-service`, `order-service`, `payment-service`, `auth-service` using Node.js built-in `node:sqlite` (`DatabaseSync`) with isolated SQLite schemas and `CHECK` constraints.
  - **Storefront (`/frontend`):** Vite + React + TypeScript app in Serbian with dark-luxury styling and `/api/*` dev proxy.
  - **4-Layer Shift-Left Test Suite (`/tests`):** 14 test files across Unit, Contract API, Integration, and Playwright UI E2E layers.
- **Pre-Commit QA Audit Fixes Applied:**
  - Restored `.agents/` to `.gitignore` so local Antigravity skills remain untracked.
  - Added `/api/staff/orders`, `/api/staff/orders/:id`, and `PATCH /api/staff/orders/:id/status` contract tests (`401`, `200`, `400`, `404`, and sequential transitions) to `tests/contract/order-service.contract.test.ts` to close the Constitution Principle IV gap.
- **Final 4-Layer Test Gate Results (All Passing — `39/39`):**
  - **Unit (`npm run test:unit`):** 4 files, `13/13` passed.
  - **Contract API (`npm run test:contract`):** 4 files, `18/18` passed.
  - **Integration (`npm run test:integration`):** 2 files, `3/3` passed (real 4-service HTTP + temp SQLite cluster).
  - **UI E2E (`npm run test:ui`):** 4 Playwright specs, `5/5` passed in Chromium.

### Chapter 5: Quality Engineering Management & CI/CD — Completed
- **Step 1 — Risk Audit (`C1` & `C2`):**
  - Inspected `services/payment-service/src/services/payment.service.ts` and `services/catalog-service/src/services/pricing.service.ts`.
  - **Confirmed P0 Blocker (`C2` / `R-01`):** `POST /api/payments/sessions` trusts client-supplied `amountRsd` instead of fetching authoritative `totalPriceRsd` and `status` from `order-service`. Handed off to the parallel Engineering Track to fix within `services/`.
  - **Confirmed P2 Assumption (`C1` / `R-05`):** `sizePreset === 'custom'` (`6–30 cm`) currently defaults to `large` sweet counts (`16` side / `18` center); logged as an open product/spec decision.
- **Step 2 — Formal QA Strategy (`docs/QA_STRATEGY.md`):**
  - Created `docs/QA_STRATEGY.md` covering Constitution `v2.0.0` governance, a prioritized Risk Register (`R-01`–`R-07`), the 4-layer Shift-Left pyramid, microservice failure-mode testing, human-led exploratory/cross-browser/mobile/Serbian localization charters, TDM & migration rules, defect SLAs & escape RCA, GDPR/PCI-DSS & observability metrics, and AI multi-agent QA governance rules.
- **Step 3 — GitHub Actions CI Quality Gate (`.github/workflows/ci.yml`):**
  - Added 4 staged CI jobs (`hygiene-and-build` → `unit-and-contract` → `integration` → `ui-e2e`) running on Node 24 (required for built-in `node:sqlite`), enforcing `.gitignore` `.agents/` & Constitution Principle I boundary guards, running all 4 test layers in order, and uploading Playwright HTML reports and failure traces (`retention-days: 14`).
- **Defect & Escape Log (`docs/DEFECT_LOG.md`) & Independent `C2` Review:**
  - Created `docs/DEFECT_LOG.md` tracking `DEF-001` through `DEF-005` with Severity, Stage Detected, Root Cause, Regression Tests, and Prevention Guards (paired with `docs/QA_STRATEGY.md`).
  - Added `.github/ISSUE_TEMPLATE/bug_report.yml` so new GitHub Issues capture structured severity, service/area, escape stage, RCA, and QE closure checklists automatically.
  - Independently reviewed the Engineering agent's `C2` (`DEF-003`) fix (`GET /api/orders/internal/:id` + authoritative `PaymentService.createSession`) and verified regression tests were added across `order-service.contract.test.ts`, `payment-service.contract.test.ts`, and `checkout-to-paid.integration.test.ts`.
- **Step 4 — Vitest Coverage Gate & OpenAPI Contract Drift Detection (2026-12-09):**
  - Synced `specs/001-bum-boxes-mvp/contracts/openapi.yaml` (`GET /api/health`, `GET /api/orders/internal/:id`, `POST /api/payments/sessions`, `StaffUser` schemas, `429` login rate-limit) and added `tests/contract/openapi-drift.contract.test.ts` + `helpers/openapi-validator.ts` (`5/5` drift tests passing), closing `DEF-005`.
  - Enabled `@vitest/coverage-v8` thresholds (`>= 85%` lines/stmts/funcs, `>= 80%` branches) in `tests/vitest.config.ts` and wired `npm run test:coverage` into `.github/workflows/ci.yml`.
  - **Shift-Left Lesson Learned:** The coverage gate immediately exposed that `services/order-service/src/validation/box-config.schema.ts` had only `9.09%` branch coverage because unit tests only targeted `catalog-service`'s copy (`73.63%` overall branches < `80%` gate). Parameterizing `tests/unit/box-config-validation.unit.test.ts` across both services and covering `pricing.service.ts` fallback/error branches raised measured coverage to **`96.96%` Statements / `96.96%` Lines / `100%` Functions / `92.30%` Branches**.
  - **Full 4-Layer Gate Verified (`71/71` tests passing):** Unit (`4` files, `28/28`), Contract API (`6` files, `34/34`, incl. Security & OpenAPI Drift), Integration (`2` files, `4/4`), UI E2E (`4` specs, `5/5`) — closing `DEF-003` (`C2`) and `DEF-005`.
- **Step 5 — GitHub CI Verification, PR Template, Resilience & A11y/Mobile QA (`feat/qe-step5-resilience-a11y`, 2026-12-09):**
  - Connected `origin` (`milicaglumicic-speedstep/Bum-boxes-platform`), pushed `main` (`c2d4753`), and verified all **4 GitHub Actions CI jobs** turned green on the first run.
  - Added `.github/pull_request_template.md` enforcing Constitution `v2.0.0` + 4-layer test evidence on every PR.
  - Added 4 microservice fault-injection tests in `tests/integration/resilience.integration.test.ts` (closing `R-04`: `catalog-service`/`auth-service`/`order-service` outages + split-brain prevention keeping payments `pending`).
  - Added WCAG 2.1 A/AA (`@axe-core/playwright`) and `375×812` mobile/Serbian UI checks in `tests/ui/a11y-mobile.spec.ts` (mitigating `R-06`).
  - **Full 4-Layer Gate Verified (`77/77` tests passing):** Unit (`28/28`), Contract API (`34/34`), Integration (`8/8`), UI E2E (`7/7`), with **`96.96%` Statements/Lines**, **`100%` Functions**, and **`92.30%` Branches**.
- **Step 6 — GitHub Ruleset Protection, PR #1 Merge & Release Readiness Sign-Off (`docs/RELEASE_READINESS.md`, 2026-12-09):**
  - Enabled active GitHub Repository Ruleset on `main` requiring Pull Requests and all 4 CI status checks; verified end-to-end by merging **PR #1** (`feat/qe-step5-resilience-a11y` → `main` @ `5243daf`).
  - Published `docs/RELEASE_READINESS.md` giving **GO FOR RELEASE** for `001-bum-boxes-mvp` (`v1.0.0-mvp`) with `4/5` defects closed (`0` S1/S2 blockers) and `DEF-004` (`C1`) formally accepted for MVP and scheduled for Feature `003` (Hybrid plan: `002` payment resume & cancel + login toggle, `003` accurate preset capacities + Structured Custom Quotes, `004` AI Gift Consultation Agent).
  - Merged **PR #2** (`docs/mvp-release-readiness` → `main` @ `309e684`), formally closing MVP `001`.

### Chapter 6: Feature `002` — Payment Resume, Unpaid Cancellation & Login Password Toggle — Completed (`PR #9`)
- **Human Exploratory Walkthrough Catch (`DEF-006`, 2026-12-10):**
  - During the manual browser walkthrough of MVP `001`, owner discovered that `ordered` orders had no payment-resume button on `/prati` and clicking *"Pokušaj ponovo"* on `/potvrda` created a duplicate order instead of retrying payment on the existing `ordered` record.
  - Logged as `DEF-006` (`S2 Critical`) in `docs/DEFECT_LOG.md` (100% caught pre-production via Exploratory QA).
- **Constitution Amendment (`v2.0.0` → `v2.1.0`, MINOR):**
  - Updated Principle III & SQLite `CHECK` constraints to allow terminal `canceled` strictly from `ordered` (`ordered → canceled`) alongside `ordered → paid → created → shipped`, and explicitly added `401` Unauthorized to Principle II & Definition of Done.
- **Specification (`specs/002-order-payment-resume-and-cancel/spec.md`):**
  - Ratified draft spec covering **US1 (P1)** Resume payment for `ordered` orders without duplicates, **US2 (P1)** Cancel unpaid `ordered` orders from both `/prati` and `/radionica/porudzbine`, and **US3 (P2)** Accessible Show/Hide password toggle on `/radionica/prijava`.
- **Technical Plan (`specs/002-order-payment-resume-and-cancel/plan.md`):**
  - Designed `GET /api/orders/internal/by-code/:trackingCode` + `trackingCode`-based payment resumption (fixing `DEF-006` without leaking numeric IDs), public `POST /api/orders/track/:trackingCode/cancel` + staff `PATCH /api/staff/orders/:id/status` (`ordered → canceled`), atomic zero-data-loss SQLite `CHECK` migration, inline confirmation UI, and canonical OpenAPI 3.1 contract (`v2.1.0`).
- **Task Breakdown (`specs/002-order-payment-resume-and-cancel/tasks.md`):**
  - Generated `29` test-first tasks (`T001`–`T029`) organized across Setup, Foundational (`v1 → v2` SQLite migration + 5-state domain), `US1` (`DEF-006` payment resume), `US2` (customer & staff cancellation), `US3` (Show/Hide password toggle), and Phase 6 (OpenAPI drift, WCAG/mobile, full 4-layer gate).
- **Pre-Implementation QA Audit (`/speckit-analyze`):**
  - `0 CRITICAL` issues; caught `1 HIGH` security gap (`F2`: staff `PATCH /api/staff/orders/:id/status` could have allowed `ordered → paid` without payment; fixed by adding `canStaffTransitionOrderStatus` to `order-state.ts`, `data-model.md`, and `tasks.md`) plus `4` refinements (`C1` `/potvrda` fallback, `E1` malformed/padded code tests, `F1` file count, `F3` OpenAPI validator sequencing).

- **Implementation & Full 4-Layer QE Gate (`/speckit-implement`, `29/29` tasks — Verified 2026-12-10):**
  - **Implemented Test-First across all 3 User Stories + Migration:** Atomic `v1 → v2` SQLite `CHECK` migration (`order-schema-migration.integration.test.ts`), `GET /api/orders/internal/by-code/:trackingCode` + `createPaymentSession` by `trackingCode` (`US1`), customer `POST /api/orders/track/:trackingCode/cancel` + staff `ordered → canceled` + `StatusStepper` canceled banner + inline `Potvrdi otkazivanje` / `Odustani` UI (`US2`), and accessible `Prikaži šifru` / `Sakrij šifru` toggle with `aria-pressed` on `/radionica/prijava` (`US3`).
  - **QE Gate Results (`93/93` passing across `20` test files):**
    - **Unit (`5` files, `32/32`):** incl. `order-state` (`5`-state + `canStaffTransitionOrderStatus`) and `payment-validation` (`createPaymentSessionSchema`).
    - **Contract API (`6` files, `38/38`):** incl. `1:1` OpenAPI `v2.1.0` drift detection (`openapi-drift.contract.test.ts`), Security probes, and internal/cancel contracts.
    - **Coverage (`@vitest/coverage-v8`):** **`97.05%` Stmts / `97.05%` Lines / `100%` Functions / `93.00%` Branches** (passing `85%/80%` gates).
    - **Integration (`4` files, `12/12`):** real 4-service HTTP cluster, `v1 → v2` SQLite forward migration, zero-duplicate payment resume, cancellation blocking payment, and resilience tests.
    - **UI E2E (`5` specs, `11/11`):** desktop Chromium + mobile `375×812` + WCAG 2.1 A/AA (`@axe-core/playwright`).
  - **Defect Closure:** `DEF-006` marked **VERIFIED & CLOSED** in `docs/DEFECT_LOG.md` (`5/6` defects closed, `0` open defects, `DEF-004` deferred to Feature `003`).
  - **Shipped (`PR #9` → `main` @ `deec7c6`, 2026-12-10):** Synced with `origin/main` (`65ccf06`) cleanly and merged with all 4 GitHub Actions CI checks green.

### Chapter 7: Feature `003` Delivery & Independent QE Cross-Review (`PR #10` + Hardening PR) — Completed
- **Feature `003` (`003-pricing-v2-custom-quotes`, `PR #10` → `main` @ `11083bd`, Closes `DEF-004` / Issue `#6`):**
  - Updated `catalog_pricing_rules` & `pricing.service.ts` to accurate capacities (`12` side / `16` center for Standard; `16` side / `25` center for Large) and rejected direct pricing/ordering on `custom` (`6–30 cm`) dimensions with `400 CUSTOM_QUOTE_REQUIRED`.
  - Built end-to-end Structured Custom Quotes (`custom_quotes` SQLite table, `requested → quoted → accepted / declined` state machine, PII-stripped `GET /api/quotes/:quoteCode`, `401`-guarded `/api/staff/quotes*`, atomic `BEGIN IMMEDIATE` `acceptAndCreateOrder` transaction, `/ponuda/zahtev`, `/ponuda/:quoteCode`, and Workshop Quotes UI).
- **Independent QE Cross-Review & Hardening (`chore/qe-003-audit-hardening`, `2026-12-10`):**
  - **Defect Caught (`DEF-007`):** Adding live `assertMatchesOpenApiResponse` checks for the 7 new custom-quote routes in `tests/contract/openapi-drift.contract.test.ts` caught missing `QuoteStatus`, `PublicCustomQuote`, and `StaffCustomQuote` definitions in `specs/003-pricing-v2-custom-quotes/contracts/openapi.yaml` (`v2.2.0`). Fixed and verified across all 4 layers.
  - **Additional Hardening Applied:** Added `services/order-service/src/services/quote.service.ts` to `tests/vitest.config.ts` `coverage.include` with expanded negative contract tests, added `/ponuda/zahtev` to WCAG 2.1 A/AA & `375×812` mobile tests (`tests/ui/a11y-mobile.spec.ts`), added inline customer confirmation (`Potvrdi odbijanje` / `Odustani`) to `Odbij ponudu` in `frontend/src/pages/QuotePage.tsx`, and untracked `frontend/tsconfig.tsbuildinfo` via `.gitignore` (`*.tsbuildinfo`).
  - **Final 4-Layer Gate (`106/106` passing across `24` test files):**
    - **Unit (`6` files, `35/35`)**, **Contract API (`7` files, `45/45` incl. `6/6` OpenAPI `v2.2.0` drift)**, **Integration (`5` files, `13/13`)**, **UI E2E (`6` specs, `13/13`)**.
    - **Measured Coverage (`@vitest/coverage-v8`, incl. `quote.service.ts`):** **`95.79%` Stmts / `95.79%` Lines / `100%` Functions / `86.45%` Branches** (`quote.service.ts`: `91.66%` Lines, `82.92%` Branches).
