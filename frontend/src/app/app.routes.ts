import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/home/components/home/home.component').then((m) => m.HomeComponent),
  },
  {
    path: 'catalog',
    loadChildren: () => import('./features/catalog/catalog.routes').then((m) => m.CATALOG_ROUTES),
  },
  {
    path: 'about',
    loadComponent: () =>
      import('./features/about/components/about-page/about-page.component').then(
        (m) => m.AboutPageComponent,
      ),
  },
  {
    path: 'auth',
    loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
  },
  {
    path: 'cart',
    loadChildren: () => import('./features/cart/cart.routes').then((m) => m.CART_ROUTES),
  },
  {
    path: 'wishlist',
    loadComponent: () =>
      import('./features/wishlist/components/wishlist-page/wishlist-page.component').then(
        (m) => m.WishlistPageComponent,
      ),
  },
  { path: '**', redirectTo: 'catalog' },
];
