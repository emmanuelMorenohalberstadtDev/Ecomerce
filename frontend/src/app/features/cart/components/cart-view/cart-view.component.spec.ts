import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { HTTP_INTERCEPTORS } from '../../../../core/http';
import { CartViewComponent } from './cart-view.component';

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

async function createHarness(): Promise<RouterTestingHarness> {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors(HTTP_INTERCEPTORS)),
      provideHttpClientTesting(),
      provideRouter([{ path: 'cart', component: CartViewComponent }, { path: '**', component: CartViewComponent }]),
    ],
  });
  return RouterTestingHarness.create('/cart');
}

async function settle(harness: RouterTestingHarness): Promise<void> {
  for (let i = 0; i < 20; i++) {
    harness.detectChanges();
    await Promise.resolve();
  }
}

describe('CartViewComponent', () => {
  let httpMock: HttpTestingController;

  afterEach(() => httpMock.verify());

  it('ST-203 AC-1: a populated cart renders name/price/quantity/line total from the API response verbatim', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    httpMock.expectOne('/api/v1/carts/me').flush(cartResponse());
    await settle(harness);

    const text = harness.routeNativeElement!.textContent ?? '';
    expect(text).toContain('Trail Runner Shoes');
    expect(text).toContain('$19.99');
    expect(text).toContain('$39.98');
    expect(text).toContain('Subtotal');
  });

  it('ST-203 AC-2: a 404 (no cart resource) renders the Empty state, not an error', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    httpMock.expectOne('/api/v1/carts/me').flush(null, { status: 404, statusText: 'Not Found' });
    await settle(harness);

    expect(harness.routeNativeElement!.textContent).toContain('Your cart is empty');
    expect(harness.routeNativeElement!.querySelector('[data-testid="cart-view-retry"]')).toBeNull();
  });

  it('ST-203 AC-3: a 200 with items: [] renders byte-identical Empty state to the 404 case', async () => {
    const notFound = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    httpMock.expectOne('/api/v1/carts/me').flush(null, { status: 404, statusText: 'Not Found' });
    await settle(notFound);
    const notFoundHtml = notFound.routeNativeElement!.innerHTML;

    TestBed.resetTestingModule();
    const emptied = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    httpMock.expectOne('/api/v1/carts/me').flush(cartResponse({ items: [], subtotal: null }));
    await settle(emptied);
    const emptiedHtml = emptied.routeNativeElement!.innerHTML;

    expect(notFoundHtml).toBe(emptiedHtml);
  });

  it('ST-203 AC-4: an unavailable line is visibly marked, distinct from other lines, and stays in the cart', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    httpMock.expectOne('/api/v1/carts/me').flush(
      cartResponse({
        items: [
          {
            productId: 'p1',
            productName: 'Retired Product',
            unitPrice: { amount: '10.00', currency: 'USD' },
            quantity: 1,
            unavailable: true,
            lineTotal: { amount: '10.00', currency: 'USD' },
          },
        ],
      }),
    );
    await settle(harness);

    expect(harness.routeNativeElement!.querySelector('[data-testid="cart-line-unavailable-badge"]')).not.toBeNull();
    expect(harness.routeNativeElement!.querySelector('[data-testid="cart-remove-line-p1"]')).not.toBeNull();
  });

  it('ST-203 AC-5: a service error shows a human-readable message with retry', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    httpMock
      .expectOne('/api/v1/carts/me')
      .flush(
        { type: 'about:blank', title: 'Server Error', status: 500, detail: 'Cart service unavailable.' },
        { status: 500, statusText: 'Server Error' },
      );
    await settle(harness);

    const panel = harness.routeNativeElement!.querySelector('[data-testid="cart-view-retry"]');
    expect(panel).not.toBeNull();
    expect(harness.routeNativeElement!.textContent).toContain('Cart service unavailable.');

    (panel as HTMLButtonElement).click();
    await settle(harness);
    httpMock.expectOne('/api/v1/carts/me').flush(cartResponse());
    await settle(harness);

    expect(harness.routeNativeElement!.querySelector('[data-testid="cart-view-retry"]')).toBeNull();
  });

  it('ST-203 AC-6: the displayed subtotal is rendered verbatim from the response, never recomputed', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    httpMock.expectOne('/api/v1/carts/me').flush(
      cartResponse({
        items: [
          { productId: 'p1', productName: 'A', unitPrice: { amount: '5.00', currency: 'USD' }, quantity: 1, unavailable: false, lineTotal: { amount: '5.00', currency: 'USD' } },
          { productId: 'p2', productName: 'B', unitPrice: { amount: '5.00', currency: 'USD' }, quantity: 1, unavailable: false, lineTotal: { amount: '5.00', currency: 'USD' } },
        ],
        // Deliberately not 10.00 — proves the view shows exactly the server value, not a re-sum.
        subtotal: { amount: '9.00', currency: 'USD' },
      }),
    );
    await settle(harness);

    expect(harness.routeNativeElement!.textContent).toContain('$9.00');
  });

  it('shows the loading skeleton before the response resolves', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    harness.detectChanges();

    expect(harness.routeNativeElement!.querySelector('[data-testid="cart-loading-skeleton"]')).not.toBeNull();
    httpMock.expectOne('/api/v1/carts/me').flush(cartResponse());
    await settle(harness);
  });

  it('ST-205 AC-2: removing the last line shows the Empty state', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    httpMock.expectOne('/api/v1/carts/me').flush(cartResponse());
    await settle(harness);

    harness.routeNativeElement!.querySelector<HTMLButtonElement>('[data-testid="cart-remove-line-p1"]')!.click();
    await settle(harness);
    httpMock.expectOne('/api/v1/carts/me/items/p1').flush(cartResponse({ items: [], subtotal: null }));
    await settle(harness);

    expect(harness.routeNativeElement!.textContent).toContain('Your cart is empty');
  });

  it('moves focus to the <h1> heading on render', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    httpMock.expectOne('/api/v1/carts/me').flush(cartResponse());
    await settle(harness);

    const heading = harness.routeNativeElement!.querySelector('h1');
    expect(document.activeElement).toBe(heading);
  });
});
