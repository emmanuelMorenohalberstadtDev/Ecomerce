# User Story ST-303: Checkout is blocked by a stock conflict at the moment of starting

> Epic: `epic-checkout.md` · Priority: Should · Owner: product-owner

## Story

**As an** authenticated customer starting checkout on a cart with a nearly-sold-out item
**I want** to be told clearly if someone else just took the last unit
**so that** I understand why checkout didn't succeed and what I can do about it, instead of seeing a
generic failure.

## Acceptance Criteria

```gherkin
AC-1 (conflict at initial checkout start):
  Given the shopper's cart contains a product whose remaining stock is claimed by a concurrent
    checkout at the exact moment the shopper starts checkout
  When the shopper's checkout attempt is made
  Then it fails without reserving anything for the shopper
    And the shopper is shown a specific, human-readable message that an item in their cart is no
      longer available in the requested quantity — distinct wording from a generic service error
    And the shopper is directed back to their cart to adjust the affected line

AC-2 (conflict at reconfirmation):
  Given the shopper is confirming a previously-shown total (ST-302)
    And a concurrent checkout claims the remaining stock at that moment
  When the confirmation is submitted
  Then it fails without reserving anything for the shopper
    And the same clear stock-conflict message as AC-1 is shown

AC-3 (rest of the cart is unaffected):
  Given a stock conflict blocks checkout for one line in the shopper's cart
  When the shopper returns to their cart
  Then every other, unaffected line is still present and unchanged
    And only the conflicting line needs the shopper's attention
```

## UX Notes

States to design: a stock-conflict message distinct from both the generic service-error state
(`ST-301`/`ST-302`'s AC-5/AC-6) and the price-changed reconfirmation state (`ST-302`) — this is a
"someone else got there first" outcome, not a retry-and-it'll-work case, so the call to action is
"go adjust your cart," not "try again." Accessibility: the message must be announced clearly to
assistive tech, not conveyed as a generic alert. Link to design spec once ui-ux-designer delivers.

## Technical Notes

Filled by orchestrator/architect during decomposition — API endpoints, schema impact, affected
contexts. The story itself stays implementation-agnostic. Corresponds to the checkout endpoints'
documented 409 response ("a concurrent checkout won the last unit").

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off, but
      each AC is written as an observable, independently verifiable outcome
- [x] Sized/decomposable in ≤ 1 iteration — one additional error-state mapping on top of ST-301/302
- [ ] No unresolved *business* dependency blocks it — needs qa-engineer/test-engineer to seed a
      low-stock fixture and a way to trigger a genuine concurrent claim (epic-level risk, tracked in
      `epic-checkout.md` Dependencies & Risks), not a block on writing this story

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
