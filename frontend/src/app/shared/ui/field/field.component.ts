import { ReactiveFormsModule, type FormControl } from '@angular/forms';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * §9.6 Input + Field, combined into one primitive (owns the native `<input>` internally rather
 * than relying on content projection) so label association, `aria-describedby`, and
 * `aria-invalid` wiring live in exactly one place instead of being re-derived by every form.
 *
 * Deliberately reads `control().touched`/`.invalid` via plain methods (not `computed()`): a
 * `FormControl`'s mutable state (touched/invalid) is not itself a signal, so a memoized
 * `computed()` would go stale on `markAsTouched()`/blur. Plain methods re-evaluate on every CD
 * pass, which fires correctly here because (a) the native `blur`/`input` events originate inside
 * this component's own template (OnPush still runs CD for its own template events under
 * zone.js), and (b) `forceShow` is a genuine signal `@Input` that flips on a failed submit
 * attempt even before any field has been touched (see LoginForm/RegisterForm "touched + invalid"
 * rule, frontend-architecture.md §4).
 */
@Component({
  selector: 'app-field',
  standalone: true,
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-[var(--spacing-stack-xs)]">
      <label [for]="id()" class="text-body-sm font-semibold uppercase tracking-wide text-on-surface-muted">{{ label() }}</label>
      <input
        [id]="id()"
        [type]="type()"
        [formControl]="control()"
        [attr.autocomplete]="autocomplete()"
        [attr.placeholder]="placeholder()"
        [attr.aria-invalid]="showError() ? 'true' : null"
        [attr.aria-describedby]="describedBy()"
        [attr.data-testid]="testId()"
        [class]="inputClasses()"
      />
      @if (showError()) {
        <p [id]="errorId()" class="flex items-center gap-1 text-body-sm text-danger" role="alert">
          <span aria-hidden="true">&#9888;</span>{{ errorMessage() }}
        </p>
      } @else if (hint()) {
        <p [id]="hintId()" class="text-body-sm text-on-surface-muted">{{ hint() }}</p>
      }
    </div>
  `,
})
export class FieldComponent {
  readonly control = input.required<FormControl<string>>();
  readonly label = input.required<string>();
  readonly id = input.required<string>();
  readonly type = input<'text' | 'email' | 'password'>('text');
  readonly autocomplete = input<string | undefined>(undefined);
  readonly placeholder = input<string | undefined>(undefined);
  readonly hint = input<string | undefined>(undefined);
  readonly errorMessage = input<string | undefined>(undefined);
  readonly forceShow = input<boolean>(false);
  readonly testId = input<string | undefined>(undefined);

  protected readonly hintId = computed(() => `${this.id()}-hint`);
  protected readonly errorId = computed(() => `${this.id()}-error`);

  protected inputClasses(): string {
    const base =
      'min-h-[44px] w-full rounded-md border bg-surface px-3 text-body outline-none ' +
      'transition-[border-color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-standard)] ' +
      'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ' +
      'focus-visible:outline-[var(--color-focus-ring)] focus-visible:shadow-sm';
    return this.showError()
      ? `${base} border-danger`
      : `${base} border-outline hover:border-outline-strong focus-visible:border-brand`;
  }

  protected showError(): boolean {
    const control = this.control();
    return !!this.errorMessage() && control.invalid && (control.touched || this.forceShow());
  }

  protected describedBy(): string | null {
    if (this.showError()) {
      return this.errorId();
    }
    return this.hint() ? this.hintId() : null;
  }
}
