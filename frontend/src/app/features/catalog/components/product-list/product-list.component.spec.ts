import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, type TestRequest } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ProductListComponent } from './product-list.component';
import { LiveAnnouncerService } from '../../../../shared/a11y/live-announcer.service';
import { makeCategory, makePage, makeProduct } from '../../../../testing/product-fixtures';
import type { Category } from '../../models/category.model';
import type { Product } from '../../models/product.model';
import { HTTP_INTERCEPTORS } from '../../../../core/http';

async function createHarness(url = '/catalog'): Promise<RouterTestingHarness> {
  TestBed.configureTestingModule({
    providers: [
      // The real interceptor chain — errorMessage() reads the MAPPED ApiError.detail, not a raw
      // HttpErrorResponse, so problemDetailsInterceptor must run for mocked error bodies to reach
      // the component as intended.
      provideHttpClient(withInterceptors(HTTP_INTERCEPTORS)),
      provideHttpClientTesting(),
      provideRouter([{ path: 'catalog', component: ProductListComponent }]),
    ],
  });
  return RouterTestingHarness.create(url);
}

/**
 * Flushes pending router-navigation/rxResource-loader microtasks and re-renders. Deliberately
 * does NOT use `ComponentFixture.whenStable()` — empirically, waiting on NgZone stability here
 * was unreliable (router navigation kicked off from a raw DOM `.click()` sometimes left
 * `whenStable()` unresolved for multiple seconds, well past when the underlying work had in fact
 * completed), so this polls forward across several real microtask turns instead.
 */
async function settle(harness: RouterTestingHarness): Promise<void> {
  for (let i = 0; i < 20; i++) {
    harness.detectChanges();
    await Promise.resolve();
  }
}

