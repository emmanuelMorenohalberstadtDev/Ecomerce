import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { AuthRefreshCoordinator } from './auth-refresh-coordinator';
import { SessionStore } from './session-store';
import { makeAccessToken } from '../../testing/fake-jwt';

describe('AuthRefreshCoordinator', () => {
  let coordinator: AuthRefreshCoordinator;
  let sessionStore: SessionStore;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    coordinator = TestBed.inject(AuthRefreshCoordinator);
    sessionStore = TestBed.inject(SessionStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('populates SessionStore on a successful refresh', () => {
    coordinator.refresh().subscribe();
    const token = makeAccessToken({ sub: 'user-1' });
    httpMock.expectOne('/api/v1/auth/refresh').flush({ accessToken: token });

    expect(sessionStore.isAuthenticated()).toBe(true);
    expect(sessionStore.accessToken()).toBe(token);
  });

  it('clears SessionStore BEFORE the error propagates to the caller on failure', () => {
    sessionStore.setSession(makeAccessToken(), 'a@b.com');
    expect(sessionStore.isAuthenticated()).toBe(true);

    let sawClearedStoreAtErrorTime = false;
    coordinator.refresh().subscribe({
      error: () => {
        // At the moment the error callback runs, clearSession() must already have happened.
        sawClearedStoreAtErrorTime = !sessionStore.isAuthenticated();
      },
    });

    httpMock.expectOne('/api/v1/auth/refresh').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(sawClearedStoreAtErrorTime).toBe(true);
    expect(sessionStore.isAuthenticated()).toBe(false);
  });

  // TC-ADR6-2 — single-flight guarantee under concurrent triggers ────────────────────────────

  it('collapses two concurrent refresh() calls into exactly one outstanding HTTP request, both resolving identically', () => {
    let firstResult: unknown;
    let secondResult: unknown;

    coordinator.refresh().subscribe((response) => (firstResult = response));
    coordinator.refresh().subscribe((response) => (secondResult = response));

    // Exactly one outstanding request proves the second call joined the first's in-flight
    // observable rather than starting its own.
    const token = makeAccessToken({ sub: 'shared-user' });
    httpMock.expectOne('/api/v1/auth/refresh').flush({ accessToken: token });

    expect(firstResult).toEqual({ accessToken: token });
    expect(secondResult).toEqual({ accessToken: token });
    expect(firstResult).toEqual(secondResult as object);
  });

  it('starts a fresh HTTP request for a THIRD call made after the in-flight one has settled', () => {
    coordinator.refresh().subscribe();
    httpMock.expectOne('/api/v1/auth/refresh').flush({ accessToken: makeAccessToken() });

    // finalize() has cleared inFlight$ by now — a later call is NOT permanently cached: a second
    // round of refresh() must issue a brand-new HTTP request rather than replaying the first.
    const secondToken = makeAccessToken({ sub: 'second-round' });
    let secondResult: unknown;
    coordinator.refresh().subscribe((response) => (secondResult = response));
    httpMock.expectOne('/api/v1/auth/refresh').flush({ accessToken: secondToken });

    expect(secondResult).toEqual({ accessToken: secondToken });
  });

  it('getInFlight() returns null when no refresh is under way', () => {
    expect(coordinator.getInFlight()).toBeNull();
  });

  it('getInFlight() returns the shared observable while a refresh is outstanding, then null again after it settles', () => {
    coordinator.refresh().subscribe();
    expect(coordinator.getInFlight()).not.toBeNull();

    httpMock.expectOne('/api/v1/auth/refresh').flush({ accessToken: makeAccessToken() });

    expect(coordinator.getInFlight()).toBeNull();
  });
});
