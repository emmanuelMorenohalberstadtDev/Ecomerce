import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ProductApiService } from '../../../catalog/services/product-api.service';
import { ProductCardComponent } from '../../../catalog/components/product-card/product-card.component';
import { EmptyStateComponent } from '../../../../shared/ui/empty-state/empty-state.component';
import { WishlistStore } from '../../../../shared/wishlist/wishlist.store';

/**
 * Wishlist — reads the local-only `WishlistStore` (see its doc comment: no wishlist backend
 * exists in this app) and re-fetches each saved product by id through the same
 * `ProductApiService` the catalog already uses. A product removed/retired since being saved
 * 404s individually — that one line is silently dropped rather than failing the whole page, since
 * a stale local id pointing at a gone product is an expected, harmless drift for a device-local
 * list, not an error worth surfacing.
 */
@Component({
  selector: 'app-wishlist-page',
  standalone: true,
  imports: [ProductCardComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-6xl px-[var(--spacing-inline-lg)] py-[var(--spacing-stack-lg)]">
      <h1 class="text-display text-on-surface">Wishlist</h1>
      <p class="mt-[var(--spacing-stack-xs)] text-body text-on-surface-muted">
        Guardada en este dispositivo — no se sincroniza entre dispositivos ni con tu cuenta.
      </p>

      @if (wishlist.savedIds().length === 0) {
        <div class="mt-[var(--spacing-stack-lg)]">
          <app-empty-state
            title="Tu wishlist está vacía"
            body="Guardá los productos que te interesan tocando el corazón en cualquier producto."
            actionLabel="Explorar colección"
            testId="wishlist-empty-browse"
            (action)="browseProducts()"
          />
        </div>
      } @else if (productsResource.isLoading()) {
        <p class="mt-[var(--spacing-stack-lg)] text-body text-on-surface-muted">Cargando…</p>
      } @else {
        <div
          class="mt-[var(--spacing-stack-lg)] grid gap-x-[var(--spacing-inline-lg)] gap-y-[var(--spacing-stack-lg)]"
          style="grid-template-columns: repeat(auto-fill, minmax(220px, 1fr))"
          data-testid="wishlist-grid"
        >
          @for (product of products(); track product.id) {
            <app-product-card [product]="product" />
          }
        </div>
      }
    </div>
  `,
})
export class WishlistPageComponent {
  private readonly productApi = inject(ProductApiService);
  private readonly router = inject(Router);
  protected readonly wishlist = inject(WishlistStore);

  protected readonly productsResource = rxResource({
    params: this.wishlist.savedIds,
    stream: ({ params }) =>
      params.length === 0
        ? of([])
        : forkJoin(
            params.map((id) => this.productApi.getById(id).pipe(catchError(() => of(null)))),
          ),
  });

  protected readonly products = computed(
    () => (this.productsResource.value() ?? []).filter((p): p is NonNullable<typeof p> => p !== null),
  );

  protected browseProducts(): void {
    this.router.navigate(['/catalog']);
  }
}
