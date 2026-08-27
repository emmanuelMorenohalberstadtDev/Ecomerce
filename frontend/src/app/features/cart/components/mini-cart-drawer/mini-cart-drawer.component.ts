import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  inject,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartDrawerService } from '../../../../core/cart/cart-drawer.service';
import { CartStore } from '../../../../core/cart/cart-store';
import { PriceComponent } from '../../../../shared/ui/price/price.component';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Mini-cart — a side panel `CartDrawerService.open()` reveals whenever `AddToCartButtonComponent`
 * successfully adds an item, from anywhere in the app. Mounted once in `AppComponent` (a global
 * singleton, like the header), reading `CartStore` directly (ADR-0007) — never a second copy of
 * cart state. The header's `CartBadge`/`Cart` link still navigates to the full `/cart` page;
 * this is a fast, non-navigating confirmation, not a replacement for it — "View cart" below is
 * the deliberate bridge between the two.
 *
 * A real modal dialog: traps Tab focus while open, closes on Escape or a backdrop click, restores
 * focus to whatever was focused before `open()` (`CartDrawerService`'s job), and locks page
 * scroll. Kept in the DOM at all times (visibility via `translate-x`/`opacity`, not `@if`) so the
 * slide-in/out transition actually plays.
 */
@Component({
  selector: 'app-mini-cart-drawer',
  standalone: true,
  imports: [RouterLink, PriceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      aria-hidden="true"
      data-testid="mini-cart-backdrop"
      class="fixed inset-0 z-40 bg-on-surface/40 transition-opacity duration-[var(--duration-base)] ease-[var(--ease-standard)]"
      [class.opacity-0]="!drawer.isOpen()"
      [class.pointer-events-none]="!drawer.isOpen()"
      (click)="drawer.close()"
    ></div>

    <aside
      #panel
      role="dialog"
      aria-modal="true"
      aria-label="Cart"
      data-testid="mini-cart-drawer"
      [attr.aria-hidden]="drawer.isOpen() ? null : 'true'"
      [inert]="drawer.isOpen() ? null : true"
      class="fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col bg-surface shadow-lg transition-transform duration-[var(--duration-base)] ease-[var(--ease-standard)]"
      [class.translate-x-full]="!drawer.isOpen()"
      (keydown.escape)="drawer.close()"
      (keydown)="onKeydown($event)"
    >
      <div class="flex items-center justify-between border-b border-outline p-[var(--spacing-stack-sm)]">
        <h2 #heading tabindex="-1" class="text-h3 text-on-surface outline-none">Added to cart</h2>
        <button
          #closeButton
          type="button"
          aria-label="Close cart"
          data-testid="mini-cart-close"
          class="flex h-9 w-9 items-center justify-center rounded-full text-on-surface-muted transition-colors duration-[var(--duration-fast)] hover:bg-surface-elevated hover:text-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]"
          (click)="drawer.close()"
        >
          <span aria-hidden="true">&#10005;</span>
        </button>
      </div>

      <div class="flex-1 overflow-y-auto p-[var(--spacing-stack-sm)]">
        @if (cartStore.isEmpty()) {
          <p class="py-[var(--spacing-stack-md)] text-center text-body text-on-surface-muted">Your cart is empty.</p>
        } @else {
          <ul class="flex flex-col gap-[var(--spacing-stack-sm)]">
            @for (line of cartStore.items(); track line.productId) {
              <li class="flex items-start justify-between gap-[var(--spacing-inline-sm)] border-b border-outline pb-[var(--spacing-stack-sm)] last:border-b-0 last:pb-0">
                <div class="min-w-0">
                  <p class="truncate text-body font-medium text-on-surface">{{ line.productName }}</p>
                  <p class="text-body-sm text-on-surface-muted">Qty {{ line.quantity }}</p>
                </div>
                <app-price [amount]="line.lineTotal.amount" [currency]="line.lineTotal.currency" />
              </li>
            }
          </ul>
        }
      </div>

      <div class="border-t border-outline p-[var(--spacing-stack-sm)]">
        <div class="flex items-center justify-between">
          <span class="text-body font-medium text-on-surface">Subtotal</span>
          @if (cartStore.subtotal(); as subtotal) {
            <app-price [amount]="subtotal.amount" [currency]="subtotal.currency" />
          }
        </div>
        <a
          routerLink="/cart"
          data-testid="mini-cart-view-cart"
          class="mt-[var(--spacing-stack-sm)] flex min-h-[44px] items-center justify-center gap-2 border border-brand bg-brand px-4 text-body font-medium uppercase tracking-[0.08em] text-on-brand transition-colors duration-[var(--duration-base)] ease-[var(--ease-standard)] hover:bg-transparent hover:text-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]"
          (click)="drawer.close()"
        >
          View cart
        </a>
      </div>
    </aside>
  `,
})
export class MiniCartDrawerComponent {
  protected readonly drawer = inject(CartDrawerService);
  protected readonly cartStore = inject(CartStore);

  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  constructor() {
    // A DOM-writing side effect (focus + scroll lock) belongs in the render pipeline, not the
    // generic signal-effect scheduler — afterRenderEffect ties it to Angular's actual render/CD
    // cycle, which both a running app and a plain `fixture.detectChanges()` in tests flush
    // deterministically (a bare `effect()` here was empirically not reliably observable from
    // component-fixture tests without attaching the fixture to `ApplicationRef`).
    afterRenderEffect({
      write: () => {
        if (this.drawer.isOpen()) {
          this.heading().nativeElement.focus();
          document.body.style.overflow = 'hidden';
        } else {
          document.body.style.overflow = '';
        }
      },
    });
  }

  /** Manual focus trap: a dialog with `aria-modal` must keep Tab/Shift+Tab cycling inside it
   * while open (WCAG 2.2 focus-not-obscured/no-keyboard-trap-escape-elsewhere companion rule) —
   * there is no native HTML primitive for this short of `<dialog>` (out of scope to introduce
   * here), so it's implemented directly against the panel's own current focusable children. */
  protected onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Tab') {
      return;
    }
    const focusable = Array.from(
      this.panel().nativeElement.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
    );
    if (focusable.length === 0) {
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;

    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }
}
