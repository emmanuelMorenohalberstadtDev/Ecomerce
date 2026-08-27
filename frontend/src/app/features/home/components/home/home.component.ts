import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { CategoryApiService } from '../../../catalog/services/category-api.service';
import { ProductApiService } from '../../../catalog/services/product-api.service';
import { FeaturedCarouselComponent } from '../../../catalog/components/featured-carousel/featured-carousel.component';
import { BrandIconComponent, type BrandIconName } from '../../../../shared/ui/brand-icon/brand-icon.component';

const FEATURED_COUNT = 8;

/**
 * HALBERSTADT home — the brand's campaign moment, deliberately separate from `/catalog` (the
 * filterable shopping grid, unchanged). Reads the same `CategoryApiService`/`ProductApiService`
 * every other catalog view already uses — no new backend surface, no fabricated categories: the
 * "Explorar categoría" tiles are the real top-level categories, and the featured strip is the
 * real first page of products, exactly like `ProductListComponent`'s own featured carousel.
 *
 * Typographic hero by design, not a stock photo standing in for a campaign shoot the brand
 * doesn't have — an oversized, low-opacity isotype watermark plus the wordmark reads as a real
 * fashion-house title card rather than a generic "hero banner with photo" template.
 */
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, FeaturedCarouselComponent, BrandIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- HERO -->
    <section class="relative flex min-h-[100svh] items-center justify-center overflow-hidden bg-brand text-on-brand">
      <img
        src="assets/brand/halberstadt-mark.svg"
        alt=""
        aria-hidden="true"
        class="pointer-events-none absolute -right-24 -top-24 h-[70vh] w-auto opacity-[0.07] sm:h-[90vh]"
      />
      <div class="relative z-10 mx-auto flex max-w-3xl animate-fade-in-up flex-col items-center px-[var(--spacing-inline-lg)] text-center">
        <p class="text-body-sm uppercase tracking-[0.3em] text-accent-gold">
          Precisión alemana &middot; Pasión argentina
        </p>
        <h1 class="mt-[var(--spacing-stack-sm)] text-display text-on-brand">HALBERSTADT</h1>
        <div class="mt-[var(--spacing-stack-sm)] flex items-center gap-[var(--spacing-inline-sm)]">
          <span class="rule-gold"></span>
          <p class="text-body uppercase tracking-[0.25em] text-on-brand/85">Herencia. Precisión. Pasión.</p>
          <span class="rule-gold"></span>
        </div>
        <p class="mt-[var(--spacing-stack-md)] max-w-[46ch] text-body-lg text-on-brand/70">
          De la disciplina alemana heredamos la precisión. De la pasión argentina, la fuerza para
          crear algo único.
        </p>
        <a
          routerLink="/catalog"
          data-testid="home-hero-cta"
          class="mt-[var(--spacing-stack-lg)] inline-flex min-h-[44px] items-center justify-center border border-accent-gold px-8 text-body font-medium uppercase tracking-[0.12em] text-on-brand transition-colors duration-[var(--duration-base)] ease-[var(--ease-standard)] hover:bg-accent-gold hover:text-on-accent-gold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]"
        >
          Explorar colección
        </a>
      </div>
    </section>

    <!-- NUESTRA ESENCIA -->
    <section class="bg-brand-mesh">
      <div class="mx-auto grid max-w-6xl gap-[var(--spacing-stack-lg)] px-[var(--spacing-inline-lg)] py-[var(--spacing-stack-2xl)] md:grid-cols-2 md:gap-[var(--spacing-stack-xl)]">
        <div>
          <p class="text-body-sm uppercase tracking-[0.2em] text-accent-gold">Identidad</p>
          <h2 class="mt-[var(--spacing-stack-xs)] text-h2 text-on-surface">Nuestra esencia</h2>
          <p class="mt-[var(--spacing-stack-md)] max-w-[48ch] text-body-lg text-on-surface-muted">
            HALBERSTADT nace en Córdoba, inspirada en la herencia alemana que forma parte de
            nuestra historia, nuestra arquitectura y nuestra forma de construir futuro.
          </p>
          <p class="mt-[var(--spacing-stack-sm)] max-w-[48ch] text-body-lg text-on-surface">
            De la disciplina alemana heredamos la precisión. De la pasión argentina, la fuerza para
            crear algo único.
          </p>
          <div class="mt-[var(--spacing-stack-md)] flex items-center gap-[var(--spacing-inline-sm)]">
            <span class="rule-gold"></span>
            <p class="text-body-sm uppercase tracking-[0.2em] text-on-surface-muted">
              Diseño. Calidad. Herencia.
            </p>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-[var(--spacing-stack-md)]">
          @for (pillar of pillars; track pillar.label) {
            <div class="border border-outline bg-surface p-[var(--spacing-stack-md)] text-center">
              <app-brand-icon [name]="pillar.icon" [size]="26" class="mx-auto text-accent-gold" />
              <p class="mt-[var(--spacing-inline-sm)] text-body-sm uppercase tracking-[0.1em] text-on-surface">
                {{ pillar.label }}
              </p>
            </div>
          }
        </div>
      </div>
    </section>

    <!-- CATEGORÍAS -->
    @if (topCategories().length > 0) {
      <section class="mx-auto max-w-6xl px-[var(--spacing-inline-lg)] py-[var(--spacing-stack-2xl)]">
        <div class="flex items-baseline justify-between">
          <h2 class="text-h2 text-on-surface">Explorar por categoría</h2>
          <a routerLink="/catalog" class="text-body-sm uppercase tracking-[0.1em] text-on-surface-muted hover:text-brand">Ver todo</a>
        </div>
        <div class="mt-[var(--spacing-stack-md)] grid gap-[var(--spacing-stack-sm)] sm:grid-cols-2 lg:grid-cols-3">
          @for (category of topCategories(); track category.id; let i = $index) {
            <a
              [routerLink]="['/catalog']"
              [queryParams]="{ category: category.id }"
              class="group flex items-center justify-between border border-outline p-[var(--spacing-stack-lg)] transition-colors duration-[var(--duration-base)] ease-[var(--ease-standard)] hover:border-brand"
            >
              <span>
                <span class="text-body-sm text-on-surface-muted">{{ pad(i + 1) }}</span>
                <span class="mt-[var(--spacing-inline-xs)] block text-h3 uppercase text-on-surface">{{ category.name }}</span>
              </span>
              <span aria-hidden="true" class="text-accent-gold opacity-0 transition-opacity duration-[var(--duration-base)] group-hover:opacity-100">&#8594;</span>
            </a>
          }
        </div>
      </section>
    }

    <!-- DESTACADOS -->
    @if (featuredProducts(); as products) {
      <section class="mx-auto max-w-6xl px-[var(--spacing-inline-lg)] pb-[var(--spacing-stack-2xl)]">
        <app-featured-carousel [products]="products" />
      </section>
    }

    <!-- CIERRE -->
    <section class="bg-brand py-[var(--spacing-stack-xl)] text-center text-on-brand">
      <p class="text-h3 uppercase tracking-[0.1em]">Raíces que construyen estilo</p>
      <a
        routerLink="/catalog"
        class="mt-[var(--spacing-stack-sm)] inline-block text-body-sm uppercase tracking-[0.15em] text-accent-gold hover:underline"
      >
        Explorar colección
      </a>
    </section>
  `,
})
export class HomeComponent {
  private readonly categoryApi = inject(CategoryApiService);
  private readonly productApi = inject(ProductApiService);

  protected readonly pillars: { icon: BrandIconName; label: string }[] = [
    { icon: 'mountains', label: 'Montañas' },
    { icon: 'architecture', label: 'Arquitectura' },
    { icon: 'wheat', label: 'Herencia' },
    { icon: 'river', label: 'Río · Flujo' },
  ];

  private readonly categoriesResource = rxResource({ stream: () => this.categoryApi.list() });
  protected readonly topCategories = computed(
    () => this.categoriesResource.value()?.content.filter((c) => c.parentId === null) ?? [],
  );

  private readonly productsResource = rxResource({ stream: () => this.productApi.list({ page: 0 }) });
  protected readonly featuredProducts = computed(() => {
    const content = this.productsResource.value()?.content;
    return content && content.length > 0 ? content.slice(0, FEATURED_COUNT) : undefined;
  });

  protected pad(n: number): string {
    return String(n).padStart(2, '0');
  }
}
