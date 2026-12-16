import { TestBed } from '@angular/core/testing';
import { CORDOBA, GERMANY, type AtlasMap } from './atlas-data';
import { BrandBackdropComponent } from './brand-backdrop.component';

describe('BrandBackdropComponent', () => {
  async function setup() {
    const fixture = TestBed.createComponent(BrandBackdropComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, canvas: fixture.nativeElement.querySelector('canvas') as HTMLCanvasElement };
  }

  it('stays hidden from assistive tech and never intercepts clicks', async () => {
    const { canvas } = await setup();

    expect(canvas.getAttribute('aria-hidden')).toBe('true');
    expect(canvas.classList).toContain('pointer-events-none');
  });

  it('leaves the canvas invisible when WebGL is unavailable', async () => {
    spyOn(HTMLCanvasElement.prototype, 'getContext').and.returnValue(null);
    const { canvas } = await setup();

    expect(canvas.style.opacity).toBe('');
  });

  it('shows the atlas once painted, and stops animating when destroyed', async () => {
    const { fixture, canvas } = await setup();
    for (let i = 0; i < 80 && canvas.style.opacity !== '1'; i++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    expect(canvas.style.opacity).toBe('1');

    const cancel = spyOn(window, 'cancelAnimationFrame').and.callThrough();
    fixture.destroy();

    expect(cancel).toHaveBeenCalled();
  });

  it('charts both ends of the route', () => {
    const names = (map: AtlasMap) => map.cities.filter((city) => city[3] === 'home').map((city) => city[2]);

    expect(names(GERMANY)).toEqual(['Halberstadt']);
    expect(names(CORDOBA)).toEqual(['Córdoba']);
  });
});
