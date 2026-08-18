# ADR-0006: Session restoration on app bootstrap via a non-blocking `ENVIRONMENT_INITIALIZER`, sharing one single-flight refresh call with the reactive interceptor

> Status: Accepted · Date: 2026-08-14 · Owner: software-architect

## Context

`epic-storefront-entry.md` (ST-108, "session persists across a page reload") requires: on page
load/reload, a valid prior session is silently restored, but guest-accessible routes must render
at first paint without waiting on the check (AC-5), and — per ui-ux-designer's ruling in
`docs/design/component-specs-storefront-entry.md` §8 — the header must render in guest state
immediately, then swap to authenticated state in place with **no visible loading indicator** if
restoration succeeds (a skeleton or spinner-gated shell was explicitly rejected: "skeleton → guest
→ authenticated is *worse* than guest → authenticated").

`docs/architecture/frontend-architecture.md` §4 (owner: frontend-lead) today names only a
*reactive* mechanism: `refreshInterceptor` fires `POST /auth/refresh` on a 401 from an
already-in-flight authenticated call. It names no *proactive* mechanism that fires once at
bootstrap, before any authenticated call has been made or failed — the epic's own risk table flags
this as an open technical question for software-architect, "does not block the other seven
stories."

The backend already supports this without change:
`backend/src/main/resources/openapi/auth-openapi.yaml` documents `POST /api/v1/auth/refresh` as
cookie-authenticated (no bearer token) and states a request with **no** `refreshToken` cookie at
all gets the same 401 as an expired/reused token — "e.g. a guest visitor's session-restore probe on
app load." This is a frontend sequencing/naming gap, not a missing backend capability.

Angular 21 offers two candidate hooks for "run something once at bootstrap":
`provideAppInitializer(fn)` (the functional successor to the injection-token `APP_INITIALIZER`) and
`ENVIRONMENT_INITIALIZER` (a multi-provider token whose factories run once when the environment
injector is created). The two differ in one load-bearing way: `provideAppInitializer`'s factory
contract accepts an async function and Angular **awaits its returned Promise/Observable before
completing app initialization** — this is the exact mechanism historically blamed for delaying
first render when an initializer does I/O. `ENVIRONMENT_INITIALIZER`'s factory contract is
`() => void` — there is nothing for Angular to await, structurally.

security-engineer reviewed this decision before it was finalized (binding conditions folded into
Decision/Consequences below): the unconditional per-page-load refresh call is acceptable traffic
(same-origin, `SameSite=Strict`, no new enumeration surface) subject to devops-engineer re-verifying
nginx rate-limit sizing; the undistinguished 401 needs no server-side change; and — the one finding
that changes this ADR's scope — a shared single-flight refresh caller is required to prevent a real
correctness bug: two independent callers (the bootstrap probe and `refreshInterceptor` reacting to
an unrelated 401 during the restoration window) presenting the same not-yet-rotated refresh cookie
would make the backend's reuse-detection (security-architecture §2.3) treat the second as a replay
and revoke the whole family — a false-positive logout. security-engineer additionally flagged that
`authGuard` must **await** the in-flight restoration rather than read `SessionStore`'s synchronous
signal value, or a deep-link reload to a future protected route bounces a genuinely logged-in user
to `/login` before restoration resolves — the exact bug class ST-108 exists to prevent, and one this
epic must get right even though no route in this epic uses `authGuard` yet (it is a building block
for later epics per the epic's dependency table).

## Decision

We will:

1. **Add `SessionBootstrapService`** to `core/auth/` (alongside `SessionStore`, `authGuard`).
   Public API: `restoreSession(): void` — synchronous return, no Promise/Observable exposed to its
   caller.
2. **Register it via `ENVIRONMENT_INITIALIZER`**, not `provideAppInitializer`, in `app.config.ts`:
   ```ts
   provide(ENVIRONMENT_INITIALIZER, useValue: () => inject(SessionBootstrapService).restoreSession(), multi: true)
   ```
   The factory executes once, synchronously, when the environment injector is created — before the
   root component/router render. Because the factory body never `await`s or `return`s the HTTP
   call, Angular has nothing to wait on: the root component and first route render immediately in
   `SessionStore`'s default guest state (AC-3, AC-5), while the network call continues in the
   background. `provideAppInitializer` is rejected specifically because its factory contract
   *supports* returning an awaited Promise — using it correctly today (fire-and-forget, don't
   return the promise) is possible, but a future maintainer "fixing" it to `await` the call would
   silently reintroduce blocking bootstrap with no compiler signal. `ENVIRONMENT_INITIALIZER`'s
   `() => void` contract makes that regression structurally impossible rather than reviewer-enforced
   forever.
3. **Extract `refreshInterceptor`'s single-in-flight-refresh logic into a shared, injectable
   coordinator** — `AuthRefreshCoordinator` (or equivalent name frontend-lead assigns) in
   `core/auth/` — exposing one method that returns the same in-flight `Observable`/Promise to every
   concurrent caller instead of starting a new HTTP call per caller. `SessionBootstrapService` and
   `refreshInterceptor` both call through this coordinator; neither calls `HttpClient` against
   `/auth/refresh` directly. This is the binding fix for the false-positive-revocation race
   security-engineer identified: only one refresh call is ever in flight against a given refresh
   cookie, regardless of how many things triggered it.
4. **On 200**: the coordinator's result populates `SessionStore` (access token, user, roles) exactly
   as a reactive refresh does today — same code path, same store mutation method, no duplicated
   "populate session" logic between the two triggers.
5. **On 401 (no cookie / expired / reused)**: `SessionStore` stays in its untouched default guest
   state. Not surfaced as an error, not logged as a client-side warning — per security-engineer,
   this is the expected common case (every never-logged-in guest hits it every page load), not a
   failure. This satisfies AC-2 (no error shown) and AC-4's "network error → guest, not error state"
   with the same branch: any non-200 outcome, whatever the cause, leaves `SessionStore` at its
   default. No separate network-error-vs-401 branch exists in the frontend; the OpenAPI contract
   already collapses them server-side and the frontend has no reason to tell them apart.
6. **`authGuard` awaits the same coordinator's in-flight call** (if one is in flight) before reading
   `SessionStore`, rather than only checking the current signal value synchronously. This is a
   binding requirement of this ADR even though no story in this epic routes through `authGuard` yet
   — it is being built now as shared infrastructure for cart/checkout/orders/account
   (`frontend-architecture.md`'s named future consumers), and getting it right once here is cheaper
   than every later epic discovering the deep-link-reload race independently.

## Options Considered

| Option | Pros | Cons |
|--------|------|------|
| **A (chosen) — `ENVIRONMENT_INITIALIZER`, fire-and-forget, shared single-flight coordinator, `authGuard` awaits it** | Structurally cannot block bootstrap (factory contract is `() => void`); closes the reuse-detection false-positive race and the deep-link `authGuard` race in the same change; reuses `refreshInterceptor`'s existing "populate session on refresh success" code path, no duplication | One more shared primitive in `core/auth/` to name and document; `authGuard` gains a small async-await branch instead of a trivial signal read |
| B — `provideAppInitializer`, awaited (classic pattern) | Idiomatic "run once at startup and be done" API; simplest mental model — nothing renders until restoration is known either way | Directly violates AC-3/AC-5 and ui-ux-designer's §8 ruling — blocks first paint of guest-accessible routes on a network round trip; reintroduces the exact regression ("every reload silently logs the user out" becomes "every reload silently *delays*") the epic's scope note warns against |
| C — `provideAppInitializer`, fire-and-forget (functionally identical to A at runtime) | Zero difference in behavior from A today; slightly more familiar API name to developers coming from older Angular | Contract footgun: the factory signature legitimately accepts an awaited Promise, so "don't await it" is a convention enforced only by code review, not by the type/contract itself — one well-intentioned edit away from silently becoming Option B |
| D — Do nothing; ship ST-108 without a bootstrap mechanism, reactive refresh-on-401 only | Zero new code | Does not implement ST-108: a reload with no prior failed authenticated call never triggers refresh, so every reload shows guest state regardless of a valid session — AC-1 fails outright; explicitly called out in the epic as a regression versus what the security model already supports |

Every option was evaluated against "do nothing" (D) honestly: D is not a smaller version of this
feature, it is the absence of it.

## Rationale

Ranked against the global-rules priority order:

1. **Correctness/security** — three concrete protections this decision provides, all identified or
   confirmed by security-engineer: (a) fail-safe default — any non-200 outcome, 401 or network
   error alike, leaves the user a guest, never a false "authenticated" state (AC-2/AC-4); (b) the
   shared single-flight coordinator prevents a false-positive session revocation from two
   concurrent refresh calls colliding with the backend's one-time-use rotation
   (security-architecture §2.3); (c) `authGuard` awaiting the in-flight restoration prevents a
   genuinely logged-in user being bounced to `/login` on a deep-link reload — a bug this epic must
   not ship into the shared guard even though it has no consumer yet.
2. **Maintainability** — `ENVIRONMENT_INITIALIZER` over `provideAppInitializer` (Option C) is chosen
   specifically because the safer behavior is guaranteed by the API's contract, not by a convention
   someone has to remember on every future edit — boring and structurally safe beats clever and
   reviewer-policed (global rules KISS).
3. **Testability** — `SessionBootstrapService` and `AuthRefreshCoordinator` are plain injectable
   classes, fakeable in isolation exactly like every other `core/auth/` singleton; the "does not
   block first paint" property is the one thing worth an explicit test (see Compliance).
4. **Performance** — adds zero cost to first paint (nothing is awaited); adds one HTTP round trip
   per full page load for every visitor, guest or not — an accepted, bounded cost flagged to
   devops-engineer as a rate-limit-sizing follow-up, not a performance-budget violation (this is a
   single request, not a render-blocking one).
5. **Scalability** — not a driver; noted only to confirm no scalability rationale was invented to
   justify this (global rules constraint: no designing for hypothetical scale).

## Consequences

- **Positive**:
  - ST-108 is fully satisfiable against the existing backend contract — zero backend changes.
  - The single-flight coordinator closes a latent race (`refreshInterceptor` vs. a second
    concurrent caller) that would eventually have been hit by the very next epic (cart
    merge-on-login fires an authenticated call right after login) even without ST-108 — fixing it
    once here instead of once per future epic.
  - `authGuard`'s correctness (await, don't just read) is established before any route depends on
    it, per the epic's own "built once, not duplicated" requirement.
- **Negative / accepted trade-offs**:
  - Every page load — including every anonymous guest who has never logged in — now issues a
    speculative `POST /auth/refresh`. This changes the endpoint's baseline traffic profile from
    "tracks authenticated-session churn" to "tracks total page loads," which the current
    `/api/v1/auth/**` nginx rate-limit zone (security-architecture §5.2) was not sized against.
  - `authGuard` gains a small async-await branch where a trivial synchronous signal check would
    otherwise suffice — accepted; the alternative is the exact deep-link false-guest bug security-
    engineer flagged.
  - `ENVIRONMENT_INITIALIZER`'s `() => void` contract is not mechanically enforced against someone
    smuggling an awaited call inside a `.then()`/`async` IIFE that the outer function still doesn't
    return — the contract removes the *easy* way to reintroduce blocking bootstrap, not every way;
    the review checklist item in Compliance covers the rest.
- **Follow-up work created**:
  - devops-engineer: re-verify/re-size the `/api/v1/auth/**` nginx rate-limit zone against the new
    unconditional per-page-load refresh baseline (security-engineer finding A) — a traffic spike
    (e.g. a shared link going viral) must not trip 429s that also throttle real login/refresh calls
    sharing that zone.
  - backend-lead: confirm `auth.refresh_reuse_detected` (security-architecture §2.8) fires strictly
    on a *presented* already-used token, never on an absent/unknown cookie, and that any ops
    alerting on `/auth/refresh` keys off that log event specifically rather than raw 401 count,
    which this change makes dominated by normal guest noise (security-engineer finding B).
  - frontend-lead: update `docs/architecture/frontend-architecture.md` §1 (component diagram) and
    §4 (API integration layer) to name `SessionBootstrapService`, `AuthRefreshCoordinator`, and the
    `ENVIRONMENT_INITIALIZER` registration, closing the doc gap the epic's risk table flagged —
    that document is frontend-lead's, this ADR is the source decision it must reflect.
  - frontend-lead: when `checkout`/`orders`/`account` land and first route through `authGuard`,
    verify the await-the-coordinator behavior specified in Decision item 6 rather than re-deriving
    it — it is already decided here.

## Compliance

- Review checklist (software-architect gate): any PR touching `core/auth/` that adds a second,
  independent caller of `POST /auth/refresh` outside `AuthRefreshCoordinator` is a review-blocking
  finding.
- Review checklist: the `ENVIRONMENT_INITIALIZER` factory body must not `await` or `return` the
  coordinator's call — not mechanically enforceable by the type system alone (see Consequences), so
  this is an explicit reviewer check, not just a lint rule.
- test-engineer: an automated bootstrap-level test (e.g. `TestBed` with a delayed/never-resolving
  mocked `/auth/refresh` response) asserting the root route's guest-state content renders before
  the mocked call resolves — the executable proof of AC-3/AC-5, not just a design claim.
- test-engineer: a test asserting that two near-simultaneous triggers of refresh (bootstrap +
  interceptor) result in exactly one `POST /auth/refresh` network call — the executable proof of the
  single-flight guarantee in Decision item 3.

## Quality Gates

- [x] Numbered sequentially in `docs/adr/`, never reuses a number
- [x] All affected agents can act on this decision without asking follow-ups
- [x] Superseded ADRs updated with a pointer to this one (none superseded; this is the first ADR
      touching frontend bootstrap sequencing)
