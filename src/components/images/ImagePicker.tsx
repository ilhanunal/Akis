import { useRef, useState } from 'react'
import { Check, ImagePlus, Loader2, X } from 'lucide-react'
import type { ImageAsset } from '../../types'
import { uploadImage } from '../../lib/images'
import { useImages } from '../../store/images'
import { useUI } from '../../store/ui'
import { Modal } from '../common/Modal'
import { LibraryImage } from './LibraryImage'

/** Uploads files one by one, reporting failures as toasts; returns the images that made it. */
export function useUploader() {
  const [busy, setBusy] = useState(0)
  const toast = useUI((s) => s.toast)
  const upload = async (files: FileList | File[]) => {
    const list = [...files].filter((f) => f.type.startsWith('image/'))
    if (!list.length) {
      toast('Yalnızca görsel dosyaları eklenebilir.')
      return []
    }
    setBusy((n) => n + list.length)
    const done: ImageAsset[] = []
    for (const file of list) {
      try {
        done.push(await uploadImage(file))
      } catch (err) {
        toast((err as Error).message)
      } finally {
        setBusy((n) => n - 1)
      }
    }
    return done
  }
  return { upload, busy }
}

/** Clipboard and drag-and-drop images, for any element that accepts them. */
export function imageFiles(data: DataTransfer | null) {
  return data ? [...data.files].filter((f) => f.type.startsWith('image/')) : []
}

interface Props {
  title: string
  multiple?: boolean
  onPick: (ids: string[]) => void
  onClose: () => void
}

/** Choose from the library or upload new pictures. A single-image picker returns as soon as one is chosen. */
export function ImagePicker({ title, multiple = false, onPick, onClose }: Props) {
  const images = useImages((s) => s.images)
  const sorted = [...images].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const [chosen, setChosen] = useState<string[]>([])
  const [over, setOver] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const { upload, busy } = useUploader()

  const add = async (files: FileList | File[]) => {
    const done = await upload(files)
    if (!done.length) return
    if (!multiple) {
      onPick([done[0].id])
      onClose()
    } else setChosen((c) => [...c, ...done.map((d) => d.id)])
  }

  const toggle = (id: string) => {
    if (!multiple) {
      onPick([id])
      onClose()
      return
    }
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))
  }

  return (
    <Modal onClose={onClose} label={title} className="max-w-2xl" align="top">
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <h2 className="font-display text-xl font-medium">{title}</h2>
        <button onClick={onClose} className="rounded-md p-1 text-muted hover:bg-sunken hover:text-ink" aria-label="Kapat">
          <X className="size-5" />
        </button>
      </div>
      <div
        className="p-5"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault()
            setOver(true)
          }
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          void add(imageFiles(e.dataTransfer))
        }}
        onPaste={(e) => {
          const files = imageFiles(e.clipboardData)
          if (files.length) void add(files)
        }}
      >
        <button
          onClick={() => fileRef.current?.click()}
          className={`flex w-full flex-col items-center gap-1 rounded-lg border border-dashed px-4 py-6 text-sm transition-colors ${
            over ? 'border-accent bg-accent-soft' : 'border-faint hover:border-accent hover:bg-sunken'
          }`}
        >
          {busy ? <Loader2 className="size-6 animate-spin text-accent" /> : <ImagePlus className="size-6 text-accent" />}
          <span className="font-medium">{busy ? `${busy} görsel yükleniyor…` : 'Bilgisayardan ya da telefondan seç'}</span>
          <span className="text-muted">Buraya sürükleyip bırakabilir ya da yapıştırabilirsin</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple={multiple}
          className="hidden"
          onChange={(e) => {
            if (e.target.files) void add(e.target.files)
            e.target.value = ''
          }}
        />

        {sorted.length > 0 && (
          <>
            <h3 className="label mb-2 mt-6">Kitaplıktan seç</h3>
            <ul className="grid max-h-[46vh] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
              {sorted.map((img) => {
                const on = chosen.includes(img.id)
                return (
                  <li key={img.id}>
                    <button
                      onClick={() => toggle(img.id)}
                      aria-pressed={multiple ? on : undefined}
                      aria-label={img.name}
                      className={`relative block aspect-square w-full overflow-hidden rounded-md ring-offset-2 ring-offset-surface ${
                        on ? 'ring-2 ring-accent' : 'hover:opacity-90'
                      }`}
                    >
                      <LibraryImage id={img.id} className="size-full object-cover" />
                      {on && (
                        <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-accent text-accent-ink">
                          <Check className="size-4" strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>
      {multiple && (
        <div className="flex justify-end gap-2 border-t border-line px-5 py-3">
          <button onClick={onClose} className="rounded-md px-3 py-2 text-sm text-muted hover:bg-sunken">
            Vazgeç
          </button>
          <button
            disabled={!chosen.length}
            onClick={() => {
              onPick(chosen)
              onClose()
            }}
            className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-accent-ink disabled:opacity-40"
          >
            {chosen.length ? `${chosen.length} görsel ekle` : 'Görsel seç'}
          </button>
        </div>
      )}
    </Modal>
  )
}
