import { ChangeDetectionStrategy, Component, effect, input, output } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged, map } from 'rxjs';

/**
 * §4 SearchBar — labelled input + submit ("Search", not icon-only) + clear (×, shown only with
 * content). Debounced type-ahead (RxJS `debounceTime` → `distinctUntilChanged`), converted at the
 * edge via a fire-and-forget `takeUntilDestroyed()` subscription that emits the `searchChange`
 * output — the container owns turning that into a query-param/resource-param change.
 *
 * `searchExplicit` is a second, purely additive output fired only by the submit/clear button
 * handlers (never by the debounced pipe) — it carries no payload, it just marks "this term change
 * was a discrete user action" so the container can tell it apart from an in-progress-typing tick.
 * `searchChange`'s existing behavior/shape is unchanged.
 */
@Component({
  selector: 'app-search-bar',
  standalone: true,
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form role="search" class="flex gap-[var(--spacing-inline-sm)]" [formGroup]="form" (ngSubmit)="onSubmit()">
      <div class="relative flex-1">
        <label for="product-search" class="sr-only">Search products</label>
        <input
          id="product-search"
          type="search"
          [formControl]="control"
          placeholder="Search products"
          data-testid="search-input"
          class="bg-surface min-h-[44px] w-full rounded-sm border border-outline px-3 pr-10 text-body outline-none transition-colors duration-[var(--duration-fast)] hover:border-outline-strong focus-visible:border-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]"
        />
        @if (control.value) {
          <button
            type="button"
            aria-label="Clear search"
            data-testid="search-clear-button"
            class="absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-muted"
            (click)="clear()"
          >
            &times;
          </button>
        }
      </div>
      <button
        type="submit"
        data-testid="search-submit-button"
        class="min-h-[44px] rounded-md bg-brand px-4 text-body font-medium text-on-brand transition-colors duration-[var(--duration-fast)] hover:bg-brand-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]"
      >
        Search
      </button>
    </form>
  `,
})
export class SearchBarComponent {
  /** Synchronizes the field when the search term changes externally (e.g. browser back/forward). */
  readonly initialValue = input<string>('');

  readonly searchChange = output<string>();
  /** Fires alongside `searchChange` only for the submit/clear button handlers — never for the
   * debounced type-ahead — so the container can gate discrete-action-only behavior (e.g. moving
   * focus) without reacting to every keystroke-driven term change. */
  readonly searchExplicit = output<void>();

  protected readonly control = new FormControl('', { nonNullable: true });
  /** Exists solely so `[formGroup]` can attach `FormGroupDirective` to the `<form>` element —
   * that's what makes `(ngSubmit)` fire. The input itself still binds `control` directly via
   * `[formControl]`; this group is not otherwise read. */
  protected readonly form = new FormGroup({ query: this.control });

  constructor() {
    effect(() => {
      const externalValue = this.initialValue();
      if (this.control.value !== externalValue) {
        this.control.setValue(externalValue, { emitEvent: false });
      }
    });

    this.control.valueChanges
      .pipe(
        debounceTime(300),
        map((value) => value.trim()),
        distinctUntilChanged(),
        takeUntilDestroyed(),
      )
      .subscribe((term) => this.searchChange.emit(term));
  }

  protected onSubmit(): void {
    this.searchChange.emit(this.control.value.trim());
    this.searchExplicit.emit();
  }

  protected clear(): void {
    this.control.setValue('', { emitEvent: false });
    this.searchChange.emit('');
    this.searchExplicit.emit();
  }
}
