<!--
Sync Impact Report
- Version change: 1.0.0 → 2.0.0 (MAJOR: architectural shift to microservices, redefined order states, expanded shift-left testing gate)
- Modified principles:
  - I. Strict Monorepo Separation → I. Modern Microservices Architecture (Single Repository)
  - II. API Validation & Contract Consistency (updated to apply across all microservices)
  - III. Explicit Order State Integrity (states redefined: pending/in_production/shipped → ordered/paid/created/shipped)
  - IV. Automated Testing Gate (NON-NEGOTIABLE) → IV. Shift-Left Automated Testing Gate (NON-NEGOTIABLE) (expanded to mandate Unit, Contract API, Integration, and UI tests)
  - V. Modular Code & Spec-Driven Git Workflow (unchanged)
- Modified sections:
  - Technology Stack & Architecture Constraints (updated layout to /services/<service-name>, /frontend, /tests and updated SQLite CHECK constraint)
  - Development Workflow & Quality Gates (updated Definition of Done for microservices, new states, and full shift-left testing pyramid)
  - Governance (updated compliance review checklist)
- Added sections: None
- Removed sections: None
- Follow-up TODOs: None
-->

# bum-boxes-platform Constitution

## Core Principles

### I. Modern Microservices Architecture (Single Repository)

The platform MUST be designed as a modern microservices architecture hosted within a single Git
repository. Each domain capability MUST be isolated in its own independently runnable service under
`/services/<service-name>` (Node.js/Express with its own isolated SQLite database), alongside
`/frontend` (JavaScript/TypeScript with Vite) and `/tests`. Services MUST NOT share a database,
access another service's SQLite file directly, or import another service's internal modules; all
service-to-service and frontend-to-service communication MUST pass exclusively through documented
HTTP/REST APIs.

**Rationale**: Decoupled services with database-per-service ownership mirror modern production
architecture, prevent tight coupling, and allow each domain to evolve and scale independently
while keeping cross-service contracts and tooling manageable inside one repository.

### II. API Validation & Contract Consistency

Every microservice endpoint MUST validate all incoming request payloads, route parameters, and
query parameters before executing business logic or writing to SQLite. Endpoints MUST return
explicit, semantically accurate HTTP status codes (`200` OK, `201` Created, `400` Bad Request,
`404` Not Found) and MUST emit a consistent JSON error response structure across all error paths
and services.

**Rationale**: Defensive input validation protects data integrity across service boundaries,
prevents silent failures, and gives the frontend and sibling microservices predictable contracts
for error handling.

### III. Explicit Order State Integrity

Order lifecycle status MUST be restricted to the canonical ordered sequence of states: `ordered`,
`paid`, `created`, and `shipped` (`ordered` → `paid` → `created` → `shipped`). Any request
attempting to create or update an order with an unrecognized status or an invalid state transition
MUST be rejected with HTTP `400` and a descriptive JSON error response before database persistence.

**Rationale**: Enforcing a closed, sequential state machine guarantees reliable order tracking from
checkout through fulfillment and prevents inconsistent or corrupted order records.

### IV. Shift-Left Automated Testing Gate (NON-NEGOTIABLE)

Quality MUST be shifted left through a mandatory, multi-layer automated testing pyramid covering
every feature before completion:
- **Unit Tests**: Fast, isolated tests covering domain business logic, input validators, and order
  state transition rules inside each service and frontend module.
- **Contract API Tests**: Automated contract tests for every microservice endpoint verifying
  request/response schemas, status codes (`200`, `201`, `400`, `404`), and uniform JSON error
  envelopes.
- **Integration Tests**: Automated tests verifying real service-to-SQLite persistence and
  service-to-service HTTP workflows.
- **UI Tests**: Automated end-to-end UI tests covering core client journeys (browsing and
  configuring custom boxes, submitting an order, and tracking order status).

No feature, enhancement, or bug fix is complete until all relevant unit, contract API, integration,
and UI tests are implemented and passing.

**Rationale**: Shifting testing left catches logic and contract defects immediately at the lowest
cost, prevents breaking changes between microservices, and verifies complete customer journeys
before merge.

