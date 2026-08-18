# User Story ST-106: Registered user logs in

> Epic: `epic-storefront-entry.md` · Priority: Must · Owner: product-owner

## Story

**As a** registered visitor
**I want** to log in with my email and password
**so that** I get an authenticated session and the site recognizes me.

## Acceptance Criteria

```gherkin
AC-1 (happy path — login succeeds):
  Given an account exists for "user@example.com" with a known password
  When the user submits the login form with the correct email and password
  Then an authenticated session is established
  And the site reflects the logged-in state (e.g. account/session indicator changes from
    guest to authenticated)
  And the user is directed to the page they intended to reach (or the home/catalog page if none
    was specified)

AC-2 (wrong password):
  Given an account exists for "user@example.com"
  When the user submits the login form with that email and an incorrect password
  Then a generic "invalid credentials" error is shown
  And no session is established
  And the error does not reveal whether the email exists

AC-3 (unknown email):
  Given no account exists for "nobody@example.com"
  When a form is submitted with that email and any password
  Then the exact same generic "invalid credentials" error as AC-2 is shown (identical wording and
    presentation — no enumeration oracle, per security-architecture §2.2/§2.6)
  And no session is established

AC-4 (missing fields):
  Given the login form is submitted with the email or password field left empty
  Then a validation error identifying the missing field(s) is shown before submission is attempted
  And no request is sent

AC-5 (rate limited after repeated failures):
  Given a user has submitted several consecutive failed login attempts for the same account
  When the configured failure threshold is exceeded
  Then further attempts are rejected with a message indicating to try again later
  And no further password-guessing attempt succeeds during that cool-down

AC-6 (error case — auth service unavailable):
  Given the login service does not respond or returns an unexpected error
  When a user submits valid-looking credentials
  Then a human-readable error message is shown with a retry action
  And no session is falsely indicated as established
```

## UX Notes

States to design: form (default/touched-invalid/submitting), generic credential-error state
(identical for AC-2 and AC-3 — coordinate with security-engineer), rate-limited state, service-error
state with retry, success/redirect. Accessibility: error announced to assistive tech, focus
management on error and on successful redirect. Link to design spec once ui-ux-designer delivers.

## Technical Notes

Filled by orchestrator/architect during decomposition — API endpoints, schema impact, affected
contexts. The story itself stays implementation-agnostic. Session mechanics (access token in
memory, refresh token in httpOnly cookie) are fixed by security-architecture §2.2–2.5 and
frontend-architecture §1/§4 — this story's job is the observable login behavior, not the token
implementation.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off; note
      AC-2/AC-3 require an explicit test asserting identical response shape/status across the
      wrong-password and unknown-email branches
- [x] Sized/decomposable in ≤ 1 iteration — single form, single endpoint
- [x] No unresolved dependency blocks it — depends on ST-105 (an account must be able to exist) and
      the auth login API contract; both are epic-level dependencies, not blockers on this story's
      definition

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
