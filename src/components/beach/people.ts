// The two of you, sitting on a blanket and watching the sea, seen from behind. Only whoever has done
// their part today is on the beach. Both there: İlhan's arm round Sedef, her head on his shoulder, and
// now and then he turns to look at her. Alone: sitting upright, arms resting on the knees.
//
// İlhan wears a pale shirt with the sleeves rolled to the elbow, dark trousers and leather shoes;
// Sedef a black satin slip dress with a low V back, her hair up, barefoot, her heels set down beside her. Bodies
// are turned on lathes from smooth profiles, limbs taper, and the cloth has folds where it gathers.
import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export interface Person {
  id: string
  name: string
  group: THREE.Group
  head: THREE.Group
  torso: THREE.Object3D
  /** Arms for sitting together, and for sitting alone. */
  together: THREE.Group
  solo: THREE.Group
  /** A point just above the head, for labels. */
  top: THREE.Vector3
  mats: { skin: THREE.Material; sleeve: THREE.Material | null }
}

const ILHAN_SKIN = 0xc99a7c
const SEDEF_SKIN = 0xd8ab90

const mat = (color: number, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 })

/** Skin: a warm sheen at grazing angles stands in for light passing under the skin. */
const skinMat = (color: number) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, sheen: 0.45, sheenColor: new THREE.Color(0xff9c80), sheenRoughness: 0.55 })

/** Black satin: dark, but it catches the moon in long soft highlights. */
const satin = () =>
  new THREE.MeshPhysicalMaterial({
    color: 0x0b0b0f,
    roughness: 0.3,
    sheen: 1,
    sheenColor: new THREE.Color(0x5c5f72),
    sheenRoughness: 0.32,
    specularIntensity: 0.7,
    side: THREE.DoubleSide,
  })

/** Cotton shirting: matt, with a little fuzz at the edges of the light. */
const cotton = (color: number) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.88, sheen: 0.6, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.8 })

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** Welds a lathe's seam (so no crease shows down the back) and recomputes smooth normals. */
function smoothed(g: THREE.BufferGeometry) {
  g.deleteAttribute('normal')
  g.deleteAttribute('uv')
  const m = mergeVertices(g, 1e-4)
  m.computeVertexNormals()
  return m
}

/** A capsule that narrows from `ra` at `a` to `rb` at `b`; `open` leaves the far end open, like a hem. */
function taper(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, m: THREE.Material, sx = 1, sz = 1, open = false) {
  const len = Math.max(0.001, a.distanceTo(b))
  const pts: THREE.Vector2[] = []
  for (let k = 0; k <= 5; k++) {
    const t = -Math.PI / 2 + (k / 5) * (Math.PI / 2)
    pts.push(new THREE.Vector2(Math.max(0.0005, ra * Math.cos(t)), ra * Math.sin(t)))
  }
  if (open) pts.push(new THREE.Vector2(rb, len))
  else
    for (let k = 1; k <= 5; k++) {
      const t = (k / 5) * (Math.PI / 2)
      pts.push(new THREE.Vector2(Math.max(0.0005, rb * Math.cos(t)), len + rb * Math.sin(t)))
    }
  let g: THREE.BufferGeometry = new THREE.LatheGeometry(pts, 18)
  g.scale(sx, 1, sz)
  g = smoothed(g)
  const mesh = new THREE.Mesh(g, m)
  mesh.position.copy(a)
  mesh.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())
  return mesh
}

/** A ring of `r` round the point `at`, facing along `dir`. */
function ring(at: THREE.Vector3, dir: THREE.Vector3, r: number, tube: number, m: THREE.Material, sx = 1) {
  const g = new THREE.TorusGeometry(r, tube, 8, 24)
  g.scale(sx, 1, 1)
  const mesh = new THREE.Mesh(g, m)
  mesh.position.copy(at)
  mesh.quaternion.setFromUnitVectors(V(0, 0, 1), dir.clone().normalize())
  return mesh
}

type Profile = [number, number][]

