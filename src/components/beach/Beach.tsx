// The beach at night, as the app shows it: a small living preview on the Stars page and a full-screen
// scene to wander in, with the telescope's round view, its targets and zoom. Loaded only when needed,
// because three.js is large.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, Maximize2, Minus, Plus, Telescope as TelescopeIcon, Volume2, VolumeX, X } from 'lucide-react'
import { CONSTELLATIONS } from '../../lib/constellations'
import { PEOPLE } from '../../lib/cloud/config'
import type { SkyState } from '../../lib/sky'
import { BeachEngine, VIEWS, fovToMag, type BeachMode, type Selection } from './BeachEngine'
import type { SkyConstellation, SkyData, SkyTarget } from './skyLayer'
import { setBeachFull, useBeachFull } from './support'

const SOUND_KEY = 'akis-beach-sound'
const HINT_KEY = 'akis-beach-hint'

/** The streak's constellations as the sky draws them: finished, in progress, still ahead. */
function skyData(sky: SkyState, special?: string, focus?: string): { data: SkyData; done: Record<string, boolean> } {
  const finished = new Set(sky.completed.filter((c) => c.round === sky.round).map((c) => c.constellation.id))
  const constellations: SkyConstellation[] = CONSTELLATIONS.map((c) => {
    const current = c.id === sky.current.id
    if (current) {
      const total = c.stars.length
      return {
        c,
        state: 'current',
        lit: sky.lit,
        next: !sky.litToday && sky.lit < total ? sky.lit : -1,
        newest: sky.litToday && sky.lit > 0 ? sky.lit - 1 : -1,
      }
    }
    const done = finished.has(c.id) || c.id === focus
    return { c, state: done ? 'done' : 'future', lit: done ? c.stars.length : 0, next: -1, newest: -1 }
  })
  return { data: { constellations, special }, done: sky.today }
}

function useEngine(
  interactive: boolean,
  sky: SkyState,
  special: string | undefined,
  focus: string | undefined,
  events: {
    onMode?: (m: BeachMode) => void
    onSelect?: (s: Selection | null) => void
    onZoom?: (m: number) => void
    onTarget?: (t: SkyTarget | null) => void
    onInteract?: () => void
  },
) {
  const canvas = useRef<HTMLDivElement>(null)
  const labels = useRef<HTMLDivElement>(null)
  const fade = useRef<HTMLDivElement>(null)
  const engine = useRef<BeachEngine | null>(null)
  const [failed, setFailed] = useState(false)
  const ev = useRef(events)
  ev.current = events

  useEffect(() => {
    // A fresh canvas each time: a canvas whose WebGL context was released cannot be used again
    // (React mounts effects twice in development).
    const el = document.createElement('canvas')
    el.className = 'absolute inset-0 size-full'
    canvas.current!.appendChild(el)
    let e: BeachEngine
    try {
      e = new BeachEngine({
        canvas: el,
        labels: labels.current!,
        fade: fade.current!,
        interactive,
        events: {
          onMode: (m) => ev.current.onMode?.(m),
          onSelect: (s) => ev.current.onSelect?.(s),
          onZoom: (m) => ev.current.onZoom?.(m),
          onTarget: (t) => ev.current.onTarget?.(t),
          onInteract: () => ev.current.onInteract?.(),
        },
      })
    } catch (err) {
      console.error(err)
      el.remove()
      setFailed(true)
      return
    }
    engine.current = e
    if (import.meta.env.DEV && interactive) (window as unknown as { __beach?: BeachEngine }).__beach = e
    return () => {
      e.dispose()
      el.remove()
      engine.current = null
    }
  }, [interactive])

  const { data, done } = useMemo(() => skyData(sky, special, focus), [sky, special, focus])
  useEffect(() => {
    engine.current?.setData(data, done)
  }, [data, done])

  return { canvas, labels, fade, engine, failed }
}

/** The small beach on the Stars page: it drifts gently; a tap opens the real thing. */
interface PreviewProps {
  sky: SkyState
  special?: string
  onOpen: () => void
  className?: string
  /** Shown instead if the device cannot draw the scene. */
  fallback?: ReactNode
}

