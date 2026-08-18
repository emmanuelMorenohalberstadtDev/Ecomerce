# User Story ST-107: Authenticated user logs out

> Epic: `epic-storefront-entry.md` · Priority: Must · Owner: product-owner

## Story

**As an** authenticated user
**I want** to log out
**so that** my session ends and nobody else using this device can act as me.

## Acceptance Criteria

```gherkin
AC-1 (happy path — logout ends the session):
  Given a user is logged in with an active session
  When the user chooses to log out
  Then the session is ended server-side (not just hidden client-side)
  And the site reflects the logged-out state (session indicator reverts to guest)
  And the user is returned to a public page (e.g. catalog or home)

AC-2 (post-logout access is blocked):
  Given a user has just logged out
  When any previously-available authenticated action is attempted again without logging back in
  Then it behaves exactly as it would for a guest who was never logged in — no leftover access

AC-3 (logout while offline/service unavailable):
  Given the logout request fails to reach the server (network error or service unavailable)
  When the user attempts to log out
  Then the user is informed logout could not be confirmed and is offered a retry
  And the UI does not falsely claim the session was ended while the server-side session may still
    be active

AC-4 (logout is available from anywhere while authenticated):
  Given a user is logged in
  When they are on any page of the site covered by this epic
  Then a logout action is reachable without needing to navigate to a specific settings page
    (account/profile UI is out of scope for this epic, so logout cannot depend on it)
```

## UX Notes

States to design: logout affordance within the shared header/session menu, confirmation of
logged-out state, error-with-retry state for AC-3. Accessibility: logout control keyboard-operable
and clearly labeled (not an icon-only ambiguous control). Link to design spec once ui-ux-designer
delivers.

## Technical Notes

Filled by orchestrator/architect during decomposition — API endpoints, schema impact, affected
contexts. The story itself stays implementation-agnostic. Binding business rule from
security-architecture §2.4: logout must be a server-side revocation of the session, not a
client-side-only clear — a client-only logout fails AC-1/AC-2 and is called out there as a
review-blocking finding for whoever implements it.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off, but
      each AC is written as an observable, independently verifiable outcome
- [x] Sized/decomposable in ≤ 1 iteration — single action, single endpoint
- [x] No unresolved dependency blocks it — depends on ST-106 (a session must exist to end one); the
      auth logout API contract is an epic-level dependency

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
