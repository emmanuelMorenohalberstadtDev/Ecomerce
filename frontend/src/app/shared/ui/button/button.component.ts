import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

/**
 * §9.5 Button — minimal intent × size matrix for this slice (`primary`/`secondary`, size `md`
 * only). Touch target ≥44px. Disabled retains its visible label; loading keeps the label and adds
 * an `aria-busy` spinner glyph — never disabled-and-blank.
 */
@Component({
  selector: 'app-button',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      [type]="type()"
      [disabled]="disabled() || loading()"
      [class]="classes()"
      [attr.aria-busy]="loading() ? 'true' : null"
      [attr.data-testid]="testId()"
      (click)="buttonClick.emit($event)"
    >
      @if (loading()) {
        <span
          class="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        ></span>
      }
      <ng-content />
    </button>
  `,
})
export class ButtonComponent {
  readonly intent = input<'primary' | 'secondary'>('primary');
  readonly type = input<'button' | 'submit'>('button');
  readonly disabled = input<boolean>(false);
  readonly loading = input<boolean>(false);
  readonly testId = input<string | undefined>(undefined);

  readonly buttonClick = output<MouseEvent>();

  protected readonly classes = computed(() => {
    const base =
      'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md px-6 text-body font-medium ' +
      'uppercase tracking-[0.08em] transition-[color,background-color,border-color] duration-[var(--duration-base)] ' +
      'ease-[var(--ease-standard)] focus-visible:outline focus-visible:outline-2 ' +
      'focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] ' +
      'disabled:pointer-events-none disabled:opacity-50';
    // Premium fashion CTAs invert on hover rather than lighting up: a solid fill loses its fill
    // (or a border gains one), never a gradient/glow/shine — restrained per the brand's "no
    // sombras fuertes, no gradientes genéricos" rule.
    const intentClasses =
      this.intent() === 'primary'
        ? 'border border-brand bg-brand text-on-brand hover:bg-transparent hover:text-on-surface'
        : 'border border-outline-strong text-on-surface hover:border-brand hover:bg-brand hover:text-on-brand';
    return `${base} ${intentClasses}`;
  });
}
