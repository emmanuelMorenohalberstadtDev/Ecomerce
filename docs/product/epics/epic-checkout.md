# Epic: Checkout & Payment

> Owner: product-owner · Status: Ready

## Business Goal

Let a shopper who has items in their cart actually buy them. Storefront Entry (first epic) got
people discovering products and identifying themselves as accounts; Cart (second epic) gave them
somewhere to collect what they want. This epic closes the loop: a shopper with a priced cart can
start checkout, get a server-authoritative total (reconfirming it if the price moved), pay via a
simulated payment gateway, and land on a confirmation of the order that resulted — with every
failure mode along the way (price drift, a stock race, a declined or timed-out payment, a lapsed
payment window) turned into a clear, non-dead-end shopper-facing state instead of a broken screen.
The entire backend (`checkout`, `order`, `payment` bounded contexts) is already implemented and
committed; this epic is about exposing that existing capability through the frontend, not designing
new backend behavior. Success is measured by (1) the full happy path — cart → checkout →
payment → confirmation — working end-to-end against the already-implemented backend, and (2) every
documented sad path (price-changed reconfirmation, stock conflict, declined/timeout payment with
retry, payment-window expiry) resolving to a clear shopper-facing outcome with zero raw errors and
zero dead ends.

## Problem Statement

Today a shopper can build a cart (Cart epic) but hits a dead end there — there is no checkout entry
point anywhere in the frontend, no payment screen, and no order confirmation view. The backend is
not the gap: `CheckoutController`
(`backend/src/main/java/com/ecommerce/checkout/presentation/CheckoutController.java`), `OrderController`
(`backend/src/main/java/com/ecommerce/order/presentation/OrderController.java`), and
`PaymentController` (`backend/src/main/java/com/ecommerce/payment/presentation/PaymentController.java`)
are fully implemented, and `checkout-openapi.yaml`/`payment-openapi.yaml` already document two of the
three contracts. An `Order` is created automatically (status `PLACED`) the moment a checkout session
reaches `AWAITING_PAYMENT` — the frontend never calls a "place order" endpoint directly, it is a side
effect of a successful checkout. Per the Cart epic's own "out of scope" note, checkout was explicitly
deferred as the next epic in the dependency chain: cart cannot become a sale until there is a path
from "cart has items" to "order paid and confirmed." This epic exists to make that already-built
backend capability usable, not to design new checkout, order, or payment behavior.

## Scope

### In scope

