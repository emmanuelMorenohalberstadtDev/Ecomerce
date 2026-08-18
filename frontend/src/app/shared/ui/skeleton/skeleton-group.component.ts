import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Wraps a set of `SkeletonComponent`s with the single `role="status"`/`aria-busy="true"` +
 * sr-only label the spec requires (§9.1 a11y — "one aria-label on the container, children
 * aria-hidden") instead of flooding assistive tech with per-block announcements.
 */
@Component({
  selector: 'app-skeleton-group',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="status" aria-busy="true">
      <span class="sr-only">{{ label() }}</span>
      <ng-content />
    </div>
  `,
})
export class SkeletonGroupComponent {
  readonly label = input<string>('Loading…');
}
