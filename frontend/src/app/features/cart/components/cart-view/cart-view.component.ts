import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { CartStore } from '../../../../core/cart/cart-store';
import { LiveAnnouncerService } from '../../../../shared/a11y/live-announcer.service';
import { EmptyStateComponent } from '../../../../shared/ui/empty-state/empty-state.component';
import { ErrorRetryPanelComponent } from '../../../../shared/ui/error-retry-panel/error-retry-panel.component';
import { PriceComponent } from '../../../../shared/ui/price/price.component';
import { SkeletonComponent } from '../../../../shared/ui/skeleton/skeleton.component';
import { SkeletonGroupComponent } from '../../../../shared/ui/skeleton/skeleton-group.component';
import { CartLineItemComponent } from '../cart-line-item/cart-line-item.component';

/** How long the ST-204 AC-5/AC-6 "your cart changed" banner stays before auto-dismissing —
 * placeholder duration (no motion spec this slice), per component-specs-cart.md §6. */
const NOTICE_AUTO_DISMISS_MS = 4000;

/**
 * §5 CartView — ST-203 (loading/empty/error/populated + unavailable-line), ST-204 (quantity, via
 * `CartLineItemComponent`), ST-205 (remove, via `CartLineItemComponent`). Reads `CartStore`
 * directly (ADR-0007) — never calls `CartApiService`/`HttpClient` itself. The 404-vs-empty-cart
 * duality is already collapsed inside `CartStore.load()`; this component only ever sees
 * `status()`/`items()`/`subtotal()`, never a raw response shape (ADR-0007 decision 5).
 */
