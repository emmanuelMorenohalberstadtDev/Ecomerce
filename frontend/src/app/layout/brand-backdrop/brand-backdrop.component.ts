import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  afterNextRender,
  inject,
  viewChild,
} from '@angular/core';
import { BACKDROP_FRAGMENT_SHADER, BACKDROP_VERTEX_SHADER } from './brand-backdrop.shader';

const FRAME_MS = 1000 / 30;
const MAX_SIDE_PX = 1600;

/**
 * Decorative site-wide backdrop: stone, wood and foliage drawn by a fragment shader on one fixed
 * canvas behind the page. Where WebGL is missing the canvas stays invisible and `body`'s CSS mesh
 * shows instead. Under prefers-reduced-motion a single still frame is drawn. Runs outside the
 * Angular zone, pauses in hidden tabs, and lowers its resolution when the GPU cannot keep up.
 */
@Component({
  selector: 'app-brand-backdrop',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <canvas
      #canvas
      aria-hidden="true"
      class="pointer-events-none fixed inset-0 -z-10 h-full w-full opacity-0 transition-opacity duration-1000"
    ></canvas>
  `,
})
export class BrandBackdropComponent {
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  constructor() {
    const zone = inject(NgZone);
    const destroyRef = inject(DestroyRef);
    let stop: (() => void) | undefined;
    destroyRef.onDestroy(() => stop?.());
    afterNextRender(() => {
      stop = zone.runOutsideAngular(() => startBackdrop(this.canvas().nativeElement));
    });
  }
}

function startBackdrop(canvas: HTMLCanvasElement): (() => void) | undefined {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  const program = gl && createProgram(gl);
  if (!gl || !program) {
    return undefined;
  }

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'a_position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const uResolution = uniform('u_resolution');
  const uPointer = uniform('u_pointer');
  const uTime = uniform('u_time');
  const uOffset = uniform('u_offset');
  const uProgress = uniform('u_progress');

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const listeners = new AbortController();
  const target = { x: 0.7, y: 0.75 };
  const pointer = { ...target };
  let quality = 1;
  let slowFrames = 0;
  let last = 0;
  let time = 20;
  let frame = 0;

  const resize = () => {
    const ratio = Math.min(1, MAX_SIDE_PX / Math.max(innerWidth, innerHeight)) * quality;
    canvas.width = Math.max(1, Math.round(innerWidth * ratio));
    canvas.height = Math.max(1, Math.round(innerHeight * ratio));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  const draw = () => {
    const still = reducedMotion.matches;
    const scrollable = document.documentElement.scrollHeight - innerHeight;
    gl.uniform2f(uResolution, canvas.width, canvas.height);
    gl.uniform2f(uPointer, pointer.x, pointer.y);
    gl.uniform1f(uTime, time);
    gl.uniform1f(uOffset, still ? 0 : (scrollY / Math.min(innerWidth, innerHeight)) * 0.35);
    gl.uniform1f(uProgress, still || scrollable <= 0 ? 0.5 : Math.min(1, Math.max(0, scrollY / scrollable)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const elapsed = now - last;
    if (elapsed < FRAME_MS - 2) {
      return;
    }
    last = now;
    // A resumed tab reports one huge gap; only sustained slowness lowers the quality.
    slowFrames = elapsed > 55 && elapsed < 1000 ? slowFrames + 1 : 0;
    if (slowFrames > 15 && quality > 0.3) {
      quality *= 0.7;
      slowFrames = 0;
      resize();
    }
    time += Math.min(elapsed, 100) / 1000;
    pointer.x += (target.x - pointer.x) * 0.06;
    pointer.y += (target.y - pointer.y) * 0.06;
    draw();
  };

  const restart = () => {
    cancelAnimationFrame(frame);
    if (reducedMotion.matches) {
      draw();
    } else if (!document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };

  const options = { signal: listeners.signal, passive: true };
  addEventListener('resize', () => { resize(); draw(); }, options);
  addEventListener('pointermove', (event) => {
    target.x = event.clientX / innerWidth;
    target.y = 1 - event.clientY / innerHeight;
  }, options);
  document.addEventListener('visibilitychange', restart, options);
  reducedMotion.addEventListener('change', restart, options);

  const stop = () => {
    cancelAnimationFrame(frame);
    listeners.abort();
  };
  canvas.addEventListener('webglcontextlost', () => {
    stop();
    canvas.style.opacity = '0';
  }, options);

  resize();
  draw();
  canvas.style.opacity = '1';
  restart();
  return stop;
}

function createProgram(gl: WebGLRenderingContext): WebGLProgram | null {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, BACKDROP_VERTEX_SHADER],
    [gl.FRAGMENT_SHADER, BACKDROP_FRAGMENT_SHADER],
  ] as const) {
    const shader = gl.createShader(type);
    if (!program || !shader) {
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}
