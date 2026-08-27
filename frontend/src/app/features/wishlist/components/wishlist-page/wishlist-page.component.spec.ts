import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { WishlistStore } from '../../../../shared/wishlist/wishlist.store';
import { WishlistPageComponent } from './wishlist-page.component';

describe('WishlistPageComponent', () => {
  let httpMock: HttpTestingController;
  const attached: HTMLElement[] = [];

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    attached.forEach((el) => el.remove());
    attached.length = 0;
  });

  function create(): ComponentFixture<WishlistPageComponent> {
    const fixture = TestBed.createComponent(WishlistPageComponent);
    // Same rxResource-flush-timing caveat as HomeComponent's spec — attach + settle rather than a
    // bare detectChanges().
    document.body.appendChild(fixture.nativeElement);
    attached.push(fixture.nativeElement);
    fixture.detectChanges();
    return fixture;
  }

  async function settle(fixture: ComponentFixture<WishlistPageComponent>): Promise<void> {
    for (let i = 0; i < 20; i++) {
      fixture.detectChanges();
      await Promise.resolve();
    }
  }

  it('shows the empty state when nothing is saved', () => {
    const fixture = create();

    expect(fixture.nativeElement.querySelector('[data-testid="wishlist-empty-browse"]')).not.toBeNull();
  });

  it('re-fetches and renders each saved product by id', async () => {
    TestBed.inject(WishlistStore).toggle('p-1');
    const fixture = create();

    httpMock.expectOne('/api/v1/products/p-1').flush({
      id: 'p-1',
      categoryId: 'cat-1',
      sku: 'SKU-1',
      status: 'ACTIVE',
      basePrice: { amount: '25.00', currency: 'USD' },
      name: 'Saved Boots',
      description: '',
      images: [],
    });
    await settle(fixture);

    expect(fixture.nativeElement.textContent).toContain('Saved Boots');
  });

  it('silently drops a saved id whose product now 404s, instead of failing the whole page', async () => {
    TestBed.inject(WishlistStore).toggle('gone');
    const fixture = create();

    httpMock.expectOne('/api/v1/products/gone').flush(null, { status: 404, statusText: 'Not Found' });
    await settle(fixture);

    expect(fixture.nativeElement.querySelector('[data-testid="product-card"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="wishlist-grid"]')?.children.length ?? 0).toBe(0);
  });
});
