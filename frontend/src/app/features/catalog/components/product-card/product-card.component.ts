import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AddToCartButtonComponent } from '../../../../shared/ui/add-to-cart-button/add-to-cart-button.component';
import { PriceComponent } from '../../../../shared/ui/price/price.component';
import type { Product } from '../../models/product.model';

/**
 * §1 ProductCard — one `<a>` wrapping image+name+price (no nested interactive elements). Name is
 * the link's accessible name via visible text (2-line clamp, full name in `title`). Out-of-stock:
 * image at 60% opacity + "Out of stock" label below price, `aria-describedby` linking the two.
 *
 * `component-specs-cart.md` §3 (ST-201): `AddToCartButton` mounts as a **sibling** of the `<a>`,
 * never nested inside it — full-width within the card's content padding. Stock-out status never
 * disables the button (epic-cart.md's explicit "no stock-aware blocking of add-to-cart" scope
 * exclusion) — the out-of-stock label stays purely informational.
 */
@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [RouterLink, NgOptimizedImage, PriceComponent, AddToCartButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="[perspective:1200px] rounded-lg border border-outline bg-surface-elevated/90 p-[--spacing-stack-sm] shadow-sm backdrop-blur-sm transition-[transform,box-shadow,border-color] duration-[--duration-base] ease-[--ease-standard] hover:z-10 hover:border-outline-strong hover:shadow-glow hover:[transform:rotateX(2deg)_rotateY(-2deg)_translateY(-6px)] active:[transform:rotateX(0deg)_rotateY(0deg)_translateY(-2px)]"
    >
      <a
        [routerLink]="['/catalog', product().id]"
        [attr.title]="product().name"
        [attr.aria-describedby]="isOutOfStock() ? outOfStockId() : null"
        data-testid="product-card"
        class="group block outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[--color-focus-ring]"
      >
        <div class="aspect-square w-full overflow-hidden rounded-md bg-surface-sunken ring-1 ring-inset ring-on-surface/5">
          @if (image(); as img) {
            <img
              [ngSrc]="img.imageUrl"
              width="400"
              height="400"
              [priority]="priority()"
              [alt]="product().name"
              class="h-full w-full object-cover transition-transform duration-[--duration-slow] ease-[--ease-standard] group-hover:scale-110"
              [class.opacity-60]="isOutOfStock()"
            />
          } @else {
            <div class="flex h-full w-full items-center justify-center" aria-hidden="true">
              <span class="text-3xl text-on-surface-muted">&#128230;</span>
            </div>
          }
        </div>

        <p class="mt-[--spacing-stack-xs] line-clamp-2 text-h3 text-on-surface group-hover:text-brand">
          {{ product().name }}
        </p>
        <div class="mt-[--spacing-inline-xs]">
          <app-price [amount]="product().basePrice.amount" [currency]="product().basePrice.currency" />
        </div>

        @if (isOutOfStock()) {
          <p [id]="outOfStockId()" class="mt-[--spacing-inline-xs] text-body-sm font-medium text-stock-out">
            Out of stock
          </p>
        }
      </a>

      <div class="mt-[--spacing-stack-sm]">
        <app-add-to-cart-button
          [productId]="product().id"
          [productName]="product().name"
          [testId]="'product-card-add-to-cart-' + product().id"
        />
      </div>
    </div>
  `,
})
export class ProductCardComponent {
  readonly product = input.required<Product>();
  /** Exactly one `priority` LCP image per view — set `true` only for the first card in a grid. */
  readonly priority = input<boolean>(false);

  protected readonly image = computed(() => {
    const images = [...this.product().images].sort((a, b) => a.displayOrder - b.displayOrder);
    return images[0];
  });

  protected readonly isOutOfStock = computed(() => this.product().available === false);
  protected readonly outOfStockId = computed(() => `out-of-stock-${this.product().id}`);
}
