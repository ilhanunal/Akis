// Puts the beach together and runs it: renderer, lights, the camera behind the two of you, touch and
// mouse, the walk up to the telescope and the view through it, and the names floating over the sky.
import * as THREE from 'three'
import { SkyLayer, type SkyData, type SkyTarget, MOON_DIR } from './skyLayer'
import { FOG_COLOR, FOG_DENSITY, makeOcean, makeSand, SurfTimeline } from './sea'
import { Couple } from './people'
import { Coast, Lantern, makeBlanket, makeMugs, makeRocks, Telescope } from './props'
import { Surf } from './surf'
import { azAltFromDir, clamp, DEG, dirFromAzAlt, easeInOut, lerp, sandHeight } from './util'

export type BeachMode = 'beach' | 'toScope' | 'scope' | 'toBeach'

export interface Selection {
  kind: 'person' | 'star' | 'target'
  title: string
  sub?: string
  info?: string
  target?: SkyTarget
}

export interface BeachEvents {
  onMode?: (m: BeachMode) => void
  onSelect?: (s: Selection | null) => void
  /** Telescope magnification, while looking through it. */
  onZoom?: (mag: number) => void
  onTarget?: (t: SkyTarget | null) => void
  onInteract?: () => void
}

export interface BeachOptions {
  canvas: HTMLCanvasElement
  labels: HTMLElement
  fade: HTMLElement
  /** Preview: no input, a slow drift of the camera, no sound. */
  interactive: boolean
  events: BeachEvents
}

export interface CameraView {
  yaw: number
  pitch: number
  dist: number
}

export const VIEWS: Record<string, CameraView & { name: string }> = {
  arka: { name: 'Arkanızdan', yaw: 0, pitch: 9, dist: 3.4 },
  yan: { name: 'Yandan', yaw: -62, pitch: 6, dist: 3.8 },
  sema: { name: 'Gökyüzü', yaw: 8, pitch: 46, dist: 2.2 },
  uzak: { name: 'Uzaktan', yaw: 28, pitch: 4, dist: 8.5 },
}

const SCOPE_MIN = 0.6
const SCOPE_MAX = 50
const EYE_FOV = 34
const H_FOV = 120

interface Tween {
  kind: 'toScope' | 'toBeach'
  start: number
  dur: number
  fromPos: THREE.Vector3
  fromQuat: THREE.Quaternion
  fromFov: number
  toPos: THREE.Vector3
  toQuat: THREE.Quaternion
  toFov: number
  dirFrom: THREE.Vector3
  dirTo: THREE.Vector3
}

const tmp = new THREE.Vector3()

export class BeachEngine {
  private renderer: THREE.WebGLRenderer
  /** Exposed for testing in development. */
  readonly scene = new THREE.Scene()
  private skyScene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(80, 1, 0.08, 6000)
  private sky: SkyLayer
  private ocean: ReturnType<typeof makeOcean>
  private surfLine = new SurfTimeline()
  private wetLine = { value: 0.05 }
  private couple: Couple
  private telescope: Telescope
  private lantern: Lantern
  private coast: Coast
  private moonLight: THREE.DirectionalLight
  private surf: Surf | null = null

  private mode: BeachMode = 'beach'
  private view: CameraView = { ...VIEWS.arka }
  private goal: CameraView = { ...VIEWS.arka }
  private vel = { yaw: 0, pitch: 0 }
  private pivot: THREE.Vector3
  private scope = { az: 0, alt: 45, fov: 20 }
  private scopeGoal = { az: 0, alt: 45, fov: 20 }
  private scopeVel = { az: 0, alt: 0 }
  private tween: Tween | null = null
  private fadeV = 0
  private fadeGoal = 0
  private target: SkyTarget | null = null

