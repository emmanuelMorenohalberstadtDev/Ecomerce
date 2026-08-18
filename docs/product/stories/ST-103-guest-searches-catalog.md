# User Story ST-103: Guest searches the catalog by keyword

> Epic: `epic-storefront-entry.md` · Priority: Must · Owner: product-owner

## Story

**As a** guest
**I want** to search for products by keyword
**so that** I can find something specific instead of scanning the entire catalog.

## Acceptance Criteria

```gherkin
AC-1 (happy path — matching results):
  Given ACTIVE products exist whose name or description contains the search term "socks"
  When a guest searches for "socks"
  Then only products matching the search term are displayed
  And RETIRED products are never included in results regardless of match

AC-2 (empty results):
  Given no ACTIVE product matches the search term
  When a guest searches for that term
  Then an empty-state message is shown explaining no results were found for that search
  And a way to clear the search and return to the full list is offered
  And no error is shown

AC-3 (search term cleared):
  Given a guest has an active search returning some results
  When the guest clears the search term
  Then the full product list (per ST-101) is shown again

AC-4 (whitespace/empty query):
  Given a guest submits a search with only whitespace or an empty string
  When the search executes
  Then it behaves as if no search were applied (full product list per ST-101), not as a
    zero-results search

AC-5 (error case — search unavailable):
  Given the catalog service does not respond or returns an error while searching
  When a guest submits a search
  Then a human-readable error message is shown with a retry action
  And the previously displayed results (if any) remain visible rather than being wiped to a blank
    screen

AC-6 (result relevance stays honest):
  Given a search returns results
  When the guest reviews them
  Then every displayed result actually contains the search term in its name or description — no
    unrelated products are padded into the results
```

## UX Notes

States to design: loading (while a search is in flight), empty (zero matches, distinct from the
zero-products empty state in ST-101), error (with retry, non-destructive to prior results), success
(result grid). Debounce behavior for typing is a technical concern (see `rxjs` skill) but the
observable contract above must hold regardless of implementation. Accessibility: search input
labelled, results count announced to assistive tech on change. Link to design spec once
ui-ux-designer delivers.

## Technical Notes

Filled by orchestrator/architect during decomposition — API endpoints, schema impact, affected
contexts. The story itself stays implementation-agnostic.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off, but
      each AC is written as an observable, independently verifiable outcome
- [x] Sized/decomposable in ≤ 1 iteration — read-only search over the existing catalog list
- [x] No unresolved dependency blocks it — depends on the catalog search API contract (query param
      or endpoint, backend-lead's call) existing; tracked as an epic-level dependency, not a
      technology decision made here

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
