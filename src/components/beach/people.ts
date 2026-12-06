// The two of you, sitting on a blanket and watching the sea, seen from behind. Only whoever has done
// their part today is on the beach. Both there: İlhan's arm round Sedef, her head on his shoulder, and
// now and then he turns to look at her. Alone: sitting upright, arms resting on the knees. Built from
// soft shapes, they breathe and her hair moves in the breeze.
import * as THREE from 'three'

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
}

interface Look {
  skin: number
  hair: number
  top: number
  topDark: number
  legs: number
  shoes: number
}

const ILHAN: Look = { skin: 0xc99a7c, hair: 0x17120f, top: 0x1d4f4a, topDark: 0x163c38, legs: 0x1b2230, shoes: 0xb9b4ab }
const SEDEF: Look = { skin: 0xd8ab90, hair: 0x2c1a12, top: 0x8c4766, topDark: 0x6f3550, legs: 0x3b4558, shoes: 0xd9d1c4 }

const mat = (color: number, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 })

/** A capsule from `a` to `b`. */
function limb(a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material) {
  const len = a.distanceTo(b)
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.001, len), 6, 14), m)
  mesh.position.copy(a).add(b).multiplyScalar(0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
  return mesh
}

/** A torso turned on a lathe: hips to shoulders, flattened front to back. */
function torsoGeometry(shoulder: number, waist: number, hip: number) {
  const pts = [
    [0.001, -0.02],
    [hip * 0.85, 0.0],
    [hip, 0.07],
    [waist, 0.2],
    [waist * 1.05, 0.3],
    [shoulder * 0.92, 0.42],
    [shoulder, 0.48],
    [shoulder * 0.82, 0.53],
    [0.07, 0.575],
    [0.001, 0.58],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  const g = new THREE.LatheGeometry(pts, 28)
  g.scale(1, 1, 0.68)
  return g
}

/** Long hair hanging down the back, swaying from the crown. */
function longHair(color: number, uniforms: { uTime: { value: number } }) {
  const pts = [
    [0.02, 0.0],
    [0.115, -0.02],
    [0.13, -0.1],
    [0.12, -0.2],
    [0.13, -0.3],
    [0.12, -0.38],
    [0.13, -0.44],
    [0.11, -0.5],
    [0.04, -0.53],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  // A shell round the back of the head (+z is behind her), open towards the face.
  const g = new THREE.LatheGeometry(pts, 24, -Math.PI * 0.42, Math.PI * 0.84)
  g.scale(1.2, 1, 0.75)
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, side: THREE.DoubleSide })
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float hang = clamp(-position.y / 0.46, 0.0, 1.0);
        transformed.x += sin(uTime * 1.1 + position.y * 7.0) * 0.012 * hang;
        transformed.z += (sin(uTime * 0.7 + position.x * 9.0) * 0.008 + 0.01) * hang * hang;`,
      )
  }
  return new THREE.Mesh(g, m)
}

function buildPerson(id: string, name: string, look: Look, female: boolean, uniforms: { uTime: { value: number } }): Person {
  const group = new THREE.Group()
  const skin = mat(look.skin, 0.7)
  const hair = mat(look.hair, 0.55)
  const top = mat(look.top, 0.92)
  const topDark = mat(look.topDark, 0.95)
  const legs = mat(look.legs, 0.9)
  const shoes = mat(look.shoes, 0.8)

  // Seated on the ground: pelvis just above the blanket, facing the sea (-z).
  const hipY = 0.13
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(female ? 0.165 : 0.16, 20, 14), legs)
  pelvis.scale.set(1.05, 0.62, 0.85)
  pelvis.position.set(0, hipY, 0.02)
  group.add(pelvis)

  const torsoPivot = new THREE.Group()
  torsoPivot.position.set(0, hipY, 0.03)
  torsoPivot.rotation.x = -0.16
  group.add(torsoPivot)
  const torso = new THREE.Mesh(torsoGeometry(female ? 0.165 : 0.2, female ? 0.12 : 0.15, female ? 0.16 : 0.15), top)
  torsoPivot.add(torso)
  // Ribbing at the hem, and a hood (his hoodie) or a soft collar (her cardigan).
  const hem = new THREE.Mesh(new THREE.TorusGeometry(female ? 0.15 : 0.15, 0.022, 8, 28), topDark)
  hem.rotation.x = Math.PI / 2
  hem.scale.set(1, 0.68, 1)
  hem.position.y = 0.035
  torsoPivot.add(hem)
  if (!female) {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), topDark)
    hood.scale.set(1.05, 0.55, 0.75)
    hood.position.set(0, 0.53, 0.075)
    hood.rotation.x = 0.5
    torsoPivot.add(hood)
  } else {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.03, 8, 24), topDark)
    collar.rotation.x = Math.PI / 2 - 0.2
    collar.position.set(0, 0.56, 0.0)
    torsoPivot.add(collar)
  }

  // Rounded shoulders, so the arms grow out of the body.
  for (const side of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(female ? 0.06 : 0.07, 16, 12), top)
    sh.position.set(side * (female ? 0.15 : 0.18), 0.47, 0.0)
    torsoPivot.add(sh)
  }
  const neck = limb(new THREE.Vector3(0, 0.56, 0), new THREE.Vector3(0, 0.66, -0.01), 0.048, skin)
  torsoPivot.add(neck)

  const head = new THREE.Group()
  head.position.set(0, 0.68, -0.015)
  torsoPivot.add(head)
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.105, 28, 20), skin)
  skull.scale.set(0.9, 1.08, 1.0)
  skull.position.y = 0.07
  head.add(skull)
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), skin)
    ear.scale.set(0.5, 1, 0.8)
    ear.position.set(s * 0.093, 0.065, 0.005)
    head.add(ear)
  }
  // Hair: a cap over the crown and back; hers falls long down her back.
  const cap = new THREE.Mesh(new THREE.SphereGeometry(female ? 0.116 : 0.112, 28, 18, 0, Math.PI * 2, 0, Math.PI * (female ? 0.66 : 0.58)), hair)
  cap.scale.set(0.95, 1.08, 1.05)
  cap.position.set(0, 0.078, 0.012)
  cap.rotation.x = 0.35
  head.add(cap)
  if (female) {
    const long = longHair(look.hair, uniforms)
    long.position.set(0, 0.11, 0.03)
    head.add(long)
    // A loose bun of hair at the nape where the long hair starts.
    const nape = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), hair)
    nape.scale.set(1.3, 0.8, 0.7)
    nape.position.set(0, 0.03, 0.08)
    head.add(nape)
  } else {
    const back = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), hair)
    back.scale.set(0.92, 0.7, 0.6)
    back.position.set(0, 0.04, 0.05)
    head.add(back)
  }

  // Legs: knees drawn up, feet on the blanket in front.
  for (const s of [-1, 1]) {
    const hipP = new THREE.Vector3(s * 0.085, hipY, -0.02)
    const knee = new THREE.Vector3(s * (female ? 0.07 : 0.12), hipY + 0.33, -0.36)
    const ankle = new THREE.Vector3(s * (female ? 0.075 : 0.13), 0.06, -0.58)
    group.add(limb(hipP, knee, female ? 0.072 : 0.078, legs))
    group.add(limb(knee, ankle, female ? 0.055 : 0.06, legs))
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.12, 4, 10), shoes)
    shoe.rotation.x = Math.PI / 2
    shoe.position.set(ankle.x, 0.04, ankle.z - 0.06)
    group.add(shoe)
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
  return { id, name, group, head, torso: torsoPivot, together, solo, top: new THREE.Vector3(0, 1.0, 0) }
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
  const skinI = mat(ILHAN.skin, 0.7)
  const sleeveI = mat(ILHAN.top, 0.92)
  const skinS = mat(SEDEF.skin, 0.7)
  const sleeveS = mat(SEDEF.top, 0.92)
  const world = (p: Person, x: number, y: number, z: number) => p.torso.localToWorld(new THREE.Vector3(x, y, z))
  const toLocal = (p: Person, v: THREE.Vector3) => p.group.worldToLocal(v.clone())
  const addTo = (p: Person, g: THREE.Group, a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material) => {
    const mesh = limb(toLocal(p, a), toLocal(p, b), r, m)
    mesh.castShadow = true
    mesh.userData.pick = p.id
    g.add(mesh)
  }
  const hand = (p: Person, g: THREE.Group, at: THREE.Vector3, r: number, m: THREE.Material) => {
    const h = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), m)
    h.position.copy(toLocal(p, at))
    h.castShadow = true
    h.userData.pick = p.id
    g.add(h)
  }
  // An arm resting on the knee on side `s` (-1 left, 1 right).
  const onKnee = (p: Person, g: THREE.Group, s: number, sx: number, kx: number, r: number, sleeve: THREE.Material, skin: THREE.Material) => {
    const sh = world(p, s * sx, 0.47, 0.01)
    const knee = p.group.localToWorld(new THREE.Vector3(s * kx, 0.46, -0.36))
    const el = sh.clone().lerp(knee, 0.5).add(new THREE.Vector3(s * 0.06, -0.08, 0.02))
    addTo(p, g, sh, el, r, sleeve)
    addTo(p, g, el, knee.clone().add(new THREE.Vector3(0, 0.05, 0)), r * 0.88, sleeve)
    hand(p, g, knee.clone().add(new THREE.Vector3(0, 0.08, -0.02)), 0.042, skin)
  }
  // Arms wrapped round the knees.
  const hugKnees = (p: Person, g: THREE.Group) => {
    for (const s of [-1, 1]) {
      const sh = world(p, s * 0.15, 0.47, 0.0)
      const kn = p.group.localToWorld(new THREE.Vector3(s * 0.08, 0.4, -0.42))
      const el = sh.clone().lerp(kn, 0.5).add(new THREE.Vector3(s * 0.07, -0.08, 0))
      addTo(p, g, sh, el, 0.046, sleeveS)
      addTo(p, g, el, kn, 0.04, sleeveS)
      hand(p, g, kn.clone().add(new THREE.Vector3(-s * 0.04, 0.0, -0.05)), 0.036, skinS)
    }
  }

  // Together.
  pose(ilhan, sedef, true)
  const sR = world(ilhan, 0.19, 0.47, 0.01)
  const sedefBack = world(sedef, -0.02, 0.4, 0.13)
  const sedefFar = world(sedef, 0.15, 0.5, 0.03)
  const elbow = sR.clone().lerp(sedefBack, 0.55).add(new THREE.Vector3(0, -0.03, 0.06))
  addTo(ilhan, ilhan.together, sR, elbow, 0.052, sleeveI)
  addTo(ilhan, ilhan.together, elbow, sedefFar, 0.046, sleeveI)
  hand(ilhan, ilhan.together, sedefFar.clone().add(new THREE.Vector3(0.01, 0.02, -0.03)), 0.042, skinI)
  onKnee(ilhan, ilhan.together, -1, 0.19, 0.12, 0.052, sleeveI, skinI)
  hugKnees(sedef, sedef.together)

  // Alone.
  pose(ilhan, sedef, false)
  for (const s of [-1, 1]) onKnee(ilhan, ilhan.solo, s, 0.19, 0.12, 0.052, sleeveI, skinI)
  hugKnees(sedef, sedef.solo)
}

export class Couple {
  readonly group = new THREE.Group()
  readonly people: Person[]
  private uniforms = { uTime: { value: 0 } }
  private lookAt = 0
  private lookTimer = 12
  private both = true

  /** `y` is the height of the blanket under them. */
  constructor(y: number) {
    const ilhan = buildPerson('ilhan', 'İlhan', ILHAN, false, this.uniforms)
    const sedef = buildPerson('sedef', 'Sedef', SEDEF, true, this.uniforms)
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
    this.uniforms.uTime.value = reduced ? 0 : t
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
