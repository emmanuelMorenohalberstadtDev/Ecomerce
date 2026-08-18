import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * §9.4 Price — single shared component, no per-feature re-formatting. This slice only exercises
 * the plain-price path; `priceOriginal`/`priceDiscounted` are reserved inputs that render nothing
 * until promotions land (built once, extended later).
 */
@Component({
  selector: 'app-price',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="text-price font-semibold text-price">
      <span class="sr-only">Price</span>{{ formatted() }}
    </span>
  `,
})
export class PriceComponent {
  readonly amount = input.required<string>();
  readonly currency = input.required<string>();
  // Reserved for promotions — accepted but unused this slice (design-tokens.md §0/§3).
  readonly priceOriginal = input<string | undefined>(undefined);
  readonly priceDiscounted = input<string | undefined>(undefined);

  protected readonly formatted = computed(() => {
    const value = Number(this.amount());
    if (Number.isNaN(value)) {
      return this.amount();
    }
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: this.currency() }).format(
      value,
    );
  });
}
