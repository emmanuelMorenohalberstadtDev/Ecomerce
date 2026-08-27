import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { HTTP_INTERCEPTORS } from '../http';
import type { CartResponse } from './models/cart.model';
import { CartStore } from './cart-store';

function makeCartResponse(overrides: Partial<CartResponse> = {}): CartResponse {
  return {
    id: 'cart-1',
    status: 'ACTIVE',
    items: [
      {
        productId: 'prod-1',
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

describe('CartStore', () => {
  let httpMock: HttpTestingController;
  let store: CartStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      // Real interceptor chain: CartStore.asApiError() reads status/detail from the MAPPED
      // ApiError (problemDetailsInterceptor), not a raw HttpErrorResponse — matches production
      // (provideHttpClient(withInterceptors(HTTP_INTERCEPTORS)) in app.config.ts).
      providers: [provideHttpClient(withInterceptors(HTTP_INTERCEPTORS)), provideHttpClientTesting()],
    });
    httpMock = TestBed.inject(HttpTestingController);
    store = TestBed.inject(CartStore);
  });

  afterEach(() => httpMock.verify());

  it('starts idle/empty before any load', () => {
    expect(store.status()).toBe('idle');
    expect(store.items()).toEqual([]);
    expect(store.subtotal()).toBeNull();
    expect(store.itemCount()).toBe(0);
    expect(store.isEmpty()).toBe(true);
  });

  it('load() writes a 200 response through to items/subtotal/status, itemCount sums quantities', () => {
    store.load();
    httpMock.expectOne('/api/v1/carts/me').flush(makeCartResponse());

    expect(store.status()).toBe('loaded');
    expect(store.items().length).toBe(1);
    expect(store.itemCount()).toBe(2);
    expect(store.isEmpty()).toBe(false);
    expect(store.subtotal()).toEqual({ amount: '39.98', currency: 'USD' });
  });

  it('load() collapses a 404 ("no ACTIVE cart") into the same empty/loaded shape as a 200 with items: []', () => {
    store.load();
    httpMock.expectOne('/api/v1/carts/me').flush(null, { status: 404, statusText: 'Not Found' });

    expect(store.status()).toBe('loaded');
    expect(store.items()).toEqual([]);
    expect(store.subtotal()).toBeNull();
  });

  it('load() on a genuine service failure sets status to error, not loaded, and exposes the mapped ApiError via loadError()', () => {
    store.load();
    httpMock
      .expectOne('/api/v1/carts/me')
      .flush(
        { type: 'about:blank', title: 'Server Error', status: 500, detail: 'Cart service unavailable.' },
        { status: 500, statusText: 'Server Error' },
      );

    expect(store.status()).toBe('error');
    expect(store.loadError()?.detail).toBe('Cart service unavailable.');
  });

  it('a subsequent successful load() clears loadError()', () => {
    store.load();
    httpMock.expectOne('/api/v1/carts/me').flush(null, { status: 500, statusText: 'Server Error' });
    expect(store.loadError()).not.toBeNull();

    store.load();
    httpMock.expectOne('/api/v1/carts/me').flush(makeCartResponse());
    expect(store.loadError()).toBeNull();
  });

  it('load() retries once on 409 and succeeds if the retry returns 200', () => {
    store.load();
    httpMock.expectOne('/api/v1/carts/me').flush(null, { status: 409, statusText: 'Conflict' });
    httpMock.expectOne('/api/v1/carts/me').flush(makeCartResponse());

    expect(store.status()).toBe('loaded');
    expect(store.itemCount()).toBe(2);
  });

  it('load() is single-flight: two concurrent calls issue exactly one GET', () => {
    store.load();
    store.load();
    httpMock.expectOne('/api/v1/carts/me').flush(makeCartResponse());
    httpMock.verify();

    expect(store.status()).toBe('loaded');
  });

  it('addItem() write-through: a successful response replaces items/subtotal with zero extra requests', (done) => {
    store.addItem('prod-9', 1).subscribe((outcome) => {
      expect(outcome).toEqual({ kind: 'ok' });
      expect(store.items()[0].productId).toBe('prod-9');
      done();
    });
    httpMock
      .expectOne('/api/v1/carts/me/items')
      .flush(
        makeCartResponse({
          items: [
            {
              productId: 'prod-9',
              productName: 'New Item',
              unitPrice: { amount: '5.00', currency: 'USD' },
              quantity: 1,
              unavailable: false,
              lineTotal: { amount: '5.00', currency: 'USD' },
            },
          ],
          subtotal: { amount: '5.00', currency: 'USD' },
        }),
      );
    httpMock.verify();
  });

  it('addItem() detects a server-side cap: response quantity less than prior+requested resolves "capped"', (done) => {
    // Seed the store with an existing line at quantity 60 for prod-1 — 60 + 50 requested = 110,
    // which exceeds 99, so the server-capped response (99) must read as "capped", not "ok".
    store.load();
    httpMock
      .expectOne('/api/v1/carts/me')
      .flush(makeCartResponse({ items: [{ ...makeCartResponse().items[0], quantity: 60 }] }));

    store.addItem('prod-1', 50).subscribe((outcome) => {
      expect(outcome).toEqual({ kind: 'capped' });
      done();
    });
    httpMock.expectOne('/api/v1/carts/me/items').flush(
      makeCartResponse({
        items: [{ ...makeCartResponse().items[0], quantity: 99, lineTotal: { amount: '1979.01', currency: 'USD' } }],
      }),
    );
  });

  it('addItem() maps 422 to "unavailable" without reloading', (done) => {
    store.addItem('prod-retired', 1).subscribe((outcome) => {
      expect(outcome).toEqual({ kind: 'unavailable' });
      done();
    });
    httpMock
      .expectOne('/api/v1/carts/me/items')
      .flush(
        { type: 'about:blank', title: 'Unprocessable', status: 422, detail: 'Product retired.' },
        { status: 422, statusText: 'Unprocessable Entity' },
      );
    httpMock.verify();
  });

  it('addItem() maps 409 to "conflict" and reconciles via a reload', (done) => {
    store.addItem('prod-1', 1).subscribe((outcome) => {
      expect(outcome).toEqual({ kind: 'conflict' });
      expect(store.status()).toBe('loaded');
      done();
    });
    httpMock
      .expectOne('/api/v1/carts/me/items')
      .flush(null, { status: 409, statusText: 'Conflict' });
    httpMock.expectOne('/api/v1/carts/me').flush(makeCartResponse());
  });

  it('addItem() maps a network/5xx failure to {kind: "error"}', (done) => {
    store.addItem('prod-1', 1).subscribe((outcome) => {
      expect(outcome.kind).toBe('error');
      done();
    });
    httpMock.expectOne('/api/v1/carts/me/items').flush(null, { status: 0, statusText: 'Unknown Error' });
  });

  it('updateLineQuantity() 404 resolves "lineGone" after reconciling', (done) => {
    store.updateLineQuantity('prod-1', 5).subscribe((outcome) => {
      expect(outcome).toEqual({ kind: 'lineGone' });
      done();
    });
    httpMock
      .expectOne('/api/v1/carts/me/items/prod-1')
      .flush(null, { status: 404, statusText: 'Not Found' });
    httpMock.expectOne('/api/v1/carts/me').flush(makeCartResponse({ items: [] , subtotal: null}));
  });

  it('removeLine() 404 ("already gone") resolves "ok" — not surfaced as an error (ST-205 AC-4)', (done) => {
    store.removeLine('prod-1').subscribe((outcome) => {
      expect(outcome).toEqual({ kind: 'ok' });
      done();
    });
    httpMock
      .expectOne('/api/v1/carts/me/items/prod-1')
      .flush(null, { status: 404, statusText: 'Not Found' });
    httpMock.expectOne('/api/v1/carts/me').flush(makeCartResponse({ items: [], subtotal: null }));
  });

  it('removeLine() success writes the fresh (possibly empty) cart through', (done) => {
    store.removeLine('prod-1').subscribe((outcome) => {
      expect(outcome).toEqual({ kind: 'ok' });
      expect(store.isEmpty()).toBe(true);
      done();
    });
    httpMock
      .expectOne('/api/v1/carts/me/items/prod-1')
      .flush(makeCartResponse({ items: [], subtotal: null }));
  });

  it('mutations are serialized: a second mutation is not sent until the first completes', () => {
    const outcomes: string[] = [];
    store.addItem('prod-1', 1).subscribe((o) => outcomes.push(`add:${o.kind}`));
    store.removeLine('prod-1').subscribe((o) => outcomes.push(`remove:${o.kind}`));

    // Only the first request should be pending — concatMap holds the second job back.
    const firstRequest = httpMock.expectOne('/api/v1/carts/me/items');
    httpMock.expectNone('/api/v1/carts/me/items/prod-1');

    expect(firstRequest.request.method).toBe('POST');
  });

  it('a component unsubscribing immediately does not cancel the underlying mutation write-through', () => {
    const subscription = store.addItem('prod-1', 1).subscribe();
    subscription.unsubscribe();

    const req = httpMock.expectOne('/api/v1/carts/me/items');
    req.flush(makeCartResponse());

    expect(store.items().length).toBe(1);
  });

  describe('reset() (security: logout must not leave a stale cart visible on a shared device)', () => {
    it('clears items/subtotal back to idle/empty', () => {
      store.load();
      httpMock.expectOne('/api/v1/carts/me').flush(makeCartResponse());
      expect(store.itemCount()).toBe(2);

      store.reset();

      expect(store.items()).toEqual([]);
      expect(store.subtotal()).toBeNull();
      expect(store.status()).toBe('idle');
      expect(store.loadError()).toBeNull();
    });

    it('a load() already in flight when reset() is called cannot write its response afterward', () => {
      store.load();
      const req = httpMock.expectOne('/api/v1/carts/me');

      store.reset();
      req.flush(makeCartResponse());

      expect(store.items()).toEqual([]);
      expect(store.itemCount()).toBe(0);
      expect(store.status()).toBe('idle');
    });

    it('a mutation already in flight when reset() is called cannot write its response afterward', () => {
      store.addItem('prod-1', 1).subscribe();
      const req = httpMock.expectOne('/api/v1/carts/me/items');

      store.reset();
      req.flush(makeCartResponse());

      expect(store.items()).toEqual([]);
      expect(store.itemCount()).toBe(0);
    });

    it('a fresh load() after reset() is not blocked by the pre-reset in-flight request having nulled loadInFlight$ late', () => {
      store.load();
      const staleReq = httpMock.expectOne('/api/v1/carts/me');
      store.reset();

      store.load();
      const freshReq = httpMock.expectOne('/api/v1/carts/me');
      staleReq.flush(makeCartResponse({ items: [{ ...makeCartResponse().items[0], quantity: 99 }] }));
      freshReq.flush(makeCartResponse({ items: [{ ...makeCartResponse().items[0], quantity: 1 }] }));

      expect(store.itemCount()).toBe(1);
    });
  });
});
