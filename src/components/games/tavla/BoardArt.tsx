import { memo, useId } from 'react'
import type { TavlaTheme } from '../../../lib/games/tavlaThemes'
import { BAR_W, BAR_X, BOTTOM, FIELD_END, FRAME, H, LEFT, MID, POINT_H, PW, RIGHT, TOP, TRAY_W, TRAY_X, W, colX, column } from './geometry'

/**
 * The table itself, drawn once: wood, the playing field, the points, the bar with its hinges and the
 * tray for borne-off checkers. Textures come from SVG noise, so nothing is downloaded.
 */
export const BoardArt = memo(function BoardArt({ theme: t, numbers = true }: { theme: TavlaTheme; numbers?: boolean }) {
  const id = useId().replace(/:/g, '')
  const u = (name: string) => `url(#${name}-${id})`

  const points = Array.from({ length: 24 }, (_, v) => {
    const { col, top } = column(v)
    const x = colX(col)
    const base = top ? TOP : BOTTOM
    const tip = top ? TOP + POINT_H : BOTTOM - POINT_H
    const dark = (col + (top ? 1 : 0)) % 2 === 0
    return { v, x, base, tip, top, dark }
  })

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" aria-hidden>
      <defs>
        <linearGradient id={`frame-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={t.frame[0]} />
          <stop offset="0.55" stopColor={t.frame[1]} />
          <stop offset="1" stopColor={t.frame[0]} />
        </linearGradient>
        <linearGradient id={`bar-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor={t.bar[1]} />
          <stop offset="0.5" stopColor={t.bar[0]} />
          <stop offset="1" stopColor={t.bar[1]} />
        </linearGradient>
        <linearGradient id={`brass-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f3d792" />
          <stop offset="0.5" stopColor="#a8822f" />
          <stop offset="1" stopColor="#e6c375" />
        </linearGradient>
        <linearGradient id={`pearl-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6f9fa" />
          <stop offset="0.3" stopColor="#dce9f0" />
          <stop offset="0.55" stopColor="#f4eef7" />
          <stop offset="0.8" stopColor="#dff0ea" />
          <stop offset="1" stopColor="#f7f4ee" />
        </linearGradient>
        {(['A', 'B'] as const).map((k) => {
          const c = k === 'A' ? t.pointA : t.pointB
          return (
            <linearGradient key={k} id={`pt${k}-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={c} />
              <stop offset="1" stopColor={c} stopOpacity="0.82" />
            </linearGradient>
          )
        })}
        <radialGradient id={`vignette-${id}`} cx="0.5" cy="0.5" r="0.75">
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </radialGradient>

        {/* Long streaks of grain for the wood. */}
        <filter id={`grain-${id}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.004 0.11" numOctaves="3" seed="7" />
          <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.9 1.15" />
        </filter>
        {/* Fine fibres for cloth and grain for sand. */}
        <filter id={`fine-${id}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="3" />
          <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.2 0.75" />
        </filter>
        {/* Veins for marble. */}
        <filter id={`veins-${id}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="turbulence" baseFrequency="0.0045 0.011" numOctaves="5" seed="11" />
          <feColorMatrix type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.4  0 0 0 0 0.38  -2.6 0 0 0 1.3" />
        </filter>
        {/* Wind ripples in sand. */}
        <filter id={`ripples-${id}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.05" numOctaves="2" seed="5" />
          <feColorMatrix type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.35  0 0 0 0 0.2  0 0 0 -2.2 1.2" />
        </filter>
        <filter id={`inset-${id}`} x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <filter id={`soft-${id}`}>
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
        <clipPath id={`fields-${id}`}>
          <rect x={LEFT} y={TOP} width={BAR_X - LEFT} height={BOTTOM - TOP} />
          <rect x={RIGHT} y={TOP} width={FIELD_END - RIGHT} height={BOTTOM - TOP} />
          <rect x={TRAY_X} y={TOP} width={TRAY_W} height={BOTTOM - TOP} />
        </clipPath>
      </defs>

      {/* Frame */}
      <rect x="0" y="0" width={W} height={H} rx="22" fill={u('frame')} />
      <rect x="0" y="0" width={W} height={H} rx="22" filter={u('grain')} opacity="0.32" />
      <rect x="1.5" y="1.5" width={W - 3} height={H - 3} rx="21" fill="none" stroke="#fff" strokeOpacity="0.18" strokeWidth="2" />
      {t.inlay && (
        <g fill="none" stroke={t.id === 'sedef' ? u('pearl') : t.inlay} strokeOpacity="0.85">
          <rect x="11" y="11" width={W - 22} height={H - 22} rx="14" strokeWidth="2.2" />
          {[W / 4, W / 2 - 40, (3 * W) / 4 - 60].map((x) => (
            <g key={x}>
              <path d={`M${x} 6 l9 9 l-9 9 l-9 -9 z`} fill={t.id === 'sedef' ? u('pearl') : t.inlay} />
              <path d={`M${x} ${H - 24} l9 9 l-9 9 l-9 -9 z`} fill={t.id === 'sedef' ? u('pearl') : t.inlay} />
            </g>
          ))}
        </g>
      )}

      {/* Playing field */}
      <g clipPath={u('fields')}>
        <rect x="0" y="0" width={W} height={H} fill={t.field} />
        {t.surface === 'wood' && <rect x="0" y="0" width={W} height={H} filter={u('grain')} opacity="0.22" />}
        {t.surface === 'felt' && <rect x="0" y="0" width={W} height={H} filter={u('fine')} opacity="0.35" />}
        {t.surface === 'marble' && <rect x="0" y="0" width={W} height={H} filter={u('veins')} opacity="0.55" />}
        {t.surface === 'sand' && (
          <>
            <rect x="0" y="0" width={W} height={H} filter={u('ripples')} opacity="0.35" />
            <rect x="0" y="0" width={W} height={H} filter={u('fine')} opacity="0.3" />
          </>
        )}
        <rect x={TRAY_X} y={TOP} width={TRAY_W} height={BOTTOM - TOP} fill={t.tray} opacity="0.9" />

        {points.map((p) => (
          <g key={p.v}>
            <path
              d={`M${p.x - PW / 2 + 2} ${p.base} L${p.x + PW / 2 - 2} ${p.base} L${p.x} ${p.tip} Z`}
              fill={p.dark ? (t.id === 'sedef' ? u('pearl') : u('ptA')) : u('ptB')}
              stroke={t.pointEdge}
              strokeWidth="1.5"
            />
            {t.id === 'sedef' && (
              <path
                d={`M${p.x - PW / 2 + 12} ${p.base} L${p.x + PW / 2 - 12} ${p.base} L${p.x} ${p.tip + (p.top ? -60 : 60)} Z`}
                fill="none"
                stroke={p.dark ? '#b9a48a' : u('pearl')}
                strokeOpacity="0.55"
                strokeWidth="1.2"
              />
            )}
          </g>
        ))}

        {/* Shadow cast by the frame onto the sunken field. */}
        {[
          [LEFT, BAR_X],
          [RIGHT, FIELD_END],
          [TRAY_X, TRAY_X + TRAY_W],
        ].map(([a, b]) => (
          <rect key={a} x={a} y={TOP} width={b - a} height={BOTTOM - TOP} fill="none" stroke="#000" strokeOpacity="0.5" strokeWidth="16" filter={u('inset')} />
        ))}
        <rect x="0" y="0" width={W} height={H} fill={u('vignette')} />
      </g>

      {/* Tray divider */}
      <rect x={TRAY_X + 6} y={MID - 2} width={TRAY_W - 12} height="4" rx="2" fill="#000" opacity="0.25" />

      {/* Bar with hinges */}
      <rect x={BAR_X} y="0" width={BAR_W} height={H} fill={u('bar')} />
      <rect x={BAR_X} y="0" width={BAR_W} height={H} filter={u('grain')} opacity="0.3" />
      <line x1={BAR_X + 0.75} y1="0" x2={BAR_X + 0.75} y2={H} stroke="#000" strokeOpacity="0.35" strokeWidth="1.5" />
      <line x1={RIGHT - 0.75} y1="0" x2={RIGHT - 0.75} y2={H} stroke="#000" strokeOpacity="0.35" strokeWidth="1.5" />
      <line x1={BAR_X + BAR_W / 2} y1="6" x2={BAR_X + BAR_W / 2} y2={H - 6} stroke="#000" strokeOpacity="0.3" strokeWidth="2" />
      {[150, H - 190].map((y) => (
        <g key={y}>
          <rect x={BAR_X + 14} y={y} width={BAR_W - 28} height="40" rx="4" fill={u('brass')} stroke="#5a4214" strokeOpacity="0.5" />
          {[y + 9, y + 31].map((cy) => (
            <circle key={cy} cx={BAR_X + BAR_W / 2} cy={cy} r="3" fill="#6b5320" />
          ))}
        </g>
      ))}

      {numbers && (
        <g fontSize="13" fontFamily="Inter Variable, system-ui, sans-serif" fontWeight="600" textAnchor="middle" fill="#fff" fillOpacity="0.5">
          {points.map((p) => (
            <text key={p.v} x={p.x} y={p.top ? FRAME - 10 : H - 11}>
              {p.v + 1}
            </text>
          ))}
        </g>
      )}
    </svg>
  )
})
