import type { Routes } from '@angular/router';

/** ST-105/ST-106. `loadComponent` per frontend-architecture.md §3. Logout has no route — it's a
 * header action (ST-107 AC-4), implemented in `layout/header`. */
export const AUTH_ROUTES: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./components/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    loadComponent: () =>
      import('./components/register/register.component').then((m) => m.RegisterComponent),
  },
];
