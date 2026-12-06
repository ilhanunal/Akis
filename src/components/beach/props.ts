// The things around you on the beach: the telescope, the blanket, a lantern and two mugs, rocks and
// driftwood, the headlands on either side with a lighthouse, and a ship's lights on the horizon.
import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { canvasTexture, glowTexture, sandHeight, seeded, SHORE_Z, valueNoise } from './util'

const std = (color: number, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })

// ——— Telescope ———

export class Telescope {
  readonly group = new THREE.Group()
  /** Rotates to point the tube; +z is towards the sky end. */
  readonly tube = new THREE.Group()
  readonly hit: THREE.Mesh
  readonly length = 0.95
  private dir = new THREE.Vector3(0, 0.6, -0.8).normalize()

  constructor(x: number, z: number, bumps: (x: number, y: number) => number) {
    const ground = sandHeight(x, z, bumps)
    this.group.position.set(x, ground, z)
    const headY = 1.12
    const metal = std(0x23262c, 0.45, 0.7)
    const wood = std(0x5b4130, 0.7)
    const brass = std(0xb08d57, 0.35, 0.9)
    const navy = std(0x18233a, 0.35, 0.55)

    // Tripod: three wooden legs from the head to the sand, with a spreader tray.
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.3
      const foot = new THREE.Vector3(Math.cos(a) * 0.48, sandHeight(x + Math.cos(a) * 0.48, z + Math.sin(a) * 0.48, bumps) - ground, Math.sin(a) * 0.48)
      const top = new THREE.Vector3(Math.cos(a) * 0.06, headY - 0.06, Math.sin(a) * 0.06)
      const len = top.distanceTo(foot)
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, len, 8), wood)
      leg.position.copy(top).add(foot).multiplyScalar(0.5)
      leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(foot).normalize())
      this.group.add(leg)
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.012, 0.06, 8), metal)
      tip.position.copy(foot).add(new THREE.Vector3(0, 0.03, 0))
      this.group.add(tip)
    }
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.015, 3), metal)
    tray.position.y = headY * 0.45
    this.group.add(tray)
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.08, 16), metal)
    head.position.y = headY
    this.group.add(head)
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.05), metal)
    fork.position.y = headY + 0.08
    this.group.add(fork)

    // The optical tube, a dew shield, brass rings, the eyepiece and a little finder scope.
    this.tube.position.y = headY + 0.15
    this.group.add(this.tube)
    const L = this.length
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, L, 32), navy)
    body.rotation.x = Math.PI / 2
    this.tube.add(body)
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.07, 0.24, 32, 1, true), navy)
    shield.material = navy.clone()
    ;(shield.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide
    shield.rotation.x = Math.PI / 2
    shield.position.z = L / 2 + 0.06
    this.tube.add(shield)
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.06, 32), new THREE.MeshStandardMaterial({ color: 0x0b1530, roughness: 0.05, metalness: 0.9 }))
    lens.position.z = L / 2 - 0.02
    this.tube.add(lens)
    for (const zr of [-L / 2 + 0.05, -0.12, 0.12, L / 2 - 0.05]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.008, 8, 32), brass)
      ring.position.z = zr
      this.tube.add(ring)
    }
    const focuser = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 20), metal)
    focuser.rotation.x = Math.PI / 2
    focuser.position.z = -L / 2 - 0.05
    this.tube.add(focuser)
    for (const s of [-1, 1]) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 12), brass)
      knob.rotation.z = Math.PI / 2
      knob.position.set(s * 0.05, -0.03, -L / 2 - 0.04)
      this.tube.add(knob)
    }
    const eyepiece = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.07, 16), std(0x111111, 0.6))
    eyepiece.rotation.x = Math.PI / 2
    eyepiece.position.z = -L / 2 - 0.14
    this.tube.add(eyepiece)
    const finder = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.25, 12), metal)
    finder.rotation.x = Math.PI / 2
    finder.position.set(0, 0.085, 0.1)
    this.tube.add(finder)
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.3), metal)
    saddle.position.set(0, -0.07, 0)
    this.tube.add(saddle)

    // A larger invisible shape, so the telescope is easy to tap.
    this.hit = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.8, 8), new THREE.MeshBasicMaterial({ visible: false }))
    this.hit.position.y = 0.9
    this.hit.userData.pick = 'telescope'
    this.group.add(this.hit)

    this.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o !== this.hit) {
        o.castShadow = true
        o.userData.pick = 'telescope'
      }
    })
    this.aim(this.dir)
  }

  aim(dir: THREE.Vector3) {
    this.dir.copy(dir).normalize()
    const p = this.tube.getWorldPosition(new THREE.Vector3())
    this.tube.lookAt(p.add(this.dir))
  }

  get direction() {
    return this.dir.clone()
  }

  /** Where your eye would be, just behind the eyepiece. */
  eyePoint(back = 0.14) {
    return this.tube.localToWorld(new THREE.Vector3(0, 0, -this.length / 2 - 0.17 - back))
  }

  center() {
    return this.tube.getWorldPosition(new THREE.Vector3())
  }
}

