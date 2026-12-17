import { ChangeDetectionStrategy, Component, HostListener, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { filter, map, startWith } from 'rxjs';
import { AuthApiService } from '../../core/auth/auth-api.service';
import { SessionStore } from '../../core/auth/session-store';
import { CartStore } from '../../core/cart/cart-store';
import { WishlistStore } from '../../shared/wishlist/wishlist.store';
import { CategoryApiService } from '../../features/catalog/services/category-api.service';
import { LogoComponent } from '../../shared/ui/logo/logo.component';
import { CartBadgeComponent } from './cart-badge/cart-badge.component';

/**
 * HALBERSTADT header — a dark (brand-black) surface, per the Brand Identity Board's dominant
 * black aesthetic, rather than the light gray bar it replaces. Session-aware exactly as before
 * (guest state renders at first paint always, ADR-0006; logout never optimistically flips to
 * guest, ST-107 AC-3; `CartStore.reset()` on logout so a shared device never leaks the previous
 * account's cart) — only the visual language changed.
 *
 * On the home route, the header starts transparent (an overlay on the hero image, so the hero
 * reads as a full-bleed campaign moment) and gains its solid black fill once the page scrolls
 * past the hero — everywhere else it is always solid. Nav categories are the real top-level
 * (`parentId === null`) categories from `CategoryApiService`, linking into the existing
 * `/catalog?category=` filter — never fabricated "Hombres/Mujeres/Sale" links the catalog has no
 * data to back.
 */
@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, CartBadgeComponent, LogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header
      data-testid="app-header"
      class="fixed inset-x-0 top-0 z-40 transition-colors duration-[var(--duration-base)] ease-[var(--ease-standard)]"
      [class.bg-brand]="isSolid()"
      [class.bg-transparent]="!isSolid()"
    >
      <div class="mx-auto flex max-w-7xl items-center justify-between gap-[var(--spacing-inline-sm)] px-[var(--spacing-inline-md)] py-[var(--spacing-stack-sm)] text-on-brand sm:gap-[var(--spacing-inline-md)] sm:px-[var(--spacing-inline-lg)]">
        <!-- shrink-0: the wordmark never gets squeezed under the right-hand links on narrow phones -->
        <app-logo size="sm" class="shrink-0" />

        <nav aria-label="Main" class="hidden items-center gap-[var(--spacing-inline-lg)] lg:flex">
          <a
            routerLink="/catalog"
            class="text-body-sm uppercase tracking-[0.1em] text-on-brand/90 transition-colors duration-[var(--duration-fast)] hover:text-accent-gold"
          >
            Colección
          </a>
          @for (category of topCategories(); track category.id) {
            <a
              [routerLink]="['/catalog']"
              [queryParams]="{ category: category.id }"
              class="text-body-sm uppercase tracking-[0.1em] text-on-brand/90 transition-colors duration-[var(--duration-fast)] hover:text-accent-gold"
            >
              {{ category.name }}
            </a>
          }
        </nav>

        <div class="flex items-center gap-[var(--spacing-inline-sm)] sm:gap-[var(--spacing-inline-md)]">
          <a
            routerLink="/catalog"
            aria-label="Search products"
            class="hidden text-on-brand/90 transition-colors duration-[var(--duration-fast)] hover:text-accent-gold sm:inline-flex"
          >
            <span aria-hidden="true">&#9906;</span>
          </a>

          <a
            routerLink="/wishlist"
            data-testid="header-wishlist-link"
            [attr.aria-label]="'Wishlist, ' + wishlist.count() + ' saved'"
            class="hidden items-center gap-1 text-on-brand/90 transition-colors duration-[var(--duration-fast)] hover:text-accent-gold sm:inline-flex"
          >
            <span aria-hidden="true">&#9825;</span>
            @if (wishlist.count() > 0) {
              <span aria-hidden="true" class="text-body-sm">{{ wishlist.count() }}</span>
            }
          </a>

          <span class="text-on-brand">
            <app-cart-badge />
          </span>

          @if (session.isAuthenticated()) {
            <button
              type="button"
              data-testid="header-logout-button"
              [disabled]="loggingOut()"
              class="text-body-sm uppercase tracking-[0.1em] text-on-brand/90 transition-colors duration-[var(--duration-fast)] hover:text-accent-gold disabled:opacity-50"
              (click)="onLogout()"
            >
              {{ loggingOut() ? 'Log out…' : 'Log out' }}
            </button>
          } @else {
            <a
              routerLink="/auth/login"
              data-testid="header-login-link"
              aria-label="Account"
              class="inline-flex items-center text-body-sm uppercase tracking-[0.1em] text-on-brand/90 transition-colors duration-[var(--duration-fast)] hover:text-accent-gold"
            >
              <!-- Under 360px there's no room for the word next to the wordmark + Cart: icon only. -->
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="h-5 w-5 min-[360px]:hidden">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" />
              </svg>
              <span aria-hidden="true" class="max-[359px]:hidden">Account</span>
            </a>
          }
        </div>
      </div>

      @if (session.isAuthenticated() && session.email(); as email) {
        <div class="mx-auto hidden max-w-7xl px-[var(--spacing-inline-lg)] pb-[var(--spacing-inline-xs)] text-right text-body-sm text-on-brand/70 sm:block">
          <span [title]="email" data-testid="header-user-email">{{ email }}</span>
        </div>
      }
      @if (logoutError()) {
        <div class="mx-auto max-w-7xl px-[var(--spacing-inline-lg)] pb-[var(--spacing-inline-xs)] text-right">
          <span class="text-body-sm text-danger" role="alert" data-testid="header-logout-error">
            Couldn't log out — try again.
          </span>
        </div>
      }
    </header>
    <!-- Spacer so fixed-position header never overlaps the routed content below it, except on the
         home route where the hero is deliberately designed to sit behind the transparent header. -->
    @if (!isHome()) {
      <div class="h-[72px]" aria-hidden="true"></div>
    }
  `,
})
export class HeaderComponent {
  protected readonly session = inject(SessionStore);
  protected readonly wishlist = inject(WishlistStore);
  private readonly authApi = inject(AuthApiService);
  private readonly cartStore = inject(CartStore);
  private readonly categoryApi = inject(CategoryApiService);
  private readonly router = inject(Router);

  protected readonly loggingOut = signal(false);
  protected readonly logoutError = signal(false);

  private readonly categoriesResource = rxResource({ stream: () => this.categoryApi.list() });
  protected readonly topCategories = computed(
    () => this.categoriesResource.value()?.content.filter((c) => c.parentId === null) ?? [],
  );

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );
  protected readonly isHome = computed(() => this.currentUrl() === '/' || this.currentUrl() === '');

  private readonly scrolled = signal(typeof window === 'undefined' ? true : window.scrollY > 40);
  protected readonly isSolid = computed(() => !this.isHome() || this.scrolled());

  @HostListener('window:scroll')
  protected onWindowScroll(): void {
    this.scrolled.set(window.scrollY > 40);
  }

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
