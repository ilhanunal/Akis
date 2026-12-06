// The sea and the sand. Swell rolls in towards the beach (Gerstner waves that shrink in the shallows);
// every few seconds a wave breaks, its foam line runs up the slope, wets the sand and drains back. Faint
// streaks show the currents. The Moon draws a glittering path on the water and the lantern a warm one.
import * as THREE from 'three'
import { canvasTexture, clamp, GLSL_NOISE, GLSL_SAND, sandHeight, seeded, SHORE_Z, smooth, valueNoise } from './util'

const TONE = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`

export const FOG_COLOR = new THREE.Color(0.03, 0.04, 0.075)
export const FOG_DENSITY = 0.0011

/** One breaking wave every `PERIOD` seconds: where its front is, how high, how far the water runs up. */
export class SurfTimeline {
  static PERIOD = 9.5
  front = SHORE_Z - 24
  bore = 0
  breaking = 0
  swash = 0
  lace = 0
  /** Set for one frame when a wave breaks, with its strength, for the sound. */
  crash = 0
  private cycle = -1

  update(t: number) {
    const P = SurfTimeline.PERIOD
    const cycle = Math.floor(t / P)
    const p = (t % P) / P
    const rand = seeded(cycle * 7919 + 13)
    const k = 0.65 + rand() * 0.45
    this.crash = 0
    if (cycle !== this.cycle) this.cycle = cycle
    // The swell travels in and breaks around 40% of the way.
    const run = clamp(p / 0.56, 0, 1)
    this.front = SHORE_Z - 24 + 23 * Math.pow(run, 0.85)
    this.bore = 0.2 * k * (1 - smooth(clamp((p - 0.38) / 0.22, 0, 1))) * smooth(clamp(p / 0.15, 0, 1))
    this.breaking = smooth(clamp((p - 0.34) / 0.1, 0, 1)) * (1 - smooth(clamp((p - 0.62) / 0.12, 0, 1)))
    // Run-up after the break, then the slower backwash.
    const up = smooth(clamp((p - 0.5) / 0.17, 0, 1))
    const down = smooth(clamp((p - 0.7) / 0.3, 0, 1))
    this.swash = (0.11 * k * up - 0.13 * k * down) + 0.015
    this.lace = smooth(clamp((p - 0.58) / 0.1, 0, 1)) * (1 - smooth(clamp((p - 0.85) / 0.15, 0, 1)))
    const breakAt = 0.4
    if (this.lastP < breakAt && p >= breakAt) this.crash = k
    this.lastP = p
  }
  private lastP = 0
}

/** A grid that is fine near the shore and coarse towards the horizon. */
function oceanGeometry() {
  const xs: number[] = [0]
  for (let x = 0.3, step = 0.3; x < 2200; step *= 1.045, x += step) xs.push(x)
  const cols = [...xs.slice(1).reverse().map((x) => -x), ...xs]
  const zs: number[] = []
  for (let z = SHORE_Z + 4; z > SHORE_Z - 12; z -= 0.3) zs.push(z)
  for (let z = SHORE_Z - 12, step = 0.3; z > -2400; step *= 1.045, z -= step) zs.push(z)
  const pos = new Float32Array(cols.length * zs.length * 3)
  let i = 0
  for (const z of zs)
    for (const x of cols) {
      pos[i++] = x
      pos[i++] = 0
      pos[i++] = z
    }
  const idx: number[] = []
  const W = cols.length
  for (let r = 0; r < zs.length - 1; r++)
    for (let c = 0; c < W - 1; c++) {
      const a = r * W + c
      // Wound so the faces look up at the sky.
      idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W)
    }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setIndex(idx)
  return geo
}

export function makeOcean(moonDir: THREE.Vector3, lantern: THREE.Vector3) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFront: { value: SHORE_Z - 20 },
      uBore: { value: 0 },
      uBreak: { value: 0 },
      uSwash: { value: 0 },
      uLace: { value: 0 },
      uMoon: { value: moonDir },
      uLantern: { value: lantern },
      uLanternGain: { value: 1 },
      uFog: { value: FOG_COLOR },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uFront;
      uniform float uBore;
      uniform float uSwash;
      varying vec3 vWorld;
      varying vec3 vNormal2;
      varying float vStill;
      ${GLSL_SAND}
      // Gerstner wave: moves the surface in circles, which sharpens the crests.
      void wave(vec2 dir, float L, float A, float Q, vec2 p, float t, inout vec3 off, inout vec3 n) {
        float k = 6.2831853 / L;
        float c = sqrt(9.81 / k);
        float f = k * (dot(dir, p) - c * t);
        float co = cos(f), si = sin(f);
        off.x += Q * A * dir.x * co;
        off.z += Q * A * dir.y * co;
        off.y += A * si;
        n.x -= dir.x * k * A * co;
        n.z -= dir.y * k * A * co;
        n.y -= Q * k * A * si;
      }
      void main() {
        vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
        float still = max(0.0, -sandH(p.xz));
        vStill = still;
        float shoal = mix(0.15, 1.0, smoothstep(0.15, 3.5, still));
        vec3 off = vec3(0.0);
        vec3 n = vec3(0.0, 1.0, 0.0);
        float t = uTime;
        // Waves the grid is too coarse to carry are faded out with distance (they would alias into
        // noise); the fragment shader widens the Moon's reflection there instead.
        float cd = length(cameraPosition.xz - p.xz);
        #define FADE(L) (1.0 - smoothstep(L * 5.0, L * 11.0, cd))
        wave(normalize(vec2(0.12, 1.0)), 21.0, 0.16 * shoal * FADE(21.0), 0.6, p.xz, t, off, n);
        wave(normalize(vec2(-0.3, 1.0)), 12.0, 0.09 * shoal * FADE(12.0), 0.7, p.xz, t, off, n);
        wave(normalize(vec2(0.5, 0.85)), 7.3, 0.05 * shoal * FADE(7.3), 0.7, p.xz, t, off, n);
        wave(normalize(vec2(-0.62, 0.78)), 4.6, 0.028 * shoal * FADE(4.6), 0.8, p.xz, t, off, n);
        wave(normalize(vec2(0.9, 0.42)), 2.9, 0.014 * shoal * FADE(2.9), 0.8, p.xz, t, off, n);
        p += off;
        // The breaking wave: a hump of water rolling in towards the beach.
        float dz = p.z - uFront;
        p.y += uBore * exp(-dz * dz / 2.2) * smoothstep(0.0, 1.0, still);
        // Run-up and backwash: the shallows rise and fall together.
        p.y += uSwash * (1.0 - smoothstep(0.0, 3.0, still));
        vWorld = p;
        vNormal2 = normalize(n);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFront;
      uniform float uBreak;
      uniform float uLace;
      uniform vec3 uMoon;
      uniform vec3 uLantern;
      uniform float uLanternGain;
      uniform vec3 uFog;
      varying vec3 vWorld;
      varying vec3 vNormal2;
      varying float vStill;
      ${GLSL_SAND}
      ${GLSL_NOISE}
      // Small ripples, added per pixel and faded with distance so they never shimmer.
      vec3 ripples(vec2 p, float t, float fade) {
        vec2 g = vec2(0.0);
        const int N = 6;
        vec2 dirs[N];
        dirs[0] = vec2(0.2, 1.0); dirs[1] = vec2(-0.7, 0.7); dirs[2] = vec2(0.9, 0.3);
        dirs[3] = vec2(-0.2, -1.0); dirs[4] = vec2(0.6, -0.8); dirs[5] = vec2(-0.95, 0.1);
        float L[N];
        L[0] = 1.9; L[1] = 1.3; L[2] = 0.9; L[3] = 0.65; L[4] = 0.47; L[5] = 0.33;
        for (int i = 0; i < N; i++) {
          vec2 d = normalize(dirs[i]);
          float k = 6.2831853 / L[i];
          float c = sqrt(9.81 / k);
          float a = 0.012 * L[i];
          g += d * k * a * cos(k * (dot(d, p) - c * t) + float(i) * 1.7);
        }
        return vec3(-g.x, 1.0, -g.y) * vec3(fade, 1.0, fade);
      }
      void main() {
        vec3 V = normalize(cameraPosition - vWorld);
        float dist = length(cameraPosition - vWorld);
        float fade = 1.0 - smoothstep(25.0, 180.0, dist);
        vec3 r = ripples(vWorld.xz, uTime, fade);
        vec3 N = normalize(vNormal2 + vec3(r.x, 0.0, r.z));
        float depth = vWorld.y - sandH(vWorld.xz);

        float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
        vec3 R = reflect(-V, N);
        vec3 zenith = vec3(0.006, 0.01, 0.024);
        vec3 horizon = vec3(0.04, 0.05, 0.09);
        vec3 refl = mix(horizon, zenith, pow(clamp(R.y, 0.0, 1.0), 0.4));
        float m = max(dot(R, uMoon), 0.0);
        vec3 moonCol = vec3(0.75, 0.82, 1.0);
        // Far away the water is too small to see, so its glitter blends into one wide path of light.
        float far = smoothstep(15.0, 350.0, dist);
        float sharp = mix(1400.0, 90.0, far);
        refl += moonCol * (pow(m, sharp) * mix(14.0, 1.6, far) + pow(m, 160.0) * 0.6 + pow(m, 18.0) * 0.06);

        vec3 deep = vec3(0.0015, 0.006, 0.012);
        vec3 shallow = vec3(0.008, 0.024, 0.03);
        vec3 body = mix(shallow, deep, smoothstep(0.2, 4.0, depth));
        // Moonlight scattered inside the crests.
        body += vec3(0.003, 0.012, 0.016) * clamp(vNormal2.z * 2.0 + 0.2, 0.0, 1.0) * fade;
        vec3 col = mix(body, refl, fres);

        // The lantern's warm reflection close to the shore.
        vec3 Lv = uLantern - vWorld;
        float ld = length(Lv);
        vec3 H = normalize(normalize(Lv) + V);
        col += vec3(1.0, 0.62, 0.3) * pow(max(dot(N, H), 0.0), 220.0) * 3.0 * uLanternGain / (1.0 + ld * ld * 0.02);

        // Foam: the thin edge of the water, the breaking line, the lace it leaves, and current streaks.
        // (Only near enough to see; out there it would all be smaller than a pixel.)
        float foam = 0.0;
        float near = 1.0 - smoothstep(120.0, 200.0, dist);
        if (near > 0.0) {
          float n1 = snoise(vec3(vWorld.xz * vec2(0.9, 1.6), uTime * 0.25)) * 0.5 + 0.5;
          float n2 = snoise(vec3(vWorld.xz * 3.2, uTime * 0.4 + 7.0)) * 0.5 + 0.5;
          float edge = (1.0 - smoothstep(0.0, 0.03 + 0.09 * n1, depth)) * smoothstep(0.2, 0.65, n2 * 0.6 + n1 * 0.6);
          float dz = vWorld.z - uFront;
          float crest = uBreak * smoothstep(-4.5, -0.3, dz) * (1.0 - smoothstep(-0.3, 0.4, dz)) * smoothstep(0.25, 0.75, n1 * 0.7 + n2 * 0.5);
          float lace = uLace * (1.0 - smoothstep(0.0, 1.2, vStill)) * smoothstep(0.55, 0.62, n1) * (1.0 - smoothstep(0.62, 0.75, n1)) * 1.6;
          float streak = 0.0;
          if (fade > 0.0) {
            float flow = snoise(vec3(vWorld.x * 0.12, vWorld.z * 0.5 + uTime * 0.35, uTime * 0.04));
            streak = smoothstep(0.62, 0.7, flow) * (1.0 - smoothstep(0.7, 0.8, flow)) * smoothstep(1.0, 4.0, vStill) * fade * 0.25;
          }
          foam = clamp(edge * 0.8 + crest + lace + streak, 0.0, 1.0) * (0.45 + 0.55 * n2) * near;
        }
        vec3 foamCol = vec3(0.3, 0.34, 0.4) * (0.75 + 0.25 * clamp(dot(N, uMoon) * 2.0, 0.0, 1.0));
        col = mix(col, foamCol, foam);

        // Shallow water is clear: let the wet sand show through at the very edge.
        float alpha = max(smoothstep(-0.01, 0.3, depth), foam * 0.9);
        alpha = max(alpha, 0.0);
        if (depth < -0.005) discard;

        float fogF = 1.0 - exp(-dist * ${FOG_DENSITY.toFixed(4)});
        col = mix(col, uFog * 0.8, fogF);
        gl_FragColor = vec4(col, alpha);
        ${TONE}
      }
    `,
    transparent: true,
  })
  const mesh = new THREE.Mesh(oceanGeometry(), mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  return mesh
}

