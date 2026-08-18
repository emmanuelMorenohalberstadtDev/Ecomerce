import { Injectable, computed, signal } from '@angular/core';
import { decodeAccessToken } from './jwt.util';

/**
 * Global session singleton (frontend-architecture.md §2 — one of exactly two root-provided
 * signal stores). Access token lives in memory only, never localStorage/sessionStorage
 * (security-architecture.md §2.3).
 *
 * **Deviation note (email display):** the design spec (component-specs-storefront-entry.md §8)
 * calls for the header to show the authenticated user's email. Neither `TokenResponse` (login,
 * refresh) nor the JWT payload (claims limited to sub/roles/iat/exp/jti — no PII, security
 * §6b) ever carries the email. The only moment the frontend legitimately knows it is at the
 * instant of a successful login submission (the value the user just typed). `setSession` accepts
 * an optional `email` for that case; a silent bootstrap/reactive refresh (ADR-0006) never
 * supplies one, so a session restored purely from the refresh cookie has `email() === null`. The
 * header degrades gracefully (see `layout/header`) rather than fabricating a value. Flagged back
 * to ui-ux-designer/backend-lead as a real contract gap, not improvised further.
 */
@Injectable({ providedIn: 'root' })
export class SessionStore {
  private readonly _accessToken = signal<string | null>(null);
  private readonly _userId = signal<string | null>(null);
  private readonly _roles = signal<readonly string[]>([]);
  private readonly _email = signal<string | null>(null);

  readonly accessToken = this._accessToken.asReadonly();
  readonly userId = this._userId.asReadonly();
  readonly roles = this._roles.asReadonly();
  readonly email = this._email.asReadonly();
  readonly isAuthenticated = computed(() => this._accessToken() !== null);

  /** Populates the session from a fresh access token. `email` is only ever known at login. */
  setSession(accessToken: string, email?: string): void {
    const decoded = decodeAccessToken(accessToken);
    this._accessToken.set(accessToken);
    this._userId.set(decoded?.sub ?? null);
    this._roles.set(decoded?.roles ?? []);
    if (email) {
      this._email.set(email);
    }
  }

  /** Reverts to the default guest state. Never called optimistically — see ST-107 AC-3. */
  clearSession(): void {
    this._accessToken.set(null);
    this._userId.set(null);
    this._roles.set([]);
    this._email.set(null);
  }
}
