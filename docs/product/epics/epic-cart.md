# Epic: Shopping Cart

> Owner: product-owner · Status: Ready

## Business Goal

Let a visitor who has found something they want actually collect it before buying it. Storefront
Entry (previous epic) got people discovering products and identifying themselves as accounts — this
epic gives them somewhere to put what they've decided they want, so browsing turns into buying
intent instead of dead-ending. Business outcome: a shopper can add one or more products to a cart
from either the product list or a product's detail page, review and adjust that cart, and trust it's
still there the next time they open the site — the prerequisite every later epic (checkout, orders)
needs a populated, durable cart to hand off. Success is measured by (1) add-to-cart, view, and edit
working end-to-end against the already-implemented cart backend, and (2) a guest's cart surviving a
reload and a subsequent login with zero item loss.

## Problem Statement

Today a shopper can look at products (list, detail, search, filter — Storefront Entry) but has no
way to act on that interest: there is no add-to-cart control anywhere, no cart view, and no visible
signal in the header that anything has been collected. The backend cart context
(`backend/src/main/java/com/ecommerce/cart/`) is already fully implemented — `GET /me`,
`POST /me`, `POST /me/items`, `PUT /me/items/{productId}`, `DELETE /me/items/{productId}`, guest
cookie identity, and fully automatic guest→authenticated merge on login all exist server-side today
— but none of it is reachable from the frontend. Per the previous epic's own "out of scope" note,
cart is explicitly next in the dependency chain: checkout cannot be designed until there's a cart to
check out, and account/order-history features downstream of checkout depend on the cart→order
handoff this epic sets up. This epic exists to make the existing backend capability usable, not to
design new cart behavior.

## Scope

### In scope

