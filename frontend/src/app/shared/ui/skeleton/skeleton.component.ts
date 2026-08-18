import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type SkeletonVariant = 'card' | 'text-line' | 'heading-line' | 'price-line';

/**
 * §9.1 Skeleton — fixed-size blocks matching the exact final element's footprint (zero CLS).
 * `surface-sunken`, no shimmer (motion-designer not engaged this slice — a static block is the
 * spec'd default). Individual blocks are `aria-hidden`; the enclosing `SkeletonGroupComponent`
 * owns the single `role="status"`/`aria-busy` announcement.
 */
@Component({
  selector: 'app-skeleton',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div [class]="classes()" [style.width]="width()" aria-hidden="true"></div>`,
})
export class SkeletonComponent {
  readonly variant = input<SkeletonVariant>('text-line');
  readonly width = input<string | undefined>(undefined);

  protected readonly classes = computed(() => {
    const base = 'bg-surface-sunken rounded-md';
    switch (this.variant()) {
      case 'card':
        return `${base} aspect-square w-full`;
      case 'heading-line':
        return `${base} h-7 w-3/4`;
      case 'price-line':
        return `${base} h-5 w-20`;
      case 'text-line':
      default:
        return `${base} h-4 w-full`;
    }
  });
}
