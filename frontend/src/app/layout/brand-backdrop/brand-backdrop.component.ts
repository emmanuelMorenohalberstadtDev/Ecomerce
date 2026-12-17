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
import { CORDOBA, GERMANY, type AtlasMap } from './atlas-data';
import { paintAtlas } from './atlas-painter';
import { BACKDROP_FRAGMENT_SHADER, BACKDROP_VERTEX_SHADER } from './brand-backdrop.shader';

const FRAME_MS = 1000 / 30;
const MAX_SIDE_PX = 2560;
/** Phones/tablets: a soft decorative layer doesn't need retina pixels, and the GPU/battery do. */
const TOUCH_MAX_RATIO = 1.25;
const TEXTURE_PX = 2048;

/** World layout: Germany is centred on the origin and each map is 1 x 1; y points up. */
const CORDOBA_CENTER = { x: -1.5, y: -1.15 };
const HALBERSTADT = cityAt(GERMANY, 'Halberstadt', { x: 0, y: 0 });
const CORDOBA_CITY = cityAt(CORDOBA, 'Córdoba', CORDOBA_CENTER);

/**
 * Decorative site-wide backdrop: an engraved atlas drawn by a fragment shader on one fixed canvas
 * behind the page. Scrolling flies from Germany (Halberstadt) to Córdoba. Where WebGL is missing
 * the canvas stays invisible and `body`'s CSS mesh shows instead. Under prefers-reduced-motion a
 * single still frame of Germany is drawn. Runs outside the Angular zone, pauses in hidden tabs,
 * and lowers its resolution when the GPU cannot keep up.
 */
