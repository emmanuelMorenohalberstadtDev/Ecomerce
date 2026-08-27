import { Injectable, signal } from '@angular/core';

/**
 * UI-only "is the mini-cart drawer open" state — deliberately separate from `CartStore` (ADR-0007
 * scopes that store to cart *data*; this is presentation state with no server counterpart, same
 * split as `SessionStore` vs `AuthRefreshCoordinator`). `AddToCartButtonComponent` opens it on a
 * successful add; `MiniCartDrawerComponent` (mounted once in `AppComponent`, alongside the header)
 * is the only reader.
 *
 * Captures the triggering element on `open()` and restores focus to it on `close()` — the usual
 * modal-dialog contract, generalized here since the drawer is a global singleton with no direct
 * reference to whichever "Add to cart" button opened it.
 */
@Injectable({ providedIn: 'root' })
export class CartDrawerService {
  private readonly _isOpen = signal(false);
  readonly isOpen = this._isOpen.asReadonly();

  private lastFocused: HTMLElement | null = null;

  open(): void {
    if (this._isOpen()) {
      return;
    }
    this.lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this._isOpen.set(true);
  }

  close(): void {
    if (!this._isOpen()) {
      return;
    }
    this._isOpen.set(false);
    this.lastFocused?.focus();
    this.lastFocused = null;
  }
}
