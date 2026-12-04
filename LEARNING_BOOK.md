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
- [ ] **Phase 2: Specification & Planning**
  - [ ] *(Next)* Run `/speckit-specify` for Core Box Ordering & Order Tracking
  - [ ] Review user stories & acceptance criteria from a QA perspective
  - [ ] Run `/speckit-plan` to design microservices, API contracts, isolated SQLite schemas, and Vite frontend structure
  - [ ] Run `/speckit-tasks` to break the plan into testable tasks
- [ ] **Phase 3: Implementation & Shift-Left Automated Testing Gate**
  - [ ] Run `/speckit-implement` step by step
  - [ ] Verify Unit, Contract API (`200`/`201`/`400`/`404`), and Integration tests
  - [ ] Verify automated UI tests (configure box, submit order, track order)
- [ ] **Phase 4: Polish, Review & CI/CD**
  - [ ] Final QA pass and documentation update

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

1. **Move to Phase 2 (`/speckit-specify`):**
   - Define the core Custom Box Ordering & Order Tracking user journeys (Browse/Configure Box, Submit Order, `ordered → paid → created → shipped` lifecycle, Track Order).
2. **Review Acceptance Criteria (QA Lens):**
   - Check edge cases, validation rules, and microservice boundaries before running `/speckit-plan`.

---

## 5. Upcoming Chapters (To Be Filled by Antigravity)

### Chapter 2: Feature Specification (`/speckit-specify`)
- *Pending — Antigravity to summarize user journeys, acceptance criteria, and edge cases here once ratified.*

### Chapter 3: Technical Plan & Tasks (`/speckit-plan` & `/speckit-tasks`)
- *Pending — Antigravity to summarize API contracts, SQLite schema, frontend architecture, and test plan here.*

### Chapter 4: Implementation & QA Verification (`/speckit-implement`)
- *Pending — Antigravity to log implemented modules, test results, and bugs caught.*