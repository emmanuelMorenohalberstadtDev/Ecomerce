# User Story ST-108: Session persists across a page reload

> Epic: `epic-storefront-entry.md` · Priority: Should · Owner: product-owner

## Story

**As an** authenticated user
**I want** to stay logged in if I reload or reopen the site in the same browser
**so that** a refresh or an accidental tab close doesn't force me to log in again every time.

## Acceptance Criteria

```gherkin
AC-1 (happy path — session restored on reload):
  Given a user logged in previously and their session has not expired or been revoked
  When they reload the page or reopen the site in the same browser
  Then the site restores the authenticated state without asking them to log in again
  And this restoration is transparent — no visible flash of "guest" state followed by a jarring
    switch to "authenticated" that reflows the page

AC-2 (expired/revoked session on reload):
  Given a user's session is no longer valid (expired past its absolute lifetime, or revoked — e.g.
    after a logout that happened elsewhere, or reuse-detection revocation per
    security-architecture §2.3)
  When they reload the page or reopen the site
  Then they are shown as a guest
  And no error is shown for this expected case — it is treated as "not logged in," not a failure

AC-3 (reload while never having logged in):
  Given a visitor has never logged in on this browser
  When they load or reload the site
  Then they are shown as a guest with no attempt to present a false "checking session" delay that
    blocks the page from being usable

AC-4 (error case — restoration check fails):
  Given the session-restoration check cannot reach the server (network error or service
    unavailable) on load
  When the page loads
  Then the user is treated as a guest for that page load (fails safe, never fails "logged in")
  And core guest-accessible browsing (ST-101/ST-102/ST-103) remains usable regardless of the
    restoration outcome

AC-5 (restoration never blocks public browsing):
  Given the session-restoration check is still in flight
  When the user interacts with guest-accessible pages (product list, detail, search)
  Then those pages are usable immediately and are not held up waiting for the restoration check to
    resolve
```

## UX Notes

States to design: the brief "checking session" moment (if any) must not visibly block or reflow
guest-accessible content per AC-5 — coordinate with ui-ux-designer on whether this is invisible or
a minimal non-blocking indicator. No spinner-gate on the whole app shell. Accessibility: any
transient state change (guest → authenticated) must not steal focus or disorient a screen-reader
user mid-page. Link to design spec once ui-ux-designer delivers.

## Technical Notes

_Resolved by software-architect, 2026-08-14 — see `docs/adr/ADR-0006-frontend-session-bootstrap-restoration.md`._

Bootstrap mechanism: an `ENVIRONMENT_INITIALIZER` multi-provider (registered once in
`app.config.ts`) fires `SessionBootstrapService.restoreSession()` exactly once at app start. The
initializer factory is synchronous (`() => void`) — it starts the `POST /api/v1/auth/refresh` call
and returns immediately without awaiting it, so the root component and first route render in guest
state without delay (AC-3, AC-5). On 200, `SessionStore` is populated (access token, user, roles) —
the header swaps in place per `component-specs-storefront-entry.md` §8, no loading indicator. On any
non-200 outcome (401 — no cookie / expired / reused — or a network error), `SessionStore` stays
guest; not surfaced as an error (AC-2, AC-4).

The bootstrap call and `refreshInterceptor`'s existing reactive refresh (`frontend-architecture.md`
§4) both go through one shared single-flight `AuthRefreshCoordinator` in `core/auth/` — required
because two independent concurrent refresh calls would present the same not-yet-rotated cookie to
the backend's one-time-use rotation and trigger a false-positive reuse-detection revocation
(security-architecture §2.3); security-engineer confirmed this risk and the fix during ADR review.
`authGuard` must await this coordinator's in-flight call rather than only read `SessionStore`'s
synchronous value, to avoid bouncing a genuinely logged-in user on a deep-link reload — binding for
this epic's shared `authGuard` even though no route in this epic uses it yet.

No backend change required — `auth-openapi.yaml` already documents the bootstrap-probe 401 as
identical to any other refresh failure.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off, but
      each AC is written as an observable, independently verifiable outcome
- [x] Sized/decomposable in ≤ 1 iteration — bootstrap-restoration mechanism confirmed by
      software-architect (ADR-0006); no longer blocked
- [x] No unresolved *business* dependency blocks it — depends on ST-106 (login) and the existing
      refresh endpoint contract; the only open item is the technical sequencing question above,
      which is for software-architect/orchestrator, not a scope question

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
