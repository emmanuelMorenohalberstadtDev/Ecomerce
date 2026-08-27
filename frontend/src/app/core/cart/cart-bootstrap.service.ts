import { Injectable, inject } from '@angular/core';
import { AuthRefreshCoordinator } from '../auth/auth-refresh-coordinator';
import { CartStore } from './cart-store';

/**
 * ADR-0007 decision 2: fires the cart-restoration probe exactly once at app start, via an
 * `ENVIRONMENT_INITIALIZER` registered in `app.config.ts` (mirrors `SessionBootstrapService`
 * exactly — same `restoreX(): void` synchronous, never-awaited contract). `restoreCart()` returns
 * immediately: the badge is mounted in the header on every route before any component has visited
 * `/cart`, so something must populate `CartStore` before the badge's first paint of real data, or
 * the badge would either show nothing indefinitely or, worse, invent its own fetch trigger and
 * race the cart view (the exact drift ADR-0007 rules out). Non-blocking, same as
 * `SessionBootstrapService` — ST-207 AC-5.
 *
 * <p><strong>Waits for an in-flight session restoration first:</strong> `app.config.ts` registers
 * this alongside `SessionBootstrapService.restoreSession()`, which starts `POST /auth/refresh`
 * through `AuthRefreshCoordinator` a moment earlier but does not block on it (ADR-0006). Without
 * coordinating with that call, a returning customer's very first `GET /carts/me` of the session
 * races ahead of the token exchange and goes out unauthenticated (no `Authorization` header yet,
 * no guest-cart cookie either since this device has never shopped as a guest) — the backend then
 * has no way to resolve "my cart" and 404s, leaving the badge and cart view permanently stuck
 * empty even though the customer's cart has items server-side (nothing re-triggers `load()` once
 * the access token arrives a moment later). `getInFlight()` joins that same single-flight refresh
 * — exactly how `authGuard` already awaits a restoration already under way — so `load()` fires
 * only once the caller's identity (customer or guest) is settled. When no restoration is under
 * way (the common case: no refresh-token cookie, or `restoreCart()` somehow runs first), it is
 * `null` and `load()` fires immediately, unchanged from before.
 */
@Injectable({ providedIn: 'root' })
export class CartBootstrapService {
  private readonly cartStore = inject(CartStore);
  private readonly authRefreshCoordinator = inject(AuthRefreshCoordinator);

  restoreCart(): void {
    const sessionRestoration$ = this.authRefreshCoordinator.getInFlight();
    if (!sessionRestoration$) {
      this.cartStore.load();
      return;
    }
    sessionRestoration$.subscribe({
      next: () => this.cartStore.load(),
      error: () => this.cartStore.load(),
    });
  }
}