describe('ProductListComponent', () => {
  let httpMock: HttpTestingController;

  afterEach(() => httpMock.verify());

  function expectProductsRequest(): TestRequest {
    return httpMock.expectOne((r) => r.url === '/api/v1/products');
  }

  function expectCategoriesRequest(): TestRequest {
    return httpMock.expectOne((r) => r.url === '/api/v1/categories');
  }

  async function flushInitial(
    harness: RouterTestingHarness,
    products: readonly Product[],
    categories: readonly Category[] = [makeCategory()],
    productPageOverrides: Partial<ReturnType<typeof makePage<Product>>> = {},
  ): Promise<void> {
    httpMock = TestBed.inject(HttpTestingController);
    expectCategoriesRequest().flush(makePage(categories, { size: 100 }));
    expectProductsRequest().flush(makePage(products, productPageOverrides));
    await settle(harness);
  }

  // ── ST-101: rendering, no re-filtering ──────────────────────────────────────────────────

  it('renders ACTIVE products with name/image/price exactly matching the API response', async () => {
    const harness = await createHarness('/catalog');
    const products = [
      makeProduct({ id: 'p-1', name: 'Trail Shoe', basePrice: { amount: '59.00', currency: 'USD' } }),
      makeProduct({ id: 'p-2', name: 'Rain Jacket', basePrice: { amount: '120.50', currency: 'USD' } }),
    ];
    await flushInitial(harness, products);

    const text = harness.routeNativeElement!.textContent ?? '';
    expect(text).toContain('Trail Shoe');
    expect(text).toContain('$59.00');
    expect(text).toContain('Rain Jacket');
    expect(text).toContain('$120.50');
    // Scoped to the grid: the unfiltered first page also renders these same products in the
    // featured carousel above it (by design — see ProductListComponent.featuredProducts), so an
    // unscoped count would see each product card twice.
    const grid = harness.routeNativeElement!.querySelector('[data-testid="product-grid"]');
    expect(grid!.querySelectorAll('[data-testid="product-card"]').length).toBe(2);
  });

  // ── Featured carousel: unfiltered-first-page-only visibility ───────────────────────────────

  it('renders the featured carousel above the grid on the unfiltered first page', async () => {
    const harness = await createHarness('/catalog');
    await flushInitial(harness, [makeProduct({ id: 'p-1', name: 'Trail Shoe' })]);

    const carousel = harness.routeNativeElement!.querySelector('[aria-label="Featured products"]');
    expect(carousel).not.toBeNull();
    expect(carousel!.textContent).toContain('Trail Shoe');
  });

  it('does not render the featured carousel once a search term filters the catalog', async () => {
    const harness = await createHarness('/catalog?q=boots');
    await flushInitial(harness, [makeProduct({ name: 'Hiking Boots' })]);

    expect(harness.routeNativeElement!.querySelector('[aria-label="Featured products"]')).toBeNull();
  });

  it('does not render the featured carousel past the first page', async () => {
    const harness = await createHarness('/catalog?page=1');
    await flushInitial(harness, [makeProduct()], [makeCategory()], { page: 1, totalPages: 3, totalElements: 50 });

    expect(harness.routeNativeElement!.querySelector('[aria-label="Featured products"]')).toBeNull();
  });

  // ── ST-101: pagination visibility ───────────────────────────────────────────────────────

  it('does not render pagination when totalPages <= 1', async () => {
    const harness = await createHarness('/catalog');
    await flushInitial(harness, [makeProduct()], [makeCategory()], { totalPages: 1 });

    expect(harness.routeNativeElement!.querySelector('nav[aria-label="Product pages"]')).toBeNull();
  });

  it('renders pagination when totalPages > 1', async () => {
    const harness = await createHarness('/catalog');
    await flushInitial(harness, [makeProduct()], [makeCategory()], { totalPages: 3, totalElements: 50 });

    expect(harness.routeNativeElement!.querySelector('nav[aria-label="Product pages"]')).not.toBeNull();
  });

  // ── ST-101: Next navigation + exact HttpParams ──────────────────────────────────────────

  it('Next navigates ?page=n+1 and issues a request with the exact expected HttpParams', async () => {
    const harness = await createHarness('/catalog');
    await flushInitial(harness, [makeProduct()], [makeCategory()], { totalPages: 3, totalElements: 50, page: 0 });

    const nextBtn = harness.routeNativeElement!.querySelector<HTMLButtonElement>('[data-testid="pagination-next"]')!;
    nextBtn.click();
    await settle(harness);

    const req = expectProductsRequest();
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('size')).toBe('24');
    expect(req.request.params.get('sort')).toBe('name');
    expect(req.request.params.get('direction')).toBe('asc');
    expect(req.request.params.has('name')).toBe(false);
    expect(req.request.params.has('categoryId')).toBe(false);
    req.flush(makePage([makeProduct()], { page: 1, totalPages: 3, totalElements: 50 }));
    await settle(harness);
  });

  it('moves focus to the grid region and announces "Showing page N of M, X products" on a page change', async () => {
    const harness = await createHarness('/catalog');
    await flushInitial(harness, [makeProduct()], [makeCategory()], { totalPages: 3, totalElements: 50, page: 0 });

    const announcer = TestBed.inject(LiveAnnouncerService);
    const nextBtn = harness.routeNativeElement!.querySelector<HTMLButtonElement>('[data-testid="pagination-next"]')!;
    nextBtn.click();
    await settle(harness);

    expectProductsRequest().flush(makePage([makeProduct()], { page: 1, totalPages: 3, totalElements: 50 }));
    await settle(harness);
    await new Promise((resolve) => queueMicrotask(() => resolve(undefined)));

    expect(announcer.message()).toBe('Showing page 2 of 3, 50 products');
    const gridRegion = harness.routeNativeElement!.querySelector('[tabindex="-1"].mt-\\[--spacing-stack-md\\]');
    expect(document.activeElement).toBe(gridRegion);
  });

  // ── ST-101: zero content, error states ──────────────────────────────────────────────────

  it('shows "No products yet" / "Check back soon." with no action button on zero content, no filters', async () => {
    const harness = await createHarness('/catalog');
    await flushInitial(harness, [], [makeCategory()], { totalElements: 0, totalPages: 0 });

    const text = harness.routeNativeElement!.textContent ?? '';
    expect(text).toContain('No products yet');
    expect(text).toContain('Check back soon.');
    // Scoped to the grid/results region — the search bar's own "Search" submit button is
    // unrelated chrome, always present; the EmptyState itself must render no action button here.
    const gridRegion = harness.routeNativeElement!.querySelector('[tabindex="-1"].mt-\\[--spacing-stack-md\\]')!;
    expect(gridRegion.querySelector('button')).toBeNull();
  });

  it('shows the full ErrorRetryPanel when the product request fails with no prior page, and retry calls reload()', async () => {
    const harness = await createHarness('/catalog');
    httpMock = TestBed.inject(HttpTestingController);
    expectCategoriesRequest().flush(makePage([makeCategory()], { size: 100 }));
    expectProductsRequest().flush(
      { type: 'about:blank', title: 'Server Error', status: 500, detail: 'Database unavailable.' },
      { status: 500, statusText: 'Server Error' },
    );
    await settle(harness);

    const panel = harness.routeNativeElement!.querySelector('[data-testid="product-list-retry"]');
    expect(panel).not.toBeNull();
    // asApiError() unwraps rxResource's ResourceWrappedError.cause to recover the real ApiError,
    // so the mocked Problem Details `detail` reaches the panel verbatim.
    expect(harness.routeNativeElement!.textContent).toContain('Database unavailable.');
    expect(harness.routeNativeElement!.textContent).not.toContain('Something went wrong. Please try again.');

    const retryBtn = harness.routeNativeElement!.querySelector<HTMLButtonElement>('[data-testid="product-list-retry"]')!;
    retryBtn.click();
    await settle(harness);

    // reload() re-issues the request.
    expectProductsRequest().flush(makePage([makeProduct()]));
    await settle(harness);
    expect(harness.routeNativeElement!.querySelector('[data-testid="product-list-retry"]')).toBeNull();
  });

  it('error with a prior successful page shows an inline dismissible ErrorRetryPanel above the grid, grid stays visible', async () => {
    const harness = await createHarness('/catalog');
    await flushInitial(harness, [makeProduct({ name: 'Existing Product' })]);

    // A new search (real user action, real form submit) triggers a second, failing fetch.
    const input = harness.routeNativeElement!.querySelector<HTMLInputElement>('[data-testid="search-input"]')!;
    input.value = 'newterm';
    input.dispatchEvent(new Event('input'));
    await settle(harness);
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('[data-testid="search-submit-button"]')!.click();
    await settle(harness);

    expectProductsRequest().flush(
      { type: 'about:blank', title: 'Server Error', status: 500, detail: 'Temporary outage.' },
      { status: 500, statusText: 'Server Error' },
    );
    await settle(harness);

    const inlinePanel = harness.routeNativeElement!.querySelector('[data-testid="product-list-inline-retry"]');
    expect(inlinePanel).not.toBeNull();
    expect(harness.routeNativeElement!.textContent).toContain('Existing Product');
    expect(harness.routeNativeElement!.querySelector('[data-testid="product-list-retry"]')).toBeNull();

    // Dismissible: clicking Dismiss hides the banner without discarding the still-visible grid.
    const dismissBtn = Array.from(harness.routeNativeElement!.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Dismiss',
    );
    expect(dismissBtn).toBeTruthy();
    (dismissBtn as HTMLButtonElement).click();
    await settle(harness);
    expect(harness.routeNativeElement!.querySelector('[data-testid="product-list-inline-retry"]')).toBeNull();
    expect(harness.routeNativeElement!.textContent).toContain('Existing Product');
  });

  it('error on the very first search (no prior page) shows the full-panel error, not the inline banner', async () => {
    const harness = await createHarness('/catalog?q=anything');
    httpMock = TestBed.inject(HttpTestingController);
    expectCategoriesRequest().flush(makePage([makeCategory()], { size: 100 }));
    expectProductsRequest().flush(
      { type: 'about:blank', title: 'Server Error', status: 500, detail: 'Search unavailable.' },
      { status: 500, statusText: 'Server Error' },
    );
    await settle(harness);

    expect(harness.routeNativeElement!.querySelector('[data-testid="product-list-retry"]')).not.toBeNull();
    expect(harness.routeNativeElement!.querySelector('[data-testid="product-list-inline-retry"]')).toBeNull();
  });

  // ── ST-101: page computed clamping ──────────────────────────────────────────────────────

  it('clamps a negative ?page= to 0', async () => {
    const harness = await createHarness('/catalog?page=-3');
    httpMock = TestBed.inject(HttpTestingController);
    expectCategoriesRequest().flush(makePage([makeCategory()], { size: 100 }));
    const req = expectProductsRequest();
    expect(req.request.params.get('page')).toBe('0');
    req.flush(makePage([makeProduct()]));
    await settle(harness);
  });

  it('clamps a non-numeric ?page= to 0', async () => {
    const harness = await createHarness('/catalog?page=abc');
    httpMock = TestBed.inject(HttpTestingController);
    expectCategoriesRequest().flush(makePage([makeCategory()], { size: 100 }));
    const req = expectProductsRequest();
    expect(req.request.params.get('page')).toBe('0');
    req.flush(makePage([makeProduct()]));
    await settle(harness);
  });

  it('re-navigates down when a stale ?page= is beyond the real totalPages, rather than rendering blank', async () => {
    const harness = await createHarness('/catalog?page=9');
    httpMock = TestBed.inject(HttpTestingController);
    expectCategoriesRequest().flush(makePage([makeCategory()], { size: 100 }));
    expectProductsRequest().flush(makePage([], { page: 9, totalPages: 3, totalElements: 50 }));
    await settle(harness);

    // The effect clamps by re-navigating to totalPages-1 (2, 0-indexed) and re-fetching.
    const req = expectProductsRequest();
    expect(req.request.params.get('page')).toBe('2');
    req.flush(makePage([makeProduct()], { page: 2, totalPages: 3, totalElements: 50 }));
    await settle(harness);
  });

  // ── ST-103: search ───────────────────────────────────────────────────────────────────────

  it('search calls ProductApiService.list() with name=<term> (prefix-match contract)', async () => {
    const harness = await createHarness('/catalog?q=boot');
    httpMock = TestBed.inject(HttpTestingController);
    expectCategoriesRequest().flush(makePage([makeCategory()], { size: 100 }));
    const req = expectProductsRequest();
    expect(req.request.params.get('name')).toBe('boot');
    req.flush(makePage([makeProduct({ name: 'Boots' })], { totalElements: 1 }));
    await settle(harness);
  });

  it('zero-content with an active search shows "No results for "{{query}}"" and a Clear search action', async () => {
    const harness = await createHarness('/catalog?q=zzznomatch');
    await flushInitial(harness, [], [makeCategory()], { totalElements: 0, totalPages: 0 });

    const text = harness.routeNativeElement!.textContent ?? '';
    expect(text).toContain('No results for "zzznomatch"');
    const clearBtn = harness.routeNativeElement!.querySelector<HTMLButtonElement>('[data-testid="product-list-clear-filters"]');
    expect(clearBtn).not.toBeNull();
    expect(clearBtn!.textContent).toContain('Clear search');
  });

  it('Clear search navigates back to q=null (no ?q= param) and re-fetches unfiltered', async () => {
    const harness = await createHarness('/catalog?q=zzznomatch');
    await flushInitial(harness, [], [makeCategory()], { totalElements: 0, totalPages: 0 });

    const clearBtn = harness.routeNativeElement!.querySelector<HTMLButtonElement>('[data-testid="product-list-clear-filters"]')!;
    clearBtn.click();
    await settle(harness);

    const req = expectProductsRequest();
    expect(req.request.params.has('name')).toBe(false);
    req.flush(makePage([makeProduct()]));
    await settle(harness);
  });

  // ── ST-104: category filter ─────────────────────────────────────────────────────────────

  it('selecting a category chip sets the categoryId param, and marks only that chip pressed', async () => {
    const categories = [makeCategory({ id: 'cat-a', name: 'Apparel' }), makeCategory({ id: 'cat-b', name: 'Footwear' })];
    const harness = await createHarness('/catalog');
    await flushInitial(harness, [makeProduct()], categories);

    const chip = harness.routeNativeElement!.querySelector<HTMLButtonElement>('[data-testid="category-chip-cat-a"]')!;
    chip.click();
    await settle(harness);

    const req = expectProductsRequest();
    expect(req.request.params.get('categoryId')).toBe('cat-a');
    req.flush(makePage([makeProduct()], { totalElements: 1 }));
    await settle(harness);

    expect(harness.routeNativeElement!.querySelector('[data-testid="category-chip-cat-a"]')!.getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(harness.routeNativeElement!.querySelector('[data-testid="category-chip-cat-b"]')!.getAttribute('aria-pressed')).toBe(
      'false',
    );
  });

  it('shows "No products in {{category}}" for an empty category result', async () => {
    const categories = [makeCategory({ id: 'cat-a', name: 'Apparel' })];
    const harness = await createHarness('/catalog?category=cat-a');
    await flushInitial(harness, [], categories, { totalElements: 0, totalPages: 0 });

    expect(harness.routeNativeElement!.textContent).toContain('No products in Apparel');
  });

  it('the "All" chip clears the category filter', async () => {
    const categories = [makeCategory({ id: 'cat-a', name: 'Apparel' })];
    const harness = await createHarness('/catalog?category=cat-a');
    await flushInitial(harness, [], categories, { totalElements: 0, totalPages: 0 });

    const allChip = harness.routeNativeElement!.querySelector<HTMLButtonElement>('[data-testid="category-chip-all"]')!;
    allChip.click();
    await settle(harness);

    const req = expectProductsRequest();
    expect(req.request.params.has('categoryId')).toBe(false);
    req.flush(makePage([makeProduct()]));
    await settle(harness);
  });

  it('combines search + category into one request with both params and a single combined empty-state/announcement', async () => {
    const categories = [makeCategory({ id: 'cat-a', name: 'Apparel' })];
    const harness = await createHarness('/catalog?q=zzz&category=cat-a');
    httpMock = TestBed.inject(HttpTestingController);
    expectCategoriesRequest().flush(makePage(categories, { size: 100 }));
    const req = expectProductsRequest();
    expect(req.request.params.get('name')).toBe('zzz');
    expect(req.request.params.get('categoryId')).toBe('cat-a');
    req.flush(makePage([], { totalElements: 0, totalPages: 0 }));
    await settle(harness);

    expect(harness.routeNativeElement!.textContent).toContain('No results for "zzz" in Apparel');
    const clearBtn = harness.routeNativeElement!.querySelector<HTMLButtonElement>('[data-testid="product-list-clear-filters"]')!;
    expect(clearBtn.textContent).toContain('Clear filters');
  });

  it('degrades gracefully when categoriesResource errors: inline notice on the filter, grid still renders unfiltered', async () => {
    const harness = await createHarness('/catalog');
    httpMock = TestBed.inject(HttpTestingController);
    expectCategoriesRequest().flush(
      { type: 'about:blank', title: 'Server Error', status: 500, detail: 'Categories unavailable.' },
      { status: 500, statusText: 'Server Error' },
    );
    expectProductsRequest().flush(makePage([makeProduct({ name: 'Still Visible' })]));
    await settle(harness);

    expect(harness.routeNativeElement!.querySelector('[data-testid="category-filter-degraded"]')).not.toBeNull();
    expect(harness.routeNativeElement!.textContent).toContain('Still Visible');
    // No full-page error panel — the product grid itself is unaffected by the categories failure.
    expect(harness.routeNativeElement!.querySelector('[data-testid="product-list-retry"]')).toBeNull();
    expect(harness.routeNativeElement!.querySelector('nav[aria-label="Filter by category"]')).toBeNull();
  });

  it('resolves an unknown ?category= id to no filter silently once categories are known', async () => {
    const harness = await createHarness('/catalog?category=does-not-exist');
    httpMock = TestBed.inject(HttpTestingController);

    // Categories not yet loaded: the requested id is sent optimistically, pass-through.
    const firstReq = expectProductsRequest();
    expect(firstReq.request.params.get('categoryId')).toBe('does-not-exist');
    firstReq.flush(makePage([], { totalElements: 0, totalPages: 0 }));
    await settle(harness);

    expectCategoriesRequest().flush(makePage([makeCategory({ id: 'cat-a' })], { size: 100 }));
    await settle(harness);

    // Once categories resolve and the id doesn't match any known category, effectiveCategoryId
    // silently falls back to null — a follow-up request without categoryId is issued.
    const req = expectProductsRequest();
    expect(req.request.params.has('categoryId')).toBe(false);
    req.flush(makePage([makeProduct()]));
    await settle(harness);

    expect(harness.routeNativeElement!.querySelector('[data-testid="category-chip-cat-a"]')!.getAttribute('aria-pressed')).toBe(
      'false',
    );
  });
});