// ——— Blanket, lantern, mugs ———

function plaidTexture() {
  return canvasTexture(512, 512, (g, w) => {
    g.fillStyle = '#e8dcc6'
    g.fillRect(0, 0, w, w)
    const stripe = (pos: number, width: number, color: string, alpha: number) => {
      g.globalAlpha = alpha
      g.fillStyle = color
      g.fillRect(pos, 0, width, w)
      g.fillRect(0, pos, w, width)
    }
    for (let i = 0; i < 4; i++) {
      const o = i * 128
      stripe(o + 10, 34, '#7a2e3a', 0.75)
      stripe(o + 56, 8, '#1f4a46', 0.7)
      stripe(o + 70, 4, '#c9a96e', 0.8)
      stripe(o + 96, 14, '#7a2e3a', 0.35)
    }
    g.globalAlpha = 0.08
    for (let y = 0; y < w; y += 2) {
      g.fillStyle = y % 4 ? '#000' : '#fff'
      g.fillRect(0, y, w, 1)
    }
    g.globalAlpha = 1
  })
}

export function makeBlanket(cx: number, cz: number, bumps: (x: number, y: number) => number) {
  const geo = new THREE.PlaneGeometry(2.3, 1.8, 46, 36)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const wr = valueNoise(21)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + cx
    const z = pos.getZ(i) + cz
    const edge = Math.max(Math.abs(pos.getX(i)) / 1.15, Math.abs(pos.getZ(i)) / 0.9)
    // Wrinkles, and corners lifting a little off the sand.
    const wrinkle = (wr(x * 3, z * 3) - 0.5) * 0.03 + Math.max(0, edge - 0.85) * 0.06 * wr(x * 2 + 5, z)
    pos.setY(i, sandHeight(x, z, bumps) + 0.025 + wrinkle)
    pos.setX(i, x)
    pos.setZ(i, z)
  }
  geo.computeVertexNormals()
  const tex = plaidTexture()
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(2, 1.6)
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }))
  mesh.receiveShadow = true
  return mesh
}

export class Lantern {
  readonly group = new THREE.Group()
  readonly light: THREE.PointLight
  private flame: THREE.Mesh
  private glow: THREE.Sprite
  private glass: THREE.MeshStandardMaterial

