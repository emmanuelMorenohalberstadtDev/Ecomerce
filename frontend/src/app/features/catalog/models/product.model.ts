/** Mirrors `Money` in catalog-openapi.yaml — server-computed, never re-derived client-side. */
export interface Money {
  readonly amount: string;
  readonly currency: string;
}

/** Mirrors `ProductImage`. */
export interface ProductImage {
  readonly imageUrl: string;
  readonly displayOrder: number;
}

export type ProductStatus = 'ACTIVE' | 'RETIRED';

/**
 * Mirrors `Product` in catalog-openapi.yaml.
 *
 * `available` has no counterpart in the OpenAPI schema today — catalog-openapi.yaml's `Product`
 * carries no stock field at all (ST-102 AC-4, product-owner ruling: descoped, no data path).
 * It's declared here, always `undefined` from the API, purely so ProductCard's/ProductDetail's
 * out-of-stock visual treatment (component-specs-storefront-entry.md §1/§3) is wired and
 * spec-complete for when a stock-read capability lands — it must never be populated by guessing.
 */
export interface Product {
  readonly id: string;
  readonly categoryId: string;
  readonly sku: string;
  readonly status: ProductStatus;
  readonly basePrice: Money;
  readonly name: string;
  readonly description: string | null;
  readonly images: readonly ProductImage[];
  readonly available?: boolean;
}
