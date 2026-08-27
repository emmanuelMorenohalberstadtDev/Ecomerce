import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { Category } from '../../models/category.model';

/**
 * §5 CategoryFilter — chip row of real `<button>`s inside a `nav[aria-label="Filter by
 * category"]`, "All" first, `aria-pressed` on the active chip. Degrades to a non-blocking inline
 * notice (never a full error panel) when the category list fails to load (ST-104 AC-5); below
 * `md` the strip scrolls horizontally within itself, never the page (`responsive-design` rule 3).
 */
@Component({
  selector: 'app-category-filter',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (degraded()) {
      <p
        class="flex items-center gap-1 text-body-sm text-on-surface-muted"
        data-testid="category-filter-degraded"
      >
        <span aria-hidden="true">&#9888;</span> Filtering is temporarily unavailable
      </p>
    } @else {
      <nav aria-label="Filter by category" class="overflow-x-auto">
        <div class="flex gap-[var(--spacing-inline-sm)] pb-1">
          <button
            type="button"
            [attr.aria-pressed]="selectedId() === null"
            [class]="chipClasses(selectedId() === null)"
            data-testid="category-chip-all"
            (click)="categorySelected.emit(null)"
          >
            All
          </button>
          @for (category of categories(); track category.id) {
            <button
              type="button"
              [attr.aria-pressed]="selectedId() === category.id"
              [class]="chipClasses(selectedId() === category.id)"
              [attr.data-testid]="'category-chip-' + category.id"
              (click)="categorySelected.emit(category.id)"
            >
              {{ category.name }}
            </button>
          }
        </div>
      </nav>
    }
  `,
})
export class CategoryFilterComponent {
  readonly categories = input.required<readonly Category[]>();
  readonly selectedId = input<string | null>(null);
  readonly degraded = input<boolean>(false);

  readonly categorySelected = output<string | null>();

  protected chipClasses(active: boolean): string {
    const base =
      'min-h-[44px] shrink-0 whitespace-nowrap rounded-full border px-4 text-body transition-colors duration-[var(--duration-fast)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]';
    return active
      ? `${base} border-brand bg-brand text-on-brand`
      : `${base} border-outline text-on-surface hover:border-outline-strong`;
  }
}
