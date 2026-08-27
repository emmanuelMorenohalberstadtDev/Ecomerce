import { NgOptimizedImage } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { asApiError } from '../../../../core/api/api-error.model';
import { AddToCartButtonComponent } from '../../../../shared/ui/add-to-cart-button/add-to-cart-button.component';
import { ErrorRetryPanelComponent } from '../../../../shared/ui/error-retry-panel/error-retry-panel.component';
import { PriceComponent } from '../../../../shared/ui/price/price.component';
import { QuantityStepperComponent } from '../../../../shared/ui/quantity-stepper/quantity-stepper.component';
import { SkeletonComponent } from '../../../../shared/ui/skeleton/skeleton.component';
import { CategoryApiService } from '../../services/category-api.service';
import { ProductApiService } from '../../services/product-api.service';

/**
 * ST-102 container. `GET /products/{id}` returns 404 for both an unknown id AND a RETIRED
 * product (catalog-openapi.yaml — "a RETIRED product is 404 for every caller here, admins
 * included"), so AC-2 (retired) and AC-3 (unknown id) collapse into one not-found branch by
 * construction: the 404 response carries no product fields, so there is nothing to leak (AC-2's
 * "no product data exposed" is satisfied by the contract itself, not by frontend filtering).
 *
 * AC-4 (out-of-stock) is descoped this epic (product-owner ruling, epic risk table) — the
 * treatment is still wired to `product.available`, a field the API never populates today.
 */
