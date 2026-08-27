import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { LiveAnnouncerService } from '../../a11y/live-announcer.service';
import { CartDrawerService } from '../../../core/cart/cart-drawer.service';
import { CartStore } from '../../../core/cart/cart-store';
import { ButtonComponent } from '../button/button.component';
import { ErrorRetryPanelComponent } from '../error-retry-panel/error-retry-panel.component';

type AddToCartState = 'idle' | 'adding' | 'success' | 'capped' | 'unavailable' | 'error';

/** How long the transient Success/Capped messages stay before reverting to the resting "Add to
 * cart" label — motion-designer was not engaged for this slice (design-tokens.md §7); this is a
 * plain placeholder duration, not a motion spec, per component-specs-cart.md §2. */
const TRANSIENT_MESSAGE_MS = 2000;

/**
 * §2 AddToCartButton — shared control used identically by ST-201 (`ProductCardComponent`) and
 * ST-202 (`ProductDetailComponent`). Calls `CartStore.addItem` directly (never `HttpClient`) and
 * switches on the closed `CartMutationOutcome` union — no retry/reload/conflict logic invented
 * here (ADR-0007 decision 4). Every outcome is additionally announced through the shared
 * `aria-live` region, never conveyed by the visual label swap alone.
 */
@Component({
  selector: 'app-add-to-cart-button',
  standalone: true,
  imports: [ButtonComponent, ErrorRetryPanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-[var(--spacing-inline-xs)]">
      <app-button [loading]="state() === 'adding'" [testId]="testId()" (buttonClick)="onAdd()">
        {{ label() }}
      </app-button>

      @if (state() === 'capped') {
        <p
          class="flex animate-pop-in items-center gap-1 text-body-sm text-on-surface-muted"
          data-testid="add-to-cart-capped"
        >
          <span aria-hidden="true">&#8505;</span>
          Maximum quantity reached (99).
        </p>
      }

      @if (state() === 'unavailable') {
        <div class="animate-pop-in" data-testid="add-to-cart-unavailable">
          <app-error-retry-panel
            density="inline"
            [showRetry]="false"
            [message]="productName() + ' is no longer available.'"
          />
        </div>
      }

      @if (state() === 'error') {
        <div class="animate-pop-in" data-testid="add-to-cart-error">
          <app-error-retry-panel
            density="inline"
            message="Couldn't add this item — try again."
            testId="add-to-cart-error-retry"
            (retry)="onAdd()"
          />
        </div>
      }
    </div>
  `,
})
export class AddToCartButtonComponent {
  private readonly cartStore = inject(CartStore);
  private readonly liveAnnouncer = inject(LiveAnnouncerService);
  private readonly cartDrawer = inject(CartDrawerService);

  readonly productId = input.required<string>();
  readonly productName = input.required<string>();
  /** Quantity to add — ST-201's card control always adds 1 (default); ST-202's detail page binds
   * the chosen `QuantityStepper` value. */
  readonly quantity = input<number>(1);
  readonly testId = input<string | undefined>(undefined);

  protected readonly state = signal<AddToCartState>('idle');
  protected readonly label = computed(() => (this.state() === 'success' ? 'Added ✓' : 'Add to cart'));

  private revertTimer: ReturnType<typeof setTimeout> | undefined;

  protected onAdd(): void {
    clearTimeout(this.revertTimer);
    this.state.set('adding');

    this.cartStore.addItem(this.productId(), this.quantity()).subscribe((outcome) => {
      switch (outcome.kind) {
        case 'ok':
          this.state.set('success');
          this.liveAnnouncer.announce(
            `${this.productName()} added to cart. ${this.cartStore.itemCount()} items in cart.`,
          );
          this.cartDrawer.open();
          this.scheduleRevert();
          break;
        case 'capped':
          this.state.set('capped');
          this.liveAnnouncer.announce(`${this.productName()} is already at the maximum quantity of 99.`);
          this.cartDrawer.open();
          this.scheduleRevert();
          break;
        case 'unavailable':
          this.state.set('unavailable');
          this.liveAnnouncer.announce(
            `${this.productName()} could not be added — it's no longer available.`,
          );
          break;
        // 'conflict' and 'lineGone' are not designed outcomes for add-to-cart in
        // component-specs-cart.md §2 (conflict is theoretically reachable per the OpenAPI
        // contract's "409 on any endpoint" note, but no AC in ST-201/ST-202 covers it, and
        // `lineGone` never occurs from `addItem`). Both fall back to the generic service-error
        // treatment as the safest defensive default — flagged in the task report, not silently
        // invented as a distinct visual.
        case 'conflict':
        case 'lineGone':
        case 'error':
        default:
          this.state.set('error');
          this.liveAnnouncer.announce(`Couldn't add ${this.productName()} to your cart. Try again.`);
          break;
      }
    });
  }

  private scheduleRevert(): void {
    this.revertTimer = setTimeout(() => this.state.set('idle'), TRANSIENT_MESSAGE_MS);
  }
}
