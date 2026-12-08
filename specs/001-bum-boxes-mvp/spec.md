# Feature Specification: BUM Boxes Platform MVP

**Feature Branch**: `001-bum-boxes-mvp`

**Created**: 2026-12-04

**Status**: Draft

**Input**: User description: "Build the MVP for bum-boxes-platform: this was previous version https://milicaglumicic-speedstep.github.io/Bum_kutije/, look at it and built it to have functions like this, but with our constitution. we will not have whatsup message ordering but real ordering and payment. anni suggestions?"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Explore Brand & Configure Custom BUM Box (Priority: P1)

A customer visits the BUM Kutije storefront to learn how the handmade exploding gift box works,
see occasion inspiration (Gender Reveal, Birthdays & Coming-of-Age, New Year, Farewells), and
configure a personalized BUM Kutija step by step—choosing box size, color scheme, internal surprise
mechanism, inner-side fillings, center gift under the lid, quantity, and optional dedication note—
while seeing a live calculated price in RSD update as they make selections.

**Why this priority**: Discovering the product and customizing a gift box is the core value
proposition carried forward from the previous storefront and the entry point for every purchase.

**Independent Test**: Can be fully tested by opening the storefront, navigating to the configurator,
selecting every combination of size (preset and custom dimensions), colors, mechanism, side filling,
center gift, and quantity, and verifying that the live configuration summary and RSD price update
accurately and invalid inputs are blocked with clear feedback.

**Acceptance Scenarios**:

1. **Given** a visitor lands on the storefront home view, **When** they review the product showcase
   and choose to configure a BUM Kutija, **Then** they see the interactive box configurator with
   all five configuration steps, quantity selection, and a live price display.
2. **Given** a customer is configuring a BUM Kutija, **When** they choose Standard (`11 × 8 × 10 cm`),
   Large (`15 × 15 × 12 cm`), or Custom dimensions (`6–30 cm` per side), pick 1 or 2 colors,
   select an internal mechanism (Pop-Up Cubes, Flying Butterflies, or Combo), choose inner-side
   fillings (Sweets or 2D Decor/Photos), and choose a center gift (Sweets, Natural Cosmetics Combo,
   or Personalized Gift), **Then** conditional fields appear for each selection and the displayed
   price updates immediately to reflect the selected options and quantity.
3. **Given** a customer enters an out-of-range custom dimension (below 6 cm or above 30 cm), leaves a
   required color or custom description blank, or sets quantity below 1, **When** they attempt to
   proceed to checkout, **Then** the system prevents submission and highlights clear validation
   messages on each invalid field.

---

### User Story 2 - Place Order & Complete Online Payment (Priority: P1)

Instead of redirecting the customer to a manual WhatsApp chat, the customer proceeds from their
configured box to a real checkout flow where they review their item summary and total price, enter
their contact and delivery details (creating an order in `ordered` status), complete online card
payment through a third-party payment provider in sandbox/test mode (advancing the order to `paid`
status), and immediately receive a confirmed order with a unique tracking code.

**Why this priority**: Replacing manual WhatsApp inquiries with structured online ordering and
verified card payment is the primary business goal of this MVP.

**Independent Test**: Can be fully tested by completing a box configuration, entering valid customer
and delivery details, completing a sandbox/test card payment, and verifying that the order starts in
`ordered` status, transitions to `paid` upon payment confirmation, and displays a unique order
tracking code on the confirmation screen.

**Acceptance Scenarios**:

1. **Given** a customer has a valid box configuration, **When** they enter required contact and
   delivery details (full name, phone number, email address, delivery address, city/postal code)
   and submit checkout, **Then** the system creates the order in `ordered` status with a unique
   Order Tracking Code and redirects the customer to complete online card payment.
2. **Given** a customer completes online payment through the payment provider for an `ordered`
   order, **When** payment confirmation is verified, **Then** the order advances sequentially from
   `ordered` to `paid`, and the customer sees a confirmation screen with their Order Tracking Code
   and complete order summary.
3. **Given** a customer is on the checkout step, **When** they submit missing or malformed contact
   or delivery details, **Then** the system rejects the submission before creating an order or
   initiating payment and presents clear, actionable error messages.
