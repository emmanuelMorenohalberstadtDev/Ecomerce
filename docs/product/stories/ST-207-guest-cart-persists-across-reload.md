# User Story ST-207: Guest's cart persists across a page reload

> Epic: `epic-cart.md` · Priority: Should · Owner: product-owner

## Story

**As a** guest shopper
**I want** my cart to still have my items after I reload the page or come back later in the same
browser
**so that** a refresh or a closed tab doesn't force me to rebuild my cart from scratch.

## Acceptance Criteria

```gherkin
AC-1 (happy path — cart restored on reload):
  Given a guest has added one or more items to their cart in this browser
  When they reload the page or reopen the site in the same browser
  Then the cart view and the header badge both show the same items and quantities as before the
    reload, with no manual action required

AC-2 (reload having never added anything):
  Given a guest has never added anything to their cart in this browser
  When they load or reload the site
  Then they see the empty-cart state defined in `ST-203`, not an error

AC-3 (cart identity no longer resolvable):
  Given a guest's stored cart identity no longer resolves to a usable cart (e.g. it expired or is
    otherwise no longer valid)
  When they reload the site
  Then they are shown the empty-cart state, not an error — this is treated as "no cart," not a
    failure

AC-4 (error case — restoration check fails):
  Given the request that would restore the cart on load cannot reach the server (network error or
    service unavailable)
  When the page loads
  Then the cart view shows the error state defined in `ST-203` AC-5 with a retry action
    And the rest of the site (product browsing per the Storefront Entry epic) remains usable
      regardless of this failure

AC-5 (restoration never blocks unrelated browsing):
  Given the cart-restoration check is still in flight
  When the shopper interacts with guest-accessible pages that are not the cart view (product list,
    detail, search)
  Then those pages are usable immediately and are not held up waiting for the cart check to resolve
```

## UX Notes

States to design: none new beyond what `ST-203` and `ST-206` already define — this story is about
those states being correctly reachable on a fresh page load, not new visual states. Accessibility: no
additional requirements beyond `ST-203`/`ST-206`. Link to design spec once ui-ux-designer delivers.

## Technical Notes

Filled by orchestrator/architect during decomposition — API endpoints, schema impact, affected
contexts, and whether this reuses or parallels the bootstrap-restoration pattern established for auth
session in `docs/adr/ADR-0006-frontend-session-bootstrap-restoration.md`. The story itself stays
implementation-agnostic.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off, but
      each AC is written as an observable, independently verifiable outcome
- [x] Sized/decomposable in ≤ 1 iteration — read path against an existing cookie-identified cart,
      no new backend behavior
- [x] No unresolved *business* dependency blocks it — depends on `ST-203` (cart view) and `ST-206`
      (badge) existing as the surfaces this restoration populates; the guest-cookie mechanism itself
      is already backend-supported

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
