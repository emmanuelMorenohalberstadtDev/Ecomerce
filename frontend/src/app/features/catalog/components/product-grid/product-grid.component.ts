import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ProductCardComponent } from '../product-card/product-card.component';
import type { Category } from '../../models/category.model';
import type { Product } from '../../models/product.model';

/**
 * §2 ProductGrid — pure layout + list of `ProductCardComponent`. Loading/empty/error branching
 * lives in the container (`ProductListComponent`); this component only renders the success case.
 * `grid-template-columns: repeat(auto-fill, minmax(220px, 1fr))` and a wider gap than a typical
 * app grid — HALBERSTADT's brief calls for generous negative space between editorial cards, not a
 * dense app-style grid.
 */
@Component({
  selector: 'app-product-grid',
  standalone: true,
  imports: [ProductCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="grid gap-x-[var(--spacing-inline-lg)] gap-y-[var(--spacing-stack-lg)]"
      style="grid-template-columns: repeat(auto-fill, minmax(220px, 1fr))"
      data-testid="product-grid"
    >
      @for (product of products(); track product.id; let i = $index) {
        <app-product-card
          [product]="product"
          [priority]="firstItemPriority() && i === 0"
          [categoryName]="categoryNameById().get(product.categoryId)"
        />
      }
    </div>
  `,
})
export class ProductGridComponent {
  readonly products = input.required<readonly Product[]>();
  /** `false` when a featured carousel already renders above the grid — NgOptimizedImage wants
   * exactly one `priority` image per view, and that carousel already marks its own first card. */
  readonly firstItemPriority = input<boolean>(true);
  /** So each card can show its category name — `Product` only carries `categoryId`. Optional:
   * omitting it (e.g. the featured carousel, which has no category filter context) just means no
   * category line renders, not an error. */
  readonly categories = input<readonly Category[]>([]);

  protected readonly categoryNameById = computed(
    () => new Map(this.categories().map((c) => [c.id, c.name])),
  );
}
