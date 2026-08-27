import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartStore } from '../../../../core/cart/cart-store';
import type { CartLineViewModel } from '../../../../core/cart/models/cart.model';
import { LiveAnnouncerService } from '../../../../shared/a11y/live-announcer.service';
import { PriceComponent } from '../../../../shared/ui/price/price.component';
import { QuantityStepperComponent } from '../../../../shared/ui/quantity-stepper/quantity-stepper.component';

/**
 * §5.4/§5.5 CartLineItem — one `<tr>` (attribute selector so `CartViewComponent` keeps real
 * `<table>` semantics; `@for` renders `<tr app-cart-line-item>` directly). Single consumer
 * (`CartViewComponent`) — lives in `features/cart`, not `shared/ui` (frontend-architecture.md §1's
 * "promoted after a second consumer" rule).
 *
 * Calls `CartStore.updateLineQuantity`/`removeLine` directly and switches on the closed
 * `CartMutationOutcome` union (ADR-0007 decision 4) — no reload/conflict logic invented here.
 * `notice` bubbles the ST-204 AC-5/AC-6 banner copy up to `CartViewComponent` (shown once, above
 * the whole line list, per component-specs-cart.md §6 — not per-row). `removed` bubbles the
 * productId of a resolved removal up for focus management (component-specs-cart.md §7).
 */
@Component({
  selector: 'tr[app-cart-line-item]',
  standalone: true,
  imports: [RouterLink, PriceComponent, QuantityStepperComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.bg-surface-sunken]': 'line().unavailable',
    '[class.border-l-2]': 'line().unavailable',
    '[class.border-unavailable]': 'line().unavailable',
    '[class.opacity-60]': 'quantityBusy() || removeBusy()',
    class:
      'max-md:mb-[var(--spacing-stack-sm)] max-md:block max-md:rounded-md max-md:border max-md:border-outline max-md:p-[var(--spacing-stack-sm)] md:table-row md:border-b md:border-outline transition-opacity duration-[var(--duration-fast)]',
  },
  template: `
    <td
      data-label="Product"
      class="max-md:flex max-md:flex-col max-md:gap-[var(--spacing-inline-xs)] max-md:border-b max-md:border-outline max-md:py-[var(--spacing-inline-xs)] max-md:last:border-b-0 md:table-cell md:p-[var(--spacing-stack-sm)] md:align-top"
    >
      @if (line().unavailable) {
        <span
          class="inline-flex items-center gap-[var(--spacing-inline-xs)] text-body-sm text-on-surface"
          data-testid="cart-line-unavailable-badge"
        >
          <span aria-hidden="true" class="text-unavailable">&#9888;</span>
          No longer available.
        </span>
        <span class="block text-body-lg text-on-surface-muted">{{ line().productName }}</span>
      } @else {
        <a
          [routerLink]="['/catalog', line().productId]"
          class="text-body-lg text-on-surface hover:text-brand"
        >
          {{ line().productName }}
        </a>
      }
    </td>

    <td
      data-label="Unit price"
      class="max-md:flex max-md:items-center max-md:justify-between max-md:border-b max-md:border-outline max-md:py-[var(--spacing-inline-xs)] max-md:last:border-b-0 md:table-cell md:p-[var(--spacing-stack-sm)] md:align-top"
      [class.text-on-surface-muted]="line().unavailable"
    >
      <span class="max-md:text-body-sm max-md:text-on-surface-muted md:hidden">Unit price</span>
      <app-price [amount]="line().unitPrice.amount" [currency]="line().unitPrice.currency" />
    </td>

    <td
      data-label="Quantity"
      class="max-md:flex max-md:flex-col max-md:gap-[var(--spacing-inline-xs)] max-md:border-b max-md:border-outline max-md:py-[var(--spacing-inline-xs)] max-md:last:border-b-0 md:table-cell md:p-[var(--spacing-stack-sm)] md:align-top"
    >
      <app-quantity-stepper
        [productName]="line().productName"
        [value]="line().quantity"
        [disabled]="line().unavailable || quantityBusy()"
        [testId]="'cart-line-quantity-' + line().productId"
        (committed)="onQuantityCommitted($event)"
      />
      @if (quantityErrorMessage(); as message) {
        <p role="alert" class="mt-[var(--spacing-inline-xs)] flex items-center gap-[var(--spacing-inline-xs)] text-body-sm text-danger">
          <span aria-hidden="true">&#9888;</span>
          {{ message }}
          <button type="button" class="underline" (click)="retryQuantity()">Retry</button>
        </p>
      }
    </td>

    <td
      data-label="Line total"
      class="max-md:flex max-md:items-center max-md:justify-between max-md:border-b max-md:border-outline max-md:py-[var(--spacing-inline-xs)] max-md:last:border-b-0 md:table-cell md:p-[var(--spacing-stack-sm)] md:align-top"
      [class.text-on-surface-muted]="line().unavailable"
    >
      <span class="max-md:text-body-sm max-md:text-on-surface-muted md:hidden">Line total</span>
      <app-price [amount]="line().lineTotal.amount" [currency]="line().lineTotal.currency" />
    </td>

    <td
      data-label="Remove"
      class="max-md:flex max-md:items-center max-md:justify-end max-md:py-[var(--spacing-inline-xs)] md:table-cell md:p-[var(--spacing-stack-sm)] md:align-top"
    >
      <button
        type="button"
        [attr.aria-label]="'Remove ' + line().productName"
        [attr.aria-busy]="removeBusy() ? 'true' : null"
        [disabled]="removeBusy()"
        [attr.data-testid]="'cart-remove-line-' + line().productId"
        class="inline-flex min-h-[44px] items-center gap-[var(--spacing-inline-xs)] rounded-md border border-outline px-[var(--spacing-inline-sm)] text-body text-on-surface transition-[background-color,border-color,color,transform] duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:border-danger hover:bg-surface-elevated hover:text-danger active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] disabled:pointer-events-none disabled:opacity-50 disabled:active:scale-100"
        (click)="onRemove()"
      >
        <span aria-hidden="true">&#10005;</span>
        Remove
      </button>
      @if (removeErrorMessage(); as message) {
        <p role="alert" class="mt-[var(--spacing-inline-xs)] text-body-sm text-danger">{{ message }}</p>
      }
    </td>
  `,
})
export class CartLineItemComponent {
  private readonly cartStore = inject(CartStore);
  private readonly liveAnnouncer = inject(LiveAnnouncerService);

