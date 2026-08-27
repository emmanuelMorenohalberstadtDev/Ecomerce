import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { buildPaginationItems, type PaginationItem } from './pagination-items';

/**
 * §2.4 Pagination — `nav[aria-label="Product pages"]`, Prev/Next + condensed numbered pages,
 * ≥44px touch targets, `aria-current="page"` + `brand`-filled pill on the current page.
 * Prev/Next stay labeled (never icon-only) even while disabled at the first/last page.
 *
 * Focus movement to the grid region and the "Showing page N of M" live-region announcement are
 * the container's responsibility (they depend on when the new page's data has actually loaded),
 * not this purely presentational component's.
 */
@Component({
  selector: 'app-pagination',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav aria-label="Product pages" class="flex items-center justify-center gap-[var(--spacing-inline-xs)]">
      <button
        type="button"
        class="min-h-[44px] min-w-[44px] rounded-md px-3 text-body disabled:opacity-50"
        [disabled]="currentPage() === 1"
        data-testid="pagination-prev"
        (click)="goTo(currentPage() - 1)"
      >
        Previous
      </button>

      @for (item of items(); track $index) {
        @if (item === 'ellipsis') {
          <span class="px-2 text-on-surface-muted" aria-hidden="true">&hellip;</span>
        } @else {
          <button
            type="button"
            class="min-h-[44px] min-w-[44px] rounded-full px-3 text-body"
            [class.bg-brand]="item === currentPage()"
            [class.text-on-brand]="item === currentPage()"
            [class.text-on-surface]="item !== currentPage()"
            [attr.aria-current]="item === currentPage() ? 'page' : null"
            [attr.data-testid]="'pagination-page-' + item"
            (click)="goTo(item)"
          >
            {{ item }}
          </button>
        }
      }

      <button
        type="button"
        class="min-h-[44px] min-w-[44px] rounded-md px-3 text-body disabled:opacity-50"
        [disabled]="currentPage() === totalPages()"
        data-testid="pagination-next"
        (click)="goTo(currentPage() + 1)"
      >
        Next
      </button>
    </nav>
  `,
})
export class PaginationComponent {
  /** 1-indexed for display; the container translates to/from the 0-indexed API/query-param page. */
  readonly currentPage = input.required<number>();
  readonly totalPages = input.required<number>();

  readonly pageChange = output<number>();

  protected readonly items = computed<PaginationItem[]>(() =>
    buildPaginationItems(this.currentPage(), this.totalPages()),
  );

  protected goTo(page: number): void {
    if (page < 1 || page > this.totalPages() || page === this.currentPage()) {
      return;
    }
    this.pageChange.emit(page);
  }
}
