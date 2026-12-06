// The night sky drawn on a canvas, so it can move at the screen's full frame rate: layered star
// fields with depth, the Milky Way, soft northern lights, frequent meteors and the constellation in
// progress. The camera zooms and pans; far layers move less than near ones, which reads as depth,
// and faint stars appear as you zoom in.
import type { Constellation } from '../../lib/constellations'

export interface SkyScene {
  constellation: Constellation
  lit: number
  litToday: boolean
  /** Today's special day, if any: a gold star with this name rises and meteors come more often. */
  special?: string
}

export type SkyMode = 'static' | 'inline' | 'full'

interface Options {
  /** Small card: fewer stars, no names, lower frame rate, no interaction. */
  compact: boolean
  /** static: look only. inline: inside a scrolling page. full: fills the screen. */
  mode: SkyMode
  onZoomed?: (zoomed: boolean) => void
  onInteract?: () => void
}

interface BgStar {
  u: number
  v: number
  r: number
  a: number
  /** How much it twinkles, 0–1, and how fast. */
  tw: number
  sp: number
  ph: number
  tint: number
  halo: boolean
  /** Zoom at which it starts to fade in; 0 = always there. */
  reveal: number
}

interface Meteor {
  x: number
  y: number
  dx: number
  dy: number
  speed: number
  len: number
  life: number
  age: number
  width: number
  gold: boolean
}

const MIN_Z = 1
const MAX_Z = 6
const TAU = Math.PI * 2
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

function radialSprite(size: number, stops: [number, string][]) {
  const c = canvas(size, size)
  const g = c.getContext('2d')!
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  for (const [o, col] of stops) gr.addColorStop(o, col)
  g.fillStyle = gr
  g.fillRect(0, 0, size, size)
  return c
}

/** A one-pixel-wide vertical gradient: one ray of an aurora curtain, brightest at its lower edge. */
function strip(stops: [number, string][]) {
  const c = canvas(1, 96)
  const g = c.getContext('2d')!
  const gr = g.createLinearGradient(0, 0, 0, 96)
  for (const [o, col] of stops) gr.addColorStop(o, col)
  g.fillStyle = gr
  g.fillRect(0, 0, 1, 96)
  return c
}

let SPRITES: ReturnType<typeof makeSprites> | null = null
function makeSprites() {
  const dot = (rgb: string) =>
    radialSprite(32, [
      [0, `rgba(${rgb},1)`],
      [0.28, `rgba(${rgb},0.95)`],
      [0.5, `rgba(${rgb},0.28)`],
      [1, `rgba(${rgb},0)`],
    ])
  return {
    dots: [dot('236,240,255'), dot('255,236,204'), dot('196,212,255')],
    halo: radialSprite(64, [
      [0, 'rgba(215,226,255,0.55)'],
      [0.25, 'rgba(215,226,255,0.12)'],
      [1, 'rgba(215,226,255,0)'],
    ]),
    glow: radialSprite(96, [
      [0, 'rgba(255,244,214,0.95)'],
      [0.35, 'rgba(243,217,160,0.35)'],
      [1, 'rgba(243,217,160,0)'],
    ]),
    head: radialSprite(32, [
      [0, 'rgba(255,255,255,1)'],
      [0.3, 'rgba(220,235,255,0.6)'],
      [1, 'rgba(200,220,255,0)'],
    ]),
    strips: [
      strip([
        [0, 'rgba(150,90,220,0)'],
        [0.35, 'rgba(130,110,230,0.16)'],
        [0.66, 'rgba(80,230,170,0.5)'],
        [0.84, 'rgba(160,255,210,0.9)'],
        [0.93, 'rgba(140,250,200,0.4)'],
        [1, 'rgba(140,250,200,0)'],
      ]),
      strip([
        [0, 'rgba(90,120,230,0)'],
        [0.4, 'rgba(70,170,220,0.18)'],
        [0.74, 'rgba(70,225,200,0.5)'],
        [0.87, 'rgba(150,250,230,0.75)'],
        [1, 'rgba(150,250,230,0)'],
      ]),
      strip([
        [0, 'rgba(200,100,200,0)'],
        [0.45, 'rgba(200,110,210,0.3)'],
        [0.85, 'rgba(120,200,190,0.22)'],
        [1, 'rgba(120,200,190,0)'],
      ]),
    ],
  }
}

/** The Milky Way's centre line across the sky, from the lower left to the upper right. */
const band = (s: number) => ({ u: -0.15 + 1.3 * s, v: 0.98 - 1.02 * s + 0.1 * Math.sin(s * Math.PI * 1.2) })

// Aurora curtains, on a coarse grid; v is how far down the sky their lower edge hangs.
const CURTAINS = [
  { base: 0.57, amp: 0.075, f1: 5.2, s1: 0.09, f2: 11.3, s2: 0.06, h: 0.34, alpha: 0.85, rays: 38, raySp: 0.3, from: 0.0, to: 0.78, strip: 0 },
  { base: 0.49, amp: 0.065, f1: 4.1, s1: -0.07, f2: 9.7, s2: 0.05, h: 0.25, alpha: 0.5, rays: 52, raySp: -0.24, from: 0.32, to: 1.05, strip: 1 },
  { base: 0.63, amp: 0.05, f1: 3.3, s1: 0.05, f2: 7.9, s2: -0.05, h: 0.46, alpha: 0.32, rays: 24, raySp: 0.17, from: -0.05, to: 1.05, strip: 2 },
]
const AW = 256
const AH = 144

