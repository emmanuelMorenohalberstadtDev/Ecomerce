import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import type { ApiError } from '../api/api-error.model';

function genericMessageFor(status: number): string {
  if (status === 0) {
    return "Can't connect right now. Check your connection and try again.";
  }
  if (status >= 500) {
    return 'Something went wrong on our end. Please try again.';
  }
  return 'Something went wrong. Please try again.';
}

function isProblemDetailBody(body: unknown): body is Partial<ApiError> {
  return typeof body === 'object' && body !== null;
}

function toApiError(error: HttpErrorResponse): ApiError {
  const body = error.error as unknown;
  if (isProblemDetailBody(body)) {
    return {
      type: body.type ?? 'about:blank',
      title: body.title ?? 'Unexpected error',
      status: error.status,
      detail: body.detail ?? genericMessageFor(error.status),
      instance: body.instance,
    };
  }
  return {
    type: 'about:blank',
    title: 'Unexpected error',
    status: error.status,
    detail: genericMessageFor(error.status),
  };
}

/**
 * Final stage of the functional interceptor chain — maps RFC 9457 `application/problem+json`
 * (and any other HTTP failure, including network errors with `status === 0`) to a typed
 * `ApiError`. Components/resources never see a raw `HttpErrorResponse`, a raw status code, or a
 * stack trace (frontend-architecture.md §4; every ST-10x error AC).
 *
 * Registration note: although this file is conceptually "stage 3" in the documented
 * auth-header → refresh → problem-details sequence, it is registered *before*
 * `refreshInterceptor` in `app.config.ts`'s `withInterceptors([...])` array. Angular interceptors
 * apply to the outgoing request in array order but unwind the response in *reverse* array order
 * (the last-registered interceptor is the first to see the response). `refreshInterceptor` must
 * inspect the raw `HttpErrorResponse.status === 401` to decide whether to attempt a silent
 * refresh; if this interceptor ran first on the way back, it would already have converted that
 * 401 into an `ApiError` and `refreshInterceptor` could never detect it. Registering this
 * interceptor earlier in the array makes it the *last* to touch the response — after
 * `refreshInterceptor` has had its chance — which is what the documented behavior actually
 * requires. See `core/http/index.ts` for the registration order and this same note.
 */
export const problemDetailsInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        return throwError(() => toApiError(error));
      }
      return throwError(() => error);
    }),
  );
