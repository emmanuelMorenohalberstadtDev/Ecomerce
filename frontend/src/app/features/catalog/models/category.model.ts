/** Mirrors `Category` in catalog-openapi.yaml. */
export interface Category {
  readonly id: string;
  readonly parentId: string | null;
  readonly name: string;
}
