import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SessionStore } from './session-store';
import { HeaderComponent } from '../../layout/header/header.component';
import { appConfig } from '../../app.config';
import { makeAccessToken } from '../../testing/fake-jwt';

/**
 * TC-ADR6-1 — proves ADR-0006 AC-3/AC-5: `SessionBootstrapService.restoreSession()`, fired via
 * the real `ENVIRONMENT_INITIALIZER` provider registered in `app.config.ts`, never blocks first
 * paint. This is the highest-risk test in the suite to get wrong: a test that only checks final
 * state after `flush()`/`whenStable()` would NOT prove non-blocking first paint, so every
 * assertion in the primary case below happens BEFORE the outstanding `/auth/refresh` request is
 * flushed.
 *
 * Since `appConfig.providers` is the real, full provider set, it also registers ADR-0007's
 * `CartBootstrapService` initializer — creating the environment injector now starts a second,
 * independent request (`GET /carts/me`) alongside `/auth/refresh`. Every test below must also
 * flush that request or `httpMock.verify()` fails; `flushCartBootstrap()` does so with a plain
 * 404 (no cart), the simplest valid response `CartStore.load()` collapses to its empty state.
 */
describe('ADR-0006 TC-ADR6-1: bootstrap never blocks first paint', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      // The exact provider set the real app boots with (provideHttpClient + interceptors +
      // router + the ENVIRONMENT_INITIALIZERs that call restoreSession()/restoreCart()) — plus
      // the HTTP testing backend swapped in so no real network call ever happens.
      providers: [...appConfig.providers, provideHttpClientTesting()],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  function flushCartBootstrap(): void {
    httpMock.expectOne('/api/v1/carts/me').flush(null, { status: 404, statusText: 'Not Found' });
  }

  /** HeaderComponent's real-category nav strip (HALBERSTADT brand pass) fires its own
   * `GET /categories` on construction — any test that creates HeaderComponent must settle it too. */
  function flushHeaderCategories(): void {
    httpMock.expectOne((r) => r.url === '/api/v1/categories').flush({
      content: [],
      page: 0,
      size: 100,
      totalElements: 0,
      totalPages: 1,
    });
  }

  it('starts POST /auth/refresh synchronously at environment-injector creation without awaiting it, leaving the store guest and rendering guest DOM before any flush', () => {
    // Forces creation of the environment injector: ENVIRONMENT_INITIALIZER multi-providers run
    // eagerly at that point, synchronously invoking restoreSession() — which only `.subscribe()`s
    // and returns, never awaiting the request.
    const sessionStore = TestBed.inject(SessionStore);
    const httpMock = TestBed.inject(HttpTestingController);

    // The request having started (and being left unflushed here) is itself the proof that
    // restoreSession() ran without blocking anything: if it were awaited, this line would hang
    // synchronous test execution; instead the request is simply outstanding.
    const pendingRequest = httpMock.expectOne('/api/v1/auth/refresh');
    expect(pendingRequest.request.method).toBe('POST');

    // BEFORE flushing: session must still read as guest.
    expect(sessionStore.isAuthenticated()).toBe(false);

    const fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    // BEFORE flushing: guest-state DOM renders — no await/whenStable() needed for this to hold.
    expect(el.querySelector('[data-testid="header-login-link"]')).withContext('guest login link should render pre-flush').not.toBeNull();
    expect(el.querySelector('[data-testid="header-user-email"]')).toBeNull();
    expect(el.querySelector('[data-testid="header-logout-button"]')).toBeNull();

    // Now flush — only after every guest-state assertion above has already held.
    pendingRequest.flush({ accessToken: makeAccessToken({ sub: 'user-1' }) });
    flushCartBootstrap();
    flushHeaderCategories();
  });

  it('secondary: on a 200 refresh response, SessionStore swaps to authenticated in place (no intermediate loading node)', () => {
    const sessionStore = TestBed.inject(SessionStore);
    const httpMock = TestBed.inject(HttpTestingController);

    const fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();

    httpMock.expectOne('/api/v1/auth/refresh').flush({ accessToken: makeAccessToken({ sub: 'user-1' }) });
    flushCartBootstrap();
    flushHeaderCategories();
    fixture.detectChanges();

    expect(sessionStore.isAuthenticated()).toBe(true);
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('[data-testid="header-logout-button"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="header-login-link"]')).toBeNull();
    // A bootstrap-only refresh never supplies an email (grounding fact — SessionStore.setSession
    // is only ever called with an email by LoginComponent's typed-in value); the header must
    // degrade gracefully rather than fabricate one (ST-107 header-email-null case, §2 ST-108).
    expect(el.querySelector('[data-testid="header-user-email"]')).toBeNull();
    // Never both guest and authenticated blocks, and never a loading placeholder, at the swap.
    expect(el.querySelector('[role="status"]')).toBeNull();
  });

  it('tertiary: a 401 refresh response leaves the store in its default guest state, with no exception escaping', () => {
    const sessionStore = TestBed.inject(SessionStore);
    const httpMock = TestBed.inject(HttpTestingController);

    // SessionBootstrapService's `error: () => undefined` callback must be exercised without
    // rethrowing — if it did, this synchronous `flush()` call itself would throw.
    expect(() => {
      httpMock.expectOne('/api/v1/auth/refresh').flush(null, { status: 401, statusText: 'Unauthorized' });
    }).not.toThrow();
    flushCartBootstrap();

    expect(sessionStore.isAuthenticated()).toBe(false);
  });

  it('tertiary: a network error (status 0) on refresh also leaves the store guest, failing safe', () => {
    const sessionStore = TestBed.inject(SessionStore);
    const httpMock = TestBed.inject(HttpTestingController);

    expect(() => {
      httpMock.expectOne('/api/v1/auth/refresh').error(new ProgressEvent('network error'), { status: 0 });
    }).not.toThrow();
    flushCartBootstrap();

    expect(sessionStore.isAuthenticated()).toBe(false);
  });
});