- Starting checkout from a priced cart, for an authenticated customer only (checkout has no guest
  path — `security-architecture.md`'s "Checkout & payment ops" row is 401 for GUEST).
- The happy path where the server's recalculated total matches what the shopper expected: stock is
  reserved immediately, a payment window opens, and the shopper moves straight to the payment step.
- The reconfirmation path where the server's recalculated total does **not** match what the shopper
  expected: the shopper is shown the new total and must explicitly confirm (or back out) before
  anything is reserved. This can repeat if the price moves again between being shown and being
  confirmed.
- A clear, specific outcome when checkout is blocked because a concurrent shopper won the last unit
  of stock (409) — at either the initial start or the reconfirmation step.
- Submitting a simulated payment for the exact server-computed order total. There is no
  payment-method form: `POST /api/v1/orders/{orderId}/payments` takes no request body beyond an
  idempotency key — the amount is always the order's own grand total, never client-supplied — so
  there is nothing for a card-detail form to submit to. The interaction is a single "pay" action
  against the simulated gateway, not a payment-details collection flow.
- Handling a declined or timed-out payment outcome with a clear, retryable path — the shopper's
  order stays open and payable, and they can attempt payment again within their window.
- Handling the payment window (and its underlying stock reservation) expiring while the shopper is
  on the payment screen — a countdown to the deadline, and a clear terminal "this checkout expired"
  state with a path back to the cart once expiry is confirmed.
- An order confirmation view: line items, quantities, prices, totals, and status of the order that
  resulted from a successful payment.
- Loading, empty/blocked, error, and success states for every screen this epic touches, following
  the same interaction pattern already established in Storefront Entry and Cart.

### Out of scope (explicit)

- **Shipping-address collection.** No backend model exists for it — `ADR-0004` states plainly: "the
  current model has no shipping-address VO." There is no address to collect, so there is no
  address/shipping-details screen in this epic. `shippingFee` is a server-computed flat value with
  no address input anywhere in the domain.
- **Payment-method data collection** (card number, expiry, CVV, saved payment methods). The payment
  endpoint's contract accepts none of this — see "In scope" above. Any such UI would have nowhere to
  submit to; it is not a smaller version of a real payment form, it is a form for data the backend
  does not accept.
- **Order history / order list browsing**, beyond reading the single order needed to reach and
  render confirmation. A full "my orders" list view is a distinct capability with its own scope
  (pagination, filtering by status) and belongs to a future order-management epic.
- **Order cancellation** (`POST /api/v1/orders/{id}/cancellation`). This epic's goal is completing a
  purchase, ending at confirmation — cancellation is a *post-purchase* order-management concern, the
  same way the Cart epic explicitly deferred checkout itself as the next thing in the chain, not a
  smaller version of the current epic. The backend's refund plumbing for a future cancel flow
  (`payment.application.listener.RefundOnOrderCancelledListener`, subscribing to
  `OrderCancelledEvent`) is already implemented and requires no rework whenever that epic is
  scheduled — noted so this deferral is not mistaken for a backend gap.
- **Promotions/coupon application at checkout.** Deferred per project state (promotions is a
  null-adapter today); `OrderResponse.couponCode` is nullable and simply renders as absent — no
  coupon-entry UI is built in this epic.
- **Account/profile management.**
- **Admin surfaces** of any kind (`AdminOrderController` and equivalents).
- **Any visual/motion design decisions** — this document states capability and behavior only; screen
  design is `ui-ux-designer`'s deliverable and motion is `motion-designer`'s.

## User Stories

| ID | Story (title) | Priority (MoSCoW) | Status |
|----|--------------|-------------------|--------|
| ST-301 | Shopper initiates checkout from the cart | Must | Ready |
| ST-302 | Shopper reconfirms a checkout total that changed | Must | Ready |
| ST-303 | Checkout is blocked by a stock conflict at the moment of starting | Should | Ready |
| ST-304 | Shopper pays for their order successfully | Must | Ready |
| ST-305 | Shopper's payment is declined or times out and retries | Must | Ready |
| ST-306 | Shopper's payment window expires before they pay | Should | Ready |
| ST-307 | Shopper views their order confirmation | Must | Ready |

Each story uses the same structure as the Cart epic's stories (`ST-201`–`ST-208`): Story, Gherkin
Acceptance Criteria, UX Notes, Technical Notes, Definition of Ready, Definition of Done.

## Dependencies & Risks

| Type | Description | Mitigation |
|------|------------|-----------|
| Dependency | OpenAPI contract for order does not exist yet — `backend/src/main/resources/openapi/order-openapi.yaml` is missing even though `OrderController` (list, detail, cancellation) is fully implemented. Same situation cart was in before its epic. | Orchestrator sequences backend-lead's contract-authoring work (documenting the already-built endpoints — list/detail are needed by this epic; cancellation only needs documenting, not building UI for) ahead of any frontend implementation touching orders. |
| Open question | **How does the frontend learn the `orderId` a checkout session produced, in order to call `POST /orders/{orderId}/payments`?** `CheckoutSessionResponse` has no `orderId` field, and by `ADR-0003`/`ADR-0004`'s one-directional cross-context rule (order depends on checkout, never the reverse, ArchUnit-enforced), checkout's own response cannot hold a reference to the order it produced without a new port method — `ADR-0003` explicitly deferred this exact case as YAGNI ("if order needs to report its id back onto the CheckoutSession it originated from, that requires a new `checkout.application.port` façade method at that time — not created now, no consumer exists yet"). Order creation is synchronous and same-thread, before the checkout POST's HTTP response returns, and `GET /orders?page=0&size=1` is fixed-sorted newest-first — whether that is an acceptable frontend-side answer or whether a small backend contract addition (e.g. adding `orderId` to `CheckoutSessionResponse`) is warranted is a structural call, not a product or frontend one. | Flagged for software-architect to rule on during this epic's decomposition. `ST-304` (pay) and everything downstream of it (`ST-305`, `ST-306`, `ST-307`) cannot leave Ready for implementation until this is settled — sequencing constraint, not a reason to hold the whole epic. |
| Open question (found during this decomposition, not previously flagged) | **What value can the frontend actually send as `expectedTotal` on `POST /checkout-sessions`?** `CartResponse.subtotal` is explicitly documented as "a display convenience only... NOT authoritative for checkout pricing" and carries no shipping or discount component. Checkout applies a **flat shipping fee that defaults to a non-zero value** (`pricing.shipping-fee`, default `5.00`, confirmed in `PricingInfrastructureConfiguration`) on top of the recalculated subtotal. That means a naive `expectedTotal` built from the cart's own subtotal will almost always differ from checkout's recalculated grand total — not because a price actually moved, but purely because the cart never knew about shipping — which would make the `PENDING_CONFIRMATION` reconfirmation path (`ST-302`) the *typical* first response to starting checkout rather than the occasional edge case `ST-301`'s "totals already match" path implies. | Flagged for software-architect: either the frontend needs a way to compute a shipping-inclusive estimate before calling checkout (requires knowing the flat-fee constant, which no endpoint exposes independently today), or the product/UX framing should treat the "confirm your total" step as a normal, expected first screen of every checkout rather than a rare correction — this materially affects how central `ST-302` is to the everyday flow, not just its acceptance criteria. `ui-ux-designer` should not design `ST-301`'s "skip straight to payment" path as the default expectation until this is resolved. |
| Dependency (confirmed, not left as a guess) | How the payment simulator produces `DECLINED`/`TIMEOUT`/`APPROVED` outcomes, needed for `ST-304`/`ST-305` test-data design. Read directly from `SimulatedPaymentGatewayAdapter`: the outcome is **deterministic**, derived from `Math.floorMod(idempotencyKey.hashCode(), 100)` — buckets `[0,90)` → `APPROVED`, `[90,95)` → `TIMEOUT`, `[95,100)` → `DECLINED` (evenly across the 5 `DeclineReason` values). Not randomized, not order/amount-dependent. | backend-lead/qa-engineer derive and document specific `Idempotency-Key` values (or a generation recipe) that land in each bucket, so `ST-304` (approved), `ST-305` (declined, timeout, retry-to-success) get deterministic, non-flaky fixtures rather than hoping a random attempt lands where a test needs it. |
| Risk (UX) | The backend's expiry sweep (`CheckoutExpirySweepScheduler`) runs on a fixed 60-second delay, not the instant a payment deadline passes — there is a real, documented lag of up to ~60s between a shopper's on-screen countdown reaching zero and the session/order actually flipping to `EXPIRED`/`FAILED` server-side. | Whoever designs `ST-306`'s countdown/expired states (ui-ux-designer) must account for this lag explicitly — e.g. a "checking..." transitional state between the client countdown hitting zero and the server confirming expiry — rather than assuming the two are simultaneous. |
| Dependency | Design spec (states, tokens, component specs) from ui-ux-designer for: the checkout entry action on the cart view, the total-confirmation screen, the payment screen (including countdown), declined/timeout/retry states, the expired-checkout state, and the order confirmation view. | Orchestrator requests design spec per story before frontend-lead implementation begins. |
| Risk | Demoing `ST-303` (stock conflict at checkout) and a genuine reconfirmation in `ST-302` needs fixture data that puts a product at exactly 1 unit of stock and a way to trigger two near-simultaneous checkout attempts against it, plus a product whose price can be changed between cart-view and checkout-start. Neither scenario is exercised by data seeded for the Storefront Entry or Cart epics. | qa-engineer/test-engineer seed these scenarios explicitly (low-stock product, a price-mutation step in the test) before Definition of Done is claimed on `ST-302`/`ST-303`. |
| Risk (carried over) | `ST-304`–`ST-307` all depend on the orderId hand-off open question above being resolved before implementation — if software-architect's ruling requires a small backend contract addition, that is new backend-lead work this epic did not originally budget for. | Orchestrator confirms the ruling and any resulting backend task before sequencing `ST-304` onward into implementation. |
| Resolved | Both open questions above (orderId hand-off, `expectedTotal`/shipping-fee framing) have been ruled on by software-architect in `docs/adr/ADR-0008-checkout-frontend-orderid-handoff-expectedtotal-framing-and-checkout-store.md`. ST-301/ST-302's framing was confirmed as written; no story text changed as a result. | frontend-lead/backend-lead build against ADR-0008 directly; this table's two open-question rows above are kept as the historical record of why the ADR exists, not as still-open items. |
| Risk (found via ADR-0008, product-owner ruling recorded here) | `SubmitPaymentUseCase.execute()` checks only `Order.status == PLACED` before charging — `Order` has no `paymentDeadline` field and no deadline guard exists server-side. A payment submitted in the ~60s gap between the client-side countdown reaching zero and the backend's expiry sweep running can still be legitimately `APPROVED` (the reservation is still validly `HELD` at that moment — not an overselling/overcharge risk, just a timing surprise relative to what the shopper's own countdown implied). `ST-306`'s AC-4 has been rewritten to state this as an accepted outcome rather than promise a stronger guarantee than the backend provides. | **Product-owner decision: defer, do not pursue in this epic.** Adding `Order.paymentDeadline` plus a real guard in `SubmitPaymentUseCase` is new backend scope (an ADR-0004 extension) that contradicts this epic's own premise of exposing already-built capability rather than designing new backend behavior, and the gap is a UX-timing surprise, not a correctness or security defect. Revisit only if product later wants a hard fairness guarantee (a shopper should never "sneak in" a payment after their window visibly closed, even though the held stock would still make it a valid charge) — not scheduled here. |

## Success Metrics

- 100% of checkout/payment/order values shown to the shopper render from the server's response body
  with zero client-side recalculation of totals (server truth only, matching
  `frontend-architecture.md` §5's existing rule).
- An authenticated customer with a cart can go from "cart has items" to a rendered order
  confirmation with zero manual workarounds, measured by an end-to-end test against the
  already-implemented backend from a clean environment.
- Every documented sad path (price-changed reconfirmation, stock conflict, declined payment, timed-out
  payment, payment-window expiry) resolves to a specific, human-readable shopper-facing state — zero
  raw error codes, zero dead-end screens — measured by one automated test per sad path.
- A shopper whose payment is declined or times out can retry and reach a paid order within the same
  payment window with zero page reload required, measured by an end-to-end test.
- Zero stories in this epic bounced by qa-engineer for untestable acceptance criteria.
- This epic's delivery unblocks a future order-management epic (order history, cancellation) with no
  rework to the order read contract this epic already depends on.

## Quality Gates

- [ ] Every story has testable acceptance criteria
- [ ] Priorities assigned (MoSCoW) and orchestrator has a sequenced plan
- [ ] Architect reviewed for structural impact (including a ruling on the orderId hand-off and the
      `expectedTotal`/shipping-fee questions above)
