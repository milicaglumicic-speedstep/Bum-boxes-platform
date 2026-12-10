# Feature Specification: Order Payment Resume, Unpaid Cancellation & Login Password Toggle

**Feature Branch**: `002-order-payment-resume-and-cancel`

**Created**: 2026-12-10

**Status**: Draft

**Input**: User description: "How does an order in ordered status pay for the ordered box? Feature: login needs a button to show/hide password; orders waiting for payment need a cancel option on both the customer side and workshop side (Option 1)."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Resume Payment for an Existing Unpaid (`ordered`) Order (Priority: P1)

A customer whose order is still waiting for payment (`ordered` status)—either because their card payment failed or was canceled, or because they returned later via their Order Tracking Code—can resume and complete online payment for that **exact existing order** without creating a duplicate order.

**Why this priority**: Fixes a critical exploratory defect (`DEF-006`) where customers with `ordered` orders had no way to pay from Order Tracking and retrying payment from the confirmation page created a duplicate order, leaving the original order unpaid and orphaned.

**Independent Test**: Can be fully tested by creating an order in `ordered` status, failing/canceling payment once, then resuming payment both from the confirmation retry action and from the Order Tracking view (`/prati`), confirming that the same Order Tracking Code advances from `ordered` to `paid` and total order count remains `1`.

**Acceptance Scenarios**:

1. **Given** an order exists in `ordered` status, **When** a customer looks up its Order Tracking Code on the Order Tracking view (`/prati`), **Then** they see a clear **"Plati porudžbinu"** action allowing them to proceed directly to online payment for that existing order.
2. **Given** a customer's online payment is declined or canceled and they land on the payment result view (`/potvrda`), **When** they click **"Pokušaj ponovo"**, **Then** the system starts a new payment attempt for the **same** `ordered` order (preserving the exact same Order Tracking Code and without creating a second order).
3. **Given** a customer completes the resumed online payment, **When** payment confirmation succeeds, **Then** the existing order transitions from `ordered` to `paid` and the confirmation screen displays that same Order Tracking Code.
4. **Given** an order is already in `paid`, `created`, `shipped`, or `canceled` status, **When** anyone views it on Order Tracking or attempts to initiate payment for it, **Then** no payment action is offered and any attempt to initiate payment is rejected with a clear validation error.

---

### User Story 2 - Cancel Unpaid (`ordered`) Order from Customer & Workshop Sides (Priority: P1)

Both the customer (on the Order Tracking view) and authenticated workshop staff (on the Workshop Orders panel) can cancel an unpaid order that is still in `ordered` status—after an explicit confirmation step—moving it to the terminal `canceled` state so it is clear no payment or crafting will occur.

**Why this priority**: Unpaid orders inevitably pile up when customers change their mind or abandon checkout; giving both customers and workshop operators a safe, audited cancellation path keeps workshop queues accurate while protecting already-paid orders.

**Independent Test**: Can be fully tested by creating two `ordered` orders, canceling one from the customer tracking view (after confirming the prompt) and one from the authenticated workshop orders panel, verifying both show `canceled` status on `/prati` and cannot be paid or advanced, and verifying that paid/created/shipped orders cannot be canceled.

**Acceptance Scenarios**:

1. **Given** a customer views an `ordered` order on the Order Tracking view (`/prati`), **When** they click **"Otkaži porudžbinu"** and confirm the cancellation prompt, **Then** the order transitions `ordered` → `canceled`, payment/cancel actions disappear, and the view clearly shows the order is canceled (`canceled`).
2. **Given** an authenticated workshop staff member views an `ordered` (*Čeka plaćanje*) order in Workshop Orders (`/radionica/porudzbine`), **When** they click **"Otkaži porudžbinu"** and confirm, **Then** the order transitions `ordered` → `canceled` and the updated status is immediately visible in both the workshop panel (including via a `canceled` status filter) and on `/prati`.
3. **Given** a customer or staff member clicks **"Otkaži porudžbinu"** and dismisses/declines the confirmation prompt, **When** they return to the view, **Then** the order remains in `ordered` status unchanged.
4. **Given** an order is in `paid`, `created`, `shipped`, or already `canceled` status, **When** a customer or staff member attempts to cancel it, **Then** no cancel action is offered in the UI and any direct cancellation request is rejected with a clear validation error leaving the order status unchanged.
5. **Given** an unauthenticated visitor attempts to use the workshop cancellation action, **When** the request is sent, **Then** access is denied (`401` Unauthorized) and the order status remains unchanged.

