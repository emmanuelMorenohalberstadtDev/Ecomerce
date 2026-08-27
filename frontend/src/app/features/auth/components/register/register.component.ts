import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { asApiError } from '../../../../core/api/api-error.model';
import { AuthApiService } from '../../../../core/auth/auth-api.service';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { ErrorRetryPanelComponent } from '../../../../shared/ui/error-retry-panel/error-retry-panel.component';
import { FieldComponent } from '../../../../shared/ui/field/field.component';

/**
 * §7 RegisterForm / ST-105. Binding ruling (security-engineer, folded into the frontend-lead task
 * brief): AC-1 (success) and AC-3 (duplicate email) are the *same* `POST /auth/register` 201
 * response — the backend documents this as a silent no-op for a duplicate email
 * (auth-openapi.yaml: "always returns 201 ... There is no 409 for this endpoint"), so there is no
 * signal to branch on even if the frontend wanted to. `outcome` is a single boolean keyed off
 * `status === 201`; it is never set from two different code paths tuned to look alike, and no
 * client-side event distinguishes create-vs-duplicate (no `registration_duplicate`-style logging
 * anywhere in this component).
 *
 * The password field is cleared after *every* post-submit outcome (201, 400, and the AC-6 service
 * error) — not only on failure.
 */
@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, FieldComponent, ButtonComponent, ErrorRetryPanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-[400px] px-[var(--spacing-inline-md)] py-[var(--spacing-stack-xl)]">
      <div class="rounded-md border border-outline bg-surface-elevated p-[var(--spacing-stack-md)] shadow-sm">
      @if (outcome()) {
        <h1 #outcomeHeading tabindex="-1" class="text-h2 text-on-surface outline-none" data-testid="register-outcome-heading">
          Check your next step
        </h1>
        <p class="mt-[var(--spacing-stack-sm)] text-body text-on-surface">
          If your details are valid, your account is ready — log in to continue.
        </p>
        <a
          routerLink="/auth/login"
          class="mt-[var(--spacing-stack-md)] inline-block text-body font-medium text-brand"
          data-testid="register-outcome-login-link"
        >
          Log in
        </a>
      } @else {
        <h1 #formHeading tabindex="-1" class="text-h2 text-on-surface outline-none">Create account</h1>

        @if (serviceErrorMessage(); as message) {
          <div class="mt-[var(--spacing-stack-sm)]">
            <app-error-retry-panel
              density="inline"
              [message]="message"
              testId="register-service-error"
              (retry)="submit()"
            />
          </div>
        }

        @if (validationErrorMessage(); as message) {
          <div
            role="alert"
            class="mt-[var(--spacing-stack-sm)] rounded-md border border-danger bg-surface-elevated p-[var(--spacing-stack-sm)] text-body text-danger"
            data-testid="register-validation-error"
          >
            {{ message }}
          </div>
        }

        <form class="mt-[var(--spacing-stack-md)] flex flex-col gap-[var(--spacing-stack-sm)]" [formGroup]="form" (ngSubmit)="submit()">
          <app-field
            id="register-email"
            label="Email"
            type="email"
            autocomplete="email"
            [control]="form.controls.email"
            [forceShow]="submitAttempted()"
            errorMessage="Enter a valid email address."
            testId="register-email-input"
          />
          <app-field
            id="register-password"
            label="Password"
            type="password"
            autocomplete="new-password"
            [control]="form.controls.password"
            [forceShow]="submitAttempted()"
            hint="At least 12 characters"
            errorMessage="Password must be between 12 and 72 characters."
            testId="register-password-input"
          />
          <app-button type="submit" [loading]="submitting()" testId="register-submit-button">
            Create account
          </app-button>
        </form>
      }
      </div>
    </div>
  `,
})
export class RegisterComponent {
  private readonly authApi = inject(AuthApiService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly form = this.fb.group({
    email: this.fb.control('', [Validators.required, Validators.email]),
    password: this.fb.control('', [Validators.required, Validators.minLength(12), Validators.maxLength(72)]),
  });

  protected readonly submitting = signal(false);
  protected readonly submitAttempted = signal(false);
  protected readonly outcome = signal(false);
  protected readonly serviceErrorMessage = signal<string | null>(null);
  protected readonly validationErrorMessage = signal<string | null>(null);

  private readonly formHeading = viewChild<ElementRef<HTMLElement>>('formHeading');
  private readonly outcomeHeading = viewChild<ElementRef<HTMLElement>>('outcomeHeading');

  constructor() {
    afterNextRender(() => this.formHeading()?.nativeElement.focus());
    effect(() => {
      const heading = this.outcomeHeading();
      if (heading) {
        heading.nativeElement.focus();
      }
    });
  }

  protected submit(): void {
    this.submitAttempted.set(true);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.serviceErrorMessage.set(null);
    this.validationErrorMessage.set(null);
    const { email, password } = this.form.getRawValue();

    this.authApi.register({ email, password }).subscribe({
      next: () => {
        this.submitting.set(false);
        this.form.controls.password.setValue('');
        this.outcome.set(true);
      },
      error: (rawError: unknown) => {
        this.submitting.set(false);
        this.form.controls.password.setValue('');
        const error = asApiError(rawError);
        if (error.status === 400) {
          // Server-side Bean Validation failure despite passing client validation (defense in
          // depth). The contract has no structured per-field violations (see ApiError doc
          // comment) so this surfaces as a form-level banner, never the outcome screen.
          this.validationErrorMessage.set(error.detail);
        } else {
          this.serviceErrorMessage.set(error.detail);
        }
      },
    });
  }
}
