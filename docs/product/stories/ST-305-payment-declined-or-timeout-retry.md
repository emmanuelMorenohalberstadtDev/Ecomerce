# User Story ST-305: Shopper's payment is declined or times out and retries

> Epic: `epic-checkout.md` · Priority: Must · Owner: product-owner

## Story

**As an** authenticated customer whose payment attempt is declined or times out
**I want** to understand why and try again
**so that** I can still complete my purchase within my payment window instead of being stuck.

## Acceptance Criteria

```gherkin
AC-1 (declined):
  Given the shopper submits payment
    And the simulated gateway declines it
  When the response comes back
  Then the shopper is shown that the payment was declined, with a human-readable reason
    And their order is not paid and remains open for another attempt
    And their reservation and payment window are unaffected by the failed attempt
    And the shopper is offered a clear way to try paying again

AC-2 (timeout):
  Given the shopper submits payment
    And the simulated gateway times out rather than approving or declining
  When the response comes back
  Then the shopper is shown that the attempt didn't go through — worded distinctly from a hard
    decline, since it is inconclusive rather than refused
    And their order remains open and unpaid
    And they are offered a clear way to try again

AC-3 (retry succeeds):
  Given the shopper's previous attempt was declined or timed out
  When they submit a new payment attempt
    And it is approved
  Then the order becomes paid exactly as `ST-304`'s happy path
    And nothing about the earlier failed attempt prevents this success

AC-4 (retrying within the window, however many times, is unrestricted by this story):
  Given the shopper has one or more declined/timed-out attempts behind them
    And their payment window has not yet expired
  When they submit another attempt
  Then the attempt is processed on its own merits — this story imposes no retry-count limit

AC-5 (decline reason is human-readable):
  Given any decline reason the gateway returns
  When the shopper sees the decline
  Then the message is phrased in plain language
    And no raw enum value or system code is exposed
```

## UX Notes

States to design: declined (with reason), timed-out (visually/verbally distinct from declined), and
the retry action itself — the countdown from `ST-306` keeps running underneath all of this and should
stay visible so the shopper understands how much time they have left to keep trying. Accessibility:
each outcome (declined vs. timed-out vs. approved) must be distinguishable to assistive tech, not
only by icon/color (see skill `ecommerce-accessibility`). Link to design spec once ui-ux-designer
delivers.

## Technical Notes

Filled by orchestrator/architect during decomposition — API endpoints, schema impact, affected
contexts. The story itself stays implementation-agnostic. Each retry is a new attempt with a new
`Idempotency-Key` (mechanism, not business rule). Test fixtures for AC-1/AC-2/AC-3 should use the
deterministic `Idempotency-Key` hash-bucketing documented in `epic-checkout.md` Dependencies & Risks
(backend-lead/qa-engineer to supply concrete key values) rather than relying on chance. Same
orderId-hand-off blocker as `ST-304` applies here.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off, but
      each AC is written as an observable, independently verifiable outcome
- [x] Sized/decomposable in ≤ 1 iteration — reuses ST-304's payment screen, adds two outcome states
- [ ] No unresolved *business* dependency blocks it — **blocked** until software-architect rules on
      the orderId hand-off question (epic Dependencies & Risks); additionally needs deterministic
      `Idempotency-Key` test values from backend-lead/qa-engineer before test implementation

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
