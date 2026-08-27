import { Injectable, computed, signal } from '@angular/core';

const STORAGE_KEY = 'halberstadt.wishlist.v1';

function readStoredIds(): ReadonlySet<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : []);
  } catch {
    // Corrupt/unavailable storage (private browsing, quota, hand-edited value) — start empty
    // rather than throwing; the wishlist is a convenience, not a critical path.
    return new Set();
  }
}

/**
 * Client-side-only wishlist (localStorage), never a server call. There is no wishlist endpoint
 * anywhere in this codebase's backend today — inventing one was out of scope for a visual/brand
 * pass, and a fake button that silently does nothing would be worse than an honest local-only
 * one. Persists across reloads on this device/browser only; does not sync across devices or
 * survive clearing site data, and is never merged into any account on login (there is nothing to
 * merge it into).
 */
@Injectable({ providedIn: 'root' })
export class WishlistStore {
  private readonly ids = signal<ReadonlySet<string>>(readStoredIds());

  readonly count = computed(() => this.ids().size);
  /** Snapshot list of saved product ids, for the wishlist page to re-fetch. A new array each
   * time (never the live Set) so callers can safely use it as a `rxResource`/`computed` params
   * value without aliasing internal state. */
  readonly savedIds = computed(() => [...this.ids()]);

  isSaved(productId: string): boolean {
    return this.ids().has(productId);
  }

  toggle(productId: string): void {
    const next = new Set(this.ids());
    if (next.has(productId)) {
      next.delete(productId);
    } else {
      next.add(productId);
    }
    this.ids.set(next);
    this.persist(next);
  }

  private persist(ids: ReadonlySet<string>): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
    } catch {
      // Storage unavailable/full — the in-memory signal still reflects the toggle for this
      // session, which is the best we can do without a backend.
    }
  }
}
