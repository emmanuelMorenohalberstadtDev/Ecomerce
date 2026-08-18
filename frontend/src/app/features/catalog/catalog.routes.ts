import type { Routes } from '@angular/router';

/**
 * ST-101-104. Public — no `authGuard` (catalog reads require no auth, catalog-openapi.yaml).
 * Both leaves are `loadComponent` per frontend-architecture.md §3.
 */
export const CATALOG_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./components/product-list/product-list.component').then(
        (m) => m.ProductListComponent,
      ),
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./components/product-detail/product-detail.component').then(
        (m) => m.ProductDetailComponent,
      ),
  },
];
