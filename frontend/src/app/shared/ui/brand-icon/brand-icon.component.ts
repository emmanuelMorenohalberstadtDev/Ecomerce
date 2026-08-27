import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type BrandIconName = 'mountains' | 'architecture' | 'wheat' | 'river' | 'crown' | 'heart' | 'emblem';

/**
 * Thin-hairline brand iconography, redrawn from the Brand Identity Board's "Iconografía" and
 * "Aplicaciones" panels (montañas / arquitectura / herencia / río·flujo, plus crown/heart for the
 * values bar) — single-stroke `currentColor` line art, not filled glyphs, so it reads as the
 * board's gold hairline style rather than colorful platform emoji (the board never uses filled
 * color icons). Inherits color from an ancestor's text color class (e.g. `text-accent-gold`).
 */
const PATHS: Record<BrandIconName, string> = {
  mountains: 'M2 19h20L15 7l-4 6-3-4-6 10z',
  architecture: 'M12 3v2M9.5 6.5h5l-1 2h-3l-1-2zM10.5 8.5h3V19h-3zM6 19h12',
  wheat:
    'M12 20V8M12 8c-1.8-1-2.8-2.8-2-5.2 2.6 1 3.5 2.8 2 5.2zM12 8c1.8-1 2.8-2.8 2-5.2-2.6 1-3.5 2.8-2 5.2zM12 13c-1.8-1-2.8-2.8-2-5.2M12 13c1.8-1 2.8-2.8 2-5.2',
  river: 'M2 10c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 16c2-2 4-2 6 0s4 2 6 0 4-2 6 0',
  crown: 'M4 18h16l-1.5-9-4 4-2.5-6-2.5 6-4-4L4 18z',
  heart:
    'M12 20s-7-4.35-9.5-8.5C.8 8 2 4.5 5.5 4c2-.3 3.7.8 4.5 2.3C10.8 4.8 12.5 3.7 14.5 4 18 4.5 19.2 8 17.5 11.5 15 15.65 12 20 12 20z',
  emblem: 'M6 4v16M18 4v16M6 12h12',
};

@Component({
  selector: 'app-brand-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.25"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path [attr.d]="path()" />
    </svg>
  `,
})
export class BrandIconComponent {
  readonly name = input.required<BrandIconName>();
  readonly size = input<number>(28);

  protected readonly path = computed(() => PATHS[this.name()]);
}
