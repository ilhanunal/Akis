// Shared pieces of the beach scene: directions on the sky, seeded randomness, easing and GLSL noise.
import * as THREE from 'three'

/** Metres. The beach runs along x; the sea lies towards -z; y is up. */
export const SHORE_Z = -4.5
export const SKY_R = 800

export const DEG = Math.PI / 180
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (t: number) => t * t * (3 - 2 * t)
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/** A direction from azimuth (0 = straight out to sea, positive to the right) and altitude, in degrees. */
export function dirFromAzAlt(az: number, alt: number, out = new THREE.Vector3()) {
  const a = az * DEG
  const h = alt * DEG
  return out.set(Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h))
}

export function azAltFromDir(d: THREE.Vector3) {
  return { az: Math.atan2(d.x, -d.z) / DEG, alt: Math.asin(clamp(d.y, -1, 1)) / DEG }
}

export function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Smooth 2D value noise in JS, for shaping the land. */
export function valueNoise(seed: number) {
  const perm = new Uint8Array(512)
  const r = seeded(seed)
  const p = Array.from({ length: 256 }, (_, i) => i)
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[p[i], p[j]] = [p[j], p[i]]
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]
  const val = (x: number, y: number) => perm[(perm[x & 255] + y) & 511] / 255
  return (x: number, y: number) => {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const xf = smooth(x - xi)
    const yf = smooth(y - yi)
    const a = lerp(val(xi, yi), val(xi + 1, yi), xf)
    const b = lerp(val(xi, yi + 1), val(xi + 1, yi + 1), xf)
    return lerp(a, b, yf)
  }
}

/** Height of the sand, in metres: a gentle slope down into the sea, levelling off offshore. */
export function sandHeight(x: number, z: number, bumps?: (x: number, y: number) => number) {
  let h = Math.max(-4.5, 0.075 * (z - SHORE_Z))
  if (bumps) {
    const land = smooth(clamp((z - SHORE_Z - 2) / 8, 0, 1))
    h += land * ((bumps(x * 0.12, z * 0.12) - 0.5) * 0.5 + (bumps(x * 0.6 + 30, z * 0.6) - 0.5) * 0.08)
  }
  return h
}

/** The same slope in GLSL (without the dunes, which stay well above the water). */
export const GLSL_SAND = /* glsl */ `
  float sandH(vec2 p) { return max(-4.5, 0.075 * (p.y - (${SHORE_Z.toFixed(1)}))); }
`

/** Ashima Arts' 3D simplex noise (MIT) and a small fbm on top of it. */
export const GLSL_NOISE = /* glsl */ `
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }
  float fbm(vec3 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { s += a * snoise(p); p *= 2.03; a *= 0.5; }
    return s;
  }
`

/** A canvas texture drawn by `paint`, ready for three.js. */
export function canvasTexture(w: number, h: number, paint: (g: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  paint(c.getContext('2d')!, w, h)
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** A soft round glow, white in the middle. */
export function glowTexture(stops: [number, string][] = [
  [0, 'rgba(255,255,255,1)'],
  [0.2, 'rgba(255,255,255,0.45)'],
  [0.5, 'rgba(255,255,255,0.1)'],
  [1, 'rgba(255,255,255,0)'],
]) {
  return canvasTexture(128, 128, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2)
    for (const [o, c] of stops) gr.addColorStop(o, c)
    g.fillStyle = gr
    g.fillRect(0, 0, w, w)
  })
}
