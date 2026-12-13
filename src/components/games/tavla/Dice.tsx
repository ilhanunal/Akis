import { useLayoutEffect, useRef } from 'react'
import type { TavlaTheme } from '../../../lib/games/tavlaThemes'
import { diceSound } from '../../../lib/games/tavlaSound'
import { H, W } from './geometry'

/** Pips on a 3 × 3 grid, cells numbered 0–8 in reading order. */
const PIPS: Record<number, number[]> = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }

/** The faces sit front 1, back 6, right 3, left 4, top 2, bottom 5: opposite faces add up to seven. */
const FACES: { v: number; t: string }[] = [
  { v: 1, t: 'rotateY(0deg)' },
  { v: 6, t: 'rotateY(180deg)' },
  { v: 3, t: 'rotateY(90deg)' },
  { v: 4, t: 'rotateY(-90deg)' },
  { v: 2, t: 'rotateX(90deg)' },
  { v: 5, t: 'rotateX(-90deg)' },
]

/** The rotation (about X, then Y) that turns face `v` up towards the viewer. */
const SHOW: Record<number, [number, number]> = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] }

export const DIE = 50
export const ROLL_MS = 1150

/** A small deterministic random number from a seed, so a resting die keeps its angle across redraws. */
function seeded(seed: number) {
  let t = (seed * 0x9e3779b1) | 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export interface DiePlace {
  value: number
  x: number
  y: number
  used: boolean
}

const cube = (x: number, y: number, s: number, rz: number, rx: number, ry: number) =>
  `translate3d(${x}px, ${y}px, 0) scale(${s}) rotateZ(${rz}deg) rotateX(${rx}deg) rotateY(${ry}deg)`

/**
 * Two dice on the table. When `rollKey` changes they are thrown: they come in from the thrower's edge,
 * tumble, bounce twice and settle with the thrown faces up.
 */
export function Dice({
  dice,
  rollKey,
  fromBottom,
  theme,
  unit,
  sound,
  initialSeen,
}: {
  dice: DiePlace[]
  rollKey: number
  /** The throw comes from the bottom edge (the viewer's) or the top (the other's). */
  fromBottom: boolean
  theme: TavlaTheme
  /** Pixels per board unit. */
  unit: number
  sound: boolean
  /** The last throw already seen when the table opened; a newer one is animated. */
  initialSeen: number
}) {
  const refs = useRef<(HTMLDivElement | null)[]>([])
  const shadows = useRef<(HTMLDivElement | null)[]>([])
  const seen = useRef(initialSeen)

  useLayoutEffect(() => {
    if (rollKey === seen.current) return
    seen.current = rollKey
    if (!unit) return
    const dir = fromBottom ? 1 : -1
    dice.forEach((d, i) => {
      const el = refs.current[i]
      const sh = shadows.current[i]
      if (!el) return
      const [fx, fy] = SHOW[d.value]
      const rz = (seeded(rollKey * 7 + i) - 0.5) * 50
      const r = (n: number) => seeded(rollKey * 13 + i * 5 + n)
      const side = (i === 0 ? -1 : 1) * (40 + r(1) * 60)
      // Path in board units relative to where the die comes to rest.
      const p = [
        [side * 1.6, dir * (300 + r(2) * 60)],
        [side * 0.5, dir * 70],
        [side * 0.2, dir * 26],
        [-side * 0.06, -dir * 6],
        [0, 0],
      ].map(([x, y]) => [x * unit, y * unit])
      const spinX = 720 + Math.round(r(3) * 2) * 360
      const spinY = 360 + Math.round(r(4)) * 360
      const frames: Keyframe[] = [
        { offset: 0, opacity: 0, transform: cube(p[0][0], p[0][1], 1.7, rz - 120, fx + spinX, fy + spinY) },
        { offset: 0.08, opacity: 1 },
        { offset: 0.42, transform: cube(p[1][0], p[1][1], 1, rz - 30, fx + 200, fy + 120), easing: 'cubic-bezier(.2,.6,.4,1)' },
        { offset: 0.6, transform: cube(p[2][0], p[2][1], 1.14, rz - 8, fx + 70, fy + 30), easing: 'cubic-bezier(.5,0,.8,.6)' },
        { offset: 0.78, transform: cube(p[3][0], p[3][1], 1, rz + 3, fx + 6, fy), easing: 'ease-out' },
        { offset: 1, opacity: 1, transform: cube(0, 0, 1, rz, fx, fy) },
      ]
      el.animate(frames, { duration: ROLL_MS + i * 70, easing: 'linear', fill: 'backwards' })
      sh?.animate(
        [
          { offset: 0, opacity: 0, transform: `translate(${p[0][0]}px, ${p[0][1]}px) scale(1.9)` },
          { offset: 0.42, opacity: 0.55, transform: `translate(${p[1][0]}px, ${p[1][1]}px) scale(1)` },
          { offset: 0.6, opacity: 0.35, transform: `translate(${p[2][0]}px, ${p[2][1]}px) scale(1.25)` },
          { offset: 0.78, opacity: 0.55, transform: `translate(${p[3][0]}px, ${p[3][1]}px) scale(1)` },
          { offset: 1, opacity: 0.55, transform: 'translate(0, 0) scale(1)' },
        ],
        { duration: ROLL_MS + i * 70, easing: 'linear', fill: 'backwards' },
      )
    })
    if (sound) diceSound([(ROLL_MS * 0.42) / 1000, (ROLL_MS * 0.78) / 1000, (ROLL_MS * 0.8 + 70) / 1000])
  }, [rollKey, unit, fromBottom, dice, sound])

  const size = DIE * unit
  return (
    <div className="pointer-events-none absolute inset-0 z-[46]" style={{ perspective: `${1600 * unit}px` }} aria-hidden>
      {dice.map((d, i) => {
        const [fx, fy] = SHOW[d.value]
        const rz = (seeded(rollKey * 7 + i) - 0.5) * 50
        return (
          <div
            key={i}
            className="absolute"
            style={{ left: `${(d.x / W) * 100}%`, top: `${(d.y / H) * 100}%`, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }}
          >
            <div
              ref={(el) => {
                shadows.current[i] = el
              }}
              className="tv-die-shadow"
              style={{ opacity: d.used ? 0.25 : 0.55 }}
            />
            <div
              ref={(el) => {
                refs.current[i] = el
              }}
              className="tv-die"
              style={
                {
                  transform: cube(0, 0, 1, rz, fx, fy),
                  '--die-face': theme.dice.face,
                  '--die-edge': theme.dice.edge,
                  '--die-pip': theme.dice.pip,
                  '--half': `${size / 2}px`,
                  '--dim': d.used ? 'grayscale(0.45) brightness(0.68)' : 'none',
                } as React.CSSProperties
              }
            >
              {FACES.map((f) => (
                <div key={f.v} className="tv-face" style={{ transform: `${f.t} translateZ(var(--half))` }}>
                  {Array.from({ length: 9 }, (_, c) => (
                    <span key={c} className={PIPS[f.v].includes(c) ? 'tv-pip' : undefined} />
                  ))}
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
