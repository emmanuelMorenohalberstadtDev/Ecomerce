/**
 * Shared pagination envelope — mirrors `ProductPage`/`CategoryPage` in catalog-openapi.yaml
 * (`content`, `page`, `size`, `totalElements`, `totalPages`), per frontend-architecture.md §4
 * ("pagination follows the conventions envelope"). Lives in `core/api` because it is a shape
 * shared across features, not a single feature's model.
 */
export interface Page<T> {
  readonly content: readonly T[];
  readonly page: number;
  readonly size: number;
  readonly totalElements: number;
  readonly totalPages: number;
}
