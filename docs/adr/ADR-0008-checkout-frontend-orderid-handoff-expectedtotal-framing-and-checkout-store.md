# ADR-0008: Frontend learns `orderId` via an order-list lookup with no backend change; checkout's total-confirmation screen is the normal first screen, not an exception; one route-scoped `CheckoutStore` covers session lifecycle, expiry-gap polling, and payment retry

> Status: Accepted · Date: 2026-08-30 · Owner: software-architect

## Context

`epic-checkout.md`'s decomposition (`ST-301`–`ST-307`) surfaced three structural questions the
product-owner flagged for software-architect, all confirmed against committed source rather than
assumed:

**1. `orderId` hand-off.** `CheckoutSessionResponse` (`checkout-openapi.yaml`) has no `orderId`
field. `ADR-0003` anticipated exactly this gap and deferred it as YAGNI: "if order needs to report
its id back onto the `CheckoutSession` it originated from, that requires a new
`checkout.application.port` façade method at that time — not created now, no consumer exists yet."
That consumer (the frontend, needing to call `POST /orders/{orderId}/payments`) now exists.
`PlaceOrderFromCheckoutUseCase` is a `@TransactionalEventListener(phase = AFTER_COMMIT)` subscriber
to `CheckoutAwaitingPaymentEvent`; no `@EnableAsync`/executor exists anywhere in the codebase
(confirmed by search), so it runs synchronously, same thread, and — because Spring commits the
`@Transactional` proxy's transaction as the use-case call returns, before the controller method that
invoked it does anything further — the `Order` row is durably committed before the checkout
controller even builds the response DTO, let alone before the HTTP response reaches the client.
`OrderController.list` (`GET /api/v1/orders?page&size`) is fixed-sorted `placedAt DESC` per
`ListOrdersUseCase`'s javadoc, ownership-scoped to the caller's own `customerId`, with no
client-supplied sort.

The concurrency question the epic asked to be checked "for real" — can a customer have two
concurrent `AWAITING_PAYMENT`/`PENDING_CONFIRMATION` sessions — is answered by
`StartCheckoutUseCase.execute()` itself: its very first check is
`checkoutSessionRepository.findOpenByCustomerId(...)`, throwing `CheckoutSessionAlreadyOpenException`
(409) if the customer already has a session in `PENDING_CONFIRMATION` or `AWAITING_PAYMENT` — run
*before* the idempotency-key lookup, documented in the use case's own javadoc as a deliberate
inventory-griefing/DoS guard (security review gate, HIGH). This makes a second concurrent
order-producing checkout for the same customer structurally impossible: the second tab's call never
reaches `CartLinesPort`, `PriceQuotePort`, `ReservationPort`, or order creation at all — it 409s
immediately against the first tab's now-open session.

Whether a backend contract addition (`orderId` on `CheckoutSessionResponse`) is legitimate under the
one-directional dependency rule was checked against the actual ArchUnit rules, not just ADR-0003's
prose:

- Rule 6 (`ArchitectureTest.contexts_communicate_only_through_ports_or_events`) is layer-agnostic on
  the *origin* side — it runs against `classes()` (every class in every layer of a context), and
  forbids a class from importing a target context's `.application.usecase`, `.application.listener`,
  `.infrastructure`, or `.presentation` packages. It does **not** forbid importing a target context's
  `.application.port` or `.domain.event` packages, from *any* layer of the origin context, including
  `presentation`.
- Rule 7 (`ArchitectureTest.no_cycles_between_bounded_contexts`) is the rule that actually settles
  this: `slices().matching("com.ecommerce.(*)..")` groups **every package of a bounded context —
  domain, application, infrastructure, presentation alike — into one slice** and requires the whole
  set of slices to be free of cycles. `order` already depends on `checkout` (its listener imports
  `checkout.domain.event.CheckoutAwaitingPaymentEvent`). Any class in checkout — application,
  domain, *or presentation* — depending on anything in `order` (even `order.application.port`, a
  permitted target under rule 6 in isolation) creates a `checkout ⇄ order` cycle at the slice level
  and fails rule 7. A presentation-layer-only composition is therefore **not** a legal loophole
  distinct from a domain-layer coupling — the two rules combine to forbid checkout depending on
  order in any form, in any layer, full stop, for as long as order depends on checkout's event.

