# Frontend Architecture

> Owner: frontend-lead · Date: 2026-07-13 · Basis: ADR-0001, ADR-0002, `architecture-overview.md`, `security-architecture.md` (§2 token handling), `.claude/docs/conventions.md`
> Status: design-only. No component code exists yet; implementation starts only when the OpenAPI contract and design spec exist.
> Skills applied: `angular`, `angular-signals`, `rxjs`, `tailwind`, `performance`, `accessibility`, `responsive-design`, `ecommerce-design-system`.

## 1. Application Structure

One Angular 21 SPA, standalone components only, `OnPush` everywhere, native control flow, structured
per conventions: `core/` (app-wide singletons), `shared/` (promoted after a *second* consumer, never
before), `features/<name>/` (each feature owns its routes, components, services, models),
`layout/` (shell). v1 features map to the user-facing slices of the backend contexts (overview §4).
Frontend features are *view* groupings, not bounded contexts — e.g. the `checkout` feature calls the
checkout API, which orchestrates six backend contexts; the SPA never re-implements that orchestration
and never re-derives business rules (prices, stock, coupon validity are backend truth).

```
src/app/
├── core/                        # singletons — provided in root, imported once
│   ├── auth/                    # SessionStore (access token in memory), authGuard, adminGuard,
│   │                            # SessionBootstrapService + AuthRefreshCoordinator (ADR-0006)
│   ├── http/                    # functional interceptors: auth header + silent refresh + problem-details mapping
│   ├── api/                     # base API config (/api/v1), shared pagination & ApiError models
│   └── cart/                    # CartStore (root-provided, the ONLY cart-state holder — ADR-0007),
│                                 # CartApiService, CartBootstrapService (ENVIRONMENT_INITIALIZER)
├── shared/                      # ≥ 2 consumers rule; standalone components, pipes, directives
│   ├── ui/                      # price display, skeleton blocks, empty-state, error-retry panel,
│   │                            # AddToCartButton, QuantityStepper (ADR-0007 — both read/call CartStore)
│   └── forms/                   # shared validators / error-display helpers mirroring backend rules
├── layout/                      # shell, header (CartBadge reading CartStore, account menu), footer, nav
└── features/
    ├── catalog/                 # product list, search, product detail       → catalog API (public)
    ├── cart/                    # cart view, line editing — reads CartStore  → cart API (guest + customer)
    ├── checkout/                # confirm total, coupon, payment, result     → checkout API (customer only)
    ├── orders/                  # order list, order detail, cancel           → order API (ownership-scoped)
    ├── auth/                    # login, register, password reset            → auth API
    ├── account/                 # profile, addresses, password change        → user API
    └── admin/                   # catalog/prices/stock/promotions/orders     → /api/v1/admin/** (ADMIN)
        └── (lazy sub-features: products, promotions, orders, audit)
```

**Note (ADR-0007, cart):** the `cart` feature has no route-provided feature store — unlike every
other feature listed above, its state lives entirely in the root-provided `core/cart/CartStore`, read
directly by both `layout/header`'s `CartBadge` and `features/cart`'s `CartViewComponent`. This was a
deliberate deviation from this document's general "each feature store is provided on its route" rule
(§2), ruled on explicitly because a route-scoped store cannot be read by the always-mounted header
badge without either a second store (the drift this ADR was written to prevent) or an independent
badge-side fetch. See ADR-0007 for the full rationale; nothing else in this document's per-feature
store convention changes.

Each `features/<name>/` contains `<name>.routes.ts`, `components/`, `services/`, `models/`. Models
are TypeScript interfaces mirroring the OpenAPI response/request DTOs exactly — one `models/` per
feature, no cross-feature model imports (shared shapes like pagination live in `core/api`).
Component split rule: presentational (inputs/outputs, no stateful injection) vs container (injects
the feature store); split by responsibility, not size.

