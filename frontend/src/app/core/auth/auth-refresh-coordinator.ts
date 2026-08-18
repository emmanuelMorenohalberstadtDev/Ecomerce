import { Injectable, inject } from '@angular/core';
import { Observable, catchError, finalize, shareReplay, tap, throwError } from 'rxjs';
import { AuthApiService } from './auth-api.service';
import type { TokenResponse } from './models/auth.model';
import { SessionStore } from './session-store';

/**
 * Single-flight coordinator for `POST /auth/refresh`, per ADR-0006. Both `SessionBootstrapService`
 * (fires once at app start) and `refreshInterceptor` (reacts to a 401 on an authenticated call)
 * route through this — never call `AuthApiService.refresh()` directly. Two independent concurrent
 * refresh calls would each present the same not-yet-rotated refresh cookie to the backend's
 * one-time-use rotation, and the second would look like a replay to reuse-detection, revoking the
 * whole family (security-architecture §2.3) — a false-positive logout. Sharing one in-flight
 * `Observable` closes that race structurally.
 *
 * `getInFlight()` lets `authGuard` await a restoration already under way (ADR-0006 decision 6)
 * without starting a second one.
 */
@Injectable({ providedIn: 'root' })
export class AuthRefreshCoordinator {
  private readonly authApi = inject(AuthApiService);
  private readonly sessionStore = inject(SessionStore);

  private inFlight$: Observable<TokenResponse> | null = null;

  /** Starts a refresh if none is in flight; otherwise joins the existing one. */
  refresh(): Observable<TokenResponse> {
    if (this.inFlight$) {
      return this.inFlight$;
    }

    const shared$ = this.authApi.refresh().pipe(
      tap((response) => this.sessionStore.setSession(response.accessToken)),
      catchError((error: unknown) => {
        // Any non-200 outcome (401 — no cookie / expired / reused — or a network error) leaves
        // the store in its default guest state. Not an error to log here: for the bootstrap
        // caller this is the expected "never logged in" / "session expired" case (ADR-0006);
        // for the reactive caller it means the family is gone and the user must log in again.
        this.sessionStore.clearSession();
        return throwError(() => error);
      }),
      finalize(() => {
        this.inFlight$ = null;
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );

    this.inFlight$ = shared$;
    return shared$;
  }

  /** The current in-flight refresh, if any — `null` when no refresh is under way. */
  getInFlight(): Observable<TokenResponse> | null {
    return this.inFlight$;
  }
}
