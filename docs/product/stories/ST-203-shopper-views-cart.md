# User Story ST-203: Shopper views their cart

> Epic: `epic-cart.md` · Priority: Must · Owner: product-owner

## Story

**As a** shopper (guest or authenticated)
**I want** to open my cart and see everything in it
**so that** I can review what I've collected before deciding what to do next.

## Acceptance Criteria

```gherkin
AC-1 (happy path — populated cart):
  Given the shopper's cart contains one or more lines
  When they open the cart view
  Then every line shows at minimum the product name, unit price, quantity, and line total
    And the cart's subtotal is displayed
    And every value shown is exactly what the cart API returned — never recalculated client-side

AC-2 (empty cart — no cart resource yet):
  Given a guest has never added anything to their cart (no cart resource exists for them yet)
  When they open the cart view
  Then an empty-state message is shown explaining the cart is empty
    And a way back to browsing products is offered
    And no error is shown despite the underlying "no cart" response

AC-3 (empty cart — all lines removed):
  Given a shopper previously had items in their cart and has since removed all of them
  When they open the cart view
  Then the same empty-state message is shown as in AC-2
    And no error is shown

AC-4 (line for a no-longer-available product):
  Given the shopper's cart contains a line for a product that was ACTIVE when added but has since
    been retired
  When they open the cart view
  Then that line is visibly marked as no longer available, distinct from the other lines
    And the line can still be removed from the cart
    And its presence does not prevent the rest of the cart from being viewed or edited

AC-5 (error case — cart service unavailable):
  Given the cart service does not respond or returns an error while loading the cart view
  When the shopper opens the cart view
  Then a human-readable error message is shown with a retry action
    And no raw error code or stack trace is exposed

AC-6 (subtotal consistency):
  Given the cart view is showing a populated cart
  When the displayed subtotal is checked against the displayed line totals
  Then the subtotal equals the sum of every displayed line total, with no discrepancy
```

## UX Notes

States to design: loading (skeleton sized to the final cart layout), empty (zero lines — covers both
AC-2 and AC-3 identically), error (with retry), populated (line list + subtotal), and the
unavailable-line treatment (AC-4) as a distinct visual state per line, not a whole-cart error.
Subtotal is a display convenience, not a final price — do not present it as a total the shopper will
be charged (checkout re-prices; that language belongs to the checkout epic, not here). Accessibility:
line items reachable and operable by keyboard, quantity/price/name announced coherently, the
unavailable marker announced as text, not conveyed by color alone (see skill
`ecommerce-accessibility`). Link to design spec once ui-ux-designer delivers.

## Technical Notes

Filled by orchestrator/architect during decomposition — API endpoints, schema impact, affected
contexts. The story itself stays implementation-agnostic.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off, but
      each AC is written as an observable, independently verifiable outcome
- [x] Sized/decomposable in ≤ 1 iteration — single read view over the existing cart-summary response
- [x] No unresolved *business* dependency blocks it — depends on the cart OpenAPI contract existing
      (tracked as an epic-level dependency, not a block on writing this story)

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
