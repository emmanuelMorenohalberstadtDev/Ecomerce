# User Story ST-102: Guest views a product's detail page

> Epic: `epic-storefront-entry.md` · Priority: Must · Owner: product-owner

## Story

**As a** guest
**I want** to open a single product and see its full details
**so that** I can decide whether it's what I'm looking for before I need an account.

## Acceptance Criteria

```gherkin
AC-1 (happy path — detail loads):
  Given an ACTIVE product exists
  When a guest opens that product's detail page
  Then its name, description, image(s), category, and current price are displayed
  And the price shown is exactly the server-computed price — never recalculated client-side

AC-2 (retired product is not viewable):
  Given a product exists with status RETIRED
  When a guest navigates directly to that product's detail page (e.g. via a stale or bookmarked link)
  Then a "not found" state is shown
  And no product data (name, price, description) is exposed

AC-3 (unknown product id):
  Given no product exists for the requested identifier
  When a guest navigates to that product's detail page
  Then a "not found" state is shown with a link back to the product list
  And no raw error code or stack trace is exposed

AC-4 (out-of-stock display, informational only) — DEFERRED, see Product-Owner Ruling below:
  Given an ACTIVE product currently has zero available stock
  When a guest opens its detail page
  Then the product is still viewable with an "out of stock" indicator
  And no add-to-cart or purchase action is offered (cart is out of scope for this epic)

AC-5 (error case — service unavailable):
  Given the catalog service does not respond or returns an error while loading the detail page
  Then a human-readable error message is shown with a retry action
```

## Product-Owner Ruling — AC-4 descoped (2026-08-14)

qa-engineer's testability review found AC-4 has no data path today: `catalog-openapi.yaml`'s
`Product`/`ProductPage` schema carries no stock field, `inventory-openapi.yaml` exposes no public
stock-read endpoint, the only stock-writing endpoint is ADMIN-only and requires a `stock_items` row
that nothing creates today (`CreateProductUseCase` raises no `ProductCreatedEvent`; inventory's
listener package is empty). This is not a missing field on an otherwise-ready contract — it's
missing cross-context wiring (product-created event, inventory listener, stock-row initialization,
plus a new public read surface), which is real backend + architecture work spanning the catalog and
inventory contexts. That is outside this epic's stated boundary (`epic-storefront-entry.md`
Architectural Notes: "frontend-only," backend catalog/auth already implemented and out of scope for
changes).

**Ruling: (a) — AC-4 is descoped from this story's Definition of Done and deferred.**

- frontend-lead still builds the out-of-stock visual treatment per
  `component-specs-storefront-entry.md` §3 so the component exists and is wired to a stock field on
  the product model, but that field will not be populated under the current contract and AC-4 is
  **not** claimed as done by shipping this story.
- Rationale for (a) over (b): stubbing a client-side stock guess to satisfy AC-4 today would
  directly violate this epic's own Success Metric ("zero client-side re-derivation of price or
  availability, server truth only") — a worse outcome than deferring honestly. The backend/inventory
  work needed is not "narrow" (it requires new event infrastructure, not just an endpoint), so
  sequencing it as an in-flight exception to this epic is rejected in favor of proper scoping.
- The remaining four ACs (happy-path detail, RETIRED-hidden, unknown-id, service-unavailable) fully
  deliver this story's value on their own; ST-102 ships and is accepted against AC-1, AC-2, AC-3,
  AC-5 only.
- Fast-follow tracked: public stock visibility (read endpoint/schema field + a way to initialize a
  product's first stock row) is a near-certain prerequisite for the next epic (cart — reservation at
  add-to-cart needs the same stock-read capability per the `inventory` skill). It should be scoped by
  software-architect as part of that epic's decomposition rather than as a one-off exception here.
  AC-4's Gherkin above is preserved verbatim so the future story can reuse it unchanged.

## UX Notes

States to design: loading (skeleton sized to the final detail layout), not-found (distinct from
generic error), error (with retry), success (full detail at defined breakpoints), out-of-stock
indicator. No purchase-intent UI (add-to-cart) belongs on this page yet — that's the cart epic.
Accessibility: image alt text, heading hierarchy, price announced with currency context. Link to
design spec once ui-ux-designer delivers.

## Technical Notes

Filled by orchestrator/architect during decomposition — API endpoints, schema impact, affected
contexts. The story itself stays implementation-agnostic.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off, but
      each AC is written as an observable, independently verifiable outcome
- [x] Sized/decomposable in ≤ 1 iteration — single read-only detail view
- [x] No unresolved dependency blocks it — depends only on the catalog detail API contract existing
      (tracked as an epic-level dependency)

## Definition of Done

- [ ] AC-1, AC-2, AC-3, AC-5 have passing automated tests (AC-4 excluded — see Product-Owner Ruling
      above; not claimable as done until the stock-visibility fast-follow lands)
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