```mermaid
flowchart TD
    subgraph Shell["layout/ — app shell (eager: header, nav, footer, router outlet)"]
        HDR["Header: CartBadge, session menu"]
    end

    subgraph Core["core/ — root singletons (three, per ADR-0007 — see §2)"]
        SESS["SessionStore (signals)<br/>access token in memory, user, roles"]
        BOOT["SessionBootstrapService<br/>fires once via ENVIRONMENT_INITIALIZER (ADR-0006)"]
        COORD["AuthRefreshCoordinator<br/>single-flight /auth/refresh, shared by bootstrap + interceptor"]
        CARTSTORE["CartStore (signals)<br/>items, subtotal, status — the ONLY cart-state holder (ADR-0007)"]
        CARTBOOT["CartBootstrapService<br/>fires once via ENVIRONMENT_INITIALIZER (ADR-0007)"]
        INT["Functional interceptors<br/>authHeader → problemDetails → refresh (see §4 ordering note)"]
        G["Guards: authGuard (awaits AuthRefreshCoordinator), adminGuard"]
    end

    subgraph Features["features/ — every route lazy"]
        CAT["catalog<br/>CatalogStore @ route"]
        CART["cart<br/>CartViewComponent — no route store,<br/>reads CartStore directly (ADR-0007)"]
        CHK["checkout (authGuard)<br/>CheckoutStore @ route"]
        ORD["orders (authGuard)<br/>OrdersStore @ route"]
        AUTH["auth"]
        ACC["account (authGuard)"]
        ADM["admin (adminGuard)<br/>lazy sub-features"]
    end

    API[("Spring Boot API — /api/v1<br/>OpenAPI contract (via nginx)")]

    Shell --> Features
    HDR --> CARTSTORE
    HDR --> SESS
    G --> COORD
    G --> SESS
    BOOT --> COORD
    COORD --> SESS
    COORD -- "single-flight POST /auth/refresh" --> API
    CARTBOOT -- "GET /carts/me (fire-and-forget)" --> CARTSTORE
    CART --> CARTSTORE
    CARTSTORE -- "write-through, no follow-up GET" --> API
    Features -- "typed resource services (HttpClient)" --> INT
    INT -- "HTTPS, Bearer JWT" --> API
    INT -- "401 → refresh" --> COORD
    AUTH -- "login / logout" --> SESS
    AUTH -- "post-login CartStore.load() (ADR-0007 decision 3)" --> CARTSTORE
```

## 2. State Management Strategy

Signals-first, per skill `angular-signals`:

- **Feature signal stores, provided at the feature route** (`providers` in `<name>.routes.ts`), so
  store lifetime matches the lazy chunk and state is disposed with the feature. Pattern: private
  writable `signal()`s, public `asReadonly()` + `computed()` views, mutations only through named
  methods. Components never mutate shared state directly.
- **Global singletons — three (revised, ADR-0007)**: `SessionStore` (current user, roles, access
  token in memory — see §4 and security-architecture §2.3), and `CartStore` (`core/cart/`) — the
  **only** cart-state holder in the app, read directly by both the header's `CartBadge` and the
  `cart` feature's view; there is no separate `CartBadgeStore` and no route-provided `CartStore` for
  the `cart` feature (ADR-0007 supersedes this document's earlier two-store sketch — see that ADR's
  Decision 1 for the full rationale: a route-scoped store cannot be read by the always-mounted header
  badge without either a second store or an independent badge-side fetch, both of which reintroduce
  the drift/double-fetch risk `epic-cart.md` flagged). Nothing else is `providedIn: 'root'` state
  without an update to this doc.
- **Derivation rules**: never store what can be computed. Cart subtotal, `isEmpty`, `canCheckout`,
  applied-filter chips are `computed()` over one source of truth. Displayed money is always the
  server-returned amount — `computed` formats, it never recalculates prices. `linkedSignal` for state
  that resets with its source (e.g. selected quantity resets when the product changes).
  `effect()` only for the outside world (analytics, focus management); an effect that sets another
  signal is a review-blocking design error.
- **Async data via `resource`/`httpResource`** keyed on signal params (route id, page, filters).
  Loading/error/value states come from the resource API — no hand-rolled `isLoading` booleans, no
  duplicated server state across signals (one resource, many computeds).
