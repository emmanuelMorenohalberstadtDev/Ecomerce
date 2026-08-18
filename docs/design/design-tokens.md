# Design Tokens — Storefront Entry Slice

> Owner: ui-ux-designer · Status: living document, v1 scoped to
> `epic-storefront-entry.md` (catalog browsing + auth). Consumed by frontend-lead per
> `frontend-architecture.md` §6 ("Tailwind bound to design-system tokens").
> Skills applied: `ecommerce-design-system`, `tailwind`, `responsive-design`, `ecommerce-accessibility`.

## 0. Scope note

This token set covers exactly what ST-101…ST-108 need: catalog browsing (list, detail, search,
filter) and auth (register, login, logout, session-aware header). No cart/checkout/promotions
tokens are introduced here — `badge-sale`, `price-discounted`/`price-original`, `stock-low` are
**reserved names** (so future features don't invent synonyms) but have no assigned values yet;
they are specified when the cart/promotions epics land. Brand hue is a **placeholder** — no brand
guideline document exists yet in this repo; only the primitive values under `brand-*` are
provisional, semantic names are final and stable. Dark mode is out of scope for this slice (not
requested by any ST-10x story) — tokens are structured as semantic remaps so dark mode is additive
later, never a rework (`ecommerce-design-system` rule: "dark mode = token remapping only").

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
| ProductCard | specified | `component-specs-storefront-entry.md` §1 |
| ProductGrid + Pagination | specified | §2 |
| ProductDetail | specified | §3 |
| SearchBar | specified | §4 |
| CategoryFilter | specified | §5 |
| Pagination (shared) | specified | §2.4 |
| LoginForm | specified | §6 |
| RegisterForm | specified | §7 |
| Header (session-aware) | specified | §8 |
| Skeleton (shared primitive) | specified | §9.1 |
| EmptyState (shared primitive) | specified | §9.2 |
| ErrorRetryPanel (shared primitive) | specified | §9.3 |
| Price (shared primitive) | specified | §9.4 |
| Button | specified (minimal — intent × size for this slice's needs) | §9.5 |
| Input + Field | specified | §9.6 |
