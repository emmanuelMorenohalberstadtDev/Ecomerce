# User Story ST-101: Guest browses the product list

> Epic: `epic-storefront-entry.md` · Priority: Must · Owner: product-owner

## Story

**As a** guest
**I want** to see a paginated list of products for sale
**so that** I can discover what's available without needing an account.

## Acceptance Criteria

```gherkin
AC-1 (happy path — list loads):
  Given at least one ACTIVE product exists in the catalog
  When a guest opens the product list page
  Then a page of ACTIVE products is displayed, each showing at minimum its name, an image, and its
    current price
  And RETIRED products never appear in the list

AC-2 (pagination):
  Given more ACTIVE products exist than fit on one page
  When the guest is viewing the product list
  Then pagination controls are available
  And navigating to the next page shows the next set of products without duplicating or skipping
    any product shown on the previous page

AC-3 (empty catalog):
  Given zero ACTIVE products exist in the catalog
  When a guest opens the product list page
  Then an empty-state message is shown explaining there are no products to display
  And no error is shown

AC-4 (error case — catalog unavailable):
  Given the catalog service does not respond or returns an error
  When a guest opens the product list page
  Then a human-readable error message is shown with a retry action
  And no raw error code or stack trace is exposed

AC-5 (no account required):
  Given a guest has no account and is not logged in
  When they open the product list page
  Then the full list of ACTIVE products loads exactly as it would for a logged-in customer
  And they are not redirected to login or registration
```

## UX Notes

States to design: loading (skeleton list sized to the final card grid), empty (zero products),
error (with retry), success (product grid at defined breakpoints). Accessibility: product cards
must be reachable and operable by keyboard, each card's name/price/image announced coherently to
assistive tech (see skill `ecommerce-accessibility`). Link to design spec once ui-ux-designer
delivers.

## Technical Notes

Filled by orchestrator/architect during decomposition — API endpoints, schema impact, affected
contexts. The story itself stays implementation-agnostic.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off, but
      each AC is written as an observable, independently verifiable outcome
- [x] Sized/decomposable in ≤ 1 iteration — single read-only list view, no write path
- [x] No unresolved dependency blocks it — depends only on the catalog list API contract existing
      (tracked as an epic-level dependency, not a block on writing this story)

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
