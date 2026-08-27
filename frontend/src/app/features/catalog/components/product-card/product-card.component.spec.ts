import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Component } from '@angular/core';
import { ProductCardComponent } from './product-card.component';
import { makeProduct } from '../../../../testing/product-fixtures';
import type { Product } from '../../models/product.model';

@Component({
  standalone: true,
  imports: [ProductCardComponent],
  template: `<app-product-card [product]="product" />`,
})
class HostComponent {
  product!: Product;
}

describe('ProductCardComponent', () => {
  function setup(product: Product) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.product = product;
    fixture.detectChanges();
    return fixture;
  }

  it('renders the product name, price, and links to /catalog/:id — no re-derivation', () => {
    const product = makeProduct({ id: 'p-42', name: 'Alpine Boots', basePrice: { amount: '129.00', currency: 'USD' } });
    const fixture = setup(product);
    const el: HTMLElement = fixture.nativeElement;

    expect(el.textContent).toContain('Alpine Boots');
    expect(el.textContent).toContain('$129.00');

    const link = el.querySelector<HTMLAnchorElement>('[data-testid="product-card"]')!;
    expect(link.getAttribute('href')).toBe('/catalog/p-42');
  });

  it('picks the image with the lowest displayOrder when multiple images are present', () => {
    const product = makeProduct({
      images: [
        { imageUrl: 'https://example.com/second.jpg', displayOrder: 2 },
        { imageUrl: 'https://example.com/first.jpg', displayOrder: 0 },
        { imageUrl: 'https://example.com/third.jpg', displayOrder: 5 },
      ],
    });
    const fixture = setup(product);
    const img: HTMLImageElement = fixture.nativeElement.querySelector('img');
    expect(img.src).toContain('first.jpg');
  });

  it('renders a placeholder glyph and no <img> when there are zero images', () => {
    const product = makeProduct({ images: [] });
    const fixture = setup(product);
    const el: HTMLElement = fixture.nativeElement;

    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it('component-specs-cart.md §3: AddToCartButton renders as a sibling of the <a>, never nested inside it', () => {
    const product = makeProduct();
    const fixture = setup(product);
    const link = fixture.nativeElement.querySelector('[data-testid="product-card"]');
    const addToCartButton = fixture.nativeElement.querySelector('app-add-to-cart-button');

    expect(addToCartButton).not.toBeNull();
    expect(link.contains(addToCartButton)).toBe(false);
  });

  it('the add-to-cart control renders fully enabled even when the product is out of stock (epic-cart.md scope: no stock-aware blocking)', () => {
    const product = makeProduct({ available: false });
    const fixture = setup(product);
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('app-add-to-cart-button button');

    expect(button.disabled).toBe(false);
  });
});