The other direction — order calling into a *new*, checkout-owned inbound port to write an `orderId`
back onto `CheckoutSession` — is not forbidden by either rule (order already depends on checkout).
But it cannot make `orderId` appear in the *original* `201` response body regardless: that DTO is
built from the in-memory `CheckoutSession` returned by `StartCheckoutUseCase.execute()`/
`CheckoutReservationCoordinator.reserveAndMoveToAwaitingPayment`, and the order-side listener that
would populate `orderId` fires as part of the *same* transaction's commit machinery but has no
supported way to mutate that specific in-memory object or the controller's subsequent DTO-mapping
step without either (a) the controller re-fetching the session after the use case returns (an extra
synchronous DB round-trip on every checkout-start call, paid by 100% of callers for a field only the
payment step needs), or (b) mutating a `CheckoutSession` instance across the event-listener boundary
in a way that only happens to work because nothing is `@Async` today and would silently break the
day it is. Either way, the frontend still ends up needing a follow-up call to learn `orderId` — this
option is strictly more backend work than the alternative below, for no correctness gain.

**2. `expectedTotal` / shipping-fee mismatch.** `cart-openapi.yaml`'s `CartResponse.subtotal` is
documented, twice, as "a display convenience only... NOT authoritative for checkout pricing," and
carries no shipping component. `PricingInfrastructureConfiguration.calculateEffectivePriceUseCase`
resolves `pricing.shipping-fee` (default `5.00`) via `@Value` and bakes it into
`CalculateEffectivePriceUseCase`'s constructor — this flat fee is applied to **every** checkout
recalculation and is not exposed by any endpoint, port, or field the frontend can read ahead of
calling `POST /checkout-sessions`. `CheckoutSession.requiresReconfirmation()` compares
`expectedTotal` against `recalculatedTotal.grandTotal()` for exact equality — no tolerance band.
Given shipping is always added and never zero in v1, any `expectedTotal` built from the cart's own
subtotal will differ from the recalculated grand total on effectively every checkout, regardless of
whether any real price moved.

**3. Frontend state shape.** `ADR-0006` (`SessionStore`/`SessionBootstrapService`/
`AuthRefreshCoordinator`) and `ADR-0007` (`CartStore`/`CartBootstrapService`) are the established
precedent: a plain injectable signal-store class, non-blocking `ENVIRONMENT_INITIALIZER` bootstrap
where needed, and a single-flight coordinator where two independent triggers could otherwise race.
`ADR-0007`'s root-singleton choice for `CartStore` was driven specifically by two
**independently-mounted** consumers (the header badge, mounted on every route, and the `/cart` view)
needing to observe identical state without drift or double-fetching. Checkout has no analogous
second consumer: every screen this epic adds (`ST-301`–`ST-306`'s start/reconfirm/pay/expire
screens) is reached only by navigating through the `/checkout` route tree, one screen at a time, in
a strictly linear flow with a well-defined start (leaving `/cart`) and end (paid → confirmation, or
blocked → back to cart). `ST-307`'s confirmation view is explicitly a **different** concern:
`GET /api/v1/orders/{id}` must render correctly on a fresh page load/reload/bookmark
(`ST-307` AC-2) with zero dependency on any in-memory checkout state having survived, since the
shopper may return to it long after the checkout flow itself is gone.

The countdown mechanics are a confirmed backend fact, not a UX guess:
`CheckoutExpirySweepScheduler` runs `@Scheduled(fixedDelay = 60_000)`, so up to ~60s can elapse
between `paymentDeadline` passing and `ExpirePaymentWindowUseCase`'s sweep actually flipping the
session to `EXPIRED` (and, via order's own synchronous listener chain, the order to `FAILED`).
Separately — checked while designing the polling behavior for that gap, not assumed —
`SubmitPaymentUseCase.execute()` gates a charge attempt on exactly one precondition,
`OrderPort.getForPayment(...).payable()` (i.e. `Order.status == PLACED`), and reads no deadline at
all; `Order` itself has no `paymentDeadline` field (only `CheckoutSession` does — `ADR-0004` never
plumbed it onto `Order`, since order had no prior reason to know it). **This means a payment
attempt submitted after the client-side countdown reaches zero but before the next sweep run can
still be legitimately charged and approved by the current backend** — `ST-306` AC-4's literal
wording ("does not result in a paid order") is stronger than what the implemented backend
guarantees. This is a real, confirmed gap between an acceptance criterion and shipped backend
behavior, not a frontend design choice to route around; it is called out explicitly below rather
than quietly designed past.

`payment-openapi.yaml` confirms `Idempotency-Key` semantics differ meaningfully between the two
write endpoints: checkout-session-start's replay of an already-used key is a flat 409 (no original
result returned — `StartCheckoutUseCase`'s javadoc calls this out as a deliberate simplicity choice,
"not the richer... return the original result variant"), while payment's replay of an already-used
key against the same order returns the original recorded outcome. The two therefore need different
retry semantics, not one generic "regenerate key on retry" rule.