4. **Given** a customer's card payment is declined, fails, or is canceled at the payment provider,
   **When** control returns to the storefront, **Then** the order does NOT advance to `paid` (it
   remains in `ordered` status with an unpaid/failed payment record) and the customer is clearly
   informed so they can retry payment without losing their box configuration.

---

### User Story 3 - Track Order Status (Priority: P2)

A customer who has placed an order visits the Order Tracking view, enters their unique Order
Tracking Code, and views the current fulfillment status across the canonical four-stage sequence
(`ordered` → `paid` → `created` → `shipped`), along with their configured box summary and order
timestamps.

**Why this priority**: Self-service order tracking eliminates manual status inquiries and fulfills
the platform's core order-tracking promise.

**Independent Test**: Can be fully tested by taking a tracking code from a created order, entering
it on the tracking view, verifying the displayed status (`ordered`, `paid`, `created`, or `shipped`)
and box summary, and confirming that an unknown tracking code displays a clear not-found message.

**Acceptance Scenarios**:

1. **Given** an order exists in `ordered`, `paid`, `created`, or `shipped` status, **When** the
   customer enters its Order Tracking Code on the tracking view, **Then** the system displays the
   current status, visual progress through the four stages (`ordered` → `paid` → `created` →
   `shipped`), box configuration summary, total price, and last-updated timestamp without exposing
   personal contact/delivery details.
2. **Given** a customer enters a tracking code that does not match any order, **When** they submit
   the lookup, **Then** the system displays a clear "order not found" message without revealing any
   information about other orders.
3. **Given** a customer submits an empty or malformed tracking code, **When** they trigger the lookup,
   **Then** the system displays a clear validation message prompting for a valid tracking code.

---

### User Story 4 - Staff Authentication & Workshop Order Management (Priority: P2)

Workshop staff sign in with their staff account credentials to access a protected Workshop Orders
view, where they inspect submitted orders (custom box specifications, customer delivery details,
and payment status) and advance each paid order strictly along the canonical sequential lifecycle
(`ordered` → `paid` → `created` → `shipped`) so customers see accurate progress.

**Why this priority**: Protected staff operations ensure only authorized workshop personnel can
view customer personal data and advance orders through crafting (`created`) and shipping
(`shipped`).

**Independent Test**: Can be fully tested by confirming unauthenticated visitors cannot access
workshop orders or change statuses, signing in with valid staff credentials, viewing a paid order's
full details, advancing its status from `paid` to `created` and then `shipped`, verifying invalid
or skipped transitions are rejected, signing out, and confirming the customer tracking view
reflects each change immediately.

**Acceptance Scenarios**:

1. **Given** an unauthenticated visitor attempts to view workshop orders or update an order status,
   **When** they access the workshop view or submit a status change, **Then** access is denied and
   they are prompted to sign in with staff credentials.
2. **Given** a staff member signs in with valid credentials, **When** they open the Workshop Orders
   view, **Then** they see the list of orders with tracking code, customer name, delivery details,
   configuration summary, total price, payment status, and current order status.
3. **Given** an authenticated staff member views an order in `paid` status, **When** they advance
   its status to `created` and later from `created` to `shipped`, **Then** each transition is
   persisted and immediately visible when the customer checks their tracking code.
4. **Given** an authenticated staff member attempts to assign an unsupported status value or skip/
   reverse a transition (e.g., `ordered` → `shipped`, `paid` → `shipped`, or `shipped` → `created`),
   **When** the update is submitted, **Then** the system rejects the request with a clear validation
   error and leaves the existing order status unchanged.
5. **Given** an authenticated staff member signs out, **When** they attempt to revisit workshop
   orders, **Then** their session is terminated and they must sign in again.

---

### Edge Cases

- What happens when a customer selects "Custom" box dimensions and enters non-numeric values,
  negative numbers, decimals, or dimensions outside the `6–30 cm` range? The system rejects the
  input with a clear range validation message and prevents checkout.
- What happens when a customer selects "2 colors" and fills only the first color field, or chooses
  "2D Decor/Photos" or "Personalized Gift" without providing a description? The system requires
  the conditional field to be completed before checkout rather than silently substituting generic
  placeholder text.
