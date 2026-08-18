import { inject } from '@angular/core';
import { Router, type CanActivateFn, type UrlTree } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthRefreshCoordinator } from './auth-refresh-coordinator';
import { SessionStore } from './session-store';

/**
 * Not consumed by any route in this epic — built now, exactly once, as shared infrastructure for
 * cart/checkout/orders/account (epic-storefront-entry.md's Architectural Notes; ADR-0006 decision
 * 6). Reads `SessionStore` for its answer, but first **awaits any in-flight restoration** from
 * `AuthRefreshCoordinator` rather than only checking the synchronous signal — otherwise a
 * deep-link reload to a future protected route could read the still-default guest state and
 * bounce a genuinely logged-in user to `/login` before the bootstrap probe resolves.
 */
export const authGuard: CanActivateFn = (_route, state) => {
  const coordinator = inject(AuthRefreshCoordinator);
  const sessionStore = inject(SessionStore);
  const router = inject(Router);

  const redirectToLogin = (): UrlTree =>
    router.createUrlTree(['/auth/login'], { queryParams: { returnUrl: state.url } });

  const inFlight = coordinator.getInFlight();
  if (!inFlight) {
    return sessionStore.isAuthenticated() || redirectToLogin();
  }

  return inFlight.pipe(
    map(() => (sessionStore.isAuthenticated() ? true : redirectToLogin())),
    catchError(() => of(redirectToLogin())),
  );
};
