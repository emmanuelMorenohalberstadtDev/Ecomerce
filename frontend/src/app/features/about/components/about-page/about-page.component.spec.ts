import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AboutPageComponent } from './about-page.component';

describe('AboutPageComponent', () => {
  function setup() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AboutPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('renders the brand name and the "Nuestra esencia" story', () => {
    const fixture = setup();
    const text: string = fixture.nativeElement.textContent;

    expect(text).toContain('HALBERSTADT');
    expect(text).toContain('Nuestra esencia');
    expect(text).toContain('Córdoba');
  });

  it('shows the brand photo with alternative text in the story section', () => {
    const fixture = setup();
    const photo: HTMLImageElement = fixture.nativeElement.querySelector(
      'img[src="assets/brand/nuestra-esencia.jpg"]',
    );

    expect(photo).toBeTruthy();
    expect(photo.alt).toContain('HALBERSTADT');
  });

  it('links its closing CTA to the catalog', () => {
    const fixture = setup();
    const cta: HTMLAnchorElement = fixture.nativeElement.querySelector('a[href="/catalog"]');

    expect(cta).toBeTruthy();
  });
});