@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [
    NgOptimizedImage,
    RouterLink,
    PriceComponent,
    SkeletonComponent,
    ErrorRetryPanelComponent,
    QuantityStepperComponent,
    AddToCartButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-5xl px-[var(--spacing-inline-md)] py-[var(--spacing-stack-md)]">
      <h1
        #heading
        tabindex="-1"
        class="text-display text-on-surface outline-none"
        [class.sr-only]="productResource.isLoading()"
      >
        {{ headingText() }}
      </h1>

      @if (productResource.isLoading()) {
        <div role="status" aria-busy="true" class="mt-[var(--spacing-stack-md)] grid gap-[var(--spacing-stack-md)] md:grid-cols-2">
          <span class="sr-only">Loading product…</span>
          <app-skeleton variant="card" />
          <div class="flex flex-col gap-[var(--spacing-stack-xs)]">
            <app-skeleton variant="heading-line" />
            <app-skeleton variant="price-line" />
            <app-skeleton variant="text-line" />
            <app-skeleton variant="text-line" />
            <app-skeleton variant="text-line" width="60%" />
          </div>
        </div>
      } @else if (isNotFound()) {
        <div class="mt-[var(--spacing-stack-md)]">
          <p class="text-body text-on-surface-muted">
            We couldn't find that product. It may no longer be available.
          </p>
          <a
            routerLink="/catalog"
            class="mt-[var(--spacing-stack-sm)] inline-block text-body text-brand"
            data-testid="product-not-found-back-link"
          >
            Back to products
          </a>
        </div>
      } @else if (isServiceError()) {
        <div class="mt-[var(--spacing-stack-md)]">
          <app-error-retry-panel
            density="full"
            [message]="errorMessage()"
            testId="product-detail-retry"
            (retry)="productResource.reload()"
          />
        </div>
      } @else if (productResource.hasValue() && productResource.value(); as product) {
        <div class="mt-[var(--spacing-stack-md)] grid gap-[var(--spacing-stack-md)] md:grid-cols-2">
          <div class="aspect-square w-full overflow-hidden rounded-md bg-surface-sunken shadow-sm md:sticky md:top-4 md:self-start">
            @if (image(); as img) {
              <img
                [ngSrc]="img.imageUrl"
                width="800"
                height="800"
                priority
                [alt]="product.name"
                class="h-full w-full object-cover"
                [class.opacity-60]="isOutOfStock()"
              />
            } @else {
              <div class="flex h-full w-full items-center justify-center" aria-hidden="true">
                <span class="text-5xl text-on-surface-muted">&#128230;</span>
              </div>
            }
          </div>

          <div>
            @if (categoryResource.hasValue() && categoryResource.value(); as category) {
              <a
                [routerLink]="['/catalog']"
                [queryParams]="{ category: category.id }"
                class="text-body-sm text-brand"
                data-testid="product-detail-category-link"
              >
                {{ category.name }}
              </a>
            }

            <div class="mt-[var(--spacing-inline-sm)] flex items-center gap-[var(--spacing-inline-sm)]">
              <app-price [amount]="product.basePrice.amount" [currency]="product.basePrice.currency" />
              @if (isOutOfStock()) {
                <span class="text-body-sm font-medium text-stock-out">Out of stock</span>
              }
            </div>

            <div class="mt-[var(--spacing-stack-sm)] flex flex-col gap-[var(--spacing-stack-sm)] md:flex-row md:items-start md:gap-[var(--spacing-inline-md)]">
              <app-quantity-stepper
                [productName]="product.name"
                [value]="selectedQuantity()"
                testId="product-detail-quantity"
                (committed)="selectedQuantity.set($event)"
              />
              <app-add-to-cart-button
                [productId]="product.id"
                [productName]="product.name"
                [quantity]="selectedQuantity()"
                testId="product-detail-add-to-cart"
              />
            </div>

            <h2 class="mt-[var(--spacing-stack-sm)] text-h3 text-on-surface">Description</h2>
            <p class="mt-[var(--spacing-inline-xs)] text-body-lg text-on-surface">
              {{ product.description || 'No description available.' }}
            </p>
          </div>
        </div>
      }
    </div>
  `,
})
export class ProductDetailComponent {
  private readonly productApi = inject(ProductApiService);
  private readonly categoryApi = inject(CategoryApiService);
  private readonly route = inject(ActivatedRoute);

  private readonly productId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id'))),
    { initialValue: this.route.snapshot.paramMap.get('id') },
  );

  protected readonly productResource = rxResource({
    params: this.productId,
    stream: ({ params }) => this.productApi.getById(params as string),
  });

  private readonly categoryId = computed(() =>
    this.productResource.hasValue() ? this.productResource.value().categoryId : undefined,
  );
  protected readonly categoryResource = rxResource({
    params: this.categoryId,
    stream: ({ params }) => this.categoryApi.getById(params as string),
  });

  protected readonly isNotFound = computed(
    () => asApiError(this.productResource.error()).status === 404,
  );
  protected readonly isServiceError = computed(() => {
    const error = this.productResource.error();
    return !!error && !this.isNotFound();
  });
  protected readonly errorMessage = computed(
    () => asApiError(this.productResource.error()).detail,
  );

  protected readonly image = computed(() => {
    if (!this.productResource.hasValue()) {
      return undefined;
    }
    const product = this.productResource.value();
    return [...product.images].sort((a, b) => a.displayOrder - b.displayOrder)[0];
  });
  protected readonly isOutOfStock = computed(
    () => this.productResource.hasValue() && this.productResource.value().available === false,
  );

  /** ST-202 AC-1/AC-2: default 1, resets when the product changes (`linkedSignal` per
   * frontend-architecture.md §2's "state that resets with its source" rule) — never persisted
   * across a navigation to a different product's detail page. Purely a pending, un-submitted
   * selection; nothing is sent to the server until "Add to cart" is pressed. */
  protected readonly selectedQuantity = linkedSignal<number>(() => {
    this.productId();
    return 1;
  });

  protected readonly headingText = computed(() => {
    if (this.isNotFound()) {
      return 'Product not found';
    }
    if (this.isServiceError()) {
      return 'Something went wrong';
    }
    if (!this.productResource.hasValue()) {
      return 'Loading product…';
    }
    return this.productResource.value().name;
  });

  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  constructor() {
    afterNextRender(() => this.heading()?.nativeElement.focus());
  }
}
