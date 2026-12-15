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

  it('opens the brand photo enlarged on click and closes it again', () => {
    const fixture = setup();
    const root: HTMLElement = fixture.nativeElement;
    const dialog = root.querySelector('dialog')!;
    expect(dialog.open).toBeFalse();

    root.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')!.click();
    expect(dialog.open).toBeTrue();
    expect(dialog.querySelector('img')!.alt).toContain('HALBERSTADT');

    dialog.querySelector<HTMLButtonElement>('button')!.click();
    expect(dialog.open).toBeFalse();
  });

  it('links its closing CTA to the catalog', () => {
    const fixture = setup();
    const cta: HTMLAnchorElement = fixture.nativeElement.querySelector('a[href="/catalog"]');

    expect(cta).toBeTruthy();
  });
});
