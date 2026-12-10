# Feature Specification: Accurate Preset Capacities & Structured Custom Quotes

**Feature Branch**: `003-pricing-v2-custom-quotes`

**Created**: 2026-12-10

**Status**: Draft

**Related Issue**: Fixes `#6` (`DEF-004` — Custom box dimension pricing ambiguity)

**Input**: Approved post-MVP roadmap in `docs/RELEASE_READINESS.md` & `LEARNING_BOOK.md`: update Standard (`11 × 8 × 10 cm`) to `12` side sweets (`3 × 4`) and `16` center sweets, update Large (`15 × 15 × 12 cm`) to `16` side sweets (`4 × 4`) and `25` center sweets, and replace silent custom-dimension fallback pricing with a structured Custom Quote Request workflow (`requested → quoted → accepted / declined`) with workshop price approval and a 1-click customer Checkout / Pay Link.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Accurate Preset Sweet Capacities & Live Pricing (Priority: P1)

A customer configures a **Standard** (`11 × 8 × 10 cm`) or **Large** (`15 × 15 × 12 cm`) BUM
Kutija and sees an accurate live RSD price and breakdown reflecting the real physical sweet
capacities of each handmade box:
- **Standard (`11 × 8 × 10 cm`)**: `12` side sweets (`3` per side × 4 sides) and `16` center sweets.
- **Large (`15 × 15 × 12 cm`)**: `16` side sweets (`4` per side × 4 sides) and `25` center sweets.

**Why this priority**: Preset capacities directly govern real material costs and revenue on every
standard and large order.

**Independent Test**: Configure Standard and Large boxes with sweets on the sides and center,
verify that live prices and checkout totals match the `12/16` (Standard) and `16/25` (Large) sweet
counts rounded to the nearest `50 RSD`, and confirm 2D decor and cosmetics combo add-ons remain
accurate.

**Acceptance Scenarios**:

1. **Given** a customer configures a Standard BUM Kutija with sweets on sides and center, **When**
   the live quote is calculated, **Then** the system prices `12` side sweets and `16` center sweets
   plus the base box cost, rounded to the nearest `50 RSD`.
2. **Given** a customer configures a Large BUM Kutija with sweets on sides and center, **When** the
   live quote is calculated, **Then** the system prices `16` side sweets and `25` center sweets plus
   the base box cost, rounded to the nearest `50 RSD`.
3. **Given** a customer proceeds to checkout with a Standard or Large box, **When** the order is
   created, **Then** the persisted order total matches the updated `12/16` or `16/25` capacity
   pricing authoritatively.

---

### User Story 2 - Submit Custom Dimension Quote Request (Priority: P1)

When a customer selects **Custom dimensions (`6–30 cm`)** in the configurator, instead of showing a
misleading automatic price using Large sweet counts, the storefront explains that custom boxes are
priced individually by the workshop and lets the customer submit a **Custom Quote Request** with
their box configuration, custom `D × Š × V` dimensions, and contact/delivery details.

**Why this priority**: Eliminates `DEF-004` (GitHub Issue `#6`) so customers never pay an
inaccurate fallback price for unusually small or extra-large custom boxes.

**Independent Test**: Select Custom dimensions (`6–30 cm`) in the configurator, verify the instant
checkout price is replaced by the Custom Quote Request flow, submit valid contact and delivery
details, and verify a quote request is saved in `requested` status with a unique Quote Reference
Code.

**Acceptance Scenarios**:

1. **Given** a customer selects `Custom (D × Š × V)` in the configurator, **When** they enter valid
   dimensions (`6–30 cm` per side) and fillings, **Then** the live price panel indicates "Cena na
   upit (radionica potvrđuje cenu)" and the primary action becomes submitting a Custom Quote Request
   rather than instant self-checkout.
2. **Given** a customer submits a Custom Quote Request with valid box configuration and contact/
   delivery details, **When** the request is accepted, **Then** the system creates a quote record in
   `requested` status with a unique Quote Reference Code (e.g., `QT-2026-XXXXXX`) and displays a
   confirmation view with a direct link to check quote status.
3. **Given** a customer submits out-of-range dimensions (`< 6 cm` or `> 30 cm`) or incomplete
   contact/delivery details, **When** they submit the quote request, **Then** the system rejects
   the request with clear validation errors without persisting a quote record.
