import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CartDrawerService } from '../../../../core/cart/cart-drawer.service';
import { CartStore } from '../../../../core/cart/cart-store';
import { MiniCartDrawerComponent } from './mini-cart-drawer.component';

describe('MiniCartDrawerComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  let attachedElements: HTMLElement[] = [];

  afterEach(() => {
    httpMock.verify();
    attachedElements.forEach((el) => el.remove());
    attachedElements = [];
  });

  function create() {
    const fixture = TestBed.createComponent(MiniCartDrawerComponent);
    // Focus management (heading.focus() on open) only works on elements actually attached to the
    // document — TestBed.createComponent() does not attach the fixture by default.
    document.body.appendChild(fixture.nativeElement);
    attachedElements.push(fixture.nativeElement);
    fixture.detectChanges();
    return fixture;
  }

  function loadCartWithOneItem() {
    TestBed.inject(CartStore).load();
    httpMock.expectOne('/api/v1/carts/me').flush({
      id: 'c1',
      status: 'ACTIVE',
      items: [
        {
          productId: 'p1',
          productName: 'Trail Runner Shoes',
          unitPrice: { amount: '19.99', currency: 'USD' },
          quantity: 2,
          unavailable: false,
          lineTotal: { amount: '39.98', currency: 'USD' },
        },
      ],
      subtotal: { amount: '39.98', currency: 'USD' },
    });
  }

  it('is hidden (off-canvas, inert) until CartDrawerService.open() is called', () => {
    const fixture = create();
    const panel: HTMLElement = fixture.nativeElement.querySelector('[data-testid="mini-cart-drawer"]');

    expect(panel.classList).toContain('translate-x-full');
    expect(panel.hasAttribute('inert')).toBe(true);
  });

  it('slides in and shows cart contents once opened', () => {
    const fixture = create();
    loadCartWithOneItem();
    fixture.detectChanges();

    TestBed.inject(CartDrawerService).open();
    fixture.detectChanges();

    const panel: HTMLElement = fixture.nativeElement.querySelector('[data-testid="mini-cart-drawer"]');
    expect(panel.classList).not.toContain('translate-x-full');
    expect(panel.hasAttribute('inert')).toBe(false);
    expect(panel.textContent).toContain('Trail Runner Shoes');
    expect(panel.textContent).toContain('Qty 2');
    expect(panel.textContent).toContain('$39.98');
  });

  it('shows an empty message when the cart has no items', () => {
    const fixture = create();
    TestBed.inject(CartDrawerService).open();
    fixture.detectChanges();

    const panel: HTMLElement = fixture.nativeElement.querySelector('[data-testid="mini-cart-drawer"]');
    expect(panel.textContent).toContain('Your cart is empty.');
  });

  it('moves focus to the drawer heading when it opens', () => {
    const fixture = create();
    TestBed.inject(CartDrawerService).open();
    fixture.detectChanges();

    expect(document.activeElement?.textContent?.trim()).toBe('Added to cart');
  });

  it('closes when the close button is clicked', () => {
    const fixture = create();
    const drawer = TestBed.inject(CartDrawerService);
    drawer.open();
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[data-testid="mini-cart-close"]').click();
    fixture.detectChanges();

    expect(drawer.isOpen()).toBe(false);
  });

  it('closes when the backdrop is clicked', () => {
    const fixture = create();
    const drawer = TestBed.inject(CartDrawerService);
    drawer.open();
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[data-testid="mini-cart-backdrop"]').click();
    fixture.detectChanges();

    expect(drawer.isOpen()).toBe(false);
  });

  it('closes on Escape', () => {
    const fixture = create();
    const drawer = TestBed.inject(CartDrawerService);
    drawer.open();
    fixture.detectChanges();

    const panel: HTMLElement = fixture.nativeElement.querySelector('[data-testid="mini-cart-drawer"]');
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();

    expect(drawer.isOpen()).toBe(false);
  });

  it('"View cart" links to /cart and closes the drawer', () => {
    const fixture = create();
    const drawer = TestBed.inject(CartDrawerService);
    drawer.open();
    fixture.detectChanges();

    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('[data-testid="mini-cart-view-cart"]');
    expect(link.getAttribute('href')).toBe('/cart');

    link.click();
    fixture.detectChanges();
    expect(drawer.isOpen()).toBe(false);
  });
});
