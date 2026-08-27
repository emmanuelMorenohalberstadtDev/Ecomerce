# Component Specs — Cart Slice

> Owner: ui-ux-designer · Tokens: `design-tokens.md` (this doc references semantic tokens only; one
> new token is introduced, see §12 and `design-tokens.md` §3).
> Scope: `epic-cart.md` / ST-201…ST-208. Out of scope: checkout, orders, account, promotions,
> admin, wishlist, any stock-quantity display — nothing below designs those (matches the epic's own
> explicit exclusions).
> All breakpoints mobile-first from 375px; verified at 375 / 768 / 1024 / 1440 / 900 (spot-check),
> same convention as `component-specs-storefront-entry.md`.
> Every interactive element: default, hover, focus-visible, active, disabled are specified — an
> unspecified state is a spec bug per `ecommerce-design-system`.
> Builds on, and does not redefine, `ProductCard` and `ProductDetail` from
> `component-specs-storefront-entry.md` §1 and §3 — only the deltas this epic adds are specified
> below.

## 1. Interaction model decision: no optimistic UI on any cart mutation

`frontend-architecture.md` §5 permits optimistic UI "where the design spec explicitly calls for
it (expected: add-to-cart, quantity stepper)" as the exception to server-truth-by-default. This
spec deliberately does **not** invoke that exception for cart. Every one of ST-203/204/205's
acceptance criteria is written to a stricter bar than §5's general allowance:

- ST-203 AC-1: "every value shown is exactly what the cart API returned — never recalculated
  client-side."
- ST-204 AC-1: "the values shown come from the cart API's response, not a client-side
  recalculation."
- ST-205 AC-1: "the displayed cart reflects the full, fresh cart returned by the removal request —
  not a locally patched guess."

Optimistic math on quantity/line-total/subtotal would have to be undone or reconciled the instant
the real response lands, and every error AC (ST-204 AC-5/6/7, ST-205 AC-4/5) is written around the
UI **not** having asserted a state it must then walk back. The pattern specified throughout this
document is therefore: **user action → control enters an in-flight/busy state → full cart
re-renders from the mutation's response on success, or the busy state resolves back to the prior
value with an inline error on failure.** No line total, subtotal, or quantity is ever computed by
the frontend. This is a stricter, story-compliant application of §5, not a deviation from it — §5
itself frames optimistic UI as opt-in per feature, and this feature opts out.

## 2. AddToCartButton (shared control)

New shared component (`shared/ui/`) — used identically by ST-201 (product card) and ST-202
(product detail). One control, one spec, per `ecommerce-design-system` rule 6 (≥2 uses justifies
a new shared component; this has exactly 2, both in this epic).

