import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthRefreshCoordinator } from '../auth/auth-refresh-coordinator';
import { makeAccessToken } from '../../testing/fake-jwt';
import { CartBootstrapService } from './cart-bootstrap.service';
import { CartStore } from './cart-store';

describe('CartBootstrapService', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('restoreCart() calls CartStore.load() (GET /carts/me) synchronously and does not throw', () => {
    const service = TestBed.inject(CartBootstrapService);
    expect(() => service.restoreCart()).not.toThrow();
    httpMock.expectOne('/api/v1/carts/me').flush(null, { status: 404, statusText: 'Not Found' });
  });

  it('a failed restoration leaves the store in the error state without throwing to the caller', () => {
    const service = TestBed.inject(CartBootstrapService);
    service.restoreCart();
    httpMock.expectOne('/api/v1/carts/me').flush(null, { status: 500, statusText: 'Server Error' });

    expect(TestBed.inject(CartStore).status()).toBe('error');
  });

  // Regression: a returning customer's session is restored via POST /auth/refresh (started a
  // moment earlier by SessionBootstrapService, per app.config.ts's ENVIRONMENT_INITIALIZER
  // order). Without waiting for it, GET /carts/me went out with no Authorization header and no
  // guest-cart cookie either, so the backend could not resolve "my cart" and 404'd — leaving the
  // badge/cart view stuck empty even though the customer's cart has items server-side.
  it('waits for an in-flight session restoration before calling CartStore.load()', () => {
    const service = TestBed.inject(CartBootstrapService);
    const coordinator = TestBed.inject(AuthRefreshCoordinator);
    coordinator.refresh().subscribe();

    service.restoreCart();
    httpMock.expectNone('/api/v1/carts/me');

    httpMock.expectOne('/api/v1/auth/refresh').flush({ accessToken: makeAccessToken() });
    httpMock.expectOne('/api/v1/carts/me').flush(null, { status: 404, statusText: 'Not Found' });
  });

  it('still calls CartStore.load() after an in-flight session restoration fails (guest visitor)', () => {
    const service = TestBed.inject(CartBootstrapService);
    const coordinator = TestBed.inject(AuthRefreshCoordinator);
    coordinator.refresh().subscribe({ error: () => undefined });

    service.restoreCart();
    httpMock.expectOne('/api/v1/auth/refresh').flush(null, { status: 401, statusText: 'Unauthorized' });
    httpMock.expectOne('/api/v1/carts/me').flush(null, { status: 404, statusText: 'Not Found' });
  });

  it('calls CartStore.load() immediately when no session restoration is under way', () => {
    const service = TestBed.inject(CartBootstrapService);
    service.restoreCart();
    httpMock.expectOne('/api/v1/carts/me').flush(null, { status: 404, statusText: 'Not Found' });
  });
});
