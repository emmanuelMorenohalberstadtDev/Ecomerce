import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { asApiError } from '../../../../core/api/api-error.model';
import type { Page } from '../../../../core/api/pagination.model';
import { LiveAnnouncerService } from '../../../../shared/a11y/live-announcer.service';
import { EmptyStateComponent } from '../../../../shared/ui/empty-state/empty-state.component';
import { ErrorRetryPanelComponent } from '../../../../shared/ui/error-retry-panel/error-retry-panel.component';
import { SkeletonComponent } from '../../../../shared/ui/skeleton/skeleton.component';
import { SkeletonGroupComponent } from '../../../../shared/ui/skeleton/skeleton-group.component';
import type { Category } from '../../models/category.model';
import type { Product } from '../../models/product.model';
import { CategoryApiService } from '../../services/category-api.service';
import { ProductApiService } from '../../services/product-api.service';
import { CategoryFilterComponent } from '../category-filter/category-filter.component';
import { FeaturedCarouselComponent } from '../featured-carousel/featured-carousel.component';
import { PaginationComponent } from '../pagination/pagination.component';
import { ProductGridComponent } from '../product-grid/product-grid.component';
import { SearchBarComponent } from '../search-bar/search-bar.component';

/** How many of the first page's products the featured strip highlights — an arbitrary, tasteful
 * "one row on the smallest supported viewport" count, not derived from any documented rule (no
 * "featured" concept exists in the catalog API; see FeaturedCarouselComponent's own doc comment). */
const FEATURED_COUNT = 8;

/**
 * ST-101/ST-103/ST-104 container — product list, search, category filter, pagination, all four
 * UI states. `productsResource`/`categoriesResource` are independent `rxResource`s so a
 * categories failure never blocks the (still-public, still-browsable) product list (ST-104 AC-5).
 *
 * Search error handling (ST-103 AC-5): "prior results remain visible" only holds for `error`, not
 * for `loading` — component-specs-storefront-entry.md §4 is explicit that a new in-flight request
 * always shows the loading skeleton (§2.1), while an error keeps the last successfully loaded page
 * (`lastKnownPage`) on screen with a dismissible banner above it, never wiping to blank.
 */
