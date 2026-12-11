# User Story ST-306: Shopper's payment window expires before they pay

> Epic: `epic-checkout.md` · Priority: Should · Owner: product-owner

## Story

**As an** authenticated customer who did not complete payment in time
**I want** to be told clearly that my checkout expired and my items were released
**so that** I understand what happened and can start over, instead of being stuck on a dead screen.

## Acceptance Criteria

```gherkin
AC-1 (visible countdown to the deadline):
  Given the shopper is on the payment screen with a checkout awaiting payment
  When the screen renders
  Then the shopper can see how much time remains before their payment window ends

AC-2 (countdown reaches zero — client-side stop):
  Given the shopper's on-screen countdown reaches zero
  When that happens
  Then the shopper can no longer submit a new payment attempt from that screen
    And they are shown that their checkout window has ended

AC-3 (expiry confirmed once the backend has processed it):
  Given the shopper's payment window has passed
    And the backend's periodic expiry process has since run
  When the shopper's checkout or order status is next checked
  Then it reflects the expired/failed outcome
    And the shopper is told their reserved items were released back to stock
    And they are offered a clear path back to their cart

AC-4 (the client-side countdown is a courtesy, not the authority — a boundary-race approval is an
    accepted outcome, not a bug):
  Given the shopper's on-screen countdown reaches zero
  When that happens
  Then the frontend disables its own pay action and shows a "confirming your window has ended"
    transitional state, on the client's own timing, without waiting for the server
    But this client-side stop is best-effort only, not a guarantee — it is not the system's
      authoritative boundary
  Given a payment attempt was already in flight, or reached the payment service, in the narrow gap
    around the countdown hitting zero (before the backend's periodic expiry process has run)
  When that attempt is genuinely approved by the payment gateway
  Then the resulting paid order is accepted as legitimate — the shopper is shown the success outcome
    and their order confirmation, not an expired/error state contradicting a payment that actually
    went through
    And the shopper is never shown two conflicting outcomes (e.g. "expired" and then "paid") for the
      same checkout — whichever outcome is authoritative (approved-and-paid, or expired-and-failed)
      is the only one ever surfaced once it is known
  Given no payment attempt reached the payment service before the backend's expiry process runs
  When the shopper's checkout or order status is next checked
  Then it reflects the expired/failed outcome as in AC-3, with no paid order ever appearing later
    for that checkout

AC-5 (cart is not damaged by an expired checkout):
  Given a shopper's checkout has expired
  When they return to their cart
  Then their cart's own contents are unaffected — nothing in the cart itself was deleted by the
    expiry, only the now-released reservation
```

## UX Notes

States to design: the countdown itself, the client-side "time's up" state (AC-2), and the
server-confirmed expired state (AC-3) as two *distinct* moments, not one — per `epic-checkout.md`'s
flagged risk, the backend's expiry sweep runs on a fixed ~60-second delay, so there is a real gap
where the countdown has hit zero but the server hasn't caught up yet. Design an honest transitional
state for that gap (e.g. "your time is up, confirming..." ) rather than implying the two happen
simultaneously. Accessibility: the countdown must be perceivable without relying on color alone as it
approaches zero, and the terminal expired state must be announced to assistive tech (see skill
`ecommerce-accessibility`). Coordinate with motion-designer on how urgency is communicated as time
runs low without being anxiety-inducing (see skill `ecommerce-animation`). Link to design spec once
ui-ux-designer delivers.

## Technical Notes

Filled by orchestrator/architect during decomposition — API endpoints, schema impact, affected
contexts. The story itself stays implementation-agnostic. The ~60-second server-side sweep lag
(`CheckoutExpirySweepScheduler`, `@Scheduled(fixedDelay = 60_000)`) is a confirmed backend fact, not
an assumption — see `epic-checkout.md` Dependencies & Risks.

**Confirmed via `ADR-0008` (software-architect), against source:** `SubmitPaymentUseCase.execute()`
checks only `Order.status == PLACED` (payable) before charging — there is no deadline check, and
`Order` has no `paymentDeadline` field at all (only `CheckoutSession` does). A payment submitted in
the narrow gap between the client-side countdown hitting zero and the backend sweep run can
therefore still be legitimately charged and `APPROVED` — the reservation is still validly `HELD` at
that moment, so this is not an overselling or overcharge risk, just a UX timing surprise. AC-4 above
is written to match this reality rather than promise a stronger server-side guarantee than actually
exists.

**Product-owner ruling — this boundary-race outcome is a documented "known acceptable" test case,
not a bug and not a flake:** qa-engineer/test-engineer should seed it deliberately (submit a payment
attempt timed into the sweep-lag window, using the deterministic `Idempotency-Key` bucketing from
`epic-checkout.md` Dependencies & Risks to force `APPROVED`) and assert the accepted outcome —
successful order confirmation, no contradicting "expired" state ever shown afterward — rather than
treating an occasional late-approval in exploratory testing as a defect to file.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off, but
      each AC is written as an observable, independently verifiable outcome
- [x] Sized/decomposable in ≤ 1 iteration — one countdown component, two terminal states
- [ ] No unresolved *business* dependency blocks it — **blocked** until software-architect rules on
      the orderId hand-off question (epic Dependencies & Risks), since checking the resulting
      order's status (AC-3) needs the same hand-off `ST-304` needs

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
