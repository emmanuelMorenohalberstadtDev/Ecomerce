# User Story ST-208: Guest's cart merges automatically on login

> Epic: `epic-cart.md` · Priority: Should · Owner: product-owner

## Story

**As a** guest who has added items to my cart
**I want** those items still in my cart after I log in or register and log in
**so that** creating an account or signing in never costs me the cart I already built.

## Acceptance Criteria

```gherkin
AC-1 (happy path — both carts non-empty):
  Given a guest has items in their cart
    And the account they log into already has its own separate cart with items from a previous
      session
  When they log in
  Then the resulting cart contains every distinct product line that was in either cart
    And for any product present in both, the resulting line's quantity reflects both carts' quantities
      combined, capped at the existing 99 per-line maximum
    And no item from either cart is silently dropped

AC-2 (guest cart empty at login):
  Given a guest with no items in their cart logs into an account that has its own existing cart
  When login completes
  Then the account's existing cart is shown unchanged

AC-3 (account has no prior cart):
  Given a guest has items in their cart and logs into an account that has no cart of its own yet
  When login completes
  Then all of the guest's items are present in the cart shown afterward

AC-4 (merge is transparent):
  Given a guest with cart items logs in
  When login completes
  Then it completes with no additional step, screen, or delay presented to the shopper for merging
    the cart — the next time the cart view or badge is shown, it already reflects the merged result

AC-5 (merged cart still surfaces unavailable lines correctly):
  Given a merge would combine a line referencing a product that has since been retired
  When the merge completes and the cart is viewed
  Then that line is shown using the same unavailable treatment defined in `ST-203` AC-4
    And its presence does not cause login or the merge itself to fail
```

## UX Notes

States to design: none new — this story's entire value is that no new UI is needed; the cart view
and badge (`ST-203`, `ST-206`) simply show correct post-login data. If ui-ux-designer judges a brief,
non-blocking acknowledgment of the merge is warranted (e.g. "we've added your saved items"), that is
their call to make, not a requirement here — AC-4 only requires that no *blocking* step is introduced.
Link to design spec once ui-ux-designer delivers, if any is produced.

## Technical Notes

Filled by orchestrator/architect during decomposition. Note the open risk recorded in
`epic-cart.md` Dependencies & Risks: the merge algorithm above is written to the general policy in
the `shopping-cart` skill, not to a read of the actual server implementation — backend-lead must
confirm the real merge behavior matches before this story leaves Ready for implementation, and
acceptance criteria may need adjustment to match confirmed behavior.

## Definition of Ready

- [x] Acceptance criteria testable and reviewed by qa-engineer — pending qa-engineer sign-off, but
      each AC is written as an observable, independently verifiable outcome
- [ ] Sized/decomposable in ≤ 1 iteration — blocked on backend-lead confirming the actual merge
      algorithm matches the policy these ACs assume (see Technical Notes and epic-level risk)
- [x] No unresolved *business* dependency blocks it — depends on `ST-106` (login, already shipped)
      and `ST-203`/`ST-206` (cart view and badge) as the surfaces that display the merged result

## Definition of Done

- [ ] All acceptance criteria have passing automated tests
- [ ] All quality gates passed (`docs/quality-gates.md`)
- [ ] Documentation updated
- [ ] Demoable from a clean environment (docker compose up)
