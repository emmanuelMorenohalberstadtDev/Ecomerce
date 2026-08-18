import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { problemDetailsInterceptor } from './problem-details.interceptor';
import type { ApiError } from '../api/api-error.model';

describe('problemDetailsInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([problemDetailsInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('maps a full RFC 9457 problem-detail body to the matching ApiError fields', () => {
    let captured: ApiError | undefined;
    http.get('/api/v1/products/1').subscribe({ error: (err: ApiError) => (captured = err) });

    httpMock.expectOne('/api/v1/products/1').flush(
      {
        type: 'https://example.com/problems/not-found',
        title: 'Not Found',
        status: 404,
        detail: 'Product not found.',
        instance: '/api/v1/products/1',
      },
      { status: 404, statusText: 'Not Found' },
    );

    expect(captured).toEqual({
      type: 'https://example.com/problems/not-found',
      title: 'Not Found',
      status: 404,
      detail: 'Product not found.',
      instance: '/api/v1/products/1',
    });
  });

  it('falls back to genericMessageFor(status) when "detail" is missing from the body', () => {
    let captured: ApiError | undefined;
    http.get('/api/v1/products/1').subscribe({ error: (err: ApiError) => (captured = err) });

    httpMock
      .expectOne('/api/v1/products/1')
      .flush({ type: 'about:blank', title: 'Server Error', status: 500 }, { status: 500, statusText: 'Server Error' });

    expect(captured?.detail).toBe('Something went wrong on our end. Please try again.');
    expect(captured?.status).toBe(500);
  });

  it('falls back to a generic ApiError when the error body is not an object', () => {
    let captured: ApiError | undefined;
    http.get('/api/v1/products/1').subscribe({ error: (err: ApiError) => (captured = err) });

    httpMock.expectOne('/api/v1/products/1').flush('plain text error', { status: 500, statusText: 'Server Error' });

    expect(captured?.type).toBe('about:blank');
    expect(captured?.title).toBe('Unexpected error');
    expect(captured?.status).toBe(500);
    expect(captured?.detail).toBe('Something went wrong on our end. Please try again.');
  });

  it('uses distinct "can\'t connect" copy for status 0 (network error) vs >=500', () => {
    let networkErrorCaptured: ApiError | undefined;
    http.get('/api/v1/products/1').subscribe({ error: (err: ApiError) => (networkErrorCaptured = err) });
    httpMock.expectOne('/api/v1/products/1').error(new ProgressEvent('network error'), { status: 0 });

    let serverErrorCaptured: ApiError | undefined;
    http.get('/api/v1/products/2').subscribe({ error: (err: ApiError) => (serverErrorCaptured = err) });
    httpMock.expectOne('/api/v1/products/2').flush('oops', { status: 500, statusText: 'Server Error' });

    expect(networkErrorCaptured?.detail).toBe("Can't connect right now. Check your connection and try again.");
    expect(serverErrorCaptured?.detail).toBe('Something went wrong on our end. Please try again.');
    expect(networkErrorCaptured?.detail).not.toBe(serverErrorCaptured?.detail);
  });

  it('uses the generic (non-5xx, non-0) fallback copy for a 4xx body missing detail', () => {
    let captured: ApiError | undefined;
    http.get('/api/v1/products/1').subscribe({ error: (err: ApiError) => (captured = err) });

    httpMock.expectOne('/api/v1/products/1').flush({ status: 418 }, { status: 418, statusText: "I'm a teapot" });

    expect(captured?.detail).toBe('Something went wrong. Please try again.');
  });
});
