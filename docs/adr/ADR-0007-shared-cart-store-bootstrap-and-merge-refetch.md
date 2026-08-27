# ADR-0007: One root-provided `CartStore` as the sole cart-state source for badge and cart view, non-blocking bootstrap restoration, and an explicit post-login merge refetch

> Status: Accepted · Date: 2026-08-18 · Owner: software-architect

## Context

`epic-cart.md`'s Dependencies & Risks table flags an unresolved structural question: no shared,
observable cart-state store exists yet the way `SessionStore` exists for auth. `ST-206` (header
badge) and `ST-203` (cart view) both need to reflect the same cart state "without drifting or
double-fetching on every mutation," and `ST-206`'s own Definition of Ready is explicitly blocked —
"Sized/decomposable in ≤ 1 iteration" is unchecked — pending this ruling. This ADR is that ruling.

Three things make this a real design fork, not a restatement of ADR-0006:

1. **`docs/architecture/frontend-architecture.md` already sketches a *different* answer than "one
   store."** §1's component diagram and package layout show a feature-scoped `CartStore` (provided
   at the `cart` route, per §2's general "each feature store is provided on its route" rule) *and* a
   separate root-singleton `CartBadgeStore` in `core/cart/`, connected by an arrow "mutation success
   → refresh count." That document is marked "status: design-only... implementation starts only
   when the OpenAPI contract and design spec exist" — the cart OpenAPI contract did not exist until
   this epic's decomposition, so nothing has been built against that sketch yet. Two stores fed by
   two independent code paths (the cart view's own store, plus a second read that "refreshes count"
   into the badge store) is exactly the drift/double-fetch risk the epic's open question warns
   against: nothing forces those two stores to apply the same server response at the same time, and
   a page that never visits the cart route (i.e. every page except `/cart`) would need the badge
   store to fetch independently on its own schedule. This ADR overrides that sketch (Decision item
   1) and directs frontend-lead to correct the doc (Consequences → Follow-up work).
2. **The backend contract (`backend/src/main/resources/openapi/cart-openapi.yaml`) has three
   properties that make "one store, write-through" both possible and necessary, not just tidy:**
   - Every one of the five endpoints — `GET /carts/me`, `POST /carts/me`, `POST /carts/me/items`,
     `PUT /carts/me/items/{productId}`, `DELETE /carts/me/items/{productId}` — returns the **full**
     `CartResponse` (all items + subtotal), never a delta. A store that writes a mutation's response
     directly into its own state never needs a follow-up GET to "catch up" — the data to catch up
     with is already in hand.
   - **409 (optimistic-lock conflict) is possible on every one of the five endpoints, including
     the read**, because every endpoint first performs an opportunistic guest→customer merge as a
     side effect before doing its own work, and that merge's own save can lose a lock race
     independently of what the endpoint was asked to do. A per-component retry story would have to
     be invented five times; this ADR centralizes it once (Decision item 4).
   - Empty cart is modeled two ways at the wire level — 404 ("no ACTIVE cart resource") and 200 with
     `items: []` — that the epic requires to render identically. Two stores would each need this
     collapse logic; one store needs it exactly once (Decision item 5).
3. **Cart state is a mutable collection with a derived count that two simultaneous, differently-
   triggered consumers (badge, always mounted in the header; cart view, mounted only on `/cart`)
   must never disagree about** — a materially different consistency requirement than `SessionStore`,
   whose state is authenticated/not-authenticated and whose consumers (guards, header auth menu) all
   read the same one or two booleans. ADR-0006's mechanics are reused where the shape of the problem
   is the same (bootstrap sequencing, non-blocking first paint, single-flight de-duplication) and
   deliberately diverge where it is not (see Decision items 2–4).

`ST-207` (guest cart persists across reload) and `ST-208` (guest cart merges on login) both name
`ADR-0006`'s pattern as the candidate precedent in their Technical Notes. `ST-206` AC-5 requires the
badge to degrade to its empty state (not a stale or wrong number) if the fetch that would populate it
fails — the same fail-safe-default shape as ADR-0006's "any non-200 outcome leaves `SessionStore`
guest," applied to cart's empty-vs-error distinction instead of authenticated-vs-guest.