  constructor(x: number, z: number, bumps: (x: number, y: number) => number) {
    this.group.position.set(x, sandHeight(x, z, bumps) + 0.02, z)
    const metal = std(0x1c1b1a, 0.5, 0.8)
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.05, 20), metal)
    base.position.y = 0.025
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.07, 20), metal)
    cap.position.y = 0.27
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.006, 6, 20, Math.PI), metal)
    handle.position.y = 0.3
    this.glass = new THREE.MeshStandardMaterial({ color: 0xfff1d8, emissive: 0xffa040, emissiveIntensity: 0.7, roughness: 0.1, transparent: true, opacity: 0.45 })
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.19, 20, 1, true), this.glass)
    glass.position.y = 0.145
    for (let i = 0; i < 4; i++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.2, 6), metal)
      const a = (i / 4) * Math.PI * 2
      bar.position.set(Math.cos(a) * 0.062, 0.145, Math.sin(a) * 0.062)
      this.group.add(bar)
    }
    this.flame = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffd28a }))
    this.flame.scale.set(1, 1.8, 1)
    this.flame.position.y = 0.13
    this.glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffa860, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }),
    )
    this.glow.scale.setScalar(0.9)
    this.glow.position.y = 0.14
    this.light = new THREE.PointLight(0xff9a50, 3.2, 10, 1.6)
    this.light.position.y = 0.16
    this.group.add(base, cap, handle, glass, this.flame, this.glow, this.light)
    for (const o of [base, cap, handle]) o.castShadow = true
  }

  update(t: number, reduced: boolean) {
    const f = reduced ? 1 : 0.9 + Math.sin(t * 11) * 0.04 + Math.sin(t * 17.3) * 0.03 + Math.sin(t * 5.1) * 0.03
    this.light.intensity = 3.2 * f
    this.flame.scale.y = 1.8 * f
    this.glow.material.opacity = 0.5 * f
    this.glass.emissiveIntensity = 0.7 * f
  }

  get worldLight() {
    return this.light.getWorldPosition(new THREE.Vector3())
  }
}

export function makeMugs(x: number, z: number, bumps: (x: number, y: number) => number) {
  const g = new THREE.Group()
  const ceramic = [std(0xe9e1d3, 0.5), std(0x7a2e3a, 0.5)]
  ;[
    [0, 0],
    [0.16, 0.05],
  ].forEach(([dx, dz], i) => {
    const y = sandHeight(x + dx, z + dz, bumps) + 0.03
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.1, 18), ceramic[i])
    mug.position.set(x + dx, y + 0.05, z + dz)
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.007, 6, 14), ceramic[i])
    handle.position.set(x + dx + 0.045, y + 0.05, z + dz)
    handle.rotation.y = Math.PI / 2
    const tea = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), std(0x3a1f12, 0.2))
    tea.rotation.x = -Math.PI / 2
    tea.position.set(x + dx, y + 0.092, z + dz)
    for (const o of [mug, handle]) o.castShadow = true
    g.add(mug, handle, tea)
  })
  // A thermos lying beside them.
  const y = sandHeight(x - 0.25, z + 0.1, bumps) + 0.06
  const thermos = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.22, 6, 16), std(0x1f4a46, 0.4, 0.3))
  thermos.rotation.z = Math.PI / 2
  thermos.rotation.y = 0.5
  thermos.position.set(x - 0.25, y, z + 0.1)
  thermos.castShadow = true
  g.add(thermos)
  return g
}

// ——— Rocks and driftwood ———

function rockGeometry(seed: number) {
  const g = new THREE.IcosahedronGeometry(1, 3)
  const n = valueNoise(seed)
  const p = g.attributes.position as THREE.BufferAttribute
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const k = 0.72 + n(v.x * 1.6 + 3, v.y * 1.6 + v.z) * 0.45 + n(v.x * 5 + 1, v.z * 5) * 0.1
    v.multiplyScalar(k)
    if (v.y < -0.2) v.y = -0.2 + (v.y + 0.2) * 0.3
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.deleteAttribute('uv')
  g.deleteAttribute('normal')
  const merged = mergeVertices(g)
  merged.computeVertexNormals()
  return merged
}