4. **Given** an attempt is made to place a direct instant order using `sizePreset = custom` without
   an approved custom quote, **When** submitted, **Then** the system rejects it with a clear
   validation error directing the user to the Custom Quote workflow.

---

### User Story 3 - Workshop Quote Approval & 1-Click Customer Checkout/Pay Link (Priority: P1)

Authenticated workshop staff review incoming custom quote requests in `/radionica`, inspect the
exact custom `D × Š × V` dimensions, fillings, and notes, and either set the authoritative RSD
price (transitioning `requested → quoted`) or decline the request (`requested → declined`). When
quoted, the customer opens their unique Quote Link, reviews the approved price and workshop note,
and clicks **Accept & Pay** (`quoted → accepted`), which creates a standard `Order` in `ordered`
status at the exact workshop-quoted price and immediately starts online card payment.

**Why this priority**: Completes the end-to-end custom box sales loop from quote request to paid
order without manual WhatsApp negotiation.

**Independent Test**: Sign in as workshop staff, locate a `requested` custom quote, set an
authoritative price (e.g., `3,800 RSD`) with a workshop note, open the generated Quote Link as the
customer, click **Accept & Pay**, complete sandbox card payment, and verify a standard paid order
exists at `3,800 RSD` and the quote cannot be accepted a second time.

**Acceptance Scenarios**:

1. **Given** an authenticated staff member opens the Custom Quotes section in `/radionica`, **When**
   they inspect a `requested` quote and submit a valid RSD price (positive integer, rounded or
   multiple of 50 RSD) and optional note, **Then** the quote transitions `requested → quoted`,
   stores the authoritative unit/total price, and exposes a copyable customer Quote Link.
2. **Given** an authenticated staff member cannot fulfill a `requested` custom box, **When** they
   decline it with an optional reason, **Then** the quote transitions `requested → declined` and
   cannot be quoted or accepted afterward.
3. **Given** a customer opens their Quote Link for a `quoted` request, **When** they click
   **Accept & Pay**, **Then** the quote transitions `quoted → accepted`, a linked standard `Order`
   is created in `ordered` status with the exact workshop-quoted total price, and the customer is
   redirected directly to online card payment.
4. **Given** a customer opens their Quote Link for a `quoted` request and clicks **Decline**,
   **When** confirmed, **Then** the quote transitions `quoted → declined` and no order is created.
5. **Given** an already `accepted` or `declined` quote is submitted for re-quoting or re-acceptance,
   **When** attempted, **Then** the system rejects the illegal transition with a clear validation
   error (or returns the already-created order reference idempotently if needed) without creating
   duplicate orders.
6. **Given** an unauthenticated visitor attempts to list, quote, or decline custom quotes via staff
   actions, **When** attempted, **Then** access is denied.

---

### Edge Cases

- What happens when a customer tries to accept a quote that is still in `requested` status (not yet
  priced by the workshop)? The system rejects acceptance with a clear validation error explaining
  the workshop has not yet set a price.
- What happens when workshop staff enter a price of `0`, negative, or non-integer RSD? The system
  rejects the price with a clear validation error and leaves the quote in `requested` status.
- What happens when a customer opens an unknown or malformed Quote Reference Code? The system
  displays a clear not-found or validation message without leaking other customers' quotes or PII.
- What happens when a customer clicks **Accept & Pay** twice rapidly (double-click)? The system
  prevents creating duplicate orders for the same custom quote.
- What happens when a Standard or Large order is created after the capacity update? Existing
  persisted orders retain their historical recorded prices; only new quotes and orders use `12/16`
  and `16/25`.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST update preset physical sweet capacities to:
  - **Standard (`11 × 8 × 10 cm`)**: `12` side sweets (`3` per side × 4 sides) and `16` center sweets.
  - **Large (`15 × 15 × 12 cm`)**: `16` side sweets (`4` per side × 4 sides) and `25` center sweets.
- **FR-002**: Live pricing quotes for `standard` and `large` presets MUST compute authoritative RSD
  prices using the updated `12/16` and `16/25` sweet counts, rounded to the nearest `50 RSD`, and
  MUST clearly display the sweet counts in the storefront configurator.