@Component({
  selector: 'app-brand-backdrop',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <canvas
      #canvas
      aria-hidden="true"
      class="pointer-events-none fixed left-0 top-0 -z-10 h-screen h-lvh w-full opacity-0 transition-opacity duration-1000"
    ></canvas>
  `,
})
export class BrandBackdropComponent {
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  constructor() {
    const zone = inject(NgZone);
    const destroyRef = inject(DestroyRef);
    let stop: (() => void) | undefined;
    let destroyed = false;
    destroyRef.onDestroy(() => {
      destroyed = true;
      stop?.();
    });
    afterNextRender(() => {
      zone.runOutsideAngular(async () => {
        // The maps are lettered once, so the brand fonts have to be ready before painting.
        await Promise.allSettled([
          document.fonts.load('500 40px "Playfair Display"'),
          document.fonts.load('italic 500 40px "Playfair Display"'),
          document.fonts.load('600 30px Montserrat'),
        ]);
        if (!destroyed) {
          stop = startBackdrop(this.canvas().nativeElement);
        }
      });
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

  if (!uploadMap(gl, 0, GERMANY) || !uploadMap(gl, 1, CORDOBA)) {
    return undefined;
  }

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const uResolution = uniform('u_resolution');
  const uPointer = uniform('u_pointer');
  const uTime = uniform('u_time');
  const uCamera = uniform('u_camera');
  const uUnit = uniform('u_unit');
  const uRoute = uniform('u_route');
  const uInk = uniform('u_ink');
  gl.uniform1i(uniform('u_germany'), 0);
  gl.uniform1i(uniform('u_cordoba'), 1);
  gl.uniform2f(uniform('u_cordobaCenter'), CORDOBA_CENTER.x, CORDOBA_CENTER.y);
  gl.uniform2f(uniform('u_from'), HALBERSTADT.x, HALBERSTADT.y);
  gl.uniform2f(uniform('u_to'), CORDOBA_CITY.x, CORDOBA_CITY.y);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const coarsePointer = matchMedia('(pointer: coarse)');
  const listeners = new AbortController();
  const target = { x: 0.7, y: 0.75 };
  const pointer = { ...target };
  let quality = 1;
  let slowFrames = 0;
  let last = 0;
  let time = 20;
  let frame = 0;
  let journey = 0;
  /** Dark bottom block height on screen (CSS px, capped); the map recentres in the space above it. */
  let footerCover = 0;

  // The canvas is sized to the *large* viewport (100lvh), so the mobile URL bar showing/hiding
  // doesn't change its box. Resizing only when the box really changes avoids reallocating the
  // drawing buffer (a visible flash) and re-zooming the map on every scroll direction change.
  const resize = () => {
    const cssWidth = canvas.clientWidth || innerWidth;
    const cssHeight = canvas.clientHeight || innerHeight;
    const maxRatio = coarsePointer.matches ? TOUCH_MAX_RATIO : 2;
    const ratio = Math.min(devicePixelRatio, maxRatio, MAX_SIDE_PX / Math.max(cssWidth, cssHeight)) * quality;
    const width = Math.max(1, Math.round(cssWidth * ratio));
    const height = Math.max(1, Math.round(cssHeight * ratio));
    if (width === canvas.width && height === canvas.height) {
      return false;
    }
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
    return true;
  };

  const draw = () => {
    const { width, height } = canvas;
    // Landscape: the map is sized by height and sits beside the centred text. Portrait (phones):
    // it's sized by width so the whole country fits the screen instead of a 2x-wide crop.
    const portrait = height > width;
    const unit = portrait ? width * 1.08 : Math.min(height * 1.12, width * 2);
    // On wide screens each map sits beside the centred text: Germany right, Córdoba left.
    const aside = Math.min(0.42, Math.max(0, (width / height - 1) * 0.5));
    // On phones the text sits on top of the map, so the engraving is drawn lighter.
    gl.uniform1f(uInk, portrait ? 0.7 : 1);
    const eased = journey * journey * (3 - 2 * journey);
    const driftX = (pointer.x - 0.5) * 0.03;
    const driftY = (pointer.y - 0.5) * 0.03;
    // Keep Córdoba centred in the strip still visible above the black footer.
    const lift = (footerCover * (height / (canvas.clientHeight || innerHeight))) / 2 / unit;
    gl.uniform2f(uResolution, width, height);
    gl.uniform2f(uPointer, pointer.x, pointer.y);
    gl.uniform1f(uTime, time);
    gl.uniform1f(uUnit, unit);
    gl.uniform1f(uRoute, 0.06 + 0.94 * eased);
    gl.uniform2f(
      uCamera,
      CORDOBA_CENTER.x * eased + aside * (2 * eased - 1) + driftX,
      CORDOBA_CENTER.y * eased + driftY - lift * eased,
    );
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
    // The flight must land in Córdoba *before* the dark bottom of the page (a section marked
    // data-backdrop-landing, else the footer) rises over the map: it ends when that block is still
    // ~40% of a screen below the fold, so Córdoba is in full view for a stretch of scrolling.
    const cover = document.querySelector('[data-backdrop-landing]') ?? document.querySelector('app-footer footer');
    const coverTop = cover ? cover.getBoundingClientRect().top : Infinity;
    footerCover = Math.min(innerHeight * 0.6, Math.max(0, innerHeight - coverTop));
    const landing = cover
      ? coverTop + scrollY - innerHeight * 1.4
      : document.documentElement.scrollHeight - innerHeight;
    const scrolled = landing > 0 ? Math.min(1, Math.max(0, scrollY / landing)) : 0;
    journey += (scrolled - journey) * 0.09;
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
  addEventListener('resize', () => {
    if (resize()) {
      draw();
    }
  }, options);
  // The lamp follows a mouse only: on touch, pointermove fires while scrolling and the light
  // would jump to wherever the finger lands.
  addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') {
      return;
    }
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

function uploadMap(gl: WebGLRenderingContext, unit: number, map: AtlasMap): boolean {
  const image = paintAtlas(map, TEXTURE_PX);
  if (!image) {
    return false;
  }
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  return true;
}

function cityAt(map: AtlasMap, name: string, center: { x: number; y: number }): { x: number; y: number } {
  const [x, y] = map.cities.find((city) => city[2] === name) ?? [2048, 2048];
  return { x: center.x + x / 4096 - 0.5, y: center.y + 0.5 - y / 4096 };
}
