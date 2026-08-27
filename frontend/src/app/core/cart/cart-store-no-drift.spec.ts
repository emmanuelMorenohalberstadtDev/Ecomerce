import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { CartBadgeComponent } from '../../layout/header/cart-badge/cart-badge.component';
import { CartViewComponent } from '../../features/cart/components/cart-view/cart-view.component';
import { HTTP_INTERCEPTORS } from '../http';
import { CartStore } from './cart-store';

function cartResponse(overrides: Record<string, unknown> = {}) {
  return {
    id: 'c1',
    status: 'ACTIVE',
    items: [
      {
        productId: 'p1',
        productName: 'Trail Runner Shoes',
        unitPrice: { amount: '19.99', currency: 'USD' },
        quantity: 2,
        unavailable: false,
        lineTotal: { amount: '39.98', currency: 'USD' },
      },
    ],
    subtotal: { amount: '39.98', currency: 'USD' },
    ...overrides,
  };
}

async function settle(harness: RouterTestingHarness): Promise<void> {
  for (let i = 0; i < 20; i++) {
    harness.detectChanges();
    await Promise.resolve();
  }
}

/**
 * ADR-0007 Compliance (executable proof of "no drift", ST-206 AC-4 / epic-cart.md Success
 * Metrics): "a test asserting that a badge component and a cart-view component, both injecting
 * the same CartStore instance, observe the identical itemCount()/items() after one mutation from
 * either side." Both components are mounted against the same `TestBed` root injector here, so
 * both resolve the same root-provided `CartStore` singleton — exactly the production wiring.
 */
describe('CartBadgeComponent + CartViewComponent share one CartStore with zero drift (ADR-0007)', () => {
  it('a mutation triggered from the cart view is reflected in the badge with no independent fetch', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors(HTTP_INTERCEPTORS)),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'cart', component: CartViewComponent },
          { path: '**', component: CartViewComponent },
        ]),
      ],
    });
    const httpMock = TestBed.inject(HttpTestingController);

    const badgeFixture = TestBed.createComponent(CartBadgeComponent);
    badgeFixture.detectChanges();

    const harness = await RouterTestingHarness.create('/cart');
    httpMock.expectOne('/api/v1/carts/me').flush(cartResponse());
    await settle(harness);
    badgeFixture.detectChanges();

    expect(
      badgeFixture.nativeElement.querySelector('[data-testid="header-cart-count"]')!.textContent.trim(),
    ).toBe('2');
    expect(TestBed.inject(CartStore).itemCount()).toBe(2);

    harness.routeNativeElement!.querySelector<HTMLButtonElement>('[data-testid="cart-remove-line-p1"]')!.click();
    await settle(harness);
    httpMock.expectOne('/api/v1/carts/me/items/p1').flush(cartResponse({ items: [], subtotal: null }));
    await settle(harness);
    badgeFixture.detectChanges();

    // The badge never issues its own request to "catch up" — httpMock.verify() below would fail
    // on any unexpected outstanding request, proving the badge only ever reads CartStore's signals.
    expect(badgeFixture.nativeElement.querySelector('[data-testid="header-cart-count"]')).toBeNull();
    expect(TestBed.inject(CartStore).itemCount()).toBe(0);
    expect(TestBed.inject(CartStore).items().length).toBe(0);

    httpMock.verify();
  });
});
