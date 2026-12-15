export const BACKDROP_VERTEX_SHADER = `
attribute vec2 a_position;
void main() { gl_Position = vec4(a_position, 0.0, 1.0); }
`;

/**
 * Chiselled stone meeting wood planks along a gold seam that advances with page scroll, under
 * swaying leaf shadows and a soft light that follows the pointer.
 *
 * Page text sits directly on this, so the final clamp is a contrast guarantee, not styling: no
 * color may fall below luma ~0.74, which keeps --color-on-surface-muted above 4.5:1.
 */
export const BACKDROP_FRAGMENT_SHADER = `
precision highp float;
uniform vec2 u_resolution;
uniform vec2 u_pointer;
uniform float u_time;
uniform float u_offset;
uniform float u_progress;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    a *= 0.5;
  }
  return v;
}

float stoneHeight(vec2 p) {
  return fbm(p * 3.4 + fbm(p * 1.7) * 1.8) + 0.035 * noise(p * 70.0);
}

vec3 stone(vec2 p) {
  float h = stoneHeight(p);
  float e = 0.004;
  float relief = (h - stoneHeight(p + vec2(-e, e))) * 5.0;
  float warp = fbm(p * 1.3 + 4.0);
  float crack = abs(fbm(p * 1.9 + warp * 1.8) - 0.47);
  float hairline = abs(fbm(p * 4.3 - warp * 2.0 + 11.0) - 0.5);
  vec3 c = mix(vec3(0.81, 0.79, 0.75), vec3(0.95, 0.93, 0.90), smoothstep(0.25, 0.85, h));
  c += clamp(relief, -0.2, 0.2) * 0.42;
  c = mix(c, vec3(0.62, 0.58, 0.52), (1.0 - smoothstep(0.0, 0.008, crack)) * 0.75);
  c = mix(c, vec3(0.70, 0.66, 0.60), (1.0 - smoothstep(0.0, 0.006, hairline)) * 0.4);
  return c + (noise(p * 340.0) - 0.5) * 0.05;
}

vec3 wood(vec2 p) {
  float row = floor(p.y / 0.34);
  float inRow = fract(p.y / 0.34);
  float tone = hash(vec2(row, 5.0));
  vec2 q = vec2(p.x + tone * 17.0, p.y + tone * 9.0);
  float rings = q.y * 15.0 + fbm(vec2(q.x * 0.9, q.y * 3.2)) * 9.0;
  float ring = fract(rings);
  float late = smoothstep(0.25, 0.9, ring) * (1.0 - smoothstep(0.93, 1.0, ring));
  float fibre = noise(vec2(q.x * 9.0, q.y * 260.0));
  float pore = smoothstep(0.80, 0.95, noise(vec2(q.x * 16.0, q.y * 190.0)));
  vec3 c = mix(vec3(0.94, 0.84, 0.70), vec3(0.76, 0.59, 0.41), late * 0.62);
  c *= 0.94 + tone * 0.10;
  c += (fibre - 0.5) * 0.09 - pore * 0.07;
  float seam = min(inRow, 1.0 - inRow) * 0.34;
  return mix(vec3(0.45, 0.34, 0.24), c, smoothstep(0.0, 0.004, seam) * 0.7 + 0.3);
}

float leafLayer(vec2 p, float seed) {
  vec2 cell = floor(p);
  float shade = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 id = cell + vec2(float(x), float(y));
      float r = hash(id + seed);
      if (r < 0.35) continue;
      vec2 d = p - id - vec2(hash(id + seed + 3.1), hash(id + seed + 8.7));
      float a = r * 6.283 + sin(u_time * 0.55 + r * 12.0 + id.x * 0.6) * 0.22;
      d = mat2(cos(a), sin(a), -sin(a), cos(a)) * d;
      float halfWidth = 0.19 * (1.0 - pow(abs(d.x) / 0.62, 1.7));
      float body = smoothstep(0.05, -0.05, abs(d.y) - halfWidth) * step(abs(d.x), 0.62);
      float rib = 1.0 - 0.35 * smoothstep(0.018, 0.0, abs(d.y));
      shade = max(shade, body * rib);
    }
  }
  return shade;
}

void main() {
  float scale = max(min(u_resolution.x, u_resolution.y), 1.0);
  vec2 screen = gl_FragCoord.xy / u_resolution;
  vec2 p = gl_FragCoord.xy / scale;
  p.y -= u_offset;

  float front = fbm(p * 1.1 + vec2(u_time * 0.012, 0.0)) * 0.8 + fbm(p * 6.0) * 0.07
    + (screen.x - 0.5) * 0.45 + (u_progress - 0.5) * 0.6 - 0.45;
  vec3 c = mix(stone(p), wood(p), smoothstep(-0.004, 0.004, front));
  c *= 1.0 - 0.22 * exp(-abs(front) * 45.0);
  c = mix(c, vec3(0.83, 0.66, 0.38), 1.0 - smoothstep(0.004, 0.009, abs(front)));

  vec2 wind = vec2(sin(u_time * 0.23), cos(u_time * 0.17)) * 0.05;
  float canopy = smoothstep(0.38, 0.68, fbm(p * 0.8 + 20.0 + wind));
  float leaves = max(leafLayer(p * 3.2 + wind * 2.0, 1.0), 0.6 * leafLayer(p * 5.0 - wind * 3.0, 40.0));
  c *= mix(vec3(1.0), vec3(0.66, 0.77, 0.60), leaves * canopy * 0.9);

  float light = exp(-dot((screen - u_pointer) * vec2(1.4, 1.0), (screen - u_pointer) * vec2(1.4, 1.0)) * 5.0);
  c += vec3(0.08, 0.065, 0.035) * light;

  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = c + max(0.74 - luma, 0.0);
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;