**Anatomy**: a single `<button>`, label "Add to cart", `Button` primitive (§9.5,
`component-specs-storefront-entry.md`) `intent=primary`, `size=md`. Never nested inside the
`ProductCard`'s anchor — it is always a sibling element after the price/stock-out area, per the
binding rule the storefront-entry `ProductCard` spec already reserved for this ("no button inside
the link — moot this slice with no add-to-cart, but binding for when cart lands").

| State | Spec |
|---|---|
| Default | `Button` primary default — reuses `component-specs-storefront-entry.md` §9.5 verbatim, no new state invented. Always enabled; see §3/§4 below for the explicit "out-of-stock does not disable this" call |
| Hover / Focus-visible / Active | Reuses `Button` §9.5 states verbatim |
| In-flight (request outstanding) | Reuses `Button` §9.5 "Loading (submitting)" verbatim: label → "Adding…", inline spinner glyph before label, `aria-busy="true"`, button `disabled` for the duration of this one request only (does not block the rest of the page) |
| Success | Label swaps to "Added ✓" (`color-success` text) for a brief interval, then reverts to "Add to cart" — exact duration/easing is motion-designer's call (placeholder tokens `duration-base`/`duration-slow` per `design-tokens.md` §7 reserve the hook; this spec fixes only the before/after states, not the transition between them) |
| Capped (per-line max reached — AC-4 of ST-201/ST-202) | **Not an error.** Inline text below the button, `color-on-surface-muted`, small info glyph: "Maximum quantity reached (99)." Same transient-then-revert timing as Success. Reuses the muted-notice visual language already established for the storefront `CategoryFilter`/`ProductGrid` degraded-failure notice (§2.3 of the storefront spec) so "informational, non-blocking" reads consistently across both slices |
| Rejected — product no longer available (AC-3 of ST-201/ST-202) | Inline banner below the button: `ErrorRetryPanel` (`component-specs-storefront-entry.md` §9.3), `density=inline`, **no retry button**. Message: "{{productName}} is no longer available." Retrying the identical request would fail identically, so unlike the case below, no retry affordance is offered — this is a deliberate divergence from `ErrorRetryPanel`'s usual retry-included inline banner, and needs a `showRetry`/`hideRetry` variant on the shared component (extends the existing `density` prop pattern rather than forking a new component) |
| Rejected — service unavailable (AC-5 of ST-201/ST-202) | Same `ErrorRetryPanel` inline banner, **with** retry (default `ErrorRetryPanel` behavior, unchanged). Message: "Couldn't add this item — try again." Retry re-submits the same add request |

**Content edge**: on ProductCard (grid), the button is full-width within the card's content
padding at every breakpoint (matches the card's own full-bleed footer convention). On
ProductDetail, the button sits directly after the QuantityStepper (§4), sized to content
(`size=md`, not full-width) since it shares a row with the stepper at `md:` and up.

**A11y**: accessible name is exactly "Add to cart" (no product name suffix needed here because,
unlike a grid of icon-only controls, this button already sits inside the card/page whose visible
name — the product name — is the immediately preceding text; `ecommerce-accessibility`'s
"twenty buttons with identical accessible names" warning is about icon-only controls with no
surrounding context, which does not apply to a labelled button directly under a named product).
Outcome is **always** additionally announced through the shell's one shared `aria-live="polite"`
region (per `ecommerce-accessibility` rule 3 and the existing "one live-region utility" best
practice already established in the storefront spec) — visual state alone (button label swap) is
never the only channel:

- Success: `"{{productName}} added to cart. {{totalItemCount}} items in cart."`
- Capped: `"{{productName}} is already at the maximum quantity of 99."`
- Rejected/unavailable: `"{{productName}} could not be added — it's no longer available."`
- Service error: `"Couldn't add {{productName}} to your cart. Try again."`

No toast/snackbar primitive is introduced for this. `Toast` remains a name reserved in
`ecommerce-design-system`'s core component list for a future cross-page confirmation need (e.g.
checkout); inventing it now for a single-slice need would violate the reuse-before-invention rule,
and the button's own inline success/capped/error states plus the shared live region already cover
every AC without it.

## 3. ST-201 — ProductCard gains an Add-to-cart control

Mounts `AddToCartButton` (§2) inside the existing `ProductCard` (`component-specs-storefront-entry.md`
§1), as a sibling of the card's `<a>`, placed after the price (and after the "Out of stock" label
when present — see below). No other part of `ProductCard`'s anatomy, states, or a11y contract
changes; this section only adds the button.

**Explicit call — stock-out status never disables Add to cart**: `ProductCard` already has an
out-of-stock visual state from the storefront slice (image at 60% opacity + "Out of stock" text
label). `epic-cart.md`'s scope explicitly excludes "any stock-quantity display or stock-aware
blocking of add-to-cart." Reading those together: the button is rendered fully enabled regardless
of that pre-existing out-of-stock label — the label is informational only and was already
specified that way (no CTA replaces it) before this epic touched the card. This is stated
explicitly here because it's the natural but wrong assumption to make (surely out-of-stock should
block adding?) — it should not, per the epic's own scope note, and this isn't a new decision, just
confirming the prior spec's "no CTA replaces it" line still holds once a CTA exists.

**Default state (no pre-existing disabled variant)**: because the product list only ever surfaces
ACTIVE products (retired products are excluded from listings by the catalog itself), the button's
default render is always the plain enabled state — there is no "disabled because retired" default
to design. The only way a shopper sees the unavailable outcome is the transient race in AC-3
(ACTIVE at page-load, retired by click-time), surfaced exclusively through §2's "Rejected" error
state after the click, never as an upfront visual.