/** Hips to the base of the neck, as (radius, height), smoothed through a spline. */
function torsoProfile(shoulder: number, waist: number, hip: number, chest: number): THREE.Vector2[] {
  const p: Profile = [
    [0.001, -0.02],
    [hip * 0.86, 0.0],
    [hip, 0.07],
    [hip * 0.94, 0.14],
    [waist, 0.21],
    [chest * 0.96, 0.3],
    [chest, 0.36],
    [shoulder * 0.95, 0.43],
    [shoulder, 0.475],
    [shoulder * 0.86, 0.525],
    [shoulder * 0.55, 0.56],
    [0.06, 0.585],
    [0.001, 0.592],
  ]
  return new THREE.SplineCurve(p.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(56)
}

/** Radius of a profile at height `y`. */
function radiusAt(p: THREE.Vector2[], y: number) {
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i]
    const b = p[i + 1]
    if ((y - a.y) * (y - b.y) <= 0 && a.y !== b.y) return a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y)
  }
  return 0
}

/** A body of the profile, flattened front to back, with `folds(θ, y)` pushing the cloth in and out. θ = 0 is the back. */
function body(p: THREE.Vector2[], m: THREE.Material, sx = 1, sz = 0.68, folds?: (th: number, y: number) => number) {
  const g = new THREE.LatheGeometry(p, 48)
  if (folds) {
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const z = pos.getZ(i)
      if (Math.hypot(x, z) < 0.01) continue
      const k = 1 + folds(Math.atan2(x, z), y)
      pos.setXYZ(i, x * k, y, z * k)
    }
  }
  g.scale(sx, 1, sz)
  return new THREE.Mesh(smoothed(g), m)
}

const bump = (v: number, w: number) => Math.exp(-(v * v) / (w * w))

/** Pushes vertices outwards from `c` by `f(position)`: tousled hair, uneven cloth. */
function roughen(g: THREE.BufferGeometry, c: THREE.Vector3, f: (p: THREE.Vector3) => number) {
  const pos = g.attributes.position
  const p = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i)
    const d = p.clone().sub(c)
    const l = d.length()
    if (l < 1e-4) continue
    p.addScaledVector(d, f(p) / l)
    pos.setXYZ(i, p.x, p.y, p.z)
  }
  g.computeVertexNormals()
  return g
}

/** Strappy black heels, one standing, one tipped over. */
function heels(m: THREE.Material) {
  const pair = new THREE.Group()
  for (const [i, s] of [-1, 1].entries()) {
    const shoe = new THREE.Group()
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.07, 4, 10), m)
    fore.rotation.x = Math.PI / 2
    fore.scale.set(1, 1, 0.3)
    fore.position.set(0, 0.008, -0.06)
    const arch = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.007, 0.1), m)
    arch.position.set(0, 0.045, 0.03)
    arch.rotation.x = -0.62
    const heel = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.004, 0.085, 8), m)
    heel.position.set(0, 0.043, 0.072)
    const counter = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 16, Math.PI), m)
    counter.position.set(0, 0.085, 0.07)
    counter.rotation.set(0, Math.PI / 2, Math.PI / 2)
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0035, 6, 20), m)
    strap.position.set(0, 0.11, 0.055)
    strap.rotation.x = Math.PI / 2 - 0.3
    const toe = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 6, 16, Math.PI), m)
    toe.position.set(0, 0.012, -0.075)
    toe.rotation.y = Math.PI / 2
    toe.rotation.z = Math.PI / 2
    shoe.add(fore, arch, heel, counter, strap, toe)
    if (i === 0) {
      shoe.position.set(0, 0, 0)
      shoe.rotation.y = 0.5
    } else {
      // Tipped onto its side.
      shoe.position.set(0.09, 0.028, 0.05)
      shoe.rotation.set(0, -0.4, Math.PI / 2 * 0.92 * s)
    }
    pair.add(shoe)
  }
  pair.traverse((o) => (o.castShadow = true))
  return pair
}

