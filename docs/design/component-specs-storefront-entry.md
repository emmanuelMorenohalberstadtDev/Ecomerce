# Component Specs — Storefront Entry Slice

> Owner: ui-ux-designer · Tokens: `design-tokens.md` (this doc references semantic tokens only).
> Scope: `epic-storefront-entry.md` / ST-101…ST-108. Out of scope: cart, checkout, orders, account,
> admin, password reset — nothing below designs those.
> All breakpoints mobile-first from 375px; verified at 375 / 768 / 1024 / 1440 / 900 (spot-check).
> Every interactive element: default, hover, focus-visible, active, disabled are specified —
> an unspecified state is a spec bug per `ecommerce-design-system`.

## Pagination vs. infinite scroll — the call

**Decision: numbered pagination**, not infinite scroll. Page size: **24 items** (grid reflows
cleanly at 2/3/4 columns — 24 = 12/8/6 full rows).

Reasoning:
1. ST-101 AC-2 already names the mechanism ("pagination controls are available... navigating to
   the next page") — this wasn't fully open; my job was to specify the widget, not invent between
   the two paradigms from scratch.
2. Numbered pages give a deterministic, testable "next page shows the next set without duplicating
   or skipping" (AC-2's exact wording) — trivial to assert in e2e tests against `?page=n`. Infinite
   scroll makes that assertion depend on scroll-triggered fetch timing.
2. Infinite scroll fails `responsive-design` touch/keyboard ergonomics for a footer that must stay
   reachable, and fails WCAG keyboard/screen-reader predictability (APG has no mature infinite-list
   pattern; numbered pagination has `nav`/`aria-current` conventions that work today).
3. Bookmarkable/shareable URLs (`?page=2`) fall out of numbered pagination for free — useful now,
   load-bearing later for SEO on category/search pages.

## 1. ProductCard

**Anatomy**: image (1:1, `NgOptimizedImage`) · name (2-line clamp) · Price (§9.4) · stock-out
label when applicable. No add-to-cart — out of scope this slice (ST-102 AC-4 explicit).

**Container-driven**: grid cell only in this slice (no carousel/list-row usage yet — those are
specified when a consumer needs them, per the ≥2-uses rule).

| State | Spec |
|---|---|
| Default | `surface-elevated` card, `radius-md`, 1px `outline` border, `space-stack-sm` internal padding |
| Hover | Border → `outline-strong`; no image zoom (motion-designer not engaged this slice) |
| Focus-visible | 2px `focus-ring` ring on the **whole card link**, offset 2px, not clipped by `overflow-hidden` |
| Active (press) | Border → `brand`, no elevation change |
| Loading | Skeleton variant, §9.1 — image box + 2 text lines + price-width bar, exact card footprint |
| Out-of-stock | Image at 60% opacity (not full desaturate — cheaper, same signal); `stock-out`
  colored text label "Out of stock" **below** the price, not on the image; no CTA replaces it (none exists this slice) |

**Content edges**: name > 2 lines → clamp with ellipsis, full name in `title` attr and as the
link's accessible name (not truncated for AT); no image → `surface-sunken` placeholder box with a
generic package glyph (not a broken-image icon); price never wraps mid-currency (`Price` component
owns this, §9.4).

**A11y**: the card is **one** `<a>` wrapping image+name+price (name = accessible name via visible
text, not `aria-label` override); no nested interactive elements (no button inside the link — moot
this slice with no add-to-cart, but binding for when cart lands); image `alt` = product name (not
"product image", not empty — image is informative here since there's no adjacent visible name
duplication... actually name *is* visible, so `alt` can be `""` if purely decorative-duplicate, but
spec keeps `alt="{{ product.name }}"` because product photos carry non-decorative information
(color/style) text doesn't capture); stock-out state adds `aria-describedby` pointing at the
"Out of stock" text so it's announced even though it's non-interactive-adjacent.

## 2. ProductGrid (list layout) + Pagination

**Layout** (`responsive-design` — fluid columns, no per-component pixel breakpoints):

```
grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
```

Yields 2 cols @375px, 3 @768px, 4 @1024px+, gap `space-stack-md`/`space-inline-md`.

### 2.1 Loading
Skeleton grid: same column count as the eventual result (compute from viewport, not a fixed guess)
× 1 row of `ProductCard` skeletons (§9.1) — zero CLS when real cards swap in (identical card
footprint). No spinner-only loading per `frontend-architecture.md` §5.

### 2.2 Empty
Two distinct empty states sharing the `EmptyState` primitive (§9.2) with different copy — never
conflate with error:
- **Zero catalog** (ST-101 AC-3): "No products yet — check back soon." No recovery action (nothing
  to retry, nothing the guest caused).
- **Zero search/filter results** (ST-103 AC-2, ST-104 AC-2): "No results for '{{query}}'" /
  "No products in {{category}}" + a visible **"Clear search"** / **"Show all products"** action
  (button, not link-styled-as-button) — this is the recovery path AC-2 requires.

### 2.3 Error
`ErrorRetryPanel` (§9.3) replaces the grid entirely for a hard catalog failure (ST-101 AC-4). For
the **degraded category-list failure** (ST-104 AC-5 — categories fail but products still load): the
grid renders normally; a small non-blocking inline notice sits above the grid, not a full-panel
error: `"Filtering is temporarily unavailable"` in `on-surface-muted` text with a small warning
glyph — never blocks browsing, per the AC's own wording ("product list itself still loads").

### 2.4 Success + Pagination control
Below the grid: `nav[aria-label="Product pages"]` with Prev / numbered pages (condensed to
`1 … 4 5 6 … 12` beyond 7 pages) / Next. Touch targets ≥44px (`responsive-design` rule). Current
page: `aria-current="page"`, visually `brand` filled pill (`radius-full`). Prev/Next disabled state
(`disabled` token treatment, §9.5 Button) at first/last page — disabled buttons still keep their
label ("Previous") visible, never icon-only-and-disabled-therefore-invisible-meaning.

**A11y**: page-change moves focus to the top of the grid region (not the clicked button, which
would leave AT users needing to tab back through pagination first) and announces
`"Showing page {{n}} of {{total}}, {{count}} products"` via a polite live region — mirrors
`ecommerce-accessibility`'s filter/result-count announcement rule, applied to pagination since this
slice has no infinite scroll to announce instead.

## 3. ProductDetail

**Layout**: mobile (375–767px) stacked — image, then name/category/price/stock/description in
document order. `md:` two-column — image left (sticky within viewport, not pinned past footer),
content right.

| State | Spec |
|---|---|
| Loading | Skeleton: image-aspect box + heading-width bar + price-width bar + 3 body-line bars, matching final column layout at the current breakpoint |
| Not-found | Distinct primitive from generic error (ST-102 AC-2/AC-3): heading "Product not found", body copy, **link back to product list** (AC-3 explicit) — no name/price/description rendered, confirming zero data leakage for the RETIRED case |
| Error (service down) | `ErrorRetryPanel` (§9.3) |
| Success | Name (`text-display`, `<h1>`), category (breadcrumb-style text link back to filtered grid — not a new component this slice, plain text + link), Price (§9.4), description (`text-body-lg`), image(s) |
| Out-of-stock | Inline `stock-out` text badge next to price: "Out of stock" — informational only, no CTA (ST-102 AC-4); does not replace or grey out the price |

**A11y**: heading hierarchy `<h1>` product name → `<h2>` "Description" (visually may be
unlabelled/implicit, but present for AT navigation) → image `alt` describes the product (color/
angle), not "image 1 of 3"; price announced with currency context via `Price` component's sr-only
text (§9.4); not-found and error states each get their own page `<h1>` so screen-reader users
landing via history/bookmark immediately know the page's purpose.

## 4. SearchBar

**Anatomy**: labelled text input (visible label, not placeholder-as-label) + submit (icon+text
"Search", not icon-only) + clear affordance (× ) shown only when the field has content.

Interaction contract (technical, not this doc's call, per ST-103 UX notes): debounced type-ahead
via RxJS at the frontend-lead's implementation layer — this spec only fixes the **observable**
states below, which must hold regardless of debounce timing.

| State | Spec |
|---|---|
| Default | `Input` primitive (§9.6), placeholder text "Search products" (supplementary, not the label) |
| Focus-visible | `focus-ring` per §9.6 |
| Typing / in-flight | Grid area shows loading per §2.1; SearchBar itself never disables while typing (AC-5 requires prior results to stay visible, not the input to lock) |
| Empty query submitted | No special state — treated as "no search" (ST-103 AC-4), grid shows unfiltered list |
| Cleared (× clicked or emptied) | Immediately restores full list (ST-103 AC-3) — no confirm step |
| Error | Grid shows the non-destructive inline error per §2.3's category-failure pattern is **not** reused here — search error is a full swap only if there are no prior results; if prior results exist, `ErrorRetryPanel` renders as a **dismissible banner above the unchanged grid**, per AC-5 ("previously displayed results remain visible") |

**A11y**: `<label>` associated via `for`/`id` (visually can be visually-hidden if placeholder
carries the visual weight, but present in the DOM); result count announced on change via the same
polite live region as §2.4's pagination announcement (one shared live region per
`ecommerce-accessibility` best practice — "keep one live-region utility in the shell"): "12 results
for 'socks'"; clear button `aria-label="Clear search"` (icon-only button, so it needs the label —
consistent with the design-system rule against ambiguous icon-only controls).

## 5. CategoryFilter

**Widget decision**: chip row (horizontal, `role` implicit via native buttons in a `nav`/`div`
group — not styled `div`s), one chip per category + an "All" chip first, `aria-pressed` on the
active chip. Below `md`, chips scroll horizontally in their own `overflow-x-auto` strip (page never
scrolls horizontally, per `responsive-design` rule 3) with a soft edge-fade affordance so the
scrollability is visually legible.

*Caveat, flagged*: this widget assumes a **small, roughly-fixed category count** (chips remain
usable up to ~10–12). Neither the epic nor ST-104 states the expected category count for this
catalog. If backend-lead's category list is materially larger, the chip strip degrades to a
horizontally-scrolling list rather than breaking layout, but a `select`/combobox would be the
better widget past ~15 categories — revisit with real data before implementation locks in.

| State | Spec |
|---|---|
| Default | Chips: `outline` border, `on-surface` text, `radius-full` |
| Selected | `brand` fill, `on-brand` text, `aria-pressed="true"` |
| Hover | Border → `outline-strong` (unselected) |
| Focus-visible | `focus-ring` ring |
| Empty-category result | Grid shows `EmptyState` per §2.2's category-empty copy |
| Categories failed to load | Filter row itself shows a single disabled-looking chip strip
  replaced by the inline notice described in §2.3 — grid remains usable unfiltered (ST-104 AC-5) |
| Stale/unknown category in URL | No visible error — silently resolves to "All" selected, full
  list shown (ST-104 AC-6); nothing in the UI should surprise the user here since the AC treats it
  as a no-op, not a failure to announce |

**A11y**: chip group is a `nav[aria-label="Filter by category"]` (or `role="group"` if not
semantically primary nav — frontend-lead's call within these bounds) of real `<button>`s (never
styled anchors misused as toggles); current filter announced in the same shared live region as
search ("Showing Footwear, 8 products") — combined announcement when both filter+search are active
(ST-104 AC-4) reads as one sentence, not two competing announcements.

## 6. LoginForm

**Layout**: single column at all breakpoints (auth forms don't benefit from multi-column; max-width
`400px`, centered, `md:` just adds vertical breathing room).

**Fields**: email (`type=email`, `autocomplete="username"`), password
(`type=password`, `autocomplete="current-password"`), submit button "Log in".

| State | Spec |
|---|---|
| Default | Fields per `Input`/`Field` (§9.6) |
| Touched + invalid (client) | Missing-field errors inline per field (ST-106 AC-4), before any request fires |
| Submitting | Button shows busy state (label persists + spinner glyph, button `disabled`) — no full-page block, form stays visible |
| Invalid credentials (AC-2/AC-3) | **One** generic error region above the form: "Invalid email or password." — identical markup/copy regardless of wrong-password vs. unknown-email (binding anti-enumeration requirement); focus moves to this error region on failure |
| Rate-limited (AC-5) | Same error region, different copy: "Too many attempts. Please try again later." No exact cool-down countdown displayed (avoids exposing threshold internals as a second oracle) — flagged below as an under-specified AC |
| Service error (AC-6) | `ErrorRetryPanel`-style inline banner (not full-page swap — the form and entered email should stay so the user isn't forced to retype); explicit retry button |
| Success | Immediate redirect to `returnUrl` or catalog home; header (§8) reflects authenticated state without a visible intermediate "logged out" flash |

**A11y**: label/error association via `aria-describedby` + `aria-invalid="true"` on invalid fields
(`accessibility`/`ecommerce-accessibility` rule); error region is a focus target (`tabindex="-1"`)
so screen-reader users land there immediately after a failed submit, not left at the button;
successful-redirect focus lands on the destination page's `<h1>` (consistent with ProductDetail's
own-heading rule) so context isn't lost.

## 7. RegisterForm

**Layout**: same single-column pattern as LoginForm.

**Fields**: email (`autocomplete="email"`), password (`autocomplete="new-password"`, min-length
hint text visible **before** interaction, not only on error — "At least 12 characters"), submit
"Create account".

| State | Spec |
|---|---|
| Default | Password hint visible under the field at rest (proactive, not just reactive validation) |
| Touched + invalid (client) | Per-field errors: short password (AC-2), bad email format (AC-4), empty required fields (AC-5) — all identify the specific field, per-field, before submission |
| Submitting | Same busy-button treatment as LoginForm |
| Outcome screen (AC-1 success **and** AC-3 duplicate-email) | **Same screen, same copy, same markup** — see the flagged ambiguity below; my call: both render the identical confirmation view: heading "Check your next step", body "If your details are valid, your account is ready — log in to continue," + a "Log in" link/button. No separate "success" vs. "generic" visual variant exists in this component; there is exactly one non-error outcome screen. |
| Error (service down, AC-6) | Inline banner + retry, form retained with entered values (except password, cleared for hygiene) — explicitly **not** the outcome screen above, since AC-6 forbids a misleading "created" confirmation |

**A11y**: identical to LoginForm's association/focus rules; the single outcome screen gets its own
`<h1>` and receives focus on render (consistent success-state focus-management pattern used
throughout this slice).

**Flagged ambiguity (AC-3 wording)**: ST-105's AC-3 says the duplicate-email response must be
"identical in appearance to any other **non-success** registration outcome" — read literally, that
groups duplicate-email with *other failures*, not with AC-1's success. But the standard
anti-enumeration technique for registration (and the only way to guarantee zero oracle against
AC-1's "clear success confirmation") is to make the duplicate-email case **indistinguishable from
success**, not from other failures — because if failures look alike but success looks different,
an attacker still learns "this email exists" the moment they see the success-shaped screen for a
*fresh* email and a failure-shaped screen for a *registered* one. I've designed to the stronger,
security-correct reading (one shared outcome screen covering both AC-1 and AC-3) rather than the
literal text. This should be confirmed with security-engineer/product-owner — if my reading is
wrong, the copy above needs to change, not the architecture of "one outcome screen."

## 8. Header — session-aware (logged-out vs. logged-in)

**Anatomy**: logo/home link · (this slice: no nav categories in header — CategoryFilter lives on
the catalog page, not global nav) · session control, right-aligned.

**Logged-out**: single "Log in" text link/button (not icon-only — ST-107 AC-4's "clearly labeled,
not icon-only" rule applies symmetrically to login even though it's written for logout).

**Logged-in**: user's email (truncated at `max-width` with `title` full-value) + "Log out" button,
both visible directly in the header — **not** behind a collapsed menu, because ST-107 AC-4 requires
logout "reachable without needing to navigate to a specific settings page," and with no
account/profile surface this epic, a hidden menu adds a click for zero benefit.

| State | Spec |
|---|---|
| Guest | "Log in" link |
| Authenticated | Email text + "Log out" button |
| Logout — pressed | Button shows busy state briefly (network round-trip, server-side revocation per ST-107's binding rule) |
| Logout — success | Reverts to guest state, redirect/stay on current public page (AC-1: "returned to a public page") — if the current page requires auth (none exist this slice, but future-proofing) redirect to catalog |
| Logout — failed (AC-3) | Header **stays in authenticated state** (never optimistically flips to guest before server confirms) + a small inline error near the logout control: "Couldn't log out — try again," retry = re-click Log out; never a silent failure |
| Session restoration in-flight (ST-108) | **No visible loading state at all** — see decision below |

**Session-restoration decision (ST-108's flagged open UX question, answered here)**: the header
renders in **guest state immediately** on first paint (never blocks on the restoration check —
AC-5), then swaps to authenticated state in place, same layout slot, if restoration succeeds — a
plain color/text swap using `duration-fast` (§ tokens), not a skeleton, not a spinner-gated shell.
Rationale: a skeleton here would itself be a "flash" (skeleton → guest → authenticated is *worse*
than guest → authenticated), and AC-1 explicitly forbids a jarring reflow — text-only swap in a
fixed-width slot has zero layout impact. This satisfies AC-1 (no reflow), AC-3 (no fake delay for
never-logged-in visitors — they simply never see the swap), and AC-5 (guest content unblocked).

**A11y**: the guest→authenticated swap does **not** move focus or interrupt an in-progress
screen-reader reading of the page body (`ecommerce-accessibility`/ST-108 UX note: "must not steal
focus or disorient a screen-reader user mid-page") — implemented as a static DOM content swap, no
`aria-live` announcement for this particular transition (an announcement here would itself be the
disorienting interruption the AC warns against; live-region use in this slice is reserved for
user-initiated actions — search, filter, pagination — not passive background restoration). Logout
button has a stable accessible name ("Log out") that never changes to an icon or a loading glyph
without a text alternative.

## 9. Shared primitives (`shared/ui/`)

### 9.1 Skeleton
Fixed-size blocks matching the exact final element's box (`width`/`height` or `aspect-ratio`) —
zero CLS is the entire point (`frontend-architecture.md` §5). Visual treatment: `surface-sunken`
background, no shimmer animation (motion-designer not engaged — a static block is the correct
default for this slice; shimmer is a nice-to-have for a future motion pass, not a gap). Variants
needed this slice: `card` (ProductCard shape), `text-line` (configurable width, for detail-page
body lines), `heading-line`, `price-line`.

**A11y**: skeleton container gets `aria-busy="true"` and `role="status"` with sr-only "Loading
products…" (or context-specific) text — not silent, not a flood of individually-announced skeleton
nodes (one `aria-label` on the container, children `aria-hidden="true"`).

### 9.2 EmptyState
Anatomy: icon/illustration slot (simple line-icon, no illustration budget assumed this slice) +
heading + body copy + optional action button. Every usage in this slice (§2.2) supplies distinct
copy; the component itself is copy-agnostic (props: `title`, `body`, `actionLabel?`, `action?`).

**A11y**: renders as a normal content region with a real heading (`<h2>` typically, matches
surrounding hierarchy) — not an image-only or decorative-only block; if it replaces a live-region
announced count (e.g. search empty), the count-zero state is included in the same announcement
pattern ("0 results for 'xyz'") rather than silence.

### 9.3 ErrorRetryPanel
Anatomy: warning glyph + human-readable message (from the mapped `ApiError.detail`, per
`frontend-architecture.md` §4 — never a raw status code or stack trace, per every ST-10x error AC)
+ "Retry" button wired to the resource's `reload()`. Two visual densities used this slice:
**full-panel** (replaces the whole content region — catalog/detail/login/register hard failures)
and **inline banner** (search error with prior results, category-filter degraded notice, logout
failure) — same component, a `density` input, not two components (avoids the "two subtly different
error states" anti-pattern).

**A11y**: panel has `role="alert"` (interrupts politely for the inline banner case only where the
failure is a direct result of the user's own action — search/logout; full-panel failures on page
load use `role="status"`/`aria-live="polite"` instead, since nothing the user did caused them and an
assertive interrupt on page-load is disorienting). Retry button is a real `<button>`, focus stays
on it (or moves to it) so repeated retries don't require re-navigation.

### 9.4 Price
Single shared component, no per-feature re-formatting (`ecommerce-design-system` rule 5). This
slice only exercises the **plain price** path (no discounts anywhere in scope):

```html
<span class="text-price text-price">
  <span class="sr-only">Price</span>{{ formattedPrice }}
</span>
```

Currency/locale formatting centralized here even though only one locale is exercised this slice —
prevents the "formatted four different ways" drift the design system explicitly warns against.
`price-original`/`price-discounted` slots exist in the component's API surface (inputs) but render
nothing until promotions land — the component is built once, extended later, not rebuilt.

**A11y**: sr-only "Price" prefix disambiguates for AT users landing mid-card via swipe navigation
where visual context (product name just above) may not be in the same announcement chunk.

### 9.5 Button (minimal, this slice's needs only)
Intent × size matrix, scoped to what ST-10x actually uses: `primary` (submit forms, pagination
current-adjacent actions), `secondary` (retry, clear-search, clear-filter), size `md` only (no
`sm`/`lg` demanded this slice — added when a consumer needs them).

| State | Spec |
|---|---|
| Default | primary: `brand` fill/`on-brand` text; secondary: `outline` border/`on-surface` text |
| Hover | primary → `brand-hover`; secondary → `surface-elevated` background |
| Focus-visible | `focus-ring`, 2px, offset — never bare `:focus` suppressed (`tailwind` rule 7 / a11y blocker) |
| Active | slight scale-independent press — background darkens one step further, no transform/motion |
| Disabled | 50% opacity, `pointer-events: none`, but **retains visible label** — never disabled-and-blank |
| Loading (submitting) | label retained + inline spinner glyph before label; `aria-busy="true"` |

Touch target ≥44px height at all sizes used this slice (`responsive-design` rule 6).

### 9.6 Input + Field
Anatomy: visible `<label>`, input, optional hint text (below, `body-sm`, `on-surface-muted`),
optional error text (replaces hint when present, `danger` color + icon — never color-alone per
`ecommerce-accessibility`).

| State | Spec |
|---|---|
| Default | `outline` border, `radius-sm` |
| Hover | `outline-strong` border |
| Focus-visible | `focus-ring` ring + border → `brand` |
| Invalid (touched) | Border → `danger`, `aria-invalid="true"`, `aria-describedby` → error text id |
| Disabled | `surface-sunken` background, `outline` border, muted text — not used this slice's forms
  but specified since Field is a shared primitive other features will reuse |

**A11y**: error text only associated (and only rendered) once the field is touched+invalid
(`frontend-architecture.md` §4 — "errors show on touched + invalid, never pristine"); hint text
(e.g. password length) is always associated via `aria-describedby` regardless of validity state so
it's available before an error ever occurs, not just after.

---

## Under-specified acceptance criteria flagged for the record

1. **ST-105 AC-3** (registration anti-enumeration wording) — see §7's flagged ambiguity; I designed
   to the security-correct reading (duplicate ≡ success screen) rather than the literal text
   ("non-success"). Needs product-owner/security-engineer confirmation before frontend-lead builds
   against it.
2. **ST-106 AC-5** (rate limiting) — no threshold, cool-down duration, or whether a countdown should
   be shown is specified. I designed a copy-only state with no countdown (safer default, avoids a
   second oracle) but the exact threshold/duration is backend-lead's/security-engineer's call and
   doesn't change this spec either way.
3. **ST-104** category count/IA — no expected number of categories is given anywhere (epic, story,
   or architecture docs). The chip-row widget I specified assumes small-N; flagged in §5 as a
   revisit item once real category data exists.
4. **ST-108** "checking session" UX — the story explicitly left this open for design; resolved in
   §8 (no visible indicator at all, silent state swap) rather than a minimal indicator, since any
   visible indicator risks becoming the "flash" AC-1 prohibits.