export function BeachPreview(props: PreviewProps) {
  const full = useBeachFull()
  if (full) return <div className={`bg-[#05070f] ${props.className ?? ''}`} />
  return <PreviewInner {...props} />
}

function PreviewInner({ sky, special, onOpen, className = '', fallback = null }: PreviewProps) {
  const { canvas, labels, fade, failed } = useEngine(false, sky, special, undefined, {})
  if (failed) return <>{fallback}</>
  return (
    <div className={`beach relative isolate overflow-hidden bg-[#05070f] ${className}`}>
      <div ref={canvas} className="absolute inset-0" />
      <div ref={labels} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden />
      <div ref={fade} className="pointer-events-none absolute inset-0 bg-black opacity-0" />
      <button
        onClick={onOpen}
        className="absolute inset-0 z-10 cursor-pointer"
        aria-label={`Gece sahilini aç: ${sky.current.name}, ${sky.current.stars.length} yıldızdan ${sky.lit} tanesi yanıyor. Teleskopla takımyıldızlarına bakabilirsiniz.`}
      />
      <span className="pointer-events-none absolute bottom-3 right-3 z-10 flex items-center gap-2 rounded-full bg-black/45 px-3.5 py-2 text-[13px] font-medium text-white/90 ring-1 ring-white/15 backdrop-blur-md">
        <Maximize2 className="size-3.5" /> Sahile in
      </span>
    </div>
  )
}