/** Radius of a constellation star from its apparent magnitude, in the constellation's own units. */
const radius = (mag: number) => Math.max(1.1, 3.2 - mag * 0.45)

export class SkyEngine {
  /** While a full-screen sky is open, the ones behind it stop drawing. */
  private static all = new Set<SkyEngine>()
  private static fullOpen = 0

  private ctx: CanvasRenderingContext2D
  private sprites = (SPRITES ??= makeSprites())
  private w = 0
  private h = 0
  private dpr = 1
  private layers: { f: number; stars: BgStar[] }[] = []
  private backdrop: HTMLCanvasElement | null = null
  private aurora = canvas(AW, AH)
  private actx = this.aurora.getContext('2d')!
  private auroraAt = -1
  private meteors: Meteor[] = []
  private nextMeteor = 2
  private nextShower = 18
  private queued: number[] = []
  private radiant = { x: 0.3, y: 0 }
  private scene: SkyScene | null = null
  private points: { u: number; v: number; r: number }[] = []
  private unit = 1
  private arriveAt = 0
  private newestKey = ''
  private selected = -1
  private font = 'sans-serif'

  /** Camera: zoom and the world point at the centre (world is 0–1 both ways). */
  private cam = { z: 1, x: 0.5, y: 0.5 }
  private target = { z: 1, x: 0.5, y: 0.5 }
  private vel = { x: 0, y: 0 }
  private zoomed = false

  private raf = 0
  private start = performance.now()
  private last = 0
  private lastDraw = 0
  private onScreen = true
  private reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  private ro: ResizeObserver
  private io: IntersectionObserver

  private pointers = new Map<number, { x: number; y: number }>()
  private drag: { x: number; y: number; t: number; moved: boolean; lastX: number; lastY: number; lastT: number } | null = null
  private pinch: { dist: number; z: number; wx: number; wy: number } | null = null
  private lastTap = { t: 0, x: 0, y: 0 }
  private cleanup: (() => void)[] = []

  constructor(
    private el: HTMLCanvasElement,
    private opts: Options,
  ) {
    this.ctx = el.getContext('2d', { alpha: false })!
    this.font = getComputedStyle(el).fontFamily || 'sans-serif'
    this.buildStars()
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(el)
    this.io = new IntersectionObserver(([e]) => {
      this.onScreen = e.isIntersecting
      this.wake()
    })
    this.io.observe(el)
    const onVis = () => this.wake()
    document.addEventListener('visibilitychange', onVis)
    this.cleanup.push(() => document.removeEventListener('visibilitychange', onVis))
    SkyEngine.all.add(this)
    if (opts.mode === 'full') SkyEngine.fullOpen++
    if (opts.mode !== 'static') this.bindInput()
    this.setTouchAction()
    this.resize()
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
    this.ro.disconnect()
    this.io.disconnect()
    for (const f of this.cleanup) f()
    SkyEngine.all.delete(this)
    if (this.opts.mode === 'full') {
      SkyEngine.fullOpen--
      for (const e of SkyEngine.all) e.wake()
    }
  }

  setScene(scene: SkyScene) {
    const newest = scene.litToday && scene.lit > 0 ? scene.lit - 1 : -1
    const key = `${scene.constellation.id}:${newest}`
    if (key !== this.newestKey) {
      this.newestKey = key
      this.arriveAt = this.time()
    }
    if (this.scene?.constellation !== scene.constellation) this.selected = -1
    this.scene = scene
    this.layout()
    this.wake()
  }

  /** Zoom around the centre of the view, smoothly. */
  zoomBy(factor: number) {
    this.zoomAt(this.w / 2, this.h / 2, factor, true)
  }

  reset() {
    this.vel.x = this.vel.y = 0
    this.target = { z: 1, x: 0.5, y: 0.5 }
    this.selected = -1
    this.wake()
  }

  // ——— Set-up ———

  private buildStars() {
    const rand = seeded(this.opts.compact ? 11 : 7)
    const n = (full: number) => Math.round(this.opts.compact ? full * 0.45 : full)
    const star = (u: number, v: number, r: number, a: number, reveal = 0): BgStar => ({
      u,
      v,
      r,
      a,
      tw: rand() < 0.55 ? 0.25 + rand() * 0.6 : rand() * 0.15,
      sp: 0.5 + rand() * 1.8,
      ph: rand() * TAU,
      tint: rand() < 0.7 ? 0 : rand() < 0.5 ? 1 : 2,
      halo: false,
      reveal,
    })
    const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5

    const far: BgStar[] = []
    for (let i = 0; i < n(320); i++) far.push(star(rand(), rand(), 0.35 + rand() * 0.4, 0.25 + rand() * 0.4))
    // Dense, faint stars along the Milky Way.
    for (let i = 0; i < n(460); i++) {
      const s = rand()
      const p = band(s)
      const o = gauss() * 0.09
      far.push(star(p.u + o * 0.6, p.v + o * 0.8, 0.3 + rand() * 0.35, 0.2 + rand() * 0.4))
    }
    const mid: BgStar[] = []
    for (let i = 0; i < n(150); i++) mid.push(star(rand(), rand(), 0.55 + rand() * 0.55, 0.4 + rand() * 0.45))
    const near: BgStar[] = []
    for (let i = 0; i < n(70); i++) {
      const s = star(rand(), rand(), 0.8 + rand() * 0.9, 0.6 + rand() * 0.4)
      s.halo = s.r > 1.4
      near.push(s)
    }
    // Faint stars that only show once you zoom in.
    if (!this.opts.compact)
      for (let i = 0; i < 520; i++) near.push(star(rand(), rand(), 0.3 + rand() * 0.45, 0.35 + rand() * 0.45, 1.25 + rand() * 3.2))
    this.layers = [
      { f: 0.25, stars: far },
      { f: 0.55, stars: mid },
      { f: 1, stars: near },
    ]
  }

