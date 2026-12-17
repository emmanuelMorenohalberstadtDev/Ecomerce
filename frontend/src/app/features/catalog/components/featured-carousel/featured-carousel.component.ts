import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { ProductCardComponent } from '../product-card/product-card.component';
import type { Product } from '../../models/product.model';

/**
 * Featured-products strip shown above the grid on the unfiltered first page of `/catalog`
 * (`ProductListComponent` decides when — this component only renders what it's given). Reuses
 * `ProductCardComponent` as-is for every item, so a featured card looks and behaves identically
 * to a grid card (same Add to cart, same hover/3D treatment) — this is a layout/navigation
 * wrapper, not a second visual language. No "featured" flag exists in the catalog API; the
 * caller passes the first N products of the already-loaded page, so this never issues its own
 * request.
 *
 * CSS scroll-snap does the actual scrolling — the prev/next buttons are a convenience over native
 * scroll (`scrollBy`), never a replacement for it: trackpad/touch swipe and keyboard arrow-scroll
 * on the focused `role="region"` track work regardless of whether JS has run.
 *
 * The track is `relative` on purpose: `overflow-x-auto` only clips absolutely-positioned
 * descendants whose containing block is inside it. Without it, every card's `.sr-only` price
 * label resolves against the initial containing block, escapes the scroller, and widens the whole
 * document — mobile browsers then zoom the page out instead of fitting it to the screen.
 */
@Component({
  selector: 'app-featured-carousel',
  standalone: true,
  imports: [ProductCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-label="Featured products">
      <div class="flex items-center justify-between">
        <h2 class="text-h3 text-on-surface">Featured</h2>
        <div class="flex gap-[var(--spacing-inline-xs)]">
          <button
            type="button"
            aria-label="Scroll featured products left"
            data-testid="featured-carousel-prev"
            [disabled]="!canScrollLeft()"
            class="flex h-10 w-10 items-center justify-center rounded-full border border-outline bg-surface text-on-surface shadow-sm transition-[transform,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:-translate-y-0.5 hover:shadow-md active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] disabled:pointer-events-none disabled:opacity-40"
            (click)="scrollByPage(-1)"
          >
            <span aria-hidden="true">&#8592;</span>
          </button>
          <button
            type="button"
            aria-label="Scroll featured products right"
            data-testid="featured-carousel-next"
            [disabled]="!canScrollRight()"
            class="flex h-10 w-10 items-center justify-center rounded-full border border-outline bg-surface text-on-surface shadow-sm transition-[transform,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:-translate-y-0.5 hover:shadow-md active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] disabled:pointer-events-none disabled:opacity-40"
            (click)="scrollByPage(1)"
          >
            <span aria-hidden="true">&#8594;</span>
          </button>
        </div>
      </div>

      <div
        #track
        role="region"
        aria-label="Featured products, scrollable"
        tabindex="0"
        data-testid="featured-carousel-track"
        class="relative mt-[var(--spacing-stack-sm)] flex snap-x snap-mandatory gap-[var(--spacing-inline-md)] overflow-x-auto scroll-smooth pb-[var(--spacing-inline-xs)] pt-[var(--spacing-inline-xs)] [scrollbar-width:none] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] [&::-webkit-scrollbar]:hidden"
        (scroll)="onScroll()"
      >
        @for (product of products(); track product.id; let i = $index) {
          <div class="w-64 shrink-0 snap-start md:w-72">
            <app-product-card [product]="product" [priority]="i === 0" />
          </div>
        }
      </div>
    </section>
  `,
})
export class FeaturedCarouselComponent {
  readonly products = input.required<readonly Product[]>();

  private readonly track = viewChild.required<ElementRef<HTMLDivElement>>('track');

  protected readonly canScrollLeft = signal(false);
  protected readonly canScrollRight = signal(false);

  constructor() {
    afterNextRender(() => this.onScroll());
  }

  protected onScroll(): void {
    const el = this.track().nativeElement;
    const maxScrollLeft = el.scrollWidth - el.clientWidth;
    this.canScrollLeft.set(el.scrollLeft > 4);
    this.canScrollRight.set(el.scrollLeft < maxScrollLeft - 4);
  }

  protected scrollByPage(direction: 1 | -1): void {
    const el = this.track().nativeElement;
    const amount = Math.round(el.clientWidth * 0.9) * direction;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: amount, behavior: reducedMotion ? 'auto' : 'smooth' });
  }
}
