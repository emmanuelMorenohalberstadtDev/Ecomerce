import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartStore } from '../../../core/cart/cart-store';

/**
 * §8 CartBadge — reads `CartStore.itemCount()` directly (ADR-0007); never fetches on its own, never
 * holds a second copy of the count. Zero/no-cart (AC-2) and count-unknown-because-the-initial-fetch-
 * failed (AC-5) are, by design, the identical visual: `itemCount()` is `0` in both cases since a
 * failed `load()` never writes a nonzero count in the first place (ADR-0007 decision 5).
 *
 * `aria-label` deliberately overrides the visible pill digit — a narrow, explicitly-flagged
 * exception to the system's general "never override visible text" rule (component-specs-cart.md
 * §8/§12.6): the visible content here is a bare digit that under-communicates on its own.
 */
@Component({
  selector: 'app-cart-badge',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a
      routerLink="/cart"
      [attr.aria-label]="accessibleLabel()"
      data-testid="header-cart-link"
      class="inline-flex items-center gap-[--spacing-inline-xs] text-body text-on-surface outline-none transition-colors duration-[--duration-fast] hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[--color-focus-ring]"
    >
      <span aria-hidden="true">Cart</span>
      @if (itemCount() > 0) {
        <span
          aria-hidden="true"
          data-testid="header-cart-count"
          class="inline-flex min-h-[20px] min-w-[20px] items-center justify-center rounded-full bg-brand px-[--spacing-inline-xs] text-body-sm font-medium text-on-brand"
        >
          {{ itemCount() }}
        </span>
      }
    </a>
  `,
})
export class CartBadgeComponent {
  private readonly cartStore = inject(CartStore);

  protected readonly itemCount = this.cartStore.itemCount;

  protected readonly accessibleLabel = computed(() =>
    this.itemCount() > 0 ? `Cart, ${this.itemCount()} items` : 'Cart, empty',
  );
}