`frontend/src/app/core/auth/session-store.ts`, `session-bootstrap.service.ts`, and
`auth-refresh-coordinator.ts` were read as the concrete coding pattern to extend: a plain injectable
signal-store class (`SessionStore`), a one-shot bootstrap trigger registered via
`ENVIRONMENT_INITIALIZER` (`SessionBootstrapService`), and a single-flight coordinator so two
independent triggers never issue two concurrent calls against the same backend rotation guard
(`AuthRefreshCoordinator`). `frontend-architecture.md` §5's "server truth only, zero client-side
recalculation of totals" rule is binding on this design: the store never computes a line total or
subtotal, only relays what `CartResponse` returned; the only client-side arithmetic performed is
`itemCount` (sum of `quantity` across lines), which is item *count*, not price, and is required by
`ST-206` AC-4 to equal the server-returned total exactly — computed from the same server-returned
quantities every time, never cached or incremented independently.

## Decision

### 1. One store: `CartStore`, root-provided, in `core/cart/`

Add `CartStore` (`core/cart/cart-store.ts`), `@Injectable({ providedIn: 'root' })` — a **third**
global singleton alongside `SessionStore` and the interceptor-facing coordinators, updating
`frontend-architecture.md` §2's "exactly two" global-singleton count. It is the **only** place cart
state lives. There is no separate `CartBadgeStore` and no feature-route-provided `CartStore` for the
`cart` feature — `frontend-architecture.md`'s current sketch of both is superseded by this ADR (see
Consequences → Follow-up work). The header badge component and the `cart` feature's view component
both `inject(CartStore)` directly and read its signals; neither ever calls `HttpClient` against
`/api/v1/carts/**` itself, and neither performs its own fetch to "catch up" with the other.

Public shape:

```ts
type CartLoadStatus = 'idle' | 'loading' | 'loaded' | 'error';

interface CartLineViewModel {
  productId: string;
  productName: string;
  unitPrice: Money;
  quantity: number;
  unavailable: boolean;
  lineTotal: Money;
}

type CartMutationOutcome =
  | { kind: 'ok' }
  | { kind: 'capped' }               // add succeeded but the line was capped at 99 (ST-201/202 AC-4)
  | { kind: 'lineGone' }             // update target line no longer exists (ST-204 AC-5)
  | { kind: 'conflict' }             // 409 — store already reconciled itself via a reload
  | { kind: 'unavailable' }          // 422 — product retired/nonexistent (ST-201/202 AC-3)
  | { kind: 'error'; error: ApiError };

class CartStore {
  readonly items: Signal<readonly CartLineViewModel[]>;
  readonly subtotal: Signal<Money | null>;
  readonly status: Signal<CartLoadStatus>;
  readonly itemCount: Signal<number>;   // computed: sum of items().quantity — the badge's only read
  readonly isEmpty: Signal<boolean>;    // computed: items().length === 0

  load(): void;                                                              // fire-and-forget GET
  addItem(productId: string, quantity: number): Observable<CartMutationOutcome>;
  updateLineQuantity(productId: string, quantity: number): Observable<CartMutationOutcome>;
  removeLine(productId: string): Observable<CartMutationOutcome>;
}
```

