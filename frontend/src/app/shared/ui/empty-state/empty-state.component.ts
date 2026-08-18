import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ButtonComponent } from '../button/button.component';

/**
 * §9.2 EmptyState — copy-agnostic (title/body/optional action), distinct from error. Renders as a
 * normal content region with a real `<h2>` (matches surrounding hierarchy), not decorative-only.
 */
@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-center gap-[--spacing-stack-sm] py-[--spacing-stack-lg] text-center">
      <span aria-hidden="true" class="text-4xl text-on-surface-muted">&#9723;</span>
      <h2 class="text-h3 text-on-surface">{{ title() }}</h2>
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
