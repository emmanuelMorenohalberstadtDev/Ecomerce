import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HTTP_INTERCEPTORS } from '../../../../core/http';
import { CartStore } from '../../../../core/cart/cart-store';
import type { CartLineViewModel } from '../../../../core/cart/models/cart.model';
import { CartLineItemComponent } from './cart-line-item.component';

function makeLine(overrides: Partial<CartLineViewModel> = {}): CartLineViewModel {
  return {
    productId: 'p1',
    productName: 'Trail Runner Shoes',
    unitPrice: { amount: '19.99', currency: 'USD' },
    quantity: 2,
    unavailable: false,
    lineTotal: { amount: '39.98', currency: 'USD' },
    ...overrides,
  };
}

@Component({
  standalone: true,
  imports: [CartLineItemComponent],
  template: `
    <table>
      <tbody>
        <tr app-cart-line-item [line]="line" (notice)="notices.push($event)" (removed)="removedEvents.push($event)"></tr>
      </tbody>
    </table>
  `,
})
class HostComponent {
  line: CartLineViewModel = makeLine();
  notices: string[] = [];
  removedEvents: { productId: string; indexBeforeRemoval: number }[] = [];
}

function cartResponse(overrides: Record<string, unknown> = {}) {
  return { id: 'c1', status: 'ACTIVE', items: [], subtotal: null, ...overrides };
}

