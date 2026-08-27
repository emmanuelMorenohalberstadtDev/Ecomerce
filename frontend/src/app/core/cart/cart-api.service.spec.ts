import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CartApiService } from './cart-api.service';

describe('CartApiService', () => {
  let httpMock: HttpTestingController;
  let service: CartApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    httpMock = TestBed.inject(HttpTestingController);
    service = TestBed.inject(CartApiService);
  });

  afterEach(() => httpMock.verify());

  it('getMyCart() issues GET /carts/me with credentials (guest cookie)', () => {
    service.getMyCart().subscribe();
    const req = httpMock.expectOne('/api/v1/carts/me');
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBe(true);
    req.flush({ id: 'c1', status: 'ACTIVE', items: [], subtotal: null });
  });

  it('getOrCreateMyCart() issues POST /carts/me with credentials', () => {
    service.getOrCreateMyCart().subscribe();
    const req = httpMock.expectOne('/api/v1/carts/me');
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBe(true);
    req.flush({ id: 'c1', status: 'ACTIVE', items: [], subtotal: null });
  });

  it('addItem() posts the request body to /carts/me/items', () => {
    service.addItem({ productId: 'p1', quantity: 2 }).subscribe();
    const req = httpMock.expectOne('/api/v1/carts/me/items');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ productId: 'p1', quantity: 2 });
    expect(req.request.withCredentials).toBe(true);
    req.flush({ id: 'c1', status: 'ACTIVE', items: [], subtotal: null });
  });

  it('updateLineQuantity() PUTs {quantity} to /carts/me/items/{productId}', () => {
    service.updateLineQuantity('p1', 7).subscribe();
    const req = httpMock.expectOne('/api/v1/carts/me/items/p1');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ quantity: 7 });
    req.flush({ id: 'c1', status: 'ACTIVE', items: [], subtotal: null });
  });

  it('removeLine() DELETEs /carts/me/items/{productId}', () => {
    service.removeLine('p1').subscribe();
    const req = httpMock.expectOne('/api/v1/carts/me/items/p1');
    expect(req.request.method).toBe('DELETE');
    expect(req.request.withCredentials).toBe(true);
    req.flush({ id: 'c1', status: 'ACTIVE', items: [], subtotal: null });
  });
});