- **Signals-vs-RxJS boundary** (skills `angular-signals` r6, `rxjs`): observables remain only where
  *events over time need composition* — search typeahead (`debounceTime` → `distinctUntilChanged` →
  `switchMap`), router events, double-submit protection on checkout (`exhaustMap`), ordered cart
  mutations (`concatMap`). Every pipeline converts at the edge with `toSignal()`; state never
  round-trips signal → observable → signal; no manual `.subscribe()` in components except
  fire-and-forget with `takeUntilDestroyed()`.

## 3. Routing & Code-Splitting

- **Every feature is lazy** (`loadChildren` to the feature's routes file; leaf views via
  `loadComponent`). The initial bundle carries shell + first route only (budget §8). `admin` lazy-loads
  again internally per sub-feature so customer traffic never pays for admin code.
- **Functional guards**: `authGuard` (checkout, orders, account) redirects unauthenticated users to
  `/auth/login?returnUrl=…`; `adminGuard` gates `/admin/**`. Guards read `SessionStore` signals.
  Guards are UX only — all real authorization happens in the API (security-architecture §3); the SPA
  is untrusted code and hides, never protects.
- **Route-level providers**: each feature store is provided on its route (see §2), keeping stores out
  of the root injector and tree-shakable with the chunk.
- **Preloading — the money path**: a selective preloading strategy (route `data` flag, Angular
  built-in mechanism — no new dependency) preloads product-detail after product-list is interactive,
  and cart after detail. Checkout, orders, account, admin load strictly on demand. Within views,
  below-the-fold blocks use `@defer (on viewport)` with sized placeholders.

## 4. API Integration Layer

- **Contract-first, no exceptions**: integration starts only when the OpenAPI contract exists for the
  endpoint. Gaps or ambiguities go back to backend-lead through the orchestrator; the frontend never
  invents shapes, fields, or status semantics. One typed service per API resource
  (`ProductApiService`, `CartApiService`, …) returning feature models; pagination follows the
  conventions envelope (`content`, `page`, `totalElements`).
- **Session bootstrap on app start (ADR-0006, ST-108)**: `SessionBootstrapService.restoreSession()`
  fires once, synchronously, from an `ENVIRONMENT_INITIALIZER` multi-provider registered in
  `app.config.ts` — **not** `provideAppInitializer`, whose factory contract accepts an awaited
  Promise and could silently reintroduce a first-paint-blocking bootstrap on a future edit;
  `ENVIRONMENT_INITIALIZER`'s `() => void` contract makes that structurally impossible.
  `restoreSession()` starts `POST /api/v1/auth/refresh` through `AuthRefreshCoordinator` and returns
  immediately without awaiting it, so the root component and first route render in `SessionStore`'s
  default guest state with zero delay. On 200 the coordinator populates `SessionStore`; on any
  non-200 outcome the store simply stays guest (never surfaced as an error — the expected case for
  every never-logged-in visitor).
- **Cart bootstrap on app start (ADR-0007, ST-207/ST-208)**: `CartBootstrapService.restoreCart()`
  fires once, synchronously, from the same `ENVIRONMENT_INITIALIZER` multi-provider mechanism as
  `SessionBootstrapService` — registered alongside it in `app.config.ts`, not replacing it.
  `restoreCart()` calls `CartStore.load()` (`GET /api/v1/carts/me`, never `POST` — see ADR-0007
  decision 2 for why) and returns immediately without awaiting it, so first paint is never blocked
  waiting for cart restoration (ST-207 AC-5). `CartStore` collapses a 404 ("no ACTIVE cart") and a
  200 with `items: []` into the identical empty state (ADR-0007 decision 5) — components never see
  the wire-level duality. `CartStore.load()` is also called explicitly, fire-and-forget, from
  `features/auth/components/login/login.component.ts`'s `submit()` success handler immediately
  after `SessionStore.setSession(...)` (ADR-0007 decision 3) — this is the only place `core/cart`
  and `core/auth`/`features/auth` are wired together, and it is one-directional (the login container
  orchestrates both stores it needs; neither store watches the other via `effect()`).