@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [
    ProductGridComponent,
    PaginationComponent,
    SearchBarComponent,
    CategoryFilterComponent,
    SkeletonComponent,
    SkeletonGroupComponent,
    EmptyStateComponent,
    ErrorRetryPanelComponent,
    FeaturedCarouselComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-6xl px-[var(--spacing-inline-md)] py-[var(--spacing-stack-md)]">
      <h1 #heading tabindex="-1" class="text-display text-on-surface outline-none">Products</h1>

      @if (featuredProducts(); as featured) {
        <div class="mt-[var(--spacing-stack-md)]">
          <app-featured-carousel [products]="featured" />
        </div>
      }

      <div class="mt-[var(--spacing-stack-md)] flex flex-col gap-[var(--spacing-stack-sm)]">
        <app-search-bar
          [initialValue]="searchTerm()"
          (searchChange)="onSearchChange($event)"
          (searchExplicit)="onSearchExplicit()"
        />
        <app-category-filter
          [categories]="categoryList()"
          [selectedId]="effectiveCategoryId()"
          [degraded]="!!categoriesResource.error()"
          (categorySelected)="onCategorySelected($event)"
        />
      </div>

      <div #gridRegion tabindex="-1" data-testid="catalog-grid-region" class="mt-[var(--spacing-stack-md)] outline-none">
        @if (productsResource.error() && !lastKnownPage()) {
          <app-error-retry-panel
            density="full"
            [message]="errorMessage()"
            testId="product-list-retry"
            (retry)="productsResource.reload()"
          />
        } @else if (productsResource.isLoading()) {
          <app-skeleton-group label="Loading products…">
            <div class="grid gap-x-[var(--spacing-inline-md)] gap-y-[var(--spacing-stack-md)]" style="grid-template-columns: repeat(auto-fill, minmax(160px, 1fr))">
              @for (i of skeletonSlots; track i) {
                <app-skeleton variant="card" />
              }
            </div>
          </app-skeleton-group>
        } @else if (lastKnownPage(); as page) {
          @if (productsResource.error() && !bannerDismissed()) {
            <div class="mb-[var(--spacing-stack-sm)]">
              <app-error-retry-panel
                density="inline"
                [dismissible]="true"
                [message]="errorMessage()"
                testId="product-list-inline-retry"
                (retry)="productsResource.reload()"
                (dismiss)="dismissBanner()"
              />
            </div>
          }

          @if (page.content.length === 0) {
            @if (isFiltered()) {
              <app-empty-state
                [title]="emptyFilteredTitle()"
                body="Try a different search term or category."
                [actionLabel]="emptyFilteredActionLabel()"
                testId="product-list-clear-filters"
                (action)="clearFilters()"
              />
            } @else {
              <app-empty-state title="No products yet" body="Check back soon." />
            }
          } @else {
            <app-product-grid
              [products]="page.content"
              [firstItemPriority]="!featuredProducts()"
              [categories]="categoryList()"
            />
            @if (page.totalPages > 1) {
              <div class="mt-[var(--spacing-stack-md)]">
                <app-pagination
                  [currentPage]="page.page + 1"
                  [totalPages]="page.totalPages"
                  (pageChange)="onPageChange($event)"
                />
              </div>
            }
          }
        }
      </div>
    </div>
  `,
})
export class ProductListComponent {
  private readonly productApi = inject(ProductApiService);
  private readonly categoryApi = inject(CategoryApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly liveAnnouncer = inject(LiveAnnouncerService);

  protected readonly skeletonSlots = Array.from({ length: 8 }, (_, i) => i);

  private readonly queryParamMap = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  protected readonly page = computed(() => {
    const raw = Number(this.queryParamMap().get('page'));
    return Number.isFinite(raw) && raw > 0 ? Math.trunc(raw) : 0;
  });
  protected readonly searchTerm = computed(() => (this.queryParamMap().get('q') ?? '').trim());
  private readonly requestedCategoryId = computed(() => this.queryParamMap().get('category'));

  protected readonly categoriesResource = rxResource({
    stream: () => this.categoryApi.list(),
  });
  protected readonly categoryList = computed<readonly Category[]>(() =>
    this.categoriesResource.hasValue() ? this.categoriesResource.value().content : [],
  );

  /** Silently resolves a stale/unknown category id to "All" once the category list is known
   * (ST-104 AC-6) — passes through optimistically while categories are still loading/unavailable
   * so an initially-valid filter isn't dropped by a transient categories failure. */
  protected readonly effectiveCategoryId = computed(() => {
    const requested = this.requestedCategoryId();
    if (!requested) {
      return null;
    }
    if (!this.categoriesResource.hasValue()) {
      return requested;
    }
    const categories = this.categoriesResource.value();
    return categories.content.some((c) => c.id === requested) ? requested : null;
  });

  private readonly listParams = computed(() => ({
    page: this.page(),
    name: this.searchTerm() || undefined,
    categoryId: this.effectiveCategoryId() ?? undefined,
  }));

  protected readonly productsResource = rxResource({
    params: this.listParams,
    stream: ({ params }) => this.productApi.list(params),
  });

  protected readonly errorMessage = computed(
    () => asApiError(this.productsResource.error()).detail,
  );

  protected readonly lastKnownPage = signal<Page<Product> | undefined>(undefined);
  protected readonly bannerDismissed = signal(false);
  protected readonly isFiltered = computed(
    () => this.searchTerm() !== '' || this.effectiveCategoryId() !== null,
  );

  /** The featured strip only makes sense as a first impression of the unfiltered catalog —
   * `undefined` (not shown) once a search/category/page-2+ narrows what "the catalog" means, so
   * it never duplicates or contradicts a filtered/paginated result set. Reuses the first
   * `FEATURED_COUNT` products of the already-loaded page — no separate request, no "featured"
   * flag invented on the API (see FeaturedCarouselComponent's doc comment). */
  protected readonly featuredProducts = computed<readonly Product[] | undefined>(() => {
    if (this.isFiltered() || this.page() !== 0) {
      return undefined;
    }
    const items = this.lastKnownPage()?.content ?? [];
    return items.length > 0 ? items.slice(0, FEATURED_COUNT) : undefined;
  });
  /** Exact copy per §2.2: "No results for '{{query}}'" / "No products in {{category}}" — the
   * spec only anticipates the two single-filter cases; when a search AND a category are both
   * active (ST-104 AC-4), the smallest reasonable extension is to name both rather than pick one
   * arbitrarily. */
  protected readonly emptyFilteredTitle = computed(() => {
    const search = this.searchTerm();
    const categoryName = this.selectedCategoryName();
    if (search && categoryName) {
      return `No results for "${search}" in ${categoryName}`;
    }
    if (search) {
      return `No results for "${search}"`;
    }
    if (categoryName) {
      return `No products in ${categoryName}`;
    }
    return 'No results';
  });

  /** §2.2: "Clear search" when only a search term is active, "Show all products" when only a
   * category is active; "Clear filters" is the frontend-lead's smallest-reasonable-call fallback
   * for the combined case the spec doesn't name. */
  protected readonly emptyFilteredActionLabel = computed(() => {
    const search = this.searchTerm();
    const categoryName = this.selectedCategoryName();
    if (search && categoryName) {
      return 'Clear filters';
    }
    return search ? 'Clear search' : 'Show all products';
  });

  private readonly selectedCategoryName = computed(
    () => this.categoryList().find((c) => c.id === this.effectiveCategoryId())?.name,
  );

  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  private readonly gridRegion = viewChild<ElementRef<HTMLElement>>('gridRegion');
  private hasLoadedOnce = false;

  /** Gates the imperative grid-region `.focus()` call to discrete user-initiated actions
   * (pagination click, category chip click, search submit/clear) per §2.4 — set by those handlers
   * only, consumed (and always reset) the next time `productsResource` settles. Left `false`, a
   * resource change resolves without moving focus, which is what the debounced search type-ahead
   * path needs: it must not yank focus out of the search `<input>` mid-keystroke (bug found in
   * qa-engineer's Gate 3 review of ST-103 — deviation #7 had over-extended §2.4's click-oriented
   * focus rule to the continuous-typing path). */
  private readonly pendingFocusMove = signal(false);

  constructor() {
    effect(() => {
      if (!this.productsResource.hasValue()) {
        return;
      }
      const value = this.productsResource.value();
      this.lastKnownPage.set(value);
      this.bannerDismissed.set(false);

      // Clamp a stale `?page=` beyond the real total rather than erroring or showing blank.
      if (value.totalPages > 0 && this.page() >= value.totalPages) {
        this.navigate({ page: value.totalPages - 1 === 0 ? null : value.totalPages - 1 });
        return;
      }

      if (this.hasLoadedOnce && this.pendingFocusMove()) {
        this.gridRegion()?.nativeElement.focus();
      }
      this.pendingFocusMove.set(false);
      this.hasLoadedOnce = true;
      this.liveAnnouncer.announce(this.buildAnnouncement(value));
    });

    afterNextRender(() => this.heading()?.nativeElement.focus());
  }

  protected onSearchChange(term: string): void {
    this.navigate({ q: term || null, page: null });
  }

  /** Fired only by `SearchBarComponent`'s submit/clear button handlers (never by its debounced
   * type-ahead) — see `pendingFocusMove`. */
  protected onSearchExplicit(): void {
    this.pendingFocusMove.set(true);
  }

  protected onCategorySelected(categoryId: string | null): void {
    this.pendingFocusMove.set(true);
    this.navigate({ category: categoryId, page: null });
  }

  protected onPageChange(page1Indexed: number): void {
    this.pendingFocusMove.set(true);
    this.navigate({ page: page1Indexed === 1 ? null : page1Indexed - 1 });
  }

  protected clearFilters(): void {
    // Discrete button click (empty-state action) — same bucket as search submit/clear.
    this.pendingFocusMove.set(true);
    this.navigate({ q: null, category: null, page: null });
  }

  protected dismissBanner(): void {
    this.bannerDismissed.set(true);
  }

  private navigate(patch: Record<string, string | number | null>): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: patch,
      queryParamsHandling: 'merge',
    });
  }

  private buildAnnouncement(value: Page<Product>): string {
    const search = this.searchTerm();
    const categoryName = this.selectedCategoryName();

    if (search && categoryName) {
      return `Showing ${categoryName}, ${value.totalElements} products for "${search}"`;
    }
    if (search) {
      return `${value.totalElements} results for "${search}"`;
    }
    if (categoryName) {
      return `Showing ${categoryName}, ${value.totalElements} products`;
    }
    return `Showing page ${value.page + 1} of ${value.totalPages}, ${value.totalElements} products`;
  }
}
