## Summary

<!-- Briefly describe what this PR changes and why. -->

- **Linked Issue / Defect:** <!-- e.g., Fixes #12, DEF-003, or Spec 001-bum-boxes-mvp -->

---

## Constitution `v2.0.0` Compliance Checklist

- [ ] **Principle I (Microservices & Isolation):** Strict DB-per-service SQLite ownership preserved; HTTP/REST-only inter-service calls; zero cross-service or `/frontend` → `/services` imports.
- [ ] **Principle II (API Validation & Contracts):** Zod payload/param validation, explicit status codes (`200`, `201`, `400`, `401`, `404`), and uniform `{ error: { code, message, details } }` envelope preserved.
- [ ] **Principle III (Order State Integrity):** Canonical sequential lifecycle `ordered → paid → created → shipped` preserved at domain and SQLite `CHECK` layers.
- [ ] **Principle IV (Shift-Left Testing Gate):** All 4 test layers + Vitest coverage thresholds + OpenAPI drift checks pass.
- [ ] **Principle V (Modular & Spec-Driven):** Modular single-responsibility code on a spec-scoped feature branch with focused commits.

---

## Automated Verification Evidence

- [ ] `npm run build` passes cleanly across all 4 services and `/frontend`
- [ ] `npm run test:coverage` passes (Unit + Contract API + Security + OpenAPI Drift + coverage thresholds)
- [ ] `npm run test:integration` passes (real multi-service HTTP + isolated SQLite)
- [ ] `npm run test:ui` passes (Playwright UI E2E + accessibility/mobile checks)

---

## QE & Documentation Updates

- [ ] Updated `docs/QA_STRATEGY.md` / `docs/DEFECT_LOG.md` / `LEARNING_BOOK.md` (if applicable)
- [ ] Verified `.agents/` remains ignored in `.gitignore` and untracked in Git
