import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HTTP_INTERCEPTORS } from '../../../core/http';
import { CartDrawerService } from '../../../core/cart/cart-drawer.service';
import { AddToCartButtonComponent } from './add-to-cart-button.component';

@Component({
  standalone: true,
  imports: [AddToCartButtonComponent],
  template: `
    <app-add-to-cart-button
      [productId]="productId"
      [productName]="productName"
      [quantity]="quantity"
      testId="add-btn"
    />
  `,
})
class HostComponent {
  productId = 'prod-1';
  productName = 'Trail Runner Shoes';
  quantity = 1;
}

function cartResponse(overrides: Record<string, unknown> = {}) {
  return {
    id: 'cart-1',
    status: 'ACTIVE',
    items: [
      {
        productId: 'prod-1',
        productName: 'Trail Runner Shoes',
        unitPrice: { amount: '19.99', currency: 'USD' },
        quantity: 1,
        unavailable: false,
        lineTotal: { amount: '19.99', currency: 'USD' },
      },
    ],
    subtotal: { amount: '19.99', currency: 'USD' },
    ...overrides,
  };
}

describe('AddToCartButtonComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors(HTTP_INTERCEPTORS)), provideHttpClientTesting()],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function setup(quantity = 1) {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.quantity = quantity;
    fixture.detectChanges();
    return fixture;
  }

  it('clicking Add to cart posts to /carts/me/items with productId and quantity', () => {
    const fixture = setup();
    fixture.nativeElement.querySelector('[data-testid="add-btn"]').click();
    fixture.detectChanges();

    const req = httpMock.expectOne('/api/v1/carts/me/items');
    expect(req.request.body).toEqual({ productId: 'prod-1', quantity: 1 });
    req.flush(cartResponse());
  });

  it('opens the mini-cart drawer on a successful add', () => {
    const fixture = setup();
    const drawer = TestBed.inject(CartDrawerService);
    expect(drawer.isOpen()).toBe(false);

    fixture.nativeElement.querySelector('[data-testid="add-btn"]').click();
    fixture.detectChanges();
    httpMock.expectOne('/api/v1/carts/me/items').flush(cartResponse());
    fixture.detectChanges();

    expect(drawer.isOpen()).toBe(true);
  });

  it('opens the mini-cart drawer on a capped add too', () => {
    const fixture = setup(150);
    const drawer = TestBed.inject(CartDrawerService);

    fixture.nativeElement.querySelector('[data-testid="add-btn"]').click();
    fixture.detectChanges();
    httpMock
      .expectOne('/api/v1/carts/me/items')
      .flush(cartResponse({ items: [{ productId: 'prod-1', productName: 'Trail Runner Shoes', unitPrice: { amount: '19.99', currency: 'USD' }, quantity: 99, unavailable: false, lineTotal: { amount: '1979.01', currency: 'USD' } }] }));
    fixture.detectChanges();

    expect(drawer.isOpen()).toBe(true);
  });

  it('does not open the mini-cart drawer when the add fails', () => {
    const fixture = setup();
    const drawer = TestBed.inject(CartDrawerService);

    fixture.nativeElement.querySelector('[data-testid="add-btn"]').click();
    fixture.detectChanges();
    httpMock.expectOne('/api/v1/carts/me/items').flush(null, { status: 0, statusText: 'Unknown Error' });
    fixture.detectChanges();

    expect(drawer.isOpen()).toBe(false);
  });

  it('shows "Added ✓" on success', () => {
    const fixture = setup();
    fixture.nativeElement.querySelector('[data-testid="add-btn"]').click();
    fixture.detectChanges();
    httpMock.expectOne('/api/v1/carts/me/items').flush(cartResponse());
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Added');
  });

  it('shows the capped notice, not an error, when the response quantity is less than requested', () => {
    // No prior line exists (priorQuantity 0), so requestedTotal must itself exceed 99 for a
    // 99-quantity response to read as capped rather than a plain "ok" add.
    const fixture = setup(150);
    fixture.nativeElement.querySelector('[data-testid="add-btn"]').click();
    fixture.detectChanges();
    httpMock
      .expectOne('/api/v1/carts/me/items')
      .flush(cartResponse({ items: [{ productId: 'prod-1', productName: 'Trail Runner Shoes', unitPrice: { amount: '19.99', currency: 'USD' }, quantity: 99, unavailable: false, lineTotal: { amount: '1979.01', currency: 'USD' } }] }));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="add-to-cart-capped"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="add-to-cart-error"]')).toBeNull();
  });

  it('422 shows the "no longer available" panel with no retry button', () => {
    const fixture = setup();
    fixture.nativeElement.querySelector('[data-testid="add-btn"]').click();
    fixture.detectChanges();
    httpMock
      .expectOne('/api/v1/carts/me/items')
      .flush({ type: 'about:blank', title: 'Unprocessable', status: 422, detail: 'gone' }, { status: 422, statusText: 'Unprocessable Entity' });
    fixture.detectChanges();

    const panel = fixture.nativeElement.querySelector('[data-testid="add-to-cart-unavailable"]');
    expect(panel).not.toBeNull();
    expect(panel.textContent).toContain('Trail Runner Shoes is no longer available.');
    expect(panel.querySelector('button')).toBeNull();
  });

  it('service error shows a retry panel; retry resubmits the same add', () => {
    const fixture = setup();
    fixture.nativeElement.querySelector('[data-testid="add-btn"]').click();
    fixture.detectChanges();
    httpMock.expectOne('/api/v1/carts/me/items').flush(null, { status: 0, statusText: 'Unknown Error' });
    fixture.detectChanges();

    const errorPanel = fixture.nativeElement.querySelector('[data-testid="add-to-cart-error"]');
    expect(errorPanel).not.toBeNull();

    const retryButton: HTMLButtonElement = errorPanel.querySelector('button');
    retryButton.click();
    fixture.detectChanges();
    httpMock.expectOne('/api/v1/carts/me/items').flush(cartResponse());
  });
});
