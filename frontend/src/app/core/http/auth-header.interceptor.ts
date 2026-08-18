import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { SessionStore } from '../auth/session-store';

/** Auth endpoints never take (or want) a bearer token — register/login precede one; refresh and
 * logout are cookie-authenticated by contract ("do not send one" per auth-openapi.yaml). */
const AUTH_ENDPOINT_PATTERN = /\/auth\/(register|login|refresh|logout)$/;

/** Stage 1 of the functional interceptor chain (frontend-architecture.md §4). Attaches
 * `Authorization: Bearer <accessToken>` from `SessionStore` (in-memory only) to every other
 * request. */
export const authHeaderInterceptor: HttpInterceptorFn = (req, next) => {
  if (AUTH_ENDPOINT_PATTERN.test(req.url)) {
    return next(req);
  }

  const accessToken = inject(SessionStore).accessToken();
  if (!accessToken) {
    return next(req);
  }

  return next(req.clone({ setHeaders: { Authorization: `Bearer ${accessToken}` } }));
};
