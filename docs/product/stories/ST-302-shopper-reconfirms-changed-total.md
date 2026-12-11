# User Story ST-302: Shopper reconfirms a checkout total that changed

> Epic: `epic-checkout.md` · Priority: Must · Owner: product-owner

## Story

**As an** authenticated customer starting checkout on a cart whose price has moved since I last saw it
**I want** to be shown the new total and asked to explicitly confirm it
**so that** I never pay for, or reserve stock against, a price I never agreed to.

## Acceptance Criteria

```gherkin
AC-1 (happy path — price moved once, shopper confirms, checkout proceeds):
  Given the shopper starts checkout
    And the total checkout independently calculates differs from what the shopper expected
  When checkout responds
  Then no stock is reserved yet
    And the shopper is clearly shown the new total, distinguishable from what they expected
    And the shopper is given an explicit way to confirm the new total or back out
  When the shopper confirms the new total
    And the price still matches at that moment
  Then a checkout session becomes ready for payment, exactly as the immediate-success path
    And the shopper is taken to the payment step

AC-2 (price moves again while confirming):
  Given the shopper was shown a new total and confirms it
    But the price has moved again in the meantime
  When the confirmation is submitted
  Then no reservation is made
    And the shopper is shown the newest total and asked to confirm again
    And this can repeat any number of times without the shopper being stuck or charged an
      unconfirmed amount

AC-3 (shopper backs out instead of confirming):
  Given the shopper is shown a new total
  When they choose not to proceed
  Then no reservation is made
    And they are returned to their cart with nothing lost or changed

AC-4 (stale or foreign checkout session):
  Given a checkout awaiting reconfirmation no longer belongs to the shopper, or no longer exists
  When an attempt is made to confirm it
  Then the shopper is shown that their checkout could not be found or continued
    And they are directed back to their cart to start over

AC-5 (confirming when there is nothing to confirm):
  Given the shopper's checkout is not currently waiting on a reconfirmation (e.g. it already moved
    on, or already expired)
  When a confirmation is attempted anyway
  Then it is rejected
    And the shopper is shown their checkout's actual current state rather than a confusing error

AC-6 (error case — checkout service unavailable):
  Given the checkout service does not respond or returns an unexpected error while confirming
  When the shopper attempts to confirm
  Then a human-readable error message is shown with a retry action
    And no raw error code or stack trace is exposed
```

## UX Notes

States to design: the "your total has changed" screen (old vs. new total, clear confirm/back-out
actions), the repeat-mismatch case (AC-2 — must not feel like a broken loop to the shopper), the
stale/expired-session block, and error with retry. Per `epic-checkout.md`'s Dependencies & Risks,
this screen may turn out to be the *typical* first response to starting checkout rather than a rare
correction (the cart never shows a shipping-inclusive total) — design it as a normal step in the
flow, not as an alarming exception. Accessibility: the price comparison must be understandable to
assistive tech, not conveyed by strikethrough/color alone (see skill `ecommerce-accessibility`).
Link to design spec once ui-ux-designer delivers.

## Technical Notes

Filled by orchestrator/architect during decomposition — API endpoints, schema impact, affected
contexts. The story itself stays implementation-agnostic. Depends on software-architect's ruling
(epic Dependencies & Risks) on what value the frontend can send as `expectedTotal`/`confirmedTotal`
given the cart's subtotal excludes the flat shipping fee.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off, but
      each AC is written as an observable, independently verifiable outcome
- [x] Sized/decomposable in ≤ 1 iteration — one confirmation endpoint, one screen
- [ ] No unresolved *business* dependency blocks it — **blocked** until software-architect rules on
      the `expectedTotal`/shipping-fee open question (epic Dependencies & Risks); the acceptance
      criteria themselves do not need to change once that ruling lands, only the technical notes and
      test fixtures do

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
