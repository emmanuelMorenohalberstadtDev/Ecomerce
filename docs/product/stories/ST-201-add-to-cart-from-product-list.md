# User Story ST-201: Shopper adds a product to the cart from the product list

> Epic: `epic-cart.md` · Priority: Must · Owner: product-owner

## Story

**As a** shopper (guest or authenticated)
**I want** to add a product to my cart directly from the product list
**so that** I can start collecting what I want to buy without opening each product's detail page.

## Acceptance Criteria

```gherkin
AC-1 (happy path — first add creates the cart):
  Given an ACTIVE product is shown on the product list
    And the shopper has no cart yet
  When the shopper adds that product to their cart
  Then a cart is created containing one line for that product at quantity 1
    And the shopper is shown a clear confirmation that the item was added
    And the shopper remains on the product list (no forced navigation to the cart)

AC-2 (happy path — adding again increases quantity):
  Given the shopper's cart already contains a line for a product at quantity N (N < 99)
  When the shopper adds that same product again from the list
  Then the line's quantity becomes N + 1
    And no second line for the same product is created

AC-3 (product no longer purchasable):
  Given a product was ACTIVE when the list loaded but has since been retired or no longer exists
  When the shopper attempts to add it to their cart
  Then the add is rejected
    And a human-readable message explains the item is no longer available
    And no line for that product is added or changed

AC-4 (per-line maximum reached — capped, not rejected):
  Given the shopper's cart already contains a line for a product at quantity 99, or at a quantity
    such that adding one more would exceed 99
  When the shopper adds that product again
  Then the add succeeds
    And the line's quantity is capped at 99 (it never exceeds 99, regardless of how many times the
      shopper adds)
    And the shopper is shown an informational message that the maximum quantity has been reached —
      this is a successful add communicated clearly, not an error

AC-5 (error case — cart service unavailable):
  Given the cart service does not respond or returns an error
  When the shopper attempts to add a product to their cart
  Then a human-readable error message is shown with a retry action
    And no raw error code or stack trace is exposed
    And the product list itself remains usable

AC-6 (no account required):
  Given a guest has no account and is not logged in
  When they add a product to their cart from the list
  Then the add succeeds exactly as it would for a logged-in customer
    And they are not redirected to login or registration
```

## UX Notes

States to design: default (add-to-cart control on the product card), in-flight (control shows a busy
state while the request is outstanding, without blocking the rest of the list), success confirmation
(brief, non-blocking — does not navigate away from the list), error (inline, non-blocking, with
retry). Accessibility: the add action must be reachable and operable by keyboard from the card, and
the success/error outcome must be announced to assistive tech, not only shown visually (see skill
`ecommerce-accessibility`). Coordinate with motion-designer on the add-to-cart feedback moment (see
skill `ecommerce-animation`). Link to design spec once ui-ux-designer delivers.

## Technical Notes

Filled by orchestrator/architect during decomposition — API endpoints, schema impact, affected
contexts. The story itself stays implementation-agnostic.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off, but
      each AC is written as an observable, independently verifiable outcome
- [x] Sized/decomposable in ≤ 1 iteration — single control added to an existing view, one write
      endpoint
- [x] No unresolved *business* dependency blocks it — depends on the cart OpenAPI contract existing
      (tracked as an epic-level dependency, not a block on writing this story)

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