- **`AuthRefreshCoordinator`** (`core/auth/`) is the single caller of `POST /auth/refresh` in the
  whole app — both `SessionBootstrapService` and `refreshInterceptor` route through it, sharing one
  in-flight `Observable` rather than each starting an independent HTTP call. Two concurrent refresh
  calls would each present the same not-yet-rotated refresh cookie to the backend's one-time-use
  rotation, and the second would look like a replay to reuse-detection — revoking the whole token
  family (security-architecture §2.3), a false-positive logout. `authGuard` awaits this coordinator's
  in-flight call (if any) before reading `SessionStore`, rather than only checking the synchronous
  signal, so a deep-link reload to a future protected route can't bounce a genuinely logged-in user
  to `/login` before restoration resolves. No route in the storefront-entry epic uses `authGuard` yet;
  it is built correctly now as shared infrastructure for cart/checkout/orders/account.
- **Functional interceptor chain** (three stages, registered in this array order in
  `provideHttpClient(withInterceptors([...]))`):
  1. `authHeaderInterceptor` — attaches `Authorization: Bearer <access token>` from `SessionStore`
     to every request except the four auth endpoints (register/login never had a token yet; refresh
     and logout are cookie-authenticated and must not send one). The access token lives **in memory
     only** (never localStorage/sessionStorage); the refresh token is an httpOnly cookie the SPA
     cannot and does not read — full flow in security-architecture §2.3–2.5.
  2. `problemDetailsInterceptor` — maps RFC 9457 `application/problem+json` bodies (and network
     errors) to a typed `ApiError` (type, title, status, detail). **Components never see
     `HttpErrorResponse`.** Note: catalog-openapi.yaml's and auth-openapi.yaml's `ProblemDetail`
     schema has no structured per-field violations array despite earlier drafts of this document
     implying one — forms fall back to displaying `detail` as a single message for the rare
     server-side-only validation failure, relying on client-side validation (mirroring the
     documented backend rules) to catch the common cases before submission.
  3. `refreshInterceptor` — on 401 for a non-auth, previously-authenticated request: silently
     refreshes through `AuthRefreshCoordinator` (never a direct `HttpClient` call) and replays the
     original request once with the new token; if refresh fails, the coordinator has already cleared
     `SessionStore` and this interceptor redirects to login with a `returnUrl`.

  **Registration-order note**: although the stages are numbered 1→2→3 above by responsibility,
  `refreshInterceptor` is registered *last* in the `withInterceptors([...])` array, after
  `problemDetailsInterceptor` — not in the 1-2-3 order the numbering might suggest. Angular
  interceptors apply to the outgoing request in array order but unwind the *response* in reverse
  array order (the last-registered interceptor sees the response first). `refreshInterceptor` must
  inspect the raw `HttpErrorResponse.status === 401` to detect a refreshable failure; if
  `problemDetailsInterceptor` ran first on the way back, it would already have converted that 401
  into an `ApiError` and `refreshInterceptor` could never see it. See `core/http/index.ts` and the
  header comment in `problem-details.interceptor.ts` for the same explanation in code.
- Validators on typed reactive forms mirror the backend rules from the contract; errors show on
  touched + invalid, never pristine. Client validation is UX; the server re-validates everything.

## 5. UI States & UX Contract

Every routed view and every `resource`-backed block implements **all four states** — a missing state
is a review blocker:

| State | Rule |
|---|---|
| Loading | Skeletons sized to the final layout (exact heights/aspect ratios) — zero CLS by design; never spinner-only |
| Empty | Distinct from error; explains why and offers the next action (e.g. empty cart → "browse catalog") |
| Error | Human-readable message from the mapped `ApiError` + a retry action (`resource.reload()`); never a dead end, never a raw status code |
| Success | The designed view, per spec at every defined breakpoint (375 px up) |

