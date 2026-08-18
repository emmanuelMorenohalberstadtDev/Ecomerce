import { TestBed } from '@angular/core/testing';
import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { refreshInterceptor } from './refresh.interceptor';
import { SessionStore } from '../auth/session-store';
import { makeAccessToken } from '../../testing/fake-jwt';

describe('refreshInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let sessionStore: SessionStore;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([refreshInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    sessionStore = TestBed.inject(SessionStore);
    router = TestBed.inject(Router);
  });

  afterEach(() => httpMock.verify());

  it('on a 401 for an authenticated request, refreshes via the coordinator and replays the original request once with the new token', () => {
    sessionStore.setSession(makeAccessToken({ sub: 'old' }));
    let result: unknown;
    http.get('/api/v1/products').subscribe((value) => (result = value));

    httpMock.expectOne('/api/v1/products').flush(null, { status: 401, statusText: 'Unauthorized' });

    const newToken = makeAccessToken({ sub: 'new' });
    httpMock.expectOne('/api/v1/auth/refresh').flush({ accessToken: newToken });

    const replay = httpMock.expectOne('/api/v1/products');
    expect(replay.request.headers.get('Authorization')).toBe(`Bearer ${newToken}`);
    replay.flush({ ok: true });

    expect(result).toEqual({ ok: true });
  });

  it('does not retry a second time if the replayed request also 401s (infinite-loop guard)', () => {
    sessionStore.setSession(makeAccessToken());
    let capturedError: unknown;
    http.get('/api/v1/products').subscribe({ error: (err) => (capturedError = err) });

    httpMock.expectOne('/api/v1/products').flush(null, { status: 401, statusText: 'Unauthorized' });
    httpMock.expectOne('/api/v1/auth/refresh').flush({ accessToken: makeAccessToken() });

    const replay = httpMock.expectOne('/api/v1/products');
    replay.flush(null, { status: 401, statusText: 'Unauthorized' });

    // No further refresh or replay is triggered — httpMock.verify() in afterEach proves no
    // unexpected outstanding requests remain.
    expect(capturedError).toBeInstanceOf(HttpErrorResponse);
    expect((capturedError as HttpErrorResponse).status).toBe(401);
  });

  it('passes a 401 through unchanged when SessionStore already reads unauthenticated (no refresh attempted)', () => {
    let capturedError: unknown;
    http.get('/api/v1/products').subscribe({ error: (err) => (capturedError = err) });

    httpMock.expectOne('/api/v1/products').flush(null, { status: 401, statusText: 'Unauthorized' });

    // httpMock.verify() (afterEach) fails if a refresh request was unexpectedly made.
    expect(capturedError).toBeInstanceOf(HttpErrorResponse);
    expect((capturedError as HttpErrorResponse).status).toBe(401);
  });

  it('navigates to /auth/login with returnUrl when the refresh itself fails during a 401 retry', () => {
    const navigateSpy = spyOn(router, 'navigate');
    sessionStore.setSession(makeAccessToken());

    let capturedError: unknown;
    http.get('/api/v1/products').subscribe({ error: (err) => (capturedError = err) });

    httpMock.expectOne('/api/v1/products').flush(null, { status: 401, statusText: 'Unauthorized' });
    httpMock.expectOne('/api/v1/auth/refresh').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(navigateSpy).toHaveBeenCalledWith(['/auth/login'], {
      queryParams: { returnUrl: router.routerState.snapshot.url },
    });
    expect(capturedError).toBeTruthy();
  });

  it('does not attempt a refresh on a 401 from an auth endpoint itself', () => {
    let capturedError: unknown;
    http.post('/api/v1/auth/login', {}).subscribe({ error: (err) => (capturedError = err) });

    httpMock.expectOne('/api/v1/auth/login').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(capturedError).toBeInstanceOf(HttpErrorResponse);
  });
});
