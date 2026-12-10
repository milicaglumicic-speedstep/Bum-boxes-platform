# Quickstart & Validation Guide: Feature 003 (Preset Capacities v2 & Custom Quotes)

**Feature**: `003-pricing-v2-custom-quotes` | **Date**: 2026-12-10

## Prerequisite Before Implementation

Rebase `003-pricing-v2-custom-quotes` onto `main` once `002-order-payment-resume-and-cancel` merges:

```bash
git fetch origin
git rebase origin/main
```

## Validation Scenarios

1. **Preset Capacities (US1)**
   - `POST /api/pricing/quote` for Standard (`11×8×10 cm`, Kinder chocolate sides + center):
     `2000 + 12 × 26.25 + 16 × 26.25 = 2735 → 2750 RSD`.
   - `POST /api/pricing/quote` for Large (`15×15×12 cm`, Kinder chocolate sides + center):
     `2000 + 16 × 26.25 + 25 × 26.25 = 3076.25 → 3100 RSD`.
2. **Custom Quote Rejection on Instant Checkout (US2)**
   - `POST /api/pricing/quote` and `POST /api/orders` with `sizePreset: 'custom'` return `400 CUSTOM_QUOTE_REQUIRED`.
3. **End-to-End Custom Quote → Approved → Paid Order (US2 + US3)**
   - Customer submits custom `18×18×14 cm` box via `/ponuda/zahtev` (`POST /api/quotes` → `201`, `requested`, `QT-2026-XXXXXX`).
   - Workshop staff sign in at `/radionica/porudzbine`, open Custom Quotes, set `unitPriceRsd: 3800` + note (`PATCH /api/staff/quotes/:id/quote` → `200`, `quoted`).
   - Customer opens `/ponuda/QT-2026-XXXXXX`, clicks **Prihvati i plati** (`POST /api/quotes/:code/accept` → `201`, spawns `Order` at `3800 RSD` → `POST /api/payments/sessions` → sandbox payment → `paid`).
   - Re-accepting the same quote returns `400 INVALID_QUOTE_TRANSITION` (zero duplicate orders).
4. **Full 4-Layer Test Gate**
   ```bash
   npm run build && npm test
   ```
