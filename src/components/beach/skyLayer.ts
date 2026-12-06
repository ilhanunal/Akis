// Everything above the horizon: the sky's colour and the Milky Way (painted once on the GPU), a field
// of real-looking stars, the constellations of the streak, the Moon, Jupiter and Saturn, a galaxy, a
// star cluster, a nebula, faint northern lights, drifting clouds and meteors. The whole group sits on
// the camera, so it is infinitely far away; it is drawn first and never hides anything in the scene.
import * as THREE from 'three'
import type { Constellation } from '../../lib/constellations'
import { canvasTexture, clamp, DEG, dirFromAzAlt, GLSL_NOISE, glowTexture, seeded, SKY_R, valueNoise } from './util'

export type ConstellationState = 'done' | 'current' | 'future'

export interface SkyConstellation {
  c: Constellation
  state: ConstellationState
  lit: number
  /** Index of the star waiting for today, or -1. */
  next: number
  /** Index of the star lit today, or -1. */
  newest: number
}

export interface SkyData {
  constellations: SkyConstellation[]
  special?: string
}

export type TargetKind = 'constellation' | 'moon' | 'planet' | 'deep'

export interface SkyTarget {
  id: string
  name: string
  kind: TargetKind
  dir: THREE.Vector3
  /** Field of view (degrees) that frames it nicely in the telescope. */
  fov: number
  info: string
}

/** Each constellation's size on the sky, in degrees. */
const SIZES: Record<string, number> = {
  cassiopeia: 20,
  lyra: 17,
  'ursa-major': 32,
  cygnus: 26,
  leo: 28,
  orion: 28,
  gemini: 24,
  scorpius: 30,
}

/**
 * Where the constellations hang: the one being lit sits right in front of you above the sea, the rest
 * spread round the sky, clear of the Moon and the planets. Azimuth and altitude in degrees.
 */
const SLOTS: [number, number][] = [
  [-42, 50],
  [44, 56],
  [-84, 28],
  [80, 26],
  [112, 50],
  [-114, 44],
  [16, 76],
]
const FRONT: [number, number] = [4, 34]
const PLACES: Record<string, [number, number, number]> = {}

function arrange(ids: string[], current?: string) {
  let k = 0
  for (const id of ids) {
    const [az, alt] = id === current ? FRONT : (SLOTS[k++ % SLOTS.length] ?? FRONT)
    PLACES[id] = [az, alt, SIZES[id] ?? 24]
  }
}
arrange(Object.keys(SIZES), 'lyra')

const MOON_AZ = -28
const MOON_ALT = 22
export const MOON_DIR = dirFromAzAlt(MOON_AZ, MOON_ALT)

const UP = new THREE.Vector3(0, 1, 0)

/** The direction of point (x, y) of a constellation's 100×100 drawing, laid on the sky. */
export function constellationDir(id: string, x: number, y: number, out = new THREE.Vector3()) {
  const [az, alt, size] = PLACES[id] ?? [0, 45, 25]
  const c = dirFromAzAlt(az, alt)
  const right = new THREE.Vector3().crossVectors(c, UP).normalize()
  const up = new THREE.Vector3().crossVectors(right, c).normalize()
  const s = Math.tan((size / 2) * DEG)
  return out
    .copy(c)
    .addScaledVector(right, ((x - 50) / 50) * s)
    .addScaledVector(up, (-(y - 50) / 50) * s)
    .normalize()
}