- Add a product to the cart from the product list/card (`ST-101`'s list view gains an action).
- Add a product to the cart from the product detail page (`ST-102`'s detail view gains an action).
- Full cart view: every line's product name, unit price, quantity, and line total, plus the cart
  subtotal.
- Change a line's quantity from the cart view.
- Remove a line from the cart.
- Empty-cart state (zero lines, or no cart resource yet for a guest who has never added anything —
  both render as the same "your cart is empty" experience).
- Guest cart persistence across a page reload (cookie-based identity; already backend-supported).
- Guest cart merging automatically into the account's cart on login (already backend-supported;
  frontend does nothing special beyond continuing to call the same endpoints with credentials).
- A cart badge/counter in the header reflecting total item count, kept in sync with the cart view.
- Loading, empty, error, and populated states for every screen this epic touches, following the
  same interaction pattern already established for catalog browsing in Storefront Entry.

### Out of scope (explicit)

- Checkout (payment, shipping, order placement).
- Orders and order history.
- Account/profile management.
- Promotions/coupon application in the cart.
- Saved-for-later / wishlist.
- Any admin cart surface.
- Any stock-quantity display or stock-aware blocking of add-to-cart (see Dependencies & Risks —
  no public stock-read capability exists anywhere in the system yet; this is a carried-over gap
  from the previous epic, not a new decision here).
- Any visual/motion design decisions — this document states capability and behavior only; screen
  design is `ui-ux-designer`'s deliverable and motion is `motion-designer`'s.

## User Stories

| ID | Story (title) | Priority (MoSCoW) | Status |
|----|--------------|-------------------|--------|
| ST-201 | Shopper adds a product to the cart from the product list | Must | Ready |
| ST-202 | Shopper adds a product to the cart from the product detail page | Must | Ready |
| ST-203 | Shopper views their cart | Must | Ready |
| ST-204 | Shopper changes a cart line's quantity | Must | Ready |
| ST-205 | Shopper removes a line from the cart | Must | Ready |
| ST-206 | Cart badge in the header shows item count | Should | Ready |
| ST-207 | Guest's cart persists across a page reload | Should | Ready |
| ST-208 | Guest's cart merges automatically on login | Should | Ready |

Each story uses the same structure as the Storefront Entry stories (`ST-101`–`ST-108`): Story,
Gherkin Acceptance Criteria, UX Notes, Technical Notes, Definition of Ready, Definition of Done.

## Dependencies & Risks

| Type | Description | Mitigation |
|------|------------|-----------|
| Dependency | OpenAPI contract for cart does not exist yet — `backend/src/main/resources/openapi/cart-openapi.yaml` is missing even though the backend implementation behind it is complete. This is a hard dependency for frontend-lead, same as catalog/auth were for the previous epic. | Orchestrator sequences backend-lead's contract-authoring work (documenting the already-built endpoints) ahead of any frontend implementation; no story starts implementation without its contract. |
| Dependency | Design spec (states, tokens, component specs) from ui-ux-designer for: inline add-to-cart on the product card, add-to-cart on the detail page, the cart view, and the header badge. | Orchestrator requests design spec per story before frontend-lead implementation begins. |
| Open question | No shared, observable cart-state store exists yet the way `SessionStore` exists for auth. The header badge (ST-206) and the cart view (ST-203) both need to reflect the same cart state without drifting or double-fetching on every mutation — e.g. does the cart view's mutation response also update the badge, or does the badge independently refetch? This is a structural decision, not a product decision. | Flagged for software-architect to rule on during this epic's decomposition, the same way `SessionStore`/`authGuard` were named once for the previous epic and reused since. Not resolved in this document. |
| Dependency | ST-208 (merge on login) depends on login (`ST-106`) already being shipped, which it is — no new auth work required, only consumption of the existing session. | None needed; noted for sequencing awareness only. |
| Risk | The exact guest+account merge algorithm (union of lines, same-product quantity handling, per-line cap) is already implemented server-side, but this decomposition only has the general policy from the `shopping-cart` skill to write acceptance criteria against, not a read of the actual merge code. `ST-208`'s acceptance criteria are written to the documented policy (union of lines; overlapping products keep quantities summed, capped at the existing 1–99 per-line maximum) and may need calibration once backend-lead/software-architect confirm the real implementation matches. | backend-lead/software-architect confirm actual merge behavior against `ST-208` before it leaves Ready for implementation; qa-engineer test plan validates against confirmed behavior, not assumed behavior. |
| Risk (carried over) | Stock-quantity visibility remains unimplemented system-wide (same gap flagged in the previous epic's ST-102 Product-Owner Ruling — no public stock-read endpoint, no stock field on any DTO). No story in this epic implies stock-aware UX; add-to-cart never blocks or warns based on remaining stock, by design, not oversight. | Carried forward again as a likely dependency for the checkout epic (reservation-at-checkout needs the same read capability per the `inventory` skill) — not reopened as an exception here. |
| Risk | Demoing add-to-cart, quantity changes, and the `unavailable` line flag needs fixture data that includes a product retired *after* being added to a cart (to exercise the unavailable-line display), not just RETIRED-from-creation products. | qa-engineer/test-engineer seed this scenario explicitly before Definition of Done is claimed on `ST-203`, `ST-204`, `ST-205`. |

## Success Metrics

- 100% of cart mutations (add, quantity change, remove) render from the server's response body with
  zero client-side recalculation of line totals or subtotal (server truth only, matching
  `frontend-architecture.md` §5's existing rule for catalog).
- A guest can add products from both the list and detail views, reload the browser, and see the
  identical cart with zero manual re-adds — measured by an end-to-end test from a clean environment.
- A guest with cart items who then logs in sees every item still present afterward, with no manual
  action required — measured by an end-to-end test.
- The header badge's count matches the cart's actual total item count in 100% of automated
  assertions (no drift between badge and cart view).
- Zero stories in this epic bounced by qa-engineer for untestable acceptance criteria.
- This epic's delivery unblocks checkout (next epic) with a durable, consistent cart contract —
  zero rework to the cart read/mutation endpoints.

## Quality Gates

- [ ] Every story has testable acceptance criteria
- [ ] Priorities assigned (MoSCoW) and orchestrator has a sequenced plan
- [ ] Architect reviewed for structural impact (including a ruling on the badge/cart-view shared
      state question above)
