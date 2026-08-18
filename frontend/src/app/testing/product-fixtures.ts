import type { Page } from '../core/api/pagination.model';
import type { Category } from '../features/catalog/models/category.model';
import type { Product } from '../features/catalog/models/product.model';

/** Test-only builder for a valid `Product` API response object. Not a `.spec.ts` file. */
export function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'prod-1',
    categoryId: 'cat-1',
    sku: 'SKU-1',
    status: 'ACTIVE',
    basePrice: { amount: '19.99', currency: 'USD' },
    name: 'Trail Runner Shoes',
    description: 'A lightweight trail running shoe.',
    images: [{ imageUrl: 'https://example.com/img1.jpg', displayOrder: 0 }],
    ...overrides,
  };
}

export function makeCategory(overrides: Partial<Category> = {}): Category {
  return {
    id: 'cat-1',
    parentId: null,
    name: 'Footwear',
    ...overrides,
  };
}

export function makePage<T>(content: readonly T[], overrides: Partial<Page<T>> = {}): Page<T> {
  return {
    content,
    page: 0,
    size: 24,
    totalElements: content.length,
    totalPages: 1,
    ...overrides,
  };
}
