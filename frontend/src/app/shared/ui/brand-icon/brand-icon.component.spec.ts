import { TestBed } from '@angular/core/testing';
import { BrandIconComponent } from './brand-icon.component';

describe('BrandIconComponent', () => {
  function create() {
    const fixture = TestBed.createComponent(BrandIconComponent);
    return fixture;
  }

  it('renders a distinct path for each icon name', () => {
    const names = ['mountains', 'architecture', 'wheat', 'river', 'crown', 'heart', 'emblem'] as const;
    const paths = new Set<string>();

    for (const name of names) {
      const fixture = create();
      fixture.componentRef.setInput('name', name);
      fixture.detectChanges();
      const path: SVGPathElement = fixture.nativeElement.querySelector('path');
      expect(path.getAttribute('d')).toBeTruthy();
      paths.add(path.getAttribute('d')!);
    }

    expect(paths.size).toBe(names.length);
  });

  it('defaults to a 28px size and honors a custom size', () => {
    const fixture = create();
    fixture.componentRef.setInput('name', 'crown');
    fixture.detectChanges();
    const svg: SVGElement = fixture.nativeElement.querySelector('svg');
    expect(svg.getAttribute('width')).toBe('28');

    fixture.componentRef.setInput('size', 40);
    fixture.detectChanges();
    expect(svg.getAttribute('width')).toBe('40');
  });
});
