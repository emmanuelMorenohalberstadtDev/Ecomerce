# User Story ST-307: Shopper views their order confirmation

> Epic: `epic-checkout.md` · Priority: Must · Owner: product-owner

## Story

**As an** authenticated customer who has just paid
**I want** to see a confirmation of what I ordered
**so that** I have confidence my purchase went through and know what it consisted of.

## Acceptance Criteria

```gherkin
AC-1 (happy path):
  Given the shopper's payment was just approved
  When they land on order confirmation
  Then they see the order's line items with quantities and the prices they were charged
    And they see the order's totals (items, discount, shipping, grand total)
    And they see the order's current status
    And every value shown is exactly what the order API returned — never recalculated client-side

AC-2 (revisiting a confirmation later):
  Given a shopper has a paid order from earlier
  When they revisit that specific order's confirmation (e.g. reloading the page)
  Then the same confirmation is shown
    And it reflects the order's current status at the time of viewing, not a stale snapshot

AC-3 (cannot view someone else's order):
  Given an order belongs to a different customer
  When the shopper attempts to view its confirmation
  Then they are not shown any of that order's details
    And the outcome looks like the order was not found, not like they were blocked from someone
      else's data

AC-4 (error case — order service unavailable):
  Given the order service does not respond or returns an unexpected error while loading confirmation
  When the shopper is on the confirmation view
  Then a human-readable error message is shown with a retry action
    And no raw error code or stack trace is exposed
```

## UX Notes

States to design: loading, populated confirmation (line items + totals + status), not-found, and
error with retry. This is the terminal, positive moment of the entire cart → checkout → payment
journey — coordinate with motion-designer on a fitting, calm celebratory treatment (see skill
`ecommerce-animation`'s purchase-flow guidance), consistent with the tone set at the payment-success
moment in `ST-304`. Accessibility: totals and status must be announced coherently, not just laid out
visually (see skill `ecommerce-accessibility`). Link to design spec once ui-ux-designer delivers.

## Technical Notes

Filled by orchestrator/architect during decomposition — API endpoints, schema impact, affected
contexts. The story itself stays implementation-agnostic. Depends on `GET /api/v1/orders/{id}` and
its (currently missing) OpenAPI contract — see `epic-checkout.md` Dependencies & Risks.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off, but
      each AC is written as an observable, independently verifiable outcome
- [x] Sized/decomposable in ≤ 1 iteration — single read view over the existing order-detail response
- [ ] No unresolved *business* dependency blocks it — depends on `order-openapi.yaml` being authored
      (tracked as an epic-level dependency) and, to reach this screen at all in the first place, on
      the orderId hand-off question `ST-304` also depends on

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
