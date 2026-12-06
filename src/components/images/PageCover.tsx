import { useRef, useState } from 'react'
import { Expand, ImageIcon, Move, Trash2 } from 'lucide-react'
import type { Page } from '../../types'
import { usePages } from '../../store/pages'
import { assetUrl, findImage } from '../../lib/images'
import { ImagePicker } from './ImagePicker'
import { LibraryImage } from './LibraryImage'
import { Lightbox } from './Lightbox'

/** The banner across the top of a page: pick from the library or upload, drag to set its focus. */
export function PageCover({ page }: { page: Page }) {
  const updatePage = usePages((s) => s.updatePage)
  const [picking, setPicking] = useState(false)
  const [moving, setMoving] = useState(false)
  const [viewing, setViewing] = useState(false)
  const [y, setY] = useState<number | null>(null)
  const drag = useRef<{ startY: number; startPos: number; height: number } | null>(null)
  const exists = !!page.cover && !!findImage(page.cover)
  const pos = y ?? page.coverY ?? 50

  const btn = 'flex items-center gap-1.5 rounded-md bg-surface/90 px-2.5 py-1.5 text-xs font-medium text-ink shadow-sm hover:bg-surface'

  if (!exists)
    return (
      <>
        <button onClick={() => setPicking(true)} className="flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-muted hover:bg-sunken hover:text-ink">
          <ImageIcon className="size-4" /> Kapak ekle
        </button>
        {picking && <ImagePicker title="Kapak görseli" onPick={([id]) => updatePage(page.id, { cover: id, coverY: 50 })} onClose={() => setPicking(false)} />}
      </>
    )

  return (
    <div
      className={`group relative mb-6 h-48 overflow-hidden rounded-lg md:h-64 ${moving ? 'cursor-ns-resize touch-none' : ''}`}
      onPointerDown={(e) => {
        if (!moving) return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { startY: e.clientY, startPos: pos, height: e.currentTarget.clientHeight }
      }}
      onPointerMove={(e) => {
        if (!drag.current) return
        // Dragging the picture down shows more of its top, as in any photo cropper.
        const delta = ((e.clientY - drag.current.startY) / drag.current.height) * 100
        setY(Math.min(100, Math.max(0, drag.current.startPos - delta)))
      }}
      onPointerUp={() => (drag.current = null)}
    >
      <LibraryImage id={page.cover!} className="size-full object-cover" style={{ objectPosition: `50% ${pos}%` }} />
      {moving ? (
        <div className="absolute inset-x-0 bottom-3 flex justify-center gap-2">
          <span className="rounded-md bg-black/55 px-2.5 py-1.5 text-xs text-white">Görseli yukarı-aşağı sürükle</span>
          <button
            className={btn}
            onClick={() => {
              updatePage(page.id, { coverY: Math.round(pos) })
              setY(null)
              setMoving(false)
            }}
          >
            Kaydet
          </button>
        </div>
      ) : (
        <div className="absolute bottom-3 right-3 flex gap-1.5 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100">
          <button className={btn} onClick={() => setViewing(true)}>
            <Expand className="size-3.5" /> Büyüt
          </button>
          <button className={btn} onClick={() => setPicking(true)}>
            <ImageIcon className="size-3.5" /> Değiştir
          </button>
          <button className={btn} onClick={() => setMoving(true)}>
            <Move className="size-3.5" /> Konumla
          </button>
          <button className={btn} onClick={() => updatePage(page.id, { cover: undefined, coverY: undefined })} aria-label="Kapağı kaldır">
            <Trash2 className="size-3.5" />
          </button>
        </div>
      )}
      {picking && <ImagePicker title="Kapak görseli" onPick={([id]) => updatePage(page.id, { cover: id, coverY: 50 })} onClose={() => setPicking(false)} />}
      {viewing && (
        <Lightbox
          onClose={() => setViewing(false)}
          items={[{ name: findImage(page.cover!)?.name ?? 'Kapak', src: async () => assetUrl(findImage(page.cover!)!) }]}
        />
      )}
    </div>
  )
}
