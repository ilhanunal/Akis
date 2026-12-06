import { useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import type { Task } from '../../types'
import { assetUrl, findImage } from '../../lib/images'
import { useImages } from '../../store/images'
import { ImagePicker } from './ImagePicker'
import { LibraryImage } from './LibraryImage'
import { Lightbox } from './Lightbox'

/** Pictures attached to a task. The first one shows as the card's cover on the board. */
export function TaskImages({ task, onChange }: { task: Task; onChange: (images: string[]) => void }) {
  const library = useImages((s) => s.images)
  // Images deleted from the library drop out here too.
  const ids = (task.images ?? []).filter((id) => library.some((i) => i.id === id))
  const [picking, setPicking] = useState(false)
  const [viewing, setViewing] = useState<number | null>(null)

  return (
    <div className="mt-5">
      <h3 className="mb-2 text-sm font-semibold">Görseller</h3>
      <ul className="flex flex-wrap gap-2">
        {ids.map((id, n) => (
          <li key={id} className="group relative">
            <button onClick={() => setViewing(n)} className="block size-20 overflow-hidden rounded-md" aria-label={`${findImage(id)?.name ?? 'Görsel'}: büyüt`}>
              <LibraryImage id={id} className="size-full object-cover" />
            </button>
            {n === 0 && <span className="absolute bottom-1 left-1 rounded bg-black/55 px-1 text-[10px] text-white">Kapak</span>}
            <button
              onClick={() => onChange(ids.filter((x) => x !== id))}
              className="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full border border-line bg-surface text-muted shadow-sm hover:text-danger md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"
              aria-label="Görseli görevden çıkar"
            >
              <X className="size-3.5" />
            </button>
          </li>
        ))}
        <li>
          <button
            onClick={() => setPicking(true)}
            className="grid size-20 place-items-center rounded-md border border-dashed border-faint text-muted hover:border-accent hover:text-accent"
            aria-label="Görsel ekle"
            title="Görsel ekle"
          >
            <ImagePlus className="size-5" />
          </button>
        </li>
      </ul>
      {picking && (
        <ImagePicker
          title="Göreve görsel ekle"
          multiple
          onPick={(picked) => onChange([...ids, ...picked.filter((p) => !ids.includes(p))])}
          onClose={() => setPicking(false)}
        />
      )}
      {viewing !== null && (
        <Lightbox
          start={viewing}
          onClose={() => setViewing(null)}
          items={ids.map((id) => {
            const asset = findImage(id)
            return { name: asset?.name ?? 'Görsel', src: async () => (asset ? assetUrl(asset) : null) }
          })}
        />
      )}
    </div>
  )
}
