# Design Tokens — Storefront Entry + Cart Slices

> Owner: ui-ux-designer · Status: living document. v1 scoped to `epic-storefront-entry.md`
> (catalog browsing + auth); v1.1 adds the one token `epic-cart.md` (ST-201…ST-208) genuinely
> needed beyond v1's set — see §0.1. Consumed by frontend-lead per `frontend-architecture.md` §6
> ("Tailwind bound to design-system tokens").
> Skills applied: `ecommerce-design-system`, `tailwind`, `responsive-design`, `ecommerce-accessibility`.

## 0. Scope note (v1 — storefront entry)

This token set covers exactly what ST-101…ST-108 need: catalog browsing (list, detail, search,
filter) and auth (register, login, logout, session-aware header). No cart/checkout/promotions
tokens are introduced here — `badge-sale`, `price-discounted`/`price-original`, `stock-low` are
**reserved names** (so future features don't invent synonyms) but have no assigned values yet;
they are specified when the cart/promotions epics land. Brand hue is a **placeholder** — no brand
guideline document exists yet in this repo; only the primitive values under `brand-*` are
provisional, semantic names are final and stable. Dark mode is out of scope for this slice (not
requested by any ST-10x story) — tokens are structured as semantic remaps so dark mode is additive
later, never a rework (`ecommerce-design-system` rule: "dark mode = token remapping only").

## 0.1 Cart slice addendum (v1.1 — `epic-cart.md`)

Cart (ST-201…ST-208, specified in `component-specs-cart.md`) reuses the full v1 token set as-is —
spacing, type scale, radius, `Button`/`Input`/`Price`/`EmptyState`/`ErrorRetryPanel` colors, and
the motion placeholders all fit cart's needs without change. Exactly **one** genuine gap exists:
the "unavailable" cart line (a retired-product catalog-status flag, explicitly *not* a stock
signal per the epic) has no existing token to render distinctly from `color-danger`/`color-
stock-out` — conflating it with either would visually claim "error" or "out of stock" for a state
that is neither. `color-unavailable` is added to §3 below for exactly this. None of the other
reserved names from §0 (`badge-sale`, `price-discounted`/`price-original`, `stock-low`) are
resolved by cart — they remain reserved for promotions/inventory epics, unchanged.

## 0.2 Checkout slice addendum (v1.2 — `epic-checkout.md`)

Checkout (ST-301…ST-307, specified in `component-specs-checkout.md`) reuses the full v1/v1.1 token
set as-is, with **zero new tokens introduced** — the first slice to add no net-new token at all.
Every state this epic needed maps onto an existing semantic token, reused for a genuinely related
meaning rather than a coincidental color match:

- The stock-conflict screen (`ST-303`) reuses `color-unavailable` (the amber token v1.1 introduced
  for the cart's "no longer available" line) for its icon accent — both are "an availability fact,
  not a system failure," the same register.
- The payment-declined outcome and the countdown's last-60-seconds state reuse `color-danger`; the
  payment-timed-out outcome and every neutral/informational terminal state (already-in-progress,
  stale session, no-longer-payable, expired) reuse `color-on-surface-muted` rather than any danger
  color — none of those are system failures either.
- The payment-approved outcome (including the accepted boundary-race case) reuses `color-success`.
- The reconfirmation screen's emphasized grand total reuses the same flagged single-size `Price`
  gap `component-specs-cart.md` §5.4/§12 already named (worked around via a `text-h2`-styled
  wrapper, not a new component prop) rather than resolving or re-flagging it a second time.

## 1. Token architecture

Two layers, per skill `ecommerce-design-system`. Primitives are raw scales, never referenced in
component specs or templates. Semantic tokens carry meaning and are the only names specs/Angular
templates use.

## 2. Color — primitives

| Primitive | Value |
|---|---|
| `gray-0` | `#ffffff` |
| `gray-50` | `#f7f8fa` |
| `gray-100` | `#eef0f3` |
| `gray-200` | `#dde1e7` |
| `gray-300` | `#c1c7d1` |
| `gray-400` | `#9aa2b1` |
| `gray-500` | `#707a8c` |
| `gray-700` | `#3f4652` |
| `gray-900` | `#1a1d24` |
| `brand-500` (placeholder) | `#2f5fdb` |
| `brand-600` (placeholder) | `#2447ad` |
| `red-500` | `#d92d20` |
| `red-600` | `#b42318` |
| `green-600` | `#1c7a4d` |
| `amber-600` | `#b25e09` |

## 3. Color — semantic tokens

| Semantic token | Maps to | Usage |
|---|---|---|
| `color-surface` | `gray-0` | Page/app background |
| `color-surface-elevated` | `gray-50` | Cards, header, dialogs |
| `color-surface-sunken` | `gray-100` | Skeleton blocks, input backgrounds (disabled) |
| `color-on-surface` | `gray-900` | Primary text |
| `color-on-surface-muted` | `gray-500` | Secondary text, captions, placeholder copy |
| `color-outline` | `gray-300` | Borders, dividers, input borders (default) |
| `color-outline-strong` | `gray-400` | Input borders (hover), stronger dividers |
| `color-brand` | `brand-500` | Primary CTA background, links, active nav state |
| `color-brand-hover` | `brand-600` | Primary CTA hover/active |
| `color-on-brand` | `gray-0` | Text/icons on brand-filled surfaces |
| `color-danger` | `red-500` | Error text, invalid field borders, error icons |
| `color-danger-hover` | `red-600` | Danger action hover (e.g. destructive confirm — none this slice) |
| `color-on-danger` | `gray-0` | Text on danger-filled surfaces |
| `color-success` | `green-600` | Success confirmation text/icon (register success) |
| `color-focus-ring` | `brand-500` | `focus-visible` ring — 2px, see a11y notes per component |
| `color-price` | `gray-900` | Current price text (this slice has no discounts) |
| `color-stock-out` | `red-500` | "Out of stock" label (ST-102 AC-4) |
| `color-unavailable` *(added v1.1)* | `amber-600` | Cart line "no longer available" icon/border accent only — catalog-status flag (retired product), distinct register from `color-danger`/`color-stock-out` since this is neither an error nor a stock signal (`component-specs-cart.md` §5.5, §12). **Scoped to icon/border, never body text**: measures ≈4.67:1 against `surface`/white but only ≈4.1:1 against `surface-sunken` (the unavailable row's own background) — below the 4.5:1 text floor there, though comfortably above the 3:1 non-text floor either way. The "No longer available" label's actual text renders in `color-on-surface` for this reason |
| `color-price-original` *(reserved)* | — | Struck original price — assign when promotions land |
| `color-price-discounted` *(reserved)* | — | Discounted price — assign when promotions land |
| `color-stock-low` *(reserved)* | — | Low-stock warning — assign when inventory display expands |
| `color-badge-sale` / `color-badge-new` *(reserved)* | — | Assign when merchandising badges are scoped |

Contrast check (WCAG 2.2 AA floor, per `accessibility`/`ecommerce-accessibility`): `on-surface` on
`surface`/`surface-elevated` ≥ 7:1 (AAA, headroom); `on-brand` on `brand` = 4.9:1; `danger` on
`surface` = 4.7:1 — all pass 4.5:1 body-text minimum and 3:1 for the 2px focus ring against
adjacent surfaces.

## 4. Spacing

Primitives (4px base unit — never referenced directly in specs):

| Primitive | px |
|---|---|
| `space-1` | 4 |
| `space-2` | 8 |
| `space-3` | 12 |
| `space-4` | 16 |
| `space-5` | 20 |
| `space-6` | 24 |
| `space-8` | 32 |
| `space-10` | 40 |
| `space-12` | 48 |
| `space-16` | 64 |

Semantic (specs and templates use these):

| Semantic token | = primitive | Usage |
|---|---|---|
| `space-inline-xs` | `space-1` | Icon-to-label gap |
| `space-inline-sm` | `space-2` | Inline chip/badge padding |
| `space-inline-md` | `space-4` | Default inline gap (form field to button) |
| `space-inline-lg` | `space-6` | Header nav item gaps |
| `space-stack-xs` | `space-2` | Label-to-input gap |
| `space-stack-sm` | `space-3` | Between form fields |
| `space-stack-md` | `space-6` | Between form sections, card padding |
| `space-stack-lg` | `space-10` | Between page sections |
| `space-stack-xl` | `space-16` | Page top padding, hero-to-grid |

## 5. Type scale

Fluid via `clamp()` per `responsive-design` skill — one definition scales 375px→1440px, no per
breakpoint font-size overrides needed.

| Semantic token | `clamp()` | Line-height | Weight | Usage |
|---|---|---|---|---|
| `text-display` | `clamp(1.75rem, 4vw + 0.5rem, 2.5rem)` | 1.15 | 700 | Page title (Catalog, Product name on detail) |
| `text-h2` | `clamp(1.375rem, 2.5vw + 0.5rem, 1.75rem)` | 1.2 | 600 | Section headings (Register/Login card title) |
| `text-h3` | `1.125rem` | 1.3 | 600 | Card titles, product name on ProductCard |
| `text-body-lg` | `1rem` | 1.5 | 400 | Product description, form labels |
| `text-body` | `0.9375rem` | 1.5 | 400 | Default body copy |
| `text-body-sm` | `0.8125rem` | 1.4 | 400 | Captions, hint text, meta |
| `text-price` | `1.125rem` | 1.3 | 600 | Price display (all contexts) |

## 6. Radius

| Token | px | Usage |
|---|---|---|
| `radius-sm` | 4 | Inputs, chips, badges |
| `radius-md` | 8 | Cards, buttons, dialogs |
| `radius-full` | 9999 | Avatar/session-menu trigger, pill chips |

## 7. Motion — placeholders only

Per orchestrator instruction, this slice has no add-to-cart/transition-heavy interaction and
**motion-designer is not engaged**. The following are token *placeholders* (values reserved so
Tailwind config and component code can reference stable names) — they are **not** an animation
spec. Any component below using a transition uses only these tokens and the simplest reasonable
treatment (opacity/color fades); nothing choreographed.

| Token | Value | Note |
|---|---|---|
| `duration-fast` | 100ms | Micro state changes (hover/focus color) |
| `duration-base` | 200ms | Default transitions (skeleton→content swap) |
| `duration-slow` | 300ms | Reserved, unused this slice |
| `easing-standard` | `cubic-bezier(0.2, 0, 0, 1)` | Reserved |
| `motion-reduce` | `prefers-reduced-motion: reduce` → all durations become `0ms` | Mandatory fallback, no exceptions |

**Flag**: one interaction in this slice borders on needing real motion judgment — the
guest→authenticated header swap on session restoration (ST-108 AC-1: "no visible flash... no
jarring switch that reflows the page"). I have specified this as a **non-animated, zero-CLS
state substitution** (§ session-aware header in the component spec) rather than a transition,
which keeps it inside token-placeholder territory. If frontend-lead's implementation finds the
swap visually abrupt in a way a plain color/opacity fade (using `duration-fast`/`duration-base`
above) can't smooth, that is the one case in this slice that should go back for a real motion
spec rather than being improvised.

## 8. Breakpoints

Per `responsive-design` skill — content-driven, not component-invented:

| Token | px |
|---|---|
| `screen-sm` | 640 |
| `screen-md` | 768 |
| `screen-lg` | 1024 |
| `screen-xl` | 1280 |

All specs in `component-specs-storefront-entry.md` are authored mobile-first from 375px and
verified at 375 / 768 / 1024 / 1440 plus 900px (the responsive-design skill's "in-between" check).

## 9. Tailwind v4 binding

Frontend-lead wires this 1:1 into `@theme` (ADR-0002: Tailwind only, no new dependency). Example
shape (values per §2–§7 above; frontend-lead owns the actual file):

```css
@theme {
  --color-surface: #ffffff;
  --color-surface-elevated: #f7f8fa;
  --color-on-surface: #1a1d24;
  --color-on-surface-muted: #707a8c;
  --color-brand: #2f5fdb;
  --color-brand-hover: #2447ad;
  --color-on-brand: #ffffff;
  --color-danger: #d92d20;
  --color-success: #1c7a4d;
  --color-focus-ring: #2f5fdb;
  --color-stock-out: #d92d20;

  --spacing-inline-md: 1rem;
  --spacing-stack-md: 1.5rem;
  /* ...remaining spacing tokens per §4 */

  --radius-sm: 0.25rem;
  --radius-md: 0.5rem;
  --radius-full: 9999px;

  --breakpoint-sm: 40rem;
  --breakpoint-md: 48rem;
  --breakpoint-lg: 64rem;
  --breakpoint-xl: 80rem;
}
```

Reserved tokens (§3, §7 "unused this slice") are declared as CSS variables with `/* unassigned */`
comments only when their consuming feature starts — no dead theme entries checked in speculatively
beyond the names already reserved above.

## 10. Components-status table

| Component | Status | Spec location |
|---|---|---|
| ProductCard | specified (extended for cart, unchanged base) | `component-specs-storefront-entry.md` §1; cart delta in `component-specs-cart.md` §3 |
| ProductGrid + Pagination | specified | `component-specs-storefront-entry.md` §2 |
| ProductDetail | specified (extended for cart, unchanged base) | `component-specs-storefront-entry.md` §3; cart delta in `component-specs-cart.md` §4 |
| SearchBar | specified | `component-specs-storefront-entry.md` §4 |
| CategoryFilter | specified | `component-specs-storefront-entry.md` §5 |
| Pagination (shared) | specified | `component-specs-storefront-entry.md` §2.4 |
| LoginForm | specified | `component-specs-storefront-entry.md` §6 |
| RegisterForm | specified | `component-specs-storefront-entry.md` §7 |
| Header (session-aware) | specified (extended with CartBadge) | `component-specs-storefront-entry.md` §8; cart addition in `component-specs-cart.md` §8 |
| Skeleton (shared primitive) | specified | `component-specs-storefront-entry.md` §9.1 |
| EmptyState (shared primitive) | specified (reused as-is for empty cart) | `component-specs-storefront-entry.md` §9.2; reuse noted in `component-specs-cart.md` §5.2 |
| ErrorRetryPanel (shared primitive) | specified (extended with `showRetry` toggle) | `component-specs-storefront-entry.md` §9.3; extension in `component-specs-cart.md` §2 |
| Price (shared primitive) | specified (single size only — flagged gap) | `component-specs-storefront-entry.md` §9.4; gap noted in `component-specs-cart.md` §5.4, §12 |
| Button | specified (minimal — intent × size for this slice's needs) | `component-specs-storefront-entry.md` §9.5 |
| Input + Field | specified | `component-specs-storefront-entry.md` §9.6 |
| AddToCartButton | specified (new) | `component-specs-cart.md` §2 |
| QuantityStepper | specified (new; standalone + cart-line-bound variants) | `component-specs-cart.md` §4.1, §6 |
| CartLineItem | specified (new) | `component-specs-cart.md` §5.4, §5.5 |
| CartView | specified (new) | `component-specs-cart.md` §5 |
| CartBadge | specified (new) | `component-specs-cart.md` §8 |
| CheckoutCtaButton | specified (new) | `component-specs-checkout.md` §2 |
| TotalComparisonPanel | specified (new) | `component-specs-checkout.md` §4.1 |
| MoneyBreakdownList | specified (new; reused 3×) | `component-specs-checkout.md` §4.2, §6.1, §7.3 |
| CountdownTimer | specified (new) | `component-specs-checkout.md` §6.2 |
| CheckoutProgressIndicator | specified (new) | `component-specs-checkout.md` §6.3 |
| PaymentOutcomePanel | specified (new) | `component-specs-checkout.md` §6.5 |
| OrderLineTable | specified (new) | `component-specs-checkout.md` §7.2 |
| ErrorRetryPanel | specified (extended a 3rd time: `icon`, `action`, `heading` props) | `component-specs-storefront-entry.md` §9.3; extensions in `component-specs-cart.md` §2 and `component-specs-checkout.md` §8 |
