import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { HeaderComponent } from './header.component';
import { SessionStore } from '../../core/auth/session-store';
import { CartStore } from '../../core/cart/cart-store';
import { makeAccessToken } from '../../testing/fake-jwt';

describe('HeaderComponent', () => {
  let httpMock: HttpTestingController;
  let sessionStore: SessionStore;
  let cartStore: CartStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    httpMock = TestBed.inject(HttpTestingController);
    sessionStore = TestBed.inject(SessionStore);
    cartStore = TestBed.inject(CartStore);
  });

  afterEach(() => httpMock.verify());

  function create() {
    const fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();
    // The nav's real-category strip fires GET /categories on construction (rxResource) —
    // every test must settle it or httpMock.verify() fails, even tests that don't care about nav.
    httpMock.expectOne((r) => r.url === '/api/v1/categories').flush({
      content: [],
      page: 0,
      size: 100,
      totalElements: 0,
      totalPages: 1,
    });
    fixture.detectChanges();
    return fixture;
  }

  it('authenticated: clicking Log out calls AuthApiService.logout(); success clears the session, guest state renders', () => {
    sessionStore.setSession(makeAccessToken(), 'a@b.com');
    const fixture = create();

    fixture.nativeElement.querySelector('[data-testid="header-logout-button"]').click();
    fixture.detectChanges();

    const req = httpMock.expectOne('/api/v1/auth/logout');
    req.flush(null);
    fixture.detectChanges();

    expect(sessionStore.isAuthenticated()).toBe(false);
    expect(fixture.nativeElement.querySelector('[data-testid="header-login-link"]')).not.toBeNull();
  });

  it('post-logout all four session signals reset, not just the token', () => {
    sessionStore.setSession(makeAccessToken({ sub: 'user-1', roles: ['CUSTOMER'] }), 'a@b.com');
    const fixture = create();

    fixture.nativeElement.querySelector('[data-testid="header-logout-button"]').click();
    fixture.detectChanges();
    httpMock.expectOne('/api/v1/auth/logout').flush(null);
    fixture.detectChanges();

    expect(sessionStore.accessToken()).toBeNull();
    expect(sessionStore.userId()).toBeNull();
    expect(sessionStore.roles()).toEqual([]);
    expect(sessionStore.email()).toBeNull();
  });

  it('security: successful logout also resets CartStore, so the previous account\'s cart never stays visible on a shared device', () => {
    sessionStore.setSession(makeAccessToken({ sub: 'user-1', roles: ['CUSTOMER'] }), 'a@b.com');
    cartStore.load();
    httpMock.expectOne('/api/v1/carts/me').flush({
      id: 'c1',
      status: 'ACTIVE',
      items: [
        {
          productId: 'p1',
          productName: 'A',
          unitPrice: { amount: '1.00', currency: 'USD' },
          quantity: 2,
          unavailable: false,
          lineTotal: { amount: '2.00', currency: 'USD' },
        },
      ],
      subtotal: { amount: '2.00', currency: 'USD' },
    });
    expect(cartStore.itemCount()).toBe(2);

    const fixture = create();
    fixture.nativeElement.querySelector('[data-testid="header-logout-button"]').click();
    fixture.detectChanges();
    httpMock.expectOne('/api/v1/auth/logout').flush(null);
    fixture.detectChanges();

    expect(cartStore.items()).toEqual([]);
    expect(cartStore.subtotal()).toBeNull();
    expect(cartStore.itemCount()).toBe(0);
    expect(cartStore.status()).toBe('idle');
  });

  it('logout request failing shows header-logout-error, does NOT clear the session (isAuthenticated stays true)', () => {
    sessionStore.setSession(makeAccessToken(), 'a@b.com');
    const fixture = create();

    fixture.nativeElement.querySelector('[data-testid="header-logout-button"]').click();
    fixture.detectChanges();
    httpMock.expectOne('/api/v1/auth/logout').flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="header-logout-error"]')).not.toBeNull();
    expect(sessionStore.isAuthenticated()).toBe(true);
  });

  it('retry after a failure: the logout button stays enabled and a second click fires a fresh request', () => {
    sessionStore.setSession(makeAccessToken(), 'a@b.com');
    const fixture = create();

    const logoutBtn: HTMLButtonElement = fixture.nativeElement.querySelector('[data-testid="header-logout-button"]');
    logoutBtn.click();
    fixture.detectChanges();
    httpMock.expectOne('/api/v1/auth/logout').flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(logoutBtn.disabled).toBe(false);

    logoutBtn.click();
    fixture.detectChanges();
    const secondReq = httpMock.expectOne('/api/v1/auth/logout');
    secondReq.flush(null);
    fixture.detectChanges();

    expect(sessionStore.isAuthenticated()).toBe(false);
  });

  it('the logout control is present directly in the header template (not gated behind a menu/route)', () => {
    sessionStore.setSession(makeAccessToken(), 'a@b.com');
    const fixture = create();

    const logoutBtn = fixture.nativeElement.querySelector('[data-testid="header-logout-button"]');
    expect(logoutBtn).not.toBeNull();
    expect(logoutBtn.closest('header')).not.toBeNull();
  });

  it('double-click while loggingOut() is true fires only one request', () => {
    sessionStore.setSession(makeAccessToken(), 'a@b.com');
    const fixture = create();

    const logoutBtn: HTMLButtonElement = fixture.nativeElement.querySelector('[data-testid="header-logout-button"]');
    logoutBtn.click();
    fixture.detectChanges();
    expect(logoutBtn.disabled).toBe(true);

    logoutBtn.click(); // no-op: button is disabled
    fixture.detectChanges();

    httpMock.expectOne('/api/v1/auth/logout').flush(null);
    fixture.detectChanges();
  });

  it('header with session.email()===null (bootstrap-restored session, never logged in via the form): email block is skipped, logout button still renders', () => {
    sessionStore.setSession(makeAccessToken()); // no email argument — matches ADR-0006 bootstrap
    const fixture = create();

    expect(sessionStore.email()).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="header-user-email"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="header-logout-button"]')).not.toBeNull();
  });

  it('guest state renders header-login-link and no logout/email elements', () => {
    const fixture = create();

    expect(fixture.nativeElement.querySelector('[data-testid="header-login-link"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="header-logout-button"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="header-user-email"]')).toBeNull();
  });

  it('ST-206: the cart badge is present in the header regardless of guest/authenticated state', () => {
    const guestFixture = create();
    expect(guestFixture.nativeElement.querySelector('[data-testid="header-cart-link"]')).not.toBeNull();

    sessionStore.setSession(makeAccessToken(), 'a@b.com');
    const authedFixture = create();
    expect(authedFixture.nativeElement.querySelector('[data-testid="header-cart-link"]')).not.toBeNull();
  });
});