@Component({
  selector: 'app-cart-view',
  standalone: true,
  imports: [
    EmptyStateComponent,
    ErrorRetryPanelComponent,
    SkeletonComponent,
    SkeletonGroupComponent,
    PriceComponent,
    CartLineItemComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-5xl px-[var(--spacing-inline-md)] py-[var(--spacing-stack-md)]">
      <h1 #heading tabindex="-1" class="text-display text-on-surface outline-none">Your cart</h1>

      @if (notice(); as message) {
        <div
          role="status"
          class="mt-[var(--spacing-stack-sm)] animate-pop-in rounded-md border border-outline bg-surface-elevated p-[var(--spacing-stack-sm)] text-body text-on-surface shadow-sm"
          data-testid="cart-notice"
        >
          {{ message }}
        </div>
      }

      @if (isLoading()) {
        <app-skeleton-group label="Loading your cart…">
          <div class="mt-[var(--spacing-stack-md)] flex flex-col gap-[var(--spacing-stack-sm)]" data-testid="cart-loading-skeleton">
            @for (i of skeletonRows; track i) {
              <div class="flex items-center gap-[var(--spacing-inline-md)]">
                <app-skeleton variant="text-line" />
                <app-skeleton variant="price-line" />
                <app-skeleton variant="text-line" width="88px" />
                <app-skeleton variant="price-line" />
              </div>
            }
            <app-skeleton variant="price-line" width="120px" />
          </div>
        </app-skeleton-group>
      } @else if (isError()) {
        <div class="mt-[var(--spacing-stack-md)]">
          <app-error-retry-panel
            density="full"
            [message]="errorMessage()"
            testId="cart-view-retry"
            (retry)="cartStore.load()"
          />
        </div>
      } @else if (cartStore.isEmpty()) {
        <div class="mt-[var(--spacing-stack-md)]">
          <app-empty-state
            title="Your cart is empty"
            body="Looks like you haven't added anything yet."
            actionLabel="Browse products"
            testId="cart-empty-browse"
            (action)="browseProducts()"
          />
        </div>
      } @else {
        <div class="mt-[var(--spacing-stack-md)] rounded-md border border-outline bg-surface-elevated p-[var(--spacing-stack-sm)] shadow-sm">
          <div class="overflow-x-auto">
            <table class="w-full border-collapse max-md:block" data-testid="cart-table">
              <caption class="sr-only">Cart items</caption>
              <thead class="max-md:hidden">
                <tr>
                  <th scope="col" class="p-[var(--spacing-stack-sm)] text-left text-body-sm font-semibold uppercase tracking-wide text-on-surface-muted">Product</th>
                  <th scope="col" class="p-[var(--spacing-stack-sm)] text-left text-body-sm font-semibold uppercase tracking-wide text-on-surface-muted">Unit price</th>
                  <th scope="col" class="p-[var(--spacing-stack-sm)] text-left text-body-sm font-semibold uppercase tracking-wide text-on-surface-muted">Quantity</th>
                  <th scope="col" class="p-[var(--spacing-stack-sm)] text-left text-body-sm font-semibold uppercase tracking-wide text-on-surface-muted">Line total</th>
                  <th scope="col" class="sr-only">Remove</th>
                </tr>
              </thead>
              <tbody class="max-md:block">
                @for (line of cartStore.items(); track line.productId) {
                  <tr app-cart-line-item [line]="line" (notice)="onLineNotice($event)" (removed)="onLineRemoved($event)"></tr>
                }
              </tbody>
            </table>
          </div>

          <div class="mt-[var(--spacing-stack-sm)] flex flex-col items-end gap-[var(--spacing-inline-xs)] border-t border-outline pt-[var(--spacing-stack-sm)]">
            <div class="flex items-center gap-[var(--spacing-inline-sm)]">
              <span class="text-body text-on-surface">Subtotal</span>
              @if (cartStore.subtotal(); as subtotal) {
                <app-price [amount]="subtotal.amount" [currency]="subtotal.currency" />
              }
            </div>
            <p class="text-body-sm text-on-surface-muted">Final total calculated at checkout.</p>
          </div>
        </div>
      }
    </div>
  `,
})
export class CartViewComponent {
  protected readonly cartStore = inject(CartStore);
  private readonly liveAnnouncer = inject(LiveAnnouncerService);
  private readonly router = inject(Router);
  private readonly elementRef: ElementRef<HTMLElement> = inject(ElementRef);

  protected readonly skeletonRows = [0, 1, 2];
  protected readonly notice = signal<string | null>(null);
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly isLoading = computed(
    () => this.cartStore.status() === 'loading' || this.cartStore.status() === 'idle',
  );
  protected readonly isError = computed(() => this.cartStore.status() === 'error');
  protected readonly errorMessage = computed(
    () => this.cartStore.loadError()?.detail ?? 'Something went wrong. Please try again.',
  );

  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  constructor() {
    afterNextRender(() => this.heading()?.nativeElement.focus());
    // Defensive: CartBootstrapService already fires load() at app start (ADR-0007), but a
    // direct/deep-link navigation to /cart in a context where bootstrap hasn't run (e.g. a test
    // harness) should still populate the view rather than sit on 'idle' forever. Single-flight
    // inside CartStore means this never duplicates an in-flight bootstrap call.
    if (this.cartStore.status() === 'idle') {
      this.cartStore.load();
    }
  }

  protected onLineNotice(message: string): void {
    clearTimeout(this.noticeTimer);
    this.notice.set(message);
    this.liveAnnouncer.announce(message);
    this.noticeTimer = setTimeout(() => this.notice.set(null), NOTICE_AUTO_DISMISS_MS);
  }

  /** component-specs-cart.md §7 focus management: after a resolved removal, move focus to the
   * Remove control of the row now occupying the removed row's position (next line, or previous if
   * none), or — if the cart is now empty — to the EmptyState heading. Runs on a microtask so the
   * DOM has settled after the `items()` write. */
  protected onLineRemoved(event: { productId: string; indexBeforeRemoval: number }): void {
    queueMicrotask(() => {
      const root = this.elementRef.nativeElement;
      const remainingRemoveButtons = Array.from(
        root.querySelectorAll<HTMLButtonElement>('[data-testid^="cart-remove-line-"]'),
      );
      if (remainingRemoveButtons.length > 0) {
        const targetIndex = Math.min(event.indexBeforeRemoval, remainingRemoveButtons.length - 1);
        remainingRemoveButtons[Math.max(0, targetIndex)].focus();
        return;
      }
      root.querySelector<HTMLElement>('h2')?.focus();
    });
  }

  protected browseProducts(): void {
    this.router.navigate(['/catalog']);
  }
}
