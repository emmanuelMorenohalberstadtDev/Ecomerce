import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FeaturedCarouselComponent } from './featured-carousel.component';
import { makeProduct } from '../../../../testing/product-fixtures';
import type { Product } from '../../models/product.model';

@Component({
  standalone: true,
  imports: [FeaturedCarouselComponent],
  template: `<app-featured-carousel [products]="products" />`,
})
class HostComponent {
  products: readonly Product[] = [];
}

describe('FeaturedCarouselComponent', () => {
  function setup(products: readonly Product[]) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.products = products;
    fixture.detectChanges();
    return fixture;
  }

  it('renders one product card per product, reusing ProductCardComponent as-is', () => {
    const fixture = setup([
      makeProduct({ id: 'p-1', name: 'Trail Shoe' }),
      makeProduct({ id: 'p-2', name: 'Rain Jacket' }),
    ]);
    const el: HTMLElement = fixture.nativeElement;

    expect(el.querySelectorAll('[data-testid="product-card"]').length).toBe(2);
    expect(el.textContent).toContain('Trail Shoe');
    expect(el.textContent).toContain('Rain Jacket');
  });

  it('marks only the first card priority, so a caller pairs this with a non-priority grid', () => {
    const fixture = setup([makeProduct({ id: 'p-1' }), makeProduct({ id: 'p-2' })]);
    const images = fixture.nativeElement.querySelectorAll('img');

    expect(images.length).toBe(2);
    expect(images[0].getAttribute('fetchpriority')).toBe('high');
    expect(images[1].getAttribute('fetchpriority')).not.toBe('high');
  });

  it('exposes the scrollable track and prev/next controls with distinct accessible names', () => {
    const fixture = setup([makeProduct()]);
    const el: HTMLElement = fixture.nativeElement;

    const track = el.querySelector('[data-testid="featured-carousel-track"]');
    expect(track?.getAttribute('role')).toBe('region');
    expect(track?.getAttribute('aria-label')).toBeTruthy();

    const prev = el.querySelector('[data-testid="featured-carousel-prev"]');
    const next = el.querySelector('[data-testid="featured-carousel-next"]');
    expect(prev?.getAttribute('aria-label')).toBeTruthy();
    expect(next?.getAttribute('aria-label')).toBeTruthy();
    expect(prev?.getAttribute('aria-label')).not.toBe(next?.getAttribute('aria-label'));
  });

  it('calls scrollBy on the track when the next/prev buttons are clicked', () => {
    const fixture = setup([makeProduct()]);
    const el: HTMLElement = fixture.nativeElement;
    const track = el.querySelector<HTMLElement>('[data-testid="featured-carousel-track"]')!;
    const scrollBySpy = spyOn(track, 'scrollBy');

    // Buttons start disabled until onScroll() (afterNextRender) measures real overflow, which
    // this harness's unattached fixture never has — this test only cares that a click wires
    // through to a real scrollBy call, not the enabled/disabled state itself.
    el.querySelector<HTMLButtonElement>('[data-testid="featured-carousel-next"]')!.removeAttribute('disabled');
    el.querySelector<HTMLButtonElement>('[data-testid="featured-carousel-next"]')!.click();
    el.querySelector<HTMLButtonElement>('[data-testid="featured-carousel-prev"]')!.removeAttribute('disabled');
    el.querySelector<HTMLButtonElement>('[data-testid="featured-carousel-prev"]')!.click();

    expect(scrollBySpy).toHaveBeenCalledTimes(2);
  });
});