export function makeRocks(bumps: (x: number, y: number) => number) {
  const g = new THREE.Group()
  const rand = seeded(12)
  const wet = std(0x24252a, 0.55)
  const dry = std(0x3c3a37, 0.9)
  const spots: [number, number, number][] = [
    [-15, SHORE_Z - 1.5, 1.4],
    [-17.5, SHORE_Z - 0.2, 0.9],
    [-13, SHORE_Z + 0.6, 0.6],
    [-19.5, SHORE_Z - 3.2, 1.8],
    [-12, SHORE_Z - 4, 0.8],
    [16, SHORE_Z - 2.5, 1.1],
    [18, SHORE_Z - 0.4, 0.7],
    [9, 3.5, 0.35],
    [-7, 4.5, 0.28],
  ]
  spots.forEach(([x, z, s], i) => {
    const m = new THREE.Mesh(rockGeometry(40 + i), z < SHORE_Z + 1 ? wet : dry)
    m.scale.set(s * (1 + rand() * 0.5), s * (0.6 + rand() * 0.3), s * (1 + rand() * 0.4))
    m.rotation.y = rand() * 6
    m.position.set(x, sandHeight(x, z, bumps) + s * 0.05, z)
    m.castShadow = true
    m.receiveShadow = true
    g.add(m)
  })
  // A bleached driftwood log behind and to the left.
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 3.4, 12, 6), std(0x7d7266, 0.95))
  const lp = log.geometry.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < lp.count; i++) lp.setX(i, lp.getX(i) + Math.sin(lp.getY(i) * 1.3) * 0.06)
  log.geometry.computeVertexNormals()
  log.rotation.z = Math.PI / 2 - 0.05
  log.rotation.y = 0.4
  log.position.set(-4.2, sandHeight(-4.2, 2.2, bumps) + 0.1, 2.2)
  log.castShadow = true
  const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.8, 8), std(0x7d7266, 0.95))
  branch.position.set(-3.6, log.position.y + 0.25, 2.0)
  branch.rotation.z = -0.9
  g.add(log, branch)
  return g
}

// ——— Headlands, lighthouse, ship ———

function headland(a: THREE.Vector2, b: THREE.Vector2, width: number, height: number, seed: number) {
  const n = valueNoise(seed)
  const ab = b.clone().sub(a)
  const len2 = ab.lengthSq()
  const heightAt = (x: number, z: number) => {
    const v = new THREE.Vector2(x, z)
    const t = Math.max(0, Math.min(1, v.clone().sub(a).dot(ab) / len2))
    const d = v.distanceTo(a.clone().addScaledVector(ab, t))
    const w = width * (1 - t * 0.45) * (0.8 + n(v.x * 0.01, v.y * 0.01) * 0.5)
    const ridge = Math.exp(-Math.pow(d / w, 2))
    const rough = 0.65 + n(v.x * 0.04, v.y * 0.04) * 0.5 + n(v.x * 0.15, v.y * 0.15) * 0.12
    const cliff = Math.min(1, ridge * 1.8)
    return height * (1 - t * 0.5) * Math.pow(cliff, 1.4) * rough - 6 + ridge * 4
  }
  const minX = Math.min(a.x, b.x) - width * 2
  const maxX = Math.max(a.x, b.x) + width * 2
  const minZ = Math.min(a.y, b.y) - width * 2
  const maxZ = Math.max(a.y, b.y) + width * 2
  const geo = new THREE.PlaneGeometry(maxX - minX, maxZ - minZ, 160, 160)
  geo.rotateX(-Math.PI / 2)
  geo.translate((minX + maxX) / 2, 0, (minZ + maxZ) / 2)
  const p = geo.attributes.position as THREE.BufferAttribute
  const colors = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const h = heightAt(p.getX(i), p.getZ(i))
    p.setY(i, h)
    const g = 0.04 + Math.max(0, h) / height * 0.04
    colors.set([g * 0.95, g, g * 1.05], i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }))
  return { mesh, heightAt }
}

/** A beam of light fading away from the lamp. */
function beamTexture() {
  return canvasTexture(
    4,
    256,
    (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h)
      gr.addColorStop(0, '#fff')
      gr.addColorStop(0.2, '#777')
      gr.addColorStop(1, '#000')
      g.fillStyle = '#000'
      g.fillRect(0, 0, w, h)
      g.fillStyle = gr
      g.fillRect(0, 0, w, h)
    },
    false,
  )
}