  private resize() {
    const w = this.el.clientWidth
    const h = this.el.clientHeight
    if (!w || !h) return
    const dpr = Math.min(window.devicePixelRatio || 1, this.opts.compact ? 1.5 : 2)
    if (w === this.w && h === this.h && dpr === this.dpr) return
    this.w = w
    this.h = h
    this.dpr = dpr
    this.el.width = Math.round(w * dpr)
    this.el.height = Math.round(h * dpr)
    this.buildBackdrop()
    this.layout()
    this.draw(this.time())
    this.wake()
  }

  /** Sky colour, nebulae and the glow of the Milky Way, painted once per size at low resolution. */
  private buildBackdrop() {
    const bw = Math.max(160, Math.round(this.w * 0.5))
    const bh = Math.max(120, Math.round(this.h * 0.5))
    const c = canvas(bw, bh)
    const g = c.getContext('2d')!
    const sky = g.createLinearGradient(0, 0, 0, bh)
    sky.addColorStop(0, '#050916')
    sky.addColorStop(0.45, '#0d1431')
    sky.addColorStop(0.75, '#1a2046')
    sky.addColorStop(1, '#2a2550')
    g.fillStyle = sky
    g.fillRect(0, 0, bw, bh)

    const blob = (u: number, v: number, rx: number, ry: number, color: string) => {
      g.save()
      g.translate(u * bw, v * bh)
      g.scale(rx * bw, ry * bh)
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1)
      gr.addColorStop(0, color)
      gr.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = gr
      g.fillRect(-1, -1, 2, 2)
      g.restore()
    }
    blob(0.5, 1.12, 0.75, 0.42, 'rgba(70,48,100,0.75)')
    blob(0.18, 0.3, 0.42, 0.34, 'rgba(110,90,200,0.2)')
    blob(0.86, 0.5, 0.38, 0.32, 'rgba(64,140,190,0.16)')
    blob(0.62, 0.14, 0.3, 0.22, 'rgba(190,90,150,0.07)')

