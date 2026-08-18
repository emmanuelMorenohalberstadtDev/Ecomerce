import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Component } from '@angular/core';
import { ProductGridComponent } from './product-grid.component';
import { makeProduct } from '../../../../testing/product-fixtures';
import type { Product } from '../../models/product.model';

@Component({
  standalone: true,
  imports: [ProductGridComponent],
  template: `<app-product-grid [products]="products" />`,
})
class HostComponent {
  products: readonly Product[] = [];
}

describe('ProductGridComponent', () => {
  it('renders one product-card per product, matching the input list exactly', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.products = [
      makeProduct({ id: 'p-1', name: 'First' }),
      makeProduct({ id: 'p-2', name: 'Second' }),
      makeProduct({ id: 'p-3', name: 'Third' }),
    ];
    fixture.detectChanges();

    const cards = fixture.nativeElement.querySelectorAll('[data-testid="product-card"]');
    expect(cards.length).toBe(3);
    expect(fixture.nativeElement.textContent).toContain('First');
    expect(fixture.nativeElement.textContent).toContain('Second');
    expect(fixture.nativeElement.textContent).toContain('Third');
  });

  it('renders an empty grid container (no cards) when given an empty product list', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.products = [];
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="product-grid"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelectorAll('[data-testid="product-card"]').length).toBe(0);
  });
});
