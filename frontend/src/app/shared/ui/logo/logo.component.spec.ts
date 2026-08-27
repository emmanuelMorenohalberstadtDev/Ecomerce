import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LogoComponent } from './logo.component';

describe('LogoComponent', () => {
  function setup() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(LogoComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('links home and shows the "Store" wordmark', () => {
    const fixture = setup();
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('[data-testid="app-logo"]');

    expect(link.getAttribute('href')).toBe('/catalog');
    expect(link.textContent).toContain('Store');
  });

  it('defaults to the "md" size', () => {
    const fixture = setup();
    const wordmark: HTMLElement = fixture.nativeElement.querySelector('[data-testid="app-logo"] span:last-child');

    expect(wordmark.className).toContain('text-h2');
  });

  it('renders the "sm" size when requested', () => {
    const fixture = setup();
    fixture.componentRef.setInput('size', 'sm');
    fixture.detectChanges();
    const wordmark: HTMLElement = fixture.nativeElement.querySelector('[data-testid="app-logo"] span:last-child');

    expect(wordmark.className).toContain('text-h3');
  });
});
