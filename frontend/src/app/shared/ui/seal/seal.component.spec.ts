import { TestBed } from '@angular/core/testing';
import { SealComponent } from './seal.component';

describe('SealComponent', () => {
  function create() {
    const fixture = TestBed.createComponent(SealComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('centers the real isotype asset inside the ring', () => {
    const fixture = create();
    const img: HTMLImageElement = fixture.nativeElement.querySelector('img');

    expect(img.getAttribute('src')).toBe('assets/brand/halberstadt-mark.svg');
  });

  it('curves "Córdoba · Alemania" around the top of the ring', () => {
    const fixture = create();
    const textPath: SVGTextPathElement = fixture.nativeElement.querySelector('textPath');

    expect(textPath.textContent).toContain('CÓRDOBA');
    expect(textPath.textContent).toContain('ALEMANIA');
  });

  it('defaults to a 160px size and honors a custom size', () => {
    const fixture = create();
    const wrapper: HTMLElement = fixture.nativeElement.querySelector('div');
    expect(wrapper.style.width).toBe('160px');

    fixture.componentRef.setInput('size', 200);
    fixture.detectChanges();
    expect(wrapper.style.width).toBe('200px');
  });
});
