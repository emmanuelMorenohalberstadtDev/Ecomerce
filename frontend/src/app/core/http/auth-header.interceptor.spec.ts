import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { authHeaderInterceptor } from './auth-header.interceptor';
import { SessionStore } from '../auth/session-store';
import { makeAccessToken } from '../../testing/fake-jwt';

describe('authHeaderInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let sessionStore: SessionStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authHeaderInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    sessionStore = TestBed.inject(SessionStore);
  });

  afterEach(() => httpMock.verify());

  const authEndpoints = [
    '/api/v1/auth/register',
    '/api/v1/auth/login',
    '/api/v1/auth/refresh',
    '/api/v1/auth/logout',
  ];

  for (const url of authEndpoints) {
    it(`never attaches a bearer header to ${url} even when authenticated`, () => {
      sessionStore.setSession(makeAccessToken());
      http.post(url, {}).subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush(null);
    });
  }

  it('attaches Authorization: Bearer <token> to a non-auth request when authenticated', () => {
    const token = makeAccessToken();
    sessionStore.setSession(token);
    http.get('/api/v1/products').subscribe();
    const req = httpMock.expectOne('/api/v1/products');
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
    req.flush({});
  });

  it('adds no Authorization header to a non-auth request when anonymous', () => {
    http.get('/api/v1/products').subscribe();
    const req = httpMock.expectOne('/api/v1/products');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });
});
