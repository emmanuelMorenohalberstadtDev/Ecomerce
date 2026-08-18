# User Story ST-105: Visitor registers an account

> Epic: `epic-storefront-entry.md` · Priority: Must · Owner: product-owner

## Story

**As a** guest
**I want** to create an account with my email and a password
**so that** I can later log in and access account-only features (starting with checkout in a
future epic).

## Acceptance Criteria

```gherkin
AC-1 (happy path — registration succeeds):
  Given no account exists for "new@example.com"
  When a visitor submits the registration form with email "new@example.com" and a password that
    meets the minimum length policy (12+ characters, per security-architecture §2.1)
  Then the account is created
  And the visitor sees a clear success confirmation with a path to log in

AC-2 (password too short):
  Given a visitor is filling out the registration form
  When they enter a password shorter than the minimum length
  Then the form shows a validation error identifying the password field before submission is
    attempted
  And no account is created

AC-3 (duplicate email — anti-enumeration):
  Given an account already exists for "existing@example.com"
  When a visitor submits the registration form with "existing@example.com"
  Then the response shown is a generic message that does not reveal whether the email is already
    registered (identical in appearance to any other non-success registration outcome, per
    security-architecture §2.1/§2.6)
  And no second account is created
  And no way exists in the UI to distinguish this outcome from AC-1's success screen wording well
    enough to be used as an email-existence oracle

AC-4 (invalid email format):
  Given a visitor is filling out the registration form
  When they enter a value that is not a valid email address
  Then the form shows a validation error identifying the email field before submission is
    attempted
  And no account is created

AC-5 (missing required fields):
  Given a visitor submits the registration form with the email or password field left empty
  When submission is attempted
  Then the form shows validation errors identifying every missing required field
  And no request is sent until required fields are filled

AC-6 (error case — registration service unavailable):
  Given the registration service does not respond or returns an unexpected error
  When a visitor submits a valid registration form
  Then a human-readable error message is shown with a retry action
  And no misleading "account created" confirmation is shown
```

## UX Notes

States to design: form (default/touched-invalid/submitting), success confirmation, generic
non-committal outcome for AC-3 (must not visually differ from a plausible success/failure in a way
that leaks account existence — coordinate wording with security-engineer's anti-enumeration rule),
error with retry. Accessibility: label/error association, error summary announced to assistive
tech on submit, no reliance on color alone for validation state. Link to design spec once
ui-ux-designer delivers.

## Technical Notes

Filled by orchestrator/architect during decomposition — API endpoints, schema impact, affected
contexts. The story itself stays implementation-agnostic. Business rule fixed by
security-architecture §2.1/§2.6 and binding on this story: the duplicate-email case must not be
distinguishable from other non-success outcomes by status/shape — this is a hard acceptance
criterion (AC-3), not a nice-to-have.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off; note
      AC-3 requires an explicit test asserting identical response shape/status across the
      duplicate-email and generic-failure branches (per security-architecture §2.6 test contract)
- [x] Sized/decomposable in ≤ 1 iteration — single form, single endpoint
- [x] No unresolved dependency blocks it — depends on the auth register API contract existing
      (epic-level dependency)

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
