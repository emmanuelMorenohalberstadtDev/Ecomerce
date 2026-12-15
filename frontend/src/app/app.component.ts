import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LiveAnnouncerService } from './shared/a11y/live-announcer.service';
import { MiniCartDrawerComponent } from './features/cart/components/mini-cart-drawer/mini-cart-drawer.component';
import { BrandBackdropComponent } from './layout/brand-backdrop/brand-backdrop.component';
import { FooterComponent } from './layout/footer/footer.component';
import { HeaderComponent } from './layout/header/header.component';

/**
 * Root shell: header (session-aware, ST-108; HALBERSTADT brand pass) + the one shared polite live
 * region (§2.4/§4/§5 a11y notes) + the routed view + the footer + the mini-cart drawer. The
 * drawer is mounted once here (a global singleton, like the header/footer) rather than per-page,
 * so `AddToCartButtonComponent.open()`ing it works identically from anywhere in the app.
 */
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, BrandBackdropComponent, HeaderComponent, FooterComponent, MiniCartDrawerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-dvh flex-col' },
  template: `
    @defer (on idle) {
      <app-brand-backdrop />
    }
    <app-header />
    <div class="sr-only" role="status" aria-live="polite">{{ liveAnnouncer.message() }}</div>
    <main class="min-w-0 flex-1">
      <router-outlet />
    </main>
    <app-footer />
    <app-mini-cart-drawer />
  `,
})
export class AppComponent {
  protected readonly liveAnnouncer = inject(LiveAnnouncerService);
}
