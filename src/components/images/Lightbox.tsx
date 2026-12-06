import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, Download, X } from 'lucide-react'
import { downloadImage } from '../../lib/images'

export interface LightboxItem {
  /** Resolves the displayable URL (signed links are fetched on demand). */
  src: () => Promise<string | null>
  name: string
  caption?: string
}

interface Props {
  items: LightboxItem[]
  start?: number
  onClose: () => void
}

/** Full-screen viewer: arrows or swipe to move between images, Escape to close, download in one tap. */
export function Lightbox({ items, start = 0, onClose }: Props) {
  const [index, setIndex] = useState(start)
  const [src, setSrc] = useState<string | null>(null)
  const item = items[index]
  const many = items.length > 1

  useEffect(() => {
    let live = true
    setSrc(null)
    void item?.src().then((u) => live && setSrc(u))
    return () => {
      live = false
    }
  }, [item])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight' && many) setIndex((i) => (i + 1) % items.length)
      if (e.key === 'ArrowLeft' && many) setIndex((i) => (i - 1 + items.length) % items.length)
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose, many, items.length])

  if (!item) return null
  let touchX = 0
  const btn = 'grid size-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20'

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.name}
      className="fixed inset-0 z-[60] flex flex-col bg-black/90"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      onTouchStart={(e) => (touchX = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - touchX
        if (many && Math.abs(dx) > 60) setIndex((i) => (i + (dx < 0 ? 1 : -1) + items.length) % items.length)
      }}
    >
      <div className="flex items-center gap-2 px-4 py-3 text-sm text-white/85">
        <span className="min-w-0 flex-1 truncate">
          {item.name}
          {many && <span className="ml-2 text-white/50">{index + 1} / {items.length}</span>}
        </span>
        <button onClick={() => src && void downloadImage(src, item.name)} className={btn} aria-label="İndir" title="İndir" disabled={!src}>
          <Download className="size-5" />
        </button>
        <button onClick={onClose} className={btn} aria-label="Kapat" title="Kapat">
          <X className="size-5" />
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        {src ? (
          <img src={src} alt={item.caption ?? item.name} className="max-h-full max-w-full select-none object-contain" />
        ) : (
          <p className="text-white/60">Yükleniyor…</p>
        )}
        {many && (
          <>
            <button onClick={() => setIndex((i) => (i - 1 + items.length) % items.length)} className={`${btn} absolute left-4 max-sm:hidden`} aria-label="Önceki">
              <ChevronLeft className="size-6" />
            </button>
            <button onClick={() => setIndex((i) => (i + 1) % items.length)} className={`${btn} absolute right-4 max-sm:hidden`} aria-label="Sonraki">
              <ChevronRight className="size-6" />
            </button>
          </>
        )}
      </div>
      {item.caption && <p className="px-4 pb-5 text-center text-sm text-white/80">{item.caption}</p>}
    </div>,
    document.body,
  )
}