- **FR-003**: Instant self-pricing and direct self-checkout MUST reject `sizePreset = custom`
  without an approved custom quote, directing custom dimensions (`6–30 cm`) exclusively through the
  Custom Quote Request workflow.
- **FR-004**: Customers MUST be able to submit a Custom Quote Request containing a validated
  `custom` box configuration (`6–30 cm` dimensions, colors, mechanism, fillings, quantity, optional
  note) and validated customer contact/delivery details, creating a quote in initial status
  `requested` with a unique Quote Reference Code.
- **FR-005**: Custom quote lifecycle status MUST be strictly restricted to `requested`, `quoted`,
  `accepted`, and `declined`, allowing ONLY `requested → quoted`, `requested → declined`,
  `quoted → accepted`, and `quoted → declined`. All invalid statuses or illegal transitions MUST be
  rejected with a clear validation error.
- **FR-006**: Only authenticated workshop staff MUST be able to view all custom quote requests
  (including customer contact/delivery details), set the authoritative quoted RSD price and
  optional workshop note (`requested → quoted`), or decline a request (`requested → declined`).
- **FR-007**: Customers MUST be able to view their quote status, box configuration summary, and
  (once quoted) the workshop's authoritative price and note via their Quote Reference Code without
  exposing customer personal contact/delivery details publicly.
- **FR-008**: Customers MUST be able to accept a `quoted` custom quote (`quoted → accepted`),
  which atomically creates a single linked standard `Order` in `ordered` status using the exact
  workshop-quoted price (ignoring any client-supplied price) and immediately initiates online card
  payment.
- **FR-009**: Customers MUST be able to decline a `quoted` custom quote (`quoted → declined`)
  without creating an order.

### Key Entities *(include if feature involves data)*

- **Preset Capacity Rules**: Updated authoritative sweet-count rules (`standard_side_count = 12`,
  `standard_center_count = 16`, `large_side_count = 16`, `large_center_count = 25`).
- **Custom Quote (`CustomQuote`)**: Represents a custom-dimension box pricing request with unique
  `quoteCode` (e.g., `QT-2026-XXXXXX`), canonical status (`requested`, `quoted`, `accepted`,
  `declined`), validated custom `BoxConfiguration`, customer contact/delivery details, workshop
  authoritative `quotedUnitPriceRsd` and `quotedTotalPriceRsd` (nullable until `quoted`), optional
  `workshopNote`, linked `orderId` / `trackingCode` (nullable until `accepted`), and timestamps.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of Standard (`12/16`) and Large (`16/25`) quotes and orders calculate exact
  expected RSD totals matching the updated physical sweet capacities.
- **SC-002**: 100% of direct instant-order attempts with `sizePreset = custom` (without an approved
  quote) are rejected with clear guidance to use the Custom Quote Request flow.
- **SC-003**: A customer can submit a Custom Quote Request in under 2 minutes, workshop staff can
  price and approve it in under 1 minute, and the customer can accept and complete sandbox card
  payment via the 1-click Quote Link in under 1 minute.
- **SC-004**: 100% of illegal quote status transitions (e.g., accepting a `requested` or `declined`
  quote, re-quoting an `accepted` quote) and unauthenticated staff quote actions are blocked with
  zero duplicate orders created.
- **SC-005**: Automated verification confirms 100% pass rate across all 4 shift-left test layers
  (unit, contract, multi-service integration, and Playwright UI E2E).

## Assumptions

- **Existing Orders Preserved**: Updating preset sweet capacities affects only new quotes and new
  orders; already-persisted orders in `orders.sqlite` keep their recorded prices.
- **Quote Delivery Channel**: Automated email/SMS delivery of the Quote Link remains out of scope
  for Feature `003`; both the customer confirmation view and the workshop dashboard display the
  copyable Quote Link (`/ponuda/:quoteCode`) directly.
- **Price Unit**: Workshop staff enter the total (or per-unit) authoritative price in whole RSD
  (`>= 500 RSD`), and the system multiplies by `quantity` (or stores unit + total cleanly) before
  creating the linked `Order`.
- **Base Compatibility**: Feature `003` builds on top of Constitution `v2.1.0` and Feature `002`
  (`002-order-payment-resume-and-cancel`), so any order spawned from an accepted custom quote
  inherits `ordered → paid → created → shipped` and unpaid cancellation (`ordered → canceled`).
