import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LiveAnnouncerService } from './shared/a11y/live-announcer.service';
import { HeaderComponent } from './layout/header/header.component';

/**
 * Root shell: header (session-aware, ST-108) + the one shared polite live region (§2.4/§4/§5 a11y
 * notes) + the routed view. No footer — nothing in this epic's scope specifies footer content
 * (YAGNI: not building an unspec'd surface).
 */
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, HeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-header />
    <div class="sr-only" role="status" aria-live="polite">{{ liveAnnouncer.message() }}</div>
    <main>
      <router-outlet />
    </main>
  `,
})
export class AppComponent {
  protected readonly liveAnnouncer = inject(LiveAnnouncerService);
}
