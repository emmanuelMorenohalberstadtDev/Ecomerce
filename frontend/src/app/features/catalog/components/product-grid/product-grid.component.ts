import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ProductCardComponent } from '../product-card/product-card.component';
import type { Product } from '../../models/product.model';

/**
 * §2 ProductGrid — pure layout + list of `ProductCardComponent`. Loading/empty/error branching
 * lives in the container (`ProductListComponent`); this component only renders the success case.
 * `grid-template-columns: repeat(auto-fill, minmax(160px, 1fr))` — 2/3/4 columns at 375/768/1024.
 */
@Component({
  selector: 'app-product-grid',
  standalone: true,
  imports: [ProductCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="grid gap-x-[--spacing-inline-md] gap-y-[--spacing-stack-md]"
      style="grid-template-columns: repeat(auto-fill, minmax(160px, 1fr))"
      data-testid="product-grid"
    >
      @for (product of products(); track product.id; let i = $index) {
        <app-product-card [product]="product" [priority]="firstItemPriority() && i === 0" />
      }
    </div>
  `,
})
export class ProductGridComponent {
  readonly products = input.required<readonly Product[]>();
  /** `false` when a featured carousel already renders above the grid — NgOptimizedImage wants
   * exactly one `priority` image per view, and that carousel already marks its own first card. */
  readonly firstItemPriority = input<boolean>(true);
}
