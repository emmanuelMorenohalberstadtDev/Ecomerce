export const BACKDROP_VERTEX_SHADER = `
attribute vec2 a_position;
void main() { gl_Position = vec4(a_position, 0.0, 1.0); }
`;

/**
 * An engraved atlas sheet. Germany and Córdoba are data textures (see atlas-painter.ts) laid out
 * in one world plane; page scroll flies the camera from one to the other along a gold route.
 *
 * Page text sits directly on this, so broad areas stay above luma 0.8 and only hairlines go
 * darker; that keeps --color-on-surface-muted well above 4.5:1 against the sheet.
 */
export const BACKDROP_FRAGMENT_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D u_germany;
uniform sampler2D u_cordoba;
uniform vec2 u_resolution;
uniform vec2 u_pointer;
uniform vec2 u_camera;
uniform vec2 u_cordobaCenter;
uniform vec2 u_from;
uniform vec2 u_to;
uniform float u_unit;
uniform float u_time;
uniform float u_route;
/** Engraving strength: 1 on wide screens, lower on phones where text sits on top of the map. */
uniform float u_ink;

const vec3 GOLD = vec3(0.70, 0.51, 0.24);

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
/** Antialiased hairline: d is a distance in world units, w a half width in pixels. */
float hair(float d, float w) { return 1.0 - smoothstep(w - 0.5, w + 0.8, abs(d) * u_unit); }

vec4 sheet(sampler2D map, vec2 p) {
  vec2 uv = p + 0.5;
  vec2 edge = min(uv, 1.0 - uv);
  float fade = smoothstep(0.0, 0.16, min(edge.x, edge.y));
  return vec4(texture2D(map, uv).rgb * fade, fade);
}

float compass(vec2 p, float radius) {
  float r = length(p) / radius;
  if (r > 1.25) return 0.0;
  float a = atan(p.y, p.x) + sin(u_time * 0.4) * 0.05;
  float ink = hair((r - 1.0) * radius, 0.9) + hair((r - 0.93) * radius, 0.4) + hair((r - 0.45) * radius, 0.4);
  float tick = abs(fract(a * 36.0 / 6.28318) - 0.5) * 6.28318 / 36.0 * r * radius;
  ink += hair(tick, 0.4) * step(0.93, r) * step(r, 1.0);
  for (int i = 0; i < 2; i++) {
    float turn = float(1 - i) * 0.7854;
    float k = mod(a + turn + 0.7854, 1.5708) - 0.7854;
    vec2 q = r * vec2(cos(k), sin(k));
    float tip = i == 0 ? 0.72 : 1.12;
    float body = (tip - q.x) * 0.2 - abs(q.y);
    float inside = smoothstep(0.0, 0.01, body) * step(0.0, q.x);
    ink = mix(ink, q.y > 0.0 ? 0.85 : 0.12, inside);
    ink += hair(body * radius, 0.5) * step(0.0, q.x) * step(q.x, tip);
  }
  return min(ink, 1.0);
}

void main() {
  vec2 screen = gl_FragCoord.xy / u_resolution;
  vec2 p = u_camera + (gl_FragCoord.xy - 0.5 * u_resolution) / u_unit;

  vec2 toLight = (screen - u_pointer) * vec2(u_resolution.x / u_resolution.y, 1.0);
  float light = exp(-dot(toLight, toLight) * 4.0);

  vec4 a = sheet(u_germany, p);
  vec4 b = sheet(u_cordoba, p - u_cordobaCenter);
  vec3 map = a.rgb + b.rgb;
  float onSheet = max(a.a, b.a);

  vec3 c = vec3(0.955, 0.928, 0.872);
  c -= (fbm(p * 5.0) - 0.5) * 0.045;
  c -= smoothstep(0.45, 0.8, fbm(p * 1.6 + vec2(u_time * 0.018, u_time * 0.007))) * 0.07;
  c += (hash(gl_FragCoord.xy) - 0.5) * 0.018;
  c = mix(c, vec3(0.90, 0.81, 0.64), map.b * map.b * 0.6);

  vec2 grid = (p + vec2(0.025 * sin(p.y * 2.2), 0.025 * sin(p.x * 2.2))) / 0.16;
  vec2 toLine = abs(fract(grid) - 0.5) * 0.16;
  float graticule = max(hair(0.08 - toLine.x, 0.4), hair(0.08 - toLine.y, 0.4));
  float ink = graticule * mix(0.30, 0.13, onSheet);

  ink = max(ink, map.r * (0.62 + 0.38 * light));
  ink = max(ink, compass(p - u_cordobaCenter * 0.5 - vec2(0.36, -0.22), 0.17) * 0.7);
  c = mix(c, GOLD, ink * 0.85 * u_ink);

  float shimmer = 0.55 + 0.45 * sin(dot(p, vec2(34.0, 58.0)) + fbm(p * 9.0) * 5.0 - u_time * 1.3);
  c = mix(c, mix(vec3(0.42, 0.57, 0.58), vec3(0.62, 0.76, 0.76), shimmer), map.g * 0.85);

  vec2 along = u_to - u_from;
  float span = length(along);
  vec2 dir = along / span;
  vec2 rel = p - u_from;
  float t = dot(rel, dir) / span;
  float bow = 0.16;
  float off = dot(rel, vec2(-dir.y, dir.x)) - bow * sin(3.14159 * clamp(t, 0.0, 1.0));
  off *= 1.0 / sqrt(1.0 + pow(bow * 3.14159 / span * cos(3.14159 * t), 2.0));
  float dash = smoothstep(0.30, 0.36, abs(fract(t * 46.0) - 0.5) + 0.18);
  float drawn = step(0.0, t) * step(t, u_route);
  c = mix(c, vec3(0.66, 0.44, 0.13), hair(off, 1.1) * drawn * dash);
  vec2 head = u_from + along * u_route + vec2(-dir.y, dir.x) * bow * sin(3.14159 * u_route);
  float headGap = length(p - head) * u_unit;
  c = mix(c, vec3(0.80, 0.56, 0.18), exp(-headGap * headGap / 90.0));

  for (int i = 0; i < 2; i++) {
    float d = length(p - (i == 0 ? u_from : u_to));
    float pulse = fract(u_time * 0.28 + float(i) * 0.5);
    c = mix(c, vec3(0.66, 0.44, 0.13), 1.0 - smoothstep(3.0, 4.5, d * u_unit));
    c = mix(c, vec3(0.76, 0.54, 0.20), hair(d - pulse * 0.045, 0.8) * (1.0 - pulse));
  }

  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;
