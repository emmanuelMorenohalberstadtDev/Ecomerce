import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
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
      class="inline-flex items-center gap-[var(--spacing-inline-xs)] text-body-sm uppercase tracking-[0.1em] text-current outline-none transition-colors duration-[var(--duration-fast)] hover:text-accent-gold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]"
    >
      <span aria-hidden="true">Cart</span>
      @if (itemCount() > 0) {
        <span
          aria-hidden="true"
          data-testid="header-cart-count"
          [class.animate-badge-pop]="justIncremented()"
          class="inline-flex min-h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent-gold px-[var(--spacing-inline-xs)] text-body-sm font-medium text-on-accent-gold normal-case tracking-normal"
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

  /** Draws the eye to a real state change — never fires on first load or a decrease (removal
   * already gets its own live-region announcement, not a visual pulse). `animate-badge-pop`'s
   * `prefers-reduced-motion` fallback (styles.css) makes this a no-op animation-wise either way. */
  protected readonly justIncremented = signal(false);
  private previousItemCount = this.itemCount();
  private popTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => {
      const count = this.itemCount();
      if (count > this.previousItemCount) {
        clearTimeout(this.popTimer);
        this.justIncremented.set(false);
        queueMicrotask(() => {
          this.justIncremented.set(true);
          this.popTimer = setTimeout(() => this.justIncremented.set(false), 200);
        });
      }
      this.previousItemCount = count;
    });
  }
}
