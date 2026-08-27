import type { Routes } from '@angular/router';

/** ST-203..ST-205. Public — cart is identity-agnostic (guest or authenticated, ST-201 AC-6/ST-202
 * AC-6), so no `authGuard`. `loadComponent` per frontend-architecture.md §3; state comes from the
 * root-provided `CartStore` (ADR-0007), not a route-provided feature store. */
export const CART_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./components/cart-view/cart-view.component').then((m) => m.CartViewComponent),
  },
];