export class Coast {
  readonly group = new THREE.Group()
  private beam = new THREE.Group()
  private flare: THREE.Sprite
  private lampPos: THREE.Vector3
  private ship = new THREE.Group()
  private shipLights: THREE.Sprite[] = []

  constructor() {
    // Two arms of land close the bay on either side; a low island lies far out.
    const left = headland(new THREE.Vector2(-70, SHORE_Z - 4), new THREE.Vector2(-260, -430), 32, 15, 4)
    const right = headland(new THREE.Vector2(80, SHORE_Z - 8), new THREE.Vector2(250, -470), 26, 11, 7)
    const isl = headland(new THREE.Vector2(-700, -1500), new THREE.Vector2(-300, -1550), 90, 40, 15)
    this.group.add(left.mesh, right.mesh, isl.mesh)

    // The lighthouse near the right headland's tip.
    const lx = 205
    const lz = -360
    const base = new THREE.Vector3(lx, right.heightAt(lx, lz) - 0.5, lz)
    const glowTex = glowTexture()
    const tower = new THREE.Group()
    tower.position.copy(base)
    const white = std(0xd8d6d0, 0.8)
    const red = std(0x7a2e3a, 0.8)
    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(2.4 - (i + 1) * 0.18, 2.4 - i * 0.18, 4, 20), i % 2 ? red : white)
      seg.position.y = 4 + i * 4
      tower.add(seg)
    }
    const room = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 2.2, 16), new THREE.MeshBasicMaterial({ color: 0xffe6b0 }))
    room.position.y = 23.1
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.8, 16), std(0x1b1b1b, 0.6))
    roof.position.y = 25.1
    tower.add(room, roof)
    this.lampPos = base.clone().add(new THREE.Vector3(0, 23.1, 0))
    // The beam: two long faint cones sweeping round.
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff0c8,
      alphaMap: beamTexture(),
      transparent: true,
      opacity: 0.045,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
    })
    for (const s of [1, -1]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(9, 260, 24, 1, true), beamMat)
      cone.rotation.z = (s * Math.PI) / 2
      cone.position.x = s * 130
      this.beam.add(cone)
    }
    this.beam.position.copy(this.lampPos)
    this.flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff1d0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
    this.flare.position.copy(this.lampPos)
    this.group.add(tower, this.beam, this.flare)

    // A ship crossing far out: a dark hull, a white masthead light, red and green running lights.
    const hull = new THREE.Mesh(new THREE.BoxGeometry(60, 6, 10), std(0x0a0c10, 1))
    hull.position.y = 2
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(12, 8, 8), std(0x0d0f14, 1))
    bridge.position.set(18, 9, 0)
    this.ship.add(hull, bridge)
    for (const [x, y, c] of [
      [18, 18, 0xffffff],
      [-20, 12, 0xffffff],
      [26, 7, 0xff4a3a],
      [10, 6, 0xfff2c0],
      [0, 6, 0xfff2c0],
      [-10, 6, 0xfff2c0],
    ] as const) {
      const l = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
      l.position.set(x, y, 5)
      l.scale.setScalar(x === 18 ? 9 : 6)
      this.shipLights.push(l)
      this.ship.add(l)
    }
    this.ship.position.set(-500, 0, -1250)
    this.group.add(this.ship)
  }

  update(t: number, camera: THREE.Camera, reduced: boolean) {
    const a = reduced ? 0.8 : t * 0.55
    this.beam.rotation.y = a
    // The flash is brightest when the beam sweeps past us.
    const toCam = camera.position.clone().sub(this.lampPos).setY(0).normalize()
    const beamDir = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a))
    const facing = Math.max(Math.abs(beamDir.dot(toCam)), 0)
    const flash = Math.pow(facing, 40)
    this.flare.scale.setScalar(6 + flash * 60)
    this.flare.material.opacity = 0.6 + flash * 0.4
    if (!reduced) this.ship.position.x = -500 + ((t * 2.2) % 900)
    this.shipLights[0].material.opacity = 0.7 + 0.3 * Math.sin(t * 2)
  }
}
