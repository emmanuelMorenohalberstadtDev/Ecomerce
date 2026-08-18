import { Injectable, inject } from '@angular/core';
import { AuthRefreshCoordinator } from './auth-refresh-coordinator';

/**
 * ADR-0006: fires the session-restoration probe exactly once at app start, via an
 * `ENVIRONMENT_INITIALIZER` registered in `app.config.ts`. `restoreSession()` is synchronous
 * (`() => void`) and never awaited by its caller — it starts `POST /auth/refresh` (through the
 * single-flight coordinator) and returns immediately, so the root component and first route
 * render in `SessionStore`'s default guest state without delay (ST-108 AC-3, AC-5). On 200 the
 * coordinator populates `SessionStore` and the header (component-specs-storefront-entry.md §8)
 * swaps in place with no loading indicator. On any non-200 outcome, the store simply stays guest
 * — not surfaced as an error (ST-108 AC-2, AC-4).
 */
@Injectable({ providedIn: 'root' })
export class SessionBootstrapService {
  private readonly coordinator = inject(AuthRefreshCoordinator);

  restoreSession(): void {
    this.coordinator.refresh().subscribe({
      // Success already handled inside the coordinator (populates SessionStore).
      // Failure is the expected "not logged in" case — nothing to do, nothing to log.
      error: () => undefined,
    });
  }
}