**Optimistic UI is the exception, not the rule** — server truth wins by default, and it is opt-in
per feature via the design spec, never assumed. This document originally named add-to-cart and the
quantity stepper as the *expected* candidates before either had a design spec; `component-specs-
cart.md` §1 has since ruled definitively **against** optimistic UI for every cart mutation
(add/update/remove) — every ST-201/202/203/204/205 acceptance criterion is written to "values shown
come from the cart API's response, not a client-side recalculation," a stricter bar than this
section's general allowance. `CartStore` (ADR-0007) implements this as: user action → control enters
an in-flight/busy state → full state re-renders from the mutation's response on success, or the busy
state resolves back to the last-known-good value with an inline error on failure — no line total,
subtotal, or quantity is ever predicted client-side, so there is nothing to roll back. Optimistic UI
therefore currently has **zero** live uses in this codebase; the mechanism (apply the signal update
immediately, roll back and surface the mapped error on failure) remains available for a future
feature whose own design spec explicitly opts in, per this section's original framing. Checkout is
**never** optimistic: totals, stock reservation, and payment results are rendered only from server
responses (overview §6 — re-confirmation on total change, per-line shortage reports).

## 6. Styling Architecture

- Tailwind bound to **design-system tokens** (skill `ecommerce-design-system`): the Tailwind theme is
  populated from the token set (color, spacing, type scale, radius, motion durations) so utilities
  reference semantic tokens, not raw values. Dark mode and breakpoints ride the same tokens.
- **Dependency**: the design system itself — tokens, component specs, states, breakpoints — is
  ui-ux-designer's future deliverable. Until it lands, no visual decisions are made here; this
  section defines only the binding mechanism. Spec ambiguities go back to ui-ux-designer via the
  orchestrator; infeasibilities produce deviation reports, never silent redesigns.
- Repeated Tailwind class combinations are extracted into shared components/directives (second
  consumer rule) — no copy-pasted class soup. Motion follows motion-designer's spec with
  `prefers-reduced-motion` fallbacks.

## 7. Frontend Testing Seams

- Stable `data-testid` attributes on every interactive element (buttons, form fields, list rows) —
  the contract with test tooling; never select by class or text in tests.
- Testability by structure: presentational components test with plain inputs/outputs; signal stores
  test as plain classes with faked API services; interceptors and guards test as functions. Logic
  stays out of templates so it is reachable without DOM rendering.
- Test levels, coverage, and case categories are defined in `docs/architecture/testing-strategy.md`
  (qa-engineer) — not duplicated here.

## 8. Performance budgets (owner: performance-engineer)

- Core Web Vitals, Lighthouse mobile, 4× CPU throttle, Slow-4G: site-wide LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1. Money-path tightened: product page & search results LCP ≤ 2.0 s; add-to-cart and checkout interactions INP ≤ 150 ms (optimistic UI); checkout CLS ≤ 0.05.
- Initial bundle (`angular.json` budgets, transfer): warning 400 KB, error 500 KB. Initial carries shell + first route only.
- Per lazy route: warning 150 KB, error 200 KB per lazy chunk. New npm dependency ⇒ bundle-size delta noted in PR.
- Images: `NgOptimizedImage` everywhere; exactly one `priority` LCP image per view; LCP image ≤ 150 KB, others ≤ 100 KB, AVIF/WebP, explicit dimensions (zero image-caused CLS). Below-the-fold via `@defer` with sized placeholders.

Execution notes (frontend-lead): budgets are wired into `angular.json` so CI fails mechanically;
findings from performance-engineer are fixed within the sprint reported. No new npm dependency
without written architect approval (ADR-0002 compliance) — v1 plans **zero** additions beyond the
Angular/Tailwind baseline.

## Open Dependencies

| Blocked item | Waiting on | Owner |
|---|---|---|
| Any endpoint integration | OpenAPI contract per endpoint | backend-lead |
| Design tokens → Tailwind theme; component specs; optimistic-UI confirmation for add-to-cart | Design system deliverable | ui-ux-designer |
| Animation implementation | Motion spec | motion-designer |
| `docs/architecture/testing-strategy.md` reference (§7) | Test strategy document | qa-engineer |
