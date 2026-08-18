/**
 * Typed shape every HTTP error is normalized into by `problemDetailsInterceptor` before it
 * reaches a component or resource — mirrors the RFC 9457 `ProblemDetail` schema shared by
 * catalog-openapi.yaml and auth-openapi.yaml. Components never see `HttpErrorResponse`
 * (frontend-architecture.md §4).
 *
 * Note: both OpenAPI contracts declare `ProblemDetail` with only `type`/`title`/`status`/
 * `detail`/`instance` — there is no structured per-field `violations` array in either contract,
 * despite frontend-architecture.md §4 mentioning "per-field violations for form mapping" as an
 * aspiration. Forms in this slice rely on client-side validation (mirroring the backend's
 * documented rules) to prevent most 400s before submission, and fall back to displaying
 * `detail` as a single inline message for the rare server-side-only validation failure. Flagged
 * as a documentation/contract gap for backend-lead — not something the frontend can fabricate.
 */
export interface ApiError {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
  readonly instance?: string;
}

/** Type guard so callers can narrow `unknown` errors (e.g. a resource's `error()` signal). */
export function isApiError(value: unknown): value is ApiError {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    'detail' in value &&
    typeof (value as { status: unknown }).status === 'number' &&
    typeof (value as { detail: unknown }).detail === 'string'
  );
}

/** Defensive fallback for the rare case something threw a non-ApiError (e.g. a JS TypeError). */
export function asApiError(value: unknown): ApiError {
  if (isApiError(value)) {
    return value;
  }
  // `rxResource` wraps any thrown value that isn't `Error`-shaped in a `ResourceWrappedError`,
  // moving the original value to `.cause`. Since our HTTP error handling throws a plain-object
  // `ApiError` (not `Error`-shaped), unwrap `.cause` before falling back to the generic shape.
  const cause = (value as { cause?: unknown } | null)?.cause;
  if (isApiError(cause)) {
    return cause;
  }
  return {
    type: 'about:blank',
    title: 'Unexpected error',
    status: 0,
    detail: "Something went wrong. Please try again.",
  };
}
