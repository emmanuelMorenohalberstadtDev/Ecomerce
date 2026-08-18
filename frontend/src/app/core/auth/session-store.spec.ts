import { TestBed } from '@angular/core/testing';
import { SessionStore } from './session-store';
import { makeAccessToken, makeTokenWithoutDot } from '../../testing/fake-jwt';

describe('SessionStore', () => {
  let store: SessionStore;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    store = TestBed.inject(SessionStore);
  });

  it('starts in the default guest state', () => {
    expect(store.accessToken()).toBeNull();
    expect(store.userId()).toBeNull();
    expect(store.roles()).toEqual([]);
    expect(store.email()).toBeNull();
    expect(store.isAuthenticated()).toBe(false);
  });

  it('setSession decodes a well-formed token and populates userId/roles', () => {
    const token = makeAccessToken({ sub: 'user-99', roles: ['CUSTOMER', 'ADMIN'] });
    store.setSession(token);

    expect(store.accessToken()).toBe(token);
    expect(store.userId()).toBe('user-99');
    expect(store.roles()).toEqual(['CUSTOMER', 'ADMIN']);
    expect(store.isAuthenticated()).toBe(true);
  });

  it('setSession with a malformed token still sets accessToken but falls back userId=null, roles=[]', () => {
    const malformed = makeTokenWithoutDot();
    store.setSession(malformed);

    expect(store.accessToken()).toBe(malformed);
    expect(store.userId()).toBeNull();
    expect(store.roles()).toEqual([]);
    expect(store.isAuthenticated()).toBe(true);
  });

  it('setSession populates email only when explicitly provided (login case)', () => {
    const token = makeAccessToken();
    store.setSession(token, 'shopper@example.test');
    expect(store.email()).toBe('shopper@example.test');
  });

  it('setSession without an email argument leaves email null (bootstrap/reactive-refresh case)', () => {
    const token = makeAccessToken();
    store.setSession(token);
    expect(store.email()).toBeNull();
  });

  it('clearSession resets all four signals back to guest defaults', () => {
    store.setSession(makeAccessToken({ sub: 'user-1', roles: ['CUSTOMER'] }), 'a@b.com');
    expect(store.isAuthenticated()).toBe(true);

    store.clearSession();

    expect(store.accessToken()).toBeNull();
    expect(store.userId()).toBeNull();
    expect(store.roles()).toEqual([]);
    expect(store.email()).toBeNull();
    expect(store.isAuthenticated()).toBe(false);
  });
});
