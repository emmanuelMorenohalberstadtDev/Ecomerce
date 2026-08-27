import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ButtonComponent } from '../button/button.component';

/**
 * §9.2 EmptyState — copy-agnostic (title/body/optional action), distinct from error. Renders as a
 * normal content region with a real `<h2>` (matches surrounding hierarchy), not decorative-only.
 * `tabindex="-1"` on the heading is additive (no consumer currently focuses it) — it lets a
 * caller move focus here programmatically (e.g. `CartViewComponent` after the last line is
 * removed, component-specs-cart.md §7) without changing this component's own default behavior.
 */
@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-center gap-[var(--spacing-stack-sm)] py-[var(--spacing-stack-lg)] text-center">
      <span
        aria-hidden="true"
        class="flex h-16 w-16 items-center justify-center rounded-full bg-surface-sunken text-3xl text-on-surface-muted"
      >
        &#9723;
      </span>
      <h2 tabindex="-1" class="text-h3 text-on-surface outline-none">{{ title() }}</h2>
      <p class="max-w-prose text-body text-on-surface-muted">{{ body() }}</p>
      @if (actionLabel(); as label) {
        <app-button intent="secondary" [testId]="testId()" (buttonClick)="action.emit()">
          {{ label }}
        </app-button>
      }
    </div>
  `,
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly body = input.required<string>();
  readonly actionLabel = input<string | undefined>(undefined);
  readonly testId = input<string | undefined>(undefined);

  readonly action = output<void>();
}
