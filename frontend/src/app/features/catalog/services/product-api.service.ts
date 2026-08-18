import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api.config';
import type { Page } from '../../../core/api/pagination.model';
import type { Product } from '../models/product.model';

/** Page size fixed by the design's pagination decision (component-specs-storefront-entry.md,
 * "Pagination vs. infinite scroll — the call": 24 items, 12/8/6 full rows at 2/3/4 columns). */
export const PRODUCT_PAGE_SIZE = 24;

export interface ProductListParams {
  readonly page: number;
  readonly name?: string;
  readonly categoryId?: string;
}

@Injectable({ providedIn: 'root' })
export class ProductApiService {
  private readonly http = inject(HttpClient);

  /**
   * `name` is a case-insensitive **name-prefix** filter per catalog-openapi.yaml — it does not
   * search `description` and is not substring matching. ST-103 AC-1/AC-6 are honored only to the
   * extent the real contract supports (a documented, tracked gap — see the frontend-lead task
   * brief; not something to compensate for with client-side re-filtering, which would only ever
   * cover the current page and would violate server-truth).
   */
  list(params: ProductListParams): Observable<Page<Product>> {
    let httpParams = new HttpParams()
      .set('page', params.page)
      .set('size', PRODUCT_PAGE_SIZE)
      .set('sort', 'name')
      .set('direction', 'asc');
    if (params.name) {
      httpParams = httpParams.set('name', params.name);
    }
    if (params.categoryId) {
      httpParams = httpParams.set('categoryId', params.categoryId);
    }
    return this.http.get<Page<Product>>(`${API_BASE_URL}/products`, { params: httpParams });
  }

  getById(id: string): Observable<Product> {
    return this.http.get<Product>(`${API_BASE_URL}/products/${id}`);
  }
}
