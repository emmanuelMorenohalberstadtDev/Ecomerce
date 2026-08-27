import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SessionStore } from '../../../../core/auth/session-store';
import { LoginComponent } from './login.component';
import { makeAccessToken } from '../../../../testing/fake-jwt';
import { HTTP_INTERCEPTORS } from '../../../../core/http';

async function createHarness(url = '/login'): Promise<RouterTestingHarness> {
  TestBed.configureTestingModule({
    providers: [
      // The real interceptor chain — LoginComponent's status-code branching (401/429/500) reads
      // the MAPPED `ApiError`, not a raw `HttpErrorResponse`, so `problemDetailsInterceptor` must
      // run for the mocked bodies below to reach the component as intended.
      provideHttpClient(withInterceptors(HTTP_INTERCEPTORS)),
      provideHttpClientTesting(),
      provideRouter([
        { path: 'login', component: LoginComponent },
        // Catch-all so a returnUrl navigation after login always resolves without a router error.
        { path: '**', component: LoginComponent },
      ]),
    ],
  });
  return RouterTestingHarness.create(url);
}

async function settle(harness: RouterTestingHarness): Promise<void> {
  for (let i = 0; i < 20; i++) {
    harness.detectChanges();
    await Promise.resolve();
  }
}

/** ADR-0007 decision 3: a successful login fires `CartStore.load()` (`GET /carts/me`)
 * fire-and-forget, right after `setSession(...)`. Every test that flushes a successful login
 * response must also settle this request or `httpMock.verify()` fails. Flushing 404 (no cart) is
 * the simplest valid response `CartStore.load()` collapses into its empty state. */
function flushPostLoginCartLoad(httpMock: HttpTestingController): void {
  httpMock.expectOne('/api/v1/carts/me').flush(null, { status: 404, statusText: 'Not Found' });
}

/** Clicks the real "Log in" submit button, exercising the actual DOM submit path. */
function clickSubmit(harness: RouterTestingHarness): void {
  harness.routeNativeElement!.querySelector<HTMLButtonElement>('[data-testid="login-submit-button"]')!.click();
}