    g.globalCompositeOperation = 'lighter'
    const rand = seeded(3)
    for (let s = -0.05; s <= 1.05; s += 0.018) {
      const p = band(s)
      const k = 0.7 + rand() * 0.6
      blob(p.u, p.v, 0.11 * k, 0.13 * k, `rgba(185,195,245,${0.05 + rand() * 0.04})`)
      if (s > 0.3 && s < 0.7) blob(p.u, p.v, 0.06 * k, 0.07 * k, 'rgba(255,225,195,0.05)')
    }
    g.globalCompositeOperation = 'source-over'
    // A darker dust lane down the middle of the band.
    for (let s = 0.1; s <= 0.9; s += 0.008) {
      const p = band(s + rand() * 0.006)
      const k = 0.6 + rand() * 0.8
      blob(p.u + 0.012 + (rand() - 0.5) * 0.01, p.v + 0.01, 0.02 * k, 0.026 * k, 'rgba(8,10,26,0.12)')
    }
    this.backdrop = c
  }

  /** Where the constellation's stars sit in the world: the old layout, the top 81% of the sky. */
  private layout() {
    if (!this.scene || !this.w) return
    const area = this.h * 0.81
    const s = Math.min(this.w / 120, area / 112)
    const ox = (this.w - 120 * s) / 2 + 10 * s
    const oy = (area - 112 * s) / 2 + 6 * s
    this.unit = Math.min(s, 3.6)
    this.points = this.scene.constellation.stars.map((st) => ({
      u: (ox + st.x * s) / this.w,
      v: (oy + st.y * s) / this.h,
      r: radius(st.mag),
    }))
  }

  // ——— Loop ———

  private time() {
    return (performance.now() - this.start) / 1000
  }

  private get active() {
    return this.onScreen && document.visibilityState === 'visible' && (this.opts.mode === 'full' || SkyEngine.fullOpen === 0)
  }

  private get animating() {
    const c = this.cam
    const t = this.target
    return (
      Math.abs(c.z - t.z) > 0.0005 ||
      Math.abs(c.x - t.x) > 0.00005 ||
      Math.abs(c.y - t.y) > 0.00005 ||
      Math.abs(this.vel.x) + Math.abs(this.vel.y) > 1e-6
    )
  }

  private wake() {
    if (this.raf || !this.active) return
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.frame)
  }

  private frame = (now: number) => {
    this.raf = 0
    if (!this.active) return
    // A frame's timestamp can be a little older than the moment the loop was woken.
    const dt = clamp((now - this.last) / 1000, 0, 0.05)
    this.last = now
    // Small cards on the Today screen draw at most 30 times a second.
    if (this.opts.compact && now - this.lastDraw < 30) {
      this.raf = requestAnimationFrame(this.frame)
      return
    }
    this.lastDraw = now
    this.step(dt)
    this.draw(this.reduced ? 0 : this.time())
    if (!this.reduced || this.animating) this.raf = requestAnimationFrame(this.frame)
  }

  private step(dt: number) {
    // Glide after a flick, slowing down.
    if (!this.drag && !this.pinch && (this.vel.x || this.vel.y)) {
      this.target.x += this.vel.x * dt
      this.target.y += this.vel.y * dt
      const decay = Math.exp(-dt * 4.5)
      this.vel.x *= decay
      this.vel.y *= decay
      if (Math.abs(this.vel.x) + Math.abs(this.vel.y) < 1e-4) this.vel.x = this.vel.y = 0
    }
    this.clampCam(this.target)
    const k = 1 - Math.exp(-dt * 14)
    this.cam.z += (this.target.z - this.cam.z) * k
    this.cam.x += (this.target.x - this.cam.x) * k
    this.cam.y += (this.target.y - this.cam.y) * k
    this.clampCam(this.cam)

    const zoomed = this.target.z > 1.01
    if (zoomed !== this.zoomed) {
      this.zoomed = zoomed
      this.setTouchAction()
      this.opts.onZoomed?.(zoomed)
    }
    if (!this.reduced) this.stepMeteors(dt)
  }

  private clampCam(c: { z: number; x: number; y: number }) {
    c.z = clamp(c.z, MIN_Z, MAX_Z)
    const half = 0.5 / c.z
    c.x = clamp(c.x, half, 1 - half)
    c.y = clamp(c.y, half, 1 - half)
  }

  // ——— Meteors ———

  private stepMeteors(dt: number) {
    const t = this.time()
    if (t > this.nextMeteor) {
      this.spawnMeteor(false)
      const festive = this.scene?.special ? 0.5 : 1
      this.nextMeteor = t + (this.opts.compact ? 5 + Math.random() * 7 : 1.6 + Math.random() * 3.6) * festive
    }
    if (!this.opts.compact && t > this.nextShower) {
      // A short shower: several meteors from one point in the sky.
      this.radiant = { x: 0.1 + Math.random() * 0.8, y: -0.05 + Math.random() * 0.15 }
      const count = 5 + Math.floor(Math.random() * 5)
      for (let i = 0; i < count; i++) this.queued.push(t + Math.random() * 2.8)
      this.nextShower = t + (this.scene?.special ? 8 + Math.random() * 6 : 22 + Math.random() * 20)
    }
    for (let i = this.queued.length - 1; i >= 0; i--)
      if (t >= this.queued[i]) {
        this.queued.splice(i, 1)
        this.spawnMeteor(true)
      }
    for (const m of this.meteors) m.age += dt
    this.meteors = this.meteors.filter((m) => m.age < m.life)
  }

  private spawnMeteor(shower: boolean) {
    const scale = Math.min(this.w, this.h) / 400
    let x: number, y: number, angle: number
    if (shower) {
      angle = Math.PI * (0.15 + Math.random() * 0.7)
      const d = 0.05 + Math.random() * 0.25
      x = this.radiant.x + Math.cos(angle) * d
      y = this.radiant.y + Math.sin(angle) * d * 0.8
    } else {
      const left = Math.random() < 0.65
      angle = left ? Math.PI * (0.62 + Math.random() * 0.16) : Math.PI * (0.22 + Math.random() * 0.16)
      x = left ? 0.3 + Math.random() * 0.75 : -0.05 + Math.random() * 0.7
      y = -0.02 + Math.random() * 0.4
    }
    this.meteors.push({
      x: x * this.w,
      y: y * this.h,
      dx: Math.cos(angle),
      dy: Math.sin(angle),
      speed: (520 + Math.random() * 520) * Math.max(0.7, scale),
      len: (70 + Math.random() * 140) * Math.max(0.6, scale),
      life: 0.45 + Math.random() * 0.55,
      age: 0,
      width: shower ? 1 + Math.random() * 0.8 : 1.1 + Math.random() * 1,
      gold: !!this.scene?.special && Math.random() < 0.45,
    })
  }

  // ——— Drawing ———

  /** Screen transform of a layer: far layers (small f) zoom and pan less than near ones. */
  private lt(f: number) {
    const z = 1 + (this.cam.z - 1) * f
    const cx = 0.5 + (this.cam.x - 0.5) * f
    const cy = 0.5 + (this.cam.y - 0.5) * f
    return { z, sx: z * this.w, sy: z * this.h, ox: (0.5 - cx * z) * this.w, oy: (0.5 - cy * z) * this.h }
  }

  private draw(t: number) {
    const { ctx, w, h } = this
    if (!w) return
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.fillStyle = '#050916'
    ctx.fillRect(0, 0, w, h)

    if (this.backdrop) {
      const L = this.lt(0.2)
      ctx.drawImage(this.backdrop, L.ox, L.oy, L.sx, L.sy)
    }
    this.drawStars(this.layers[0], t)
    this.drawAurora(t)
    this.drawStars(this.layers[1], t)
    this.drawStars(this.layers[2], t)
    this.drawConstellation(t)
    this.drawSpecial(t)
    this.drawMeteors()
    this.drawHorizon()
    this.drawLabel()
  }

  private drawStars(layer: { f: number; stars: BgStar[] }, t: number) {
    const { ctx, w, h } = this
    const L = this.lt(layer.f)
    const grow = 1 + (L.z - 1) * 0.35
    const { dots, halo } = this.sprites
    ctx.fillStyle = '#E9EEFF'
    for (const s of layer.stars) {
      let a = s.a
      if (s.reveal) {
        const k = (this.cam.z - s.reveal) / 0.9
        if (k <= 0) continue
        if (k < 1) a *= k
      }
      const x = s.u * L.sx + L.ox
      const y = s.v * L.sy + L.oy
      if (x < -12 || y < -12 || x > w + 12 || y > h + 12) continue
      if (s.tw) a *= 1 - s.tw * 0.5 + s.tw * 0.5 * Math.sin(t * s.sp + s.ph)
      const r = s.r * grow
      ctx.globalAlpha = a
      if (r < 0.75) {
        const d = Math.max(0.9, r * 2)
        ctx.fillRect(x - d / 2, y - d / 2, d, d)
      } else {
        const d = r * 4
        ctx.drawImage(dots[s.tint], x - d / 2, y - d / 2, d, d)
        if (s.halo) {
          const hd = r * 14
          ctx.globalAlpha = a * 0.35
          ctx.drawImage(halo, x - hd / 2, y - hd / 2, hd, hd)
        }
      }
    }
    ctx.globalAlpha = 1
  }

  private drawAurora(t: number) {
    // The aurora is drawn on a coarse canvas and stretched; it is soft anyway, and that keeps it cheap.
    if (this.auroraAt < 0 || t - this.auroraAt > 1 / 30 || this.reduced) {
      this.auroraAt = t
      const g = this.actx
      g.clearRect(0, 0, AW, AH)
      CURTAINS.forEach((c, k) => {
        const img = this.sprites.strips[c.strip]
        const breathe = 0.72 + 0.28 * Math.sin(t * 0.07 + k * 1.9)
        for (let x = 0; x < AW; x++) {
          const u = x / AW
          const edge = clamp((u - c.from) / 0.14, 0, 1) * clamp((c.to - u) / 0.14, 0, 1)
          if (edge <= 0) continue
          const ray = 0.5 + 0.5 * Math.sin(u * c.rays + t * c.raySp + 1.7 * Math.sin(u * 4.3 + t * 0.13 * (k + 1)))
          const a = c.alpha * breathe * edge * edge * (0.3 + 0.7 * ray * ray)
          const yb = (c.base + c.amp * Math.sin(u * c.f1 + t * c.s1) + c.amp * 0.5 * Math.sin(u * c.f2 + t * c.s2)) * AH
          const hc = c.h * AH * (0.75 + 0.25 * Math.sin(u * 7.3 - t * 0.21 + k))
          g.globalAlpha = a
          g.drawImage(img, x, yb - hc, 1.6, hc)
        }
      })
      g.globalAlpha = 1
    }
    const { ctx } = this
    const L = this.lt(0.4)
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = this.opts.compact ? 0.4 : 0.44
    ctx.drawImage(this.aurora, L.ox, L.oy, L.sx, L.sy)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  private starState(i: number) {
    const sc = this.scene!
    const next = sc.lit < sc.constellation.stars.length && !sc.litToday ? sc.lit : -1
    const newest = sc.litToday && sc.lit > 0 ? sc.lit - 1 : -1
    return { on: i < sc.lit, next: i === next, newest: i === newest }
  }

  private drawConstellation(t: number) {
    const sc = this.scene
    if (!sc || !this.points.length) return
    const { ctx } = this
    const L = this.lt(1)
    const P = this.points.map((p) => ({ x: p.u * L.sx + L.ox, y: p.v * L.sy + L.oy }))
    const zs = Math.sqrt(this.cam.z)
    const since = this.reduced ? 99 : this.time() - this.arriveAt
    const newest = sc.litToday && sc.lit > 0 ? sc.lit - 1 : -1
    ctx.lineCap = 'round'

    // Lines: lit ones glow softly, the rest are a faint dotted guide.
    for (const [a, b] of sc.constellation.lines) {
      const on = a < sc.lit && b < sc.lit
      let x1 = P[a].x,
        y1 = P[a].y,
        x2 = P[b].x,
        y2 = P[b].y
      if (on && (a === newest || b === newest)) {
        const k = clamp(since / 1.6, 0, 1)
        const e = 1 - Math.pow(1 - k, 3)
        if (a === newest) [x1, y1, x2, y2] = [x2, y2, x1, y1]
        x2 = x1 + (x2 - x1) * e
        y2 = y1 + (y2 - y1) * e
      }
      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      if (on) {
        ctx.setLineDash([])
        ctx.strokeStyle = 'rgba(243,227,184,0.12)'
        ctx.lineWidth = 5 * zs
        ctx.stroke()
        ctx.strokeStyle = 'rgba(243,227,184,0.75)'
        ctx.lineWidth = 1.3 * zs
        ctx.stroke()
      } else {
        ctx.setLineDash([2.5 * zs, 4.5 * zs])
        ctx.strokeStyle = 'rgba(143,160,200,0.22)'
        ctx.lineWidth = 0.9 * zs
        ctx.stroke()
      }
    }
    ctx.setLineDash([])

    const { glow } = this.sprites
    const fontPx = Math.round(10.5 + Math.min(this.cam.z - 1, 2) * 1.2)
    ctx.font = `${fontPx}px ${this.font}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    sc.constellation.stars.forEach((s, i) => {
      const st = this.starState(i)
      const p = P[i]
      let r = this.points[i].r * this.unit * zs
      let alpha = 1
      if (st.newest) {
        const k = clamp(since / 1.8, 0, 1)
        const e = 1 - Math.pow(1 - k, 4)
        r *= 0.2 + 0.8 * e
        alpha = e
      }
      if (st.on) {
        const pulse = this.reduced ? 1 : 0.78 + 0.22 * Math.sin(t * 1.4 + i * 0.7)
        const gd = r * 8.4 * pulse
        ctx.globalAlpha = alpha * pulse
        ctx.drawImage(glow, p.x - gd / 2, p.y - gd / 2, gd, gd)
        ctx.globalAlpha = alpha
        ctx.fillStyle = '#FFF8E6'
        ctx.beginPath()
        ctx.arc(p.x, p.y, r, 0, TAU)
        ctx.fill()
      } else {
        ctx.globalAlpha = 1
        ctx.fillStyle = 'rgba(169,182,214,0.12)'
        ctx.strokeStyle = 'rgba(180,192,222,0.8)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(p.x, p.y, r * 0.75, 0, TAU)
        ctx.fill()
        ctx.stroke()
      }
      if (st.next) {
        const k = this.reduced ? 0.5 : (t % 2.4) / 2.4
        ctx.globalAlpha = 0.9 * (1 - k)
        ctx.strokeStyle = '#F3E3B8'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(p.x, p.y, r * 2.6 * (0.6 + 0.9 * k), 0, TAU)
        ctx.stroke()
      }
      if (i === this.selected) {
        ctx.globalAlpha = 0.9
        ctx.strokeStyle = '#E9D29C'
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.arc(p.x, p.y, r * 2.2 + 4, 0, TAU)
        ctx.stroke()
      }
      if (!this.opts.compact && st.on) {
        ctx.globalAlpha = 0.7 * alpha
        ctx.fillStyle = '#D9DEEC'
        ctx.fillText(s.name, p.x, p.y + r + 5)
      }
    })
    ctx.globalAlpha = 1
  }

  /** A gold star with four rays for a special day, high in the sky on the right. */
  private drawSpecial(t: number) {
    const name = this.scene?.special
    if (!name) return
    const { ctx } = this
    const L = this.lt(0.8)
    const x = 0.86 * L.sx + L.ox
    const y = 0.14 * L.sy + L.oy
    const zs = Math.sqrt(this.cam.z)
    const pulse = this.reduced ? 1 : 0.85 + 0.15 * Math.sin(t * 1.1)
    const r = (this.opts.compact ? 2.4 : 3.4) * zs
    const gd = r * 12 * pulse
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.9
    ctx.drawImage(this.sprites.glow, x - gd / 2, y - gd / 2, gd, gd)
    // Rays: thin lines fading out from the centre, slowly turning.
    const rot = this.reduced ? 0 : t * 0.05
    for (let i = 0; i < 4; i++) {
      const ang = rot + (i * Math.PI) / 2
      const len = r * (i % 2 ? 6 : 8.5) * pulse
      const g = ctx.createLinearGradient(x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len)
      g.addColorStop(0, 'rgba(255,236,190,0.85)')
      g.addColorStop(1, 'rgba(255,236,190,0)')
      ctx.strokeStyle = g
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len)
      ctx.stroke()
    }
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.fillStyle = '#FFF4D6'
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.fill()
    if (!this.opts.compact) {
      ctx.font = `500 ${Math.round(12 + Math.min(this.cam.z - 1, 2))}px ${this.font}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      ctx.fillStyle = 'rgba(243,227,184,0.9)'
      ctx.fillText(name, Math.min(x, this.w - ctx.measureText(name).width / 2 - 8), y + r * 3 + 6)
    }
  }

  private drawMeteors() {
    const { ctx } = this
    ctx.lineCap = 'round'
    for (const m of this.meteors) {
      const p = m.age / m.life
      const a = Math.pow(Math.max(0, Math.sin(Math.PI * p)), 0.8)
      const hx = m.x + m.dx * m.speed * m.age
      const hy = m.y + m.dy * m.speed * m.age
      const len = m.len * Math.min(1, p * 3)
      const tx = hx - m.dx * len
      const ty = hy - m.dy * len
      const g = ctx.createLinearGradient(hx, hy, tx, ty)
      const tail = m.gold ? '255,214,140' : '200,220,255'
      g.addColorStop(0, `rgba(255,${m.gold ? '244,214' : '255,255'},${0.9 * a})`)
      g.addColorStop(0.3, `rgba(${tail},${0.35 * a})`)
      g.addColorStop(1, `rgba(${tail},0)`)
      ctx.strokeStyle = g
      ctx.lineWidth = m.width
      ctx.beginPath()
      ctx.moveTo(hx, hy)
      ctx.lineTo(tx, ty)
      ctx.stroke()
      const d = 7 * m.width
      ctx.globalAlpha = a
      ctx.drawImage(this.sprites.head, hx - d / 2, hy - d / 2, d, d)
      ctx.globalAlpha = 1
    }
  }

  /** Two hill lines at the bottom, nearer than the stars, so they slide away first as you zoom in. */
  private drawHorizon() {
    const { ctx, h } = this
    const ridge = (f: number, base: number, amp: number, seed: number, color: string) => {
      const L = this.lt(f)
      if (base * L.sy + L.oy - amp * L.sy > h) return
      ctx.beginPath()
      const steps = 48
      for (let i = 0; i <= steps; i++) {
        const u = -0.6 + (2.2 * i) / steps
        const v = base - amp * (0.55 * Math.sin(u * 7.1 + seed) + 0.3 * Math.sin(u * 13.7 + seed * 2.3) + 0.15 * Math.sin(u * 29 + seed))
        const x = u * L.sx + L.ox
        const y = v * L.sy + L.oy
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.lineTo(1.6 * L.sx + L.ox, h + 10)
      ctx.lineTo(-0.6 * L.sx + L.ox, h + 10)
      ctx.closePath()
      ctx.fillStyle = color
      ctx.fill()
    }
    ridge(1.06, 0.875, 0.035, 1.3, '#141A33')
    ridge(1.14, 0.93, 0.03, 4.1, '#0B0F21')
  }

  /** The name of the star tapped, in a small tag above it. */
  private drawLabel() {
    const sc = this.scene
    if (!sc || this.selected < 0 || this.selected >= this.points.length) return
    const { ctx } = this
    const L = this.lt(1)
    const p = this.points[this.selected]
    const x = p.u * L.sx + L.ox
    const y = p.v * L.sy + L.oy
    const st = this.starState(this.selected)
    const star = sc.constellation.stars[this.selected]
    const state = st.newest ? 'bugün yandı' : st.on ? 'yandı' : st.next ? 'sıradaki' : 'bekliyor'
    const text = `${star.name} · ${this.selected + 1}. gün · ${state}`
    ctx.font = `500 12px ${this.font}`
    const tw = ctx.measureText(text).width
    const bw = tw + 18
    const bh = 24
    const r = p.r * this.unit * Math.sqrt(this.cam.z)
    const bx = clamp(x - bw / 2, 6, this.w - bw - 6)
    let by = y - r * 2.2 - 12 - bh
    if (by < 6) by = y + r * 2.2 + 12
    ctx.globalAlpha = 1
    ctx.fillStyle = 'rgba(9,13,30,0.88)'
    ctx.strokeStyle = 'rgba(233,210,156,0.35)'
    ctx.lineWidth = 1
    ctx.beginPath()
    if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 12)
    else ctx.rect(bx, by, bw, bh)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#F1ECDD'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, bx + 9, by + bh / 2 + 0.5)
  }

  // ——— Input ———

  private setTouchAction() {
    if (this.opts.mode === 'static') this.el.style.touchAction = 'auto'
    // Inside a page, one finger still scrolls the page until the sky is zoomed in.
    else if (this.opts.mode === 'inline' && !this.zoomed) this.el.style.touchAction = 'pan-y'
    else this.el.style.touchAction = 'none'
    this.el.style.cursor = this.opts.mode === 'static' ? '' : this.zoomed ? 'grab' : 'zoom-in'
  }

  /** Zoom by `factor` keeping the world point under (sx, sy) in place. */
  private zoomAt(sx: number, sy: number, factor: number, smooth: boolean) {
    const base = smooth ? this.target : this.cam
    const z = clamp(base.z * factor, MIN_Z, MAX_Z)
    const fx = sx / this.w - 0.5
    const fy = sy / this.h - 0.5
    const wx = base.x + fx / base.z
    const wy = base.y + fy / base.z
    const next = { z, x: wx - fx / z, y: wy - fy / z }
    this.clampCam(next)
    this.target = next
    if (!smooth) this.cam = { ...next }
    this.vel.x = this.vel.y = 0
    this.wake()
  }

  private local(e: PointerEvent | WheelEvent | MouseEvent) {
    const r = this.el.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  private hit(x: number, y: number) {
    const L = this.lt(1)
    let best = -1
    let bestD = Infinity
    this.points.forEach((p, i) => {
      const d = Math.hypot(p.u * L.sx + L.ox - x, p.v * L.sy + L.oy - y)
      const reach = Math.max(22, p.r * this.unit * Math.sqrt(this.cam.z) * 3)
      if (d < reach && d < bestD) {
        best = i
        bestD = d
      }
    })
    return best
  }

  private bindInput() {
    const el = this.el
    const on = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void, opts?: AddEventListenerOptions) => {
      el.addEventListener(type, fn as EventListener, opts)
      this.cleanup.push(() => el.removeEventListener(type, fn as EventListener, opts))
    }

    const startPinch = () => {
      const [a, b] = [...this.pointers.values()]
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      const fx = mid.x / this.w - 0.5
      const fy = mid.y / this.h - 0.5
      this.pinch = { dist: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), z: this.cam.z, wx: this.cam.x + fx / this.cam.z, wy: this.cam.y + fy / this.cam.z }
      this.drag = null
    }

    on('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      this.opts.onInteract?.()
      const p = this.local(e)
      this.pointers.set(e.pointerId, p)
      try {
        el.setPointerCapture(e.pointerId)
      } catch {
        // Some browsers refuse capture for synthetic events.
      }
      this.vel.x = this.vel.y = 0
      this.target = { ...this.cam }
      if (this.pointers.size === 1) {
        const now = performance.now()
        this.drag = { x: p.x, y: p.y, t: now, moved: false, lastX: p.x, lastY: p.y, lastT: now }
      } else if (this.pointers.size === 2) startPinch()
    })

    on('pointermove', (e) => {
      const prev = this.pointers.get(e.pointerId)
      if (!prev) return
      const p = this.local(e)
      this.pointers.set(e.pointerId, p)
      if (this.pinch && this.pointers.size >= 2) {
        const [a, b] = [...this.pointers.values()]
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
        const z = clamp((this.pinch.z * Math.hypot(a.x - b.x, a.y - b.y)) / this.pinch.dist, MIN_Z, MAX_Z)
        const next = { z, x: this.pinch.wx - (mid.x / this.w - 0.5) / z, y: this.pinch.wy - (mid.y / this.h - 0.5) / z }
        this.clampCam(next)
        this.cam = next
        this.target = { ...next }
        this.wake()
        return
      }
      const d = this.drag
      if (!d) return
      if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) > 6) d.moved = true
      if (!d.moved) return
      const dx = p.x - prev.x
      const dy = p.y - prev.y
      this.cam.x -= dx / (this.w * this.cam.z)
      this.cam.y -= dy / (this.h * this.cam.z)
      this.clampCam(this.cam)
      this.target = { ...this.cam }
      const now = performance.now()
      const dtm = Math.max(1, now - d.lastT)
      // Velocity in world units per second, smoothed, for the glide after letting go.
      const vx = (-(p.x - d.lastX) / (this.w * this.cam.z) / dtm) * 1000
      const vy = (-(p.y - d.lastY) / (this.h * this.cam.z) / dtm) * 1000
      this.vel.x = this.vel.x * 0.6 + vx * 0.4
      this.vel.y = this.vel.y * 0.6 + vy * 0.4
      d.lastX = p.x
      d.lastY = p.y
      d.lastT = now
      this.wake()
    })

    const end = (e: PointerEvent) => {
      if (!this.pointers.has(e.pointerId)) return
      this.pointers.delete(e.pointerId)
      if (this.pinch) {
        if (this.pointers.size < 2) {
          this.pinch = null
          this.vel.x = this.vel.y = 0
          const rest = [...this.pointers.values()][0]
          const now = performance.now()
          // The finger still down carries on as a drag, without a jump.
          if (rest) this.drag = { x: rest.x, y: rest.y, t: now, moved: true, lastX: rest.x, lastY: rest.y, lastT: now }
        }
        return
      }
      const d = this.drag
      this.drag = null
      if (!d) return
      if (e.type === 'pointercancel') {
        this.vel.x = this.vel.y = 0
        return
      }
      const p = this.local(e)
      const now = performance.now()
      if (!d.moved && now - d.t < 350) {
        this.vel.x = this.vel.y = 0
        this.tap(p.x, p.y, now)
      } else if (now - d.lastT > 80) this.vel.x = this.vel.y = 0
      this.wake()
    }
    on('pointerup', end)
    on('pointercancel', end)

    on(
      'wheel',
      (e) => {
        // Inside a page a plain wheel keeps scrolling the page; pinching a trackpad (ctrl) or a zoomed sky takes it.
        if (this.opts.mode === 'inline' && !e.ctrlKey && !this.zoomed) return
        e.preventDefault()
        const p = this.local(e)
        const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1)
        this.zoomAt(p.x, p.y, Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0022)), !e.ctrlKey)
      },
      { passive: false },
    )

    // Safari's own pinch would zoom the whole page.
    const stop = (e: Event) => e.preventDefault()
    on('gesturestart' as keyof HTMLElementEventMap, stop)
    on('gesturechange' as keyof HTMLElementEventMap, stop)

    on('keydown', (e) => {
      const step = 0.12 / this.cam.z
      const k = e.key
      if (k === '+' || k === '=') this.zoomBy(1.5)
      else if (k === '-' || k === '_') this.zoomBy(1 / 1.5)
      else if (k === '0') this.reset()
      else if (k.startsWith('Arrow')) {
        this.target.x += k === 'ArrowLeft' ? -step : k === 'ArrowRight' ? step : 0
        this.target.y += k === 'ArrowUp' ? -step : k === 'ArrowDown' ? step : 0
        this.wake()
      } else return
      e.preventDefault()
    })
  }

  private tap(x: number, y: number, now: number) {
    const double = now - this.lastTap.t < 320 && Math.hypot(x - this.lastTap.x, y - this.lastTap.y) < 30
    this.lastTap = { t: double ? 0 : now, x, y }
    if (double) {
      if (this.target.z > MAX_Z * 0.7) this.reset()
      else this.zoomAt(x, y, 2.2, true)
      return
    }
    const i = this.hit(x, y)
    this.selected = i === this.selected ? -1 : i
    this.wake()
  }
}
