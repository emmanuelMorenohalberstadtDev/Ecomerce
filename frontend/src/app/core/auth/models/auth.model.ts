/** Mirrors `RegisterRequest` in auth-openapi.yaml exactly (email + password, 12-72 chars). */
export interface RegisterRequest {
  readonly email: string;
  readonly password: string;
}

/** Mirrors `LoginRequest` — no length constraint on login password (contract note). */
export interface LoginRequest {
  readonly email: string;
  readonly password: string;
}

/**
 * Mirrors `TokenResponse` — access token only. The refresh token is never present in a JSON
 * body; it travels exclusively via the httpOnly `Set-Cookie` the SPA never reads (security
 * §2.3/§2.5).
 */
export interface TokenResponse {
  readonly accessToken: string;
}