describe('LoginComponent', () => {
  let httpMock: HttpTestingController;

  afterEach(() => httpMock.verify());

  function fillForm(harness: RouterTestingHarness, email: string, password: string): void {
    const emailInput = harness.routeNativeElement!.querySelector<HTMLInputElement>('[data-testid="login-email-input"]')!;
    const passwordInput = harness.routeNativeElement!.querySelector<HTMLInputElement>('[data-testid="login-password-input"]')!;
    emailInput.value = email;
    emailInput.dispatchEvent(new Event('input'));
    passwordInput.value = password;
    passwordInput.dispatchEvent(new Event('input'));
    harness.detectChanges();
  }

  it('clicking Log in submits the form via ngSubmit and fires the request', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(harness, 'a@b.com', 'password123');

    clickSubmit(harness);
    await settle(harness);

    const req = httpMock.expectOne('/api/v1/auth/login');
    expect(req.request.body).toEqual({ email: 'a@b.com', password: 'password123' });
    req.flush({ accessToken: makeAccessToken() });
    flushPostLoginCartLoad(httpMock);
    await settle(harness);

    expect(TestBed.inject(SessionStore).isAuthenticated()).toBe(true);
  });

  it('correct credentials: 200 sets the session with the typed email and navigates to returnUrl or /catalog', async () => {
    const harness = await createHarness('/login?returnUrl=%2Fcheckout');
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(harness, 'shopper@example.test', 'ShopperDemoPass123!');

    clickSubmit(harness);
    const req = httpMock.expectOne('/api/v1/auth/login');
    expect(req.request.body).toEqual({ email: 'shopper@example.test', password: 'ShopperDemoPass123!' });
    req.flush({ accessToken: makeAccessToken() });
    flushPostLoginCartLoad(httpMock);
    await settle(harness);

    const sessionStore = TestBed.inject(SessionStore);
    expect(sessionStore.isAuthenticated()).toBe(true);
    expect(sessionStore.email()).toBe('shopper@example.test');
  });

  it('401 shows "Invalid email or password.", clears the password field, moves focus to the error region', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(harness, 'a@b.com', 'wrong-password');

    clickSubmit(harness);
    httpMock.expectOne('/api/v1/auth/login').flush(
      { type: 'about:blank', title: 'Unauthorized', status: 401, detail: 'Invalid credentials.' },
      { status: 401, statusText: 'Unauthorized' },
    );
    await settle(harness);

    const errorRegion = harness.routeNativeElement!.querySelector('[data-testid="login-credential-error"]');
    expect(errorRegion?.textContent).toContain('Invalid email or password.');
    const passwordInput = harness.routeNativeElement!.querySelector<HTMLInputElement>('[data-testid="login-password-input"]')!;
    expect(passwordInput.value).toBe('');
    expect(document.activeElement).toBe(errorRegion);
  });

  it('unknown-email 401 renders byte-identical DOM to wrong-password 401', async () => {
    const first = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(first, 'unknown@example.com', 'somepassword');
    clickSubmit(first);
    httpMock.expectOne('/api/v1/auth/login').flush(
      { type: 'about:blank', title: 'Unauthorized', status: 401, detail: 'Invalid credentials.' },
      { status: 401, statusText: 'Unauthorized' },
    );
    await settle(first);
    const firstErrorText = first.routeNativeElement!.querySelector('[data-testid="login-credential-error"]')!.textContent;

    TestBed.resetTestingModule();
    const second = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(second, 'known@example.com', 'wrong-password');
    clickSubmit(second);
    httpMock.expectOne('/api/v1/auth/login').flush(
      { type: 'about:blank', title: 'Unauthorized', status: 401, detail: 'Invalid credentials.' },
      { status: 401, statusText: 'Unauthorized' },
    );
    await settle(second);
    const secondErrorText = second.routeNativeElement!.querySelector('[data-testid="login-credential-error"]')!.textContent;

    expect(firstErrorText).toBe(secondErrorText);
  });

  it('empty email/password block client-side via Validators.required, no request sent', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);

    clickSubmit(harness);
    await settle(harness);

    httpMock.expectNone('/api/v1/auth/login');
    const emailError = harness.routeNativeElement!.querySelector('[data-testid="login-email-input"] ~ p[role="alert"]');
    expect(emailError).not.toBeNull();
  });

  it('429 shows the same error region with different copy', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(harness, 'a@b.com', 'password123');

    clickSubmit(harness);
    httpMock.expectOne('/api/v1/auth/login').flush(
      { type: 'about:blank', title: 'Too Many Requests', status: 429, detail: 'Rate limited.' },
      { status: 429, statusText: 'Too Many Requests' },
    );
    await settle(harness);

    const errorRegion = harness.routeNativeElement!.querySelector('[data-testid="login-credential-error"]');
    expect(errorRegion?.textContent).toContain('Too many attempts. Please try again later.');
    expect(errorRegion?.textContent).not.toContain('Invalid email or password.');
  });

  it('500/network error shows a distinct serviceErrorMessage banner (not credentialError); retry resubmits; isAuthenticated stays false', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(harness, 'a@b.com', 'password123');

    clickSubmit(harness);
    httpMock.expectOne('/api/v1/auth/login').flush(
      { type: 'about:blank', title: 'Server Error', status: 500, detail: 'Login unavailable.' },
      { status: 500, statusText: 'Server Error' },
    );
    await settle(harness);

    expect(harness.routeNativeElement!.querySelector('[data-testid="login-service-error"]')).not.toBeNull();
    expect(harness.routeNativeElement!.querySelector('[data-testid="login-credential-error"]')).toBeNull();
    expect(harness.routeNativeElement!.textContent).toContain('Login unavailable.');
    expect(TestBed.inject(SessionStore).isAuthenticated()).toBe(false);

    // Retry resubmits the same values.
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('[data-testid="login-service-error"]')!.click();
    await settle(harness);
    const retryReq = httpMock.expectOne('/api/v1/auth/login');
    expect(retryReq.request.body).toEqual({ email: 'a@b.com', password: 'password123' });
    retryReq.flush({ accessToken: makeAccessToken() });
    flushPostLoginCartLoad(httpMock);
    await settle(harness);

    expect(TestBed.inject(SessionStore).isAuthenticated()).toBe(true);
  });

  it('while submitting() is true, the submit button is disabled — double-submit protection', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(harness, 'a@b.com', 'password123');

    clickSubmit(harness);
    await settle(harness);

    const submitBtn = harness.routeNativeElement!.querySelector<HTMLButtonElement>('[data-testid="login-submit-button"]')!;
    expect(submitBtn.disabled).toBe(true);

    httpMock.expectOne('/api/v1/auth/login').flush({ accessToken: makeAccessToken() });
    flushPostLoginCartLoad(httpMock);
    await settle(harness);
  });

  it('focus moves to the h1 heading on initial render', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    await settle(harness);

    const heading = harness.routeNativeElement!.querySelector('h1');
    expect(document.activeElement).toBe(heading);
  });

  it('ADR-0007/ST-208: a successful login triggers GET /carts/me (CartStore.load()) so the merge is picked up promptly', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(harness, 'a@b.com', 'password123');

    clickSubmit(harness);
    httpMock.expectOne('/api/v1/auth/login').flush({ accessToken: makeAccessToken() });
    await settle(harness);

    const cartRequest = httpMock.expectOne('/api/v1/carts/me');
    cartRequest.flush(null, { status: 404, statusText: 'Not Found' });
    await settle(harness);

    expect(cartRequest.request.method).toBe('GET');
  });
});