function buildPerson(id: string, name: string, female: boolean): Person {
  const group = new THREE.Group()
  const skin = skinMat(female ? SEDEF_SKIN : ILHAN_SKIN)
  const hair = new THREE.MeshPhysicalMaterial({
    color: female ? 0x3a2417 : 0x1c140f,
    roughness: 0.5,
    sheen: 0.8,
    sheenColor: new THREE.Color(female ? 0xa47a5c : 0x6e5848),
    sheenRoughness: 0.35,
    side: THREE.DoubleSide,
  })
  const dress = satin()
  const shirt = cotton(0xdfe5ec)
  const shirtShade = cotton(0xc9d0da)
  const trousers = mat(0x23262e, 0.9)
  const leather = new THREE.MeshPhysicalMaterial({ color: 0x5b3a25, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.5 })
  const legs = female ? dress : trousers

  // Seated on the ground: pelvis just above the blanket, facing the sea (-z).
  const hipY = 0.13
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(female ? 0.17 : 0.16, 24, 16), legs)
  pelvis.scale.set(female ? 1.05 : 0.95, female ? 0.62 : 0.52, 0.85)
  pelvis.position.set(0, hipY, 0.02)
  group.add(pelvis)

  const torsoPivot = new THREE.Group()
  torsoPivot.position.set(0, hipY, 0.03)
  torsoPivot.rotation.x = -0.16
  group.add(torsoPivot)

  if (female) {
    // Her back and shoulders, then the dress over them: a V cut low down the back, thin straps.
    const prof = torsoProfile(0.158, 0.106, 0.168, 0.13)
    torsoPivot.add(body(prof, skin))
    const bodiceMat = satin()
    bodiceMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vBodice;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBodice = position;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vBodice;')
        .replace(
          'void main() {',
          `void main() {
          if (vBodice.y > 0.455) discard;
          if (vBodice.z > 0.0 && vBodice.y > 0.25 + abs(vBodice.x) * 1.45) discard;`,
        )
    }
    torsoPivot.add(
      body(prof, bodiceMat, 1.03, 0.7, (th, y) => (y < 0.22 ? 0.015 * Math.sin(th * 9 + y * 30) * (0.22 - y) * 4 : 0)),
    )
    // Straps: from the front of the bodice over the shoulder to the edge of the V.
    for (const s of [-1, 1]) {
      const x = s * 0.088
      const surf = (y: number, back: number) => {
        const rx = radiusAt(prof, y) * 1.035
        const rz = radiusAt(prof, y) * 0.71
        const k = Math.max(0, 1 - (x / rx) ** 2)
        return V(x, y, back * Math.sqrt(k) * rz)
      }
      let yTop = 0.47
      while (yTop < 0.59 && radiusAt(prof, yTop) * 1.035 > Math.abs(x) + 0.004) yTop += 0.004
      const pts = [surf(0.44, -1), surf(0.48, -1), surf((0.48 + yTop) / 2, -1), V(x, yTop + 0.004, 0), surf((0.48 + yTop) / 2, 1), surf(0.46, 1), surf(0.25 + Math.abs(x) * 1.45 + 0.01, 1)]
      const strap = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0055, 6), dress)
      torsoPivot.add(strap)
    }
    // The skirt pooled on the blanket round her hips, in soft folds.
    const skirtP: Profile = [
      [0.17, 0.12],
      [0.195, 0.07],
      [0.225, 0.032],
      [0.25, 0.012],
      [0.26, 0.002],
    ]
    const sg = new THREE.LatheGeometry(new THREE.SplineCurve(skirtP.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(16), 64)
    const sp = sg.attributes.position
    for (let i = 0; i < sp.count; i++) {
      const x = sp.getX(i)
      const y = sp.getY(i)
      const z = sp.getZ(i)
      const th = Math.atan2(x, z)
      const s = Math.max(0, (0.12 - y) / 0.12)
      const k = 1 + (0.05 * Math.sin(th * 9 + 0.7) + 0.035 * Math.sin(th * 5 + 2) + 0.02 * Math.sin(th * 17)) * s
      sp.setXYZ(i, x * k, y + 0.006 * Math.sin(th * 9 + 0.7) * s, z * k)
    }
    sg.scale(1, 1, 0.88)
    const skirt = new THREE.Mesh(smoothed(sg), dress)
    skirt.position.set(0, 0, 0.03)
    group.add(skirt)
  } else {
    // The shirt: loose at the waist where it gathers, a yoke seam across the shoulders and a box
    // pleat down the middle of the back.
    const prof = torsoProfile(0.205, 0.165, 0.178, 0.19)
    const shirtBody = body(prof, shirt, 1, 0.68, (th, y) => {
      const loose = y < 0.28 ? (0.28 - y) / 0.28 : 0
      // Gathered at the waist, soft creases running up the back from it, and the pull of the arms.
      const folds = (0.06 * Math.sin(th * 7 + y * 20) + 0.035 * Math.sin(th * 12 - y * 35 + 1.3)) * loose
      const creases = 0.018 * Math.sin(th * 9 + Math.sin(y * 7) * 1.5) * Math.max(0, 1 - Math.abs(y - 0.25) / 0.2)
      const back = Math.cos(th)
      const pleat = y < 0.44 && y > 0.03 ? 0.05 * bump(th, 0.035) - 0.02 * bump(Math.abs(th) - 0.06, 0.02) : 0
      const yoke = 0.03 * bump(y - 0.445, 0.01) * Math.max(0, back - 0.2)
      return folds + creases + pleat + yoke
    })
    torsoPivot.add(shirtBody)
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 8, 40), shirtShade)
    hem.rotation.x = Math.PI / 2
    hem.scale.set(1, 0.7, 1)
    hem.position.y = -0.045
    torsoPivot.add(hem)
    // The shirt tail, hanging loose over the trousers down to the blanket.
    const tailMat = shirt.clone()
    tailMat.side = THREE.DoubleSide
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.176, 0.18, 0.085, 48, 1, true), tailMat)
    tail.scale.set(1, 1, 0.86)
    tail.position.y = -0.003
    torsoPivot.add(tail)
    // Collar: the stand round the neck and the fall turned down over it.
    const collarMat = shirt.clone()
    collarMat.side = THREE.DoubleSide
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.05, 28, 1, true), collarMat)
    stand.position.set(0, 0.6, 0.005)
    stand.rotation.x = -0.12
    const fall = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.092, 0.036, 28, 1, true), collarMat)
    fall.position.set(0, 0.578, 0.01)
    fall.rotation.x = -0.12
    torsoPivot.add(stand, fall)
  }

  // Rounded shoulders, so the arms grow out of the body.
  for (const side of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(female ? 0.056 : 0.072, 18, 14), female ? skin : shirt)
    sh.position.set(side * (female ? 0.148 : 0.19), 0.47, 0.0)
    torsoPivot.add(sh)
  }
  torsoPivot.add(taper(V(0, 0.54, 0.005), V(0, 0.68, -0.012), female ? 0.045 : 0.054, female ? 0.04 : 0.05, skin))

  const head = new THREE.Group()
  head.position.set(0, 0.68, -0.015)
  torsoPivot.add(head)
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.103, 32, 24), skin)
  skull.scale.set(0.88, 1.08, 1.0)
  skull.position.y = 0.075
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), skin)
  jaw.scale.set(female ? 0.92 : 1.0, 0.85, 1.0)
  jaw.position.set(0, 0.02, -0.03)
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.04, 10), skin)
  nose.rotation.x = -Math.PI / 2 - 0.3
  nose.position.set(0, 0.06, -0.106)
  head.add(skull, jaw, nose)
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.023, 12, 10), skin)
    ear.scale.set(0.45, 1, 0.75)
    ear.position.set(s * 0.09, 0.065, 0.008)
    head.add(ear)
  }
  // Hair. His: short, a little textured on top, tapering into the neck. Hers: swept back from the
  // face into a low twisted chignon at the nape, which leaves the open back of the dress bare, with small
  // gold drops at the ears.
  const capG = new THREE.SphereGeometry(female ? 0.112 : 0.109, 40, 24, 0, Math.PI * 2, 0, Math.PI * (female ? 0.64 : 0.58))
  roughen(capG, V(0, 0, 0), (p) =>
    female ? 0.0025 * Math.sin(Math.atan2(p.x, p.z) * 26) : 0.0035 * (1 + Math.sin(p.x * 70) * Math.sin(p.z * 60 + p.y * 40)),
  )
  const cap = new THREE.Mesh(capG, hair)
  cap.scale.set(0.95, 1.08, 1.05)
  cap.position.set(0, 0.08, 0.01)
  cap.rotation.x = female ? 0.42 : 0.35
  head.add(cap)
  if (female) {
    const back = new THREE.Mesh(new THREE.SphereGeometry(0.1, 28, 18), hair)
    back.scale.set(0.95, 0.85, 0.72)
    back.position.set(0, 0.06, 0.04)
    head.add(back)
    const bun = new THREE.Group()
    bun.position.set(0, 0.0, 0.1)
    bun.rotation.x = 0.25
    // Twisted: ridges spiralling in towards the middle.
    const knot = new THREE.Mesh(
      roughen(new THREE.SphereGeometry(0.056, 32, 20), V(0, 0, 0), (p) => 0.0045 * Math.sin(Math.atan2(p.x, p.y) * 5 + Math.hypot(p.x, p.y) * 140)),
      hair,
    )
    knot.scale.set(1.3, 0.95, 0.8)
    bun.add(knot)
    head.add(bun)
    for (const s of [-1, 1]) {
      const gold = new THREE.MeshStandardMaterial({ color: 0xe0bb72, metalness: 1, roughness: 0.22 })
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.025, 4), gold)
      chain.position.set(s * 0.091, 0.033, 0.006)
      const drop = new THREE.Mesh(new THREE.SphereGeometry(0.007, 10, 8), gold)
      drop.scale.set(1, 1.5, 1)
      drop.position.set(s * 0.091, 0.016, 0.006)
      head.add(chain, drop)
    }
  } else {
    const back = new THREE.Mesh(new THREE.SphereGeometry(0.098, 24, 16), hair)
    back.scale.set(0.93, 0.62, 0.6)
    back.position.set(0, 0.05, 0.046)
    head.add(back)
  }

  // Legs: knees drawn up, feet on the blanket in front.
  for (const s of [-1, 1]) {
    const hipP = V(s * 0.085, hipY, -0.02)
    const knee = V(s * (female ? 0.068 : 0.12), hipY + 0.33, -0.36)
    const ankle = V(s * (female ? 0.075 : 0.13), 0.065, -0.58)
    const shinDir = ankle.clone().sub(knee).normalize()
    if (female) {
      group.add(taper(hipP, knee, 0.083, 0.062, dress))
      group.add(taper(knee, ankle, 0.05, 0.032, skin))
      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.09, 4, 10), skin)
      foot.rotation.x = Math.PI / 2 + 0.1
      foot.scale.set(1.05, 1, 0.62)
      foot.position.set(ankle.x, 0.026, ankle.z - 0.06)
      group.add(foot)
    } else {
      group.add(taper(hipP, knee, 0.086, 0.066, trousers))
      group.add(taper(knee, ankle, 0.06, 0.05, trousers))
      group.add(ring(ankle.clone().addScaledVector(shinDir, -0.01), shinDir, 0.05, 0.008, trousers))
      const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.13, 4, 12), leather)
      shoe.rotation.x = Math.PI / 2
      shoe.scale.set(1, 1, 0.62)
      shoe.position.set(ankle.x, 0.034, ankle.z - 0.065)
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.014, 0.23), mat(0x2a1d14, 0.7))
      sole.position.set(ankle.x, 0.008, ankle.z - 0.065)
      group.add(shoe, sole)
    }
  }
  if (female) {
    // The dress falls over her knees, its hem halfway down the shins.
    const kc = V(0, hipY + 0.345, -0.36)
    const hc = V(0, 0.25, -0.49)
    group.add(taper(kc, hc, 0.072, 0.1, dress, 1.85, 1, true))
    const pair = heels(new THREE.MeshPhysicalMaterial({ color: 0x0a0a0c, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }))
    pair.position.set(0.34, 0, -0.16)
    group.add(pair)
  }

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true
      o.userData.pick = id
    }
  })
  const together = new THREE.Group()
  const solo = new THREE.Group()
  group.add(together, solo)
  return {
    id,
    name,
    group,
    head,
    torso: torsoPivot,
    together,
    solo,
    top: V(0, 1.0, 0),
    mats: { skin, sleeve: female ? null : shirt },
  }
}

