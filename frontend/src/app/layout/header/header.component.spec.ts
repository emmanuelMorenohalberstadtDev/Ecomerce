import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { HeaderComponent } from './header.component';
import { SessionStore } from '../../core/auth/session-store';
import { makeAccessToken } from '../../testing/fake-jwt';

describe('HeaderComponent', () => {
  let httpMock: HttpTestingController;
  let sessionStore: SessionStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    httpMock = TestBed.inject(HttpTestingController);
    sessionStore = TestBed.inject(SessionStore);
  });

  afterEach(() => httpMock.verify());

  function create() {
    const fixture = TestBed.createComponent(HeaderComponent);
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
});
