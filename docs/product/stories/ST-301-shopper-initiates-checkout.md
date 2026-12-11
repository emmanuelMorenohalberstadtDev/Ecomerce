# User Story ST-301: Shopper initiates checkout from the cart

> Epic: `epic-checkout.md` · Priority: Must · Owner: product-owner

## Story

**As an** authenticated customer with items in my cart
**I want** to start checkout
**so that** I can move toward paying for what I've collected instead of dead-ending at my cart.

## Acceptance Criteria

```gherkin
AC-1 (happy path — total already agreed, reservation made immediately):
  Given an authenticated customer's cart has one or more lines
    And the total checkout independently (re)calculates matches what the shopper expected
  When the shopper starts checkout
  Then a checkout session is created ready for payment
    And the items in that cart are reserved so a concurrent shopper cannot take the last unit
    And a payment deadline for this checkout is communicated to the shopper
    And the shopper is taken to the payment step

AC-2 (checkout requires an account):
  Given a visitor is not logged in
  When they view their cart
  Then no checkout action is available to them without first signing in or registering
    And if checkout is attempted without an account regardless, it does not silently fail — the
      shopper is clearly directed to sign in, not shown a generic error

AC-3 (nothing to check out):
  Given the authenticated customer's cart has no lines, or no cart resource exists for them yet
  When they attempt to start checkout
  Then the attempt is rejected
    And a human-readable message explains there is nothing to check out
    And the shopper is directed back to browsing or their cart

AC-4 (repeated/duplicate submission is safe):
  Given the shopper has already started checkout for their current cart (e.g. a double click, or a
    retry after a slow response)
  When the same checkout attempt is effectively repeated
  Then the shopper is not reserved or double-charged for the same cart twice
    And the shopper ends up looking at the one session their original action produced

AC-5 (error case — checkout service unavailable):
  Given the checkout service does not respond or returns an unexpected error
  When the shopper attempts to start checkout
  Then a human-readable error message is shown with a retry action
    And no raw error code or stack trace is exposed
    And the shopper's cart is left unaffected
```

## UX Notes

States to design: the checkout entry action on the cart view (disabled/absent for a guest, or
routing a guest to sign-in first — coordinate with `authentication` skill patterns already
established for `authGuard`), in-flight (busy state while checkout is starting), success (transition
to the payment step), empty-cart block, and error (inline, with retry). This story only covers the
path where the recalculated total already matches expectations — see `ST-302` for the
reconfirmation screen, and note the open Dependencies & Risks question in `epic-checkout.md` about
how often that path (rather than this one) will actually be the first thing a shopper sees.
Accessibility: the checkout action must be reachable and operable by keyboard, and the outcome
(success, blocked, error) must be announced to assistive tech (see skill `ecommerce-accessibility`).
Link to design spec once ui-ux-designer delivers.

## Technical Notes

Filled by orchestrator/architect during decomposition — API endpoints, schema impact, affected
contexts. The story itself stays implementation-agnostic. Note: `POST /checkout-sessions` requires a
client-generated `Idempotency-Key` header (mechanism, not business rule) — AC-4's duplicate-safety
behavior is what that mechanism is for.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off, but
      each AC is written as an observable, independently verifiable outcome
- [x] Sized/decomposable in ≤ 1 iteration — one write endpoint, one new screen transition
- [x] No unresolved *business* dependency blocks it — depends on the checkout OpenAPI contract
      (already exists) and the cart/order contracts being reachable (tracked as epic-level
      dependencies, not a block on writing this story)

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
