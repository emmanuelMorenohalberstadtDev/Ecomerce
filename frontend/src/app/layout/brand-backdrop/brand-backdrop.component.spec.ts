import { TestBed } from '@angular/core/testing';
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

  it('stops animating once destroyed', async () => {
    const { fixture } = await setup();
    const cancel = spyOn(window, 'cancelAnimationFrame').and.callThrough();
    fixture.destroy();

    expect(cancel).toHaveBeenCalled();
  });
});
