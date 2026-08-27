import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

interface SizeClasses {
  readonly badge: string;
  readonly icon: string;
  readonly text: string;
}

const SIZES: Record<'sm' | 'md', SizeClasses> = {
  md: { badge: 'h-9 w-9', icon: 'h-5 w-5', text: 'text-h2 font-bold' },
  sm: { badge: 'h-7 w-7', icon: 'h-4 w-4', text: 'text-h3 font-bold' },
};

/**
 * The app's only brand mark — an icon badge (brand-gradient square, no external image asset)
 * plus the "Store" wordmark, always linking home. One component so the header and any other
 * surface that wants a brand mark (login/register/cart) render byte-identical markup rather than
 * each hand-rolling their own icon+text pairing.
 */
@Component({
  selector: 'app-logo',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a
      routerLink="/catalog"
      data-testid="app-logo"
      class="inline-flex items-center gap-[--spacing-inline-sm] text-on-surface outline-none transition-transform duration-[--duration-fast] ease-[--ease-standard] hover:scale-[1.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[--color-focus-ring]"
    >
      <span
        aria-hidden="true"
        [class]="'flex shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand to-brand-hover text-on-brand shadow-sm ' + classes().badge"
      >
        <svg
          [class]="classes().icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
          <path d="M3 6h18" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </svg>
      </span>
      <span [class]="classes().text">Store</span>
    </a>
  `,
})
export class LogoComponent {
  readonly size = input<'sm' | 'md'>('md');

  protected readonly classes = computed(() => SIZES[this.size()]);
}