- What happens when a customer changes a selection that affects price (e.g., switches from Standard
  to Large, or from Sweets to Natural Cosmetics Combo) after reaching checkout? The total price
  recalculates authoritatively so the charged amount always matches the final configuration.
- What happens when the payment provider sends a duplicate confirmation for an order already in
  `paid` status? The system handles confirmation idempotently without creating duplicate orders or
  triggering an invalid transition error.
- What happens when an attempt is made to skip states (e.g., `ordered` → `created` or `paid` →
  `shipped`) or move backward (e.g., `shipped` → `created`)? The system strictly rejects the
  illegal transition with a clear validation error.
- What happens when a customer looks up a tracking code with leading/trailing spaces or different
  letter casing? The system normalizes whitespace and casing before lookup so valid codes are found.
- What happens when a staff member enters wrong login credentials or tries to update an order that
  does not exist? Invalid login returns a generic authentication error without revealing whether an
  account exists, and updating a missing order returns a clear not-found error without modifying
  other records.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The storefront MUST present the BUM Kutije brand showcase (how the exploding box
  works, occasion highlights, and visual preview) and offer product configuration exclusively for
  the **BUM Kutija** product in this MVP (Punch Rođendanska Torta is out of scope for MVP).
- **FR-002**: The BUM Kutija configurator MUST allow customers to select:
  - Box size: Standard (`11 × 8 × 10 cm`), Large (`15 × 15 × 12 cm`), or Custom dimensions
    (`6–30 cm` for length, width, and height).
  - Color scheme: Single color (1 required color) or Two colors (2 required colors: base and
    lid/inner accents), with optional quick-select color suggestions alongside custom color entry.
  - Internal surprise mechanism: Pop-Up Cubes, Flying Butterflies, or Combo (Pop-Up Cubes +
    Butterflies).
  - Inner-side filling: Sweets (Kinder Chocolate, Kinder Bueno, Ferrero Rocher, Raffaello, or
    Giotto) OR 2D Decor/Photos/Messages (with required custom description).
  - Center gift under the lid: Sweets (same 5 choices), Natural Cosmetics Combo (handmade soap,
    deodorant stick, lip balm), or Personalized Custom Gift (with required custom description).
  - Quantity (whole number, minimum 1) and optional dedication/delivery note.
- **FR-003**: The system MUST calculate and display the live price in RSD as the customer configures
  their box, and MUST recalculate and verify the authoritative total price when an order is
  submitted so client-side tampering cannot alter the charged total.
- **FR-004**: The system MUST validate all order configuration, customer contact, and delivery
  address inputs before creating an order or initiating payment, rejecting invalid or incomplete
  submissions with clear, consistent error feedback.
- **FR-005**: The system MUST replace WhatsApp-based ordering with an integrated online checkout
  and card payment flow backed by a third-party payment provider operating in sandbox/test mode.
  Card details MUST be handled by the payment provider rather than stored by the platform.
- **FR-006**: Upon valid checkout submission, the system MUST persist the order in initial status
  `ordered` with a unique human-readable Order Tracking Code. Upon verified payment confirmation,
  the system MUST advance the order from `ordered` to `paid`, record the payment reference, and
  display an order confirmation summary containing the tracking code.
- **FR-007**: If payment fails, is declined, or is canceled, the system MUST NOT advance the order
  to `paid` and MUST allow the customer to retry payment with clear error feedback.
- **FR-008**: Customers MUST be able to look up an order by its Order Tracking Code and view its
  current status (`ordered`, `paid`, `created`, or `shipped`), box configuration summary, total
  price, and timestamps, while receiving a clear not-found message for unknown codes.
- **FR-009**: The system MUST strictly enforce the canonical sequential order status lifecycle
  (`ordered` → `paid` → `created` → `shipped`) and reject any unrecognized status or out-of-order
  transition with a clear validation error.
- **FR-010**: The system MUST provide staff account authentication (sign-in and sign-out with
  session management) so that only authenticated workshop staff can view the list of customer orders
  or advance order statuses (`paid` → `created` → `shipped`).