/** The beach full screen: look around, tap the sky, walk to the telescope and look through it. */
export function BeachExplorer({
  sky,
  special,
  focus,
  subtitle,
  onClose,
}: {
  sky: SkyState
  special?: string
  /** A constellation to turn towards when opening, e.g. from the archive. */
  focus?: string
  subtitle?: string
  onClose: () => void
}) {
  const [mode, setMode] = useState<BeachMode>('beach')
  const [sel, setSel] = useState<Selection | null>(null)
  const [mag, setMag] = useState(2)
  const [target, setTarget] = useState<SkyTarget | null>(null)
  const [targets, setTargets] = useState<SkyTarget[]>([])
  const [sound, setSound] = useState(() => localStorage.getItem(SOUND_KEY) !== '0')
  const [hint, setHint] = useState(() => Number(localStorage.getItem(HINT_KEY) ?? 0) < 4)
  const [view, setView] = useState<keyof typeof VIEWS>('arka')
  const heard = useRef(false)

  const { canvas, labels, fade, engine, failed } = useEngine(true, sky, special, focus, {
    onMode: setMode,
    onSelect: setSel,
    onZoom: setMag,
    onTarget: (t) => {
      setTarget(t)
      setTargets([...(engine.current?.targets ?? [])])
    },
    onInteract: () => setHint(false),
  })

  useEffect(() => {
    setBeachFull(true)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      setBeachFull(false)
      document.body.style.overflow = prev
    }
  }, [])

  useEffect(() => {
    if (!hint) return
    localStorage.setItem(HINT_KEY, String(Number(localStorage.getItem(HINT_KEY) ?? 0) + 1))
    const t = setTimeout(() => setHint(false), 7000)
    return () => clearTimeout(t)
  }, [])

  // Turn towards the constellation asked for.
  useEffect(() => {
    const e = engine.current
    if (!e) return
    setTargets([...e.targets])
    if (focus) {
      const t = e.targets.find((x) => x.id === focus)
      if (t) e.lookAt(t)
    }
  }, [engine, focus])

  // Browsers only allow sound after a tap: start it with the first one.
  const startSound = useCallback(() => {
    if (heard.current) return
    heard.current = true
    if (sound) engine.current?.setSound(true)
  }, [sound, engine])

  const toggleSound = () => {
    const on = !sound
    setSound(on)
    heard.current = true
    localStorage.setItem(SOUND_KEY, on ? '1' : '0')
    engine.current?.setSound(on)
  }

  const scope = mode === 'scope'
  const back = useCallback(() => {
    if (engine.current?.currentMode === 'scope') engine.current.leaveScope()
    else onClose()
  }, [engine, onClose])

  // In the telescope the card would cover the view: it steps aside after a while.
  useEffect(() => {
    if (!sel || mode !== 'scope') return
    const t = setTimeout(() => setSel(null), 9000)
    return () => clearTimeout(t)
  }, [sel, mode])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (sel) setSel(null)
        else back()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [back, sel])

  if (failed) {
    return createPortal(
      <div className="fixed inset-0 z-50 grid place-items-center bg-[#05070f] p-8 text-center text-[#C4CBE0]">
        <div>
          <p>Bu cihaz üç boyutlu sahneyi açamadı.</p>
          <button onClick={onClose} className="mt-4 rounded-full bg-white/10 px-4 py-2 text-white">
            Kapat
          </button>
        </div>
      </div>,
      document.body,
    )
  }

  const moving = mode === 'toScope' || mode === 'toBeach'
  const btn = 'grid size-11 place-items-center rounded-full bg-black/40 text-white/90 ring-1 ring-white/15 backdrop-blur-md transition hover:bg-black/60 active:scale-95'

  return createPortal(
    <div className="beach fixed inset-0 z-50 select-none overflow-hidden bg-[#05070f] text-[#E9ECF5]" onPointerDownCapture={startSound} role="dialog" aria-label="Gece sahili">
      <div ref={canvas} className="absolute inset-0" />
      <div ref={labels} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden />

      {/* The telescope's round field: everything outside the lens goes dark. */}
      <div className={`beach-lens pointer-events-none absolute inset-0 transition-opacity duration-500 ${scope ? 'opacity-100' : 'opacity-0'}`} aria-hidden>
        <div className="beach-lens-ring" />
      </div>
      <div ref={fade} className="pointer-events-none absolute inset-0 bg-black opacity-0" />

      {/* Top bar */}
      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-[max(0.75rem,env(safe-area-inset-top))] px-3">
        <button onClick={back} className={btn} aria-label={scope ? 'Teleskoptan ayrıl' : 'Kapat'} disabled={moving}>
          {scope ? <ArrowLeft className="size-5" /> : <X className="size-5" />}
        </button>
        <div className="pointer-events-none min-w-0 flex-1 pt-1 text-center [text-shadow:0_1px_8px_rgba(0,0,0,.8)]">
          <p className="truncate font-display text-lg leading-tight">{scope ? (target?.name ?? 'Teleskop') : 'Gece sahili'}</p>
          <p className="truncate text-xs text-[#C4CBE0]/80">
            {scope ? `×${Math.round(mag)} büyütme` : (subtitle ?? `${sky.current.name} · ${sky.lit} / ${sky.current.stars.length} yıldız`)}
          </p>
        </div>
        <button onClick={toggleSound} className={btn} aria-label={sound ? 'Deniz sesini kapat' : 'Deniz sesini aç'} aria-pressed={sound}>
          {sound ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
        </button>
      </div>

      {hint && mode === 'beach' && (
        <p className="pointer-events-none absolute inset-x-0 top-20 mx-auto w-fit max-w-[90%] rounded-full bg-black/45 px-4 py-2 text-center text-[13px] text-white/90 ring-1 ring-white/10 backdrop-blur-md">
          Sürükleyerek etrafına bak · iki parmakla yaklaş · teleskoba dokun
        </p>
      )}

      {/* Bottom: what was tapped, then the controls of the current mode. */}
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 px-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {sel && !moving && (
          <div className="w-full max-w-md rounded-2xl bg-[#0B0F21]/80 p-4 text-left ring-1 ring-white/10 backdrop-blur-xl">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-display text-xl leading-tight">{sel.title}</p>
                {sel.sub && <p className="mt-0.5 text-sm text-[#E9D29C]">{sel.sub}</p>}
                {sel.info && <p className="mt-1.5 text-sm leading-snug text-[#C4CBE0]">{sel.info}</p>}
              </div>
              <button onClick={() => setSel(null)} className="-mr-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-full text-white/60 hover:bg-white/10" aria-label="Kapat">
                <X className="size-4" />
              </button>
            </div>
            {sel.target && mode === 'beach' && (
              <button
                onClick={() => engine.current?.enterScope(sel.target)}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#E9D29C] py-2.5 text-sm font-semibold text-[#1a1408] active:scale-[0.98]"
              >
                <TelescopeIcon className="size-4" /> Teleskopla bak
              </button>
            )}
            {sel.target && scope && sel.target.id !== target?.id && (
              <button
                onClick={() => sel.target && engine.current?.slewTo(sel.target)}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 py-2.5 text-sm font-medium text-white active:scale-[0.98]"
              >
                Teleskopu çevir
              </button>
            )}
          </div>
        )}

        {mode === 'beach' && (
          <>
            {!sel && <WhoIsHere today={sky.today} />}
            <div className="flex max-w-full gap-1.5 overflow-x-auto rounded-full bg-black/35 p-1 ring-1 ring-white/10 backdrop-blur-md no-scrollbar">
              {(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((k) => (
                <button
                  key={k}
                  onClick={() => {
                    setView(k)
                    engine.current?.setView(k)
                  }}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] transition ${view === k ? 'bg-white/90 text-[#0B0F21]' : 'text-white/80 hover:bg-white/10'}`}
                >
                  {VIEWS[k].name}
                </button>
              ))}
            </div>
            <button
              onClick={() => engine.current?.enterScope(target)}
              className="flex items-center gap-2 rounded-full bg-[#E9D29C] px-5 py-3 text-sm font-semibold text-[#1a1408] shadow-lg shadow-black/40 active:scale-95"
            >
              <TelescopeIcon className="size-4" /> Teleskoba geç
            </button>
          </>
        )}

        {scope && (
          <>
            <div className="flex w-full max-w-md items-center gap-3 rounded-full bg-black/45 px-2 py-1.5 ring-1 ring-white/10 backdrop-blur-md">
              <button onClick={() => engine.current?.zoomBy(1 / 1.5)} className="grid size-9 place-items-center rounded-full hover:bg-white/10" aria-label="Uzaklaş">
                <Minus className="size-4" />
              </button>
              <input
                type="range"
                min={Math.log(fovToMag(50))}
                max={Math.log(fovToMag(0.6))}
                step={0.01}
                value={Math.log(mag)}
                onChange={(e) => engine.current?.setMagnification(Math.exp(Number(e.target.value)))}
                className="beach-range flex-1"
                aria-label="Büyütme"
                aria-valuetext={`${Math.round(mag)} kat`}
              />
              <button onClick={() => engine.current?.zoomBy(1.5)} className="grid size-9 place-items-center rounded-full hover:bg-white/10" aria-label="Yaklaş">
                <Plus className="size-4" />
              </button>
            </div>
            <div className="flex max-w-full gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {targets.map((t) => (
                <button
                  key={t.id}
                  onClick={() => engine.current?.slewTo(t)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] ring-1 backdrop-blur-md transition ${
                    target?.id === t.id ? 'bg-[#E9D29C] text-[#1a1408] ring-transparent' : 'bg-black/40 text-white/85 ring-white/15 hover:bg-black/60'
                  }`}
                >
                  {t.name}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}

/** Says who has not come to the beach yet: only those who did their part today sit on the blanket. */
function WhoIsHere({ today }: { today: Record<string, boolean> }) {
  const away = PEOPLE.filter((p) => !today[p.id])
  if (!away.length) return null
  const text =
    away.length === PEOPLE.length
      ? 'Örtü şimdilik boş: bugünkü payını bitiren sahile gelir.'
      : `${away[0].name} bugünkü payını bitirince yanına gelecek.`
  return (
    <p className="pointer-events-none max-w-[90%] rounded-full bg-black/45 px-4 py-1.5 text-center text-[13px] text-white/85 ring-1 ring-white/10 backdrop-blur-md">
      {text}
    </p>
  )
}