---

### User Story 3 - Show / Hide Password Toggle on Workshop Staff Login (Priority: P2)

A workshop staff member signing in on `/radionica/prijava` can toggle password visibility between masked and plain text using an accessible Show/Hide button (`Prikaži šifru` / `Sakrij šifru`) so they can verify complex passwords before submitting.

**Why this priority**: Improves day-to-day usability and reduces accidental lockouts from login rate-limiting caused by mistyped passwords, while remaining isolated from payment/state logic.

**Independent Test**: Can be fully tested on `/radionica/prijava` by typing a password, verifying the field starts masked, clicking the Show/Hide toggle (via mouse and keyboard) to reveal and re-mask the text while inspecting `aria-pressed` and `aria-label`, and completing sign-in.

**Acceptance Scenarios**:

1. **Given** a staff member opens `/radionica/prijava`, **When** the page loads, **Then** the password input is masked by default and displays a toggle button labeled **"Prikaži šifru"** (`aria-pressed="false"`).
2. **Given** a staff member enters text into the password field, **When** they activate the **"Prikaži šifru"** button, **Then** the entered password becomes visible in plain text and the button updates to **"Sakrij šifru"** (`aria-pressed="true"`).
3. **Given** the password is currently visible, **When** the staff member activates **"Sakrij šifru"** again, **Then** the password returns to masked input (`aria-pressed="false"`).

---

### Edge Cases

- What happens if a customer clicks **"Plati porudžbinu"** after the workshop staff just canceled that order (or vice versa—clicks **"Otkaži porudžbinu"** after payment just succeeded)? The system checks authoritative order state before transitioning and rejects the stale action with a clear error message rather than leaving inconsistent state.
- What happens if a customer or staff member double-clicks **"Otkaži porudžbinu"** quickly? The first request transitions `ordered` → `canceled` and any second request attempting `canceled` → `canceled` is rejected cleanly without corrupting data.
- What happens when a customer triggers **"Otkaži porudžbinu"** on `/prati` with a tracking code that has leading/trailing spaces or lowercase letters? Tracking code normalization applies consistently before lookup and cancellation, and public cancellation still never exposes customer PII.
- What happens if a customer cancels an order that had an earlier `pending`, `failed`, or `canceled` payment attempt? The order moves cleanly to `canceled`, and no future payment session or payment confirmation can advance a `canceled` order to `paid`.
- How do the new UI controls behave on mobile (`375×812`) and with keyboard/screen-reader accessibility? All buttons (`Plati porudžbinu`, `Otkaži porudžbinu`, `Prikaži šifru` / `Sakrij šifru`, confirmation dialog) maintain zero horizontal overflow and zero critical/serious WCAG 2.1 A/AA violations.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Customers viewing an order in `ordered` status on the Order Tracking view (`/prati`) MUST be able to initiate online payment directly for that existing order without re-entering box configuration or customer details and without creating a duplicate order.
- **FR-002**: Customers returning to the payment confirmation view (`/potvrda`) after a declined or canceled payment MUST be able to retry payment for the **same** `ordered` order rather than creating a new order.
- **FR-003**: The system MUST reject any attempt to create a payment session or mark an order as paid when the order is no longer in `ordered` status (including `paid`, `created`, `shipped`, and `canceled`).
- **FR-004**: Customers viewing an `ordered` order on `/prati` MUST be able to cancel that order via an explicit confirmation step, transitioning it from `ordered` to terminal `canceled`.
- **FR-005**: Authenticated workshop staff viewing orders on `/radionica/porudzbine` MUST be able to cancel any order in `ordered` status (with explicit confirmation), filter the order list by `canceled`, and see cancellation reflected immediately on `/prati`.
- **FR-006**: The system MUST enforce Constitution `v2.1.0` Principle III so that **only** orders in `ordered` status can transition to `canceled`, `canceled` is strictly terminal (no transitions out of `canceled`), and orders in `paid`, `created`, or `shipped` status MUST reject cancellation attempts with a validation error (`400`).
- **FR-007**: Public customer order tracking and customer cancellation on `/prati` MUST continue to protect customer privacy by returning zero personal contact or delivery details (no name, phone, email, or address).
- **FR-008**: Unauthenticated attempts to perform workshop order cancellation MUST be rejected (`401` Unauthorized).
- **FR-009**: The workshop staff sign-in page (`/radionica/prijava`) MUST provide a keyboard-accessible Show/Hide password toggle button (`Prikaži šifru` / `Sakrij šifru`) with accurate `aria-pressed` and `aria-label` attributes, defaulting to masked password input on load.
- **FR-010**: All new controls and views MUST preserve Serbian Latin copy, responsive mobile (`375×812`) layout with zero horizontal overflow, and WCAG 2.1 A/AA accessibility compliance.