## Decision

### 1. `orderId` hand-off: the frontend calls `GET /orders?page=0&size=1` once, immediately after the checkout call that returns `AWAITING_PAYMENT`. No backend change.

Both the `201` response to `POST /checkout-sessions` and the `201` response to
`POST /checkout-sessions/{id}/confirmation` (the only two calls that can produce `AWAITING_PAYMENT`)
are immediately followed by one `GET /api/v1/orders?page=0&size=1` call. The result's single element
is, provably, the order this checkout produced:

- Order creation is synchronous, same-thread, and already committed by the time either `201`
  response is constructed (Context, para 1).
- `StartCheckoutUseCase`'s open-session guard makes it impossible for the same customer to have a
  second checkout concurrently reach `AWAITING_PAYMENT` — a second tab's attempt 409s before
  touching cart, pricing, inventory, or order at all, for as long as the first session stays open,
  and the first session only stops being "open" once it is itself terminal (`AWAITING_PAYMENT` →
  paid, or → `EXPIRED`), at which point any subsequent checkout call is a genuinely new, sequential
  event, not a race.
- `ListOrdersUseCase`/`OrderController.list` is scoped to the caller's own `customerId` and
  fixed-sorted `placedAt DESC` — no other customer's order can appear, and no sort ambiguity exists.

No new field, port, or endpoint is required. `CheckoutStore` (Decision 3) issues this call itself,
internally, immediately on reaching the `awaitingPayment` phase, and stores the resulting `orderId`
alongside its other session state — no component ever makes this call directly.

**Known, accepted limitation carried by this choice, not solved by it:** `StartCheckoutUseCase`'s
own duplicate-safety paths — a stale idempotency-key replay (`DuplicateIdempotencyKeyException`,
409) and the open-session guard itself (`CheckoutSessionAlreadyOpenException`, 409) — return a
generic `ProblemDetail` with no session or order identifier in the body. `ST-301` AC-4 ("the shopper
ends up looking at the one session their original action produced") cannot be satisfied by *exact*
session recovery on either 409 today; the accepted resolution (Decision 3) is that the frontend
disables the checkout CTA immediately on click (preventing the common double-click case from ever
reaching the network) and, for the residual case where a genuine 409 of either kind does occur,
shows a specific "you may already have a checkout in progress" message directing the shopper back to
their cart rather than attempting to reconstruct the exact prior session. This is flagged as a
possible future backend follow-up (a "get my current open session" read), not decided or requested
here — no stated current requirement makes it more than a rare, already-safe-from-double-charge edge
case (YAGNI).

### 2. `expectedTotal`/shipping-fee: reconfirmation (`ST-302`) is the normal first screen of checkout, not a rare correction. No backend change.

`expectedTotal` is sent as the cart's own `subtotal` (the last real total the shopper actually saw)
— never `0.00` or an omitted-equivalent placeholder. This keeps the eventual reconfirmation
comparison honest and informative: the shopper sees *their* remembered total next to the server's
grand total, and in the overwhelmingly common case the difference reads as "plus shipping," a
legitimate, explicable delta — not an alarming, unexplained jump from a meaningless `$0.00`.

**Binding ruling for `ui-ux-designer`, stated explicitly per the epic's own request:** design
`ST-302`'s "confirm your total" screen as the expected, everyday first response to starting
checkout — the primary screen most shoppers will see — not as a rare exception state gated behind a
happy path. `ST-301` AC-1 (recalculated total already matches, straight to payment) remains a real,
legitimate outcome the frontend must still handle correctly, but it is not the *typical* one under
today's pricing model: shipping is a flat, always-applied, non-zero fee in v1 with no way for the
frontend to know its value ahead of the first server round trip, so a subtotal-only `expectedTotal`
will differ from the recalculated grand total on effectively every checkout regardless of whether
any catalog price actually moved. AC-1's path becomes the common case again only if a future pricing
rule makes shipping conditionally zero (e.g. a free-shipping threshold) — not true today, and not
designed for here (no stated current requirement — YAGNI).

No backend/contract change is warranted to expose the shipping-fee constant ahead of checkout. It
would only narrow, not eliminate, the reconfirmation rate (a real price move can still trigger it),
adds a second place the flat fee must be kept in sync, and there is no stated product requirement
that the fast path be the common one. If product later wants to reduce how often shoppers see the
reconfirmation screen, exposing the fee (or a shipping-inclusive quote endpoint) is a real option —
it needs its own ADR at that time, weighing it against the wire-schema and caching implications, not
a quiet addition made in passing here.

### 3. One route-scoped `CheckoutStore` for session lifecycle, expiry-gap polling, and payment attempts; confirmation is a separate, storeless read

**Not a root singleton.** Unlike `SessionStore`/`CartStore`, nothing outside the `/checkout` route
tree ever needs to read checkout or payment state — there is no header-badge-equivalent, no second
independently-mounted consumer, and no cross-route consistency requirement `ADR-0007`'s criteria
were built to protect. Checkout is a single-screen-at-a-time linear flow with a defined entry (from
`/cart`) and defined exits (paid → a *different*, storeless confirmation route; blocked/expired →
back to `/cart`). Making this a root singleton would keep payment-attempt history (decline reasons,
spent idempotency keys) resident in the global injector for the rest of the session for zero
consistency benefit — exactly the "abstraction with no second consumer in sight" this role's own
anti-patterns list warns against. Instead: `CheckoutStore` is provided in the `providers` array of
the checkout feature's parent route (mirroring `frontend-architecture.md` §2's existing "each
feature store is provided on its route" rule, already on the books, just not yet exercised by
`cart` — cart needed the exception; checkout does not), so every child route under `/checkout`
(start, confirm-total, payment) shares one instance, and Angular destroys it automatically when the
router leaves that subtree — no manual `reset()` analogous to `CartStore`'s is needed.

