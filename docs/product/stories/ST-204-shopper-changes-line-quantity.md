# User Story ST-204: Shopper changes a cart line's quantity

> Epic: `epic-cart.md` · Priority: Must · Owner: product-owner

## Story

**As a** shopper (guest or authenticated)
**I want** to change how many of a product I have in my cart
**so that** I can correct or adjust my order without removing and re-adding the item.

## Acceptance Criteria

```gherkin
AC-1 (happy path — quantity increased):
  Given the shopper's cart contains a line for a product at quantity N (N < 99)
  When they change that line's quantity to a valid value M (1 ≤ M ≤ 99, M ≠ N)
  Then the line's quantity becomes exactly M
    And the line total and cart subtotal update to reflect the new quantity
    And the values shown come from the cart API's response, not a client-side recalculation

AC-2 (happy path — quantity decreased):
  Given the shopper's cart contains a line for a product at quantity N (N > 1)
  When they decrease that line's quantity to a valid lower value
  Then the line's quantity, line total, and subtotal update accordingly

AC-3 (lower bound):
  Given a shopper is viewing a cart line at quantity 1
  When they look for a way to decrease it further
  Then the control does not allow going below 1
    And removing the line entirely is offered as the way to go to zero (see `ST-205`)

AC-4 (upper bound):
  Given a shopper is viewing a cart line at quantity 99
  When they attempt to increase it further
  Then the control does not allow exceeding 99
    And no request that would set the quantity above 99 is sent

AC-5 (error case — line no longer exists):
  Given the shopper attempts to change a line's quantity, but that line was removed by another
    session or request in the meantime
  When the change is submitted
  Then the shopper is shown a human-readable message that the item is no longer in their cart
    And the cart view refreshes to reflect the cart's true current contents

AC-6 (error case — conflicting concurrent update):
  Given the shopper attempts to change a line's quantity, but the cart was modified concurrently by
    another request for the same identity in the meantime
  When the change is submitted
  Then the shopper is shown a human-readable message asking them to review the cart's current state
    And the cart view refreshes to reflect the cart's true current contents rather than silently
      overwriting it

AC-7 (error case — cart service unavailable):
  Given the cart service does not respond or returns an error while submitting a quantity change
  When the shopper attempts the change
  Then a human-readable error message is shown with a retry action
    And the line's displayed quantity reverts to its last known-good value rather than being left in
      an inconsistent state
```

## UX Notes

States to design: quantity control default/in-flight/error, the disabled-at-bounds treatment (AC-3,
AC-4) that is visually obvious rather than a control that silently does nothing, and the
refresh-on-conflict treatment (AC-5, AC-6) that doesn't feel like the shopper's action was ignored
without explanation. Accessibility: quantity control operable by keyboard (not drag-only), bounds and
outcome announced to assistive tech. Link to design spec once ui-ux-designer delivers.

## Technical Notes

Filled by orchestrator/architect during decomposition — API endpoints, schema impact, affected
contexts. The story itself stays implementation-agnostic.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off, but
      each AC is written as an observable, independently verifiable outcome
- [x] Sized/decomposable in ≤ 1 iteration — single control on the existing cart view, one write
      endpoint
- [x] No unresolved *business* dependency blocks it — depends on `ST-203` (cart view) existing to
      host the control, and on the cart OpenAPI contract existing (tracked as an epic-level
      dependency)

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