const LEAN = { torso: 0.12, head: 0.32, headX: -0.03, his: -0.03 }

/** She leans into him (her head on his shoulder), or sits upright on her own. */
function pose(ilhan: Person, sedef: Person, together: boolean) {
  sedef.torso.rotation.z = together ? LEAN.torso : 0
  sedef.head.rotation.z = together ? LEAN.head : 0.04
  sedef.head.position.x = together ? LEAN.headX : 0
  ilhan.torso.rotation.z = together ? LEAN.his : 0
  ilhan.group.updateMatrixWorld(true)
  sedef.group.updateMatrixWorld(true)
}

/**
 * Arms are built for both ways of sitting, because they follow the body: together his reaches
 * round her; alone each rests on the knees.
 */
function addArms(ilhan: Person, sedef: Person) {
  const gold = new THREE.MeshStandardMaterial({ color: 0xd8b26a, metalness: 1, roughness: 0.28 })
  const strapMat = mat(0x1d1712, 0.6)
  const steel = new THREE.MeshStandardMaterial({ color: 0xc9ccd2, metalness: 1, roughness: 0.25 })
  const world = (p: Person, x: number, y: number, z: number) => p.torso.localToWorld(V(x, y, z))
  const toLocal = (p: Person, v: THREE.Vector3) => p.group.worldToLocal(v.clone())
  const put = (p: Person, g: THREE.Group, o: THREE.Object3D) => {
    o.traverse((m) => {
      if ((m as THREE.Mesh).isMesh) {
        m.castShadow = true
        m.userData.pick = p.id
      }
    })
    g.add(o)
  }
  /** Shoulder → elbow → wrist in world space; his sleeves are rolled to just below the elbow. */
  const arm = (p: Person, g: THREE.Group, sh: THREE.Vector3, el: THREE.Vector3, wr: THREE.Vector3, handAt: THREE.Vector3) => {
    const [s, e, w, h] = [sh, el, wr, handAt].map((v) => toLocal(p, v))
    const fore = w.clone().sub(e).normalize()
    const female = !p.mats.sleeve
    if (p.mats.sleeve) {
      put(p, g, taper(s, e, 0.06, 0.052, p.mats.sleeve))
      const roll = e.clone().addScaledVector(fore, 0.06)
      put(p, g, taper(e, roll, 0.052, 0.05, p.mats.sleeve))
      put(p, g, ring(roll, fore, 0.047, 0.016, p.mats.sleeve))
      put(p, g, taper(e, w, 0.044, 0.032, p.mats.skin))
    } else {
      put(p, g, taper(s, e, 0.043, 0.035, p.mats.skin))
      put(p, g, taper(e, w, 0.033, 0.025, p.mats.skin))
    }
    const hand = new THREE.Mesh(new THREE.SphereGeometry(female ? 0.032 : 0.04, 14, 10), p.mats.skin)
    hand.scale.set(0.85, 0.62, 1.3)
    hand.position.copy(h)
    hand.quaternion.setFromUnitVectors(V(0, 0, 1), h.clone().sub(w).normalize())
    put(p, g, hand)
    return { w, fore }
  }
  const watch = (p: Person, g: THREE.Group, w: THREE.Vector3, fore: THREE.Vector3) => {
    const at = w.clone().addScaledVector(fore, -0.035)
    put(p, g, ring(at, fore, 0.034, 0.008, strapMat, 1.1))
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.007, 16), steel)
    face.position.copy(at).add(V(0, 0.034, 0))
    put(p, g, face)
  }
  const bracelet = (p: Person, g: THREE.Group, w: THREE.Vector3, fore: THREE.Vector3) =>
    put(p, g, ring(w.clone().addScaledVector(fore, -0.03), fore, 0.03, 0.0035, gold))

  // An arm resting on the knee on side `s` (-1 left, 1 right).
  const onKnee = (p: Person, g: THREE.Group, s: number) => {
    const sh = world(p, s * 0.2, 0.47, 0.01)
    const knee = p.group.localToWorld(V(s * 0.12, 0.46, -0.36))
    const el = sh.clone().lerp(knee, 0.5).add(V(s * 0.06, -0.08, 0.02))
    const { w, fore } = arm(p, g, sh, el, knee.clone().add(V(0, 0.05, 0)), knee.clone().add(V(0, 0.08, -0.03)))
    if (s < 0) watch(p, g, w, fore)
  }
  // Arms wrapped round the knees.
  const hugKnees = (p: Person, g: THREE.Group) => {
    for (const s of [-1, 1]) {
      const sh = world(p, s * 0.148, 0.47, 0.0)
      const kn = p.group.localToWorld(V(s * 0.08, 0.4, -0.42))
      const el = sh.clone().lerp(kn, 0.5).add(V(s * 0.07, -0.08, 0))
      const { w, fore } = arm(p, g, sh, el, kn, kn.clone().add(V(-s * 0.04, 0.0, -0.05)))
      if (s > 0) bracelet(p, g, w, fore)
    }
  }

  // Together.
  pose(ilhan, sedef, true)
  const sR = world(ilhan, 0.2, 0.47, 0.01)
  const sedefBack = world(sedef, -0.02, 0.4, 0.13)
  const sedefFar = world(sedef, 0.15, 0.5, 0.03)
  const elbow = sR.clone().lerp(sedefBack, 0.55).add(V(0, -0.03, 0.06))
  arm(ilhan, ilhan.together, sR, elbow, sedefFar, sedefFar.clone().add(V(0.01, 0.025, -0.035)))
  onKnee(ilhan, ilhan.together, -1)
  hugKnees(sedef, sedef.together)

  // Alone.
  pose(ilhan, sedef, false)
  for (const s of [-1, 1]) onKnee(ilhan, ilhan.solo, s)
  hugKnees(sedef, sedef.solo)
}

