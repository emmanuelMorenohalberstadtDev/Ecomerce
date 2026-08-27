import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { API_BASE_URL } from '../api/api.config';
import type { AddItemRequest, CartResponse } from './models/cart.model';

/**
 * One typed service for the cart-openapi.yaml resource (frontend-architecture.md §4). Thin HTTP
 * wrapper only — no state, no error mapping, no merge/409/404 handling (that all lives in
 * `CartStore`, per ADR-0007 decision 4). Every call carries `withCredentials: true`: cart identity
 * for a guest is the `guestCartToken` cookie, and every response can carry a `Set-Cookie` that
 * mints or clears it (cart-openapi.yaml's guest-identity + opportunistic-merge sections) — unlike
 * catalog's public reads, these requests must both send and accept cookies cross this app's
 * same-origin boundary.
 *
 * `getOrCreateMyCart()` (`POST /carts/me`) is implemented for contract completeness but is
 * deliberately never called by `CartStore` — see ADR-0007 decision 2's reasoning for why `load()`
 * uses `GET /carts/me` instead (POST would auto-create a cart row for every anonymous page view).
 */
@Injectable({ providedIn: 'root' })
export class CartApiService {
  private readonly http = inject(HttpClient);

  getMyCart(): Observable<CartResponse> {
    return this.http.get<CartResponse>(`${API_BASE_URL}/carts/me`, { withCredentials: true });
  }

  /** `POST /carts/me` — resolves-or-creates. Not used by `CartStore.load()`; see class-level note. */
  getOrCreateMyCart(): Observable<CartResponse> {
    return this.http.post<CartResponse>(`${API_BASE_URL}/carts/me`, {}, { withCredentials: true });
  }

  addItem(request: AddItemRequest): Observable<CartResponse> {
    return this.http.post<CartResponse>(`${API_BASE_URL}/carts/me/items`, request, {
      withCredentials: true,
    });
  }

  updateLineQuantity(productId: string, quantity: number): Observable<CartResponse> {
    return this.http.put<CartResponse>(
      `${API_BASE_URL}/carts/me/items/${productId}`,
      { quantity },
      { withCredentials: true },
    );
  }

  removeLine(productId: string): Observable<CartResponse> {
    return this.http.delete<CartResponse>(`${API_BASE_URL}/carts/me/items/${productId}`, {
      withCredentials: true,
    });
  }
}
