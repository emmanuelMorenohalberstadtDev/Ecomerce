import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, type TestRequest } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ProductDetailComponent } from './product-detail.component';
import { makeCategory, makeProduct } from '../../../../testing/product-fixtures';
import { HTTP_INTERCEPTORS } from '../../../../core/http';

async function createHarness(id = 'p-1'): Promise<RouterTestingHarness> {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors(HTTP_INTERCEPTORS)),
      provideHttpClientTesting(),
      provideRouter([{ path: 'catalog/:id', component: ProductDetailComponent }]),
    ],
  });
  return RouterTestingHarness.create(`/catalog/${id}`);
}

async function settle(harness: RouterTestingHarness): Promise<void> {
  for (let i = 0; i < 20; i++) {
    harness.detectChanges();
    await Promise.resolve();
  }
}

describe('ProductDetailComponent', () => {
  let httpMock: HttpTestingController;

  afterEach(() => httpMock.verify());

  function expectProductRequest(id: string): TestRequest {
    return httpMock.expectOne((r) => r.url === `/api/v1/products/${id}`);
  }

  function expectCategoryRequest(id: string): TestRequest {
    return httpMock.expectOne((r) => r.url === `/api/v1/categories/${id}`);
  }

  it('renders an ACTIVE product\'s name/description/image/category/price verbatim, no arithmetic', async () => {
    const harness = await createHarness('p-1');
    httpMock = TestBed.inject(HttpTestingController);
    const product = makeProduct({
      id: 'p-1',
      name: 'Alpine Boots',
      description: 'Warm, waterproof winter boots.',
      categoryId: 'cat-1',
      basePrice: { amount: '199.99', currency: 'USD' },
    });
    expectProductRequest('p-1').flush(product);
    await settle(harness);
    expectCategoryRequest('cat-1').flush(makeCategory({ id: 'cat-1', name: 'Footwear' }));
    await settle(harness);

    const text = harness.routeNativeElement!.textContent ?? '';
    expect(text).toContain('Alpine Boots');
    expect(text).toContain('Warm, waterproof winter boots.');
    expect(text).toContain('$199.99');
    expect(text).toContain('Footwear');
  });

  it('moves focus to <h1> after render in the success state', async () => {
    const harness = await createHarness('p-1');
    httpMock = TestBed.inject(HttpTestingController);
    expectProductRequest('p-1').flush(makeProduct({ id: 'p-1', categoryId: 'cat-1' }));
    await settle(harness);
    expectCategoryRequest('cat-1').flush(makeCategory({ id: 'cat-1' }));
    await settle(harness);

    const heading = harness.routeNativeElement!.querySelector('h1');
    expect(document.activeElement).toBe(heading);
  });

  it('renders a placeholder glyph and no <img> when the product has zero images', async () => {
    const harness = await createHarness('p-1');
    httpMock = TestBed.inject(HttpTestingController);
    expectProductRequest('p-1').flush(makeProduct({ id: 'p-1', categoryId: 'cat-1', images: [] }));
    await settle(harness);
    expectCategoryRequest('cat-1').flush(makeCategory({ id: 'cat-1' }));
    await settle(harness);

    expect(harness.routeNativeElement!.querySelector('img')).toBeNull();
    expect(harness.routeNativeElement!.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it('picks the image with the lowest displayOrder when multiple images are present', async () => {
    const harness = await createHarness('p-1');
    httpMock = TestBed.inject(HttpTestingController);
    expectProductRequest('p-1').flush(
      makeProduct({
        id: 'p-1',
        categoryId: 'cat-1',
        images: [
          { imageUrl: 'https://example.com/second.jpg', displayOrder: 3 },
          { imageUrl: 'https://example.com/first.jpg', displayOrder: 1 },
        ],
      }),
    );
    await settle(harness);
    expectCategoryRequest('cat-1').flush(makeCategory({ id: 'cat-1' }));
    await settle(harness);

    const img: HTMLImageElement = harness.routeNativeElement!.querySelector('img')!;
    expect(img.src).toContain('first.jpg');
  });

  // ── error states ─────────────────────────────────────────────────────────────────────────
  //
  // asApiError() (core/api/api-error.model.ts) unwraps rxResource's ResourceWrappedError.cause
  // to recover the real ApiError, so isNotFound()/isServiceError()/errorMessage() all see the
  // mocked Problem Details response as intended.

  it('a 404 renders the "Product not found" UI, not the generic ErrorRetryPanel', async () => {
    const harness = await createHarness('missing-id');
    httpMock = TestBed.inject(HttpTestingController);
    expectProductRequest('missing-id').flush(
      { type: 'about:blank', title: 'Not Found', status: 404, detail: 'Product not found.' },
      { status: 404, statusText: 'Not Found' },
    );
    await settle(harness);

    expect(harness.routeNativeElement!.querySelector('[data-testid="product-not-found-back-link"]')).not.toBeNull();
    expect(harness.routeNativeElement!.querySelector('[data-testid="product-detail-retry"]')).toBeNull();
    expect(harness.routeNativeElement!.textContent).toContain("We couldn't find that product.");
    expect(harness.routeNativeElement!.querySelector('app-price')).toBeNull();
    expect(harness.routeNativeElement!.querySelector('img')).toBeNull();
  });

  it('a RETIRED product id (also a 404 per the backend contract) renders byte-identical DOM to an unknown id', async () => {
    // catalog-openapi.yaml: RETIRED is 404 for every caller — the frontend has no way to (and
    // must not attempt to) distinguish "retired" from "never existed". Both collapse into the
    // same "Product not found" branch — either way, byte-identical DOM holds.
    const retired = await createHarness('retired-id');
    httpMock = TestBed.inject(HttpTestingController);
    expectProductRequest('retired-id').flush(
      { type: 'about:blank', title: 'Not Found', status: 404, detail: 'Product not found.' },
      { status: 404, statusText: 'Not Found' },
    );
    await settle(retired);
    const retiredHtml = retired.routeNativeElement!.innerHTML;

    TestBed.resetTestingModule();
    const unknown = await createHarness('unknown-id');
    httpMock = TestBed.inject(HttpTestingController);
    expectProductRequest('unknown-id').flush(
      { type: 'about:blank', title: 'Not Found', status: 404, detail: 'Product not found.' },
      { status: 404, statusText: 'Not Found' },
    );
    await settle(unknown);
    const unknownHtml = unknown.routeNativeElement!.innerHTML;

    expect(retiredHtml).toBe(unknownHtml);
  });

  it('a non-404 error shows the ErrorRetryPanel wired to reload()', async () => {
    const harness = await createHarness('p-1');
    httpMock = TestBed.inject(HttpTestingController);
    expectProductRequest('p-1').flush(
      { type: 'about:blank', title: 'Server Error', status: 500, detail: 'Catalog unavailable.' },
      { status: 500, statusText: 'Server Error' },
    );
    await settle(harness);

    const panel = harness.routeNativeElement!.querySelector('[data-testid="product-detail-retry"]');
    expect(panel).not.toBeNull();

    (panel as HTMLButtonElement).click();
    await settle(harness);

    expectProductRequest('p-1').flush(makeProduct({ id: 'p-1', categoryId: 'cat-1' }));
    await settle(harness);
    expectCategoryRequest('cat-1').flush(makeCategory({ id: 'cat-1' }));
    await settle(harness);

    expect(harness.routeNativeElement!.querySelector('[data-testid="product-detail-retry"]')).toBeNull();
  });

  it('moves focus to <h1> after render in the not-found state too', async () => {
    const harness = await createHarness('missing-id');
    httpMock = TestBed.inject(HttpTestingController);
    expectProductRequest('missing-id').flush(
      { type: 'about:blank', title: 'Not Found', status: 404, detail: 'Product not found.' },
      { status: 404, statusText: 'Not Found' },
    );
    await settle(harness);

    const heading = harness.routeNativeElement!.querySelector('h1');
    expect(document.activeElement).toBe(heading);
  });

  it('categoryResource erroring/loading independently does not block the rest of the detail page; the breadcrumb simply does not render', async () => {
    const harness = await createHarness('p-1');
    httpMock = TestBed.inject(HttpTestingController);
    expectProductRequest('p-1').flush(makeProduct({ id: 'p-1', name: 'Alpine Boots', categoryId: 'cat-1' }));
    await settle(harness);
    expectCategoryRequest('cat-1').flush(
      { type: 'about:blank', title: 'Server Error', status: 500, detail: 'Category lookup failed.' },
      { status: 500, statusText: 'Server Error' },
    );
    await settle(harness);

    expect(harness.routeNativeElement!.querySelector('[data-testid="product-detail-category-link"]')).toBeNull();
    // The rest of the page (name, price) is unaffected by the categoryResource failure.
    expect(harness.routeNativeElement!.textContent).toContain('Alpine Boots');
    expect(harness.routeNativeElement!.querySelector('app-price')).not.toBeNull();
    expect(harness.routeNativeElement!.querySelector('[data-testid="product-detail-retry"]')).toBeNull();
  });

  // ST-102 AC-4 (out-of-stock) is intentionally NOT tested — product-owner-descoped, per the plan.

  // ── ST-202: quantity selector + Add-to-cart ────────────────────────────────────────────────

  it('ST-202 AC-1: the quantity selector defaults to 1 and Add to cart posts that default', async () => {
    const harness = await createHarness('p-1');
    httpMock = TestBed.inject(HttpTestingController);
    expectProductRequest('p-1').flush(makeProduct({ id: 'p-1', categoryId: 'cat-1' }));
    await settle(harness);
    expectCategoryRequest('cat-1').flush(makeCategory({ id: 'cat-1' }));
    await settle(harness);

    const qtyInput = harness.routeNativeElement!.querySelector<HTMLInputElement>(
      '[data-testid="product-detail-quantity-input"]',
    )!;
    expect(qtyInput.value).toBe('1');

    harness.routeNativeElement!
      .querySelector<HTMLButtonElement>('[data-testid="product-detail-add-to-cart"]')!
      .click();
    await settle(harness);

    const req = httpMock.expectOne('/api/v1/carts/me/items');
    expect(req.request.body).toEqual({ productId: 'p-1', quantity: 1 });
    req.flush({ id: 'c1', status: 'ACTIVE', items: [], subtotal: null });
  });

  it('ST-202 AC-2: incrementing the stepper before adding posts the chosen quantity', async () => {
    const harness = await createHarness('p-1');
    httpMock = TestBed.inject(HttpTestingController);
    expectProductRequest('p-1').flush(makeProduct({ id: 'p-1', categoryId: 'cat-1' }));
    await settle(harness);
    expectCategoryRequest('cat-1').flush(makeCategory({ id: 'cat-1' }));
    await settle(harness);

    harness.routeNativeElement!
      .querySelector<HTMLButtonElement>('[data-testid="product-detail-quantity-increment"]')!
      .click();
    // A change-detection flush between clicks is required here: the stepper reads its current
    // value from the `[value]` input binding (never mutates its own state — see
    // QuantityStepperComponent's "controlled component" contract), which only reflects the
    // parent's updated `selectedQuantity` signal after CD re-evaluates the template — exactly
    // what a real click event triggers via zone.js in the browser, unlike two back-to-back
    // synthetic `.click()` calls with no intervening tick.
    await settle(harness);
    harness.routeNativeElement!
      .querySelector<HTMLButtonElement>('[data-testid="product-detail-quantity-increment"]')!
      .click();
    await settle(harness);

    harness.routeNativeElement!
      .querySelector<HTMLButtonElement>('[data-testid="product-detail-add-to-cart"]')!
      .click();
    await settle(harness);

    const req = httpMock.expectOne('/api/v1/carts/me/items');
    expect(req.request.body).toEqual({ productId: 'p-1', quantity: 3 });
    req.flush({ id: 'c1', status: 'ACTIVE', items: [], subtotal: null });
  });
});
