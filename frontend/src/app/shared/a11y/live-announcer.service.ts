import { Injectable, signal } from '@angular/core';

/**
 * One shared polite live-region utility for the whole shell (per §2.4/§4/§5's a11y notes: "keep
 * one live-region utility in the shell"), rendered once in `AppComponent`. Pagination, search
 * result counts, and category-filter changes all announce through this single instance instead of
 * each owning a competing live region.
 */
@Injectable({ providedIn: 'root' })
export class LiveAnnouncerService {
  readonly message = signal('');

  /** Clears first so a repeated identical message is still re-announced by assistive tech. */
  announce(text: string): void {
    this.message.set('');
    queueMicrotask(() => this.message.set(text));
  }
}
