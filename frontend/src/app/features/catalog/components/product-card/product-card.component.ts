import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WishlistStore } from '../../../../shared/wishlist/wishlist.store';
import { AddToCartButtonComponent } from '../../../../shared/ui/add-to-cart-button/add-to-cart-button.component';
import { PriceComponent } from '../../../../shared/ui/price/price.component';
import type { Product } from '../../models/product.model';

/**
 * §1 ProductCard — HALBERSTADT brand pass: an editorial card, not a bordered "app" card
 * (brief: "evitar cards genéricas", "mucho espacio negativo") — no container box, no shadow; the
 * image and the surrounding page whitespace do the work. One `<a>` wraps image+name+price (no
 * nested interactive elements) — name is the link's accessible name via visible text (2-line
 * clamp, full name in `title`). Out-of-stock: image at 60% opacity + "Out of stock" label below
 * price, `aria-describedby` linking the two.
 *
 * `component-specs-cart.md` §3 (ST-201): `AddToCartButton` mounts as a **sibling** of the `<a>`,
 * never nested inside it. Stock-out status never disables the button (epic-cart.md's explicit
 * "no stock-aware blocking of add-to-cart" scope exclusion) — the out-of-stock label stays purely
 * informational. The wishlist heart is a second, secondary sibling — `WishlistStore` is
 * localStorage-only (no wishlist backend exists; see that store's doc comment).
 *
 * Discount/original-price display is deliberately absent: catalog-openapi.yaml's `Product` has no
 * promotions fields today (design-tokens.md's `color-price-original`/`color-price-discounted` are
 * still reserved, unassigned) — showing a fabricated strikethrough price would be lying about the
 * product, not a visual-only change.
 */
@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [RouterLink, NgOptimizedImage, PriceComponent, AddToCartButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="group">
      <div class="relative">
        <a
          [routerLink]="['/catalog', product().id]"
          [attr.title]="product().name"
          [attr.aria-describedby]="isOutOfStock() ? outOfStockId() : null"
          data-testid="product-card"
          class="block outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]"
        >
          <div class="relative aspect-[4/5] w-full overflow-hidden bg-surface-sunken">
            @if (image(); as img) {
              <img
                [ngSrc]="img.imageUrl"
                width="400"
                height="500"
                [priority]="priority()"
                [alt]="product().name"
                class="h-full w-full object-cover transition-transform duration-[var(--duration-slow)] ease-[var(--ease-standard)] group-hover:scale-[1.04]"
                [class.opacity-60]="isOutOfStock()"
              />
            } @else {
              <div class="flex h-full w-full items-center justify-center" aria-hidden="true">
                <span class="text-3xl text-on-surface-muted">&#128230;</span>
              </div>
            }
            @if (secondImage(); as second) {
              <img
                [ngSrc]="second.imageUrl"
                width="400"
                height="500"
                [alt]="''"
                aria-hidden="true"
                class="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-[var(--duration-slow)] ease-[var(--ease-standard)] group-hover:opacity-100"
              />
            }
          </div>
        </a>

        <button
          type="button"
          [attr.aria-pressed]="isSaved()"
          [attr.aria-label]="(isSaved() ? 'Remove ' : 'Save ') + product().name + ' to wishlist'"
          [attr.data-testid]="'product-card-wishlist-' + product().id"
          class="absolute right-2 top-2 flex h-9 w-9 items-center justify-center bg-surface/90 text-on-surface opacity-0 transition-opacity duration-[var(--duration-fast)] ease-[var(--ease-standard)] group-hover:opacity-100 hover:text-accent-gold focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] pointer-coarse:opacity-100"
          (click)="wishlist.toggle(product().id)"
        >
          @if (isSaved()) {
            <span aria-hidden="true" class="text-accent-gold">&#9829;</span>
          } @else {
            <span aria-hidden="true">&#9825;</span>
          }
        </button>
      </div>

      <div class="mt-[var(--spacing-stack-xs)]">
        @if (categoryName(); as category) {
          <p class="text-body-sm uppercase tracking-[0.1em] text-on-surface-muted">{{ category }}</p>
        }
        <a
          [routerLink]="['/catalog', product().id]"
          [attr.title]="product().name"
          tabindex="-1"
          class="mt-[var(--spacing-inline-xs)] block line-clamp-2 text-body-lg uppercase tracking-wide text-on-surface"
        >
          {{ product().name }}
        </a>
        <div class="mt-[var(--spacing-inline-xs)]">
          <app-price [amount]="product().basePrice.amount" [currency]="product().basePrice.currency" />
        </div>

        @if (isOutOfStock()) {
          <p [id]="outOfStockId()" class="mt-[var(--spacing-inline-xs)] text-body-sm font-medium text-stock-out">
            Out of stock
          </p>
        }
      </div>

      <div class="mt-[var(--spacing-stack-sm)]">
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
  protected readonly wishlist = inject(WishlistStore);

  readonly product = input.required<Product>();
  /** Exactly one `priority` LCP image per view — set `true` only for the first card in a grid. */
  readonly priority = input<boolean>(false);
  /** Resolved category name for display — `Product` only carries `categoryId`; the container
   * (which already loads the category list for filtering) resolves the name once and passes it
   * down, rather than every card re-fetching/re-searching categories independently. */
  readonly categoryName = input<string | undefined>(undefined);

  protected readonly image = computed(() => {
    const images = [...this.product().images].sort((a, b) => a.displayOrder - b.displayOrder);
    return images[0];
  });
  protected readonly secondImage = computed(() => {
    const images = [...this.product().images].sort((a, b) => a.displayOrder - b.displayOrder);
    return images[1];
  });

  protected readonly isOutOfStock = computed(() => this.product().available === false);
  protected readonly outOfStockId = computed(() => `out-of-stock-${this.product().id}`);
  protected readonly isSaved = computed(() => this.wishlist.isSaved(this.product().id));
}
