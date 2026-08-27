# User Story ST-205: Shopper removes a line from the cart

> Epic: `epic-cart.md` · Priority: Must · Owner: product-owner

## Story

**As a** shopper (guest or authenticated)
**I want** to remove a product from my cart
**so that** I can take out things I've changed my mind about.

## Acceptance Criteria

```gherkin
AC-1 (happy path — line removed):
  Given the shopper's cart contains a line for a product
  When they remove that line
  Then the line no longer appears in the cart
    And the cart's subtotal updates to no longer include that line's total
    And the displayed cart reflects the full, fresh cart returned by the removal request — not a
      locally patched guess

AC-2 (removing the last line empties the cart):
  Given the shopper's cart contains exactly one line
  When they remove it
  Then the cart view shows the same empty-cart state defined in `ST-203`

AC-3 (removing an unavailable line):
  Given the shopper's cart contains a line marked unavailable (per `ST-203` AC-4)
  When they remove that line
  Then it is removed exactly as any other line would be

AC-4 (error case — line already gone):
  Given the shopper attempts to remove a line that was already removed by another request for the
    same identity in the meantime
  When the removal is submitted
  Then no error is shown to the shopper for this expected case
    And the cart view reflects the cart's true current contents (the line is absent either way)

AC-5 (error case — cart service unavailable):
  Given the cart service does not respond or returns an error while submitting a removal
  When the shopper attempts to remove a line
  Then a human-readable error message is shown with a retry action
    And the line remains visible in the cart (not removed from the display until removal is
      confirmed by the server)
    And no raw error code or stack trace is exposed
```

## UX Notes

States to design: remove control default/in-flight/error, and whether removal requires a
confirmation step or is immediately reversible (e.g. a brief undo affordance) — this is a UX call for
ui-ux-designer to make, not specified here; whichever is chosen must still satisfy AC-5 (a failed
removal must not leave the line looking removed). Accessibility: remove control operable by keyboard,
labelled with which product it removes (not a bare icon with no accessible name), outcome announced
to assistive tech. Link to design spec once ui-ux-designer delivers.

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