## 4. ST-202 — ProductDetail gains a quantity selector + Add-to-cart

Mounts a **standalone QuantityStepper** (base spec below; the cart-line bound variant is specified
in §6) plus `AddToCartButton` (§2), inside the existing `ProductDetail` (`component-specs-
storefront-entry.md` §3), directly under the Price, above the description. Layout: stacked at
375–767px (stepper, then button, each full-width); side-by-side at `md:` and up (stepper
sized-to-content, button after it, both left-aligned under the price column).

### 4.1 QuantityStepper — base anatomy (new shared component, `shared/ui/`)

**Anatomy**: `role="group"` wrapping a visually-hidden label, a decrement `<button>` ("−"), a
numeric `<input type="number" inputmode="numeric">` (not an `<output>` here, since — unlike the
`accessibility` skill's read-only stepper example — this control must accept direct typed entry
per ST-202's AC-2 "set the quantity selector to a valid value"), and an increment `<button>`
("+"). Bounds: min 1, max 99, matching `AddItemRequest.quantity`'s contract range exactly.

| State | Spec |
|---|---|
| Default | Value `1` pre-filled (AC-1's default). Persistent hint text below, `text-body-sm`/`color-on-surface-muted`: "Quantity: 1–99" — shown at rest, not only on error, mirroring the `RegisterForm` password-hint pattern ("proactive, not just reactive") already established in the storefront spec |
| Hover (± buttons) | `Button` §9.5 secondary hover treatment |
| Focus-visible | `focus-ring` on whichever control (± button or the input) currently has focus |
| Decrement disabled (value = 1) | `Button` §9.5 disabled treatment — 50% opacity, `pointer-events:none`, **label stays visible** ("−" glyph remains, never blanked) — satisfies AC-3's "the control does not allow going below 1" and the design-system rule against disabled-and-blank controls |
| Increment disabled (value = 99) | Same disabled treatment on the "+" button — satisfies the mirrored upper-bound rule this component shares with §6's cart-bound variant (ST-204 AC-4) |
| Typed value out of range or non-numeric, on blur/Enter | Value snaps to the nearest bound (1 or 99; non-numeric snaps to 1) **and** the hint text below transiently replaces its resting copy with "Adjusted to fit 1–99" for a brief interval before reverting to the persistent hint — satisfies the UX note's "clamped... rather than silently accepted" requirement (the clamp is announced, not silent) |
| In-flight | Not applicable to the standalone variant — this stepper only holds local, un-submitted state until `AddToCartButton` is pressed; nothing is sent to the server on stepper interaction alone |

**A11y**: `role="group"` with `aria-labelledby` pointing at a visually-hidden `"Quantity for
{{productName}}"` label (exact pattern from the `accessibility` skill's quantity-stepper example);
the numeric input carries `aria-valuemin="1"` `aria-valuemax="99"` `aria-valuenow="{{value}}"` so
its bounds are announced by AT without relying on visual hint text alone; the transient clamp
notice above is delivered through the same `aria-describedby`-linked hint element (always present
in the DOM, content swapped) rather than a separate live-region interruption, consistent with the
`Field` primitive's existing hint/error-swap pattern (`component-specs-storefront-entry.md` §9.6).

**Content edge**: AddToCartButton reuses §2 unchanged, including the "stock-out never disables"
call from §3 (ProductDetail already has its own out-of-stock inline text badge next to price per
the storefront spec — same non-blocking treatment applies here).

## 5. ST-203 — CartView

New page-level view, route target for "my cart." Gets its own `<h1>` "Your cart" — consistent with
the storefront convention that every page-level state (including not-found/error variants) owns a
heading, and with the general a11y rule that route entry moves focus to the page's `<h1>`.

### 5.1 Loading

Skeleton: 3 generic `CartLineItem` row placeholders (§5.4's row shape, `Skeleton` primitive
variants — `text-line` for name, `price-line` for unit price/line total, a stepper-width block) +
one subtotal-bar skeleton. Unlike `ProductGrid`'s loading state (`component-specs-storefront-entry.md`
§2.1), the true row count is unknowable before the response resolves, so this skeleton does not
promise the grid's zero-CLS guarantee — an accepted, unavoidable trade-off for a resource whose
count isn't derivable from the viewport the way a grid's column count is. `aria-busy="true"`
`role="status"` sr-only "Loading your cart…" on the skeleton container, per `Skeleton`'s existing
a11y contract (§9.1 of the storefront spec).

### 5.2 Empty (shared for AC-2 and AC-3 — identical by explicit epic instruction)

Reuses `EmptyState` (`component-specs-storefront-entry.md` §9.2) unchanged: heading "Your cart is
empty," body "Looks like you haven't added anything yet." action button "Browse products" linking
to the product catalog. **One single visual and one single DOM output** regardless of whether the
cart resource never existed (AC-2) or existed and was emptied by removal (AC-3) or the guest's
stored identity no longer resolves (ST-207 AC-3) — the epic states these must render identically,
and this spec does not distinguish them anywhere, including in copy, to guarantee that.

### 5.3 Error

`ErrorRetryPanel` (`component-specs-storefront-entry.md` §9.3), `density=full-panel`, `role=
"status"`/`aria-live="polite"` (page-load failure, not a direct result of a user action — same
reasoning the storefront spec already applied to catalog/detail load failures). Message from the
mapped `ApiError.detail`; "Retry" re-issues the cart fetch.

### 5.4 Populated — CartLineItem anatomy and layout

**Data note (contract constraint, not a design choice)**: `CartLineResponse` carries no image
field — `productId`, `productName`, `unitPrice`, `quantity`, `unavailable`, `lineTotal` only. Cart
lines are therefore **text-only rows with no product thumbnail**; this is not an oversight in this
spec, it's a hard constraint of the current OpenAPI contract (flagged again in §12).

**Semantic structure**: a real `<table>` (this genuinely is tabular data — product / unit price /
quantity / line total / remove, one row per line) with `<caption class="sr-only">Cart items</caption>`
and `scope="col"` headers ("Product," "Unit price," "Quantity," "Line total," visually-hidden
"Remove"). At `< md`, the table restyles into a stacked-card layout per row via CSS only (each
`<td>` gets a `data-label` shown as a small muted prefix) — DOM order and `<table>` semantics are
unchanged across breakpoints, only the visual presentation reflows, per `responsive-design`'s
"no page-level horizontal scroll" rule and the accessibility principle that reading order must not
depend on viewport.

Row content: product name (`text-body-lg`, links to the product's detail page — **except** on an
unavailable line, see §5.5, where it renders as plain text since that detail page would only show
`ProductDetail`'s own "Product not found" state for a retired product, a dead-end not worth
linking to), unit price (`Price` component, plain mode), the bound `QuantityStepper` (§6), line
total (`Price` component, plain mode), and the remove control (§7).

**Flagged minor gap**: `Price`'s current spec (`component-specs-storefront-entry.md` §9.4) has one
visual size only. A cart line ideally wants unit price and line total to read at different visual
weights (line total more prominent) for scanning; this spec does not introduce a size variant
without a second confirmed use case per the new-component-justification rule — flagged as a
candidate for a future `Price` size prop rather than solved here.

Below the rows: subtotal, right-aligned, `text-price` weight, label "Subtotal" (`text-body`) +
value (`Price` component) — **not** labelled "Total" anywhere in this view, matching the epic's
explicit instruction that subtotal is "a display convenience, not a final price" the shopper will
be charged. A short caption below the subtotal, `text-body-sm`/`color-on-surface-muted`: "Final
total calculated at checkout." — makes the non-final nature of the number legible to the shopper,
not just to internal documentation.

**A11y**: table headers correctly scoped so AT users navigating cell-by-cell hear "Unit price,
$19.99" rather than a bare number; subtotal region is a `role="status"`-free plain text total (not
a live region by itself — updates are announced via the mutation-specific live-region messages in
§6/§7, not by re-announcing the whole subtotal area on every render, which would double-announce
per the "one live-region utility" rule).

### 5.5 Unavailable-line treatment (AC-4)

Applies per-row, without replacing or blocking the rest of the cart (AC-4's explicit requirement).

| Aspect | Spec |
|---|---|
| Row background | `color-surface-sunken` (existing token) — visually recedes relative to purchasable lines |
| Label | New badge, `radius-sm`, positioned next to the product name: small dash/alert glyph in **`color-unavailable`** (new token, see §12) + text **"No longer available."** — deliberately catalog-status wording, never "out of stock"/"sold out"/any stock-language, per the epic's explicit instruction this is a catalog-status flag, not a stock signal |
| Label text color | **`color-on-surface`** (the standard body-text token), **not** `color-unavailable` — see the contrast note below. `color-unavailable` is scoped to the glyph/icon and a thin left-border accent on the row only |
| Product name | Plain text (not a link — see §5.4), `color-on-surface-muted` |
| Unit price / line total | Still rendered from the API's snapshot values, `color-on-surface-muted` (de-emphasized, not struck-through — nothing in the AC calls for a strikethrough treatment and the price is a factual snapshot, not a discount) |
| Quantity control | **Disabled** (my call — not required or prohibited by AC-4, which is silent on whether the specific unavailable line's own quantity stays editable; disabling it avoids the confusing affordance of letting a shopper "adjust how many" of something they cannot buy, while the AC's actual requirement — removability — stays fully live). Flagged in §12 as a designer call worth a product-owner glance since the AC text is genuinely silent here |
| Remove control | **Fully active**, same visual weight as any other line's remove control (AC-3 of ST-205 requires it to work "exactly as any other line would") — not muted along with the rest of the row, so the one available action stays obviously discoverable |

**Contrast note**: `amber-600` (the primitive backing the new `color-unavailable` token) measures
≈4.67:1 against `surface`/white but only ≈4.1:1 against `surface-sunken` — under the 4.5:1 body-
text floor on the row's own background. That is exactly why the label's actual text renders in
`color-on-surface` (already validated ≥7:1 in `design-tokens.md` §3) and `color-unavailable` is
restricted to icon/border accents, which only need the 3:1 non-text floor and clear it
comfortably at ≈4.1–4.7:1 either way. This mirrors `ecommerce-accessibility` rule 2's "never color
alone" principle: the unavailable state is legible from the text label alone even if the amber
accent were removed entirely.

**Subtotal note (flagged, not a design decision)**: this view trusts `CartResponse.subtotal`
as-returned (§1's server-truth stance) without knowing whether the backend's sum includes or
excludes unavailable lines' `lineTotal`s. ST-203 AC-6 requires the displayed subtotal to equal the
sum of every *displayed* line total, which includes unavailable lines since AC-4 keeps them
visible — if the backend's actual sum excludes them, AC-6 would be violated by backend behavior,
not by this spec. Flagged for backend-lead/qa-engineer confirmation in §12; this design does not
change either way since it never recomputes the sum itself.

## 6. ST-204 — QuantityStepper, cart-line bound variant

Same anatomy as §4.1, with these deltas for the cart-bound context:

| Delta from the standalone variant | Spec |
|---|---|
| Trigger | Every ± click or committed typed value (blur/Enter) immediately submits `PUT /carts/me/items/{productId}` — there is no separate "confirm" step; the stepper itself is the submission control (no accompanying save button) |
| In-flight | The stepper's row dims slightly (`opacity` step down, reusing the same visual language as `Button`'s disabled treatment) and both ± buttons plus the input become `disabled` **for that row only** — the rest of the cart (other rows, remove controls) stays fully interactive. No page-level or cart-wide loading block |
| Success | Row returns to full opacity; quantity, line total, and subtotal all re-render from the mutation's response body in the same paint (§1's no-optimistic-math rule — nothing here was predicted, everything is the server's number) |
| Bounds (AC-3, AC-4) | Identical disabled-at-1/disabled-at-99 treatment as §4.1 — additionally, **no PUT request is ever sent** for an attempted below-1/above-99 change (AC-4's explicit "no request that would set the quantity above 99 is sent") — the bound is enforced client-side before submission, not merely after a rejected response |
| Error — line already gone (AC-5) | Row's stepper reverts to its last-known value, and the **entire cart view silently re-fetches and re-renders** from the fresh server state (the line disappears because it's actually gone, not because the UI guessed). A one-line inline notice above the line list, `role="status"`: "That item is no longer in your cart." — auto-dismisses after the refreshed view has rendered; not a blocking dialog |
| Error — concurrent conflict (AC-6) | Same refresh-and-notify pattern, different copy: "Your cart changed — here's the latest." The whole view reflects the fresh state; nothing is silently overwritten, per the AC's explicit "rather than silently overwriting it" |
| Error — service unavailable (AC-7) | Stepper's value **reverts to its last known-good value** (never left showing the attempted, unconfirmed number) + inline error below that specific row: "Couldn't update quantity — try again." with a retry action that resubmits the same target quantity |

**A11y**: `aria-live="polite"` announcement on every successful change: `"Quantity for
{{productName}} updated to {{n}}. Line total {{lineTotal}}, cart subtotal {{subtotal}}."` — one
message covering line + subtotal together (mirrors the `CategoryFilter`/`SearchBar` combined-
announcement precedent from the storefront spec: one sentence, not two competing announcements).
Bound-reached and error outcomes get their own announcement variants using the copy strings above.
The `aria-valuenow`/`aria-valuemin`/`aria-valuemax` triple from §4.1 stays live-updated on every
successful change.

## 7. ST-205 — Remove-line control

**Confirmation decision: no confirmation dialog, no undo affordance.** The remove control submits
immediately on click. Rationale:

1. §1's no-optimistic-UI stance already gives AC-5 its guarantee for free: the line is not removed
   from the display until the server's response confirms it, so there is nothing to "undo" — an
   undo affordance would require an optimistic removal this spec deliberately avoids.
2. Removing a cart line is low-stakes and trivially reversible by re-adding the same product from
   the list or detail page (both one click away per ST-201/ST-202) — a modal confirmation adds
   friction to the majority-case "I changed my mind" removal for a mistake that costs the shopper
   almost nothing to correct.
3. ST-205's own UX note explicitly leaves this open as "a UX call for ui-ux-designer to make" with
   the one binding constraint being AC-5's "must not leave the line looking removed on failure" —
   satisfied structurally, as above.

**Anatomy**: `<button>` at the end of each row, icon + visible text "Remove" (never icon-only,
per the design system's rule against ambiguous icon-only controls), minimum 44×44px touch target.

| State | Spec |
|---|---|
| Default | `Button` §9.5 secondary treatment, small size within the row |
| Hover / Focus-visible / Active | Reuses `Button` §9.5 states |
| In-flight | Row dims (same visual language as §6's in-flight stepper row); the Remove button itself shows `aria-busy="true"` with its label retained ("Remove," not replaced by a spinner-only glyph) |
| Success | Row is removed from the table entirely, replaced by the fresh cart's remaining rows (or the Empty state, §5.2, if this was the last line — AC-2) |
| Already-gone (AC-4) | **No error UI at all** — the response (success or 404, whichever the backend returns for this case) resolves to the same outcome as Success: the view reflects the true current cart, which already lacks this line either way. Flagged in §12: this specific 404 must be distinguished from a "real" 404 by whatever maps API responses to UI outcomes, since AC-4 explicitly forbids showing an error for it — a technical/error-mapping concern this spec surfaces but does not resolve |
| Error — service unavailable (AC-5) | Row returns to full opacity, **stays visible, unremoved**, inline error beneath the row: "Couldn't remove this item — try again." with retry re-submitting the same removal |

**Focus management on successful removal**: per the general a11y rule ("deleting an item moves
focus to a sensible neighbor"), focus moves to:
1. The Remove control of the row that now occupies the removed row's position (the next line, or
   if none, the previous line), or
2. If no lines remain, the Empty state's heading (`EmptyState`'s `<h2>` per its existing a11y
   contract) — so a screen-reader user immediately hears the cart is now empty rather than landing
   on a removed, no-longer-existent focus target.

**A11y**: accessible name includes the product it removes — "Remove {{productName}}," never a
bare "Remove" repeated identically across every row (same anti-pattern `ecommerce-accessibility`
flags for icon-only add-to-cart buttons, applied here to a labelled-but-ambiguous-in-repetition
button). Outcome announced via the shared live region: `"{{productName}} removed from cart.
{{n}} items remaining, subtotal {{subtotal}}."` (or, for the now-empty case, `"{{productName}}
removed from cart. Your cart is now empty."`).

## 8. ST-206 — CartBadge (header)

**Anatomy**: extends the existing session-aware `Header` (`component-specs-storefront-entry.md`
§8) with one more entry, symmetric with "Log in"/"Log out": a text link "Cart," visible at every
breakpoint, present regardless of guest/authenticated state (cart is identity-agnostic per ST-201
AC-6/ST-202 AC-6). No new icon is introduced this slice — the header's existing pattern is
text-only controls, and a cart glyph isn't required to satisfy any AC; kept consistent rather than
introducing icon-only ambiguity the design system already warns against.

**Badge/count rendering**:

| State | Spec |
|---|---|
| N ≥ 1 items | "Cart" text followed by a small pill, `radius-full`, `color-brand` fill / `color-on-brand` text, showing the digit(s): "Cart **3**." Pill is inline, not an absolutely-positioned icon-overlay (there's no icon to overlay onto) |
| Zero / no cart yet (AC-2) | "Cart" text alone, **no pill**. Explicit decision, matching AC-2's requirement to be neither a "0" (reads like an error) nor a missing/blank control (reads as broken): the "Cart" link itself is always present and always a working link regardless of count — only the numeral pill is what's absent at zero, never the control that carries it |
| Count unknown — initial fetch failed (AC-5) | **Identical** to the zero state above — same visual, same absent pill. AC-5 explicitly requires this ("shows the 'nothing in cart' state... rather than a stale or incorrect number"), and the epic's own pattern (ST-203's empty-cart AC-2/AC-3 sharing one visual) supports treating "empty" and "unknown" as one honest state rather than inventing a distinct third visual for a case the shopper has no actionable way to tell apart from empty anyway |
| Update after a mutation (AC-3) | The pill's digit changes to the new total in place — no navigation, no page reload. This is a **static state change only**; the transition between old and new digit (e.g. a brief pulse/scale) is explicitly **not specified here** — that's the hook motion-designer should fill, per the same placeholder-token convention `design-tokens.md` §7 already established for the storefront header's session swap. Until a motion spec exists, the digit simply swaps with no animation, which is a correct, complete default (not a gap) |

**Explicitly out of scope for this section** (per this task's own boundary): *how* the badge learns
a mutation happened elsewhere in the app — whether it re-fetches, subscribes to a shared store, or
something else — is software-architect's ruling on the open shared-cart-state question in
`epic-cart.md`'s Dependencies & Risks. This spec fixes only what the badge shows and when it must
visually reflect a new count (immediately after any successful add/update/remove resolves,
wherever it happened) — not the data-flow mechanism that gets it there.

**A11y**: the link's accessible name is built via `aria-label`, overriding the bare visible pill
digit — `aria-label="Cart, {{n}} items"` / `aria-label="Cart, empty"`. This is a deliberate,
narrow exception to the general design-system rule against `aria-label` overriding visible text
(the `ProductCard` spec's rule against exactly this): that rule exists to stop an `aria-label`
from *contradicting* meaningful visible text; here the visible content is a bare digit ("3") that
under-communicates on its own — the same class of exception already applied to icon-only buttons
elsewhere in this system (Remove, Clear search), just for a number-only control instead of an
icon-only one. Per `ecommerce-accessibility` rule 3, the badge's count is never conveyed by the
visual pill alone.

## 9. ST-207 / ST-208 — no new states, reachability only

Both stories are explicit that they introduce zero new visual states: ST-207 (guest cart survives
reload) needs §5's Empty/Error/Populated states and §8's badge states to be correctly *reachable*
on a fresh page load; ST-208 (merge on login) needs the same views to show correct post-login data
with **no** additional screen. This document adds nothing beyond confirming that:

- ST-207 AC-3 ("stored identity no longer resolves") uses the **same** Empty state as §5.2 — not a
  distinct "expired cart" message. Treating cookie-expiry identically to "never had a cart" avoids
  inventing a fourth flavor of an already-shared empty state.
- ST-208's optional "brief, non-blocking acknowledgment" of the merge (left open in its UX notes)
  is **not** designed here — my call is to add nothing. AC-4 requires the merge to be completely
  transparent with no additional step or delay; a surprise post-login banner the shopper didn't
  ask about risks reading as noise rather than the reassurance it's meant to be, for a merge that,
  per AC-4, the shopper shouldn't need to be told about at all. If product-owner disagrees, that's
  a scope addition, not a gap in this spec.
- ST-208 AC-5 (unavailable line surviving a merge) uses exactly §5.5's treatment, unchanged.

## 10. Shared primitives — reused, none forked

Every shared primitive this epic touches is reused from `component-specs-storefront-entry.md` §9
without modification to its existing contract, only additive props where noted: `Skeleton` (§9.1),
`EmptyState` (§9.2, unchanged), `ErrorRetryPanel` (§9.3, extended with a `showRetry`/`hideRetry`
toggle per §2's "rejected — unavailable" state), `Price` (§9.4, flagged in §5.4 as wanting a future
size variant but not forked now), `Button` (§9.5, unchanged — `AddToCartButton` and `Remove` are
both thin wrappers around it, not new visual languages). `QuantityStepper` and `CartLineItem` are
the two genuinely new shared components this epic adds; `AddToCartButton` is a third. `Toast` is
deliberately not introduced (§2).

## 11. Components-status table

Full status table lives in `design-tokens.md` §10 (single source, per that document's existing
convention of tracking every component's status regardless of which spec file defines it). This
epic adds: `AddToCartButton` (specified, §2 above), `QuantityStepper` (specified, §4.1/§6),
`CartLineItem` (specified, §5.4/§5.5), `CartView` (specified, §5), `CartBadge` (specified, §8).
`design-tokens.md` has been updated accordingly — see that file's §10.

## 12. Flagged ambiguities and designer calls for the record

1. **Unavailable line's quantity control** (§5.5) — disabled, by my call. AC-4 of ST-203 is silent
   on whether the specific unavailable line's own quantity stays editable (it only guarantees
   removability and that the rest of the cart stays usable). I disabled it for UX coherence
   (adjusting quantity of something unpurchasable is a confusing affordance); worth a
   product-owner glance since it is a gap-fill, not a literal AC requirement.
2. **Subtotal inclusion of unavailable lines' totals** (§5.5) — this spec trusts
   `CartResponse.subtotal` as returned and never recomputes it, but ST-203 AC-6 requires the
   displayed subtotal to equal the sum of every *displayed* line total, which by AC-4 includes
   unavailable lines. If the backend's actual sum excludes them, that's a backend/AC mismatch to
   confirm with backend-lead/qa-engineer, not something this design can paper over while
   respecting §1's server-truth stance.
3. **"Already-gone" 404 on remove must not surface as an error** (§7, ST-205 AC-4) — this spec
   states the required *outcome* (no error shown, view reflects true state) but flags that
   whatever maps API responses to UI states needs to treat this specific 404 differently from a
   generic 404/error, which borders on a technical/error-mapping decision outside this document's
   normal remit. Surfaced here because the AC forces a UX consequence even though the mechanism
   isn't mine to design.
4. **No product thumbnail on cart lines** (§5.4) — a hard constraint of `CartLineResponse` (no
   image field), not a design choice. Flagged in case a future contract revision wants to add one
   for a richer review experience; nothing in this spec assumes it will.
5. **`Price` component's single visual size** (§5.4) — cart lines would benefit from a
   visually-larger line-total vs. unit-price, which the current `Price` spec doesn't support.
   Not solved here per the reuse-before-invention rule (one confirmed use case isn't enough to
   justify a new size prop); flagged as a future candidate.
6. **CartBadge's `aria-label` override of visible text** (§8) — treated as the same class of
   exception the system already grants icon-only controls (Remove, Clear search), applied to a
   number-only visible control instead. Flagged for transparency since the general rule elsewhere
   in this system is *against* `aria-label` overriding visible text; the exception's boundary
   (under-communicating visible content only, never contradicting meaningful visible text) should
   be confirmed as sound reasoning rather than assumed.