export class Couple {
  readonly group = new THREE.Group()
  readonly people: Person[]
  private lookAt = 0
  private lookTimer = 12
  private both = true

  /** `y` is the height of the blanket under them. */
  constructor(y: number) {
    const ilhan = buildPerson('ilhan', 'İlhan', false)
    const sedef = buildPerson('sedef', 'Sedef', true)
    ilhan.group.position.set(-0.3, y, 0.05)
    sedef.group.position.set(0.28, y, 0.02)
    sedef.group.rotation.y = 0.08
    sedef.group.scale.setScalar(0.94)
    this.group.add(ilhan.group, sedef.group)
    this.group.updateMatrixWorld(true)
    addArms(ilhan, sedef)
    this.people = [ilhan, sedef]
    this.setPresent({ ilhan: true, sedef: true })
  }

  /** Only whoever has done their part today sits on the blanket. */
  setPresent(done: Record<string, boolean>) {
    const [ilhan, sedef] = this.people
    for (const p of this.people) p.group.visible = !!done[p.id]
    this.both = ilhan.group.visible && sedef.group.visible
    for (const p of this.people) {
      p.together.visible = this.both
      p.solo.visible = !this.both
    }
    pose(ilhan, sedef, this.both)
    if (!this.both) {
      this.lookAt = 0
      ilhan.head.rotation.set(0, 0, 0)
    }
  }

