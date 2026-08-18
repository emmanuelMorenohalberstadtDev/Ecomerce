import {
  HttpContext,
  HttpContextToken,
  HttpErrorResponse,
  type HttpInterceptorFn,
  type HttpRequest,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthRefreshCoordinator } from '../auth/auth-refresh-coordinator';
import { SessionStore } from '../auth/session-store';

const AUTH_ENDPOINT_PATTERN = /\/auth\/(register|login|refresh|logout)$/;

/** Prevents an infinite retry loop if a refreshed token still 401s on replay. */
const RETRIED_AFTER_REFRESH = new HttpContextToken<boolean>(() => false);

function withBearer<T>(req: HttpRequest<T>, accessToken: string): HttpRequest<T> {
  return req.clone({
    setHeaders: { Authorization: `Bearer ${accessToken}` },
    context: new HttpContext().set(RETRIED_AFTER_REFRESH, true),
  });
}

/**
 * Stage 2 (conceptually) of the interceptor chain — see the registration-order note in
 * `problem-details.interceptor.ts` for why this is registered *last* in the array. On a 401 from
 * an authenticated (non-auth-endpoint) request, silently refreshes through the shared
 * `AuthRefreshCoordinator` (never a direct `HttpClient` call — ADR-0006) and replays the original
 * request once with the new token. If refresh itself fails, the coordinator has already cleared
 * `SessionStore`; this interceptor redirects to login with a `returnUrl`.
 */
export const refreshInterceptor: HttpInterceptorFn = (req, next) => {
  if (AUTH_ENDPOINT_PATTERN.test(req.url) || req.context.get(RETRIED_AFTER_REFRESH)) {
    return next(req);
  }

  const coordinator = inject(AuthRefreshCoordinator);
  const sessionStore = inject(SessionStore);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: unknown) => {
      const isUnauthorized = error instanceof HttpErrorResponse && error.status === 401;
      if (!isUnauthorized || !sessionStore.isAuthenticated()) {
        return throwError(() => error);
      }

      return coordinator.refresh().pipe(
        switchMap((tokenResponse) => next(withBearer(req, tokenResponse.accessToken))),
        catchError((refreshError: unknown) => {
          router.navigate(['/auth/login'], {
            queryParams: { returnUrl: router.routerState.snapshot.url },
          });
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};
