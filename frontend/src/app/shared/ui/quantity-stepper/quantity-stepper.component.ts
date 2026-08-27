import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

const MIN = 1;
const MAX = 99;

/** How long the transient "Adjusted to fit 1–99" hint stays before reverting to the persistent
 * hint — a plain placeholder duration (motion-designer not engaged this slice), per
 * component-specs-cart.md §4.1. */
const HINT_REVERT_MS = 2500;

let nextUid = 0;

/**
 * §4.1/§6 QuantityStepper — one shared component serving both the standalone variant (ST-202,
 * bound with a plain local signal the parent owns since there is no server round trip until
 * "Add to cart" is pressed) and the cart-line-bound variant (ST-204, bound to the line's live
 * `quantity` from `CartStore`).
 *
 * Deliberately a **controlled** component: `value` is an `input()`, not a `model()`. It never
 * writes its own optimistic guess into what it displays — every ±/typed interaction only emits
 * `committed`, and the number shown is always exactly the caller's `value()`. This is what makes
 * ST-204 AC-7 ("reverts to last known-good value" on a failed submit) true for free in the
 * cart-bound variant: because the display never moved ahead of the server in the first place,
 * there is nothing to revert. The standalone (ST-202) caller is responsible for holding its own
 * pending-selection signal and updating it from `(committed)` — there is no server response to
 * wait for on that page until the Add-to-cart click.
 */
@Component({
  selector: 'app-quantity-stepper',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-[var(--spacing-stack-xs)]">
      <div role="group" [attr.aria-labelledby]="labelId" class="inline-flex items-center gap-[var(--spacing-inline-sm)]">
        <span [id]="labelId" class="sr-only">Quantity for {{ productName() }}</span>

        <button
          type="button"
          [attr.aria-label]="'Decrease quantity for ' + productName()"
          [disabled]="!canDecrement()"
          [attr.data-testid]="testId() ? testId() + '-decrement' : null"
          class="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-outline text-body font-medium text-on-surface transition-[background-color,border-color,transform] duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:border-outline-strong hover:bg-surface-elevated active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] disabled:pointer-events-none disabled:opacity-50 disabled:active:scale-100"
          (click)="decrement()"
        >
          &minus;
        </button>

        <input
          type="number"
          inputmode="numeric"
          [value]="value()"
          [disabled]="disabled()"
          [attr.aria-valuemin]="1"
          [attr.aria-valuemax]="99"
          [attr.aria-valuenow]="value()"
          [attr.aria-describedby]="hintId"
          [attr.data-testid]="testId() ? testId() + '-input' : null"
          class="min-h-[44px] w-16 rounded-sm border border-outline text-center text-body outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] disabled:opacity-50"
          (blur)="onCommitRaw($event)"
          (keydown.enter)="onEnter($event)"
        />

        <button
          type="button"
          [attr.aria-label]="'Increase quantity for ' + productName()"
          [disabled]="!canIncrement()"
          [attr.data-testid]="testId() ? testId() + '-increment' : null"
          class="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-outline text-body font-medium text-on-surface transition-[background-color,border-color,transform] duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:border-outline-strong hover:bg-surface-elevated active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] disabled:pointer-events-none disabled:opacity-50 disabled:active:scale-100"
          (click)="increment()"
        >
          +
        </button>
      </div>

      <p [id]="hintId" class="text-body-sm text-on-surface-muted">{{ hintText() }}</p>
    </div>
  `,
})
export class QuantityStepperComponent {
  readonly productName = input.required<string>();
  readonly value = input.required<number>();
  readonly disabled = input<boolean>(false);
  readonly testId = input<string | undefined>(undefined);

  /** Emits the clamped, proposed next value on every ± click or committed typed entry (blur /
   * Enter). The caller decides what happens next — set a local signal (ST-202) or submit a
   * mutation (ST-204); this component never assumes which. */
  readonly committed = output<number>();

  private readonly uid = `qty-stepper-${nextUid++}`;
  protected readonly labelId = `${this.uid}-label`;
  protected readonly hintId = `${this.uid}-hint`;

  protected readonly canDecrement = computed(() => !this.disabled() && this.value() > MIN);
  protected readonly canIncrement = computed(() => !this.disabled() && this.value() < MAX);

  private readonly hintOverride = signal<string | null>(null);
  protected readonly hintText = computed(() => this.hintOverride() ?? 'Quantity: 1–99');
  private hintTimer: ReturnType<typeof setTimeout> | undefined;

  protected decrement(): void {
    if (!this.canDecrement()) {
      return;
    }
    this.committed.emit(Math.max(MIN, this.value() - 1));
  }

  protected increment(): void {
    if (!this.canIncrement()) {
      return;
    }
    this.committed.emit(Math.min(MAX, this.value() + 1));
  }

  protected onEnter(event: Event): void {
    event.preventDefault();
    this.onCommitRaw(event);
  }

  protected onCommitRaw(event: Event): void {
    if (this.disabled()) {
      return;
    }
    const target = event.target as HTMLInputElement;
    const raw = target.value.trim();
    const parsed = Number(raw);
    const isValidNumber = raw !== '' && Number.isFinite(parsed);
    const rounded = isValidNumber ? Math.round(parsed) : MIN;
    const outOfRange = !isValidNumber || rounded < MIN || rounded > MAX;
    const next = Math.min(MAX, Math.max(MIN, rounded));

    // Reflect the clamp in the DOM immediately — if `next === value()` the bound `[value]`
    // wouldn't otherwise force a re-render of the raw typed text back to the last valid number.
    target.value = String(next);

    if (outOfRange) {
      this.showAdjustedHint();
    }
    if (next !== this.value()) {
      this.committed.emit(next);
    }
  }

  private showAdjustedHint(): void {
    clearTimeout(this.hintTimer);
    this.hintOverride.set('Adjusted to fit 1–99');
    this.hintTimer = setTimeout(() => this.hintOverride.set(null), HINT_REVERT_MS);
  }
}
