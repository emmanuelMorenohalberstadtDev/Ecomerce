# Epic: Storefront Entry — Catalog Browsing & Authentication

> Owner: product-owner · Status: Ready

## Business Goal

Stand up the first live vertical slice of the storefront so a visitor can discover products and
create an account — the two capabilities every later feature (cart, checkout, orders, account)
requires as a foundation. Business outcome: the site stops being an empty scaffold and starts
converting anonymous traffic into identified, browsable, registerable visitors. Success is measured
by (1) catalog pages served with real product data end-to-end and (2) a working
register → login → logout loop that later epics can build `authGuard`-protected features on top of,
with zero rework to the session model.

## Problem Statement

Today the Angular frontend is untouched scaffolding — nothing is demoable, and no other frontend
epic can start because every later feature (cart merge-on-login, checkout's `authGuard`, order
history, account) depends on `SessionStore` and the catalog read path existing first. Guests
currently have no way to see what's for sale, and no visitor can become an identified customer.
Per `architecture-overview.md`'s dependency chain, catalog and auth are the two foundational
contexts with no dependency on each other, and auth is the prerequisite every customer-facing
feature after this one needs. This epic exists to unblock everything downstream, not to deliver a
finished storefront.

## Scope

### In scope

- Guest browsing of the product catalog: list view, product detail view.
- Guest keyword search of the catalog.
- Guest filtering the catalog by category.
- Account registration (email + password).
- Login (issues session: access token in memory + refresh cookie, per
  `security-architecture.md` §2).
- Logout (server-side revocation, per `security-architecture.md` §2.4).
- Session restoration on page reload via silent refresh against the httpOnly refresh cookie —
  in scope. Rationale: the architecture already commits to access-token-in-memory +
  httpOnly-refresh-cookie (`security-architecture.md` §2.3–2.5) specifically so a session can
  outlive a page reload without ever storing the access token in browser storage; the refresh
  endpoint is cookie-authenticated and requires no access token to call. Leaving this out would
  mean every reload silently logs the user out, which is a regression relative to what the
  security model was built to support, not a smaller version of this epic.

### Out of scope (explicit)

- Password reset / forgot-password flow (own future epic).
- Shopping cart (add-to-cart, cart view, cart badge) — next epic per the dependency chain.
- Checkout, orders, and order history.
- Account/profile management (view/edit profile, addresses, password change while logged in).
- Admin surfaces of any kind.
- Promotions/coupons display on catalog or product pages.
- "Remember me" / session lifetime beyond the 14-day refresh-family default already fixed by
  `security-architecture.md` §2.3 — no new persistence mechanism is introduced here.
- Product reviews, ratings, wishlists, recommendations.
- Any visual/motion design decisions — this document states capability and behavior only;
  screen design is `ui-ux-designer`'s deliverable and motion is `motion-designer`'s.

## User Stories

| ID | Story (title) | Priority (MoSCoW) | Status |
|----|--------------|-------------------|--------|
| ST-101 | Guest browses the product list | Must | Ready |
| ST-102 | Guest views a product's detail page | Must | Ready |
| ST-103 | Guest searches the catalog by keyword | Must | Ready |
| ST-104 | Guest filters the catalog by category | Should | Ready |
| ST-105 | Visitor registers an account | Must | Ready |
| ST-106 | Registered user logs in | Must | Ready |
| ST-107 | Authenticated user logs out | Must | Ready |
| ST-108 | Session persists across a page reload | Should | Ready |

Each story uses `templates/user-story.md`.

## Dependencies & Risks

