import type { ApiError } from '../../api/api-error.model';

/**
 * Mirrors `Money` in cart-openapi.yaml. Deliberately a separate declaration from
 * `features/catalog/models/product.model.ts`'s `Money` (frontend-architecture.md §1 — "no
 * cross-feature model imports"), even though the two shapes are identical today.
 */
export interface Money {
  readonly amount: string;
  readonly currency: string;
}

/** Mirrors `CartLineResponse` in cart-openapi.yaml exactly. */
export interface CartLineResponse {
  readonly productId: string;
  readonly productName: string;
  readonly unitPrice: Money;
  readonly quantity: number;
  readonly unavailable: boolean;
  readonly lineTotal: Money;
}

/** Mirrors `CartResponse` in cart-openapi.yaml exactly — the full-cart shape every endpoint
 * returns (ADR-0007 decision 2: mutation responses write through, never a follow-up GET). */
export interface CartResponse {
  readonly id: string;
  readonly status: 'ACTIVE' | 'MERGED' | 'ORDERED' | 'ABANDONED';
  readonly items: readonly CartLineResponse[];
  readonly subtotal: Money | null;
}

/** Mirrors `AddItemRequest`. */
export interface AddItemRequest {
  readonly productId: string;
  readonly quantity: number;
}

/** Mirrors `UpdateLineQuantityRequest`. */
export interface UpdateLineQuantityRequest {
  readonly quantity: number;
}

/**
 * `CartStore`'s public per-line view model (ADR-0007 Decision 1). Identical shape to
 * `CartLineResponse` today — kept as its own named type (not a re-export) because it's the
 * contract components read, independent of the wire shape, per `frontend-architecture.md` §4's
 * "one typed service per API resource, returning feature models" rule.
 */
export interface CartLineViewModel {
  readonly productId: string;
  readonly productName: string;
  readonly unitPrice: Money;
  readonly quantity: number;
  readonly unavailable: boolean;
  readonly lineTotal: Money;
}

export type CartLoadStatus = 'idle' | 'loading' | 'loaded' | 'error';

/**
 * Closed outcome union every `CartStore` mutation method resolves to (ADR-0007 Decision 1/4).
 * Components switch on `kind` — none of them inspect raw HTTP status codes.
 */
export type CartMutationOutcome =
  | { readonly kind: 'ok' }
  | { readonly kind: 'capped' }
  | { readonly kind: 'lineGone' }
  | { readonly kind: 'conflict' }
  | { readonly kind: 'unavailable' }
  | { readonly kind: 'error'; readonly error: ApiError };
