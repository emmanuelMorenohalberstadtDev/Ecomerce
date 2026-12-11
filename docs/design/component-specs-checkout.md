# Component Specs — Checkout Slice

> Owner: ui-ux-designer · Tokens: `design-tokens.md` (this doc references semantic tokens only;
> **zero new tokens are introduced** — see `design-tokens.md` §0.2 and §12 below).
> Scope: `epic-checkout.md` / ST-301…ST-307. Out of scope: shipping-address collection,
> payment-method data collection, order history/list, order cancellation, promotions/coupons,
> account, admin — matches the epic's own explicit exclusions.
> All breakpoints mobile-first from 375px; verified at 375 / 768 / 1024 / 1440 / 900 (spot-check),
> same convention as `component-specs-storefront-entry.md` / `component-specs-cart.md`.
> Every interactive element: default, hover, focus-visible, active, disabled are specified — an
> unspecified state is a spec bug per `ecommerce-design-system`.
> Builds on, and does not redefine, `CartView`'s subtotal area (`component-specs-cart.md` §5),
> `ErrorRetryPanel`, `EmptyState`, `Price`, `Button`, `Skeleton` (`component-specs-storefront-entry.md`
> §9). Governing rulings: `ADR-0008` (frontend structure, `CheckoutStore`, `CheckoutPhase` union) —
> **binding on this spec** — and `ecommerce-accessibility` (loaded for this task).

## 0. Two binding rulings this spec follows explicitly

1. **`ST-302`'s "confirm your total" screen is designed as the normal, everyday first screen of
   checkout** — not gated behind, or visually subordinate to, a "happy path." §4 below designs it
   as the primary destination most shoppers land on, with calm, expected-feeling copy and layout,
   never alarm-styled (no red, no "price changed!" framing, no strikethrough-implies-markdown
   visual language).
2. **`ST-306`'s expiry is two distinct, sequential, separately-designed moments** — the client-side
   countdown-reaches-zero transitional state (§6.7, "confirming your window has ended…") and the
   server-confirmed terminal state (§6.7, expired **or** the accepted paid-boundary-race outcome) —
   never merged into one spinner-implies-something-is-broken state.

## 1. Scope, data constraints, and screen map

