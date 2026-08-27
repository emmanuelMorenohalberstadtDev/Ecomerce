import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ButtonComponent } from '../button/button.component';

/**
 * §9.3 ErrorRetryPanel — human-readable message (from the mapped `ApiError.detail`) + Retry,
 * shared between two visual densities: `full` (replaces the whole content region) and `inline`
 * (a dismissible banner over prior content, e.g. non-destructive search error). `role="alert"`
 * only for `inline` (a direct result of the user's own action); `full`-density, page-load
 * failures use `role="status"`/polite so nothing interrupts a screen reader on arrival.
 *
 * `showRetry` (extension, `component-specs-cart.md` §2/§10): `AddToCartButton`'s "rejected —
 * product no longer available" state (ST-201/ST-202 AC-3) needs this exact banner with the Retry
 * control omitted — retrying an add for a retired product would fail identically, so no retry
 * affordance is offered. Defaults to `true` (every existing consumer keeps Retry, unchanged).
 */
@Component({
  selector: 'app-error-retry-panel',
  standalone: true,
  imports: [ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="containerClasses()" [attr.role]="role()" [attr.aria-live]="ariaLive()">
      <p class="flex items-center gap-2 text-on-surface">
        <span aria-hidden="true">&#9888;</span>
        <span>{{ message() }}</span>
      </p>
      @if (showRetry() || dismissible()) {
        <div class="mt-[var(--spacing-stack-xs)] flex items-center gap-[var(--spacing-inline-sm)]">
          @if (showRetry()) {
            <app-button intent="secondary" [testId]="testId()" (buttonClick)="retry.emit()">
              Retry
            </app-button>
          }
          @if (dismissible()) {
            <button
              type="button"
              class="text-body-sm text-on-surface-muted underline"
              (click)="dismiss.emit()"
            >
              Dismiss
            </button>
          }
        </div>
      }
    </div>
  `,
})
export class ErrorRetryPanelComponent {
  readonly message = input.required<string>();
  readonly density = input<'full' | 'inline'>('full');
  readonly dismissible = input<boolean>(false);
  readonly showRetry = input<boolean>(true);
  readonly testId = input<string | undefined>(undefined);

  readonly retry = output<void>();
  readonly dismiss = output<void>();

  protected readonly role = computed(() => (this.density() === 'inline' ? 'alert' : 'status'));
  protected readonly ariaLive = computed(() => (this.density() === 'inline' ? null : 'polite'));
  protected readonly containerClasses = computed(() =>
    this.density() === 'inline'
      ? 'rounded-md border border-outline bg-surface-elevated p-[var(--spacing-stack-sm)]'
      : 'flex flex-col items-center gap-[var(--spacing-stack-xs)] rounded-md py-[var(--spacing-stack-lg)] text-center',
  );
}