| Type | Description | Mitigation |
|------|------------|-----------|
| Dependency | OpenAPI contract must exist for catalog read endpoints and auth endpoints (register, login, refresh, logout) before frontend-lead can start any story | Orchestrator sequences backend-lead's contract work ahead of frontend implementation; no story starts implementation without its contract, per `frontend-architecture.md` §4 |
| Dependency | Design spec (wireframes, states, tokens) from ui-ux-designer for product list, product detail, search/filter UI, register, and login views | Orchestrator requests design spec per story before frontend-lead implementation begins |
| Dependency | `SessionStore`, `authGuard`, and the functional interceptor chain (`frontend-architecture.md` §1, §4) are architectural building blocks this epic's stories are the first consumers of | software-architect / frontend-lead confirm the shared shell is built once here, not duplicated by later epics |
| Risk | Catalog with zero products (nothing seeded yet) makes list/search/detail impossible to demo end-to-end | qa-engineer/test-engineer seed representative fixture data (including a RETIRED product to prove it's hidden) before Definition of Done is claimed |
| Risk | Session-restoration-on-reload (ST-108) requires an app-bootstrap mechanism not yet named in `frontend-architecture.md` (today's doc only describes reactive refresh-on-401, not proactive refresh-on-load) | Resolved: `docs/adr/ADR-0006-frontend-session-bootstrap-restoration.md` names the mechanism; frontend-lead still owes an update to `frontend-architecture.md` §1/§4 reflecting it (ADR follow-up item) |
| Descope | ST-102 AC-4 (out-of-stock indicator) has no data path today — no stock field on the catalog contract, no public stock-read endpoint, no event wiring to create a product's first stock row (qa-engineer finding, 2026-08-14) | Product-owner ruling: AC-4 descoped from ST-102's DoD, deferred as a fast-follow (see ST-102 "Product-Owner Ruling" section). frontend-lead still builds the visual treatment per spec, wired but unpopulated. Public stock visibility is carried forward as a likely dependency for the cart epic's decomposition (reservation needs the same read capability), not reopened as an exception to this epic's frontend-only boundary. |

## Architectural Notes

_Filled by software-architect, 2026-08-14._

**Impacted contexts**: frontend-only (`core/auth`, `layout/`, `features/auth`, `features/catalog`).
No backend context changes; `auth-openapi.yaml` already supports every story in this epic as
documented, including ST-108's session-restoration probe.

**ADR required and recorded**: `docs/adr/ADR-0006-frontend-session-bootstrap-restoration.md` —
names the ST-108 bootstrap mechanism (`ENVIRONMENT_INITIALIZER`, non-blocking, single-flight refresh
coordinator shared with `refreshInterceptor`, `authGuard` awaits in-flight restoration). Reviewed
with security-engineer before acceptance; see that ADR's Consequences/Follow-up for binding
conditions on devops-engineer (nginx rate-limit re-sizing for `/api/v1/auth/**`) and backend-lead
(confirm `auth.refresh_reuse_detected` never fires on an absent cookie).

**Shared building blocks confirmed**: `SessionStore`, `authGuard`, and the functional interceptor
chain (`authHeaderInterceptor` → `refreshInterceptor` → `problemDetailsInterceptor`,
`frontend-architecture.md` §1/§4) are the correct architecture for ST-105–ST-108 and are built
**exactly once here** — cart/checkout/orders/account (frontend-architecture.md's named future
consumers) consume them as-is, no duplication, no per-feature reinvention. ADR-0006 adds two more
building blocks to that same shared set, both living in `core/auth/` alongside the above:
`SessionBootstrapService` (fires the bootstrap restoration) and `AuthRefreshCoordinator` (the
single-flight refresh call both the bootstrap path and `refreshInterceptor` must share). `authGuard`
must be implemented to await `AuthRefreshCoordinator`'s in-flight call rather than only read
`SessionStore`'s synchronous signal — binding now even though no story in this epic routes through
`authGuard`, because it is this epic's deliverable for every later epic to consume unchanged.

**Sequencing constraint**: ST-108 cannot start implementation until frontend-lead has read ADR-0006
in full; ST-105–ST-107 are unaffected and unblocked (`SessionStore`/`authGuard`/interceptor chain
build-out does not depend on the bootstrap mechanism, only ST-108's specific behavior does).

**No structural objection** to frontend-lead proceeding with ST-105–ST-108 on this basis.

## Success Metrics

- Catalog: 100% of ACTIVE products in the database are visible via list/search/detail with zero
  client-side re-derivation of price or availability (server truth only, per
  `frontend-architecture.md` §5).
- Auth: a new visitor can go from landing on the site to an authenticated session (register →
  auto- or manual login → session active) with zero manual steps outside the form fills
  themselves; measured by an end-to-end test passing from a clean environment.
- Zero stories in this epic bounced by qa-engineer for untestable acceptance criteria.
- This epic's delivery unblocks the next epic (cart) with no rework to `SessionStore` or the
  catalog read contracts.

## Quality Gates

- [ ] Every story has testable acceptance criteria
- [ ] Priorities assigned (MoSCoW) and orchestrator has a sequenced plan
- [x] Architect reviewed for structural impact — see Architectural Notes above and
      `docs/adr/ADR-0006-frontend-session-bootstrap-restoration.md`