### Key Entities

- **Order (`orders`)**: Extended canonical lifecycle status set (`ordered`, `paid`, `created`, `shipped`, `canceled`), where `canceled` is a terminal state reachable strictly from `ordered`.
- **Payment Attempt / Session**: Linked to an existing `ordered` Order; multiple payment attempts may be initiated sequentially for the same `ordered` Order after failed/canceled attempts, but zero payment sessions or confirmations may succeed once the Order is `paid` or `canceled`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of payment retries from `/potvrda` and payment resumptions from `/prati` for an `ordered` order reuse the original Order Tracking Code and result in exactly `1` order record (zero duplicate orders created, closing `DEF-006`).
- **SC-002**: 100% of unpaid (`ordered`) cancellations from both customer (`/prati`) and authenticated workshop staff (`/radionica/porudzbine`) transition cleanly to `canceled` in under 2 seconds and block any subsequent payment or status change.
- **SC-003**: 100% of illegal cancellation attempts (for `paid`, `created`, `shipped`, or already `canceled` orders) and unauthenticated workshop cancellation attempts are rejected with zero unintended state changes.
- **SC-004**: Staff users can toggle password visibility on `/radionica/prijava` via pointer or keyboard with accurate accessible state and zero WCAG 2.1 A/AA critical/serious violations.
- **SC-005**: Automated verification across all 4 shift-left test layers (Unit, Contract API incl. OpenAPI 3.1 drift, Integration, and Playwright UI E2E incl. accessibility & mobile) achieves 100% pass rate with coverage thresholds met.

## Assumptions

- **Constitution Alignment**: Constitution amended to `v2.1.0` prior to implementation to authorize terminal `canceled` strictly from `ordered` (`ordered → canceled`) alongside `ordered → paid → created → shipped`.
- **No Self-Service Refund Flow in `002`**: Canceling an already-`paid` order (and issuing Stripe refunds) is explicitly out of scope for Feature `002`; only unpaid (`ordered`) orders may be canceled.
- **Public Tracking Code Authority**: Possession of the random, unguessable Order Tracking Code (`BUM-YYYY-XXXXXX`) on `/prati` authorizes both viewing non-PII status, resuming payment, and canceling an unpaid `ordered` order—consistent with MVP `001` self-service tracking without customer accounts.
- **Roadmap Sequencing (Option 1)**: Updated preset sweet capacities (`12` side / `16` center for Standard; `16` side / `25` center for Large) and the Structured Custom Quote Request workflow are scheduled immediately after this feature in **Feature `003` (`003-pricing-v2-custom-quotes`)**.
