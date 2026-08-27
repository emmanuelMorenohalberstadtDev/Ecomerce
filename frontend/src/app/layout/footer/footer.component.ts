import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LogoComponent } from '../../shared/ui/logo/logo.component';
import { BrandIconComponent, type BrandIconName } from '../../shared/ui/brand-icon/brand-icon.component';

/**
 * HALBERSTADT footer — the brand mark, the "Sello Herencia" seal copy (Córdoba · Alemania /
 * RAÍCES QUE CONSTRUYEN ESTILO), and the four "Aplicaciones" values from the Brand Identity
 * Board, alongside real navigation (catalog, cart, account) rather than placeholder link columns.
 * Dark (brand-black) to match the header — the two bracket every page in the same surface.
 */
@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink, LogoComponent, BrandIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="bg-brand text-on-brand">
      <div class="mx-auto max-w-7xl px-[var(--spacing-inline-lg)] py-[var(--spacing-stack-xl)]">
        <div class="grid gap-[var(--spacing-stack-lg)] md:grid-cols-3">
          <div>
            <app-logo size="sm" />
            <p class="mt-[var(--spacing-stack-sm)] max-w-[28ch] text-body-sm text-on-brand/70">
              De la disciplina alemana heredamos la precisión. De la pasión argentina, la fuerza
              para crear algo único.
            </p>
            <p class="mt-[var(--spacing-stack-sm)] text-body-sm uppercase tracking-[0.12em] text-accent-gold">
              Raíces que construyen estilo
            </p>
          </div>

          <nav aria-label="Footer" class="flex flex-col gap-[var(--spacing-stack-xs)]">
            <p class="text-body-sm uppercase tracking-[0.14em] text-on-brand/50">Tienda</p>
            <a routerLink="/catalog" class="text-body-sm text-on-brand/85 transition-colors duration-[var(--duration-fast)] hover:text-accent-gold">Colección</a>
            <a routerLink="/wishlist" class="text-body-sm text-on-brand/85 transition-colors duration-[var(--duration-fast)] hover:text-accent-gold">Wishlist</a>
            <a routerLink="/cart" class="text-body-sm text-on-brand/85 transition-colors duration-[var(--duration-fast)] hover:text-accent-gold">Carrito</a>
            <a routerLink="/auth/login" class="text-body-sm text-on-brand/85 transition-colors duration-[var(--duration-fast)] hover:text-accent-gold">Mi cuenta</a>
          </nav>

          <div>
            <p class="text-body-sm uppercase tracking-[0.14em] text-on-brand/50">Herencia</p>
            <p class="mt-[var(--spacing-stack-xs)] text-body-sm text-on-brand/85">Córdoba · Alemania</p>
            <p class="text-body-sm text-on-brand/85">EST. 2024</p>
          </div>
        </div>

        <div class="mt-[var(--spacing-stack-lg)] flex flex-col gap-[var(--spacing-stack-sm)] border-t border-on-brand/15 pt-[var(--spacing-stack-md)] text-body-sm text-on-brand/60 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          @for (value of values; track value.label) {
            <span class="inline-flex items-center gap-[var(--spacing-inline-xs)]">
              <app-brand-icon [name]="value.icon" [size]="16" />
              {{ value.label }}
            </span>
          }
        </div>

        <p class="mt-[var(--spacing-stack-sm)] text-body-sm text-on-brand/40">
          &copy; {{ year }} HALBERSTADT
        </p>
      </div>
    </footer>
  `,
})
export class FooterComponent {
  protected readonly year = new Date().getFullYear();

  protected readonly values: { icon: BrandIconName; label: string }[] = [
    { icon: 'crown', label: 'Calidad premium' },
    { icon: 'emblem', label: 'Diseño atemporal' },
    { icon: 'wheat', label: 'Producción responsable' },
    { icon: 'heart', label: 'Orgullo de nuestra tierra' },
  ];
}
