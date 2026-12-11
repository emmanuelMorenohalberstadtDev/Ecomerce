# User Story ST-304: Shopper pays for their order successfully

> Epic: `epic-checkout.md` · Priority: Must · Owner: product-owner

## Story

**As an** authenticated customer with a checkout awaiting payment
**I want** to submit payment and see it succeed
**so that** my order is placed and paid, and I know it worked.

## Acceptance Criteria

```gherkin
AC-1 (happy path — approved):
  Given the shopper has a checkout awaiting payment, with time remaining on the payment window
  When they submit payment
    And the (simulated) payment gateway approves it
  Then the shopper is shown a clear success outcome
    And they are taken to their order confirmation
    And the order reflects that it has been paid

AC-2 (duplicate submission after already paying):
  Given the shopper's payment for this order already succeeded
  When they attempt to submit payment again (e.g. a double click, or returning to the payment
    screen after already paying)
  Then they are not charged a second time
    And they land on the same successful outcome/order confirmation as before

AC-3 (paying for an order that is no longer payable, other than by expiry — e.g. already failed)
  Given the order this checkout produced is no longer in a payable state for a reason other than the
    shopper's own successful payment (see ST-306 for the expiry-specific case)
  When the shopper attempts to submit payment
  Then the attempt is rejected
    And a human-readable message explains the order can no longer be paid
    And the shopper is directed back to their cart to start over

AC-4 (error case — payment service unavailable):
  Given the payment service does not respond or returns an unexpected error while submitting
  When the shopper attempts to pay
  Then a human-readable error message is shown with a retry action
    And the shopper is not left unsure whether they were charged
    And retrying does not risk a double charge
```

## UX Notes

States to design: the payment step itself (a single "pay now" action — no card-detail form, since
the API accepts none), in-flight/processing, success (transition to order confirmation), the
no-longer-payable block, and error with retry. Coordinate with motion-designer on the payment-success
moment (see skill `ecommerce-animation`) — this is the emotional peak of the purchase flow and
deserves a considered, calm transition (see skill `ecommerce-animation`'s "purchase-flow calm rule").
Accessibility: the outcome must be announced to assistive tech, not only shown visually (see skill
`ecommerce-accessibility`). Link to design spec once ui-ux-designer delivers.

## Technical Notes

Filled by orchestrator/architect during decomposition — API endpoints, schema impact, affected
contexts. The story itself stays implementation-agnostic. **Blocked** on the orderId hand-off open
question in `epic-checkout.md` Dependencies & Risks — the frontend cannot call
`POST /orders/{orderId}/payments` without first knowing the `orderId`. `POST .../payments` requires a
client-generated `Idempotency-Key` header (mechanism, not business rule) — AC-2's duplicate-safety
behavior is what that mechanism is for.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off, but
      each AC is written as an observable, independently verifiable outcome
- [x] Sized/decomposable in ≤ 1 iteration — one write endpoint, one screen
- [ ] No unresolved *business* dependency blocks it — **blocked** until software-architect rules on
      the orderId hand-off question (epic Dependencies & Risks)

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