  readonly line = input.required<CartLineViewModel>();

  /** ST-204 AC-5/AC-6 banner copy, shown once above the whole line list — never per-row. */
  readonly notice = output<string>();
  /** Emits on a resolved (success-or-already-gone) removal, for the cart view's focus management
   * (component-specs-cart.md §7) — `indexBeforeRemoval` lets `CartViewComponent` move focus to
   * whichever row now occupies the removed row's position. */
  readonly removed = output<{ productId: string; indexBeforeRemoval: number }>();

  protected readonly quantityBusy = signal(false);
  protected readonly quantityErrorMessage = signal<string | null>(null);
  protected readonly removeBusy = signal(false);
  protected readonly removeErrorMessage = signal<string | null>(null);

  private lastAttemptedQuantity: number | null = null;

  protected onQuantityCommitted(nextQuantity: number): void {
    if (this.quantityBusy() || this.line().unavailable) {
      return;
    }
    this.lastAttemptedQuantity = nextQuantity;
    this.quantityBusy.set(true);
    this.quantityErrorMessage.set(null);
    const productId = this.line().productId;
    const productName = this.line().productName;

    this.cartStore.updateLineQuantity(productId, nextQuantity).subscribe((outcome) => {
      this.quantityBusy.set(false);
      switch (outcome.kind) {
        case 'ok': {
          const subtotal = this.cartStore.subtotal();
          const freshLine = this.cartStore.items().find((line) => line.productId === productId);
          const lineTotalText = freshLine ? `${freshLine.lineTotal.currency} ${freshLine.lineTotal.amount}` : '';
          const subtotalText = subtotal ? `${subtotal.currency} ${subtotal.amount}` : '';
          this.liveAnnouncer.announce(
            `Quantity for ${productName} updated to ${nextQuantity}. Line total ${lineTotalText}, cart subtotal ${subtotalText}.`,
          );
          break;
        }
        case 'lineGone':
          this.notice.emit('That item is no longer in your cart.');
          break;
        case 'conflict':
          this.notice.emit("Your cart changed — here's the latest.");
          break;
        default:
          this.quantityErrorMessage.set("Couldn't update quantity — try again.");
          break;
      }
    });
  }

  protected retryQuantity(): void {
    if (this.lastAttemptedQuantity !== null) {
      this.onQuantityCommitted(this.lastAttemptedQuantity);
    }
  }

  protected onRemove(): void {
    if (this.removeBusy()) {
      return;
    }
    this.removeBusy.set(true);
    this.removeErrorMessage.set(null);
    const productId = this.line().productId;
    const productName = this.line().productName;
    const indexBeforeRemoval = this.cartStore.items().findIndex((line) => line.productId === productId);

    this.cartStore.removeLine(productId).subscribe((outcome) => {
      this.removeBusy.set(false);
      switch (outcome.kind) {
        case 'ok':
          this.liveAnnouncer.announce(this.buildRemovedAnnouncement(productName));
          this.removed.emit({ productId, indexBeforeRemoval });
          break;
        case 'conflict':
          this.notice.emit("Your cart changed — here's the latest.");
          break;
        default:
          this.removeErrorMessage.set("Couldn't remove this item — try again.");
          break;
      }
    });
  }

  private buildRemovedAnnouncement(productName: string): string {
    if (this.cartStore.isEmpty()) {
      return `${productName} removed from cart. Your cart is now empty.`;
    }
    const subtotal = this.cartStore.subtotal();
    const subtotalText = subtotal ? `${subtotal.currency} ${subtotal.amount}` : '';
    return `${productName} removed from cart. ${this.cartStore.itemCount()} items remaining, subtotal ${subtotalText}.`;
  }
}