  isPresent(id: string) {
    return !!this.people.find((p) => p.id === id)?.group.visible
  }

  update(t: number, dt: number, reduced: boolean) {
    const [ilhan, sedef] = this.people
    if (reduced) return
    // Breathing.
    ilhan.torso.scale.y = 1 + Math.sin(t * 1.45) * 0.01
    sedef.torso.scale.y = 1 + Math.sin(t * 1.6 + 1) * 0.01
    sedef.head.rotation.x = Math.sin(t * 0.4) * 0.02
    if (!this.both) return
    // Every so often he turns his head towards her, then back to the sea.
    this.lookTimer -= dt
    if (this.lookTimer < 0) {
      this.lookAt = this.lookAt ? 0 : 1
      this.lookTimer = this.lookAt ? 3.5 + Math.random() * 2 : 14 + Math.random() * 10
    }
    const target = this.lookAt * 0.55
    ilhan.head.rotation.y += (target - ilhan.head.rotation.y) * Math.min(1, dt * 1.6)
    ilhan.head.rotation.z = -0.04 + this.lookAt * 0.06 * Math.min(1, ilhan.head.rotation.y / 0.5)
  }

  /** World position above a person's head, for their name tag. */
  topOf(id: string) {
    const p = this.people.find((x) => x.id === id)!
    return p.group.localToWorld(new THREE.Vector3(0, 1.0, 0))
  }

  dispose() {}
}
