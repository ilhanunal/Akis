import { useId } from 'react'
import type { Constellation } from '../../lib/constellations'

/** Small deterministic random numbers, so the background stars stay put between renders. */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

const rand = seeded(7)
const FIELD = Array.from({ length: 90 }, (_, i) => ({
  id: i,
  x: rand() * 100,
  y: rand() * 78,
  r: rand() < 0.12 ? 1.4 : rand() < 0.5 ? 0.9 : 0.6,
  delay: rand() * 6,
  duration: 2.5 + rand() * 4,
}))

/** Radius from apparent magnitude: brighter stars draw bigger. */
const radius = (mag: number) => Math.max(1.1, 3.2 - mag * 0.45)

interface Props {
  constellation: Constellation
  lit: number
  /** Whether today's star is already lit; if not, the next star pulses, waiting. */
  litToday: boolean
  /** Compact version for cards: no names, no shooting star. */
  compact?: boolean
  className?: string
}

/** A moving night sky with the constellation in progress drawn over it. */
export function NightSky({ constellation, lit, litToday, compact = false, className = '' }: Props) {
  const { stars, lines } = constellation
  const next = lit < stars.length && !litToday ? lit : -1
  const newest = litToday && lit > 0 ? lit - 1 : -1
  const label = `${constellation.name} takımyıldızı: ${stars.length} yıldızdan ${lit} tanesi yanıyor`
  const id = `sky${useId().replace(/:/g, '')}`

  return (
    <div className={`night-sky relative isolate overflow-hidden ${className}`} role="img" aria-label={label}>
      {/* Slow nebula glow and drifting night clouds */}
      <div aria-hidden className="nebula nebula-a" />
      <div aria-hidden className="nebula nebula-b" />
      {!compact && <div aria-hidden className="night-cloud cloud-a" />}
      <div aria-hidden className="night-cloud cloud-b" />

      {/* Background star field */}
      <div aria-hidden className="absolute inset-0">
        {FIELD.map((s) => (
          <span
            key={s.id}
            className="twinkle absolute rounded-full bg-[#E9EEFF]"
            style={{
              left: `${s.x}%`,
              top: `${s.y}%`,
              width: `${s.r * 2}px`,
              height: `${s.r * 2}px`,
              animationDelay: `${s.delay}s`,
              animationDuration: `${s.duration}s`,
            }}
          />
        ))}
      </div>

      {!compact && <span aria-hidden className="shooting-star" />}

      {/* The constellation */}
      <svg aria-hidden className="absolute inset-x-0 top-0 h-[81%] w-full" viewBox="-10 -6 120 112" preserveAspectRatio="xMidYMid meet">
        <defs>
          <radialGradient id={`${id}-glow`}>
            <stop offset="0%" stopColor="#FFF4D6" stopOpacity="0.95" />
            <stop offset="35%" stopColor="#F3D9A0" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#F3D9A0" stopOpacity="0" />
          </radialGradient>
        </defs>
        {lines.map(([a, b]) => {
          const on = a < lit && b < lit
          return (
            <line
              key={`${a}-${b}`}
              x1={stars[a].x}
              y1={stars[a].y}
              x2={stars[b].x}
              y2={stars[b].y}
              stroke={on ? '#F3E3B8' : '#8FA0C8'}
              strokeOpacity={on ? 0.75 : 0.16}
              strokeWidth={on ? 0.45 : 0.3}
              strokeDasharray={on ? undefined : '1 1.6'}
              className={on && (a === newest || b === newest) ? 'draw-line' : undefined}
            />
          )
        })}
        {stars.map((s, i) => {
          const on = i < lit
          const r = radius(s.mag)
          return (
            <g key={s.name} className={i === newest ? 'star-arrive' : undefined}>
              {on && <circle cx={s.x} cy={s.y} r={r * 4.2} fill={`url(#${id}-glow)`} className="star-glow" style={{ animationDelay: `${i * 0.7}s` }} />}
              {i === next && <circle cx={s.x} cy={s.y} r={r * 2.6} fill="none" stroke="#F3E3B8" strokeWidth="0.35" className="star-wait" />}
              <circle
                cx={s.x}
                cy={s.y}
                r={on ? r : r * 0.75}
                fill={on ? '#FFF8E6' : 'rgb(169 182 214 / 0.12)'}
                stroke={on ? 'none' : '#B4C0DE'}
                strokeOpacity={0.8}
                strokeWidth={0.4}
              />
              {!compact && on && (
                <text x={s.x} y={s.y + r + 4} textAnchor="middle" fontSize="2.6" fill="#D9DEEC" fillOpacity="0.7" fontFamily="var(--font-sans)">
                  {s.name}
                </text>
              )}
            </g>
          )
        })}
      </svg>

      {/* Horizon */}
      <svg aria-hidden className="absolute inset-x-0 bottom-0 h-[22%] w-full" viewBox="0 0 400 60" preserveAspectRatio="none">
        <path d="M0 42 C 40 30, 70 34, 110 26 S 180 30, 220 20 S 300 34, 340 24 S 390 30, 400 28 V60 H0Z" fill="#141A33" />
        <path d="M0 50 C 50 40, 90 46, 140 40 S 230 48, 280 40 S 360 46, 400 42 V60 H0Z" fill="#0B0F21" />
      </svg>
    </div>
  )
}
