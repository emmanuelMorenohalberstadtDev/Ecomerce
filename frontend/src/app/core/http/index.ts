import type { HttpInterceptorFn } from '@angular/common/http';
import { authHeaderInterceptor } from './auth-header.interceptor';
import { problemDetailsInterceptor } from './problem-details.interceptor';
import { refreshInterceptor } from './refresh.interceptor';

/**
 * Registration order for `withInterceptors()`. Array order = outgoing-request order, but
 * responses unwind in *reverse* array order — so `refreshInterceptor` (needs the raw
 * `HttpErrorResponse` to detect a 401) is listed last, making it the first to see the response;
 * `problemDetailsInterceptor` runs after it, so components only ever see the final mapped
 * `ApiError`. See the note in `problem-details.interceptor.ts` for the full explanation.
 */
export const HTTP_INTERCEPTORS: HttpInterceptorFn[] = [
  authHeaderInterceptor,
  problemDetailsInterceptor,
  refreshInterceptor,
];
