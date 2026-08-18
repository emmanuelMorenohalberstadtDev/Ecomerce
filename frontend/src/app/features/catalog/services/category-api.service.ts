import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api.config';
import type { Page } from '../../../core/api/pagination.model';
import type { Category } from '../models/category.model';

@Injectable({ providedIn: 'root' })
export class CategoryApiService {
  private readonly http = inject(HttpClient);

  /**
   * `size=100` — the design spec (§5) itself flags category count as unspecified/likely small
   * and calls the chip-row widget a revisit item past ~10-12 categories; 100 is a defensive
   * ceiling so the chip strip degrades (horizontal scroll) rather than silently truncating a
   * larger real catalog while that revisit hasn't happened.
   */
  list(): Observable<Page<Category>> {
    return this.http.get<Page<Category>>(`${API_BASE_URL}/categories`, {
      params: { size: '100' },
    });
  }

  getById(id: string): Observable<Category> {
    return this.http.get<Category>(`${API_BASE_URL}/categories/${id}`);
  }
}
