# User Story ST-202: Shopper adds a product to the cart from the product detail page

> Epic: `epic-cart.md` · Priority: Must · Owner: product-owner

## Story

**As a** shopper (guest or authenticated)
**I want** to choose a quantity and add a product to my cart from its detail page
**so that** I can act on my interest right after deciding I want it, in the quantity I need.

## Acceptance Criteria

```gherkin
AC-1 (happy path — default quantity):
  Given a shopper is viewing an ACTIVE product's detail page
  When they add it to their cart without changing the quantity selector
  Then a cart line for that product is created (or increased, if one already exists) at quantity 1
    And the shopper is shown a clear confirmation that the item was added

AC-2 (happy path — chosen quantity):
  Given a shopper is viewing an ACTIVE product's detail page
  When they set the quantity selector to a valid value between 1 and 99 and add it to their cart
  Then the resulting line's quantity reflects exactly that chosen amount added to whatever quantity
    was already in the cart for that product
    And the quantity selector's value never exceeds 99 and never goes below 1

AC-3 (product no longer purchasable):
  Given a shopper is on a product's detail page but the product has been retired since the page
    loaded
  When they attempt to add it to their cart
  Then the add is rejected
    And a human-readable message explains the item is no longer available
    And no line for that product is added or changed

AC-4 (per-line maximum reached — capped, not rejected):
  Given the shopper's cart already contains a line for this product such that adding the selected
    quantity would push the line's total past 99
  When they add it to their cart
  Then the add succeeds
    And the line's quantity is capped at 99 (it never exceeds 99, even though the requested amount
      would have pushed it higher)
    And the shopper is shown an informational message that the maximum quantity has been reached —
      this is a successful add communicated clearly, not an error

AC-5 (error case — cart service unavailable):
  Given the cart service does not respond or returns an error
  When the shopper attempts to add the product to their cart
  Then a human-readable error message is shown with a retry action
    And no raw error code or stack trace is exposed
    And the product detail page itself remains usable

AC-6 (no account required):
  Given a guest has no account and is not logged in
  When they add a product to their cart from its detail page
  Then the add succeeds exactly as it would for a logged-in customer
    And they are not redirected to login or registration
```

## UX Notes

States to design: quantity selector (default 1, bounded 1–99, invalid entries clamped or rejected
inline rather than silently accepted), add-to-cart control default/in-flight/success/error states
consistent with `ST-201`'s treatment on the list. Accessibility: quantity selector labelled and
operable by keyboard/screen reader with its bounds announced, add-outcome announced to assistive
tech. No purchase-intent UI beyond add-to-cart belongs on this page (checkout is a later epic).
Coordinate with motion-designer on the add-to-cart feedback moment. Link to design spec once
ui-ux-designer delivers.

## Technical Notes

Filled by orchestrator/architect during decomposition — API endpoints, schema impact, affected
contexts. The story itself stays implementation-agnostic.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off, but
      each AC is written as an observable, independently verifiable outcome
- [x] Sized/decomposable in ≤ 1 iteration — one control + one selector added to an existing view,
      one write endpoint
- [x] No unresolved *business* dependency blocks it — depends on the cart OpenAPI contract existing
      (tracked as an epic-level dependency, not a block on writing this story)

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
