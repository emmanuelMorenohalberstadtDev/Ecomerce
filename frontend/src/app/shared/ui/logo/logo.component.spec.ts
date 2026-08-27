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

  it('links to the brand story page and shows the "HALBERSTADT" wordmark plus the real isotype asset', () => {
    const fixture = setup();
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('[data-testid="app-logo"]');
    const mark: HTMLImageElement = fixture.nativeElement.querySelector('img');

    expect(link.getAttribute('href')).toBe('/about');
    expect(link.textContent).toContain('HALBERSTADT');
    expect(mark.getAttribute('src')).toBe('assets/brand/halberstadt-mark.svg');
    // Decorative — the visible "HALBERSTADT" text is the link's accessible name.
    expect(mark.getAttribute('alt')).toBe('');
  });

  it('defaults to the "md" size', () => {
    const fixture = setup();
    const wordmark: HTMLElement = fixture.nativeElement.querySelector('[data-testid="app-logo"] span');

    expect(wordmark.className).toContain('text-h2');
  });

  it('renders the "sm" size when requested', () => {
    const fixture = setup();
    fixture.componentRef.setInput('size', 'sm');
    fixture.detectChanges();
    const wordmark: HTMLElement = fixture.nativeElement.querySelector('[data-testid="app-logo"] span');

    expect(wordmark.className).toContain('text-h3');
  });

  it('renders the "lg" size when requested', () => {
    const fixture = setup();
    fixture.componentRef.setInput('size', 'lg');
    fixture.detectChanges();
    const wordmark: HTMLElement = fixture.nativeElement.querySelector('[data-testid="app-logo"] span');

    expect(wordmark.className).toContain('text-display');
  });
});