  private raf = 0
  private clock = new THREE.Clock()
  private time = 0
  private running = false
  private visible = true
  private onScreen = true
  private width = 1
  private height = 1
  private reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  private phone = window.matchMedia('(pointer: coarse)').matches
  private ro: ResizeObserver
  private io: IntersectionObserver
  private labelEls = new Map<string, HTMLDivElement>()
  private lastZoom = 0
  private pointers = new Map<number, { x: number; y: number; sx: number; sy: number; t: number }>()
  private pinch = 0
  private moved = false
  private lastTap = 0
  private raycaster = new THREE.Raycaster()
  private disposed = false
  private frameNo = 0
  private ratio = 1
  private maxRatio = 1
  private perf = { frames: 0, time: 0, good: 0 }

  constructor(private opts: BeachOptions) {
    const { canvas } = opts
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.maxRatio = Math.min(window.devicePixelRatio, this.phone ? 1.5 : 2)
    this.ratio = this.maxRatio
    this.renderer.setPixelRatio(this.ratio)
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.15
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    // The Moon does not move and little else does: shadows are redrawn every few frames only.
    this.renderer.shadowMap.autoUpdate = false
    this.renderer.autoClear = false

    this.sky = new SkyLayer(this.renderer, !this.phone)
    this.sky.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined
      if (m && 'fog' in m) (m as THREE.MeshBasicMaterial).fog = false
    })
    this.skyScene.add(this.sky.group)

    this.scene.fog = new THREE.FogExp2(FOG_COLOR, FOG_DENSITY)

    // Light: the Moon, the faint glow of the whole sky, and the lantern.
    this.scene.add(new THREE.HemisphereLight(0x33476e, 0x1a150f, 0.55))
    this.moonLight = new THREE.DirectionalLight(0xa9bce6, 1.1)
    this.moonLight.position.copy(MOON_DIR).multiplyScalar(30)
    this.moonLight.castShadow = true
    this.moonLight.shadow.mapSize.setScalar(this.phone ? 1024 : 2048)
    const sc = this.moonLight.shadow.camera
    sc.left = -5
    sc.right = 5
    sc.top = 5
    sc.bottom = -5
    sc.near = 5
    sc.far = 60
    this.moonLight.shadow.bias = -0.0004
    this.moonLight.shadow.normalBias = 0.02
    this.moonLight.shadow.radius = 3
    this.scene.add(this.moonLight, this.moonLight.target)
    // Faint light from the sky behind you, so the two of you are more than silhouettes against the Moon.
    const fill = new THREE.DirectionalLight(0x6f84b8, 0.45)
    fill.position.set(-2, 4, 9)
    this.scene.add(fill)

    // The beach.
    const { sand, pebbles, bumps } = makeSand(this.wetLine)
    this.scene.add(sand, pebbles)
    const blanketY = sandHeight(0, 0.1, bumps) + 0.03
    this.scene.add(makeBlanket(0, 0.1, bumps))
    this.couple = new Couple(blanketY)
    this.scene.add(this.couple.group)
    this.pivot = new THREE.Vector3(0, blanketY + 0.82, 0.1)
    this.telescope = new Telescope(1.15, -1.25, bumps)
    this.scene.add(this.telescope.group)
    this.lantern = new Lantern(-1.45, -0.35, bumps)
    this.scene.add(this.lantern.group)
    this.scene.add(makeMugs(-0.85, 0.55, bumps))
    this.scene.add(makeRocks(bumps))
    this.coast = new Coast()
    this.scene.add(this.coast.group)
    this.ocean = makeOcean(MOON_DIR, this.lantern.worldLight)
    this.scene.add(this.ocean)

    this.target = this.sky.targets[0] ?? null
    if (this.target) this.aimScopeAt(this.target, true)

    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(canvas.parentElement ?? canvas)
    this.io = new IntersectionObserver(([e]) => {
      this.onScreen = e.isIntersecting
      this.wake()
    })
    this.io.observe(canvas)
    document.addEventListener('visibilitychange', this.onVisibility)
    if (opts.interactive) this.bindInput()
    this.resize()
    this.wake()
  }

  // ——— Data from the app ———

  setData(data: SkyData, done: Record<string, boolean>) {
    const first = !this.sky.targets.some((t) => t.kind === 'constellation')
    this.sky.setData(data)
    this.couple.setPresent(done)
    this.renderer.shadowMap.needsUpdate = true
    this.shadowDue = true
    if (!this.running) this.render()
    if (first || !this.target) {
      this.target = this.sky.targets[0] ?? null
      if (this.target) this.aimScopeAt(this.target, true)
      this.opts.events.onTarget?.(this.target)
    }
  }

  get targets() {
    return this.sky.targets
  }

  // ——— Sound ———

  setSound(on: boolean) {
    if (on && !this.surf) {
      try {
        this.surf = new Surf()
      } catch {
        return
      }
    }
    this.surf?.setOn(on)
    this.surf?.setLevel(this.mode === 'scope' ? 0.45 : 1)
  }

  // ——— Camera control from the UI ———

  setView(name: keyof typeof VIEWS) {
    const v = VIEWS[name]
    this.goal = { yaw: v.yaw, pitch: v.pitch, dist: v.dist }
    this.vel.yaw = this.vel.pitch = 0
    this.wake()
  }

  /** Walk up to the telescope and look through it at `t` (or what it points at now). */
  enterScope(t?: SkyTarget | null) {
    if (this.mode !== 'beach') {
      if (this.mode === 'scope' && t) this.slewTo(t)
      return
    }
    if (t) {
      this.target = t
      this.opts.events.onTarget?.(t)
    }
    const dirTo = this.target ? this.target.dir.clone() : this.telescope.direction
    const dirFrom = this.telescope.direction
    // Where the eye ends up once the tube points at the target.
    this.telescope.aim(dirTo)
    this.telescope.group.updateMatrixWorld(true)
    const toPos = this.telescope.eyePoint(0.04)
    this.telescope.aim(dirFrom)
    const toQuat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(toPos, toPos.clone().add(dirTo), new THREE.Vector3(0, 1, 0)))
    this.tween = {
      kind: 'toScope',
      start: this.time,
      dur: this.reduced ? 0.4 : 1.9,
      fromPos: this.camera.position.clone(),
      fromQuat: this.camera.quaternion.clone(),
      fromFov: this.camera.fov,
      toPos,
      toQuat,
      toFov: EYE_FOV,
      dirFrom,
      dirTo,
    }
    if (this.target) {
      const { az, alt } = azAltFromDir(this.target.dir)
      this.scope = { az, alt, fov: this.target.fov }
      this.scopeGoal = { ...this.scope }
    }
    this.setMode('toScope')
    this.opts.events.onSelect?.(null)
    this.wake()
  }

  leaveScope() {
    if (this.mode !== 'scope') return
    const dir = this.telescope.direction
    this.telescope.group.visible = true
    this.telescope.group.updateMatrixWorld(true)
    const fromPos = this.telescope.eyePoint(0.04)
    const fromQuat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(fromPos, fromPos.clone().add(dir), new THREE.Vector3(0, 1, 0)))
    const { pos, quat, fov } = this.beachPose()
    this.tween = {
      kind: 'toBeach',
      start: this.time,
      dur: this.reduced ? 0.4 : 1.6,
      fromPos,
      fromQuat,
      fromFov: EYE_FOV,
      toPos: pos,
      toQuat: quat,
      toFov: fov,
      dirFrom: dir,
      dirTo: dir,
    }
    this.fadeV = 1
    this.fadeGoal = 0
    this.setMode('toBeach')
    this.opts.events.onSelect?.(null)
    this.wake()
  }

  /** Turn to face a sky object from the beach and show what it is. */
  lookAt(t: SkyTarget) {
    const { az, alt } = azAltFromDir(t.dir)
    this.target = t
    this.goal.yaw = clamp(az, -100, 100)
    this.goal.pitch = clamp(alt, -10, 82)
    this.goal.dist = Math.min(this.goal.dist, 3)
    this.opts.events.onTarget?.(t)
    this.opts.events.onSelect?.({ kind: 'target', title: t.name, info: t.info, target: t })
    this.wake()
  }

  /** Swing the telescope to another object. */
  slewTo(t: SkyTarget) {
    this.target = t
    this.aimScopeAt(t, false)
    this.opts.events.onTarget?.(t)
    this.opts.events.onSelect?.({ kind: 'target', title: t.name, info: t.info, target: t })
    this.wake()
  }

  /** Zoom the telescope: factor > 1 magnifies. */
  zoomBy(factor: number) {
    if (this.mode === 'scope') this.scopeGoal.fov = clamp(this.scopeGoal.fov / factor, SCOPE_MIN, SCOPE_MAX)
    else this.goal.dist = clamp(this.goal.dist / factor, 1.6, 10)
    this.wake()
  }

  setMagnification(mag: number) {
    this.scopeGoal.fov = clamp(magToFov(mag), SCOPE_MIN, SCOPE_MAX)
    this.wake()
  }

  private aimScopeAt(t: SkyTarget, instant: boolean) {
    const { az, alt } = azAltFromDir(t.dir)
    // Take the short way round.
    const cur = this.scope.az
    const a = cur + ((((az - cur) % 360) + 540) % 360) - 180
    this.scopeGoal = { az: a, alt, fov: t.fov }
    if (instant) {
      this.scope = { ...this.scopeGoal }
      this.telescope.aim(t.dir)
    }
  }

  private setMode(m: BeachMode) {
    this.mode = m
    this.opts.events.onMode?.(m)
    this.surf?.setLevel(m === 'scope' ? 0.45 : 1)
  }

  // ——— Frame ———

  private onVisibility = () => {
    this.visible = document.visibilityState === 'visible'
    if (this.visible) {
      this.surf?.resume()
      this.wake()
    } else this.surf?.suspend()
  }

  private wake() {
    if (this.disposed || this.running || !this.visible || !this.onScreen) return
    this.running = true
    this.clock.getDelta()
    this.raf = requestAnimationFrame(this.frame)
  }

  private frame = () => {
    if (this.disposed) return
    if (!this.visible || !this.onScreen) {
      this.running = false
      return
    }
    const raw = this.clock.getDelta()
    const dt = Math.min(raw, 0.05)
    this.time += dt
    this.step(dt)
    this.shadowDue = this.frameNo++ % 3 === 0
    this.render()
    this.adapt(raw)
    this.raf = requestAnimationFrame(this.frame)
  }

  /**
   * Keeps it smooth on slower graphics: if frames come too slowly, draw fewer pixels; when there is
   * room again, go back up.
   */
  private adapt(raw: number) {
    const p = this.perf
    p.frames++
    p.time += raw
    if (p.time < 1.5) return
    const fps = p.frames / p.time
    p.frames = 0
    p.time = 0
    const min = Math.max(0.6, this.maxRatio * 0.5)
    let next = this.ratio
    if (fps < 46 && this.ratio > min) {
      next = Math.max(min, this.ratio * 0.85)
      p.good = 0
    } else if (fps > 57 && this.ratio < this.maxRatio) {
      if (++p.good >= 3) {
        next = Math.min(this.maxRatio, this.ratio * 1.1)
        p.good = 0
      }
    }
    if (next !== this.ratio) {
      this.ratio = next
      this.renderer.setPixelRatio(next)
      this.renderer.setSize(this.width, this.height, false)
    }
  }

  private resize() {
    const el = this.opts.canvas.parentElement ?? this.opts.canvas
    const w = Math.max(1, el.clientWidth)
    const h = Math.max(1, el.clientHeight)
    this.width = w
    this.height = h
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    if (!this.running) {
      this.shadowDue = true
      this.render()
    }
  }

  /** Vertical field of view giving about 120° across, kept within sensible bounds on tall screens. */
  private beachFov() {
    const v = (2 * Math.atan(Math.tan((H_FOV / 2) * DEG) / this.camera.aspect)) / DEG
    return clamp(v, 58, this.opts.interactive ? 92 : 84)
  }

  private beachPose(view = this.view) {
    const fwd = dirFromAzAlt(view.yaw, 0)
    const pos = this.pivot
      .clone()
      .addScaledVector(fwd, -view.dist)
      .add(new THREE.Vector3(0, 0.3 + view.dist * 0.13 - Math.max(0, view.pitch - 20) * 0.006 * view.dist, 0))
    pos.y = Math.max(pos.y, sandHeight(pos.x, pos.z) + 0.35)
    const look = dirFromAzAlt(view.yaw, view.pitch)
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, pos.clone().add(look), new THREE.Vector3(0, 1, 0)))
    return { pos, quat, fov: this.beachFov() }
  }

  private step(dt: number) {
    const t = this.time
    const k = 1 - Math.exp(-dt * 7)

    if (this.mode === 'beach') {
      if (!this.opts.interactive && !this.reduced) {
        // The preview drifts slowly from side to side.
        this.goal.yaw = Math.sin(t * 0.05) * 16
        this.goal.pitch = 7 + Math.sin(t * 0.037) * 4
      }
      if (!this.pointers.size) {
        this.goal.yaw += this.vel.yaw * dt
        this.goal.pitch += this.vel.pitch * dt
        const damp = Math.exp(-dt * 4)
        this.vel.yaw *= damp
        this.vel.pitch *= damp
      }
      this.goal.yaw = clamp(this.goal.yaw, -100, 100)
      this.goal.pitch = clamp(this.goal.pitch, -10, 82)
      this.goal.dist = clamp(this.goal.dist, 1.6, 10)
      this.view.yaw = lerp(this.view.yaw, this.goal.yaw, k)
      this.view.pitch = lerp(this.view.pitch, this.goal.pitch, k)
      this.view.dist = lerp(this.view.dist, this.goal.dist, k)
      const { pos, quat, fov } = this.beachPose()
      this.camera.position.copy(pos)
      this.camera.quaternion.copy(quat)
      this.camera.fov = fov
    } else if (this.tween) {
      const tw = this.tween
      const p = clamp((t - tw.start) / tw.dur, 0, 1)
      const e = easeInOut(p)
      this.camera.position.lerpVectors(tw.fromPos, tw.toPos, e)
      // Lift a little on the way, as if stepping round the blanket.
      this.camera.position.y += Math.sin(Math.PI * e) * (tw.kind === 'toScope' ? 0.25 : 0.2)
      this.camera.quaternion.slerpQuaternions(tw.fromQuat, tw.toQuat, e)
      this.camera.fov = lerp(tw.fromFov, tw.toFov, e)
      if (tw.kind === 'toScope') {
        const s = easeInOut(clamp(p / 0.55, 0, 1))
        this.telescope.aim(tw.dirFrom.clone().lerp(tw.dirTo, s).normalize())
        this.fadeV = clamp((p - 0.72) / 0.28, 0, 1)
        if (p >= 1) {
          this.tween = null
          this.telescope.aim(tw.dirTo)
          this.telescope.group.visible = false
          this.fadeV = 1
          this.fadeGoal = 0
          this.setMode('scope')
          if (this.target) this.opts.events.onSelect?.({ kind: 'target', title: this.target.name, info: this.target.info, target: this.target })
        }
      } else {
        this.fadeV = Math.max(0, 1 - p * 3)
        if (p >= 1) {
          this.tween = null
          this.setMode('beach')
        }
      }
    }

    if (this.mode === 'scope') {
      if (!this.pointers.size) {
        this.scopeGoal.az += this.scopeVel.az * dt
        this.scopeGoal.alt += this.scopeVel.alt * dt
        const damp = Math.exp(-dt * 5)
        this.scopeVel.az *= damp
        this.scopeVel.alt *= damp
      }
      this.scopeGoal.alt = clamp(this.scopeGoal.alt, -4, 89)
      const ks = 1 - Math.exp(-dt * 4.5)
      this.scope.az = lerp(this.scope.az, this.scopeGoal.az, ks)
      this.scope.alt = lerp(this.scope.alt, this.scopeGoal.alt, ks)
      // Zoom in log space so it feels even at every magnification.
      this.scope.fov = Math.exp(lerp(Math.log(this.scope.fov), Math.log(this.scopeGoal.fov), ks))
      const dir = dirFromAzAlt(this.scope.az, this.scope.alt)
      this.telescope.aim(dir)
      this.camera.position.copy(this.telescope.eyePoint(0.04))
      this.camera.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(this.camera.position, this.camera.position.clone().add(dir), new THREE.Vector3(0, 1, 0)))
      this.camera.fov = this.scope.fov
      this.fadeV = lerp(this.fadeV, this.fadeGoal, 1 - Math.exp(-dt * 5))
      const mag = fovToMag(this.scope.fov)
      if (Math.abs(mag - this.lastZoom) > 0.05) {
        this.lastZoom = mag
        this.opts.events.onZoom?.(mag)
      }
    }
    this.opts.fade.style.opacity = this.fadeV.toFixed(3)
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()

    // The world moving.
    this.surfLine.update(t)
    const u = this.ocean.material.uniforms
    u.uTime.value = t
    u.uFront.value = this.surfLine.front
    u.uBore.value = this.surfLine.bore
    u.uBreak.value = this.surfLine.breaking
    u.uSwash.value = this.surfLine.swash
    u.uLace.value = this.surfLine.lace
    // Sand stays wet up to the last run-up, then slowly dries.
    this.wetLine.value = Math.max(this.surfLine.swash, this.wetLine.value - dt * 0.006)
    if (this.surfLine.crash) this.surf?.crash(this.surfLine.crash, (Math.random() - 0.5) * 0.8)
    this.surf?.update(t)
    this.couple.update(t, dt, this.reduced)
    this.lantern.update(t, this.reduced)
    u.uLanternGain.value = this.lantern.light.intensity / 3.2
    this.coast.update(t, this.camera, this.reduced)
    const pixel = this.renderer.getPixelRatio()
    this.sky.update(t, dt, this.camera, pixel, this.mode === 'scope', this.reduced, this.height * pixel)
    this.updateLabels()
  }

  private shadowDue = true

  private render() {
    const sm = this.renderer.shadowMap
    this.renderer.clear()
    // The sky has no shadows; keep the shadow refresh for the scene that has them.
    sm.needsUpdate = false
    this.renderer.render(this.skyScene, this.camera)
    this.renderer.clearDepth()
    sm.needsUpdate = this.shadowDue
    this.shadowDue = false
    this.renderer.render(this.scene, this.camera)
  }

  // ——— Names on screen ———

  private updateLabels() {
    const seen = new Set<string>()
    const scope = this.mode === 'scope'
    const moving = this.mode === 'toScope' || this.mode === 'toBeach'
    const fov = this.camera.fov
    const place = (key: string, world: THREE.Vector3, text: string, sub: string | undefined, tone: string) => {
      tmp.copy(world).project(this.camera)
      if (tmp.z > 1 || tmp.x < -1.1 || tmp.x > 1.1 || tmp.y < -1.1 || tmp.y > 1.1) return
      const x = (tmp.x * 0.5 + 0.5) * this.width
      const y = (-tmp.y * 0.5 + 0.5) * this.height
      // In the telescope only what lies inside the round lens shows.
      if (scope) {
        const r = Math.min(this.width, this.height) * 0.46
        if (Math.hypot(x - this.width / 2, y - this.height / 2) > r - 12) return
      }
      seen.add(key)
      let el = this.labelEls.get(key)
      if (!el) {
        el = document.createElement('div')
        el.className = 'beach-label'
        el.innerHTML = '<span></span><small></small>'
        this.opts.labels.appendChild(el)
        this.labelEls.set(key, el)
      }
      el.dataset.tone = tone
      const [a, b] = el.children as unknown as [HTMLElement, HTMLElement]
      if (a.textContent !== text) a.textContent = text
      if ((b.textContent ?? '') !== (sub ?? '')) b.textContent = sub ?? ''
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) ${tone === 'star' ? 'translate(9px, -50%)' : 'translate(-50%, -100%)'}`
      el.style.opacity = ''
    }
    if (!moving && this.fadeV < 0.5) {
      for (const l of this.sky.labels(scope, fov)) {
        if (l.dir.y < 0.015) continue
        if (!scope && l.tone === 'star') continue
        // The object being looked at is named at the top already.
        if (scope && l.key === this.target?.id) continue
        place(l.key, tmp.copy(l.dir).multiplyScalar(100).add(this.camera.position).clone(), l.text, l.sub, l.tone)
      }
      if (!scope && this.opts.interactive)
        for (const p of this.couple.people)
          if (p.group.visible) place(`p-${p.id}`, this.couple.topOf(p.id), p.name, undefined, 'person-done')
    }
    for (const [key, el] of this.labelEls)
      if (!seen.has(key)) {
        el.remove()
        this.labelEls.delete(key)
      }
  }

  // ——— Input ———

  private bindInput() {
    const c = this.opts.canvas
    c.style.touchAction = 'none'
    c.addEventListener('pointerdown', this.onDown)
    c.addEventListener('pointermove', this.onMove)
    c.addEventListener('pointerup', this.onUp)
    c.addEventListener('pointercancel', this.onUp)
    c.addEventListener('wheel', this.onWheel, { passive: false })
    c.addEventListener('contextmenu', this.prevent)
  }

  private prevent = (e: Event) => e.preventDefault()

  private onDown = (e: PointerEvent) => {
    this.opts.canvas.setPointerCapture(e.pointerId)
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() })
    if (this.pointers.size === 1) this.moved = false
    if (this.pointers.size === 2) {
      this.pinch = this.pinchDist()
      this.moved = true
    }
    this.vel.yaw = this.vel.pitch = 0
    this.scopeVel.az = this.scopeVel.alt = 0
    this.opts.events.onInteract?.()
    this.wake()
  }

  private pinchDist() {
    const [a, b] = [...this.pointers.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }

  private onMove = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId)
    if (!p) return
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    p.x = e.clientX
    p.y = e.clientY
    if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 6) this.moved = true
    if (this.pointers.size === 2) {
      const d = this.pinchDist()
      if (this.pinch > 0) this.zoomBy(d / this.pinch)
      this.pinch = d
      return
    }
    if (this.pointers.size !== 1 || !this.moved) return
    const ms = Math.max(1, e.timeStamp - p.t)
    p.t = e.timeStamp
    // Degrees per pixel follow the field of view, so the sky moves with the finger.
    const perPx = this.camera.fov / this.height
    if (this.mode === 'beach') {
      const s = perPx * 1.1
      this.goal.yaw += dx * s
      this.goal.pitch += dy * s
      this.vel.yaw = lerp(this.vel.yaw, ((dx * s) / ms) * 1000, 0.4)
      this.vel.pitch = lerp(this.vel.pitch, ((dy * s) / ms) * 1000, 0.4)
    } else if (this.mode === 'scope') {
      const s = perPx
      const az = (dx * s) / Math.max(0.25, Math.cos(this.scope.alt * DEG))
      this.scopeGoal.az -= az
      this.scopeGoal.alt += dy * s
      this.scopeVel.az = lerp(this.scopeVel.az, (-az / ms) * 1000, 0.4)
      this.scopeVel.alt = lerp(this.scopeVel.alt, ((dy * s) / ms) * 1000, 0.4)
    }
  }

  private onUp = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId)
    this.pointers.delete(e.pointerId)
    if (this.pointers.size < 2) this.pinch = 0
    if (!p || this.pointers.size || this.moved) return
    // A tap: a quick second one resets the view; one alone picks what is under the finger.
    const now = performance.now()
    if (now - this.lastTap < 300 && this.mode === 'beach') {
      this.lastTap = 0
      this.setView('arka')
      return
    }
    this.lastTap = now
    this.pick(e.clientX, e.clientY)
  }

  private onWheel = (e: WheelEvent) => {
    e.preventDefault()
    this.zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)))
    this.opts.events.onInteract?.()
  }

  private pick(cx: number, cy: number) {
    const rect = this.opts.canvas.getBoundingClientRect()
    const ndc = new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(ndc, this.camera)
    const ev = this.opts.events
    if (this.mode === 'beach') {
      const hits = this.raycaster.intersectObjects([this.telescope.group, this.couple.group], true)
      // Hidden people are still in the scene: only what is shown can be tapped.
      const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent))
      const hit = hits.find((h) => h.object.userData.pick && shown(h.object))
      if (hit?.object.userData.pick === 'telescope') {
        this.enterScope(this.target)
        return
      }
      if (hit) {
        const p = this.couple.people.find((x) => x.id === hit.object.userData.pick)
        if (p) {
          ev.onSelect?.({
            kind: 'person',
            title: p.name,
            sub: 'Bugünkü payını bitirdi, o yüzden sahilde.',
          })
          return
        }
      }
    } else if (this.mode !== 'scope') return
    const dir = this.raycaster.ray.direction.clone()
    if (dir.y < 0 && this.mode === 'beach') {
      ev.onSelect?.(null)
      return
    }
    const slack = this.camera.fov * (this.mode === 'scope' ? 0.04 : 0.025)
    const star = this.sky.starNear(dir, slack)
    if (star) {
      const target = this.sky.targets.find((x) => x.id === star.cid)
      ev.onSelect?.({ kind: 'star', title: star.name, sub: star.sub, target })
      return
    }
    const target = this.sky.targetNear(dir, this.mode === 'scope' ? this.camera.fov * 0.05 : 1.5)
    ev.onSelect?.(target ? { kind: 'target', title: target.name, info: target.info, target } : null)
  }

  /** The direction the camera faces, in sky terms; for tests and the compass. */
  heading() {
    const d = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion)
    return azAltFromDir(d)
  }

  get currentMode() {
    return this.mode
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    this.io.disconnect()
    document.removeEventListener('visibilitychange', this.onVisibility)
    const c = this.opts.canvas
    c.removeEventListener('pointerdown', this.onDown)
    c.removeEventListener('pointermove', this.onMove)
    c.removeEventListener('pointerup', this.onUp)
    c.removeEventListener('pointercancel', this.onUp)
    c.removeEventListener('wheel', this.onWheel)
    c.removeEventListener('contextmenu', this.prevent)
    for (const el of this.labelEls.values()) el.remove()
    this.labelEls.clear()
    this.surf?.dispose()
    this.sky.dispose()
    this.couple.dispose()
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      const mat = m.material as THREE.Material | THREE.Material[] | undefined
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
      else if (mat) {
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose()
        mat.dispose()
      }
    })
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}

/** Magnification as an eyepiece would give it: about 50° of sky seen through it at ×1. */
export const fovToMag = (fov: number) => 50 / fov
export const magToFov = (mag: number) => 50 / mag