### V. Modular Code & Spec-Driven Git Workflow

All application and test code MUST be modular, single-responsibility, and readable, avoiding
monolithic files, duplicated logic, or unclear abstractions. All development MUST occur on
dedicated feature branches aligned to a specification, using small, focused, and clearly written
commits.

**Rationale**: Modular structure lowers maintenance cost and simplifies code review, while
spec-scoped branches keep change history traceable and reversible.

## Technology Stack & Architecture Constraints

- **Repository & Service Layout**:
  - `/services/<service-name>`: Independently runnable Node.js/Express microservices, each owning
    its own routes, business logic, validation, and isolated SQLite database (no shared DB access).
  - `/frontend`: Client web application for browsing custom boxes, configuring box options,
    placing orders, and viewing order status. Built with JavaScript/TypeScript and Vite.
  - `/tests`: Automated verification suites organized by layer (unit, contract API, integration,
    and UI tests) and kept isolated from production runtime code.
- **API & Data Standards**:
  - Request and response bodies across all services MUST use JSON (`application/json`).
  - Successful reads and updates MUST return `200`; successful resource creation (e.g., new orders)
    MUST return `201`; invalid inputs or illegal order states/transitions MUST return `400`; missing
    resources (e.g., unknown order ID) MUST return `404`.
  - Error responses MUST follow one uniform JSON envelope (e.g., `{ "error": { "code", "message",
    "details" } }`) across all microservices and centralized error-handling middleware.
  - Persisted order status values MUST be constrained at both the validation layer and the SQLite
    schema level (`CHECK (status IN ('ordered', 'paid', 'created', 'shipped'))`).

## Development Workflow & Quality Gates

- **Branching & Commits**:
  - Every specification MUST be implemented on its own feature branch rather than directly on the
    default branch.
  - Commits MUST be focused on a single logical change with clear, imperative commit messages.
- **Definition of Done**:
  1. Microservice boundaries (database-per-service, HTTP-only inter-service communication, and
     separation from `/frontend` and `/tests`) are strictly preserved.
  2. All new or modified microservice endpoints validate inputs, return accurate status codes
     (`200`, `201`, `400`, `404`), and conform to the JSON error contract.
  3. Order status mutations enforce the `ordered` → `paid` → `created` → `shipped` lifecycle.
  4. Automated unit tests cover core business logic, validators, and state transitions.
  5. Automated contract API tests cover valid requests and `400`/`404` error paths for every
     affected endpoint.
  6. Automated integration tests verify service-to-database and inter-service flows.
  7. Automated UI tests cover affected core journeys (browsing/configuring boxes, submitting an
     order, tracking an order).
  8. The full automated test suite passes without regressions.
- **Code Review**: Pull requests MUST be checked for readability, modularity, adherence to
  microservice boundaries, and passing test evidence across all testing layers before merging.

## Governance

- **Supremacy**: This constitution supersedes all conflicting informal practices within
  `bum-boxes-platform`. Specifications, implementation plans, task lists, and pull requests MUST
  verify compliance with these principles.
- **Amendment Procedure**: Changes to this constitution MUST be proposed in a pull request updating
  `.specify/memory/constitution.md`, including a clear rationale for the change, review of impact on
  active specs or code, and an update to the version and `Last Amended` date.
- **Versioning Policy**: This document follows Semantic Versioning (`MAJOR.MINOR.PATCH`):
  - `MAJOR`: Backward-incompatible governance changes, principle removals, or fundamental stack or
    contract redefinitions.
  - `MINOR`: Addition of a new principle or section, or materially expanded requirements.
  - `PATCH`: Clarifications, wording refinements, or typo fixes that do not alter obligations.
- **Compliance Review**: Every feature plan and code review MUST include an explicit constitution
  check confirming microservice boundaries, payload validation, order state integrity, and passing
  shift-left automated test gates (unit, contract API, integration, and UI).

**Version**: 2.0.0 | **Ratified**: 2026-12-03 | **Last Amended**: 2026-12-04
