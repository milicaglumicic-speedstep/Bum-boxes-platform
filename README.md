# BUM Boxes Platform

Full-stack custom exploding gift box platform (**BUM KUTIJE**) built with a **modern single-repository microservices architecture** ([Constitution v2.0.0](./.specify/memory/constitution.md)).

## Architecture

- **`/services/catalog-service`** (port `3001`, `catalog.sqlite`): BUM Kutija catalog options, sweets, and authoritative RSD pricing quotes.
- **`/services/order-service`** (port `3002`, `orders.sqlite`): Order creation, tracking, staff order management, and strict sequential lifecycle enforcement (`ordered` → `paid` → `created` → `shipped`).
- **`/services/payment-service`** (port `3003`, `payments.sqlite`): Stripe Checkout (test mode) + deterministic mock sandbox payment provider.
- **`/services/auth-service`** (port `3004`, `auth.sqlite`): Workshop staff authentication (`scrypt` + `HttpOnly` sessions).
- **`/frontend`** (port `5173`): Serbian-language Vite + React + TypeScript client storefront and workshop dashboard.
- **`/tests`**: Isolated 4-layer shift-left automated test pyramid (`unit`, `contract`, `integration`, `ui`).

## Quick Start

See [specs/001-bum-boxes-mvp/quickstart.md](./specs/001-bum-boxes-mvp/quickstart.md) and `.env.example`.

```bash
npm install
npm run dev
```

## Automated Testing Gate

The Full Journey (Beginning → MVP Release v1.0.0)

Governance Before Code (Constitution & Spec-Driven Development)

Started by ratifying a formal Engineering Constitution (v2.0.0) defining non-negotiable architectural and quality rules: isolated microservices in a single repo, strict API validation & error contracts, data/state integrity, a mandatory 4-layer testing gate, and feature-branch Git discipline.
Specified the entire MVP up front (spec → architecture plan → data model → OpenAPI contract → dependency-ordered tasks) and ran a pre-code static audit to catch contract and security gaps before merging.

Modern Microservices Architecture

Decomposed the backend into 4 independent Node.js/Express/TypeScript services (catalog, order, payment, auth) with strict database-per-service SQLite isolation and HTTP/REST-only communication—paired with a responsive React + TypeScript + Vite storefront, online card checkout (Stripe test mode + deterministic sandbox), PII-safe order tracking, and a protected workshop operations portal.

Shift-Left Quality Engineering & Non-Functional Testing

Built a balanced 77-test 4-layer pyramid plus a formal QA Strategy, Risk Register, and Defect/Escape Log:
Unit & Contract API (62 tests): Domain/pricing math, boundary validation across services, automated OpenAPI 3.1 contract drift detection, and adversarial security probes (SQLi, mass assignment, cookie flags, rate limiting, payload limits).
Multi-Service Integration (8 tests): Real 4-service HTTP + SQLite workflows plus fault-injection resilience tests proving clean 503 degradation, fail-closed auth, and zero payment/order split-brain during partial outages.
UI E2E (7 tests): Playwright end-to-end journeys covering desktop, mobile (375×812), localization, and automated WCAG 2.1 A/AA accessibility checks (axe-core).

Production CI/CD & Release Management

SUMMARY

Built a 4-stage GitHub Actions pipeline enforcing Git hygiene, microservice boundary checks (preventing illegal cross-service imports), Vitest coverage thresholds (96.96% lines / 92.30% branches / 100% functions), and all 4 test layers with downloadable Playwright/coverage artifacts.
Locked main behind a GitHub Repository Ruleset (PR + all 4 CI checks required), added structured PR and Bug Report templates, verified the workflow via real protected Pull Requests, and published a formal Release Readiness Sign-Off (v1.0.0-mvp) with a clear v2/v3 roadmap.
Caught a P0 financial bug before release: An independent QE audit caught that payment session creation trusted a client-supplied amount; we resolved it with an authenticated internal service-to-service lookup and locked it down with 3-layer tamper-rejection regression tests.
Refused to weaken a failing quality gate: Turning on our Vitest coverage gate immediately exposed a duplicate validation schema sitting at 9% branch coverage—instead of lowering thresholds, we parameterized tests across both services and lifted coverage to 96.96% lines / 92.3% branches.
Governed parallel AI-assisted engineering & QE: Ran separate Engineering and QE review tracks with strict file-ownership boundaries, independent cross-reviews, and permanent CI guards whenever a process escape occurred.
```bash
npm run test:unit
npm run test:contract
npm run test:integration
npm run test:ui
```
