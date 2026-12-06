import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { LocateFixed, Maximize2, Minus, Plus, X } from 'lucide-react'
import type { Constellation } from '../../lib/constellations'
import { SkyEngine, type SkyMode } from './skyEngine'

interface Props {
  constellation: Constellation
  lit: number
  /** Whether today's star is already lit; if not, the next star pulses, waiting. */
  litToday: boolean
  /** Today's special day, shown as a gold star. */
  special?: string
  /** Compact version for cards: no names, no controls, fewer stars. */
  compact?: boolean
  /** inline: part of a page (one finger scrolls the page until zoomed). full: fills the screen. */
  mode?: Exclude<SkyMode, 'static'>
  /** Shows a button that opens the sky full screen. */
  onExpand?: () => void
  className?: string
}

const HINT_KEY = 'akis-sky-hint'

/** A moving night sky with the constellation in progress drawn over it; zoom in and wander around. */
export function NightSky({ constellation, lit, litToday, special, compact = false, mode = 'inline', onExpand, className = '' }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const engine = useRef<SkyEngine | null>(null)
  const [zoomed, setZoomed] = useState(false)
  const [hint, setHint] = useState(() => !compact && Number(localStorage.getItem(HINT_KEY) ?? 0) < 3)
  const label = `${constellation.name} takımyıldızı: ${constellation.stars.length} yıldızdan ${lit} tanesi yanıyor`

  useEffect(() => {
    const e = new SkyEngine(ref.current!, {
      compact,
      mode: compact ? 'static' : mode,
      onZoomed: setZoomed,
      onInteract: () => setHint(false),
    })
    engine.current = e
    return () => {
      e.destroy()
      engine.current = null
    }
  }, [compact, mode])

  useEffect(() => {
    engine.current?.setScene({ constellation, lit, litToday, special })
  }, [constellation, lit, litToday, special, compact, mode])

  // The gesture hint shows on the first few visits only, for a few seconds.
  useEffect(() => {
    if (!hint) return
    localStorage.setItem(HINT_KEY, String(Number(localStorage.getItem(HINT_KEY) ?? 0) + 1))
    const t = setTimeout(() => setHint(false), 6000)
    return () => clearTimeout(t)
  }, [])

  const touch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
  const full = mode === 'full'

  return (
    <div className={`relative isolate overflow-hidden bg-[#050916] ${className}`} role={compact ? 'img' : 'group'} aria-label={label}>
      <canvas
        ref={ref}
        className="absolute inset-0 size-full select-none font-sans outline-none"
        tabIndex={compact ? -1 : 0}
        aria-label={compact ? undefined : `${label}. Yakınlaştırmak için artı ve eksi, gezinmek için ok tuşları.`}
        style={{ WebkitTapHighlightColor: 'transparent', WebkitUserSelect: 'none' }}
      />
      {!compact && (
        <>
          <div
            className={`absolute flex flex-col gap-1.5 ${
              full ? 'right-3 top-1/2 -translate-y-1/2' : 'bottom-3 right-3'
            }`}
          >
            <SkyButton label="Yakınlaştır" onClick={() => engine.current?.zoomBy(1.7)}>
              <Plus />
            </SkyButton>
            <SkyButton label="Uzaklaştır" onClick={() => engine.current?.zoomBy(1 / 1.7)} disabled={!zoomed}>
              <Minus />
            </SkyButton>
            {zoomed && (
              <SkyButton label="Baştaki görünüme dön" onClick={() => engine.current?.reset()}>
                <LocateFixed />
              </SkyButton>
            )}
            {onExpand && (
              <SkyButton label="Gökyüzünü tam ekran gez" onClick={onExpand}>
                <Maximize2 />
              </SkyButton>
            )}
          </div>
          <p
            aria-hidden
            className={`pointer-events-none absolute left-3 rounded-full bg-[#090d1e]/75 px-3 py-1.5 text-xs text-[#D9DEEC] transition-opacity duration-700 ${
              full ? 'bottom-[max(1rem,env(safe-area-inset-bottom))]' : 'top-3'
            } ${hint ? 'opacity-100' : 'opacity-0'}`}
          >
            {touch ? 'İki parmakla yakınlaştır, sürükleyerek gez' : 'Çift tıkla ya da Ctrl + tekerlekle yakınlaştır'} · yıldıza dokun
          </p>
        </>
      )}
    </div>
  )
}

function SkyButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-9 place-items-center rounded-full border border-white/10 bg-[#090d1e]/70 text-[#E9ECF5] transition-colors hover:bg-[#1a2046] disabled:opacity-35 [&>svg]:size-4"
    >
      {children}
    </button>
  )
}

/** The sky filling the whole screen, to zoom in and look around. */
export function SkyExplorer({
  constellation,
  lit,
  litToday,
  special,
  subtitle,
  onClose,
}: {
  constellation: Constellation
  lit: number
  litToday: boolean
  special?: string
  subtitle: string
  onClose: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Gökyüzü" className="fixed inset-0 z-50 bg-[#050916] text-[#E9ECF5]">
      <div className="absolute inset-0">
        <NightSky constellation={constellation} lit={lit} litToday={litToday} special={special} mode="full" className="size-full" />
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 bg-gradient-to-b from-[#050916]/85 to-transparent px-4 pb-10 pt-[max(1rem,env(safe-area-inset-top))]">
        <div>
          <p className="label !text-[#C9B27E]">{subtitle}</p>
          <p className="font-display text-2xl">
            {constellation.name}{' '}
            <span className="text-lg tabular-nums text-[#9AA5C4]">
              {lit} / {constellation.stars.length}
            </span>
          </p>
        </div>
        <button
          onClick={onClose}
          autoFocus
          aria-label="Kapat"
          className="pointer-events-auto grid size-10 place-items-center rounded-full border border-white/10 bg-[#090d1e]/70 hover:bg-[#1a2046]"
        >
          <X className="size-5" />
        </button>
      </div>
    </div>,
    document.body,
  )
}
