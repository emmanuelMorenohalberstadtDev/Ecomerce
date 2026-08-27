import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HomeComponent } from './home.component';

describe('HomeComponent', () => {
  let httpMock: HttpTestingController;
  const attached: HTMLElement[] = [];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    attached.forEach((el) => el.remove());
    attached.length = 0;
  });

  function create(): ComponentFixture<HomeComponent> {
    const fixture = TestBed.createComponent(HomeComponent);
    // rxResource's signal updates aren't reliably observable from a bare, unattached
    // fixture.detectChanges() call in this Angular version (the same class of issue as
    // MiniCartDrawerComponent's effect()-based focus management) — attach to the document and
    // settle across several CD/microtask cycles instead of guessing which single call flushes it.
    document.body.appendChild(fixture.nativeElement);
    attached.push(fixture.nativeElement);
    fixture.detectChanges();
    return fixture;
  }

  function flush(): void {
    httpMock.expectOne((r) => r.url === '/api/v1/categories').flush({
      content: [
        { id: 'cat-1', parentId: null, name: 'Footwear' },
        { id: 'cat-2', parentId: null, name: 'Apparel' },
        { id: 'cat-3', parentId: 'cat-1', name: 'Boots' },
      ],
      page: 0,
      size: 100,
      totalElements: 3,
      totalPages: 1,
    });
    httpMock.expectOne((r) => r.url === '/api/v1/products').flush({
      content: [
        {
          id: 'p-1',
          categoryId: 'cat-1',
          sku: 'SKU-1',
          status: 'ACTIVE',
          basePrice: { amount: '10.00', currency: 'USD' },
          name: 'Trail Shoe',
          description: '',
          images: [],
        },
      ],
      page: 0,
      size: 24,
      totalElements: 1,
      totalPages: 1,
    });
  }

  async function settle(fixture: ComponentFixture<HomeComponent>): Promise<void> {
    for (let i = 0; i < 20; i++) {
      fixture.detectChanges();
      await Promise.resolve();
    }
  }

  it('renders the hero with the HALBERSTADT wordmark, tagline, and a CTA into /catalog', async () => {
    const fixture = create();
    flush();
    await settle(fixture);

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('HALBERSTADT');
    expect(el.textContent).toContain('Herencia. Precisión. Pasión.');
    const cta: HTMLAnchorElement = el.querySelector('[data-testid="home-hero-cta"]')!;
    expect(cta.getAttribute('href')).toBe('/catalog');
  });

  it('renders the "Nuestra esencia" storytelling section verbatim', async () => {
    const fixture = create();
    flush();
    await settle(fixture);

    expect(fixture.nativeElement.textContent).toContain('Nuestra esencia');
    expect(fixture.nativeElement.textContent).toContain(
      'De la disciplina alemana heredamos la precisión.',
    );
  });

  it('shows only real, top-level categories as category tiles — never a sub-category or a fabricated one', async () => {
    const fixture = create();
    flush();
    await settle(fixture);

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Footwear');
    expect(text).toContain('Apparel');
    expect(text).not.toContain('Boots');
  });

  it('shows the real first page of products as the featured strip', async () => {
    const fixture = create();
    flush();
    await settle(fixture);

    expect(fixture.nativeElement.querySelector('[data-testid="product-card"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Trail Shoe');
  });
});