**One store, not two**, covering both session lifecycle and payment attempts. The two are never
observed independently — the payment screen must show the countdown (session concern) *and* the
pay/retry controls (payment concern) at the same time, and the countdown reaching zero must disable
the pay control — so splitting them into two coordinating stores would add a coordination surface
with no decoupling benefit, the same reasoning `ADR-0007` used to reject two cart stores (Option B
there), applied here to reject it pre-emptively rather than back into it later.

Illustrative shape (interfaces/signatures only, per this role's constraints — not implementation):

```ts
type CheckoutPhase =
  | 'starting'                 // POST /checkout-sessions in flight
  | 'needsReconfirmation'      // PENDING_CONFIRMATION — ST-302 screen
  | 'confirming'                // POST .../confirmation in flight
  | 'stockConflict'            // 409 reservation conflict — ST-303
  | 'awaitingPayment'          // AWAITING_PAYMENT, orderId resolved, countdown running
  | 'submittingPayment'        // POST .../payments in flight
  | 'paymentDeclined'          // last attempt DECLINED — ST-305
  | 'paymentTimedOut'          // last attempt TIMEOUT — ST-305
  | 'confirmingExpiry'         // client countdown hit zero; polling GET /orders/{id} — ST-306 AC-2/3
  | 'expired'                  // order confirmed FAILED by the sweep — ST-306 AC-3
  | 'paid'                     // order confirmed PAID — hands off to the (storeless) confirmation route
  | 'blocked'                  // empty cart, not-found/foreign session, etc.
  | 'error';                   // service unavailable, with retry

class CheckoutStore {
  readonly phase: Signal<CheckoutPhase>;
  readonly session: Signal<CheckoutSessionViewModel | null>;   // subtotal/discount/shipping/grand/expected, paymentDeadline
  readonly orderId: Signal<string | null>;                     // resolved per Decision 1, once
  readonly remainingMs: Signal<number>;                        // derived from paymentDeadline + a ticking clock signal
  readonly lastAttempt: Signal<PaymentAttemptViewModel | null>; // outcome/declineReason for ST-305
  readonly error: Signal<ApiError | null>;

  start(expectedTotal: Money): void;          // fresh Idempotency-Key generated here
  confirmTotal(confirmedTotal: Money): void;  // reuses the session's own id, no new key needed (path param, not a key)
  submitPayment(): void;                      // fresh Idempotency-Key generated here, guarded single-flight
  backToCart(): void;                         // navigates away; store is destroyed by the router
}
```

**`Idempotency-Key` generation is the store's responsibility**, and the two write paths get
different treatment, matching the two endpoints' actually-documented replay semantics (Context,
last paragraph) rather than one blanket rule:

- `start()` and `confirmTotal()` (checkout-session endpoints): a fresh `crypto.randomUUID()` per
  explicit user-initiated call. No client-side automatic retry-on-timeout is layered underneath
  these two calls specifically — a perceived timeout surfaces as `ST-301`/`ST-302`'s AC-5/AC-6
  error-with-manual-retry state, and a manual retry is a new explicit call with a new key. This is
  deliberate: silently reusing a key across an automatic retry would be the "richer" replay
  semantics `StartCheckoutUseCase`'s own javadoc says this backend does **not** implement — relying
  on it would be building the frontend against a contract the backend doesn't honor.
- `submitPayment()`: a fresh `crypto.randomUUID()` per explicit "pay"/"try again" tap, matching
  `payment-openapi.yaml`'s own wording exactly ("retry with a new `Idempotency-Key`"). Guarded
  single-flight (a second call while one is in flight is a no-op, not queued or joined) so a
  double-click cannot fire two concurrent charge attempts from the same screen — the store, not the
  component, owns this guard, the same division of responsibility `CartStore`'s mutation queue
  already established for a different reason.

**The expiry gap (`ST-306` AC-2/AC-3/AC-4) is handled as two distinct, named moments, never
conflated:** the countdown is derived from `session().paymentDeadline` against a ticking clock
signal. The instant it reaches zero, the store (a) disables `submitPayment()` client-side and (b)
transitions `phase` to `'confirmingExpiry'` and begins polling `GET /api/v1/orders/{orderId}` (the
`orderId` already resolved per Decision 1 — no need to touch the checkout session endpoint at all
for this) on a fixed interval, independent of the sweep's own 60s cadence — a 3-second poll is
frequent enough to feel responsive without meaningfully loading the server, bounded by a ~90-second
ceiling (1.5× the sweep's own interval) after which polling gives up and surfaces the generic
error-with-retry state rather than spinning forever against a genuine outage. Each poll response
resolves the gap: `order.status === 'FAILED'` → `phase = 'expired'` (AC-3's terminal state, with the
"released back to stock" messaging and a path to `/cart`); `order.status === 'PAID'` → `phase =
'paid'` (the boundary-race outcome — see the flagged gap below); otherwise keep polling.

**Explicitly flagged, not resolved by this ADR:** the confirmed fact that `SubmitPaymentUseCase`
has no deadline check (Context, para on `ST-306` AC-4) means the client-side stop in the paragraph
above is a best-effort UX measure, not a correctness guarantee — a payment request already in
flight, or one somehow issued through a path that bypasses the disabled UI, can still be legitimately
approved by the backend up until the next sweep run, contradicting `ST-306` AC-4's literal wording.
Closing this fully would require plumbing `paymentDeadline` onto `Order` and adding a deadline check
to `SubmitPaymentUseCase` — a real extension of `ADR-0004`'s hand-off shape, requiring its own ADR
to decide whether checkout's `paymentDeadline` belongs on the order snapshot at all (it is currently,
deliberately, a checkout-only concept) or whether the sweep interval should simply tighten instead.
Not decided here; surfaced to product-owner/backend-lead as a finding, not a request.

**Confirmation (`ST-307`) is a separate, storeless route.** It reads `GET /api/v1/orders/{id}`
directly (a plain typed `OrderApiService` call, `resource()`/`httpResource()`-shaped — a single
re-fetchable read with no write-through concern, unlike `CartStore`, so the API this role rejected
for cart in `ADR-0007` is the *correct* fit here) with no dependency on `CheckoutStore` having
survived. This is what makes `ST-307` AC-2 (reload/bookmark a confirmation later) correct by
construction rather than by convention: there is nothing in-memory to have gone stale, because
nothing in-memory is consulted at all.