describe('CartLineItemComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors(HTTP_INTERCEPTORS)),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  /** Seeds `CartStore` (via a real `load()`/flush) with the same line the host component binds
   * directly as an input — mirrors production, where `CartLineItemComponent` only ever renders
   * from a row that's actually present in `cartStore.items()` (the `@for` in `CartViewComponent`).
   * Needed for `indexBeforeRemoval`/announcement text, which read `CartStore`, not the `line`
   * input, for canonical current state. */
  function seedStore(line: CartLineViewModel): void {
    const store = TestBed.inject(CartStore);
    store.load();
    httpMock.expectOne('/api/v1/carts/me').flush({
      id: 'c1',
      status: 'ACTIVE',
      items: [line],
      subtotal: line.lineTotal,
    });
  }

  function setup(lineOverrides?: Partial<CartLineViewModel>) {
    const line = makeLine(lineOverrides);
    seedStore(line);
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.line = line;
    fixture.detectChanges();
    return fixture;
  }

  it('renders product name as a link when available', () => {
    const fixture = setup();
    const link = fixture.nativeElement.querySelector('a');
    expect(link.textContent.trim()).toBe('Trail Runner Shoes');
  });

  it('an unavailable line renders plain text (no link) and the "no longer available" badge', () => {
    const fixture = setup({ unavailable: true });
    expect(fixture.nativeElement.querySelector('a')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="cart-line-unavailable-badge"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Trail Runner Shoes');
  });

  it('an unavailable line disables its quantity stepper but keeps Remove fully active', () => {
    const fixture = setup({ unavailable: true });
    const decrementBtn: HTMLButtonElement = fixture.nativeElement.querySelector('[data-testid="cart-line-quantity-p1-decrement"]');
    const removeBtn: HTMLButtonElement = fixture.nativeElement.querySelector('[data-testid="cart-remove-line-p1"]');

    expect(decrementBtn.disabled).toBe(true);
    expect(removeBtn.disabled).toBe(false);
  });

  it('committing a new quantity PUTs it and announces success without emitting a notice', () => {
    const fixture = setup();
    fixture.nativeElement.querySelector('[data-testid="cart-line-quantity-p1-increment"]').click();
    fixture.detectChanges();

    const req = httpMock.expectOne('/api/v1/carts/me/items/p1');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ quantity: 3 });
    req.flush(cartResponse({ items: [makeLine({ quantity: 3 })], subtotal: { amount: '59.97', currency: 'USD' } }));
    fixture.detectChanges();

    expect(fixture.componentInstance.notices).toEqual([]);
  });

  it('a 404 on quantity update emits the "lineGone" notice', () => {
    const fixture = setup();
    fixture.nativeElement.querySelector('[data-testid="cart-line-quantity-p1-increment"]').click();
    fixture.detectChanges();

    httpMock.expectOne('/api/v1/carts/me/items/p1').flush(null, { status: 404, statusText: 'Not Found' });
    httpMock.expectOne('/api/v1/carts/me').flush(cartResponse());
    fixture.detectChanges();

    expect(fixture.componentInstance.notices).toEqual(['That item is no longer in your cart.']);
  });

  it('a 409 on quantity update emits the conflict notice', () => {
    const fixture = setup();
    fixture.nativeElement.querySelector('[data-testid="cart-line-quantity-p1-increment"]').click();
    fixture.detectChanges();

    httpMock.expectOne('/api/v1/carts/me/items/p1').flush(null, { status: 409, statusText: 'Conflict' });
    httpMock.expectOne('/api/v1/carts/me').flush(cartResponse());
    fixture.detectChanges();

    expect(fixture.componentInstance.notices).toEqual(["Your cart changed — here's the latest."]);
  });

  it('a service error on quantity update shows an inline retry that resubmits the same target quantity', () => {
    const fixture = setup();
    fixture.nativeElement.querySelector('[data-testid="cart-line-quantity-p1-increment"]').click();
    fixture.detectChanges();
    httpMock.expectOne('/api/v1/carts/me/items/p1').flush(null, { status: 0, statusText: 'Unknown Error' });
    fixture.detectChanges();

    const retryBtn: HTMLButtonElement = fixture.nativeElement.querySelector(
      'td[data-label="Quantity"] [role="alert"] button',
    );
    expect(retryBtn.textContent).toContain('Retry');

    retryBtn.click();
    fixture.detectChanges();
    const retryReq = httpMock.expectOne('/api/v1/carts/me/items/p1');
    expect(retryReq.request.body).toEqual({ quantity: 3 });
    retryReq.flush(cartResponse({ items: [makeLine({ quantity: 3 })] }));
  });

  it('clicking Remove DELETEs the line and emits removed on success', () => {
    const fixture = setup();
    fixture.nativeElement.querySelector('[data-testid="cart-remove-line-p1"]').click();
    fixture.detectChanges();

    const req = httpMock.expectOne('/api/v1/carts/me/items/p1');
    expect(req.request.method).toBe('DELETE');
    req.flush(cartResponse());
    fixture.detectChanges();

    expect(fixture.componentInstance.removedEvents).toEqual([{ productId: 'p1', indexBeforeRemoval: 0 }]);
  });

  it('ST-205 AC-4: a 404 on remove ("already gone") resolves like success — no error shown, removed still emitted', () => {
    const fixture = setup();
    fixture.nativeElement.querySelector('[data-testid="cart-remove-line-p1"]').click();
    fixture.detectChanges();

    httpMock.expectOne('/api/v1/carts/me/items/p1').flush(null, { status: 404, statusText: 'Not Found' });
    httpMock.expectOne('/api/v1/carts/me').flush(cartResponse());
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    expect(fixture.componentInstance.removedEvents.length).toBe(1);
  });

  it('ST-205 AC-5: a service error on remove keeps the row visible with a retry, no removed event', () => {
    const fixture = setup();
    fixture.nativeElement.querySelector('[data-testid="cart-remove-line-p1"]').click();
    fixture.detectChanges();
    httpMock.expectOne('/api/v1/carts/me/items/p1').flush(null, { status: 0, statusText: 'Unknown Error' });
    fixture.detectChanges();

    expect(fixture.componentInstance.removedEvents).toEqual([]);
    expect(fixture.nativeElement.querySelector('[data-testid="cart-remove-line-p1"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain("Couldn't remove this item");
  });
});