- **FR-011**: The storefront MUST support clear navigation between Home/Showcase, Box Configurator,
  Order Tracking, and Staff Sign-In / Workshop Orders, preserving the dark-luxury gold-accent visual
  identity of BUM Kutije in Serbian.

### Key Entities *(include if feature involves data)*

- **Box Configuration**: Represents a customer's customized BUM Kutija selection, including size
  preset or custom dimensions (`length_cm`, `width_cm`, `height_cm`), color mode and color values,
  internal mechanism, inner-side filling type and selection/description, center-gift type and
  selection/description, optional dedication note, quantity, and calculated unit/line price in RSD.
- **Order**: Represents a customer purchase, including a unique Order Tracking Code, customer
  contact details (full name, phone, email), delivery address (street, city, postal code),
  associated Box Configuration, authoritative total price in RSD, canonical sequential lifecycle
  status (`ordered` → `paid` → `created` → `shipped`), and creation/update timestamps.
- **Payment Transaction**: Represents the online payment attempt and confirmation for an Order,
  including external provider session identifier, payment status (`pending`, `paid`, `failed`,
  `canceled`), provider reference, amount in RSD, and timestamps.
- **Catalog Option / Pricing Rule**: Represents the available sweets, base box pricing, filling
  quantities/add-ons (e.g., 2D decor, natural cosmetics combo), and rounding rules (nearest 50 RSD)
  used to compute authoritative prices.
- **Staff Account**: Represents an authorized workshop operator with unique login identifier
  (email), securely stored credential hash, display name, and active session capability for
  managing orders.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A first-time customer can browse the storefront, configure a custom BUM Kutija, and
  complete checkout and sandbox card payment in under 3 minutes without needing external messaging
  apps.
- **SC-002**: 100% of invalid configuration, checkout, authentication, or illegal state-transition
  submissions are rejected with clear user-facing validation or authorization feedback and zero
  invalid records persisted.
- **SC-003**: 100% of paid orders immediately display a unique Order Tracking Code that successfully
  resolves on the Order Tracking view within 2 seconds of confirmation with status `paid`.
- **SC-004**: Sequential status updates made by authenticated workshop staff (`paid` → `created` →
  `shipped`) are reflected on the customer Order Tracking view immediately upon refresh with zero
  discrepancy.
- **SC-005**: 100% of unauthenticated attempts to view workshop orders or update order statuses are
  blocked.
- **SC-006**: Automated verification confirms 100% pass rate across all unit, contract, integration,
  and UI tests covering core customer journeys and staff order-management workflows.

## Assumptions

- **Language & Currency**: Primary storefront UI language is Serbian (Latin script), matching the
  existing BUM Kutije brand, and all prices are calculated and displayed in Serbian Dinars (RSD),
  rounded to the nearest 50 RSD as in the previous site's pricing engine.
- **Pricing Baseline**: The previous site's underlying BUM Kutija pricing model (base box 2,000 RSD,
  size-based sweet counts for sides and center, +250 RSD for 2D decor, +1,900 RSD for Natural
  Cosmetics Combo, rounded to 50 RSD) serves as the starting pricing baseline for the MVP and can
  be adjusted later.
- **Product Scope**: Only **BUM Kutija** is included in this MVP; **Punch Rođendanska Torta** is
  deferred to a future feature specification.
- **Payment Sandbox Mode**: Online card payments operate in the third-party payment provider's
  sandbox/test mode during MVP development and automated testing, with real live keys configured
  only at production launch.
- **Staff Provisioning**: Initial workshop staff account(s) are provisioned via seed/setup
  configuration rather than public self-registration, preventing unauthorized visitors from
  registering as staff.
- **Single-Item Checkout Default**: Customers configure a BUM Kutija (with quantity >= 1) and
  proceed directly to checkout; a multi-item persistent shopping cart across different box
  configurations is out of scope for MVP.
- **Email/SMS Notifications**: Automated email or SMS notifications on order confirmation or status
  change are out of scope for MVP; customers receive their Order Tracking Code directly on the
  confirmation screen.
- **Visual Assets**: The storefront preserves the dark purple-black and champagne-gold luxury
  aesthetic of the previous site and removes legacy broken assets (such as the missing chatbot
  script).