/** Grains, footprints of wind and tiny shadows: a fine tile laid over the whole beach. */
function sandGrain() {
  const noise = valueNoise(77)
  return canvasTexture(512, 512, (g, w, h) => {
    const img = g.createImageData(w, h)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        // Wind ripples running across, broken up, plus single grains.
        const ripple = Math.sin((x + noise(x / 40, y / 40) * 60) * 0.19 + y * 0.03) * 0.5 + 0.5
        const blot = noise(x / 22, y / 22)
        const v = 200 + ripple * 26 * blot + (Math.random() - 0.5) * 50
        const i = (y * w + x) * 4
        img.data[i] = v
        img.data[i + 1] = v * 0.98
        img.data[i + 2] = v * 0.95
        img.data[i + 3] = 255
      }
    g.putImageData(img, 0, 0)
  })
}

/** The beach: sand with soft dunes, darker and shinier where the waves have wet it, pebbles and shells. */
export function makeSand(swash: { value: number }) {
  const bumps = valueNoise(3)
  const geo = new THREE.PlaneGeometry(220, 110, 330, 165)
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, 0, SHORE_Z + 10)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const colors = new Float32Array(pos.count * 3)
  const tint = valueNoise(11)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    pos.setY(i, sandHeight(x, z, bumps))
    const n = tint(x * 0.25, z * 0.25) * 0.6 + tint(x * 1.7, z * 1.7) * 0.4
    // Pale dry sand higher up, greyer under water.
    const under = clamp((SHORE_Z - z) / 6, 0, 1)
    const base = new THREE.Color(0.36, 0.315, 0.26).lerp(new THREE.Color(0.2, 0.19, 0.18), under)
    base.multiplyScalar(0.78 + n * 0.38)
    colors.set([base.r, base.g, base.b], i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const grain = sandGrain()
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping
  grain.repeat.set(70, 35)
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: grain, bumpMap: grain, bumpScale: 1.2, roughness: 0.95, metalness: 0 })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSwash = swash
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nuniform float uSwash;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Wet where waves reach: always near the waterline, freshly so up to the latest run-up.
        float wet = 1.0 - smoothstep(0.02, 0.16, vWPos.y);
        wet = max(wet, 1.0 - smoothstep(uSwash - 0.01, uSwash + 0.04, vWPos.y));
        diffuseColor.rgb *= mix(1.0, 0.52, wet);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float wet2 = 1.0 - smoothstep(0.02, 0.16, vWPos.y);
        roughnessFactor = mix(roughnessFactor, 0.4, wet2 * 0.8);`,
      )
  }
  const sand = new THREE.Mesh(geo, mat)
  sand.receiveShadow = true
  sand.renderOrder = 1

  // Pebbles and broken shells scattered along the tide line and up the beach.
  const rand = seeded(5)
  const count = 520
  const pebbleGeo = new THREE.DodecahedronGeometry(1, 0)
  const pebbles = new THREE.InstancedMesh(pebbleGeo, new THREE.MeshStandardMaterial({ roughness: 0.8, color: 0xffffff }), count)
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const c = new THREE.Color()
  for (let i = 0; i < count; i++) {
    const x = (rand() - 0.5) * 70
    const z = SHORE_Z + rand() * 3 + Math.pow(rand(), 3) * 14 - 0.6
    const s = 0.015 + Math.pow(rand(), 3) * 0.07
    q.setFromEuler(new THREE.Euler(rand() * 3, rand() * 3, rand() * 3))
    m.compose(new THREE.Vector3(x, sandHeight(x, z, bumps) + s * 0.3, z), q, new THREE.Vector3(s * (1 + rand() * 0.6), s * 0.6, s))
    pebbles.setMatrixAt(i, m)
    const shell = rand() < 0.25
    pebbles.setColorAt(i, shell ? c.setRGB(0.75, 0.68, 0.6) : c.setRGB(0.18 + rand() * 0.2, 0.18 + rand() * 0.18, 0.2 + rand() * 0.15))
  }
  pebbles.receiveShadow = true
  return { sand, pebbles, bumps }
}

export const lerpFog = (d: number) => 1 - Math.exp(-d * FOG_DENSITY)