const TONE = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`

// ——— The painted sky: Milky Way and faint glows, baked to an equirectangular texture once ———

function bakeMilkyWay(renderer: THREE.WebGLRenderer, width: number) {
  const rt = new THREE.WebGLRenderTarget(width, width / 2, {
    type: THREE.HalfFloatType,
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearMipmapLinearFilter,
    generateMipmaps: true,
    depthBuffer: false,
  })
  const a = dirFromAzAlt(-46, 6)
  const b = dirFromAzAlt(78, 58)
  const n = new THREE.Vector3().crossVectors(a, b).normalize()
  const mat = new THREE.ShaderMaterial({
    uniforms: { uN: { value: n }, uCore: { value: dirFromAzAlt(-34, 11) } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform vec3 uN;
      uniform vec3 uCore;
      ${GLSL_NOISE}
      void main() {
        float az = (vUv.x - 0.5) * 6.2831853;
        float alt = (vUv.y - 0.5) * 3.14159265;
        vec3 d = vec3(sin(az) * cos(alt), sin(alt), -cos(az) * cos(alt));
        float lat = dot(d, uN) + 0.03 * snoise(d * 3.0);
        float band = exp(-lat * lat / 0.03);
        float wide = exp(-lat * lat / 0.12);
        float core = exp(-pow(distance(d, uCore), 2.0) / 0.4);
        float n1 = fbm(d * 2.3) * 0.5 + 0.5;
        float n2 = fbm(d * 7.5 + 3.1) * 0.5 + 0.5;
        float clouds = band * (0.25 + 1.0 * n1) * (0.6 + 0.8 * n2) * (0.5 + 1.8 * core) + wide * 0.18 * n1;
        // The dark rift: dust lanes down the middle of the band.
        float lane = exp(-pow((dot(d, uN) + 0.025 * snoise(d * 5.0)) / 0.045, 2.0));
        float dust = lane * smoothstep(0.38, 0.72, fbm(d * 6.0 + 9.0) * 0.5 + 0.5 + core * 0.25);
        clouds *= 1.0 - 0.8 * dust;
        float speck = pow(max(snoise(d * 220.0), 0.0), 5.0) * band;
        vec3 warm = vec3(1.0, 0.84, 0.68);
        vec3 cool = vec3(0.70, 0.78, 1.0);
        vec3 col = mix(cool, warm, clamp(core * 1.3, 0.0, 1.0)) * clouds * 0.05;
        col += vec3(0.9, 0.93, 1.0) * speck * 0.09;
        col += vec3(0.95, 0.35, 0.45) * pow(max(snoise(d * 3.4 + 20.0), 0.0), 3.0) * band * 0.025;
        col += vec3(0.35, 0.45, 1.0) * pow(max(snoise(d * 2.6 + 50.0), 0.0), 3.0) * band * 0.018;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
  })
  const scene = new THREE.Scene()
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat))
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const prev = renderer.getRenderTarget()
  renderer.setRenderTarget(rt)
  renderer.render(scene, cam)
  renderer.setRenderTarget(prev)
  mat.dispose()
  return rt
}

// ——— Moon and planet textures ———

function moonTexture() {
  const noise = valueNoise(17)
  const rand = seeded(23)
  return canvasTexture(1024, 512, (g, w, h) => {
    const img = g.createImageData(w, h)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const n = noise(x / 90, y / 90) * 0.6 + noise(x / 30, y / 30) * 0.3 + noise(x / 8, y / 8) * 0.1
        // Dark lava plains (maria) on the near side.
        const big = noise(x / 150 + 5, y / 150 + 5) * 0.7 + noise(x / 60 + 9, y / 60) * 0.3
        const mare = clamp((big - 0.5) * 4, 0, 1)
        const v = 165 + n * 55 - mare * 80
        const i = (y * w + x) * 4
        img.data[i] = v
        img.data[i + 1] = v * 0.98
        img.data[i + 2] = v * 0.95
        img.data[i + 3] = 255
      }
    g.putImageData(img, 0, 0)
    // Craters: a dark floor and a bright rim, many small, a few large with rays.
    for (let k = 0; k < 340; k++) {
      const r = Math.pow(rand(), 3.5) * 24 + 1.2
      const x = rand() * w
      const y = h * 0.1 + rand() * h * 0.8
      const gr = g.createRadialGradient(x, y, r * 0.2, x, y, r)
      gr.addColorStop(0, 'rgba(70,68,64,0.18)')
      gr.addColorStop(0.7, 'rgba(80,78,74,0.12)')
      gr.addColorStop(0.88, 'rgba(235,232,225,0.22)')
      gr.addColorStop(1, 'rgba(235,232,225,0)')
      g.fillStyle = gr
      g.beginPath()
      g.arc(x, y, r, 0, Math.PI * 2)
      g.fill()
      if (r > 21) {
        g.strokeStyle = 'rgba(240,238,230,0.035)'
        g.lineWidth = 2
        for (let j = 0; j < 10; j++) {
          const a = rand() * Math.PI * 2
          g.beginPath()
          g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
          g.lineTo(x + Math.cos(a) * r * (3 + rand() * 4), y + Math.sin(a) * r * (3 + rand() * 4))
          g.stroke()
        }
      }
    }
  })
}

function jupiterTexture() {
  const noise = valueNoise(5)
  return canvasTexture(512, 256, (g, w, h) => {
    const img = g.createImageData(w, h)
    const bands = [
      [0.86, 0.8, 0.7],
      [0.7, 0.52, 0.4],
      [0.9, 0.85, 0.76],
      [0.62, 0.45, 0.36],
      [0.88, 0.82, 0.72],
      [0.74, 0.6, 0.5],
    ]
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const lat = y / h
        const wob = (noise(x / 25, y / 6) - 0.5) * 0.05
        const b = bands[(((Math.floor((lat + wob) * 14) % bands.length) + bands.length) % bands.length)]
        const n = 0.88 + noise(x / 6, y / 3) * 0.2
        const i = (y * w + x) * 4
        img.data[i] = b[0] * 255 * n
        img.data[i + 1] = b[1] * 255 * n
        img.data[i + 2] = b[2] * 255 * n
        img.data[i + 3] = 255
      }
    g.putImageData(img, 0, 0)
    // The Great Red Spot.
    g.fillStyle = 'rgba(180,90,60,0.8)'
    g.beginPath()
    g.ellipse(w * 0.62, h * 0.64, 16, 8, 0, 0, Math.PI * 2)
    g.fill()
  })
}

function saturnRingTexture() {
  return canvasTexture(512, 8, (g, w) => {
    for (let x = 0; x < w; x++) {
      const t = x / w
      // Bright B ring, the Cassini gap, the fainter A ring.
      let a = t < 0.12 ? 0.15 : t < 0.5 ? 0.85 : t < 0.56 ? 0.05 : t < 0.9 ? 0.6 : 0.2
      a *= 0.8 + 0.2 * Math.sin(x * 1.7)
      g.fillStyle = `rgba(226,206,160,${a})`
      g.fillRect(x, 0, 1, 8)
    }
  })
}

function galaxyTexture() {
  const noise = valueNoise(9)
  return canvasTexture(512, 256, (g, w, h) => {
    const img = g.createImageData(w, h)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const u = (x / w - 0.5) * 2
        const v = (y / h - 0.5) * 2
        const r = Math.sqrt(u * u + v * v * 4.5)
        const core = Math.exp(-r * r * 30)
        const disk = Math.exp(-r * 3.2)
        const arms = 0.65 + 0.35 * Math.sin(Math.atan2(v * 2.2, u) * 2 + r * 14)
        const lane = 1 - 0.55 * Math.exp(-Math.pow((v + 0.12 - u * 0.05) * 9, 2)) * (r < 0.8 ? 1 : 0)
        const n = 0.75 + noise(x / 9, y / 9) * 0.5
        const b = clamp((disk * arms * n * lane * 0.8 + core * 1.2) * (1 - clamp((r - 0.85) * 4, 0, 1)), 0, 1)
        const i = (y * w + x) * 4
        img.data[i] = 255 * clamp(b * 1.05, 0, 1)
        img.data[i + 1] = 255 * clamp(b * 0.96, 0, 1)
        img.data[i + 2] = 255 * clamp(b * (0.85 + 0.25 * (1 - core)), 0, 1)
        img.data[i + 3] = 255 * b
      }
    g.putImageData(img, 0, 0)
  })
}

function nebulaTexture(seed: number, tint: [number, number, number], tint2: [number, number, number]) {
  const noise = valueNoise(seed)
  return canvasTexture(256, 256, (g, w, h) => {
    const img = g.createImageData(w, h)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const u = (x / w - 0.5) * 2
        const v = (y / h - 0.5) * 2
        const r = Math.sqrt(u * u + v * v)
        const n = noise(x / 22, y / 22) * 0.6 + noise(x / 9, y / 9) * 0.3 + noise(x / 4, y / 4) * 0.1
        const b = clamp(Math.exp(-r * r * 3) * (n * 1.6 - 0.35), 0, 1)
        const m = noise(x / 30 + 9, y / 30)
        const i = (y * w + x) * 4
        img.data[i] = 255 * (tint[0] * (1 - m) + tint2[0] * m)
        img.data[i + 1] = 255 * (tint[1] * (1 - m) + tint2[1] * m)
        img.data[i + 2] = 255 * (tint[2] * (1 - m) + tint2[2] * m)
        img.data[i + 3] = 255 * b
      }
    g.putImageData(img, 0, 0)
  })
}

function cloudTexture(seed: number) {
  const noise = valueNoise(seed)
  return canvasTexture(256, 128, (g, w, h) => {
    const img = g.createImageData(w, h)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const u = (x / w - 0.5) * 2
        const v = (y / h - 0.5) * 2
        const shape = Math.exp(-(u * u * 1.6 + v * v * 5))
        const n = noise(x / 26, y / 13) * 0.55 + noise(x / 11, y / 6) * 0.3 + noise(x / 4, y / 3) * 0.15
        const a = clamp((n - 0.42) * 2.4 * shape, 0, 1)
        const i = (y * w + x) * 4
        // Lit from above by the Moon: brighter tops, dark bellies.
        const lightTop = clamp(1 - (y / h) * 1.3, 0, 1)
        img.data[i] = 40 + 70 * lightTop
        img.data[i + 1] = 46 + 74 * lightTop
        img.data[i + 2] = 66 + 84 * lightTop
        img.data[i + 3] = 255 * a * 0.85
      }
    g.putImageData(img, 0, 0)
  })
}

function starburstTexture() {
  return canvasTexture(256, 256, (g, w) => {
    const c = w / 2
    const gr = g.createRadialGradient(c, c, 0, c, c, c)
    gr.addColorStop(0, 'rgba(255,246,220,1)')
    gr.addColorStop(0.08, 'rgba(255,226,160,0.9)')
    gr.addColorStop(0.3, 'rgba(255,206,120,0.18)')
    gr.addColorStop(1, 'rgba(255,206,120,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, w, w)
    g.globalCompositeOperation = 'lighter'
    for (const [len, wid] of [
      [1, 3],
      [0.6, 2],
    ]) {
      for (let k = 0; k < 4; k++) {
        g.save()
        g.translate(c, c)
        g.rotate((k * Math.PI) / 2 + (len < 1 ? Math.PI / 4 : 0))
        const lg = g.createLinearGradient(0, 0, c * len, 0)
        lg.addColorStop(0, 'rgba(255,236,190,0.9)')
        lg.addColorStop(1, 'rgba(255,236,190,0)')
        g.fillStyle = lg
        g.fillRect(0, -wid / 2, c * len, wid)
        g.restore()
      }
    }
  })
}

/** A strip of smooth random values, wrapped, for the aurora's rays. */
function auroraNoiseTexture() {
  const W = 1024
  const data = new Uint8Array(W * 4)
  const rand = seeded(91)
  const knots = Array.from({ length: 160 }, () => rand())
  for (let i = 0; i < W; i++) {
    const f = (i / W) * knots.length
    const k = Math.floor(f)
    const t = f - k
    const a = knots[k % knots.length]
    const b = knots[(k + 1) % knots.length]
    const v = a + (b - a) * (t * t * (3 - 2 * t))
    data.set([v * 255, v * 255, v * 255, 255], i * 4)
  }
  const tex = new THREE.DataTexture(data, W, 1)
  tex.wrapS = THREE.RepeatWrapping
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}

// ——— The layer ———

interface ConstellationMesh {
  id: string
  points: THREE.Points
  lines: THREE.LineSegments
  faint: THREE.LineSegments
  center: THREE.Vector3
  dirs: THREE.Vector3[]
  data: SkyConstellation
}

interface Meteor {
  a: THREE.Vector3
  b: THREE.Vector3
  life: number
  age: number
  gold: boolean
}

export class SkyLayer {
  readonly group = new THREE.Group()
  private milky: THREE.WebGLRenderTarget
  private dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>
  private starMat: THREE.ShaderMaterial
  private conMat: THREE.ShaderMaterial
  private cons: ConstellationMesh[] = []
  private moon: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>
  private moonGlow: THREE.Sprite
  private planets: { id: string; mesh: THREE.Object3D; glow: THREE.Sprite; dir: THREE.Vector3 }[] = []
  private deep: { id: string; mesh: THREE.Mesh; dir: THREE.Vector3; base: number }[] = []
  private aurora: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private auroraNoise = auroraNoiseTexture()
  private clouds: { sprite: THREE.Mesh; az: number; alt: number; speed: number; r: number }[] = []
  private meteorGeo = new THREE.BufferGeometry()
  private meteorMat: THREE.ShaderMaterial
  private meteors: Meteor[] = []
  private nextMeteor = 3
  private nextShower = 30
  private special: THREE.Sprite
  private specialDir = dirFromAzAlt(-62, 48)
  private data: SkyData = { constellations: [] }
  private newestAt = 0
  private disposables: { dispose: () => void }[] = []
  readonly targets: SkyTarget[] = []

  constructor(renderer: THREE.WebGLRenderer, hi: boolean) {
    this.group.renderOrder = -10
    this.milky = bakeMilkyWay(renderer, hi ? 2048 : 1024)

    // Sky colour and the Milky Way.
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(SKY_R * 1.2, 64, 32),
      new THREE.ShaderMaterial({
        uniforms: {
          uMilky: { value: this.milky.texture },
          uMoon: { value: MOON_DIR },
          uGain: { value: 1 },
          uScope: { value: 0 },
          uPixAng: { value: 0.001 },
          uFov: { value: 60 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMilky;
          uniform vec3 uMoon;
          uniform float uGain;
          uniform float uScope;
          uniform float uPixAng;
          uniform float uFov;
          varying vec3 vDir;
          vec3 hash33(vec3 p) {
            p = fract(p * vec3(0.1031, 0.1030, 0.0973));
            p += dot(p, p.yxz + 33.33);
            return fract((p.xxy + p.yxx) * p.zyx);
          }
          // Faint stars only a telescope shows, made up on the spot from the direction itself, so
          // there is always more to find however far you zoom. Each cell of a grid on the sky holds at
          // most one star, kept away from the cell's edges so none is ever cut in half.
          vec3 deepStars(vec3 d, float S, float density, float gain) {
            vec3 c = floor(d * S);
            vec3 h = hash33(c + 0.5);
            if (h.x > density) return vec3(0.0);
            vec3 sd = normalize((c + 0.15 + 0.7 * hash33(c + 19.7)) / S);
            if (any(notEqual(floor(sd * S), c))) return vec3(0.0);
            float ang = length(cross(d, sd));
            float r = uPixAng * 0.85;
            float b = 0.12 + 1.4 * pow(h.y, 5.0);
            vec3 tint = mix(vec3(0.75, 0.83, 1.0), vec3(1.0, 0.86, 0.7), h.z);
            return tint * exp(-ang * ang / (r * r)) * b * gain;
          }
          void main() {
            vec3 d = normalize(vDir);
            float alt = d.y;
            vec3 zenith = vec3(0.004, 0.007, 0.018);
            vec3 horizon = vec3(0.035, 0.045, 0.085);
            vec3 col = mix(horizon, zenith, pow(clamp(alt, 0.0, 1.0), 0.42));
            // A thin greenish airglow just above the horizon, and a warmer glow of distant towns.
            col += vec3(0.012, 0.03, 0.02) * exp(-pow((alt - 0.05) / 0.045, 2.0));
            col += vec3(0.04, 0.025, 0.035) * exp(-pow(alt / 0.06, 2.0)) * smoothstep(0.2, -0.6, d.z);
            float m = max(dot(d, uMoon), 0.0);
            col += vec3(0.5, 0.58, 0.78) * (pow(m, 900.0) * 0.4 * (1.0 - 0.9 * uScope) + pow(m, 90.0) * 0.08 * (1.0 - 0.6 * uScope) + pow(m, 9.0) * 0.022);
            vec2 uv = vec2(0.5 + atan(d.x, -d.z) / 6.2831853, 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.14159265);
            vec3 milky = texture2D(uMilky, uv).rgb * smoothstep(-0.02, 0.3, alt) * uGain;
            // The Moon washes out the faint glow around it.
            milky *= 1.0 - 0.6 * pow(m, 6.0);
            // Through the eyepiece the sky goes darker and deeper.
            col *= mix(1.0, 0.4, uScope);
            vec3 deep = vec3(0.0);
            if (uScope > 0.0 && alt > 0.0) {
              float moonDim = 1.0 - 0.7 * pow(m, 8.0);
              deep += deepStars(d, 160.0, 0.45, 1.0) * (1.0 - smoothstep(14.0, 30.0, uFov));
              deep += deepStars(d, 700.0, 0.4, 0.8) * (1.0 - smoothstep(3.5, 7.0, uFov));
              deep += deepStars(d, 3200.0, 0.35, 0.7) * (1.0 - smoothstep(0.8, 1.6, uFov));
              deep *= uScope * moonDim;
            }
            gl_FragColor = vec4(col + milky + deep, 1.0);
            ${TONE}
          }
        `,
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
      }),
    )
    this.dome.renderOrder = -10
    this.group.add(this.dome)

    this.starMat = this.makeStarField()
    this.conMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPixel: { value: 1 }, uZoom: { value: 1 }, uArrive: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float aMag;
        attribute float aState;
        uniform float uPixel;
        uniform float uZoom;
        uniform float uArrive;
        uniform float uTime;
        varying float vState;
        varying float vPulse;
        void main() {
          vState = aState;
          float base = clamp(5.2 - aMag * 0.8, 2.2, 6.5);
          float s = aState >= 1.0 && aState < 2.0 ? base * 2.6 : base * 2.2;
          if (aState >= 3.0) s *= 0.4 + 0.6 * uArrive;
          vPulse = fract(uTime / 2.4);
          if (aState >= 2.0 && aState < 3.0) s *= 1.6;
          gl_PointSize = s * uPixel * (0.85 + 0.35 * uZoom);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vState;
        varying float vPulse;
        uniform float uTime;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          if (r > 1.0) discard;
          vec3 col;
          float a;
          if (vState >= 1.0 && vState != 2.0) {
            // Lit: a warm core with a soft glow.
            float core = exp(-r * r * 22.0);
            float glow = exp(-r * r * 4.0) * (0.75 + 0.25 * sin(uTime * 1.3));
            col = mix(vec3(1.0, 0.82, 0.55), vec3(1.0, 0.97, 0.9), core);
            a = core + glow * 0.45;
          } else if (vState == 2.0) {
            // Waiting for today: a faint dot and a ring that keeps opening.
            float ring = smoothstep(0.08, 0.0, abs(r - (0.3 + 0.6 * vPulse))) * (1.0 - vPulse);
            float core = exp(-r * r * 40.0) * 0.6;
            col = vec3(0.95, 0.88, 0.7);
            a = ring * 0.8 + core;
          } else {
            float ring = smoothstep(0.1, 0.0, abs(r - 0.42)) * 0.35;
            float core = exp(-r * r * 60.0) * 0.35;
            col = vec3(0.7, 0.76, 0.9);
            a = ring + core;
          }
          gl_FragColor = vec4(col, a);
          ${TONE}
        }
      `,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })

    // The Moon: textured, lit from one side (waxing gibbous), with a halo.
    const sun = new THREE.Vector3().copy(MOON_DIR).multiplyScalar(-0.45).add(dirFromAzAlt(MOON_AZ + 90, 0).multiplyScalar(0.9)).normalize()
    const moonTex = moonTexture()
    this.disposables.push(moonTex)
    this.moon = new THREE.Mesh(
      new THREE.SphereGeometry(SKY_R * Math.tan(1.05 * DEG), 64, 32),
      new THREE.ShaderMaterial({
        uniforms: { uMap: { value: moonTex }, uSun: { value: sun } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vN;
          void main() {
            vUv = uv;
            vN = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          uniform vec3 uSun;
          varying vec2 vUv;
          varying vec3 vN;
          void main() {
            float l = dot(normalize(vN), uSun);
            float lit = smoothstep(-0.03, 0.18, l);
            vec3 tex = texture2D(uMap, vUv).rgb;
            vec3 col = tex * (lit * 0.95 + 0.015);
            gl_FragColor = vec4(col * vec3(1.0, 0.98, 0.94), 1.0);
            ${TONE}
          }
        `,
        depthTest: false,
        depthWrite: false,
      }),
    )
    this.moon.position.copy(MOON_DIR).multiplyScalar(SKY_R * 0.97)
    this.moon.lookAt(0, 0, 0)
    this.group.add(this.moon)
    const glowTex = glowTexture()
    this.disposables.push(glowTex)
    this.moonGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0x9fb2d8, transparent: true, opacity: 0.32, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }),
    )
    this.moonGlow.position.copy(MOON_DIR).multiplyScalar(SKY_R * 0.98)
    this.moonGlow.scale.setScalar(130)
    this.group.add(this.moonGlow)

    this.addPlanets(glowTex)
    this.addDeepSky()
    this.aurora = this.makeAurora()
    this.group.add(this.aurora)
    this.addClouds()

    this.meteorGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12 * 6), 3))
    this.meteorGeo.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(12 * 2), 1))
    this.meteorGeo.setAttribute('aGold', new THREE.BufferAttribute(new Float32Array(12 * 2), 1))
    this.meteorGeo.setDrawRange(0, 0)
    this.meteorMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute float aAlpha;
        attribute float aGold;
        varying float vA;
        varying float vG;
        void main() {
          vA = aAlpha;
          vG = aGold;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vA;
        varying float vG;
        void main() {
          gl_FragColor = vec4(mix(vec3(0.85, 0.92, 1.0), vec3(1.0, 0.85, 0.55), vG), vA);
          ${TONE}
        }
      `,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    const meteorLines = new THREE.LineSegments(this.meteorGeo, this.meteorMat)
    meteorLines.frustumCulled = false
    meteorLines.renderOrder = 5
    this.group.add(meteorLines)

    const burst = starburstTexture()
    this.disposables.push(burst)
    this.special = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: burst, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }),
    )
    this.special.position.copy(this.specialDir).multiplyScalar(SKY_R * 0.95)
    this.special.scale.setScalar(26)
    this.special.visible = false
    this.special.renderOrder = 7
    this.group.add(this.special)

    this.targets.push(
      {
        id: 'moon',
        name: 'Ay',
        kind: 'moon',
        dir: MOON_DIR.clone(),
        fov: 4.5,
        info: 'Dolunaya doğru büyüyen Ay. Koyu lekeler eski lav ovaları (denizler), parlak noktalar ise çarpma kraterleri.',
      },
    )
  }

  // ——— Building ———

  private makeStarField() {
    const rand = seeded(42)
    const count = 14000
    const pos = new Float32Array(count * 3)
    const mag = new Float32Array(count)
    const col = new Float32Array(count * 3)
    const ph = new Float32Array(count)
    const a = dirFromAzAlt(-46, 6)
    const b = dirFromAzAlt(78, 58)
    const n = new THREE.Vector3().crossVectors(a, b).normalize()
    const d = new THREE.Vector3()
    const palette = [
      [0.7, 0.8, 1.0],
      [0.85, 0.9, 1.0],
      [1.0, 1.0, 1.0],
      [1.0, 0.95, 0.85],
      [1.0, 0.85, 0.68],
      [1.0, 0.72, 0.55],
    ]
    for (let i = 0; i < count; i++) {
      // A third of them crowd towards the Milky Way.
      for (;;) {
        const y = -0.06 + rand() * 1.06
        const t = rand() * Math.PI * 2
        const r = Math.sqrt(1 - y * y)
        d.set(Math.cos(t) * r, y, Math.sin(t) * r)
        if (i % 3 !== 0 || Math.abs(d.dot(n)) < 0.25 * rand() + 0.05) break
      }
      pos[i * 3] = d.x * SKY_R
      pos[i * 3 + 1] = d.y * SKY_R
      pos[i * 3 + 2] = d.z * SKY_R
      mag[i] = 10.5 - 10 * Math.pow(rand(), 4.2)
      const c = palette[Math.floor(Math.pow(rand(), 0.9) * palette.length)]
      col.set(c, i * 3)
      ph[i] = rand()
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aMag', new THREE.BufferAttribute(mag, 1))
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1))
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uBoost: { value: 0 }, uPixel: { value: 1 }, uMoon: { value: MOON_DIR } },
      vertexShader: /* glsl */ `
        attribute float aMag;
        attribute vec3 aColor;
        attribute float aPhase;
        uniform float uTime;
        uniform float uBoost;
        uniform float uPixel;
        uniform vec3 uMoon;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec3 d = normalize(position);
          // Moonlight drowns the faint stars near the Moon; the telescope gathers more light.
          float moon = pow(max(dot(d, uMoon), 0.0), 12.0);
          float m = aMag - uBoost + moon * 2.5 + (1.0 - smoothstep(0.0, 0.35, d.y)) * 1.2;
          float flux = pow(10.0, -0.4 * (m - 1.0));
          float vis = smoothstep(6.9, 5.4, m);
          float twinkle = 1.0 + (0.18 + 0.45 * (1.0 - smoothstep(0.0, 0.4, d.y))) * sin(uTime * (1.5 + aPhase * 4.0) + aPhase * 60.0);
          vAlpha = clamp(0.22 + flux * 0.55, 0.0, 1.0) * vis * twinkle * smoothstep(-0.02, 0.06, d.y);
          // Low stars look redder through more air.
          vColor = mix(aColor, aColor * vec3(1.0, 0.8, 0.6), 1.0 - smoothstep(0.0, 0.25, d.y));
          gl_PointSize = (1.1 + 1.7 * clamp(log2(1.0 + flux * 1.5), 0.0, 2.2)) * uPixel;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          if (vAlpha < 0.01) gl_PointSize = 0.0;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          float a = exp(-r * r * 5.5) * vAlpha;
          gl_FragColor = vec4(vColor, a);
          ${TONE}
        }
      `,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    const pts = new THREE.Points(geo, mat)
    pts.frustumCulled = false
    pts.renderOrder = 1
    this.group.add(pts)
    return mat
  }

  private addPlanets(glowTex: THREE.Texture) {
    const jTex = jupiterTexture()
    const ringTex = saturnRingTexture()
    this.disposables.push(jTex, ringTex)

    const jDir = dirFromAzAlt(58, 44)
    const jupiter = new THREE.Group()
    const jr = SKY_R * Math.tan(0.13 * DEG)
    const body = new THREE.Mesh(new THREE.SphereGeometry(jr, 48, 24), new THREE.MeshBasicMaterial({ map: jTex, depthTest: false, depthWrite: false }))
    body.rotation.z = 0.05
    jupiter.add(body)
    // The four moons Galileo saw, in a line beside the planet.
    for (const [off, s] of [
      [-3.2, 0.1],
      [-1.9, 0.09],
      [2.4, 0.12],
      [5.1, 0.11],
    ]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(jr * s, 12, 8), new THREE.MeshBasicMaterial({ color: 0xe8e2d4, depthTest: false, depthWrite: false }))
      m.position.x = jr * off
      jupiter.add(m)
    }
    jupiter.position.copy(jDir).multiplyScalar(SKY_R * 0.96)
    jupiter.lookAt(0, 0, 0)
    this.group.add(jupiter)

    const sDir = dirFromAzAlt(-58, 38)
    const saturn = new THREE.Group()
    const sr = SKY_R * Math.tan(0.09 * DEG)
    saturn.add(new THREE.Mesh(new THREE.SphereGeometry(sr, 48, 24), new THREE.MeshBasicMaterial({ color: 0xe3cf9f, depthTest: false, depthWrite: false })))
    const ringGeo = new THREE.RingGeometry(sr * 1.25, sr * 2.3, 96, 1)
    // Map the ring texture across its width rather than around it.
    const uv = ringGeo.attributes.uv as THREE.BufferAttribute
    const p = ringGeo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < uv.count; i++) {
      const r = Math.hypot(p.getX(i), p.getY(i))
      uv.setXY(i, (r - sr * 1.25) / (sr * 1.05), 0.5)
    }
    const ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false }),
    )
    ring.rotation.x = 1.15
    ring.rotation.y = 0.35
    saturn.add(ring)
    saturn.position.copy(sDir).multiplyScalar(SKY_R * 0.96)
    saturn.lookAt(0, 0, 0)
    this.group.add(saturn)

    for (const [id, obj, dir, color] of [
      ['jupiter', jupiter, jDir, 0xfff1d6],
      ['saturn', saturn, sDir, 0xffe6b0],
    ] as const) {
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }),
      )
      glow.position.copy(dir).multiplyScalar(SKY_R * 0.955)
      this.group.add(glow)
      this.planets.push({ id, mesh: obj, glow, dir })
    }
    this.targets.push(
      {
        id: 'jupiter',
        name: 'Jüpiter',
        kind: 'planet',
        dir: jDir,
        fov: 1.6,
        info: 'Güneş Sistemi’nin en büyük gezegeni. Yanındaki dört nokta, Galileo’nun 1610’da keşfettiği uydular: Io, Europa, Ganymede ve Callisto.',
      },
      {
        id: 'saturn',
        name: 'Satürn',
        kind: 'planet',
        dir: sDir,
        fov: 1.3,
        info: 'Halkaları buzdan ve kaya parçalarından oluşur; halkalardaki koyu boşluğun adı Cassini Aralığı.',
      },
    )
  }

  private addDeepSky() {
    const galaxy = galaxyTexture()
    const orion = nebulaTexture(31, [0.95, 0.45, 0.55], [0.45, 0.75, 0.95])
    const pleiadesNeb = nebulaTexture(77, [0.45, 0.6, 1.0], [0.7, 0.8, 1.0])
    this.disposables.push(galaxy, orion, pleiadesNeb)

    const place = (id: string, tex: THREE.Texture, dir: THREE.Vector3, w: number, h: number, roll: number, base: number) => {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: base, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }),
      )
      mesh.position.copy(dir).multiplyScalar(SKY_R * 0.97)
      mesh.lookAt(0, 0, 0)
      mesh.rotateZ(roll)
      this.group.add(mesh)
      this.deep.push({ id, mesh, dir, base })
    }

    const andromeda = dirFromAzAlt(-8, 68)
    place('andromeda', galaxy, andromeda, SKY_R * Math.tan(1.6 * DEG) * 2, SKY_R * Math.tan(0.55 * DEG) * 2, 0.6, 0.22)
    const nebula = constellationDir('orion', 47, 68)
    this.nebulaDir = nebula
    place('orion-nebula', orion, nebula, SKY_R * Math.tan(0.7 * DEG) * 2, SKY_R * Math.tan(0.7 * DEG) * 2, 0.3, 0.3)

    // The Pleiades: a tight knot of blue stars in a faint blue haze.
    const pleiades = dirFromAzAlt(62, 30)
    place('pleiades', pleiadesNeb, pleiades, SKY_R * Math.tan(1.1 * DEG) * 2, SKY_R * Math.tan(1.1 * DEG) * 2, 0, 0.12)
    const rand = seeded(8)
    const right = new THREE.Vector3().crossVectors(pleiades, UP).normalize()
    const up = new THREE.Vector3().crossVectors(right, pleiades).normalize()
    const offsets = [
      [0, 0, 2.9],
      [0.35, 0.12, 3.6],
      [-0.3, 0.2, 3.7],
      [0.15, -0.35, 3.9],
      [-0.42, -0.1, 4.2],
      [0.55, -0.25, 4.3],
      [-0.1, 0.45, 5.1],
      [0.62, 0.3, 5.4],
      [-0.6, 0.38, 5.6],
    ]
    const pos = new Float32Array(offsets.length * 3)
    const mag = new Float32Array(offsets.length)
    const state = new Float32Array(offsets.length)
    offsets.forEach(([x, y, m], i) => {
      const s = Math.tan(0.9 * DEG)
      const v = pleiades
        .clone()
        .addScaledVector(right, x * s + (rand() - 0.5) * 0.002)
        .addScaledVector(up, y * s)
        .normalize()
        .multiplyScalar(SKY_R * 0.99)
      pos.set([v.x, v.y, v.z], i * 3)
      mag[i] = m
      state[i] = 1
    })
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aMag', new THREE.BufferAttribute(mag, 1))
    geo.setAttribute('aState', new THREE.BufferAttribute(state, 1))
    const cluster = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { uPixel: { value: 1 } },
        vertexShader: /* glsl */ `
          attribute float aMag;
          uniform float uPixel;
          varying float vA;
          void main() {
            vA = clamp(1.4 - aMag * 0.18, 0.3, 1.0);
            gl_PointSize = clamp(7.0 - aMag, 1.5, 5.0) * uPixel;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying float vA;
          void main() {
            float r = length(gl_PointCoord - 0.5) * 2.0;
            gl_FragColor = vec4(vec3(0.78, 0.86, 1.0), exp(-r * r * 6.0) * vA);
            ${TONE}
          }
        `,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    cluster.frustumCulled = false
    this.group.add(cluster)
    this.pleiadesMat = cluster.material as THREE.ShaderMaterial

    this.targets.push(
      {
        id: 'andromeda',
        name: 'Andromeda Galaksisi',
        kind: 'deep',
        dir: andromeda,
        fov: 5,
        info: 'Çıplak gözle görülebilen en uzak şey: 2,5 milyon ışık yılı ötede, Samanyolu’ndan büyük bir sarmal galaksi. Gördüğün ışık, insanlıktan önce yola çıktı.',
      },
      {
        id: 'pleiades',
        name: 'Ülker',
        kind: 'deep',
        dir: pleiades,
        fov: 3.5,
        info: 'Genç, sıcak ve mavi yıldızlardan oluşan bir küme; çevresindeki mavi pus, yıldız ışığını yansıtan toz. Yedi Kız Kardeş diye de bilinir.',
      },
      {
        id: 'orion-nebula',
        name: 'Orion Bulutsusu',
        kind: 'deep',
        dir: nebula,
        fov: 2.4,
        info: 'Avcı’nın kılıcındaki parlak bulut: içinde şu an yeni yıldızlar doğuyor. 1.300 ışık yılı uzakta.',
      },
    )
  }
  private pleiadesMat: THREE.ShaderMaterial | null = null
  private nebulaDir = new THREE.Vector3()

  private makeAurora() {
    const cols = 180
    const pos: number[] = []
    const uv: number[] = []
    const idx: number[] = []
    for (let i = 0; i <= cols; i++) {
      const t = i / cols
      const az = 36 + t * 92 + Math.sin(t * 9) * 3
      const wav = Math.sin(t * 14) * 2.2 + Math.sin(t * 31) * 0.8
      const bottom = dirFromAzAlt(az + wav, 4 + Math.sin(t * 6) * 1.5).multiplyScalar(SKY_R * 0.9)
      const top = dirFromAzAlt(az + wav * 1.4, 30 + Math.sin(t * 5 + 1) * 6).multiplyScalar(SKY_R * 0.9)
      pos.push(bottom.x, bottom.y, bottom.z, top.x, top.y, top.z)
      uv.push(t, 0, t, 1)
      if (i < cols) {
        const a = i * 2
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    geo.setIndex(idx)
    const mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uNoise: { value: this.auroraNoise } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform sampler2D uNoise;
          varying vec2 vUv;
          // Smooth 1D noise read from a small texture: the curtain's rays drift and change slowly.
          float n1(float x) { return texture2D(uNoise, vec2(x, 0.5)).r; }
          void main() {
            float x = vUv.x;
            float rays = mix(n1(x * 3.1 + uTime * 0.004), n1(x * 3.1 + 0.37 - uTime * 0.003), 0.5 + 0.5 * sin(uTime * 0.07));
            rays = pow(rays, 2.2) * 1.15;
            float body = n1(x * 0.5 - uTime * 0.0012 + 0.6);
            float edge = smoothstep(0.0, 0.12, x) * smoothstep(1.0, 0.85, x);
            float h = vUv.y;
            float lower = smoothstep(0.0, 0.08, h) * (1.0 - smoothstep(0.08, 0.9, h));
            vec3 green = vec3(0.18, 0.95, 0.55);
            vec3 violet = vec3(0.55, 0.25, 0.85);
            vec3 col = mix(green, violet, smoothstep(0.35, 1.0, h));
            float a = lower * (0.4 + 0.6 * rays) * body * edge * 0.13;
            gl_FragColor = vec4(col, a);
            ${TONE}
          }
        `,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    )
    mesh.frustumCulled = false
    mesh.renderOrder = 2
    return mesh
  }

  private addClouds() {
    const rand = seeded(61)
    for (let i = 0; i < 7; i++) {
      const tex = cloudTexture(100 + i)
      this.disposables.push(tex)
      const w = 150 + rand() * 170
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, w * 0.32),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.55, depthTest: false, depthWrite: false }),
      )
      mesh.renderOrder = 6
      const c = { sprite: mesh, az: -120 + rand() * 240, alt: 6 + rand() * 16, speed: 0.15 + rand() * 0.25, r: SKY_R * (0.75 + rand() * 0.1) }
      this.clouds.push(c)
      this.group.add(mesh)
    }
  }

  // ——— State ———

  setData(data: SkyData) {
    const changed = data.constellations.map((s) => `${s.c.id}:${s.state}:${s.lit}:${s.next}:${s.newest}`).join('|')
    const before = this.data.constellations.map((s) => `${s.c.id}:${s.state}:${s.lit}:${s.next}:${s.newest}`).join('|')
    const newestBefore = this.data.constellations.find((s) => s.newest >= 0)
    const newestNow = data.constellations.find((s) => s.newest >= 0)
    if (newestNow && (!newestBefore || newestBefore.c.id !== newestNow.c.id || newestBefore.newest !== newestNow.newest)) this.newestAt = -1
    this.data = data
    this.special.visible = !!data.special
    if (changed !== before) this.buildConstellations()
  }

  private buildConstellations() {
    for (const m of this.cons) {
      this.group.remove(m.points, m.lines, m.faint)
      m.points.geometry.dispose()
      m.lines.geometry.dispose()
      m.faint.geometry.dispose()
      ;(m.lines.material as THREE.Material).dispose()
      ;(m.faint.material as THREE.Material).dispose()
    }
    this.cons = []
    for (let i = this.targets.length - 1; i >= 0; i--) if (this.targets[i].kind === 'constellation') this.targets.splice(i, 1)
    arrange(
      this.data.constellations.map((s) => s.c.id),
      this.data.constellations.find((s) => s.state === 'current')?.c.id,
    )
    // The Orion Nebula hangs from Orion's sword, wherever Orion is now.
    this.nebulaDir.copy(constellationDir('orion', 47, 68))
    const neb = this.deep.find((d) => d.id === 'orion-nebula')
    if (neb) {
      neb.mesh.position.copy(this.nebulaDir).multiplyScalar(SKY_R * 0.97)
      neb.mesh.lookAt(0, 0, 0)
      neb.mesh.rotateZ(0.3)
    }

    for (const s of this.data.constellations) {
      const { c } = s
      const dirs = c.stars.map((st) => constellationDir(c.id, st.x, st.y))
      const pos = new Float32Array(dirs.length * 3)
      const mag = new Float32Array(dirs.length)
      const state = new Float32Array(dirs.length)
      dirs.forEach((d, i) => {
        pos.set([d.x * SKY_R * 0.99, d.y * SKY_R * 0.99, d.z * SKY_R * 0.99], i * 3)
        mag[i] = c.stars[i].mag
        const lit = s.state === 'done' || (s.state === 'current' && i < s.lit)
        state[i] = i === s.newest ? 3 : lit ? 1 : i === s.next ? 2 : 0
      })
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      geo.setAttribute('aMag', new THREE.BufferAttribute(mag, 1))
      geo.setAttribute('aState', new THREE.BufferAttribute(state, 1))
      const points = new THREE.Points(geo, this.conMat)
      points.frustumCulled = false

      const litPos: number[] = []
      const faintPos: number[] = []
      for (const [a, b] of c.lines) {
        const on = state[a] === 1 || state[a] === 3 ? state[b] === 1 || state[b] === 3 : false
        const arr = on ? litPos : faintPos
        arr.push(...dirs[a].clone().multiplyScalar(SKY_R * 0.99).toArray(), ...dirs[b].clone().multiplyScalar(SKY_R * 0.99).toArray())
      }
      const lg = new THREE.BufferGeometry()
      lg.setAttribute('position', new THREE.Float32BufferAttribute(litPos, 3))
      const lines = new THREE.LineSegments(
        lg,
        new THREE.LineBasicMaterial({
          color: 0xf3dfae,
          transparent: true,
          opacity: s.state === 'current' ? 0.42 : 0.26,
          depthTest: false,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      )
      const fg = new THREE.BufferGeometry()
      fg.setAttribute('position', new THREE.Float32BufferAttribute(faintPos, 3))
      const faint = new THREE.LineSegments(
        fg,
        new THREE.LineDashedMaterial({
          color: 0x8fa0c8,
          dashSize: 3,
          gapSize: 5,
          transparent: true,
          opacity: s.state === 'current' ? 0.2 : 0.08,
          depthTest: false,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      )
      faint.computeLineDistances()
      for (const o of [faint, lines, points]) {
        o.renderOrder = o === points ? 4 : 3
        o.frustumCulled = false
        this.group.add(o)
      }
      const center = constellationDir(c.id, 50, 50)
      this.cons.push({ id: c.id, points, lines, faint, center, dirs, data: s })
      const size = SIZES[c.id] ?? 24
      this.targets.push({
        id: c.id,
        name: c.name,
        kind: 'constellation',
        dir: center,
        fov: size * 1.35,
        info: c.note,
      })
    }
    // Constellations first in the telescope's list, the one being lit at the very top.
    this.targets.sort((a, b) => rank(a, this.data) - rank(b, this.data))
  }

  /** Points worth a name on screen: constellations (and their stars when zoomed in), the Moon, planets, deep sky. */
  labels(telescope: boolean, fov: number) {
    const out: { key: string; text: string; sub?: string; dir: THREE.Vector3; tone: 'strong' | 'soft' | 'gold' | 'star' }[] = []
    for (const m of this.cons) {
      const s = m.data
      const sub = s.state === 'current' ? `${s.lit} / ${s.c.stars.length}` : s.state === 'done' ? 'tamamlandı' : undefined
      const top = m.dirs.reduce((best, d) => (d.y > best.y ? d : best), m.dirs[0])
      out.push({ key: m.id, text: s.c.name, sub, dir: telescope ? m.center : top.clone().add(new THREE.Vector3(0, 0.03, 0)).normalize(), tone: s.state === 'current' ? 'strong' : 'soft' })
      if (telescope && fov < 30)
        m.dirs.forEach((d, i) => {
          const lit = s.state === 'done' || (s.state === 'current' && i < s.lit)
          out.push({ key: `${m.id}-${i}`, text: s.c.stars[i].name, sub: lit ? `${i + 1}. gün` : undefined, dir: d, tone: 'star' })
        })
    }
    if (telescope) {
      out.push({ key: 'moon', text: 'Ay', dir: MOON_DIR.clone().add(new THREE.Vector3(0, -0.03, 0)).normalize(), tone: 'soft' })
      for (const t of this.targets) if (t.kind === 'planet' || t.kind === 'deep') out.push({ key: t.id, text: t.name, dir: t.dir, tone: 'soft' })
    }
    if (this.data.special) out.push({ key: 'special', text: this.data.special, dir: this.specialDir.clone().add(new THREE.Vector3(0, -0.025, 0)).normalize(), tone: 'gold' })
    return out
  }

  /** The constellation star nearest to `dir`, within `maxAngle` degrees. */
  starNear(dir: THREE.Vector3, maxAngle: number) {
    let best: { cid: string; name: string; sub: string; dir: THREE.Vector3 } | null = null
    let bestA = maxAngle * DEG
    for (const m of this.cons)
      m.dirs.forEach((d, i) => {
        const a = d.angleTo(dir)
        if (a < bestA) {
          bestA = a
          const s = m.data
          const lit = s.state === 'done' || (s.state === 'current' && i < s.lit)
          const state = i === s.newest ? 'bugün yandı' : lit ? 'yandı' : i === s.next ? 'bugün bekliyor' : 'henüz değil'
          best = { cid: s.c.id, name: `${s.c.stars[i].name} · ${s.c.name}`, sub: `${i + 1}. gün · ${state}`, dir: d }
        }
      })
    return best as { cid: string; name: string; sub: string; dir: THREE.Vector3 } | null
  }

  /** The sky target (constellation, Moon, planet…) under `dir`; `slack` widens the reach, in degrees. */
  targetNear(dir: THREE.Vector3, slack: number) {
    let best: SkyTarget | null = null
    let bestScore = 1
    for (const t of this.targets) {
      const reach = (t.kind === 'constellation' ? t.fov / 2.6 : 2) + slack
      const score = t.dir.angleTo(dir) / (reach * DEG)
      if (score < bestScore) {
        bestScore = score
        best = t
      }
    }
    return best
  }

  // ——— Every frame ———

  update(t: number, dt: number, camera: THREE.PerspectiveCamera, pixel: number, telescope: boolean, reduced: boolean, viewHeight: number) {
    this.group.position.copy(camera.position)
    const fov = camera.fov
    const zoom = clamp(60 / fov, 1, 60)
    this.starMat.uniforms.uTime.value = reduced ? 0 : t
    this.starMat.uniforms.uPixel.value = pixel
    // The telescope gathers light: fainter stars appear the further you zoom in.
    this.starMat.uniforms.uBoost.value = telescope ? clamp(2.2 + 2.6 * Math.log10(zoom), 0, 6.5) : 0
    this.conMat.uniforms.uTime.value = reduced ? 0 : t
    this.conMat.uniforms.uPixel.value = pixel
    this.conMat.uniforms.uZoom.value = clamp(Math.log2(zoom), 1, 3)
    if (this.newestAt < 0) this.newestAt = t
    this.conMat.uniforms.uArrive.value = reduced ? 1 : clamp((t - this.newestAt) / 2, 0, 1)
    if (this.pleiadesMat) this.pleiadesMat.uniforms.uPixel.value = pixel
    const du = this.dome.material.uniforms
    du.uGain.value = telescope ? 1.25 : 1
    du.uScope.value = telescope ? 1 : 0
    du.uFov.value = fov
    du.uPixAng.value = (fov * DEG) / Math.max(1, viewHeight)
    this.aurora.material.uniforms.uTime.value = reduced ? 0 : t

    // Planets: a bright point to the eye, a disc in the telescope.
    const disc = clamp((12 - fov) / 8, 0, 1)
    for (const p of this.planets) {
      p.mesh.visible = disc > 0.02
      const s = SKY_R * Math.tan((fov / 70) * 1.1 * DEG)
      p.glow.scale.setScalar(s * (1 - disc * 0.9))
      ;(p.glow.material as THREE.SpriteMaterial).opacity = 0.9 * (1 - disc * 0.95)
    }
    // Deep-sky objects are barely smudges to the eye and come alive in the telescope.
    for (const d of this.deep) (d.mesh.material as THREE.MeshBasicMaterial).opacity = telescope ? clamp(d.base + 0.75 * clamp((30 - fov) / 25, 0, 1), 0, 1) : d.base
    this.moonGlow.scale.setScalar(SKY_R * Math.tan(clamp(fov, 4, 90) * 0.12 * DEG) * 2)
    this.moonGlow.material.opacity = telescope ? 0.08 : 0.32

    for (const c of this.clouds) {
      if (!reduced) c.az += c.speed * dt
      if (c.az > 150) c.az = -150
      const d = dirFromAzAlt(c.az, c.alt)
      c.sprite.position.copy(d).multiplyScalar(c.r)
      c.sprite.lookAt(0, 0, 0)
      ;(c.sprite.material as THREE.MeshBasicMaterial).opacity = telescope ? 0.35 : 0.5
    }

    if (this.special.visible) {
      const pulse = reduced ? 1 : 0.9 + 0.1 * Math.sin(t * 1.4)
      this.special.scale.setScalar(SKY_R * Math.tan(clamp(fov, 3, 90) * 0.045 * DEG) * 2 * pulse)
      this.special.material.rotation = reduced ? 0 : t * 0.03
    }
    if (!reduced) this.stepMeteors(t, dt)
  }

  private stepMeteors(t: number, dt: number) {
    const festive = this.data.special ? 0.45 : 1
    const spawn = (radiant?: THREE.Vector3) => {
      if (this.meteors.length >= 12) return
      const start = radiant
        ? radiant.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, (Math.random() - 0.3) * 0.3, (Math.random() - 0.5) * 0.5)).normalize()
        : dirFromAzAlt(-80 + Math.random() * 160, 20 + Math.random() * 55)
      const away = radiant ? start.clone().sub(radiant).normalize() : new THREE.Vector3(Math.random() - 0.5, -0.6 - Math.random() * 0.4, Math.random() - 0.5).normalize()
      const tangent = away.sub(start.clone().multiplyScalar(away.dot(start))).normalize()
      const len = 0.08 + Math.random() * 0.14
      const end = start.clone().addScaledVector(tangent, len).normalize()
      if (end.y < 0.03) return
      this.meteors.push({ a: start, b: end, life: 0.5 + Math.random() * 0.7, age: 0, gold: !!this.data.special && Math.random() < 0.5 })
    }
    if (t > this.nextMeteor) {
      spawn()
      this.nextMeteor = t + (2.5 + Math.random() * 5) * festive
    }
    if (t > this.nextShower) {
      const radiant = dirFromAzAlt(-40 + Math.random() * 80, 45 + Math.random() * 30)
      const n = 5 + Math.floor(Math.random() * 5)
      for (let i = 0; i < n; i++) setTimeout(() => spawn(radiant), Math.random() * 2600)
      this.nextShower = t + (this.data.special ? 9 + Math.random() * 6 : 26 + Math.random() * 22)
    }
    const pos = this.meteorGeo.attributes.position as THREE.BufferAttribute
    const al = this.meteorGeo.attributes.aAlpha as THREE.BufferAttribute
    const gold = this.meteorGeo.attributes.aGold as THREE.BufferAttribute
    this.meteors = this.meteors.filter((m) => (m.age += dt) < m.life)
    // Only live meteors are drawn: an unused line left at the eye would be drawn across everything.
    const live = Math.min(12, this.meteors.length)
    this.meteorGeo.setDrawRange(0, live * 2)
    for (let i = 0; i < live; i++) {
      const m = this.meteors[i]
      const p = m.age / m.life
      const head = m.a.clone().lerp(m.b, Math.min(1, p * 1.2)).normalize().multiplyScalar(SKY_R * 0.9)
      const tail = m.a.clone().lerp(m.b, Math.max(0, p * 1.2 - 0.45)).normalize().multiplyScalar(SKY_R * 0.9)
      pos.setXYZ(i * 2, head.x, head.y, head.z)
      pos.setXYZ(i * 2 + 1, tail.x, tail.y, tail.z)
      const a = Math.sin(Math.PI * p)
      al.setX(i * 2, a)
      al.setX(i * 2 + 1, 0)
      gold.setX(i * 2, m.gold ? 1 : 0)
      gold.setX(i * 2 + 1, m.gold ? 1 : 0)
    }
    pos.needsUpdate = true
    al.needsUpdate = true
    gold.needsUpdate = true
  }

  dispose() {
    this.milky.dispose()
    this.group.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      const mat = m.material as THREE.Material | THREE.Material[] | undefined
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
      else mat?.dispose()
    })
    for (const d of this.disposables) d.dispose()
    this.auroraNoise.dispose()
  }
}

function rank(t: SkyTarget, data: SkyData) {
  if (t.kind !== 'constellation') return 10 + ['moon', 'jupiter', 'saturn', 'andromeda', 'pleiades', 'orion-nebula'].indexOf(t.id)
  const s = data.constellations.find((c) => c.c.id === t.id)
  return s?.state === 'current' ? 0 : s?.state === 'done' ? 1 : 2
}
