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

```bash
npm run test:unit
npm run test:contract
npm run test:integration
npm run test:ui
```
