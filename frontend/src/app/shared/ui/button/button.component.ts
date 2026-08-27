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
      'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md px-4 text-body font-medium ' +
      'transition-[color,background-color,border-color,box-shadow,transform] duration-[--duration-fast] ' +
      'ease-[--ease-standard] focus-visible:outline focus-visible:outline-2 ' +
      'focus-visible:outline-offset-2 focus-visible:outline-[--color-focus-ring] active:scale-95 ' +
      'disabled:pointer-events-none disabled:opacity-50 disabled:active:scale-100';
    const intentClasses =
      this.intent() === 'primary'
        ? 'btn-shine bg-gradient-to-br from-brand to-brand-hover text-on-brand shadow-sm ' +
          'hover:shadow-glow hover:brightness-110 active:brightness-95'
        : 'border border-outline text-on-surface hover:border-outline-strong hover:bg-surface-elevated hover:shadow-sm active:bg-surface-elevated';
    return `${base} ${intentClasses}`;
  });
}
