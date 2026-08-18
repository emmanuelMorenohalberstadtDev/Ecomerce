# User Story ST-104: Guest filters the catalog by category

> Epic: `epic-storefront-entry.md` · Priority: Should · Owner: product-owner

## Story

**As a** guest
**I want** to narrow the product list to a single category
**so that** I can browse a section I'm interested in instead of the whole catalog.

## Acceptance Criteria

```gherkin
AC-1 (happy path — filter applied):
  Given ACTIVE products exist in category "Footwear" and in other categories
  When a guest selects the "Footwear" category filter
  Then only ACTIVE products belonging to "Footwear" are displayed
  And products from other categories are not shown

AC-2 (empty category):
  Given a category exists with zero ACTIVE products currently assigned to it
  When a guest selects that category filter
  Then an empty-state message is shown explaining there are no products in that category
  And no error is shown

AC-3 (filter cleared):
  Given a guest has a category filter applied
  When the guest clears the filter (e.g. selects "All")
  Then the full product list (per ST-101) is shown again

AC-4 (filter combined with search):
  Given a guest has both a search term and a category filter active
  When both are applied
  Then only products matching the search term AND belonging to the selected category are shown

AC-5 (error case — categories unavailable):
  Given the category list fails to load
  When a guest opens the product list page
  Then the product list itself still loads and is browsable without filters (per ST-101)
  And a non-blocking indication is shown that filtering is temporarily unavailable

AC-6 (unknown/retired category reference):
  Given a filter is applied via a stale link referencing a category that no longer exists
  When the product list page loads with that filter
  Then it behaves as if no filter were applied (full product list per ST-101), not as an error
```

## UX Notes

States to design: filter control (category chips/dropdown — exact widget is ui-ux-designer's
call), loading, empty-per-category, error (non-blocking, degrades to unfiltered list), success.
Accessibility: filter control operable by keyboard, current filter state announced to assistive
tech. Link to design spec once ui-ux-designer delivers.

## Technical Notes

Filled by orchestrator/architect during decomposition — API endpoints, schema impact, affected
contexts. The story itself stays implementation-agnostic.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off, but
      each AC is written as an observable, independently verifiable outcome
- [x] Sized/decomposable in ≤ 1 iteration — read-only filter over the existing catalog list
- [x] No unresolved dependency blocks it — depends on ST-101 (product list) existing and the
      category list API contract; tracked as an epic-level dependency

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
