import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { API_BASE_URL } from '../api/api.config';
import type { LoginRequest, RegisterRequest, TokenResponse } from './models/auth.model';

/**
 * One typed service for the auth-openapi.yaml resource (frontend-architecture.md §4). Lives in
 * `core/auth` rather than `features/auth/services` because `core/auth` singletons
 * (`AuthRefreshCoordinator`, `SessionBootstrapService`) and `layout/header` (logout, reachable
 * from every page per ST-107 AC-4) both need it, and layout/core must not import from a lazy
 * feature. `features/auth`'s login/register containers inject this same root-provided service.
 */
@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly http = inject(HttpClient);

  register(request: RegisterRequest): Observable<void> {
    return this.http.post<void>(`${API_BASE_URL}/auth/register`, request);
  }

  login(request: LoginRequest): Observable<TokenResponse> {
    return this.http.post<TokenResponse>(`${API_BASE_URL}/auth/login`, request, {
      withCredentials: true,
    });
  }

  /** Cookie-authenticated — no request body, no bearer token (auth-openapi.yaml). */
  refresh(): Observable<TokenResponse> {
    return this.http.post<TokenResponse>(
      `${API_BASE_URL}/auth/refresh`,
      {},
      { withCredentials: true },
    );
  }

  /** Cookie-authenticated — idempotent, always resolves (204 even if already logged out). */
  logout(): Observable<void> {
    return this.http.post<void>(`${API_BASE_URL}/auth/logout`, {}, { withCredentials: true });
  }
}
