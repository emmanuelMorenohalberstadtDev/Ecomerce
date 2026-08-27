import { ChangeDetectionStrategy, Component, input } from '@angular/core';

let nextUid = 0;

const RING_TEXT = 'CÓRDOBA  ·  ALEMANIA';

/**
 * The "Sello Herencia" circular seal from the Brand Identity Board — the real isotype centered
 * inside a double ring, with "Córdoba · Alemania" curving around the top, rather than the board's
 * own stacked-text approximation this replaced. The ring path is deliberately just the top
 * semicircle (180°→360° through the 12-o'clock point): SVG circular textPaths render glyphs
 * upright while the path travels left-to-right through the top of the circle, but upside-down
 * once it continues under the bottom — so a path that wraps the full circle flips the second half
 * of any longer string. Keeping the arc (and therefore the ring text) short avoids that entirely
 * instead of fighting it with a second, reverse-swept arc for a "correcting" bottom string.
 */
@Component({
  selector: 'app-seal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative mx-auto flex items-center justify-center text-accent-gold" [style.width.px]="size()" [style.height.px]="size()">
      <svg viewBox="0 0 200 200" class="absolute inset-0 h-full w-full" aria-hidden="true">
        <circle cx="100" cy="100" r="94" fill="none" stroke="currentColor" stroke-width="1" />
        <circle cx="100" cy="100" r="60" fill="none" stroke="currentColor" stroke-width="1" />
        <path [attr.id]="pathId" d="M 20 100 A 80 80 0 0 1 180 100" fill="none" />
        <text font-size="11" letter-spacing="1" fill="currentColor" text-anchor="middle" style="font-family: var(--font-sans); text-transform: uppercase">
          <textPath [attr.href]="'#' + pathId" startOffset="50%">{{ ringText }}</textPath>
        </text>
      </svg>
      <img src="assets/brand/halberstadt-mark.svg" alt="" aria-hidden="true" class="relative h-[38%] w-auto" />
    </div>
  `,
})
export class SealComponent {
  readonly size = input<number>(160);

  protected readonly ringText = RING_TEXT;
  protected readonly pathId = `seal-ring-path-${nextUid++}`;
}
