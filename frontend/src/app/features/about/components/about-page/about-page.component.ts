import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BrandIconComponent, type BrandIconName } from '../../../../shared/ui/brand-icon/brand-icon.component';
import { SealComponent } from '../../../../shared/ui/seal/seal.component';

/**
 * "Sobre nosotros" — the brand-story destination the logo links to (site-wide convention here:
 * clicking the mark reads as "who is HALBERSTADT", not "back to the shop floor" — `/catalog`
 * already covers that via the header's own "Colección" link). Reuses the same copy and pillar
 * icons as the Home page's condensed "Nuestra Esencia" strip, expanded into a full narrative —
 * one canonical brand story, not two diverging versions.
 */
@Component({
  selector: 'app-about-page',
  standalone: true,
  imports: [RouterLink, BrandIconComponent, SealComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- HERO -->
    <section class="relative flex min-h-[60svh] items-center justify-center overflow-hidden bg-brand text-on-brand">
      <img
        src="assets/brand/halberstadt-mark.svg"
        alt=""
        aria-hidden="true"
        class="pointer-events-none absolute -left-16 -bottom-24 h-[70vh] w-auto opacity-[0.06] sm:h-[85vh]"
      />
      <div class="relative z-10 mx-auto flex max-w-3xl animate-fade-in-up flex-col items-center px-[var(--spacing-inline-lg)] text-center">
        <p class="text-body-sm uppercase tracking-[0.3em] text-accent-gold">Sobre nosotros</p>
        <h1 class="mt-[var(--spacing-stack-sm)] text-display text-on-brand">HALBERSTADT</h1>
        <div class="mt-[var(--spacing-stack-sm)] flex items-center gap-[var(--spacing-inline-sm)]">
          <span class="rule-gold"></span>
          <p class="text-body uppercase tracking-[0.25em] text-on-brand/85">Herencia. Precisión. Pasión.</p>
          <span class="rule-gold"></span>
        </div>
      </div>
    </section>

    <!-- NUESTRA ESENCIA -->
    <section class="bg-brand-mesh">
      <div class="mx-auto grid max-w-6xl items-center gap-[var(--spacing-stack-xl)] px-[var(--spacing-inline-lg)] py-[var(--spacing-stack-2xl)] lg:grid-cols-2">
        <img
          src="assets/brand/nuestra-esencia.jpg"
          alt="Castillo de piedra al atardecer con la bandera de HALBERSTADT, junto al escudo y el texto de Nuestra esencia"
          width="1199"
          height="1312"
          loading="lazy"
          class="mx-auto h-auto w-full max-w-xl shadow-lg transition-transform duration-[var(--duration-slow)] ease-[var(--ease-standard)] motion-safe:hover:scale-105"
        />
        <div class="text-center transition-transform duration-[var(--duration-slow)] ease-[var(--ease-standard)] motion-safe:hover:scale-105">
          <p class="text-body-sm uppercase tracking-[0.2em] text-accent-gold">Identidad</p>
          <h2 class="mt-[var(--spacing-stack-xs)] text-h2 text-on-surface">Nuestra esencia</h2>
          <p class="mt-[var(--spacing-stack-md)] text-body-lg text-on-surface-muted">
            HALBERSTADT nace en Córdoba, inspirada en la herencia alemana que forma parte de nuestra
            historia, nuestra arquitectura y nuestra forma de construir futuro.
          </p>
          <p class="mt-[var(--spacing-stack-sm)] text-body-lg text-on-surface">
            De la disciplina alemana heredamos la precisión. De la pasión argentina, la fuerza para
            crear algo único.
          </p>
          <p class="mt-[var(--spacing-stack-sm)] text-body-lg text-on-surface-muted">
            Cada prenda combina el rigor de un oficio centenario con la energía de una identidad
            propia — sastrería pensada para durar, hecha con la misma exigencia con la que se
            construye una tradición.
          </p>
          <div class="mt-[var(--spacing-stack-md)] flex items-center justify-center gap-[var(--spacing-inline-sm)]">
            <span class="rule-gold"></span>
            <p class="text-body-sm uppercase tracking-[0.2em] text-on-surface-muted">Diseño. Calidad. Herencia.</p>
            <span class="rule-gold"></span>
          </div>
        </div>
      </div>
    </section>

    <!-- PILARES -->
    <section class="bg-brand-mesh px-[var(--spacing-inline-lg)] py-[var(--spacing-stack-2xl)]">
      <div class="mx-auto grid max-w-5xl grid-cols-2 gap-[var(--spacing-stack-md)] md:grid-cols-4">
        @for (pillar of pillars; track pillar.label) {
          <div class="border border-outline bg-surface p-[var(--spacing-stack-lg)] text-center">
            <app-brand-icon [name]="pillar.icon" [size]="32" class="mx-auto text-accent-gold" />
            <p class="mt-[var(--spacing-inline-sm)] text-body-sm uppercase tracking-[0.1em] text-on-surface">
              {{ pillar.label }}
            </p>
          </div>
        }
      </div>
    </section>

    <!-- SELLO HERENCIA -->
    <section class="bg-brand py-[var(--spacing-stack-2xl)] text-on-brand">
      <div class="mx-auto flex max-w-2xl flex-col items-center px-[var(--spacing-inline-lg)] text-center">
        <app-seal [size]="180" />
        <p class="mt-[var(--spacing-stack-md)] text-h3 uppercase tracking-[0.08em]">Raíces que construyen estilo</p>
        <p class="mt-[var(--spacing-inline-xs)] text-body-sm text-on-brand/70">EST. 2024</p>
      </div>
    </section>

    <!-- VALORES -->
    <section class="bg-brand-mesh px-[var(--spacing-inline-lg)] py-[var(--spacing-stack-xl)]">
      <div class="mx-auto grid max-w-5xl gap-[var(--spacing-stack-md)] text-center sm:grid-cols-2 lg:grid-cols-4">
        @for (value of values; track value.label) {
          <div class="flex flex-col items-center gap-[var(--spacing-inline-xs)]">
            <app-brand-icon [name]="value.icon" [size]="24" class="text-accent-gold" />
            <p class="text-body-sm uppercase tracking-[0.12em] text-on-surface-muted">{{ value.label }}</p>
          </div>
        }
      </div>
    </section>

    <!-- CIERRE -->
    <section class="bg-brand-mesh py-[var(--spacing-stack-xl)] text-center">
      <p class="text-h3 uppercase tracking-[0.08em] text-on-surface">Descubrí la colección</p>
      <a
        routerLink="/catalog"
        class="mt-[var(--spacing-stack-md)] inline-flex min-h-[44px] items-center justify-center border border-brand px-8 text-body font-medium uppercase tracking-[0.12em] text-on-surface transition-colors duration-[var(--duration-base)] ease-[var(--ease-standard)] hover:bg-brand hover:text-on-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]"
      >
        Explorar colección
      </a>
    </section>
  `,
})
export class AboutPageComponent {
  protected readonly pillars: { icon: BrandIconName; label: string }[] = [
    { icon: 'mountains', label: 'Montañas' },
    { icon: 'architecture', label: 'Arquitectura' },
    { icon: 'wheat', label: 'Herencia' },
    { icon: 'river', label: 'Río · Flujo' },
  ];

  protected readonly values: { icon: BrandIconName; label: string }[] = [
    { icon: 'crown', label: 'Calidad premium' },
    { icon: 'emblem', label: 'Diseño atemporal' },
    { icon: 'wheat', label: 'Producción responsable' },
    { icon: 'heart', label: 'Orgullo de nuestra tierra' },
  ];
}