**`CheckoutPhase` → screen mapping** (phases per `ADR-0008` Decision 3's illustrative union):

| Phase | Screen (this spec's section) |
|---|---|
| *(cart page, pre-checkout)* | §2 CheckoutCtaButton, on the existing `CartView` |
| `starting` | §2 — a button busy-state on the cart page itself, not a separate route/screen |
| `needsReconfirmation` | §4 — Confirm-total screen (**primary**) |
| `confirming` | §4 — same screen, button busy-state |
| `stockConflict` | §5 — Stock-conflict screen |
| `awaitingPayment` | §6 — Payment screen (countdown running, pay action live) |
| `submittingPayment` | §6.4 — same screen, pay-action busy-state |
| `paymentDeclined` / `paymentTimedOut` | §6.5 — same screen, outcome panel + retry |
| `confirmingExpiry` | §6.7 moment 1 — same screen, transitional panel |
| `expired` | §6.7 moment 2a — same screen, terminal panel |
| `paid` | §6.7 moment 2b (boundary race) or §6.4 (direct) — navigates to §7, storeless |
| `blocked` | §2 (empty/already-in-progress) or §4 (stale/foreign session) depending on where it's reached |
| `error` | inline `ErrorRetryPanel` at whichever screen the call failed on |

**Data constraints that shaped this design (flagged, not incidental)**:

- `CheckoutSessionResponse` carries **no line items** — only `subtotal`/`discountTotal`/
  `shippingFee`/`grandTotal`/`expectedTotal`. Neither the confirm-total screen (§4) nor the payment
  screen (§6) can show *what* is being bought, only the money breakdown. Line items appear for the
  first time on the order confirmation page (§7), which reads the full `OrderResponse`. This is a
  contract limitation, not a design omission — flagged again in §12.
- The checkout endpoints' `409` `ProblemDetail` (stock conflict) has no structured field naming
  *which* product/line conflicted — only `type`/`title`/`status`/`detail`/`instance`. §5's copy is
  written to work without naming the item. Flagged in §12 as a real, unresolved UX gap: the cart
  view itself also carries no stock-quantity display (`epic-cart.md`'s explicit exclusion), so a
  shopper genuinely has no UI signal for *which* line to review after a conflict.
- **Entry is exclusively the cart page's CTA** (§2). `CheckoutStore` is route-scoped and holds
  `expectedTotal` only because the cart page's click supplied it (`CartStore.subtotal` at click
  time). No bare `/checkout` landing is designed independently — a direct/bookmarked hit to a
  mid-flow checkout URL with no store state populated is a routing/data-passing question for
  frontend-lead (e.g., a route resolver that redirects to `/cart` if the store has no session), not
  a visual state this spec designs.

**Layout convention**: every screen in §4/§6 is **single-column, centered, max-width 560px, at every
breakpoint** — the same "auth forms don't benefit from multi-column" reasoning
`component-specs-storefront-entry.md` §6/§7 already established for `LoginForm`/`RegisterForm`,
applied here because conversion-critical clarity beats novelty (this role's own decision
criterion): nothing about a total or a countdown benefits from a second column, and a single
narrow column keeps the one thing to do unambiguous. §7 (order confirmation, a receipt, not a
decision point) is the one screen in this spec that uses a wider **720px** centered column so its
line-item table has room, matching `CartLineItem`'s own table treatment.

## 2. ST-301 — CheckoutCtaButton, on the existing CartView

New thin `Button` wrapper (`shared/ui/`, `component-specs-storefront-entry.md` §9.5), mounted on
`CartView` (`component-specs-cart.md` §5) directly below the subtotal bar. One control, several
label/behavior states — not a fork of `Button`, the same pattern `AddToCartButton` already
established.

| State | Spec |
|---|---|
| Default — authenticated, cart has ≥1 line | Label **"Proceed to checkout."** `Button` primary, full-width at `<md`, sized-to-content at `md:`+, right-aligned under the subtotal (mirrors the subtotal's own right alignment) |
| Default — guest, cart has ≥1 line | Label **"Sign in to check out."** Same visual treatment as above — **not** a disabled/absent control. Clicking navigates to `/auth/login?returnUrl=/cart` (reusing the existing `authGuard` redirect convention, `frontend-architecture.md` §3). Chosen over hiding the control or a generic label that then surprises the shopper with a redirect: `ST-301` AC-2 requires the guest is "clearly directed to sign in," which a label change satisfies proactively rather than reactively |
| Hover / Focus-visible / Active | Reuses `Button` §9.5 states verbatim |
| In-flight (`starting` phase) | Label → **"Starting checkout…"**, inline spinner glyph, `aria-busy="true"`, **disabled the instant the click handler fires**, before the network call resolves — this is the double-click/duplicate-submission guard `ADR-0008`'s Decision 1 assigns to the frontend (`ST-301` AC-4's common case handled client-side, before ever reaching the network) |
| Cart empty at click time (`ST-301` AC-3, a race — the button is absent whenever `CartView` is already showing its own `EmptyState`, §5.2 of the cart spec) | If somehow still reachable (e.g. a stale render) and the call 422s anyway: `CartView`'s existing `EmptyState` (§5.2, unchanged copy — "Your cart is empty" / "Looks like you haven't added anything yet." / "Browse products") is what renders — no new empty variant invented, per reuse-before-invention |
| Error — service unavailable (AC-5) | Inline `ErrorRetryPanel` (extended, §8), `density=inline`, below the button: **"Couldn't start checkout — try again."** Retry re-issues `start()` with a fresh click (fresh `Idempotency-Key`, `CheckoutStore`'s job per `ADR-0008`). Cart itself is untouched — nothing about this error touches `CartStore` |
| Already-in-progress (AC-4's residual case — a genuine `409` on `Idempotency-Key` replay or the open-session guard, per `ADR-0008`'s accepted limitation) | Full-panel `ErrorRetryPanel` (extended, §8, `icon=neutral`, `action=navigate`) replaces the cart's line-item area: heading **"Checkout already in progress"**, body **"It looks like you already started checking out somewhere else, or clicked twice. Head back to your cart — nothing has been charged."** action **"Back to cart"** (a no-op navigation that simply re-renders `CartView` fresh — deliberately does **not** promise resuming the exact prior session, since `ADR-0008` states that isn't achievable) |

**A11y**: accessible name is the visible label text exactly (no `aria-label` override needed, name
is never ambiguous). Outcome is announced through the shell's shared `aria-live="polite"` region
(same utility `component-specs-cart.md` §2 uses) in addition to the visual label swap: "Starting
checkout." / "Couldn't start checkout. Try again." Reaching a new screen (§4 or §6) moves focus to
that screen's `<h1>` — see §9's consolidated focus-management table.

## 3. Starting phase — the "brief, in-flight" state in full

Per the task's own framing, `POST /checkout-sessions` is a single call and does not warrant a
dedicated full-page loading screen — §2's button busy-state above **is** the entire "starting"
design. One additional micro-state exists once the session response lands and `awaitingPayment` is
reached: `CheckoutStore` still needs to resolve `orderId` via its internal
`GET /orders?page=0&size=1` lookup (`ADR-0008` Decision 1) before `submitPayment()` is callable.

**Order-resolving micro-state** (payment screen, §6, mounts with `orderId` signal still null):
countdown and the money breakdown (§6.1) render immediately — both come from the session response
already in the store, no additional fetch needed — but the Pay action area (§6.4) shows a disabled
ghost button, label **"Preparing your payment…"**, `aria-busy="true"`, for the brief window until
`orderId` resolves. If that lookup itself fails, the phase becomes `error` and the generic inline
`ErrorRetryPanel` (§8) appears in the Pay action's slot, retry re-issues the lookup only (the
session/reservation is unaffected).

## 4. ST-302 — Confirm-total screen (PRIMARY screen of checkout)

**Heading and framing, present on every render regardless of cause**: `<h1>` **"Confirm your
total"** — deliberately neutral, never "Your price changed" or anything alarm-shaped. Directly
below it, an intro line that appears unconditionally, every time this screen renders, reinforcing
the everyday-step framing independent of whatever the specific numbers turn out to be: **"Here's
your order total, including shipping — please confirm before we reserve your items."** This line
alone carries most of the "expected step, not an exception" weight from Ruling 0.1; the
comparison-specific sentence below it (next paragraph) only adds detail on top.

**Framing sentence (computed, not price logic)**: a plain equality/subtraction check over two
values the server already returned — `grandTotal.amount − expectedTotal.amount` compared against
`shippingFee.amount` — decides which of two sentences renders. This is display-formatting logic
over server-supplied numbers, not a recalculation of any price (the grand total shown and charged
is always `grandTotal` verbatim, per `frontend-architecture.md` §5's server-truth rule):

- Delta equals the shipping fee (the common case under current pricing, per `ADR-0008`): **"That's
  your subtotal plus a {{shippingFee}} shipping fee."**
- Any other delta (a real price move, with or without shipping layered on top): **"Your total has
  changed since you added these items — here's the breakdown."**

### 4.1 TotalComparisonPanel (new component)

Anatomy, top to bottom:

1. **"What you expected"** label (`text-body-sm`, `color-on-surface-muted`) + `expectedTotal`
   value, plain text (`Price` component, plain mode) — **not** struck through. A `<del>` treatment
   is deliberately avoided: that pattern is reserved for the discounted-price semantic
   (`ecommerce-accessibility` rule 2) and would visually claim "this was a discount," which is
   never true here.
2. **"Your total today"** label + `grandTotal` value, visually emphasized by wrapping the `Price`
   component's output in a `text-h2`-styled container (not a new `Price` size variant — reuses the
   exact flagged gap `component-specs-cart.md` §5.4/§12 already named, worked around the same way,
   rather than re-flagging it independently or forking `Price`).
3. The framing sentence (above).
4. `MoneyBreakdownList` (§4.2), always shown in full: Subtotal, Discount (row omitted entirely when
   `discountTotal.amount == 0`, not shown as "$0.00" — a zero discount row is dead information),
   Shipping fee, Grand total (bold row, visually distinct as the list's terminus).
5. Actions: **"Confirm total"** (`Button` primary, full-width `<md`) and **"Back to cart"**
   (`Button` secondary/text-style, navigates to `/cart`, no confirmation dialog — mirrors
   `component-specs-cart.md` §7's "removing is low-stakes and reversible" reasoning: backing out of
   checkout is exactly as reversible, the cart is untouched).

### 4.2 MoneyBreakdownList (new shared component — reused 3×)

Simple two-column row list (label left, `Price` plain-mode value right), reused verbatim across
§4.1 (checkout-session shape: subtotal/discount/shipping/grand), §6.1 (identical shape, payment
screen), and §7.3 (order shape: itemsTotal/discount/shippingTotal/grandTotal) — the ≥2-uses bar for
a new shared component is cleared 3× over. Zero-value discount rows are omitted everywhere it's
used, not just §4.1. Grand-total row always bold/`text-price` weight, a thin top border separating
it from the rows above (visual "this is the sum" convention).

**A11y**: rendered as a real `<dl>` (label/value pairs, not a visual-only table) — `<dt>`/`<dd>`
per row — so AT users get "Subtotal, $44.99" as one coherent unit per row, matching the reasoning
`component-specs-cart.md` §5.4 already applied to its own table's scoped headers.

### 4.3 Looping (AC-2) — re-render in place, not a fresh screen

On **Confirm total** press: button enters busy state (**"Confirming…"**, `aria-busy="true"`,
disabled — same `Button` "Loading (submitting)" convention used everywhere else in this system).
If the response is again `200 PENDING_CONFIRMATION` (price moved again in the gap), the screen
re-renders **in place** (no navigation) with `expectedTotal` now equal to what was just shown as
`grandTotal`, and a new `grandTotal` from the latest response.

- **Focus** moves back to the `<h1>` (the same target a fresh screen entry would use — see §9's
  table), so a keyboard/screen-reader user is deposited exactly where they'd land on first arrival.
- A polite live-region announcement fires: **"Your total changed again — please review and
  confirm."**
- From the **second** occurrence of this loop onward, a small reassurance line appears above the
  actions, `text-body-sm`/`color-on-surface-muted`: **"This can happen for a moment if prices are
  updating."** — a deliberate touch so a repeat loop reads as "the system is being careful," not
  "the system is broken," per the epic's explicit "must not feel like a broken loop" instruction.
  This line is additive, never replaces the framing sentence above it.

No loop-count ceiling is designed — the AC permits unlimited repetition and nothing here needs one.

### 4.4 Stale/foreign or already-moved-on session (AC-4, AC-5)

**Designer call, flagged in §12**: rather than a dead-end block on *every* `422`
"not-`PENDING_CONFIRMATION`" response (AC-5's literal trigger), `CheckoutStore` re-fetches the
session (`GET /checkout-sessions/{id}`) once and routes to whichever screen actually matches its
current status — `AWAITING_PAYMENT` → §6 payment screen, `EXPIRED` → §6.7's expired terminal panel,
still `PENDING_CONFIRMATION` (a genuine race) → re-render this same screen with fresh totals (§4.3's
path). This reads AC-5's "shown their checkout's actual current state" as literally as possible,
rather than a generic block screen standing in for it.

Only when that follow-up `GET` itself 404s (AC-4 — session gone/foreign) or returns something this
mapping doesn't recognize does the **block** screen render: full-panel `ErrorRetryPanel` (extended,
§8, `icon=neutral`, `action=navigate`), heading **"We couldn't find that checkout,"** body **"This
checkout may have expired or already been completed. Let's start fresh from your cart,"** action
**"Back to cart."**

### 4.5 Error — service unavailable (AC-6)

Inline `ErrorRetryPanel` (extended, §8, `density=inline`) below the actions:
**"Couldn't confirm your total — try again."** Retry re-issues `confirmTotal()` with the same
`confirmedTotal` the shopper already agreed to (no new comparison shown — this is a transport
retry, not a new price check).

## 5. ST-303 — Stock-conflict screen

Full-panel `ErrorRetryPanel` (extended, §8), reached from either the initial start (AC-1) or a
reconfirmation submit (AC-2) — identical screen either way, per the epic's own instruction.

- **Icon**: `icon=availability` — reuses `color-unavailable` (the amber token
  `component-specs-cart.md` §12 introduced for the "catalog-status flag, not an error" cart-line
  case) as the glyph accent, deliberately **not** `color-danger`. This is a genuine reuse, not a
  coincidence of convenience: both cases are "an availability fact, not a system failure," and
  sharing the accent ties the two epics' visual language together the way this role's reuse rule
  intends.
- **Heading**: **"One of your items just sold out."**
- **Body**: **"Someone checked out the last unit of an item in your cart while you were checking
  out. Nothing was charged or reserved. Please review your cart before trying again."** —
  deliberately does not name a specific product (see §1's data-constraint flag: the `409` body
  carries no structured line identifier).
- **Action**: `action=navigate`, single button **"Review your cart"** → `/cart`. **No retry
  button** — per the epic's explicit "this is a 'someone else got there first' outcome, not a
  retry-and-it'll-work case," and offering one here would just re-run the same doomed request.

`ST-303` AC-3 ("rest of the cart unaffected") needs no dedicated UI — returning to `/cart` re-fetches
and re-renders the true current cart, which already reflects only the one affected line.

## 6. ST-304 / ST-305 / ST-306 — Payment screen

**Layout** (single column, 560px max-width, per §1's convention), top to bottom:

1. Eyebrow label, `text-body-sm`/`color-on-surface-muted`: **"Payment"** (see §6.3 — no numbered
   "step X of Y," see rationale there).
2. `<h1>` **"Pay for your order."**
3. `CountdownTimer` (§6.2).
4. `MoneyBreakdownList` (§4.2, reused, order-session shape), heading above it: **"What you're
   paying."** No line items here — see §1's flagged data constraint; line items exist only on §7.
5. Pay-action slot (§6.4) — this single slot is where every subsequent state in this section
   (in-flight, declined, timed-out, confirming-expiry, expired, the no-longer-payable block) renders
   **in place**, same screen, never a route change — satisfying the task's explicit "clearly the
   same screen, not a dead end" requirement for declined/timeout retry, and Ruling 0.2's "never
   merge the two expiry moments" requirement (each still gets its own distinct panel *within* this
   one slot).

### 6.1 Order summary content

Confirmed by §1: `CheckoutSessionResponse` has no line items, so "the order summary being paid for"
(per this task's brief) is, on this screen, the money breakdown only — `MoneyBreakdownList` §4.2,
order-session shape (subtotal/discount/shipping/grand). Showing the actual purchased line items on
this screen would require either an extra `OrderApiService` call from a component that bypasses
`CheckoutStore` (a review-blocking finding per `ADR-0008`'s own compliance checklist) or extending
`CheckoutStore`'s responsibilities to fetch and hold order detail (an architecture decision beyond
this spec's remit). Line items are shown for the first time on §7, which already has full order
detail by design. Flagged again in §12 as a scope call worth a sanity check.

### 6.2 CountdownTimer (new component)

**Anatomy**: a label line + a large numeric `M:SS` display (tabular-nums, so digits don't jitter
width as they change), derived from `session().paymentDeadline` against `CheckoutStore`'s ticking
clock signal (`ADR-0008` Decision 3) — this component only renders `remainingMs`, it does not own
the clock.

| State | Spec |
|---|---|
| Normal (`remainingMs > 60_000`) | Label **"Time remaining to pay"**, numeral in `color-on-surface`, `text-h2` weight |
| Urgent (`remainingMs ≤ 60_000`, still `awaitingPayment`) | Label changes to **"Hurry — time is almost up"**, numeral switches to `color-danger` — the label-text change is the primary signal, color is reinforcement only, never the sole cue (`ecommerce-accessibility` rule 2) |
| Zero (transition to `confirmingExpiry`) | The numeral/label pair is replaced, in the same layout slot (zero-CLS swap, the same technique `component-specs-storefront-entry.md` §8 used for the header's session-restoration swap), by §6.7 moment 1's transitional panel |

**A11y — perceivable without constant polling, per this task's explicit instruction**: the numeral
display itself carries **no `aria-live`**. It is plain, on-demand-readable text with an
`aria-label` reflecting the current value in words (e.g. `"14 minutes 32 seconds remaining"`),
updated on every tick for a screen-reader user who navigates to it deliberately — but never
auto-announced every second, which the task names explicitly as the anti-pattern to avoid. Exactly
**three** discrete moments are pushed through the shared polite live region, and no others:

1. On mount: **"You have 15 minutes to complete your payment."**
2. Crossing the 60-second threshold: **"Less than a minute left to complete your payment."**
3. Reaching zero: not a live-region announcement alone — see §6.7 moment 1, which uses a **focus
   move** to the transitional panel's own heading as the primary channel (a stronger guarantee than
   a live region for a change this consequential — the pay action is being removed), backed by a
   polite announcement of that same heading text as a secondary channel for a user not focused
   there.

Whether a visual progress ring/bar accompanies the numeral, and exactly how the urgent-threshold
and zero transitions animate, is explicitly **not decided here** — see §10's motion hand-off list.

### 6.3 CheckoutProgressIndicator (new, small — a designer addition, flagged)

Not required by any AC. Added because `ecommerce-accessibility` rule 5 explicitly asks for
checkout-flow progress to be announced ("Step 2 of 3, Shipping"), and this flow — while short — is
still two meaningfully different screens a shopper moves through. **Deliberately not numbered**
("Step 2 of 2"): because `ST-301` AC-1's direct-to-payment path skips §4 entirely under the common
case (`ADR-0008` Decision 2), a numbered "of 2" would misleadingly imply a skipped step whenever
that fast path is taken. Instead it's a plain, un-counted eyebrow label naming the current screen
only — **"Confirm total"** on §4, **"Payment"** on §6 — present in the DOM as real text (so it's
picked up in the page's normal reading order for AT, not a separate announcement) and absent
entirely on interrupt/terminal screens (stock conflict, expired, blocked), where a step label would
read as confusing noise on what is no longer a "step."

### 6.4 Pay action — default, in-flight, no-longer-payable, service error

| State | Spec |
|---|---|
| Default (`awaitingPayment`, `orderId` resolved) | `Button` primary, full-width `<md`, label **"Pay {{grandTotal}}"** (e.g. "Pay $54.99") — the amount is included in the label itself, not just shown above, so the action and the commitment are read together (conversion-clarity decision criterion: never make the shopper wonder what tapping this does) |
| In-flight (`submittingPayment`) | Label → **"Processing payment…"**, spinner glyph, `aria-busy="true"`, disabled — guarded single-flight per `ADR-0008` (a second tap is a no-op, not queued) |
| No-longer-payable, non-expiry reason (`ST-304` AC-3) | Slot is replaced by a block panel (reuses `ErrorRetryPanel` extended, §8, `icon=neutral`, `action=navigate`): heading **"This order can no longer be paid,"** body **"Something changed with this order since you started, so we can't take a payment for it right now,"** action **"Back to cart."** No retry — retrying would just repeat the same `422` |
| Service error (`ST-304` AC-4) | Inline `ErrorRetryPanel` (extended, §8, `density=inline`) directly below the (still-visible) Pay button: **"We couldn't reach the payment service. You have not been charged — it's safe to try again."** Retry re-issues `submitPayment()` with a fresh `Idempotency-Key` (store's job) — the countdown keeps running underneath, unaffected |

### 6.5 PaymentOutcomePanel (new component) — declined, timed out, retry

Renders in the same slot as the Pay button (§6's point 5), **above** a re-shown Pay action so the
retry is visually part of the same unit, not a separate dead-end screen — directly satisfying the
task's "clearly the same screen, not a dead end" requirement.

**Declined** (`ST-305` AC-1, AC-5 — human-readable reason, no raw enum):

| `declineReason` | Copy shown |
|---|---|
| `INSUFFICIENT_FUNDS` | "Your payment couldn't go through due to insufficient funds." |
| `CARD_DECLINED` | "Your payment was declined by your card issuer." |
| `FRAUD_SUSPECTED` | "Your payment was declined as a security precaution. If this seems wrong, contact your card issuer." |
| `GATEWAY_TIMEOUT` | "The payment network didn't respond in time, so this attempt was declined." |
| `GENERIC_DECLINE` | "Your payment was declined." |

Panel: `color-danger` icon (a real decline, not inconclusive), heading **"Payment declined,"** body
= the mapped sentence above, then the Pay action re-renders below with label **"Try again"**
(shorter than the first attempt's amount-inclusive label — the amount is already visible in the
breakdown above and in the just-shown heading's context; repeating it here is redundant).

**Timed out** (`ST-305` AC-2 — worded distinctly from a decline, since it's inconclusive):
`color-on-surface-muted` icon (a clock/hourglass glyph, not the danger triangle — visually and
verbally distinct from Declined, satisfying `ecommerce-accessibility`'s "not only by icon/color"
by pairing the different icon with different wording, not relying on the icon alone), heading
**"Payment attempt didn't go through,"** body **"We didn't hear back from the payment network in
time. This isn't a decline — it's unclear whether it went through, and it's safe to try again; you
won't be charged twice."** Pay action re-renders below, label **"Try again."**

**Retry succeeds** (AC-3): the outcome panel is replaced by the Approved state (§6.6) exactly as
the first-attempt happy path — no "finally!" framing, no visual distinction from a first-attempt
approval.

**A11y**: on either outcome landing, focus moves to the outcome panel's own heading (**"Payment
declined"** / **"Payment attempt didn't go through"**) and that heading text is simultaneously
pushed through the shared polite live region — satisfying the task's "payment outcome must be
announced, not just shown" for both failure modes, each with its own distinguishable text.

### 6.6 Approved (ST-304 AC-1)

Slot content: success icon (`color-success`), heading **"Payment approved,"** body **"Your order
is placed and paid. Taking you to your confirmation…"** Focus moves to this heading, and the
heading text is announced via the shared live region — same discipline as §6.5's outcomes, applied
to the positive case. After a brief, motion-designer-owned interval (see §10), the app navigates to
§7. This exact panel — copy, icon, focus/announcement behavior — is reused verbatim for the
boundary-race paid outcome in §6.7 moment 2b; nothing about it changes based on how the approval
was reached.

**Duplicate submission after already paying (`ST-304` AC-2)**: if the payment screen is somehow
revisited after a success already landed (double click on Pay having already resolved, or
navigating back), the replayed `Idempotency-Key` returns the original recorded outcome
(`payment-openapi.yaml`'s documented replay semantics) — this renders the identical Approved panel
above, not a second charge, not a different screen.

### 6.7 Expiry — the two distinct moments (ST-306), never conflated

**Moment 1 — client-side stop (`AC-2`, `AC-4` first half), the instant `remainingMs` hits zero**:

The countdown numeral/label (§6.2) and the entire Pay-action slot (whatever it currently shows) are
both replaced, in place, by a transitional panel:

- Icon: neutral spinner (indeterminate — the ~90s ceiling is a cap, not a known duration, so no
  percentage/determinate bar is used).
- Heading: **"Your payment window has ended."** — stated as a plain fact, not an apology or an
  alarm, per the ADR's explicit "honest, non-alarming waiting state, not a spinner that implies
  something is broken."
- Body: **"We're double-checking this with our system — this can take up to a minute. Please don't
  close this page."**
- No action is offered here — there is nothing to do yet; the Pay action is gone entirely, not
  merely disabled-and-visible (a disabled-but-present Pay button would invite a confused extra tap).

**Focus** moves to this panel's heading the instant the transition happens (this is the primary
announcement channel — see §6.2's a11y note); the same heading text is also pushed through the
shared polite live region as a secondary channel.

**Moment 2a — server-confirmed expired (`AC-3`), once polling observes `order.status === 'FAILED'`**:

The same panel slot updates in place (still zero-CLS, no new panel mounted elsewhere):

- Heading: **"Your checkout has expired."**
- Body: **"Your reserved items were released back to stock, and nothing was charged. They're still
  in your cart if you'd like to try again."** — the "still in your cart" reassurance directly
  answers `AC-5` (the cart itself is unaffected) at the exact moment a shopper would naturally
  wonder about it.
- Action: **"Back to cart."**

Focus moves to this updated heading; polite live-region announcement of the same text (less
abrupt here than moment 1's transition, since the shopper already saw the "ended, checking" state —
a bare live-region update plus the focus move is sufficient, no assertive escalation needed).

**Moment 2b — accepted boundary-race approval (`AC-4` second half), once polling observes
`order.status === 'PAID'`**: renders **exactly** §6.6's Approved panel, verbatim, no special
"just in time!" copy variant. This is a deliberate choice, not an oversight: the epic is explicit
that this is "a success, not an error... don't treat it as a bug corner-case," and any
drama-flagging copy ("you just made it!") would itself frame the outcome as unusual/lucky rather
than the fully legitimate approval it is. AC-4's "never shown two conflicting outcomes" is
satisfied structurally — moment 1's panel is *replaced* by whichever of 2a/2b resolves first, the
prior "ended" framing never persists alongside the new outcome.

**Polling-ceiling error** (bounded ~90s per `ADR-0008`, no terminal status observed in time):
inline `ErrorRetryPanel` (extended, §8) in the same slot: **"We're having trouble confirming your
order's status."** body **"You can check again, or head back to your cart — nothing further will
be charged without your say-so."** Two actions: **"Check again"** (re-attempts one poll) and
**"Back to cart"** (secondary/text style).

## 7. ST-307 — Order confirmation view

**Storeless route** (`ADR-0008` Decision 3) — reads `GET /api/v1/orders/{id}` directly via a
`resource()`/`httpResource()`-shaped `OrderApiService` call, no dependency on `CheckoutStore`
having survived. Layout: single column, **720px** max-width, centered (wider than §4/§6 per §1 —
this screen has a table to hold).

### 7.1 Loading

Skeleton: heading-width bar, a small status-pill-width bar, 3 generic row placeholders matching
§7.2's table row shape, and a `MoneyBreakdownList`-shaped skeleton block — same `aria-busy="true"`
`role="status"` sr-only "Loading your order…" contract as every other skeleton in this system
(`component-specs-storefront-entry.md` §9.1).

### 7.2 OrderLineTable (new component)

Read-only variant of `component-specs-cart.md` §5.4's `<table>` pattern — same semantic structure
(`<caption class="sr-only">Order items</caption>`, scoped `<th>` headers "Product," "Unit price,"
"Quantity," "Line total"; stacked-card reflow at `<md` via CSS only, DOM order unchanged), minus
the quantity-editing and remove controls (this is a receipt, not an editable view) and minus the
"unavailable" row treatment (an order's lines are frozen `LineSnapshot`s — `OrderLineResponse` has
no `unavailable` concept, unlike a live cart line). Product name renders as plain text, not a link
(consistent with `component-specs-cart.md` §5.4's reasoning for the cart's own unavailable-line
case — but here it's the default for every row, since re-linking to a possibly-changed-since-order
product page adds risk for no stated benefit this epic asks for).

### 7.3 Totals and status

`MoneyBreakdownList` (§4.2, reused, order shape this time: `itemsTotal`/`discountTotal`/
`shippingTotal`/`grandTotal`).

**Status label mapping** (`OrderStatus` enum → human copy, `ecommerce-accessibility` rule 5's
"phrased in plain language" applied to status the same way §6.5 applied it to decline reasons):

| `status` | Label shown | Heading context (see below) |
|---|---|---|
| `PLACED` | "Payment pending" | "Order awaiting payment" |
| `PAID` | "Paid" | "Order confirmed" |
| `CONFIRMED` | "Confirmed" | "Order confirmed" |
| `SHIPPED` | "Shipped" | "Order confirmed" |
| `DELIVERED` | "Delivered" | "Order confirmed" |
| `FAILED` | "Payment failed" | "Order not completed" |
| `CANCELLED` | "Cancelled" | "Order cancelled" |

`<h1>` is context-aware per the right-hand column above — **not** an unconditional "Order
confirmed," since that copy would misrepresent a `FAILED`/`CANCELLED` order a shopper revisits
later (`AC-2`'s "reflects the order's current status at the time of viewing" applies to the heading
too, not only the body). The status label itself renders as a `radius-sm` pill beside the heading,
text + neutral background — no color-coding by status is introduced (no new tokens, per this
document's zero-new-token stance; a "Cancelled" pill in `color-danger` would also misleadingly
imply a system error where none occurred).

`PLACED`'s "awaiting payment" heading is a genuine edge case (this epic's own in-flow navigation
never lands here — only a successful payment routes to this screen normally) reachable only via a
direct/bookmarked URL to an order this flow didn't finish. It renders the same read-only layout
with no "resume payment" action, since no route in this epic supports resuming an arbitrary
existing order's payment (the only path to pay is starting a fresh checkout from the cart, per
`ADR-0008`'s accepted limitation) — kept intentionally minimal, matching the epic's explicit
"ending at confirmation" scope boundary.

The order's identifier itself renders as plain, selectable text near the heading (`text-body-sm`,
`color-on-surface-muted`) — never an image, never inside a non-selectable pseudo-element, per
`ecommerce-accessibility` rule 7 ("the order number is plain selectable text").

### 7.4 Not-found (AC-3)

Same primitive and reasoning as `ProductDetail`'s not-found state
(`component-specs-storefront-entry.md` §3): **one** visual for both "genuinely missing" and
"belongs to another customer" — no distinguishing copy between the two, matching AC-3's explicit
"looks like not found, not like blocked" anti-enumeration requirement (the same principle already
applied to `RegisterForm`'s duplicate-email handling in the storefront spec). Heading **"Order not
found,"** body **"We couldn't find that order, or it isn't associated with your account,"** action
**"Continue shopping"** → catalog home (mirrors `ProductDetail`'s own "link back to product list"
convention exactly, rather than inventing a cart-specific destination here).

### 7.5 Error (AC-4)

`ErrorRetryPanel` (extended, §8), `density=full-panel`, message from the mapped `ApiError.detail`,
Retry = `resource.reload()`.

### 7.6 Focus and motion hand-off

Per `ecommerce-accessibility` rule 7, focus lands on the confirmation `<h1>` on route entry,
regardless of which of §7.3/§7.4/§7.5 ultimately renders (each owns its own `<h1>`, same convention
`ProductDetail`'s not-found/error states already established). The arrival transition itself — "a
fitting, calm celebratory treatment" per the epic's UX notes — is named for motion-designer in §10,
not designed here.

## 8. ErrorRetryPanel — extended again (third extension to this shared primitive)

`ErrorRetryPanel` (`component-specs-storefront-entry.md` §9.3) already carries `density`
(`full-panel`/`inline`) and, from `component-specs-cart.md` §2, a `showRetry`/`hideRetry` toggle.
This spec adds two more additive props — same pattern, no fork, no new component:

- **`icon`**: `'warning'` (existing danger-red triangle, real errors — §2's service error, §4.5,
  §6.4's service error, §7.5) | **`'availability'`** *(new this slice)* — `color-unavailable` amber
  accent, reused from `component-specs-cart.md` §12 for §5's stock conflict | **`'neutral'`**
  *(new this slice)* — `color-on-surface-muted` accent, for informational/non-error terminal states
  (§2's already-in-progress block, §4.4's stale-session block, §6.4's no-longer-payable block,
  §6.7's expired panel).
- **`action`**: `'retry'` (existing — wired to the resource's/store's retry method) |
  **`'navigate'`** *(new this slice)* — a single button with a caller-supplied label and route
  target, replacing the retry button where retrying would just repeat a doomed request (stock
  conflict, stale session, no-longer-payable, expired, already-in-progress) | `'none'` (existing,
  from the cart extension's unavailable-product case).
- **`heading`** *(new this slice, optional)*: renders as the panel's own `<h1>` when the panel
  *is* the entire screen's content (every full-panel usage in this document) or `<h2>` when nested
  within a page that already owns its `<h1>` elsewhere (none of this epic's usages are nested —
  flagged for completeness since a future feature might reuse this prop that way). Previously
  `ErrorRetryPanel` carried only a single message string with no distinct heading; every full-panel
  usage in this epic needs a heading + separate body, which this prop supplies without changing the
  existing inline-banner usages (`heading` omitted there, exactly as before).

## 9. Accessibility — consolidated focus-management table

Every state transition in §2–§7 that changes what the shopper can do next moves focus somewhere
deliberate — the task's explicit "every state transition on the payment screen needs a focus
management plan" requirement, applied to every screen this epic touches, not only payment:

| Transition | Focus target |
|---|---|
| Cart CTA → any of §4/§5/§6's screens | The destination screen's `<h1>` |
| §4.3 reconfirmation loop (re-render in place) | Back to §4's `<h1>` (same target as first arrival) |
| §4.4 / §5 / §6.4 block panels rendering | The block panel's own heading (`ErrorRetryPanel`'s `heading` prop, §8) |
| §6.2 countdown reaching zero → §6.7 moment 1 | The transitional panel's heading |
| §6.7 moment 1 → moment 2a (expired) or 2b (paid) | The updated panel's heading (2a) / the Approved panel's heading (2b) |
| §6.5 declined/timed-out outcome landing | The outcome panel's heading |
| §6.6 Approved → navigation to §7 | §7's `<h1>` (context-aware per §7.3) |
| §7.4/§7.5 not-found/error on the confirmation route | The panel's own `<h1>` |

**Live-region discipline** (one shared shell utility, per `ecommerce-accessibility`'s "keep one
live-region utility in the shell" best practice — no scattered per-component regions introduced by
this epic): every announcement string quoted throughout §2–§7 routes through that one shared
`aria-live="polite"` region, paired with a focus move wherever the table above names one. The
single deliberate exception is §6.2's countdown numeral, which is explicitly **not** live — see
§6.2's a11y note for why an on-demand-readable, non-announcing value is the correct design here,
not an oversight.

## 10. Motion hand-off — named moments for motion-designer (not designed here)

Per this task's brief, this document fixes only the before/after states; the transitions themselves
are motion-designer's deliverable, applying `ecommerce-animation`'s purchase-flow-calm rule. Named
moments, in flow order:

1. **The countdown itself** (§6.2) — whether/how a progress ring or bar accompanies the numeral;
   how the normal→urgent color/label swap transitions at the 60-second threshold; how the numeral
   is visually retired at zero when §6.7 moment 1's panel takes its place.
2. **The reconfirmation loop's re-render** (§4.3) — how the old numbers give way to the new ones in
   place, so a second (or third) loop reads as "the system caught something," not as a jarring
   flash of new digits.
3. **The payment-processing wait** (§6.4's in-flight state) — the "Processing payment…" busy state.
4. **The approved/declined/timed-out transitions** (§6.5/§6.6) — how the Pay-action slot morphs
   into each outcome panel; this is explicitly named in the epic's own UX notes as "the emotional
   peak of the purchase flow" deserving a considered, calm treatment, not an abrupt swap.
5. **The two expiry-moment transitions** (§6.7) — countdown-zero → "confirming" panel, and
   "confirming" → either expired or approved — communicating urgency-then-resolution without
   anxiety, per the epic's explicit "without being anxiety-inducing" instruction.
6. **The confirmation page's arrival** (§7.6) — the calm, celebratory treatment for landing on the
   terminal positive moment of the whole cart→checkout→payment journey, consistent in tone with
   whatever treatment #4 gives the Approved panel one screen earlier.

## 11. Components-status table

Full status table lives in `design-tokens.md` §10 (single source, per that document's existing
convention). This epic adds: `CheckoutCtaButton` (specified, §2), `TotalComparisonPanel` (specified,
§4.1), `MoneyBreakdownList` (specified, §4.2 — reused §6.1, §7.3), `CountdownTimer` (specified,
§6.2), `CheckoutProgressIndicator` (specified, §6.3), `PaymentOutcomePanel` (specified, §6.5),
`OrderLineTable` (specified, §7.2). `ErrorRetryPanel` gains its third extension (`icon`, `action`,
`heading` props — §8). `design-tokens.md` has been updated accordingly (§0.2, §10).

## 12. Flagged ambiguities and designer calls for the record

1. **No line items on the confirm-total or payment screens** (§1, §6.1) — a hard constraint of
   `CheckoutSessionResponse`'s shape, not a design choice. Showing them would require either a
   component bypassing `CheckoutStore` for a direct `OrderApiService` call (a review-blocking
   finding per `ADR-0008`) or extending `CheckoutStore`'s own responsibilities — an architecture
   call outside this document's remit. Worth a sanity check: is a money-only summary acceptable
   trust-wise on the screen where the shopper actually commits to paying?
2. **Stock-conflict message cannot name the affected line** (§1, §5) — the `409` body has no
   structured line identifier, and the cart view itself has no stock-quantity display to cross-
   reference against (per `epic-cart.md`'s own exclusion). This is a real, unresolved cross-epic UX
   gap, not something this design can paper over — flagged for backend-lead/product-owner, not
   solved here.
3. **AC-5's "actual current state" answered via an extra `GET /checkout-sessions/{id}` re-fetch**
   (§4.4) — my reading of the AC as requiring the shopper be routed to whatever their checkout
   genuinely is, rather than shown a generic block. This adds one API call `ADR-0008`'s sketch
   didn't explicitly name, made by `CheckoutStore` itself (not a boundary violation), but it's an
   interpretation worth confirming rather than assuming.
4. **Guest CTA relabels to "Sign in to check out" rather than disabling or hiding** (§2) — my call,
   reasoned from AC-2's "clearly directed to sign in" wording; a disabled control with no
   explanation was the natural alternative and would have been the weaker choice.
5. **`CheckoutProgressIndicator` is a pure addition**, not required by any AC (§6.3) — deliberately
   un-numbered ("Confirm total" / "Payment," no "step X of Y") specifically because `ST-301` AC-1's
   fast path can skip the first screen entirely; a numbered indicator would misrepresent that path.
   If this reads as unnecessary chrome, it's safe to cut without touching anything else in this doc.
6. **Order confirmation's `<h1>` is status-context-aware, not a fixed "Order confirmed"** (§7.3) —
   needed for the `FAILED`/`CANCELLED`/`PLACED` revisit cases AC-2 implies are possible, even though
   this epic's own in-flow navigation never produces them directly.
7. **Boundary-race paid outcome reuses the Approved panel verbatim, with no "just in time" framing**
   (§6.7 moment 2b) — a deliberate reading of the epic's "it's a success, not an error... don't
   treat it as a bug corner-case" instruction as also ruling out drama-flagging copy, not only
   ruling out an error state.
