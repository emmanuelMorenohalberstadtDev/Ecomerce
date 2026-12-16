import type { AtlasMap } from './atlas-data';

const GRID = 4096;
const INK = 'rgb(255 0 0)';

/**
 * Draws one map as a data texture rather than a picture, so the shader can light and tint it:
 * red = engraved ink (borders, coast lines, hills, lettering), green = rivers and lakes,
 * blue = closeness to the country's border (1 on the border itself, 0 a short way off).
 */
export function paintAtlas(map: AtlasMap, size: number): HTMLCanvasElement | null {
  const [canvas, ctx] = createLayer(size);
  const [glow, glowCtx] = createLayer(size);
  if (!ctx || !glowCtx) {
    return null;
  }
  const country = new Path2D(map.country);
  const land = new Path2D(map.land);
  const lakes = new Path2D(map.lakes);

  // Coast lines: ever narrower strokes, each hollowed out, leave concentric rings on the water.
  for (let ring = 9; ring >= 1; ring--) {
    const reach = ring * 15 + ring * ring * 1.6;
    stroke(ctx, land, reach * 2 + 3, `rgb(${Math.round(150 - ring * 13)} 0 0)`);
    stroke(ctx, land, reach * 2 - 3, 'black');
  }
  ctx.fillStyle = 'black';
  ctx.fill(land, 'evenodd');

  ctx.globalCompositeOperation = 'lighter';
  stroke(ctx, new Path2D(map.context), 2.5, 'rgb(90 0 0)');
  ctx.setLineDash([14, 7]);
  stroke(ctx, new Path2D(map.states), 3, 'rgb(165 0 0)');
  ctx.setLineDash([]);
  stroke(ctx, country, 6, INK);
  stroke(ctx, new Path2D(map.rivers), 5, 'rgb(0 230 0)');
  stroke(ctx, lakes, 3, 'rgb(0 255 0)');
  ctx.fillStyle = 'rgb(0 110 0)';
  ctx.fill(lakes);

  for (const [x, y] of map.hills) {
    drawHill(ctx, x, y);
  }
  drawCities(ctx, map.cities);
  drawAreas(ctx, map.areas);

  glowCtx.globalCompositeOperation = 'lighter';
  const steps = 24;
  for (let step = steps; step >= 1; step--) {
    stroke(glowCtx, country, step * 11, `rgb(0 0 ${Math.floor(255 / steps)})`);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(glow, 0, 0);
  return canvas;
}

function createLayer(size: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, size, size);
    ctx.scale(size / GRID, size / GRID);
    ctx.lineJoin = ctx.lineCap = 'round';
  }
  return [canvas, ctx];
}

function stroke(ctx: CanvasRenderingContext2D, path: Path2D, width: number, style: string): void {
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.stroke(path);
}

/** A small engraved peak: two slopes and three hatch strokes on the shaded side. */
function drawHill(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  const hill = new Path2D(`M${x - 30} ${y + 18}Q${x - 10} ${y + 4} ${x} ${y - 24}Q${x + 12} ${y + 4} ${x + 32} ${y + 18}`);
  const hatch = new Path2D(
    `M${x + 2} ${y - 14}l4 28M${x + 8} ${y - 4}l6 18M${x + 15} ${y + 5}l5 10`,
  );
  stroke(ctx, hill, 3.5, 'rgb(190 0 0)');
  stroke(ctx, hatch, 2.5, 'rgb(130 0 0)');
}

function drawCities(ctx: CanvasRenderingContext2D, cities: AtlasMap['cities']): void {
  ctx.textBaseline = 'middle';
  for (const [x, y, name, label] of cities) {
    const dot = new Path2D();
    dot.arc(x, y, label ? 8 : 5, 0, Math.PI * 2);
    stroke(ctx, dot, 3.5, INK);
    if (label === 'home') {
      ctx.font = '600 62px "Playfair Display", Georgia, serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = INK;
      ctx.fillText(name, x + 26, y + 44);
    } else if (label) {
      ctx.font = '500 40px "Playfair Display", Georgia, serif';
      ctx.textAlign = label === 'r' ? 'left' : 'right';
      ctx.fillStyle = 'rgb(215 0 0)';
      ctx.fillText(name, x + (label === 'r' ? 20 : -20), y - 2);
    }
  }
}

function drawAreas(ctx: CanvasRenderingContext2D, areas: AtlasMap['areas']): void {
  const styles = {
    state: { font: '600 28px Montserrat, sans-serif', spacing: '7px', ink: 'rgb(130 0 0)' },
    water: { font: 'italic 500 58px "Playfair Display", Georgia, serif', spacing: '22px', ink: 'rgb(190 0 0)' },
    range: { font: 'italic 500 36px "Playfair Display", Georgia, serif', spacing: '4px', ink: 'rgb(170 0 0)' },
    title: { font: '600 92px "Playfair Display", Georgia, serif', spacing: '44px', ink: 'rgb(150 0 0)' },
  };
  ctx.textAlign = 'center';
  for (const [x, y, text, kind] of areas) {
    ctx.font = styles[kind].font;
    ctx.letterSpacing = styles[kind].spacing;
    ctx.fillStyle = styles[kind].ink;
    ctx.fillText(text, x, y);
  }
  ctx.letterSpacing = '0px';
}
