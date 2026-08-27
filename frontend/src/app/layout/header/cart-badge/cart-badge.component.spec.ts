import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CartStore } from '../../../core/cart/cart-store';
import { CartBadgeComponent } from './cart-badge.component';

describe('CartBadgeComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function create() {
    const fixture = TestBed.createComponent(CartBadgeComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('AC-2: zero/no cart shows no numeral pill but the Cart link itself always renders', () => {
    const fixture = create();
    expect(fixture.nativeElement.querySelector('[data-testid="header-cart-link"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="header-cart-count"]')).toBeNull();
  });

  it('AC-1/AC-4: itemCount() sourced from CartStore renders as the exact digit, no independent counting', () => {
    const fixture = create();
    TestBed.inject(CartStore).load();
    httpMock.expectOne('/api/v1/carts/me').flush({
      id: 'c1',
      status: 'ACTIVE',
      items: [
        { productId: 'p1', productName: 'A', unitPrice: { amount: '1.00', currency: 'USD' }, quantity: 2, unavailable: false, lineTotal: { amount: '2.00', currency: 'USD' } },
        { productId: 'p2', productName: 'B', unitPrice: { amount: '1.00', currency: 'USD' }, quantity: 3, unavailable: false, lineTotal: { amount: '3.00', currency: 'USD' } },
      ],
      subtotal: { amount: '5.00', currency: 'USD' },
    });
    fixture.detectChanges();

    const pill = fixture.nativeElement.querySelector('[data-testid="header-cart-count"]');
    expect(pill.textContent.trim()).toBe('5');
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('[data-testid="header-cart-link"]');
    expect(link.getAttribute('aria-label')).toBe('Cart, 5 items');
  });

  it('AC-5: a failed initial fetch renders the same empty state as AC-2, not a stale/incorrect number', () => {
    const fixture = create();
    TestBed.inject(CartStore).load();
    httpMock.expectOne('/api/v1/carts/me').flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="header-cart-count"]')).toBeNull();
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('[data-testid="header-cart-link"]');
    expect(link.getAttribute('aria-label')).toBe('Cart, empty');
  });

  it('aria-label overrides the visible digit per component-specs-cart.md §8/§12.6', () => {
    const fixture = create();
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('[data-testid="header-cart-link"]');
    expect(link.getAttribute('aria-label')).toBe('Cart, empty');
  });

  it('links to /cart', () => {
    const fixture = create();
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('[data-testid="header-cart-link"]');
    expect(link.getAttribute('href')).toBe('/cart');
  });
});
