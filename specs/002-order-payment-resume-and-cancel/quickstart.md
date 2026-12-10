# Quickstart & Validation Guide: Feature `002-order-payment-resume-and-cancel`

**Prerequisites**: Node.js 24 LTS, dependencies installed (`npm install`), and clean build (`npm run build`).  
**Design References**: [data-model.md](./data-model.md) | [openapi.yaml](./contracts/openapi.yaml)

---

## 1. Automated Shift-Left Verification Gate

Run all 4 layers from repository root:

```powershell
npm run build
npm run test:coverage
npm run test:integration
npm run test:ui
```

Expected:
- `test:coverage`: 100% pass across Unit + Contract API (including OpenAPI 3.1 drift and security suites) with `>= 85%` lines/statements/functions and `>= 80%` branches.
- `test:integration`: 100% pass including `ordered → canceled` inter-service checks, `trackingCode` payment resumption without duplicate orders, and resilience tests.
- `test:ui`: 100% pass across desktop, `375×812` mobile, and WCAG 2.1 A/AA (`@axe-core/playwright`) checks.

---

## 2. Manual Exploratory Smoke Scenarios (`npm run dev`)

Start all 4 microservices and Vite dev server (`http://localhost:5173`):

1. **Scenario A — Payment Failure → Retry on `/potvrda` (`DEF-006` Fix):**
   - Configure a box, submit checkout, and **Decline/Cancel** payment on `/sandbox-pay`.
   - On `/potvrda`, click **"Pokušaj ponovo"**, then **Approve** payment.
   - Verify you return to `/potvrda` with the **same** Order Tracking Code (only 1 order exists in `/radionica/porudzbine`).
2. **Scenario B — Resume Payment from `/prati`:**
   - Create an order and cancel payment once so the order remains `ordered`.
   - Open `/prati?code=<CODE>` → click **"Plati porudžbinu"** → complete payment → verify `/prati` now displays **`paid`**.
3. **Scenario C — Cancel Unpaid Order (Customer & Staff) + Protect Paid Orders:**
   - Look up an `ordered` order on `/prati`, click **"Otkaži porudžbinu"**, dismiss once (remains `ordered`), then confirm (**"Potvrdi otkazivanje"**) → status becomes **`canceled`** and payment buttons disappear.
   - Sign in on `/radionica/prijava`, filter by `ordered` / `canceled`, cancel another `ordered` order via inline confirm, and verify `paid` orders show **no** cancel action.
4. **Scenario D — Show / Hide Password Toggle (`/radionica/prijava`):**
   - Enter password, verify input starts masked (`type="password"`), click **"Prikaži šifru"** (verifying plain text + **"Sakrij šifru"**), click again to re-mask, and sign in.