`OrderApiService` (one typed method per `order` endpoint the frontend needs — list, get-by-id — per
`frontend-architecture.md` §4's "one typed service per API resource" rule) is placed under `core/`,
not inside the `checkout` feature, precisely because both `CheckoutStore` (Decision 1's lookup) and
the standalone confirmation route need it, and a future order-history epic will need it again — the
same reasoning that already put `CartApiService` in `core/cart/`.

## Options Considered

**Decision 1 — orderId hand-off**

| Option | Pros | Cons |
|--------|------|------|
| **A (chosen) — `GET /orders?page=0&size=1` right after `201`, no backend change** | Zero backend change; provably correct given the source-verified single-open-session-per-customer invariant; reuses an endpoint `ST-307` already needs, so no throwaway code | Relies on a real invariant enforced elsewhere (`StartCheckoutUseCase`'s guard) rather than being locally self-evident from the checkout response alone — a future change to that guard would need to re-open this ADR |
| B — add `orderId` to `CheckoutSessionResponse`, populated by checkout calling into order | **Illegal as analyzed**: any checkout-origin dependency on `order` (any layer, including presentation) closes a cycle against `order`'s existing dependency on `checkout` and fails `ArchitectureTest.no_cycles_between_bounded_contexts` (rule 7) — not merely inadvisable, mechanically forbidden today |
| C — add `orderId` to `CheckoutSessionResponse`, populated by order writing back through a new checkout-owned inbound port | Legal under both rule 6 and rule 7 (order already depends on checkout) | Cannot appear in the *original* `201` body regardless (the DTO is built before/independent of the write-back being visible to it) without an extra synchronous re-fetch on every checkout-start call or fragile cross-listener object mutation; the frontend still ends up needing a follow-up call — strictly more backend/db-engineer work than Option A for no correctness gain |
| D — do nothing; leave `ST-304`–`ST-307` blocked | Zero effort | Does not implement the epic; the epic's own risk table already treats this as a hard blocker on four stories |

**Decision 2 — `expectedTotal`/shipping-fee framing**

| Option | Pros | Cons |
|--------|------|------|
| **A (chosen) — reconfirmation is the normal first screen; `expectedTotal` = cart subtotal; no backend change** | Zero backend change; the reconfirmation comparison stays honest and explicable ("plus shipping"); matches what the pricing model actually does today | The "immediate success" happy path (`ST-301` AC-1) is not the common case under current pricing — must be communicated clearly to `ui-ux-designer` and `qa-engineer` so it isn't designed/tested as the default |
| A′ — same, but send `0.00`/omitted-equivalent instead of the real subtotal | Marginally simpler to type | Produces a jarring, unexplained "$0.00 → $47.99" comparison on the reconfirmation screen — worse UX for zero benefit, since the field is never used as arithmetic input either way |
| B — expose the shipping-fee constant (or a quote endpoint) so the fast path is reachable in normal operation | Narrows how often shoppers see reconfirmation | Real new backend contract surface for a problem with no stated product urgency; only narrows, doesn't eliminate, the reconfirmation rate (genuine price moves still trigger it); needs its own ADR to weigh caching/sync-drift if ever pursued |
| C — do nothing; let frontend-lead pick ad hoc | Fastest to type | Directly the "undecided in chat" anti-pattern this role exists to prevent; `ui-ux-designer` cannot safely design `ST-302` as exception-or-normal without a ruling |

**Decision 3 — frontend state shape**

| Option | Pros | Cons |
|--------|------|------|
| **A (chosen) — one route-scoped `CheckoutStore` (session + payment combined), confirmation storeless via `OrderApiService`** | No root-singleton cost for state nothing else reads; one enumerable `CheckoutPhase` union instead of two stores' worth of cross-referencing signals; confirmation is correct-by-construction on reload since it depends on nothing in-memory | A slightly larger single class than a pure "session only" store would be — accepted, same trade-off `ADR-0007` accepted for `CartStore`'s size |
| B — root-provided `CheckoutStore`, mirroring `CartStore`/`SessionStore` exactly | Consistent "every core concern is a root singleton" mental model | No second consumer ever justifies it; keeps payment-attempt history resident for the rest of the session for no benefit — the exact anti-pattern this role's own guidance names |
| C — two stores: a session-lifecycle store and a separate payment-attempt store | Slightly smaller individual classes | The payment screen needs both at once (countdown disables pay control) — pure added coordination surface with no independent-consumer benefit to justify it |
| D — no store; each screen component holds local state and calls the APIs directly | Least code up front | Reinvents idempotency-key discipline, the expiry-gap poll, and the reconfirmation loop per component; exactly the "invented, inconsistent per-component logic" `ADR-0007` rejected for cart, for the same reason here |

## Rationale

Ranked against the global-rules priority order:

1. **Correctness/security** — dominant driver for all three. Decision 1's safety is not asserted, it
   is derived from a specific, named guard (`StartCheckoutUseCase`'s `findOpenByCustomerId` check)
   read in full, and from the ArchUnit rules actually in force (rule 6 *and* rule 7 together, not
   rule 6 read in isolation) — the presentation-layer-composition idea the epic asked to be checked
   is concretely, mechanically forbidden, not just discouraged. Decision 2 keeps `expectedTotal`
   truthful (the shopper's real last-seen total) rather than a placeholder that would make every
   reconfirmation screen misleading. Decision 3's single-flight guard on `submitPayment()` and its
   honest two-moment modeling of the expiry gap (client stop vs. server-confirmed) prevent the
   payment screen from ever implying a false state; the one correctness gap this design cannot
   close on its own (payment succeeding in the sweep-lag window) is named explicitly rather than
   hidden behind a confident-looking countdown UI.
2. **Maintainability** — all three decisions add zero new backend surface (Decisions 1 and 2) or
   reuse the exact established store shape from `ADR-0006`/`ADR-0007` where a new one is warranted
   (Decision 3), rather than inventing checkout-specific mechanics. `CheckoutPhase` as one closed
   union gives every future maintainer one place to see the whole flow, the same benefit
   `CartMutationOutcome` gave `ADR-0007`.
3. **Testability** — `CheckoutStore` is a plain injectable class, fakeable exactly like
   `CartStore`/`SessionStore`; the closed `CheckoutPhase` union and the two-moment expiry model give
   `qa-engineer`/`test-engineer` an enumerable set of states and an explicit assertion target for the
   "client stop vs. server confirm" distinction `ST-306` needs tested as two separate cases, not one.
4. **Performance** — Decision 1 adds exactly one extra `GET` per successful checkout (no polling, no
   speculative fetch); Decision 3's expiry-gap poll is bounded (≤ ~30 requests over a ≤ 90s window,
   only in the rare case a shopper's window actually lapses) and adds nothing to the common paid
   path. Decision 2 adds no network cost at all.
5. **Scalability** — not a driver in any of the three; noted only to confirm none was invented
   (global rules constraint against designing for hypothetical scale).

Every choice here is either "add nothing" (Decisions 1 and 2) or "extend the already-reviewed
`ADR-0006`/`ADR-0007` shape to a case with a genuinely different consistency requirement" (Decision
3) — boring and consistent over clever, per KISS.

## Consequences

- **Positive**:
  - `ST-304`–`ST-307` are unblocked with zero new backend/database-engineer work for the `orderId`
    hand-off itself — only `order-openapi.yaml` authorship (already tracked as an epic dependency
    for the already-built endpoints) remains outstanding on the order side.
  - `ui-ux-designer` gets an unambiguous ruling on `ST-302`'s centrality before any screen design
    starts, avoiding a redesign once the real reconfirmation rate is observed in testing.
  - `CheckoutStore`'s route-scoped lifetime means checkout/payment state — including spent
    idempotency keys and decline reasons — never outlives the flow, with no manual cleanup code
    needed (the router's own destruction of the route's injector handles it).
  - The confirmation view's correctness under reload (`ST-307` AC-2) is structural, not
    convention-policed, because it depends on nothing `CheckoutStore` holds.
- **Negative / accepted trade-offs**:
  - The `orderId` lookup (Decision 1) depends on an invariant enforced in a different use case
    (`StartCheckoutUseCase`'s open-session guard) than the one the frontend calls into for payment —
    a future change loosening that guard (e.g. to allow multiple concurrent checkouts) would silently
    break this ADR's safety argument and must re-open it. Flagged in Compliance below as a review
    trigger.
  - `ST-301` AC-4's exact-session-recovery on a duplicate-submission 409 is not achieved — the
    frontend falls back to a generic "you may already have a checkout in progress" redirect to cart
    rather than resuming the exact prior session. Accepted as a rare, already-safe (no double
    reservation/charge) edge case; not solved here.
  - `ST-306` AC-4's literal wording is not fully guaranteed by the current backend
    (`SubmitPaymentUseCase` has no deadline check) — the frontend's client-side stop at countdown-zero
    is best-effort, not a security boundary. Named explicitly rather than quietly designed around.
  - `expectedTotal` = cart subtotal means the large majority of checkouts in v1 show the
    reconfirmation screen rather than going straight to payment — an accepted, current-pricing-model
    consequence, not a bug, but a real UX-frequency shift `product-owner`/`ui-ux-designer` must design
    for deliberately.
- **Follow-up work created**:
  - `frontend-lead`: implement `CheckoutStore` (`features/checkout/`), `PaymentApiService` and
    `CheckoutApiService` (`features/checkout/`), and `OrderApiService` (`core/order/`, list + get-by-id
    methods) per the shapes sketched in Decision 1/3; wire the checkout feature's parent route with
    `providers: [CheckoutStore]`; implement the confirmation route separately, storeless, against
    `OrderApiService`.
  - `frontend-lead`: update `docs/architecture/frontend-architecture.md` §1/§2/§4 to name
    `CheckoutStore`, `CheckoutApiService`, `PaymentApiService`, and `core/order/OrderApiService` —
    the same closing-the-doc-gap follow-up `ADR-0006`/`ADR-0007` each created for their own new
    pieces.
  - `ui-ux-designer`: design `ST-302`'s reconfirmation screen as the default first screen of
    checkout (Decision 2), and design `ST-306`'s countdown with an explicit, distinct
    "confirming your window has ended..." transitional state for the sweep-lag gap (Decision 3) —
    both rulings are now binding inputs, not open questions.
  - `qa-engineer`/`test-engineer`: seed deterministic fixtures for the boundary-race outcome named in
    Decision 3 (a payment attempt landing during the sweep-lag gap can still be `APPROVED` today) so
    it is tested as a known, accepted outcome rather than discovered as a flake.
  - `product-owner`/`backend-lead`: decide, outside this ADR, whether `ST-306` AC-4's literal
    wording should be relaxed to match the current backend, or whether `Order` should gain a
    `paymentDeadline` and `SubmitPaymentUseCase` a deadline check (a real `ADR-0004` extension,
    needing its own ADR) — flagged as a finding of this decomposition, not resolved by it.

## Compliance

- Review checklist (software-architect gate): any PR adding a class under `com.ecommerce.checkout..`
  (any layer) that imports anything from `com.ecommerce.order..` is a review-blocking finding —
  `ArchitectureTest.no_cycles_between_bounded_contexts` should already fail CI for this, but it is
  named here explicitly because Decision 1's safety argument depends on this direction never opening.
- Review checklist: any PR touching `StartCheckoutUseCase`'s open-session guard
  (`findOpenByCustomerId`) must flag this ADR for re-review — Decision 1's correctness argument is
  derived from that guard's current behavior (at most one open session per customer).
- Review checklist: any PR adding a second cart/session-style root-provided store for checkout or
  payment state, or a component calling `CheckoutApiService`/`PaymentApiService`/`OrderApiService`
  directly instead of through `CheckoutStore` (for checkout/payment) or the confirmation route's own
  fetch (for orders), is a review-blocking finding, mirroring `ADR-0007`'s equivalent checklist item.
- `test-engineer`: a test asserting that after a `201 AWAITING_PAYMENT` response, `CheckoutStore`
  resolves `orderId` from exactly one `GET /orders?page=0&size=1` call with no retry loop or polling
  (proves Decision 1 is a single deterministic lookup, not a race-tolerant guess).
- `test-engineer`: a test asserting the two expiry-gap moments are distinct and both reachable —
  `phase = 'confirmingExpiry'` immediately at countdown-zero with `submitPayment()` disabled, and
  `phase` only reaching `'expired'`/`'paid'` after a polled `GET /orders/{id}` observes a terminal
  status (proves Decision 3's "checking..." state is real, not simultaneous with countdown-zero).
- `test-engineer`: a test asserting `submitPayment()` generates a new `Idempotency-Key` per call and
  `start()`/`confirmTotal()` do the same, with no shared/cached key reused across explicit user
  actions (proves Decision 3's key-generation rule).

## Quality Gates

- [x] Numbered sequentially in `docs/adr/`, never reuses a number
- [x] All affected agents can act on this decision without asking follow-ups
- [x] Superseded ADRs updated with a pointer to this one (none superseded — this closes the
      `orderId` hand-off follow-up `ADR-0003` explicitly deferred, and extends `ADR-0006`/`ADR-0007`'s
      frontend-store pattern to a case with a deliberately different consistency requirement)
