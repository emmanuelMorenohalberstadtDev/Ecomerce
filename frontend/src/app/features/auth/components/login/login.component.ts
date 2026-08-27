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
import { ActivatedRoute, Router } from '@angular/router';
import { asApiError } from '../../../../core/api/api-error.model';
import { AuthApiService } from '../../../../core/auth/auth-api.service';
import { SessionStore } from '../../../../core/auth/session-store';
import { CartStore } from '../../../../core/cart/cart-store';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { ErrorRetryPanelComponent } from '../../../../shared/ui/error-retry-panel/error-retry-panel.component';
import { FieldComponent } from '../../../../shared/ui/field/field.component';

/**
 * §6 LoginForm / ST-106. AC-2 and AC-3 render byte-identical markup and copy — one
 * `credentialError` signal covers both wrong-password and unknown-email (the backend already
 * collapses them into one 401 body, security §2.2/§2.6; the frontend adds no distinguishing
 * signal on top). AC-5 (429) reuses the exact same error region with different copy, no
 * client-side attempt counter. AC-6 (service error) is a visually distinct
 * `ErrorRetryPanel`-style banner with an explicit retry that resubmits the same credentials —
 * the password is deliberately *not* cleared in that branch (unlike the credential-error branch)
 * so retry doesn't force retyping a password that was never wrong.
 */
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, FieldComponent, ButtonComponent, ErrorRetryPanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-[400px] px-[var(--spacing-inline-md)] py-[var(--spacing-stack-xl)]">
      <div class="rounded-md border border-outline bg-surface-elevated p-[var(--spacing-stack-md)] shadow-sm">
      <h1 #heading tabindex="-1" class="text-h2 text-on-surface outline-none">Log in</h1>

      @if (serviceErrorMessage(); as message) {
        <div class="mt-[var(--spacing-stack-sm)]">
          <app-error-retry-panel
            density="inline"
            [message]="message"
            testId="login-service-error"
            (retry)="submit()"
          />
        </div>
      }

      @if (credentialError(); as message) {
        <div
          #errorRegion
          tabindex="-1"
          role="alert"
          class="mt-[var(--spacing-stack-sm)] rounded-md border border-danger bg-surface-elevated p-[var(--spacing-stack-sm)] text-body text-danger outline-none"
          data-testid="login-credential-error"
        >
          {{ message }}
        </div>
      }

      <form class="mt-[var(--spacing-stack-md)] flex flex-col gap-[var(--spacing-stack-sm)]" [formGroup]="form" (ngSubmit)="submit()">
        <app-field
          id="login-email"
          label="Email"
          type="email"
          autocomplete="username"
          [control]="form.controls.email"
          [forceShow]="submitAttempted()"
          errorMessage="Enter a valid email address."
          testId="login-email-input"
        />
        <app-field
          id="login-password"
          label="Password"
          type="password"
          autocomplete="current-password"
          [control]="form.controls.password"
          [forceShow]="submitAttempted()"
          errorMessage="Enter your password."
          testId="login-password-input"
        />
        <app-button type="submit" [loading]="submitting()" testId="login-submit-button">
          Log in
        </app-button>
      </form>
      </div>
    </div>
  `,
})
export class LoginComponent {
  private readonly authApi = inject(AuthApiService);
  private readonly sessionStore = inject(SessionStore);
  private readonly cartStore = inject(CartStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly form = this.fb.group({
    email: this.fb.control('', [Validators.required, Validators.email]),
    password: this.fb.control('', [Validators.required]),
  });

  protected readonly submitting = signal(false);
  protected readonly submitAttempted = signal(false);
  protected readonly credentialError = signal<string | null>(null);
  protected readonly serviceErrorMessage = signal<string | null>(null);

  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  private readonly errorRegion = viewChild<ElementRef<HTMLElement>>('errorRegion');

  constructor() {
    afterNextRender(() => this.heading()?.nativeElement.focus());
    effect(() => {
      const region = this.errorRegion();
      if (region) {
        region.nativeElement.focus();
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
    this.credentialError.set(null);
    this.serviceErrorMessage.set(null);
    const { email, password } = this.form.getRawValue();

    this.authApi.login({ email, password }).subscribe({
      next: (response) => {
        this.submitting.set(false);
        this.sessionStore.setSession(response.accessToken, email);
        // ADR-0007 decision 3 (ST-208): fire-and-forget, same as CartBootstrapService's own call —
        // login must not wait for the guest→customer merge to resolve. CartStore.load()'s
        // write-through means the badge/cart view pick up the merged result as soon as the
        // response lands, with no interim "0/unknown" flash.
        this.cartStore.load();
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') ?? '/catalog';
        this.router.navigateByUrl(returnUrl);
      },
      error: (rawError: unknown) => {
        this.submitting.set(false);
        const error = asApiError(rawError);
        if (error.status === 401) {
          this.form.controls.password.setValue('');
          this.credentialError.set('Invalid email or password.');
        } else if (error.status === 429) {
          this.form.controls.password.setValue('');
          this.credentialError.set('Too many attempts. Please try again later.');
        } else {
          this.serviceErrorMessage.set(error.detail);
        }
      },
    });
  }
}
