import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { RegisterComponent } from './register.component';
import { HTTP_INTERCEPTORS } from '../../../../core/http';

async function createHarness(url = '/register'): Promise<RouterTestingHarness> {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors(HTTP_INTERCEPTORS)),
      provideHttpClientTesting(),
      provideRouter([{ path: 'register', component: RegisterComponent }, { path: '**', component: RegisterComponent }]),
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

/** Clicks the real "Create account" submit button, exercising the actual DOM submit path. */
function clickSubmit(harness: RouterTestingHarness): void {
  harness.routeNativeElement!.querySelector<HTMLButtonElement>('[data-testid="register-submit-button"]')!.click();
}

describe('RegisterComponent', () => {
  let httpMock: HttpTestingController;

  afterEach(() => httpMock.verify());

  function fillForm(harness: RouterTestingHarness, email: string, password: string): void {
    const emailInput = harness.routeNativeElement!.querySelector<HTMLInputElement>('[data-testid="register-email-input"]')!;
    const passwordInput = harness.routeNativeElement!.querySelector<HTMLInputElement>('[data-testid="register-password-input"]')!;
    emailInput.value = email;
    emailInput.dispatchEvent(new Event('input'));
    passwordInput.value = password;
    passwordInput.dispatchEvent(new Event('input'));
    harness.detectChanges();
  }

  it('clicking Create account submits the form via ngSubmit and fires the request', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(harness, 'a@b.com', 'x'.repeat(12));

    clickSubmit(harness);
    await settle(harness);

    const req = httpMock.expectOne('/api/v1/auth/register');
    expect(req.request.method).toBe('POST');
    req.flush(null, { status: 201, statusText: 'Created' });
    await settle(harness);

    expect(harness.routeNativeElement!.querySelector('[data-testid="register-outcome-heading"]')).not.toBeNull();
  });

  it('valid email + 12-char password: POST fires, 201 shows a single outcome screen + login link', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(harness, 'new@example.com', 'x'.repeat(12));

    clickSubmit(harness);
    const req = httpMock.expectOne('/api/v1/auth/register');
    expect(req.request.method).toBe('POST');
    req.flush(null, { status: 201, statusText: 'Created' });
    await settle(harness);

    const heading = harness.routeNativeElement!.querySelector('[data-testid="register-outcome-heading"]');
    expect(heading).not.toBeNull();
    expect(harness.routeNativeElement!.querySelector('[data-testid="register-outcome-login-link"]')).not.toBeNull();
  });

  it('password shorter than 12 chars blocks client-side via Validators.minLength(12), no request sent', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(harness, 'a@b.com', 'short1234'); // 9 chars

    clickSubmit(harness);
    await settle(harness);

    httpMock.expectNone('/api/v1/auth/register');
    const passwordError = harness.routeNativeElement!.querySelector('[data-testid="register-password-input"] ~ p[role="alert"]');
    expect(passwordError).not.toBeNull();
  });

  it('duplicate-email 201 renders BYTE-IDENTICAL DOM to a new-email 201 (anti-enumeration)', async () => {
    const newEmail = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(newEmail, 'brand-new@example.com', 'x'.repeat(12));
    clickSubmit(newEmail);
    httpMock.expectOne('/api/v1/auth/register').flush(null, { status: 201, statusText: 'Created' });
    await settle(newEmail);
    const newEmailHtml = newEmail.routeNativeElement!.innerHTML;
    expect(newEmailHtml).not.toContain('already exists');

    TestBed.resetTestingModule();
    const duplicate = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(duplicate, 'existing@example.com', 'x'.repeat(12));
    clickSubmit(duplicate);
    httpMock.expectOne('/api/v1/auth/register').flush(null, { status: 201, statusText: 'Created' });
    await settle(duplicate);
    const duplicateHtml = duplicate.routeNativeElement!.innerHTML;

    expect(duplicateHtml).toBe(newEmailHtml);
    expect(duplicateHtml).not.toContain('already exists');
  });

  it('invalid email format blocks client-side via Validators.email', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(harness, 'not-an-email', 'x'.repeat(12));

    clickSubmit(harness);
    await settle(harness);

    httpMock.expectNone('/api/v1/auth/register');
    const emailError = harness.routeNativeElement!.querySelector('[data-testid="register-email-input"] ~ p[role="alert"]');
    expect(emailError).not.toBeNull();
  });

  it('both fields empty show both required errors simultaneously via markAllAsTouched(), no request', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);

    clickSubmit(harness);
    await settle(harness);

    httpMock.expectNone('/api/v1/auth/register');
    const emailError = harness.routeNativeElement!.querySelector('[data-testid="register-email-input"] ~ p[role="alert"]');
    const passwordError = harness.routeNativeElement!.querySelector('[data-testid="register-password-input"] ~ p[role="alert"]');
    expect(emailError).not.toBeNull();
    expect(passwordError).not.toBeNull();
  });

  it('500/network error shows serviceErrorMessage (not the outcome screen); password field is cleared even on this path; re-filling and retrying succeeds', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(harness, 'a@b.com', 'x'.repeat(12));

    clickSubmit(harness);
    httpMock.expectOne('/api/v1/auth/register').flush(
      { type: 'about:blank', title: 'Server Error', status: 500, detail: 'Registration unavailable.' },
      { status: 500, statusText: 'Server Error' },
    );
    await settle(harness);

    expect(harness.routeNativeElement!.querySelector('[data-testid="register-outcome-heading"]')).toBeNull();
    expect(harness.routeNativeElement!.querySelector('[data-testid="register-service-error"]')).not.toBeNull();
    expect(harness.routeNativeElement!.textContent).toContain('Registration unavailable.');
    const passwordInput = harness.routeNativeElement!.querySelector<HTMLInputElement>('[data-testid="register-password-input"]')!;
    expect(passwordInput.value).toBe('');

    // Password was cleared (RegisterComponent clears it after every outcome, including this one)
    // so a bare retry click would fail client-side validation (empty password) and never reach
    // the network — the user must re-enter it first, then Retry resubmits.
    passwordInput.value = 'x'.repeat(12);
    passwordInput.dispatchEvent(new Event('input'));
    harness.detectChanges();

    harness.routeNativeElement!.querySelector<HTMLButtonElement>('[data-testid="register-service-error"]')!.click();
    await settle(harness);
    httpMock.expectOne('/api/v1/auth/register').flush(null, { status: 201, statusText: 'Created' });
    await settle(harness);
    expect(harness.routeNativeElement!.querySelector('[data-testid="register-outcome-heading"]')).not.toBeNull();
  });

  it('password boundary: exactly 12 and exactly 72 chars are valid; 73 chars blocks via Validators.maxLength(72)', async () => {
    const at12 = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(at12, 'a@b.com', 'x'.repeat(12));
    clickSubmit(at12);
    httpMock.expectOne('/api/v1/auth/register').flush(null, { status: 201, statusText: 'Created' });
    await settle(at12);
    expect(at12.routeNativeElement!.querySelector('[data-testid="register-outcome-heading"]')).not.toBeNull();

    TestBed.resetTestingModule();
    const at72 = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(at72, 'a@b.com', 'x'.repeat(72));
    clickSubmit(at72);
    httpMock.expectOne('/api/v1/auth/register').flush(null, { status: 201, statusText: 'Created' });
    await settle(at72);
    expect(at72.routeNativeElement!.querySelector('[data-testid="register-outcome-heading"]')).not.toBeNull();

    TestBed.resetTestingModule();
    const at73 = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(at73, 'a@b.com', 'x'.repeat(73));
    clickSubmit(at73);
    await settle(at73);
    httpMock.expectNone('/api/v1/auth/register');
  });

  it('400 (server validation) shows validationErrorMessage banner, not the outcome screen', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(harness, 'a@b.com', 'x'.repeat(12));

    clickSubmit(harness);
    httpMock.expectOne('/api/v1/auth/register').flush(
      { type: 'about:blank', title: 'Bad Request', status: 400, detail: 'Password too weak.' },
      { status: 400, statusText: 'Bad Request' },
    );
    await settle(harness);

    expect(harness.routeNativeElement!.querySelector('[data-testid="register-outcome-heading"]')).toBeNull();
    const validationError = harness.routeNativeElement!.querySelector('[data-testid="register-validation-error"]');
    expect(validationError).not.toBeNull();
    expect(validationError!.textContent).toContain('Password too weak.');
    expect(harness.routeNativeElement!.querySelector('[data-testid="register-service-error"]')).toBeNull();
  });

  it('while submitting() is true, the submit button is disabled — double-submit protection', async () => {
    const harness = await createHarness();
    httpMock = TestBed.inject(HttpTestingController);
    fillForm(harness, 'a@b.com', 'x'.repeat(12));

    clickSubmit(harness);
    await settle(harness);

    const submitBtn = harness.routeNativeElement!.querySelector<HTMLButtonElement>('[data-testid="register-submit-button"]')!;
    expect(submitBtn.disabled).toBe(true);

    httpMock.expectOne('/api/v1/auth/register').flush(null, { status: 201, statusText: 'Created' });
    await settle(harness);
  });
});
