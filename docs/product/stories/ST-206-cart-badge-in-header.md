# User Story ST-206: Cart badge in the header shows item count

> Epic: `epic-cart.md` · Priority: Should · Owner: product-owner

## Story

**As a** shopper (guest or authenticated)
**I want** to see how many items are in my cart from anywhere on the site
**so that** I have a persistent confirmation of what I've collected without opening the cart.

## Acceptance Criteria

```gherkin
AC-1 (happy path — badge reflects total items):
  Given the shopper's cart contains one or more lines with a combined total of N items across all
    lines (sum of quantities, not number of distinct lines)
  When any page is loaded or the header is visible
  Then the badge displays N

AC-2 (empty or no cart):
  Given the shopper has no cart, or a cart with zero lines
  When any page is loaded
  Then the badge shows no count (a defined "nothing in cart" state, not a "0" that reads like an
    error and not a blank/missing badge that reads as broken)

AC-3 (badge updates after a mutation, without reload):
  Given the shopper adds an item, changes a line's quantity, or removes a line from anywhere in the
    app (per `ST-201`, `ST-202`, `ST-204`, `ST-205`)
  When that mutation completes successfully
  Then the badge updates to the new total item count without the shopper reloading the page

AC-4 (badge is server-derived, not independently guessed):
  Given the cart's true item count as returned by the cart API
  When the badge is displayed at any point
  Then the badge's number matches that server-returned total exactly — it is never a client-side
    counter that can drift from the cart's actual contents

AC-5 (error case — count cannot be determined):
  Given the initial cart fetch that would populate the badge fails (network error or service
    unavailable)
  When the page loads
  Then the badge shows the "nothing in cart" state from AC-2 rather than a stale or incorrect number
    And the rest of the header and site navigation remain usable regardless of this failure
```

## UX Notes

States to design: badge with a count, badge with no count (AC-2/AC-5 — must be visually distinct
from "count is zero" vs. "count unknown" only if the design calls for that distinction; otherwise one
shared empty state is acceptable — ui-ux-designer's call), and the update transition when the count
changes (coordinate with motion-designer for a subtle, non-disruptive change, per skill
`ecommerce-animation`). Accessibility: badge count exposed to assistive tech as part of the cart
link's accessible name (e.g. "Cart, 3 items"), not conveyed by a visual badge alone. Link to design
spec once ui-ux-designer delivers.

## Technical Notes

Filled by orchestrator/architect during decomposition — API endpoints, schema impact, affected
contexts, and specifically the shared-state mechanism between the badge and the cart view flagged as
an open question in `epic-cart.md`'s Dependencies & Risks. The story itself stays
implementation-agnostic.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off, but
      each AC is written as an observable, independently verifiable outcome
- [ ] Sized/decomposable in ≤ 1 iteration — blocked on software-architect's ruling on the shared
      cart-state mechanism (see `epic-cart.md` Dependencies & Risks); the badge's own behavior is
      simple, but how it stays in sync with `ST-203`/`ST-201`/`ST-202`/`ST-204`/`ST-205` is not yet
      decided
- [x] No unresolved *business* dependency blocks it — depends on the cart OpenAPI contract existing
      (tracked as an epic-level dependency)

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
