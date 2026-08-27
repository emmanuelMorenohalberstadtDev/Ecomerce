import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LiveAnnouncerService } from './shared/a11y/live-announcer.service';
import { MiniCartDrawerComponent } from './features/cart/components/mini-cart-drawer/mini-cart-drawer.component';
import { HeaderComponent } from './layout/header/header.component';

/**
 * Root shell: header (session-aware, ST-108) + the one shared polite live region (§2.4/§4/§5 a11y
 * notes) + the routed view + the mini-cart drawer. The drawer is mounted once here (a global
 * singleton, like the header) rather than per-page, so `AddToCartButtonComponent.open()`ing it
 * works identically from the catalog grid, the featured carousel, or the product detail page. No
 * footer — nothing in this epic's scope specifies footer content (YAGNI: not building an
 * unspec'd surface).
 */
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, HeaderComponent, MiniCartDrawerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-header />
    <div class="sr-only" role="status" aria-live="polite">{{ liveAnnouncer.message() }}</div>
    <main>
      <router-outlet />
    </main>
    <app-mini-cart-drawer />
  `,
})
export class AppComponent {
  protected readonly liveAnnouncer = inject(LiveAnnouncerService);
}