The header badge reads only `itemCount` (and, if `ui-ux-designer` wants a distinct "unknown" vs
"zero" treatment, `status` — the epic's UX notes leave this optional). The cart view reads `items`,
`subtotal`, and `status` (to distinguish confirmed-empty from failed-to-load, per `ST-203` AC-2/AC-3
vs AC-5). Neither reads or writes the other's presentation state; both read the same signals.

`CartStore` is a plain signal store with manual `HttpClient` calls through a thin `CartApiService`
(`core/cart/cart-api.service.ts`, one typed method per endpoint, per `frontend-architecture.md` §4's
existing "one typed service per API resource" rule) — deliberately **not** built on `resource()`/
`httpResource()`. `resource()`'s contract centers on one fetch per reactive param combination and
re-fetching to get a fresh value; this store's defining behavior is the opposite — mutations write
their already-returned full response directly into state, no re-fetch — so a hand-rolled store
(the same shape as `SessionStore`) fits the actual behavior; `resource()` would fight it.

### 2. Population: mutation responses write through; a non-blocking `CartBootstrapService` seeds the store once; the badge never fetches independently

Every mutation method (`addItem`, `updateLineQuantity`, `removeLine`) sends its request and, on
success, writes the returned `CartResponse` directly into `items`/`subtotal`/`status` — **no
follow-up `GET` is ever issued after a mutation.** This is possible only because the contract
guarantees the full cart on every mutation response (Context, point 2); it is the load-bearing reason
one store suffices without polling.

All mutation calls are funneled through one internally queued pipeline inside `CartStore`
(`concatMap`, reusing `frontend-architecture.md` §2's already-documented "ordered cart mutations
(`concatMap`)" rule rather than inventing a new one) so at most one cart-mutating HTTP call is ever
in flight, and responses are applied to the store in the order the shopper issued the actions, never
out of order. The HTTP call and the store's write to its own canonical state happen unconditionally
inside that pipeline — they are not contingent on the calling component staying subscribed to the
method's returned `Observable<CartMutationOutcome>` for its full lifetime (mirroring
`AuthRefreshCoordinator`'s multicast approach): a shopper who clicks add-to-cart and immediately
navigates away still gets a durable write and an accurate badge, because unmounting the product-card
component does not cancel the in-flight request or the store's application of its result.

**Add `CartBootstrapService`** (`core/cart/cart-bootstrap.service.ts`), `providedIn: 'root'`, public
API `restoreCart(): void` — synchronous return, mirroring `SessionBootstrapService.restoreSession()`
exactly. Register it via the same `ENVIRONMENT_INITIALIZER` multi-provider in `app.config.ts`,
alongside `SessionBootstrapService`:

```ts
provide(ENVIRONMENT_INITIALIZER, useValue: () => inject(CartBootstrapService).restoreCart(), multi: true)
```

`restoreCart()` calls `CartStore.load()` and returns immediately; `load()` calls **`GET
/carts/me`**, not `POST /carts/me`. This is a deliberate choice, not a default: `POST` would
auto-create a cart row for every first-time visitor who merely loads a page and never adds anything,
turning every page view into a write. `GET`'s 404 ("no ACTIVE cart resource") is the contractually
expected, cheap, common case for a never-shopped visitor — the OpenAPI contract itself documents GET
as "safe and side-effect-free with respect to its own operation" (the opportunistic merge is the one
documented exception, and only fires when the caller is authenticated with a leftover guest cookie,
which is exactly the case that should be caught early). `load()` converts a 404 into the same
canonical empty state as a 200 with `items: []` (Decision item 5) — it is not treated as an error and
does not set `status` to `'error'`.

This *is* a `CartBootstrapService`, warranted for the same reason `SessionBootstrapService` is: the
badge is mounted in the header on every route, before any component has had a chance to visit the
cart view, so something must populate `CartStore` before the badge's first paint of real data — the
badge must never independently decide to fetch, or two consumers (badge, cart view) could each
trigger their own load and race, reintroducing the exact drift the epic's open question warns about.
It runs **non-blocking**, exactly like `SessionBootstrapService` — `ST-207` AC-5 states this in
almost the same words as `ADR-0006`'s AC-3/AC-5 ("restoration never blocks unrelated browsing"). The
justification is easier here than for session, not harder: session's `POST /auth/refresh` is a
security-sensitive token-rotation call that the backend still has to process even for a guest;
cart's `GET /carts/me` for the same never-shopped guest is a plain lookup that resolves to 404 with
no write at all. If a non-blocking, fire-and-forget bootstrap was safe to justify for the costlier
call, it is safe here.

Internally, `load()` is single-flight in the same shape as `AuthRefreshCoordinator.refresh()` — a
second call to `load()` while one is already in flight (e.g. the post-login trigger in Decision item
3 firing moments after bootstrap's own call, on a very fast connection) joins the existing in-flight
call rather than issuing a second concurrent `GET`, for the same reason `AuthRefreshCoordinator`
exists: two concurrent calls each carrying out their own opportunistic-merge check is a race the
single caller does not need to invite.

### 3. `ST-207` and `ST-208`: bootstrap covers reload; login explicitly triggers a refetch; the boundary is the login flow calling into `core/cart`, never the reverse

`ST-207` (guest cart persists across reload) is fully satisfied by `CartBootstrapService.restoreCart()`
alone — every page load, `GET /carts/me` restores whatever guest (or already-merged customer) cart
the cookie/JWT resolves to. No new mechanism beyond Decision item 2 is needed for this story.

`ST-208` (merge on login) needs one more thing that bootstrap does not cover: the merge is a side
effect of the *next* cart-touching call after login, and the header badge is visible immediately after
login completes — before the shopper has any reason to open the cart view. If nothing proactively
triggers a cart-touching call at the moment of login, the badge would keep showing the guest's
pre-merge count until the shopper happens to open `/cart`, which would read to a shopper as exactly
the drift the epic's open question exists to prevent, and would risk failing `ST-208` AC-4 ("the next
time the cart view or badge is shown, it already reflects the merged result" — "shown" includes the
badge, which is shown immediately).

**Decision: the login flow proactively calls `CartStore.load()` immediately after establishing the
session, rather than `CartStore` reactively watching `SessionStore` for a guest→authenticated
transition.** Concretely, in `frontend/src/app/features/auth/components/login/login.component.ts`,
the `submit()` method's success handler currently does:

```ts
next: (response) => {
  this.submitting.set(false);
  this.sessionStore.setSession(response.accessToken, email);
  const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') ?? '/catalog';
  this.router.navigateByUrl(returnUrl);
},
```

Add one line, `this.cartStore.load();`, immediately after `setSession(...)` (line 135) and before
navigation. This is fire-and-forget, same as bootstrap's own call — login must not be held up waiting
for the merge to resolve (`ST-208` AC-4's "no additional step, screen, or delay"); `load()`'s
single-flight/write-through behavior means the badge picks up the merged count as soon as the
response lands, with no interim "0/unknown" flash, because `load()` only replaces `items`/`subtotal`
atomically on response — it does not clear them first. `RegisterComponent` does not call
`setSession` itself today (registration does not auto-authenticate in the current implementation), so
no equivalent call is needed there; if that changes, the same one-line addition applies at whatever
point `SessionStore.setSession` is called after registration.

**Boundary statement:** `core/auth` (`SessionStore`, `AuthRefreshCoordinator`,
`SessionBootstrapService`) has zero knowledge of `core/cart` — no import, no dependency, in either
direction. The coupling lives entirely in `features/auth`'s login component, which already legitimately
depends on both `core/auth` (to set the session) and now `core/cart` (to trigger the refetch), the
same way a container component is allowed to orchestrate two core singletons it needs. This is
explicit orchestration at one call site, not an implicit cross-core reaction — `CartStore` is not
given an `effect()` that watches `SessionStore.isAuthenticated`, both because
`frontend-architecture.md` §2 already treats "an effect that sets another signal [or triggers another
store's action] is a review-blocking design error" as settled, and because an implicit watcher would
also fire on every session restoration on reload (`ADR-0006`'s bootstrap), which is unnecessary —
those requests never carry a leftover guest cookie past the first login that already cleared it, so
`CartBootstrapService`'s own bootstrap `load()` is sufficient for the restored-session case, and only
the interactive login moment needs the extra explicit call.

### 4. 409 handled once, generically, inside `CartStore`

`CartStore` wraps every one of its five underlying API calls (the four mutations plus `load()`'s GET)
in one shared internal helper that inspects the mapped `ApiError.status` from
`problemDetailsInterceptor` (`frontend-architecture.md` §4) after any failure:

- **`409`** (any endpoint): the helper calls `load()` again to reconcile canonical state from the
  server, then resolves the caller's outcome as `{ kind: 'conflict' }` (mutation methods) or simply
  completes silently (if the 409 was on `load()` itself — `load()` retries once internally on 409,
  since a lost merge race is resolved by simply asking again, then sets `status = 'error'` only if the
  retry also fails). No component ever writes its own 409-retry logic; `ST-204` AC-6 ("shown a message
  asking them to review... cart view refreshes to reflect true current contents") is satisfied by the
  store's own reconciliation plus the component rendering the `'conflict'` outcome kind.
- **`404` on `updateLineQuantity`**: the line or cart is gone (`ST-204` AC-5). The helper reloads to
  refresh canonical state and resolves `{ kind: 'lineGone' }` so the component shows the "no longer in
  your cart" message the AC requires.
- **`404` on `removeLine`**: per `ST-205` AC-4, this is explicitly **not** an error — "no error is
  shown... the line is absent either way." The helper reloads to refresh canonical state and resolves
  `{ kind: 'ok' }`, identical to a successful removal from the component's point of view.
- **`422` on `addItem`** (product retired/nonexistent): resolves `{ kind: 'unavailable' }` — no
  reload needed, nothing about the rest of the cart changed.
- **Network error / 5xx** (any endpoint): resolves `{ kind: 'error', error }`. The component shows the
  human-readable retry UI the ACs require (`ST-201` AC-5, `ST-202` AC-5, `ST-204` AC-7, `ST-205` AC-5,
  `ST-203` AC-5 for `load()` failures); retrying means the component calls the same `CartStore` method
  again — the store does not auto-retry a genuine service failure, only a 409's own reconciling
  reload.
- **`capped` detection** (`ST-201`/`ST-202` AC-4): `addItem` compares the target line's quantity
  immediately before the call to the quantity in the successful response; if the response quantity is
  less than the naive pre-call-quantity-plus-requested sum, it resolves `{ kind: 'capped' }` instead of
  `{ kind: 'ok' }`. This computation lives in `CartStore`, not the component — the component never
  does its own arithmetic on cart quantities (§5 of `frontend-architecture.md`).

This is the generic mechanism the epic's open question asks for: frontend-lead's five call sites
(`ST-201`/`ST-202`'s add controls, `ST-204`'s quantity control, `ST-205`'s remove control, `ST-203`'s
initial load) each call one `CartStore` method and switch on a small closed `CartMutationOutcome`
union — none of them invent retry, reload, or conflict-detection logic themselves.

### 5. The 404-vs-zero-items duality collapses inside `CartStore`; components never see it

`load()`'s response handling treats an HTTP 404 from `GET /carts/me` ("no ACTIVE cart resource")
identically to a 200 response body of `{ items: [], subtotal: null }`: both set
`items = []`, `subtotal = null`, `status = 'loaded'`. Every mutation response already comes as a real
`CartResponse` (removing the last line returns `200` with `items: []` directly, per the contract's own
"full cart summary after the removal" guarantee), so no analogous collapse is needed on the mutation
path — it only ever arises on `GET`. Components (badge, cart view) read only `items`/`subtotal`; they
never see a 404, never branch on "was there no cart resource or an empty one," and never need to. The
`status` signal exists solely to distinguish *confirmed* empty (`'loaded'`, `items: []`) from *unknown
because the load failed* (`'error'`) — needed because `ST-203` AC-2/AC-3 (empty state) and AC-5 (error
state, with retry) are visibly different treatments in the cart view, even though both leave
`items: []`. The badge does not need this distinction (`ST-206`'s UX notes call it optional) and can
render purely from `itemCount`, which is `0` in both cases — satisfying AC-5's "shows the 'nothing in
cart' state rather than a stale or incorrect number" for free, since a failed load never writes a
nonzero `itemCount` in the first place.

## Options Considered

| Option | Pros | Cons |
|--------|------|------|
| **A (chosen) — one root-provided `CartStore`; mutation responses write through directly; non-blocking `CartBootstrapService` via `ENVIRONMENT_INITIALIZER`; login flow explicitly calls `CartStore.load()`; 409/404 duality handled once inside the store** | Structurally impossible for badge and cart view to drift — they read the same signals; zero extra network calls beyond what each screen already needs (no follow-up GETs after mutations); reuses the exact bootstrap/single-flight shape already proven in ADR-0006; centralizes the five-endpoint 409 surface in one place instead of five | A third root singleton to document (`frontend-architecture.md` §2's "exactly two" count must be revised); the store is slightly larger than a typical feature store because it owns generic error/conflict mapping, not just data |
| B — keep `frontend-architecture.md`'s existing sketch: feature-scoped `cart` `CartStore` + root `CartBadgeStore`, badge store "refreshes count" after mutations | Matches what's already drawn in the doc; badge store is trivially small (just a count) | Exactly the drift/double-fetch risk the epic's open question exists to rule out: two stores, two independent code paths reading (or re-deriving from) the same server response; the badge store must define its *own* fetch trigger for every route that isn't `/cart`, which either means polling, a second GET per mutation, or an ad hoc event bus between the two stores — none of which the epic or the contract calls for |
| C — no shared store; badge and cart view each hold local component state, refetching `GET /carts/me` on their own mount/interval | Simplest possible component code, zero new `core/` module | Directly the failure mode the epic's open question names ("double-fetching on every mutation"); guarantees drift during the window between a mutation on one screen and the other screen's next independent refetch; violates `frontend-architecture.md` §2's derivation rule ("never store what can be computed... one source of truth") by construction |
| D — `resource()`/`httpResource()`-based store, re-fetching after every mutation instead of writing the mutation's own response through | Idiomatic modern Angular async-data pattern per `frontend-architecture.md` §2's general resource-API guidance | Throws away the contract's own guarantee that every mutation already returns the full cart — turns zero-extra-request mutations into one-extra-GET-per-mutation for no benefit; `resource()`'s per-param-refetch model does not naturally express "apply this specific response I already have," fighting the pattern rather than using it |

Every option was evaluated against "do nothing" (no shared store, Option C in effect) honestly: doing
nothing does not implement `ST-206` at all — its Definition of Ready is explicitly blocked on this
ruling — and reopens `ST-203`/`ST-204`/`ST-205` to invented, inconsistent per-component fetch and
error-handling logic that the epic's Success Metrics ("the header badge's count matches the cart's
actual total item count in 100% of automated assertions") specifically forbid.

## Rationale

Ranked against the global-rules priority order:

1. **Correctness/security** — one store reading/writing one canonical state is the only design of the
   four considered that makes badge/cart-view drift structurally impossible rather than
   convention-policed; the generic 409/404 handling (Decision item 4) prevents five independently
   written, possibly-inconsistent conflict-recovery paths, each a chance to get the "reload vs. don't
   reload," "show a message vs. stay silent" distinction wrong per-endpoint.
2. **Maintainability** — reusing `SessionBootstrapService`/`AuthRefreshCoordinator`'s proven shape
   (non-blocking `ENVIRONMENT_INITIALIZER`, single-flight join) means frontend-lead is extending an
   established, already-reviewed pattern rather than inventing cart-specific bootstrap mechanics from
   scratch; Option D's `resource()` idiom is rejected here specifically because forcing this contract's
   shape into it would be the clever-over-boring choice the global rules' KISS preference warns
   against.
3. **Testability** — `CartStore` and `CartBootstrapService` are plain injectable classes, fakeable
   exactly like `SessionStore`/`SessionBootstrapService`; the closed `CartMutationOutcome` union gives
   test-engineer a small, enumerable set of cases per mutation method instead of five endpoints' worth
   of ad hoc error-shape assertions.
4. **Performance** — zero extra HTTP calls versus the naive "refetch after every mutation" approaches
   (B, D): every mutation's own response is the store's next state. Bootstrap adds one `GET` per page
   load (a plain lookup, cheaper than session's `POST /auth/refresh`, same non-blocking justification
   as ADR-0006 with an easier case to make).
5. **Scalability** — not a driver; noted only to confirm no scalability rationale was invented (global
   rules constraint against designing for hypothetical scale).

## Consequences

- **Positive**:
  - `ST-206`'s Definition of Ready blocker is resolved: the badge's shared-state mechanism is now
    fully specified, unblocking its sizing.
  - `ST-203`–`ST-208` all consume the same five-method, one-store API — no story needs its own
    bespoke fetch/error-handling design.
  - The five-endpoint 409 surface and the 404-vs-empty-cart duality are each handled in exactly one
    place, closing two classes of bug (drift, inconsistent empty-cart rendering) before any component
    code is written against them.
  - The single-flight `load()` guard closes a latent race between `CartBootstrapService` and the
    post-login trigger firing close together, the same class of fix `AuthRefreshCoordinator` already
    proved out for `/auth/refresh`.
- **Negative / accepted trade-offs**:
  - `frontend-architecture.md`'s existing package/diagram sketch (feature `CartStore` +
    root `CartBadgeStore`) is wrong and must be corrected (Follow-up work below) — this is flagged now,
    before any code was written against it, specifically because that document is marked design-only
    with no implementation yet.
  - `core/` gains a third root-provided singleton, revising the "exactly two" language in
    `frontend-architecture.md` §2.
  - `CartStore` is a larger, less trivial class than a typical feature store (it owns the
    concatMap-queued mutation pipeline and the generic 409/404/422 mapping) — accepted, because
    distributing that logic across five call sites is a strictly worse outcome (Options B/C/D above).
- **Follow-up work created**:
  - frontend-lead: update `docs/architecture/frontend-architecture.md` §1 (package layout and
    mermaid diagram — remove `CartBadgeStore`, move `core/cart/` to hold `CartStore`,
    `CartBootstrapService`, `CartApiService`; redraw `HDR` and the `cart` feature both pointing at
    `CartStore`), §2 (global singleton count and list), and §4 (name `CartStore`/`CartBootstrapService`
    the way §4 already names `SessionBootstrapService`/`AuthRefreshCoordinator`) to reflect this ADR —
    the same closing-the-doc-gap follow-up ADR-0006 created for auth bootstrap.
  - frontend-lead: implement the one-line addition to
    `frontend/src/app/features/auth/components/login/login.component.ts`'s `submit()` success handler
    (Decision item 3) when `ST-208` is implemented.
  - qa-engineer/test-engineer: the badge/cart-view non-drift property (`ST-206` AC-4, epic Success
    Metrics) and the "mutation response writes through with no follow-up GET" property (Decision item
    2) are both suited to an explicit assertion — see Compliance.
  - backend-lead: this ADR's Decision item 3 (login triggers `GET /carts/me` immediately) increases
    the frequency of the opportunistic-merge check firing right at login versus the previously
    unspecified "whenever the shopper next touches the cart" — no contract change is implied (GET
    already documents this side effect), flagged only so backend-lead is aware login now reliably
    exercises the merge path on every login, not just some.

## Compliance

- Review checklist (software-architect gate): any PR adding a second cart-state-holding store, a
  component that calls `CartApiService`/`HttpClient` against `/api/v1/carts/**` directly instead of
  going through `CartStore`, or a follow-up `GET` after a mutation's own response already arrived, is
  a review-blocking finding.
- Review checklist: any PR adding an `effect()` inside `core/cart` or `core/auth` that reacts to the
  other module's signals (instead of the explicit login-flow call in Decision item 3) is a
  review-blocking finding.
- test-engineer: a test asserting that after a successful `addItem`/`updateLineQuantity`/`removeLine`
  call, `CartStore.items`/`subtotal` reflect that call's response with **zero** additional HTTP
  requests recorded (proves Decision item 2's write-through guarantee).
- test-engineer: a test asserting that a badge component and a cart-view component, both injecting
  the same `CartStore` instance, observe the identical `itemCount`/`items` after one mutation from
  either side — the executable proof of "no drift" (`ST-206` AC-4).
- test-engineer: a test asserting a 409 response on any of the five endpoints results in exactly one
  reconciling `load()` call and a `'conflict'`/silent outcome per Decision item 4's table, not a
  second attempt at the original mutation.
- test-engineer: a test asserting `GET /carts/me` returning 404 and `GET /carts/me` returning `200`
  with `items: []` produce byte-identical `CartStore` state (Decision item 5).
- test-engineer: a bootstrap-level test (mirroring ADR-0006's) asserting a guest-accessible route
  renders before a delayed/never-resolving mocked `GET /carts/me` resolves — the executable proof that
  `CartBootstrapService` does not block first paint.

## Quality Gates

- [x] Numbered sequentially in `docs/adr/`, never reuses a number
- [x] All affected agents can act on this decision without asking follow-ups
- [x] Superseded ADRs updated with a pointer to this one (none superseded as an ADR — the corrected
      document is `frontend-architecture.md`, not a prior ADR; its sketch predates this decision and
      is addressed via the Follow-up work item above, not a formal supersession chain)
