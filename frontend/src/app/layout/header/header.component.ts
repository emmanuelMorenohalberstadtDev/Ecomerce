import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthApiService } from '../../core/auth/auth-api.service';
import { SessionStore } from '../../core/auth/session-store';
import { CartStore } from '../../core/cart/cart-store';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { CartBadgeComponent } from './cart-badge/cart-badge.component';

/**
 * §8 Header — session-aware. Renders guest state at first paint always (never blocks on
 * restoration — ADR-0006); swaps to authenticated in place with a plain text/color change if
 * `SessionBootstrapService.restoreSession()` succeeds. No skeleton, no spinner, no `aria-live`
 * announcement for this specific transition (a static DOM content swap only).
 *
 * Logout never optimistically flips to guest before the server confirms (ST-107 AC-3): the
 * `clearSession()` call happens only in the success callback. `CartStore.reset()` is called in the
 * same callback so the previous account's cart never remains visible to whoever uses the tab next
 * on a shared device (security review finding on ADR-0007's cart store — logout has no symmetric
 * counterpart to login's `CartStore.load()` otherwise).
 */
@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, ButtonComponent, CartBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header
      class="sticky top-0 z-10 flex items-center justify-between border-b border-outline bg-surface-elevated px-[--spacing-inline-lg] py-[--spacing-stack-sm] shadow-sm"
    >
      <a
        routerLink="/catalog"
        class="text-h3 font-semibold text-on-surface transition-colors duration-[--duration-fast] hover:text-brand"
        data-testid="header-home-link"
      >
        Store
      </a>

      <div class="flex items-center gap-[--spacing-inline-md]">
        <app-cart-badge />

        @if (session.isAuthenticated()) {
          @if (session.email(); as email) {
            <span
              class="max-w-40 truncate text-body text-on-surface"
              [title]="email"
              data-testid="header-user-email"
            >
              {{ email }}
            </span>
          }
          @if (logoutError()) {
            <span class="text-body-sm text-danger" role="alert" data-testid="header-logout-error">
              Couldn't log out — try again.
            </span>
          }
          <app-button
            intent="secondary"
            [loading]="loggingOut()"
            testId="header-logout-button"
            (buttonClick)="onLogout()"
          >
            Log out
          </app-button>
        } @else {
          <a
            routerLink="/auth/login"
            class="text-body font-medium text-brand transition-colors duration-[--duration-fast] hover:text-brand-hover hover:underline"
            data-testid="header-login-link"
          >
            Log in
          </a>
        }
      </div>
    </header>
  `,
})
export class HeaderComponent {
  protected readonly session = inject(SessionStore);
  private readonly authApi = inject(AuthApiService);
  private readonly cartStore = inject(CartStore);

  protected readonly loggingOut = signal(false);
  protected readonly logoutError = signal(false);

  protected onLogout(): void {
    this.loggingOut.set(true);
    this.logoutError.set(false);
    this.authApi.logout().subscribe({
      next: () => {
        this.loggingOut.set(false);
        this.session.clearSession();
        this.cartStore.reset();
      },
      error: () => {
        this.loggingOut.set(false);
        this.logoutError.set(true);
      },
    });
  }
}
