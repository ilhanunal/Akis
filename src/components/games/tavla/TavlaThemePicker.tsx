import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Check } from 'lucide-react'
import { TAVLA_THEMES, type TavlaTheme } from '../../../lib/games/tavlaThemes'
import { useSettings } from '../../../store/settings'
import { Switch } from '../../cloud/AppSettings'
import { BoardArt } from './BoardArt'
import { D, H, W, spot } from './geometry'
import type { Loc, Side } from '../../../lib/games/tavla'

// A few checkers on each preview, so the colours are seen together.
const SAMPLE: [Loc, Side, number][] = [
  [5, 'w', 3],
  [7, 'w', 2],
  [12, 'w', 2],
  [18, 'b', 3],
  [16, 'b', 2],
  [11, 'b', 2],
]

/** A small table in one look, with checkers on it. */
export function MiniTable({ theme }: { theme: TavlaTheme }) {
  const ref = useRef<HTMLDivElement>(null)
  const [unit, setUnit] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setUnit(el.clientWidth / W)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={ref} className="relative aspect-[5/4] w-full overflow-hidden" style={{ '--u': unit } as CSSProperties} aria-hidden>
      <BoardArt theme={theme} numbers={false} />
      {SAMPLE.flatMap(([loc, side, n]) =>
        Array.from({ length: n }, (_, k) => {
          const at = spot(loc, side, k, n, 'w')
          const look = side === 'w' ? theme.light : theme.dark
          return (
            <span
              key={`${loc}-${k}`}
              className="tv-checker"
              style={
                {
                  left: `${(at.x / W) * 100}%`,
                  top: `${(at.y / H) * 100}%`,
                  width: `${(D / W) * 100}%`,
                  height: `${(D / H) * 100}%`,
                  '--base': look.base,
                  '--rim': look.rim,
                  '--shine': look.shine,
                  '--ring': look.ring,
                } as CSSProperties
              }
            />
          )
        }),
      )}
    </div>
  )
}

/** Settings → Tavla masası: the table's look and its sounds, for this device. */
export function TavlaThemePicker() {
  const current = useSettings((s) => s.tavlaTheme)
  const setTheme = useSettings((s) => s.setTavlaTheme)
  const sound = useSettings((s) => s.tavlaSound)
  const setSound = useSettings((s) => s.setTavlaSound)
  return (
    <>
      <div role="radiogroup" aria-label="Tavla masası" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {TAVLA_THEMES.map((t) => {
          const on = current === t.id
          return (
            <button
              key={t.id}
              role="radio"
              aria-checked={on}
              onClick={() => setTheme(t.id)}
              className={`relative flex flex-col overflow-hidden rounded-lg border text-left transition-shadow ${on ? 'border-accent ring-2 ring-accent/30' : 'border-line hover:border-faint'}`}
            >
              <MiniTable theme={t} />
              {on && (
                <span className="absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-accent text-accent-ink">
                  <Check className="size-3.5" strokeWidth={3} />
                </span>
              )}
              <div className="flex-1 border-t border-line bg-surface px-3 py-2">
                <p className="text-sm font-medium">{t.name}</p>
                <p className="text-xs text-muted">{t.note}</p>
              </div>
            </button>
          )
        })}
      </div>
      <p className="mt-3 text-sm text-muted">Masa yalnızca bu cihazda değişir; taşlar ve zarlar masayla uyumlu renklere bürünür.</p>
      <button
        role="switch"
        aria-checked={sound}
        onClick={() => setSound(!sound)}
        className="mt-5 flex w-full items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3 text-left hover:bg-sunken/60"
      >
        <span className="min-w-0 flex-1">
          <span className="block">Masa sesleri</span>
          <span className="block text-xs text-muted">Zar sesi ve taşların tahtaya değişi</span>
        </span>
        <Switch on={sound} />
      </button>
    </>
  )
}
