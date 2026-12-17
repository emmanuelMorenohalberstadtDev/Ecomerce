import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

interface SizeClasses {
  readonly mark: string;
  readonly text: string;
}

const SIZES: Record<'sm' | 'md' | 'lg', SizeClasses> = {
  lg: { mark: 'h-16 w-auto', text: 'text-display' },
  md: { mark: 'h-11 w-auto', text: 'text-h2' },
  // Under 360px (small Android phones) the header wordmark steps down so it still fits beside
  // Cart/Account; every other width keeps the full h3 size.
  sm: { mark: 'h-8 w-auto', text: 'text-h3 max-[359px]:text-base max-[359px]:!tracking-[0.08em]' },
};

/**
 * The app's only brand mark — HALBERSTADT's real isotype asset (shield/crown/H/mountains,
 * `assets/brand/halberstadt-mark.svg`, sourced from the Brand Identity Board) paired with the
 * live "HALBERSTADT" wordmark, always linking to the brand story (`/about`) — the header's own
 * "Colección" link already covers "back to the shop floor". One component so the header, footer,
 * and any auth/checkout surface that wants a brand mark render byte-identical markup.
 *
 * The wordmark stays real text (not baked into the image) deliberately: it inherits
 * `--font-display` (Playfair Display) from the global `.text-h2`/`.text-h3`/`.text-display` rule
 * automatically, stays crisp at any size, and remains selectable/accessible — an
 * external-image `<img>` can't apply the host page's webfont to text drawn inside it anyway, so
 * flattening the wordmark into the asset would only lose fidelity, not gain any.
 */
@Component({
  selector: 'app-logo',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a
      routerLink="/about"
      data-testid="app-logo"
      class="inline-flex items-center gap-[var(--spacing-inline-sm)] text-current outline-none transition-opacity duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]"
    >
      <img [class]="classes().mark" src="assets/brand/halberstadt-mark.svg" alt="" aria-hidden="true" />
      <span [class]="classes().text + ' font-semibold uppercase tracking-[0.14em]'">HALBERSTADT</span>
    </a>
  `,
})
export class LogoComponent {
  readonly size = input<'sm' | 'md' | 'lg'>('md');

  protected readonly classes = computed(() => SIZES[this.size()]);
}
