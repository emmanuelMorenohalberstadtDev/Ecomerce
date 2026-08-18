import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, UrlTree, type ActivatedRouteSnapshot, type RouterStateSnapshot } from '@angular/router';
import { isObservable, type Observable } from 'rxjs';
import { authGuard } from './auth.guard';
import { AuthRefreshCoordinator } from './auth-refresh-coordinator';
import { SessionStore } from './session-store';
import { makeAccessToken } from '../../testing/fake-jwt';

function stateFor(url: string): RouterStateSnapshot {
  return { url } as RouterStateSnapshot;
}

const noopRoute = {} as ActivatedRouteSnapshot;

describe('authGuard', () => {
  let sessionStore: SessionStore;
  let coordinator: AuthRefreshCoordinator;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    sessionStore = TestBed.inject(SessionStore);
    coordinator = TestBed.inject(AuthRefreshCoordinator);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  describe('no in-flight refresh (synchronous signal read)', () => {
    it('returns true when SessionStore reads authenticated', () => {
      sessionStore.setSession(makeAccessToken());
      const result = TestBed.runInInjectionContext(() => authGuard(noopRoute, stateFor('/catalog/1')));
      expect(result).toBe(true);
    });

    it('returns a UrlTree to /auth/login with returnUrl when anonymous', () => {
      const result = TestBed.runInInjectionContext(() => authGuard(noopRoute, stateFor('/catalog/1')));
      expect(result instanceof UrlTree).toBe(true);
      const tree = result as UrlTree;
      expect(tree.toString()).toContain('/auth/login');
      expect(tree.queryParams['returnUrl']).toBe('/catalog/1');
    });
  });

  describe('TC-ADR6-3: refresh in-flight — guard awaits it rather than trusting the stale sync signal', () => {
    it('does not redirect immediately even though the sync signal currently reads false', () => {
      coordinator.refresh().subscribe(); // starts the in-flight refresh, left unflushed
      expect(sessionStore.isAuthenticated()).toBe(false);

      const result = TestBed.runInInjectionContext(() => authGuard(noopRoute, stateFor('/catalog/1')));

      // Must be the pending Observable path, not an immediate UrlTree/boolean decided off the
      // stale sync signal.
      expect(isObservable(result)).toBe(true);

      httpMock.expectOne('/api/v1/auth/refresh').flush({ accessToken: makeAccessToken() });
    });

    it('resolves true once the in-flight refresh succeeds, even though the sync signal was false at invocation time', (done) => {
      coordinator.refresh().subscribe();
      expect(sessionStore.isAuthenticated()).toBe(false);

      const result = TestBed.runInInjectionContext(() => authGuard(noopRoute, stateFor('/catalog/1')));
      (result as Observable<boolean | UrlTree>).subscribe((value) => {
        expect(value).toBe(true);
        done();
      });

      httpMock.expectOne('/api/v1/auth/refresh').flush({ accessToken: makeAccessToken() });
    });

    it('resolves to a UrlTree with returnUrl when the in-flight refresh fails (401)', (done) => {
      coordinator.refresh().subscribe({ error: () => undefined });
      expect(sessionStore.isAuthenticated()).toBe(false);

      const result = TestBed.runInInjectionContext(() => authGuard(noopRoute, stateFor('/checkout')));
      (result as Observable<boolean | UrlTree>).subscribe((value) => {
        expect(value instanceof UrlTree).toBe(true);
        const tree = value as UrlTree;
        expect(tree.toString()).toContain('/auth/login');
        expect(tree.queryParams['returnUrl']).toBe('/checkout');
        done();
      });

      httpMock.expectOne('/api/v1/auth/refresh').flush(null, { status: 401, statusText: 'Unauthorized' });
    });
  });
});
